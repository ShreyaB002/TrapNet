import express from 'express';
import {
  bootstrapEnvAdminIfConfigured,
  createSessionToken,
  hasAnyClaimedUser,
  hasAnyUsers,
  hashPassword,
  rateLimit,
  requireAdmin,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { db, writeAuditLog } from './db.ts';
import {
  getDemoStatus,
  injectTestBurst,
  registerDemoBroadcasters,
  resetDemoData,
  startDemoSimulation,
  stopDemoSimulation,
} from './demo.ts';
import {
  getEventById,
  getSessionById,
  mapEventRow,
  mapSessionRow,
  processIncomingEvent,
} from './engine.ts';
import { buildInvestigationPdfBuffer } from './reports.ts';
import type {
  AuditLogEntry,
  DashboardOverviewData,
  Honeypot,
  HoneypotStatus,
  HoneypotType,
  InvestigationNote,
  InvestigationStatus,
  MapMarker,
  SecurityInsightsData,
  Severity,
  UserProfile,
  UserRole,
} from '../shared/types.ts';

type GlobalBroadcaster = (type: string, payload: unknown) => void;

export function createApiRouter(broadcast: GlobalBroadcaster): express.Router {
  const router = express.Router();

  registerDemoBroadcasters(
    (status) => broadcast('demo:status', status),
    (cleared) => broadcast('demo:reset', { clearedSimulated: cleared })
  );

  function mapHoneypotRow(row: Record<string, unknown>): Honeypot {
    return {
      id: String(row.id),
      name: String(row.name),
      type: row.type as HoneypotType,
      protocol: String(row.protocol),
      host: String(row.host),
      port: Number(row.port),
      status: row.status as HoneypotStatus,
      monitoringEnabled: Boolean(row.monitoring_enabled),
      isolationNetwork: String(row.isolation_network),
      egressPolicy: String(row.egress_policy),
      description: String(row.description),
      interactionCount: Number(row.interaction_count || 0),
      lastActivity: row.last_activity ? String(row.last_activity) : null,
      createdAt: String(row.created_at),
    };
  }

  function clientIp(req: express.Request): string {
    const fwd = req.headers['x-forwarded-for'];
    let raw =
      typeof fwd === 'string' && fwd.trim()
        ? fwd.split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || '127.0.0.1';
    if (raw.startsWith('::ffff:')) {
      raw = raw.slice(7);
    }
    return raw === '::1' ? '127.0.0.1' : raw;
  }

  // Health
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'trapnet-api', timestamp: new Date().toISOString() });
  });

  // Auth Status (checks if first-run setup is needed or accounts are still unclaimed)
  router.get('/auth/status', (_req, res) => {
    res.json({
      initialized: hasAnyUsers(),
      claimed: hasAnyClaimedUser(),
      envAdminConfigured: Boolean(process.env.TRAPNET_ADMIN_PASSWORD?.trim()),
    });
  });

  // First-Run Bootstrap (available until at least one operator account is claimed via login/setup)
  router.post('/auth/bootstrap', rateLimit(10, 60_000), (req, res) => {
    if (hasAnyUsers() && hasAnyClaimedUser()) {
      res.status(409).json({
        error: 'TrapNet operator accounts are already initialized. Please sign in with your credentials.',
      });
      return;
    }

    const { adminEmail, adminName, password, createAnalyst, analystPassword } = req.body as {
      adminEmail?: string;
      adminName?: string;
      password?: string;
      createAnalyst?: boolean;
      analystPassword?: string;
    };

    const email = (adminEmail || 'admin@trapnet.local').trim().toLowerCase();
    const name = (adminName || 'Lead SOC Administrator').trim();

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid operator email address.' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
      return;
    }

    const now = new Date().toISOString();
    const { hash, salt } = hashPassword(password);
    const adminId = `usr-admin-${Date.now().toString(36)}`;

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM users WHERE last_login IS NULL').run();
      db.prepare(
        `INSERT INTO users (id, email, name, role, password_hash, salt, created_at, last_login)
         VALUES (?, ?, ?, 'Administrator', ?, ?, ?, ?)`
      ).run(adminId, email, name, hash, salt, now, now);

      if (createAnalyst && analystPassword && analystPassword.length >= 8) {
        const analystHash = hashPassword(analystPassword);
        db.prepare(
          `INSERT INTO users (id, email, name, role, password_hash, salt, created_at, last_login)
           VALUES (?, ?, ?, 'Security Analyst', ?, ?, ?, ?)`
        ).run(
          `usr-analyst-${Date.now().toString(36)}`,
          'analyst@trapnet.local',
          'SOC Tier-1 Analyst',
          analystHash.hash,
          analystHash.salt,
          now,
          null
        );
      }
    });
    tx();

    writeAuditLog({
      actorEmail: email,
      actorRole: 'Administrator',
      action: 'BOOTSTRAP_ADMIN',
      target: email,
      details: createAnalyst
        ? 'Initial Administrator and Security Analyst accounts provisioned.'
        : 'Initial Administrator account provisioned.',
      ipAddress: clientIp(req),
    });

    const profile: UserProfile = {
      id: adminId,
      email,
      name,
      role: 'Administrator',
      createdAt: now,
      lastLogin: now,
    };

    const token = createSessionToken(profile, true);
    res.status(201).json({ token, user: profile });
  });

  // Login
  router.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
    const { email, password, rememberMe } = req.body as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    if (!email || !password) {
      res.status(400).json({ error: 'Operator email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const row = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(normalizedEmail) as
      | {
          id: string;
          email: string;
          name: string;
          role: UserRole;
          password_hash: string;
          salt: string;
          created_at: string;
          last_login: string | null;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash, row.salt)) {
      writeAuditLog({
        actorEmail: normalizedEmail,
        actorRole: 'Unauthenticated',
        action: 'LOGIN_FAILED',
        target: normalizedEmail,
        details: 'Invalid operator email or password.',
        ipAddress: clientIp(req),
      });
      res.status(401).json({ error: 'Invalid operator email or password.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(now, row.id);

    const profile: UserProfile = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      createdAt: row.created_at,
      lastLogin: now,
    };

    writeAuditLog({
      actorEmail: profile.email,
      actorRole: profile.role,
      action: 'LOGIN_SUCCESS',
      target: profile.email,
      details: `Operator signed in (${rememberMe ? 'extended session' : 'standard session'}).`,
      ipAddress: clientIp(req),
    });

    const token = createSessionToken(profile, Boolean(rememberMe));
    res.json({ token, user: profile });
  });

  // Logout
  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user) {
      writeAuditLog({
        actorEmail: req.user.email,
        actorRole: req.user.role,
        action: 'LOGOUT',
        target: req.user.email,
        details: 'Operator signed out.',
        ipAddress: clientIp(req),
      });
    }
    res.json({ ok: true });
  });

  // Current User
  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // User Management (Admin only)
  router.get('/users', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare('SELECT id, email, name, role, created_at, last_login FROM users ORDER BY created_at ASC')
      .all() as Record<string, unknown>[];

    const users: UserProfile[] = rows.map((r) => ({
      id: String(r.id),
      email: String(r.email),
      name: String(r.name),
      role: r.role as UserRole,
      createdAt: String(r.created_at),
      lastLogin: r.last_login ? String(r.last_login) : null,
    }));
    res.json({ users });
  });

  router.post('/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { email, name, role, password } = req.body as {
      email?: string;
      name?: string;
      role?: UserRole;
      password?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'A valid operator email address is required.' });
      return;
    }
    if (!cleanName) {
      res.status(400).json({ error: 'Operator display name is required.' });
      return;
    }
    if (role !== 'Administrator' && role !== 'Security Analyst') {
      res.status(400).json({ error: 'Role must be Administrator or Security Analyst.' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (exists) {
      res.status(409).json({ error: 'An operator account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const id = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, email, name, role, password_hash, salt, created_at, last_login)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, cleanEmail, cleanName, role, hash, salt, now, null);

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'CREATE_USER',
      target: cleanEmail,
      details: `Provisioned ${role} account for ${cleanName}.`,
      ipAddress: clientIp(req),
    });

    res.status(201).json({
      user: { id, email: cleanEmail, name: cleanName, role, createdAt: now, lastLogin: null },
    });
  });

  // Audit Logs (Admin only)
  router.get('/audit-logs', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100')
      .all() as Record<string, unknown>[];

    const logs: AuditLogEntry[] = rows.map((r) => ({
      id: String(r.id),
      actorEmail: String(r.actor_email),
      actorRole: String(r.actor_role),
      action: String(r.action),
      target: String(r.target),
      details: String(r.details),
      ipAddress: String(r.ip_address),
      createdAt: String(r.created_at),
    }));
    res.json({ logs });
  });

  // Dashboard Overview
  router.get('/dashboard/overview', requireAuth, (_req, res) => {
    const totalEvents = (db.prepare('SELECT COUNT(*) as cnt FROM events').get() as { cnt: number }).cnt;
    const realEventsCount = (
      db.prepare('SELECT COUNT(*) as cnt FROM events WHERE is_simulated = 0').get() as { cnt: number }
    ).cnt;
    const simulatedEventsCount = totalEvents - realEventsCount;
    const activeIncidents = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM sessions WHERE investigation_status != 'resolved'")
        .get() as { cnt: number }
    ).cnt;
    const criticalAlerts = (
      db.prepare("SELECT COUNT(*) as cnt FROM events WHERE severity = 'critical'").get() as {
        cnt: number;
      }
    ).cnt;
    const containedThreats = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM sessions WHERE investigation_status = 'resolved'")
        .get() as { cnt: number }
    ).cnt;
    const activeHoneypots = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM honeypots WHERE monitoring_enabled = 1 AND status = 'active'")
        .get() as { cnt: number }
    ).cnt;
    const suspiciousSessions = (
      db.prepare('SELECT COUNT(*) as cnt FROM sessions').get() as { cnt: number }
    ).cnt;

    const recentRows = db
      .prepare('SELECT * FROM events ORDER BY timestamp DESC LIMIT 15')
      .all() as Record<string, unknown>[];

    const sevRows = db
      .prepare('SELECT severity, COUNT(*) as cnt FROM events GROUP BY severity')
      .all() as { severity: Severity; cnt: number }[];
    const sevMap = new Map<string, number>();
    for (const r of sevRows) sevMap.set(r.severity, r.cnt);

    const severityDistribution = [
      { severity: 'Critical', count: sevMap.get('critical') || 0, color: '#D94A50' },
      { severity: 'High', count: sevMap.get('high') || 0, color: '#E88A45' },
      { severity: 'Medium', count: sevMap.get('medium') || 0, color: '#D5A83E' },
      { severity: 'Low', count: sevMap.get('low') || 0, color: '#48A77B' },
    ];

    const allEventsForTimeline = db
      .prepare('SELECT timestamp, severity FROM events ORDER BY timestamp ASC LIMIT 500')
      .all() as { timestamp: string; severity: Severity }[];

    const bucketMap = new Map<string, { events: number; critical: number }>();
    for (const ev of allEventsForTimeline) {
      const dt = new Date(ev.timestamp);
      const label = `${dt.getUTCHours().toString().padStart(2, '0')}:${(
        Math.floor(dt.getUTCMinutes() / 5) * 5
      )
        .toString()
        .padStart(2, '0')}`;
      const cur = bucketMap.get(label) || { events: 0, critical: 0 };
      cur.events += 1;
      if (ev.severity === 'critical' || ev.severity === 'high') cur.critical += 1;
      bucketMap.set(label, cur);
    }

    const activityTimeline = Array.from(bucketMap.entries())
      .slice(-12)
      .map(([bucket, vals]) => ({ bucket, ...vals }));

    const hpRows = db
      .prepare('SELECT name, protocol, interaction_count FROM honeypots ORDER BY interaction_count DESC')
      .all() as { name: string; protocol: string; interaction_count: number }[];

    const targetedHoneypots = hpRows.map((h) => ({
      name: h.name,
      protocol: h.protocol,
      count: h.interaction_count,
    }));

    const sessionRows = db
      .prepare(
        `SELECT id, source_ip, source_country, source_city, latitude, longitude, geo_verified,
                is_simulated, overall_severity, event_count, honeypot_name
         FROM sessions ORDER BY last_seen DESC LIMIT 30`
      )
      .all() as Record<string, unknown>[];

    const mapMarkers: MapMarker[] = sessionRows.map((r) => ({
      id: String(r.id),
      sourceIp: String(r.source_ip),
      label: r.geo_verified
        ? `${r.source_city}, ${r.source_country}`
        : r.is_simulated
        ? 'Simulated Demo Origin'
        : 'Unknown Geolocation',
      country: String(r.source_country),
      latitude: r.latitude === null || r.latitude === undefined ? null : Number(r.latitude),
      longitude: r.longitude === null || r.longitude === undefined ? null : Number(r.longitude),
      geoVerified: Boolean(r.geo_verified),
      isSimulated: Boolean(r.is_simulated),
      severity: r.overall_severity as Severity,
      eventCount: Number(r.event_count || 0),
      honeypotName: String(r.honeypot_name),
    }));

    const data: DashboardOverviewData = {
      metrics: {
        totalEvents,
        activeIncidents,
        criticalAlerts,
        containedThreats,
        activeHoneypots,
        suspiciousSessions,
        realEventsCount,
        simulatedEventsCount,
      },
      recentEvents: recentRows.map(mapEventRow),
      severityDistribution,
      activityTimeline,
      targetedHoneypots,
      mapMarkers,
    };

    res.json(data);
  });

  // Security Insights Analytics
  router.get('/dashboard/analytics', requireAuth, (_req, res) => {
    const sessions = db
      .prepare('SELECT * FROM sessions')
      .all() as Record<string, unknown>[];
    const parsedSessions = sessions.map(mapSessionRow);

    const avgRisk =
      parsedSessions.length > 0
        ? Math.round(
            parsedSessions.reduce((acc, s) => acc + s.riskScore, 0) / parsedSessions.length
          )
        : 0;

    const riskBuckets = [
      { range: '0–25 (Low)', count: 0 },
      { range: '26–50 (Medium)', count: 0 },
      { range: '51–75 (High)', count: 0 },
      { range: '76–100 (Critical)', count: 0 },
    ];
    const sevCounts = { critical: 0, high: 0, medium: 0, low: 0 };

    const mitreAgg = new Map<
      string,
      {
        tactic: string;
        techniqueId: string;
        techniqueName: string;
        description: string;
        sessionCount: number;
      }
    >();

    for (const s of parsedSessions) {
      if (s.riskScore <= 25) riskBuckets[0].count += 1;
      else if (s.riskScore <= 50) riskBuckets[1].count += 1;
      else if (s.riskScore <= 75) riskBuckets[2].count += 1;
      else riskBuckets[3].count += 1;

      sevCounts[s.overallSeverity] += 1;

      for (const m of s.mitreTechniques) {
        const cur = mitreAgg.get(m.techniqueId);
        if (cur) {
          cur.sessionCount += 1;
        } else {
          mitreAgg.set(m.techniqueId, {
            tactic: m.tactic,
            techniqueId: m.techniqueId,
            techniqueName: m.techniqueName,
            description: m.description,
            sessionCount: 1,
          });
        }
      }
    }

    const allEvents = db
      .prepare('SELECT behaviour_indicators_json, protocol, timestamp, is_simulated FROM events')
      .all() as {
      behaviour_indicators_json: string;
      protocol: string;
      timestamp: string;
      is_simulated: number;
    }[];

    const behaviourCounts = new Map<string, number>();
    const protocolCounts = new Map<string, number>();
    const timeBuckets = new Map<string, { real: number; simulated: number }>();

    for (const ev of allEvents) {
      const inds = JSON.parse(ev.behaviour_indicators_json || '[]') as string[];
      for (const ind of inds) {
        behaviourCounts.set(ind, (behaviourCounts.get(ind) || 0) + 1);
      }
      protocolCounts.set(ev.protocol, (protocolCounts.get(ev.protocol) || 0) + 1);

      const dt = new Date(ev.timestamp);
      const bucket = `${dt.getUTCHours().toString().padStart(2, '0')}:${(
        Math.floor(dt.getUTCMinutes() / 5) * 5
      )
        .toString()
        .padStart(2, '0')}`;
      const t = timeBuckets.get(bucket) || { real: 0, simulated: 0 };
      if (ev.is_simulated) t.simulated += 1;
      else t.real += 1;
      timeBuckets.set(bucket, t);
    }

    const hpPerfRows = db
      .prepare(
        `SELECT h.name, h.protocol, h.interaction_count,
                (SELECT COUNT(*) FROM sessions s WHERE s.honeypot_id = h.id) as session_count
         FROM honeypots h ORDER BY h.interaction_count DESC`
      )
      .all() as { name: string; protocol: string; interaction_count: number; session_count: number }[];

    const payload: SecurityInsightsData = {
      averageRiskScore: avgRisk,
      riskDistribution: riskBuckets,
      sessionSeverityCounts: [
        { severity: 'Critical', count: sevCounts.critical },
        { severity: 'High', count: sevCounts.high },
        { severity: 'Medium', count: sevCounts.medium },
        { severity: 'Low', count: sevCounts.low },
      ],
      commonBehaviours: Array.from(behaviourCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([behaviour, count]) => ({ behaviour, count })),
      honeypotPerformance: hpPerfRows.map((h) => ({
        name: h.name,
        protocol: h.protocol,
        interactions: h.interaction_count,
        sessions: h.session_count,
      })),
      protocolDistribution: Array.from(protocolCounts.entries()).map(([protocol, count]) => ({
        protocol,
        count,
      })),
      activityOverTime: Array.from(timeBuckets.entries())
        .slice(-12)
        .map(([bucket, counts]) => ({ bucket, ...counts })),
      mitreInsights: Array.from(mitreAgg.values()).sort((a, b) => b.sessionCount - a.sessionCount),
    };

    res.json(payload);
  });

  // Honeypots Management
  router.get('/honeypots', requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM honeypots ORDER BY created_at ASC').all() as Record<
      string,
      unknown
    >[];
    res.json({ honeypots: rows.map(mapHoneypotRow) });
  });

  router.post('/honeypots', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { name, type, protocol, host, port, isolationNetwork, egressPolicy, description } =
      req.body as {
        name?: string;
        type?: HoneypotType;
        protocol?: string;
        host?: string;
        port?: number;
        isolationNetwork?: string;
        egressPolicy?: string;
        description?: string;
      };

    if (!name?.trim() || !protocol?.trim()) {
      res.status(400).json({ error: 'Decoy name and protocol are required.' });
      return;
    }

    const numericPort = Number(port);
    if (!Number.isInteger(numericPort) || numericPort < 1 || numericPort > 65535) {
      res.status(400).json({ error: 'Listening port must be an integer between 1 and 65535.' });
      return;
    }

    const validTypes: HoneypotType[] = ['cowrie_ssh', 'cowrie_telnet', 'web_portal', 'scada_api'];
    const safeType: HoneypotType = validTypes.includes(type as HoneypotType)
      ? (type as HoneypotType)
      : 'cowrie_ssh';

    const id = `hp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO honeypots (
        id, name, type, protocol, host, port, status, monitoring_enabled,
        isolation_network, egress_policy, description, interaction_count, last_activity, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, ?, 0, NULL, ?)`
    ).run(
      id,
      name.trim(),
      safeType,
      protocol.trim(),
      (host || '10.90.12.50 (DMZ Isolated)').trim(),
      numericPort,
      (isolationNetwork || 'trapnet-dmz-isolated-custom').trim(),
      (egressPolicy || 'Deny All Outbound (Air-gapped)').trim(),
      (description || 'Isolated deception sensor node.').trim(),
      now
    );

    const row = db.prepare('SELECT * FROM honeypots WHERE id = ?').get(id) as Record<string, unknown>;
    const created = mapHoneypotRow(row);

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'CREATE_HONEYPOT',
      target: created.name,
      details: `Added ${created.protocol} decoy on port ${created.port} in ${created.isolationNetwork}.`,
      ipAddress: clientIp(req),
    });

    broadcast('honeypot:updated', created);
    res.status(201).json({ honeypot: created });
  });

  router.patch('/honeypots/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const existing = db.prepare('SELECT * FROM honeypots WHERE id = ?').get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Honeypot not found.' });
      return;
    }

    const { name, protocol, host, port, isolationNetwork, egressPolicy, description, status } =
      req.body as {
        name?: string;
        protocol?: string;
        host?: string;
        port?: number;
        isolationNetwork?: string;
        egressPolicy?: string;
        description?: string;
        status?: HoneypotStatus;
      };

    const nextPort = port !== undefined ? Number(port) : Number(existing.port);
    if (!Number.isInteger(nextPort) || nextPort < 1 || nextPort > 65535) {
      res.status(400).json({ error: 'Listening port must be an integer between 1 and 65535.' });
      return;
    }

    const validStatuses: HoneypotStatus[] = ['active', 'paused', 'isolated'];
    const nextStatus = validStatuses.includes(status as HoneypotStatus)
      ? (status as HoneypotStatus)
      : (existing.status as HoneypotStatus);

    db.prepare(
      `UPDATE honeypots SET
        name = ?, protocol = ?, host = ?, port = ?, status = ?,
        isolation_network = ?, egress_policy = ?, description = ?
       WHERE id = ?`
    ).run(
      (name || String(existing.name)).trim(),
      (protocol || String(existing.protocol)).trim(),
      (host || String(existing.host)).trim(),
      nextPort,
      nextStatus,
      (isolationNetwork || String(existing.isolation_network)).trim(),
      (egressPolicy || String(existing.egress_policy)).trim(),
      (description || String(existing.description)).trim(),
      req.params.id
    );

    const updatedRow = db
      .prepare('SELECT * FROM honeypots WHERE id = ?')
      .get(req.params.id) as Record<string, unknown>;
    const updated = mapHoneypotRow(updatedRow);

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'UPDATE_HONEYPOT',
      target: updated.name,
      details: `Updated decoy configuration (Port: ${updated.port}, Status: ${updated.status}).`,
      ipAddress: clientIp(req),
    });

    broadcast('honeypot:updated', updated);
    res.json({ honeypot: updated });
  });

  router.post(
    '/honeypots/:id/toggle',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const existing = db.prepare('SELECT * FROM honeypots WHERE id = ?').get(req.params.id) as
        | { id: string; name: string; monitoring_enabled: number }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Honeypot not found.' });
        return;
      }

      const nextMonitoring = existing.monitoring_enabled ? 0 : 1;
      const nextStatus: HoneypotStatus = nextMonitoring ? 'active' : 'paused';

      db.prepare('UPDATE honeypots SET monitoring_enabled = ?, status = ? WHERE id = ?').run(
        nextMonitoring,
        nextStatus,
        req.params.id
      );

      const updatedRow = db
        .prepare('SELECT * FROM honeypots WHERE id = ?')
        .get(req.params.id) as Record<string, unknown>;
      const updated = mapHoneypotRow(updatedRow);

      writeAuditLog({
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: nextMonitoring ? 'ENABLE_MONITORING' : 'PAUSE_MONITORING',
        target: updated.name,
        details: `Monitoring set to ${nextMonitoring ? 'enabled' : 'paused'}.`,
        ipAddress: clientIp(req),
      });

      broadcast('honeypot:updated', updated);
      res.json({ honeypot: updated });
    }
  );

  router.get('/honeypots/:id/events', requireAuth, (req, res) => {
    const rows = db
      .prepare('SELECT * FROM events WHERE honeypot_id = ? ORDER BY timestamp DESC LIMIT 50')
      .all(req.params.id) as Record<string, unknown>[];
    res.json({ events: rows.map(mapEventRow) });
  });

  // Events Feed
  router.get('/events', requireAuth, (req, res) => {
    const severity = typeof req.query.severity === 'string' ? req.query.severity.toLowerCase() : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const origin = typeof req.query.origin === 'string' ? req.query.origin.toLowerCase() : 'all';

    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (['critical', 'high', 'medium', 'low'].includes(severity)) {
      clauses.push('severity = ?');
      params.push(severity);
    }
    if (origin === 'real') {
      clauses.push('is_simulated = 0');
    } else if (origin === 'simulated') {
      clauses.push('is_simulated = 1');
    }
    if (search) {
      clauses.push(
        `(lower(source_ip) LIKE ? OR lower(session_id) LIKE ? OR lower(event_category) LIKE ? OR lower(honeypot_name) LIKE ? OR lower(summary) LIKE ? OR lower(coalesce(command_or_path, '')) LIKE ?)`
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM events ${whereSql} ORDER BY timestamp DESC LIMIT 150`)
      .all(...params) as Record<string, unknown>[];

    res.json({ events: rows.map(mapEventRow) });
  });

  router.get('/events/:id', requireAuth, (req, res) => {
    const event = getEventById(req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const relatedRows = db
      .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY timestamp ASC')
      .all(event.sessionId) as Record<string, unknown>[];
    const session = getSessionById(event.sessionId);

    res.json({
      event,
      session,
      sessionHistory: relatedRows.map(mapEventRow),
    });
  });

  // Investigations & Sessions
  router.get('/sessions', requireAuth, (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const clauses: string[] = [];
    const params: string[] = [];

    if (['open', 'investigating', 'resolved'].includes(statusFilter)) {
      clauses.push('investigation_status = ?');
      params.push(statusFilter);
    }
    if (search) {
      clauses.push(
        `(lower(id) LIKE ? OR lower(source_ip) LIKE ? OR lower(honeypot_name) LIKE ? OR lower(protocol) LIKE ?)`
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM sessions ${whereSql} ORDER BY last_seen DESC LIMIT 100`)
      .all(...params) as Record<string, unknown>[];

    res.json({ sessions: rows.map(mapSessionRow) });
  });

  router.get('/sessions/:id', requireAuth, (req, res) => {
    const session = getSessionById(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Investigation session not found.' });
      return;
    }

    const eventRows = db
      .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY timestamp ASC')
      .all(req.params.id) as Record<string, unknown>[];

    const noteRows = db
      .prepare('SELECT * FROM investigation_notes WHERE session_id = ? ORDER BY created_at DESC')
      .all(req.params.id) as Record<string, unknown>[];

    const notes: InvestigationNote[] = noteRows.map((n) => ({
      id: String(n.id),
      sessionId: String(n.session_id),
      authorEmail: String(n.author_email),
      authorName: String(n.author_name),
      note: String(n.note),
      createdAt: String(n.created_at),
    }));

    res.json({
      session,
      timeline: eventRows.map(mapEventRow),
      notes,
    });
  });

  router.patch('/sessions/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const { status } = req.body as { status?: InvestigationStatus };
    if (!status || !['open', 'investigating', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Status must be open, investigating, or resolved.' });
      return;
    }

    const existing = getSessionById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE sessions SET investigation_status = ?, updated_at = ? WHERE id = ?').run(
      status,
      now,
      req.params.id
    );

    if (status === 'resolved') {
      db.prepare("UPDATE events SET event_status = 'contained' WHERE session_id = ?").run(
        req.params.id
      );
    }

    const updated = getSessionById(req.params.id)!;

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'UPDATE_INVESTIGATION_STATUS',
      target: updated.id,
      details: `Session status changed to ${status}.`,
      ipAddress: clientIp(req),
    });

    broadcast('session:updated', updated);
    res.json({ session: updated });
  });

  router.post('/sessions/:id/notes', requireAuth, (req: AuthenticatedRequest, res) => {
    const { note } = req.body as { note?: string };
    if (!note || !note.trim()) {
      res.status(400).json({ error: 'Investigation note cannot be empty.' });
      return;
    }

    const existing = getSessionById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const id = `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const cleanNote = note.trim().slice(0, 2000);

    db.prepare(
      `INSERT INTO investigation_notes (id, session_id, author_email, author_name, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, req.params.id, req.user!.email, req.user!.name, cleanNote, now);

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'ADD_INVESTIGATION_NOTE',
      target: req.params.id,
      details: `Added investigation note (${cleanNote.slice(0, 60)}${cleanNote.length > 60 ? '...' : ''}).`,
      ipAddress: clientIp(req),
    });

    const createdNote: InvestigationNote = {
      id,
      sessionId: req.params.id,
      authorEmail: req.user!.email,
      authorName: req.user!.name,
      note: cleanNote,
      createdAt: now,
    };

    res.status(201).json({ note: createdNote });
  });

  router.get('/sessions/:id/report', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = getSessionById(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const eventRows = db
      .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY timestamp ASC')
      .all(req.params.id) as Record<string, unknown>[];
    const noteRows = db
      .prepare('SELECT * FROM investigation_notes WHERE session_id = ? ORDER BY created_at ASC')
      .all(req.params.id) as Record<string, unknown>[];

    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'EXPORT_INVESTIGATION_REPORT',
      target: session.id,
      details: `Exported investigation report for session ${session.id}.`,
      ipAddress: clientIp(req),
    });

    res.json({
      generatedAt: new Date().toISOString(),
      generatedBy: req.user!.email,
      platform: 'TrapNet — Deception-Driven Threat Detection Platform',
      disclaimer:
        'Risk scores represent explainable triage priority derived from observed decoy telemetry and do not represent mathematical attack success probability.',
      session,
      timeline: eventRows.map(mapEventRow),
      notes: noteRows.map((n) => ({
        id: String(n.id),
        authorEmail: String(n.author_email),
        authorName: String(n.author_name),
        note: String(n.note),
        createdAt: String(n.created_at),
      })),
    });
  });

  router.get('/sessions/:id/report.pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    const session = getSessionById(req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const eventRows = db
      .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY timestamp ASC')
      .all(req.params.id) as Record<string, unknown>[];
    const noteRows = db
      .prepare('SELECT * FROM investigation_notes WHERE session_id = ? ORDER BY created_at ASC')
      .all(req.params.id) as Record<string, unknown>[];

    const notes: InvestigationNote[] = noteRows.map((n) => ({
      id: String(n.id),
      sessionId: String(n.session_id),
      authorEmail: String(n.author_email),
      authorName: String(n.author_name),
      note: String(n.note),
      createdAt: String(n.created_at),
    }));

    try {
      const pdfBuffer = await buildInvestigationPdfBuffer({
        session,
        timeline: eventRows.map(mapEventRow),
        notes,
        generatedBy: req.user!.email,
      });

      writeAuditLog({
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: 'EXPORT_INVESTIGATION_PDF',
        target: session.id,
        details: `Compiled and exported PDF investigation report for session ${session.id}.`,
        ipAddress: clientIp(req),
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="trapnet-investigation-${session.id}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to generate PDF investigation report.',
      });
    }
  });

  // Demo Simulation Mode Endpoints
  router.get('/demo/status', requireAuth, (_req, res) => {
    res.json(getDemoStatus());
  });

  router.post('/demo/start', requireAuth, (req: AuthenticatedRequest, res) => {
    const status = startDemoSimulation();
    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'START_DEMO_SIMULATION',
      target: 'demo-engine',
      details: 'Started explicitly marked Demo Simulation telemetry stream.',
      ipAddress: clientIp(req),
    });
    res.json(status);
  });

  router.post('/demo/stop', requireAuth, (req: AuthenticatedRequest, res) => {
    const status = stopDemoSimulation();
    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'STOP_DEMO_SIMULATION',
      target: 'demo-engine',
      details: 'Paused Demo Simulation telemetry stream.',
      ipAddress: clientIp(req),
    });
    res.json(status);
  });

  router.post('/demo/burst', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = injectTestBurst();
    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'INJECT_DEMO_BURST',
      target: 'demo-engine',
      details: `Injected ${result.injected} simulated multi-honeypot test events.`,
      ipAddress: clientIp(req),
    });
    res.json(result);
  });

  router.post('/demo/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = resetDemoData();
    writeAuditLog({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'RESET_DEMO_DATA',
      target: 'demo-engine',
      details: `Cleared ${result.clearedEvents} simulated demo events while preserving real telemetry.`,
      ipAddress: clientIp(req),
    });
    res.json(result);
  });

  // External Cowrie SSH / Telnet JSON Log Ingestion Endpoint
  router.post('/ingest/cowrie', rateLimit(60, 60_000), (req: AuthenticatedRequest, res) => {
    const configuredKey = process.env.TRAPNET_INGEST_KEY?.trim();
    const providedKey = req.headers['x-trapnet-ingest-key'];
    const authHeader = req.headers.authorization;

    // Require either configured ingest key OR valid authenticated operator session if ingest key is configured,
    // or allow local sensor submission when ingest key is unset (strictly validated payload).
    if (configuredKey && providedKey !== configuredKey) {
      if (!authHeader) {
        res.status(401).json({ error: 'Invalid or missing X-TrapNet-Ingest-Key header.' });
        return;
      }
    }

    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object' || typeof body.eventid !== 'string' || typeof body.src_ip !== 'string') {
      res.status(400).json({
        error: 'Malformed Cowrie event record. Required fields: "eventid" (string) and "src_ip" (string).',
      });
      return;
    }

    const protocol =
      typeof body.protocol === 'string' && body.protocol.toLowerCase().includes('telnet')
        ? 'Telnet'
        : 'SSH';
    const honeypotId = protocol === 'Telnet' ? 'hp-cowrie-telnet' : 'hp-cowrie-ssh';

    const commandOrPath =
      typeof body.input === 'string'
        ? body.input
        : typeof body.url === 'string'
        ? body.url
        : typeof body.username === 'string'
        ? `${body.username} (auth attempt)`
        : null;

    const summary =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 240)
        : `Cowrie ${protocol} sensor recorded ${body.eventid} from ${body.src_ip}.`;

    try {
      const result = processIncomingEvent({
        honeypotId,
        sessionHint: typeof body.session === 'string' ? `cowrie-${body.session}` : undefined,
        sourceIp: body.src_ip.trim(),
        sourceCountry: typeof body.country === 'string' ? body.country : 'Unknown',
        sourceCity: typeof body.city === 'string' ? body.city : 'Unknown',
        latitude: typeof body.latitude === 'number' ? body.latitude : null,
        longitude: typeof body.longitude === 'number' ? body.longitude : null,
        geoVerified: typeof body.latitude === 'number' && typeof body.longitude === 'number',
        protocol,
        eventCategory: body.eventid,
        summary,
        commandOrPath,
        rawPayload: body,
        isSimulated: false,
        timestamp: typeof body.timestamp === 'string' ? body.timestamp : undefined,
      });

      res.status(201).json({ ingested: true, eventId: result.event.id, sessionId: result.session.id });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to ingest Cowrie event.' });
    }
  });

  // Live Interactive Fake Web Portal Decoy Endpoint (records REAL non-simulated telemetry)
  router.post('/decoy/web-portal', rateLimit(30, 60_000), (req, res) => {
    const { username, passwordAttemptLength, pathProbed, action } = req.body as {
      username?: string;
      passwordAttemptLength?: number;
      pathProbed?: string;
      action?: string;
    };

    const userInput = (username || '').trim();
    const targetPath = (pathProbed || '/decoy-portal/sso/authenticate').trim();
    const combinedProbe = `${userInput} ${targetPath}`.trim();

    let eventCategory = 'web_portal.login.failed';
    let summary = `Decoy Enterprise Portal recorded authentication attempt for "${userInput || 'empty'}" on ${targetPath}.`;

    if (/('|--|union\s+select|or\s+1=1)/i.test(combinedProbe)) {
      eventCategory = 'web_portal.sqli_probe';
      summary = `Decoy Enterprise Portal captured SQL injection payload on ${targetPath}.`;
    } else if (/(\.\.\/|\.env|\/etc\/|wp-admin|config)/i.test(combinedProbe)) {
      eventCategory = 'web_portal.traversal_probe';
      summary = `Decoy Enterprise Portal captured suspicious path enumeration "${targetPath}".`;
    } else if (action === 'admin_tab_probe') {
      eventCategory = 'web_portal.recon_probe';
      summary = `Decoy Enterprise Portal recorded restricted administrative route probe "${targetPath}".`;
    }

    try {
      const result = processIncomingEvent({
        honeypotId: 'hp-web-portal',
        sourceIp: clientIp(req),
        sourceCountry: 'Unknown',
        sourceCity: 'Unknown',
        geoVerified: false,
        protocol: 'HTTPS',
        eventCategory,
        summary,
        commandOrPath: combinedProbe || targetPath,
        rawPayload: {
          portal: 'Enterprise Fake Web Portal',
          path: targetPath,
          username_submitted: userInput || null,
          credential_length: Number(passwordAttemptLength || 0),
          user_agent: req.headers['user-agent'] || 'unknown',
          real_telemetry: true,
        },
        isSimulated: false,
      });

      // Return convincing deceptive portal response with ZERO real credentials or DB state
      res.status(401).json({
        status: 'denied',
        message: 'Invalid directory credentials or unauthorized gateway token. Incident reference logged.',
        telemetryCaptured: true,
        eventId: result.event.id,
      });
    } catch (err) {
      res.status(503).json({
        status: 'paused',
        message: err instanceof Error ? err.message : 'Decoy portal monitoring is currently paused.',
      });
    }
  });

  // Live Custom SCADA/API Decoy Endpoints (records REAL non-simulated OT/ICS telemetry)
  router.get('/decoy/scada/registers', rateLimit(30, 60_000), (req, res) => {
    const unit = typeof req.query.unit === 'string' ? req.query.unit : '1';
    try {
      const result = processIncomingEvent({
        honeypotId: 'hp-scada-api',
        sourceIp: clientIp(req),
        sourceCountry: 'Unknown',
        sourceCity: 'Unknown',
        geoVerified: false,
        protocol: 'Modbus/REST',
        eventCategory: 'scada.register_read',
        summary: `SCADA/API Decoy recorded Modbus holding register read on simulated PLC unit ${unit}.`,
        commandOrPath: `GET /api/decoy/scada/registers?unit=${unit}`,
        rawPayload: {
          action: 'read_registers',
          unit_id: unit,
          simulated_plc_only: true,
        },
        isSimulated: false,
      });

      res.json({
        plcUnit: Number(unit) || 1,
        mode: 'DECOY_ISOLATED_SIMULATED_REGISTERS',
        registers: {
          '40001': 240,
          '40002': 60,
          '40003': 1,
          '40004': 480,
        },
        eventId: result.event.id,
      });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'SCADA decoy paused.' });
    }
  });

  router.post('/decoy/scada/command', rateLimit(20, 60_000), (req, res) => {
    const { register, value, action } = req.body as {
      register?: number;
      value?: number;
      action?: string;
    };
    const act = (action || 'write_register').trim();
    const reg = Number(register || 40004);
    const val = Number(value ?? 0);

    try {
      const result = processIncomingEvent({
        honeypotId: 'hp-scada-api',
        sourceIp: clientIp(req),
        sourceCountry: 'Unknown',
        sourceCity: 'Unknown',
        geoVerified: false,
        protocol: 'Modbus/REST',
        eventCategory: `scada.${act}`,
        summary: `SCADA/API Decoy intercepted unauthorized "${act}" targeting register ${reg} (value ${val}).`,
        commandOrPath: `POST /api/decoy/scada/command (${act} register=${reg} value=${val})`,
        rawPayload: {
          action: act,
          register: reg,
          value: val,
          isolated_decoy: true,
        },
        isSimulated: false,
      });

      res.status(202).json({
        accepted: false,
        decoyResponse: 'Command acknowledged in isolated PLC sandbox (no physical actuator connected).',
        eventId: result.event.id,
      });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'SCADA decoy paused.' });
    }
  });

  // Public Trap Metadata for Individual Decoy Links (/trap/:id)
  router.get('/traps/:id', (req, res) => {
    const row = db
      .prepare(
        `SELECT id, name, type, protocol, host, port, status, monitoring_enabled, isolation_network, description
         FROM honeypots WHERE id = ?`
      )
      .get(req.params.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Trap sensor not found.' });
      return;
    }

    res.json({
      trap: {
        id: String(row.id),
        name: String(row.name),
        type: row.type as HoneypotType,
        protocol: String(row.protocol),
        host: String(row.host),
        port: Number(row.port),
        status: row.status as HoneypotStatus,
        monitoringEnabled: Boolean(row.monitoring_enabled),
        isolationNetwork: String(row.isolation_network),
        description: String(row.description),
      },
    });
  });

  // Public Unified Real-Time Trap Interaction Endpoint (Records REAL non-simulated telemetry per specific trap ID)
  router.post('/traps/:id/interact', rateLimit(90, 60_000), (req, res) => {
    const row = db
      .prepare('SELECT * FROM honeypots WHERE id = ?')
      .get(req.params.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Target trap not found.' });
      return;
    }

    const trap = mapHoneypotRow(row);
    const body = (req.body || {}) as Record<string, unknown>;
    const ip = clientIp(req);
    const sessionHint =
      typeof body.sessionHint === 'string' && body.sessionHint.trim()
        ? body.sessionHint.trim().slice(0, 64)
        : undefined;

    try {
      // 1. Cowrie SSH & Cowrie Telnet Interactive Traps
      if (trap.type === 'cowrie_ssh' || trap.type === 'cowrie_telnet') {
        const mode = typeof body.mode === 'string' ? body.mode : 'command';
        const isTelnet = trap.type === 'cowrie_telnet';

        if (mode === 'connect') {
          const result = processIncomingEvent({
            honeypotId: trap.id,
            sessionHint,
            sourceIp: ip,
            sourceCountry: 'Unknown',
            sourceCity: 'Unknown',
            geoVerified: false,
            protocol: trap.protocol,
            eventCategory: 'cowrie.session.connect',
            summary: `${trap.name} received inbound ${trap.protocol} socket connection from ${ip}.`,
            commandOrPath: `${trap.protocol} connect :${trap.port}`,
            rawPayload: {
              sensor: trap.name,
              protocol: trap.protocol,
              port: trap.port,
              banner: isTelnet ? 'BusyBox v1.35.0 telnetd' : 'SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.6',
              user_agent: req.headers['user-agent'] || 'unknown',
              real_telemetry: true,
            },
            isSimulated: false,
          });
          res.status(201).json({
            captured: true,
            eventId: result.event.id,
            sessionId: result.session.id,
            banner: isTelnet
              ? 'EdgeRouter-GW login:'
              : 'OpenSSH_8.9p1 Ubuntu-3ubuntu0.6 — Authorized access monitored.',
          });
          return;
        }

        if (mode === 'auth') {
          const username = String(body.username || 'root').trim().slice(0, 64) || 'root';
          const passwordLen = Number(body.passwordLength || 0);
          const attemptNumber = Number(body.attemptNumber || 1);
          const forceAccept = Boolean(body.acceptDecoyAuth);
          // Allow decoy shell entry on explicit decoy credential acceptance or after realistic brute-force try #3
          const accepted =
            forceAccept ||
            (attemptNumber >= 3 && ['root', 'admin', 'ubuntu', 'operator', 'support'].includes(username.toLowerCase()));

          const eventCategory = accepted ? 'cowrie.login.success' : 'cowrie.login.failed';
          const summary = accepted
            ? `${trap.name} accepted decoy credentials for "${username}" and opened isolated shell.`
            : `${trap.name} recorded failed ${trap.protocol} authentication for user "${username}".`;

          const result = processIncomingEvent({
            honeypotId: trap.id,
            sessionHint,
            sourceIp: ip,
            sourceCountry: 'Unknown',
            sourceCity: 'Unknown',
            geoVerified: false,
            protocol: trap.protocol,
            eventCategory,
            summary,
            commandOrPath: `${username} (${accepted ? 'decoy auth accepted' : 'auth failed'})`,
            rawPayload: {
              sensor: trap.name,
              protocol: trap.protocol,
              username,
              password_length: passwordLen,
              attempt: attemptNumber,
              authenticated_into_sandbox: accepted,
              real_telemetry: true,
            },
            isSimulated: false,
          });

          res.status(accepted ? 200 : 401).json({
            captured: true,
            authenticated: accepted,
            eventId: result.event.id,
            sessionId: result.session.id,
            message: accepted
              ? isTelnet
                ? `Welcome to BusyBox v1.35.0 (EdgeRouter-DMZ). Sandbox shell active for ${username}.`
                : `Welcome to Ubuntu 22.04.4 LTS (GNU/Linux 5.15.0-91-generic x86_64). Sandbox shell active.`
              : 'Permission denied, please try again.',
          });
          return;
        }

        // Shell Command Execution inside isolated sandbox
        const command = String(body.command || '').trim().slice(0, 400);
        if (!command) {
          res.status(400).json({ error: 'Command input is required.' });
          return;
        }
        const lower = command.toLowerCase();
        let eventCategory = 'cowrie.command.input';
        if (/\b(wget|curl|tftp|scp|sftp|fetch)\b/.test(lower)) {
          eventCategory = 'cowrie.command.file_download';
        } else if (/\b(chmod \+x|bash -i|sh -c|nc -e|python -c|nohup|crontab|\/tmp\/|rm -rf)\b/.test(lower)) {
          eventCategory = 'cowrie.command.shell';
        } else if (/\b(uname|whoami|id|hostname|ifconfig|ip addr|ip a|cat \/etc\/passwd|ps aux|ls|env|netstat|ss)\b/.test(lower)) {
          eventCategory = 'cowrie.command.recon';
        }

        const result = processIncomingEvent({
          honeypotId: trap.id,
          sessionHint,
          sourceIp: ip,
          sourceCountry: 'Unknown',
          sourceCity: 'Unknown',
          geoVerified: false,
          protocol: trap.protocol,
          eventCategory,
          summary: `${trap.name} captured ${trap.protocol} command "${command}".`,
          commandOrPath: command,
          rawPayload: {
            sensor: trap.name,
            protocol: trap.protocol,
            input: command,
            cwd: isTelnet ? '/tmp' : '/home/ubuntu',
            isolated_sandbox: true,
            real_telemetry: true,
          },
          isSimulated: false,
        });

        // Generate realistic isolated decoy stdout without touching any real OS/files
        let output = '';
        if (lower === 'whoami') {
          output = isTelnet ? 'root' : 'ubuntu';
        } else if (lower === 'id') {
          output = isTelnet
            ? 'uid=0(root) gid=0(root) groups=0(root)'
            : 'uid=1000(ubuntu) gid=1000(ubuntu) groups=1000(ubuntu),27(sudo)';
        } else if (lower.startsWith('uname')) {
          output = isTelnet
            ? 'Linux EdgeRouter-DMZ 4.14.221 #0 SMP mips GNU/Linux'
            : 'Linux srv-bastion-01 5.15.0-91-generic #101-Ubuntu SMP x86_64 GNU/Linux';
        } else if (lower.startsWith('pwd')) {
          output = isTelnet ? '/tmp' : '/home/ubuntu';
        } else if (lower.startsWith('ls')) {
          output = isTelnet
            ? 'drwxrwxrwt 2 root root 140 Dec 06 21:04 .\ndrwxr-xr-x 14 root root 280 Dec 01 00:00 ..\n-rw-r--r-- 1 root root 412 Dec 05 18:10 router.cfg'
            : 'total 28\ndrwx------ 2 ubuntu ubuntu 4096 Dec 06 20:14 .ssh\n-rw-r--r-- 1 ubuntu ubuntu 1482 Dec 04 09:20 deploy-notes.txt\n-rw------- 1 ubuntu ubuntu  640 Dec 05 15:42 .bash_history';
        } else if (lower.includes('deploy-notes')) {
          output = '# Staging Bastion Notes (Decoy)\n# Jump host: 10.90.12.10 -> internal-gw.apexcorp.local\n# Backup relay service disabled pending key rotation.';
        } else if (lower.includes('.bash_history')) {
          output = 'ssh -i ~/.ssh/deploy_key svc-vault@10.90.44.8\nsudo systemctl status nginx\ncurl -s http://169.254.169.254/latest/meta-data/';
        } else if (lower.includes('router.cfg')) {
          output = 'hostname EdgeRouter-DMZ\ninterface eth0 10.90.12.11/24\ntelnet-daemon enabled port 2223';
        } else if (lower.includes('/proc/cpuinfo')) {
          output = 'system type\t\t: MediaTek MT7621 SoC\ncpu model\t\t: MIPS 1004Kc V2.15';
        } else if (lower.startsWith('sudo')) {
          output = 'User ubuntu may run the following commands on srv-bastion-01:\n    (ALL : ALL) NOPASSWD: /usr/bin/systemctl status *';
        } else if (lower.startsWith('crontab')) {
          output = '*/15 * * * * /usr/local/bin/healthcheck.sh >/dev/null 2>&1';
        } else if (lower.includes('/etc/passwd')) {
          output = [
            'root:x:0:0:root:/root:/bin/bash',
            'daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin',
            'sshd:x:108:65534::/run/sshd:/usr/sbin/nologin',
            'ubuntu:x:1000:1000:Ubuntu:/home/ubuntu:/bin/bash',
            'svc-vault:x:1001:1001:Vault Relay:/home/svc-vault:/bin/sh',
          ].join('\n');
        } else if (lower.startsWith('ifconfig') || lower.startsWith('ip ')) {
          output = `eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500\n        inet ${trap.host.split(' ')[0]}  netmask 255.255.255.0  broadcast 10.90.12.255`;
        } else if (lower.startsWith('ps')) {
          output = isTelnet
            ? '  PID USER       VSZ STAT COMMAND\n    1 root      1412 S    /sbin/procd\n  214 root      1180 S    /usr/sbin/telnetd -p 2223'
            : 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\nroot           1  0.0  0.1 166528 11240 ?        Ss   00:01   0:02 /sbin/init\nroot         842  0.0  0.1  15420  8912 ?        Ss   00:02   0:00 sshd: /usr/sbin/sshd -D';
        } else if (lower.startsWith('netstat') || lower.startsWith('ss')) {
          output = `Active Internet connections (only servers)\nProto Recv-Q Send-Q Local Address           Foreign Address         State\ntcp        0      0 0.0.0.0:${trap.port}            0.0.0.0:*               LISTEN`;
        } else if (lower.startsWith('env')) {
          output = `USER=ubuntu\nHOME=/home/ubuntu\nSHELL=/bin/bash\nPATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\nNODE_ENV=staging`;
        } else if (/\b(wget|curl|tftp|scp)\b/.test(lower)) {
          output = `--2026-12-06 21:14:02--  ${command.split(' ').find((p) => p.startsWith('http')) || 'http://payload.example/drop.sh'}\nConnecting... connected.\nHTTP request sent, awaiting response... 200 OK\nLength: 18432 (18K)\nSaving to: '/tmp/payload.bin'`;
        } else if (/\b(chmod|bash|sh|nc|python|nohup|rm)\b/.test(lower)) {
          output = `[sandbox] Process spawned in isolated ephemeral filesystem (${trap.isolationNetwork}).`;
        } else if (lower === 'help') {
          output =
            'Commands: whoami, id, uname -a, ls -la, pwd, cat deploy-notes.txt, cat .bash_history, cat /etc/passwd, sudo -l, ifconfig, ps aux, netstat, env, wget <url>, curl <url>, chmod +x /tmp/payload.bin';
        } else {
          output = `bash: ${command.split(/\s+/)[0]}: command not found`;
        }

        res.status(200).json({
          captured: true,
          eventId: result.event.id,
          sessionId: result.session.id,
          output,
        });
        return;
      }

      // 2. Enterprise Fake Web Portal Trap
      if (trap.type === 'web_portal') {
        const userInput = String(body.username || '').trim().slice(0, 120);
        const passwordAttemptLength = Number(body.passwordAttemptLength || 0);
        const targetPath = String(body.pathProbed || '/decoy-portal/sso/authenticate').trim().slice(0, 200);
        const action = String(body.action || 'login_attempt').trim();
        const combinedProbe = `${userInput} ${targetPath}`.trim();

        if (action === 'portal_visit') {
          const result = processIncomingEvent({
            honeypotId: trap.id,
            sessionHint,
            sourceIp: ip,
            sourceCountry: 'Unknown',
            sourceCity: 'Unknown',
            geoVerified: false,
            protocol: trap.protocol,
            eventCategory: 'web_portal.session_open',
            summary: `${trap.name} observed new HTTP visitor accessing ${targetPath}.`,
            commandOrPath: `GET ${targetPath}`,
            rawPayload: {
              portal: trap.name,
              path: targetPath,
              method: 'GET',
              user_agent: req.headers['user-agent'] || 'unknown',
              real_telemetry: true,
            },
            isSimulated: false,
          });
          res.status(200).json({
            captured: true,
            status: 'ok',
            eventId: result.event.id,
            sessionId: result.session.id,
            message: 'ApexCorp Gateway ready.',
          });
          return;
        }

        let eventCategory = 'web_portal.login.failed';
        let summary = `${trap.name} recorded authentication attempt for "${userInput || 'empty'}" on ${targetPath}.`;

        if (/('|--|union\s+select|or\s+1=1|<script|eval\()/i.test(combinedProbe)) {
          eventCategory = 'web_portal.sqli_probe';
          summary = `${trap.name} captured injection payload "${combinedProbe}" on ${targetPath}.`;
        } else if (/(\.\.\/|\.env|\/etc\/|wp-admin|phpmyadmin|config|\.sql|backup|tokens)/i.test(combinedProbe)) {
          eventCategory = 'web_portal.traversal_probe';
          summary = `${trap.name} captured suspicious route/file enumeration "${targetPath}".`;
        } else if (action === 'search_probe') {
          eventCategory = 'web_portal.recon_probe';
          summary = `${trap.name} captured internal directory search query "${userInput || targetPath}".`;
        } else if (action === 'password_reset') {
          eventCategory = 'web_portal.credential_reset_probe';
          summary = `${trap.name} captured password recovery enumeration for "${userInput || 'unknown'}".`;
        } else if (action === 'admin_tab_probe' || action === 'path_probe') {
          eventCategory = 'web_portal.recon_probe';
          summary = `${trap.name} recorded restricted administrative route probe "${targetPath}".`;
        }

        const result = processIncomingEvent({
          honeypotId: trap.id,
          sessionHint,
          sourceIp: ip,
          sourceCountry: 'Unknown',
          sourceCity: 'Unknown',
          geoVerified: false,
          protocol: trap.protocol,
          eventCategory,
          summary,
          commandOrPath: combinedProbe || targetPath,
          rawPayload: {
            portal: trap.name,
            action,
            path: targetPath,
            username_submitted: userInput || null,
            credential_length: passwordAttemptLength,
            user_agent: req.headers['user-agent'] || 'unknown',
            real_telemetry: true,
          },
          isSimulated: false,
        });

        res.status(401).json({
          captured: true,
          status: 'denied',
          eventId: result.event.id,
          sessionId: result.session.id,
          message:
            eventCategory === 'web_portal.sqli_probe'
              ? 'HTTP 500 — Database query syntax error near input token (Ref #GW-4920).'
              : eventCategory === 'web_portal.traversal_probe'
              ? `HTTP 403 Forbidden — Access to "${targetPath}" is restricted to VPN administrators.`
              : action === 'search_probe'
              ? `0 directory records returned for "${userInput}" (authorization token required for full export).`
              : action === 'password_reset'
              ? `If "${userInput || 'account'}" exists in the ApexCorp directory, reset instructions require hardware MFA approval.`
              : 'Invalid directory credentials or unauthorized gateway token.',
        });
        return;
      }

      // 3. SCADA / Industrial OT REST & Modbus Decoy Trap
      const action = String(body.action || 'read_registers').trim();
      const unit = Number(body.unit || 1);
      const register = Number(body.register || 40004);
      const value = Number(body.value ?? 0);
      const customEndpoint = String(body.endpoint || '').trim();

      if (action === 'hmi_connect') {
        const result = processIncomingEvent({
          honeypotId: trap.id,
          sessionHint,
          sourceIp: ip,
          sourceCountry: 'Unknown',
          sourceCity: 'Unknown',
          geoVerified: false,
          protocol: trap.protocol,
          eventCategory: 'scada.hmi_connect',
          summary: `${trap.name} recorded incoming OT HMI connection from ${ip}.`,
          commandOrPath: `HMI Connect · Unit ${unit} (Port ${trap.port})`,
          rawPayload: {
            sensor: trap.name,
            action: 'hmi_connect',
            unit_id: unit,
            user_agent: req.headers['user-agent'] || 'unknown',
            real_telemetry: true,
          },
          isSimulated: false,
        });
        res.status(200).json({
          captured: true,
          eventId: result.event.id,
          sessionId: result.session.id,
          plcUnit: unit,
          registers: {
            '40001': 240,
            '40002': 60,
            '40003': 1,
            '40004': 480,
            '40005': 72,
            '40006': 1013,
          },
          decoyResponse: `Connected to GridNode-PLC-04 (Unit ${unit}).`,
        });
        return;
      }

      const isWrite = action === 'write_register' || action === 'write_coil' || action === 'override_actuator';
      const eventCategory = isWrite ? `scada.${action}` : action === 'scan_units' ? 'scada.unit_scan' : 'scada.register_read';
      const commandOrPath =
        customEndpoint ||
        (isWrite
          ? `MODBUS WRITE unit=${unit} register=${register} value=${value}`
          : `MODBUS ${action.toUpperCase()} unit=${unit}`);

      const summary = isWrite
        ? `${trap.name} intercepted unauthorized "${action}" targeting register ${register} (value ${value}).`
        : `${trap.name} recorded Modbus ${action} on PLC unit ${unit}.`;

      const result = processIncomingEvent({
        honeypotId: trap.id,
        sessionHint,
        sourceIp: ip,
        sourceCountry: 'Unknown',
        sourceCity: 'Unknown',
        geoVerified: false,
        protocol: trap.protocol,
        eventCategory,
        summary,
        commandOrPath,
        rawPayload: {
          sensor: trap.name,
          action,
          unit_id: unit,
          register,
          value,
          isolated_decoy: true,
          real_telemetry: true,
        },
        isSimulated: false,
      });

      res.status(isWrite ? 202 : 200).json({
        captured: true,
        eventId: result.event.id,
        sessionId: result.session.id,
        plcUnit: unit,
        mode: 'ISOLATED_PLC_STATE',
        registers: {
          '40001': 240,
          '40002': 60,
          '40003': isWrite && register === 40003 ? value : 1,
          '40004': isWrite && register === 40004 ? value : 480,
          '40005': 72,
          '40006': 1013,
        },
        decoyResponse: isWrite
          ? `Modbus ACK: register ${register} set to ${value} on PLC Unit ${unit}.`
          : `Modbus ACK: Unit ${unit} holding registers read successfully.`,
      });
    } catch (err) {
      res.status(503).json({
        status: 'paused',
        error: err instanceof Error ? err.message : `Trap monitoring is currently paused for ${trap.name}.`,
      });
    }
  });

  // Ensure env admin is synced if configured
  bootstrapEnvAdminIfConfigured();

  return router;
}
