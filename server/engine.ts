import { db } from './db.ts';
import type {
  MitreEvidence,
  RiskBreakdown,
  RiskFactorDetail,
  Severity,
  ThreatEvent,
  ThreatSession,
} from '../shared/types.ts';

export interface IncomingNormalizedInput {
  honeypotId: string;
  sessionHint?: string;
  sourceIp: string;
  sourceCountry?: string;
  sourceCity?: string;
  latitude?: number | null;
  longitude?: number | null;
  geoVerified?: boolean;
  protocol?: string;
  eventCategory: string;
  severityHint?: Severity;
  summary: string;
  commandOrPath?: string | null;
  rawPayload: Record<string, unknown>;
  isSimulated: boolean;
  timestamp?: string;
}

type WsBroadcaster = (type: 'event:created' | 'session:updated', payload: unknown) => void;

let broadcaster: WsBroadcaster | null = null;

export function registerEventBroadcaster(fn: WsBroadcaster): void {
  broadcaster = fn;
}

const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function maxSeverity(a: Severity, b: Severity): Severity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

interface BehaviourAnalysisResult {
  indicators: string[];
  severity: Severity;
  stages: string[];
  mitreCandidates: MitreEvidence[];
  riskContribution: number;
}

export function analyzeBehaviour(
  category: string,
  commandOrPath: string | null | undefined,
  protocol: string,
  rawPayload: Record<string, unknown>,
  priorAuthFailures: number
): BehaviourAnalysisResult {
  const indicators: string[] = [];
  const stages: string[] = [];
  const mitreCandidates: MitreEvidence[] = [];
  let severity: Severity = 'low';
  let riskContribution = 6;

  const cmd = (commandOrPath || '').toLowerCase();
  const cat = category.toLowerCase();

  // Stage 1: Initial connection / probe
  if (
    cat.includes('connect') ||
    cat.includes('probe') ||
    cat.includes('scan') ||
    cat.includes('session_open')
  ) {
    stages.push('Initial Contact');
  }

  // Rule 1: Authentication attempts & repeated failures
  if (cat.includes('auth') || cat.includes('login')) {
    stages.push('Authentication Attempt');
    if (cat.includes('failed')) {
      indicators.push('Authentication Failure');
      severity = maxSeverity(severity, 'medium');
      riskContribution += 8;
      if (priorAuthFailures >= 2) {
        indicators.push('Repeated Authentication Failures');
        severity = maxSeverity(severity, 'high');
        riskContribution += 10;
        mitreCandidates.push({
          techniqueId: 'T1110',
          techniqueName: 'Brute Force',
          tactic: 'Credential Access',
          description: 'Multiple failed authentication attempts observed against a decoy service.',
          evidenceSummary: `${priorAuthFailures + 1} failed login attempts recorded in this session.`,
        });
      }
    } else if (cat.includes('success')) {
      indicators.push('Decoy Credential Acceptance');
      severity = maxSeverity(severity, 'high');
      riskContribution += 14;
      mitreCandidates.push({
        techniqueId: 'T1078',
        techniqueName: 'Valid Accounts (Decoy)',
        tactic: 'Initial Access',
        description: 'Attacker authenticated into an isolated decoy shell using captured credentials.',
        evidenceSummary: `Interactive decoy session authenticated via ${protocol}.`,
      });
    }
  }

  // Rule 2: Reconnaissance commands
  if (
    /\b(uname|whoami|id|hostname|ifconfig|ip addr|ip a|cat \/etc\/passwd|ps aux|ls -la|env|netstat|ss -tulpn)\b/.test(
      cmd
    ) ||
    cat.includes('recon') ||
    cat.includes('discovery')
  ) {
    indicators.push('System Reconnaissance Activity');
    stages.push('Discovery & Enumeration');
    severity = maxSeverity(severity, 'medium');
    riskContribution += 12;

    if (/\b(whoami|id|cat \/etc\/passwd)\b/.test(cmd)) {
      mitreCandidates.push({
        techniqueId: 'T1033',
        techniqueName: 'System Owner/User Discovery',
        tactic: 'Discovery',
        description: 'Commands executed to identify active accounts or user directories inside the decoy.',
        evidenceSummary: `Captured command "${commandOrPath}" enumerates system user context.`,
      });
    } else {
      mitreCandidates.push({
        techniqueId: 'T1082',
        techniqueName: 'System Information Discovery',
        tactic: 'Discovery',
        description: 'Commands executed to inspect operating system, kernel, or network configuration.',
        evidenceSummary: `Captured command "${commandOrPath}" queries decoy host environment.`,
      });
    }
  }

  // Rule 3: File-transfer attempts
  if (
    /\b(wget|curl|tftp|scp|sftp|fetch)\b/.test(cmd) ||
    cat.includes('file_download') ||
    cat.includes('transfer')
  ) {
    indicators.push('File-Transfer Attempt');
    stages.push('Payload Staging');
    severity = maxSeverity(severity, 'critical');
    riskContribution += 22;
    mitreCandidates.push({
      techniqueId: 'T1105',
      techniqueName: 'Ingress Tool Transfer',
      tactic: 'Command and Control',
      description: 'Attempt to retrieve external payloads or scripts into the decoy filesystem.',
      evidenceSummary: `Observed transfer utility or download request: "${commandOrPath || category}".`,
    });
  }

  // Rule 4: Suspicious shell execution / persistence
  if (
    /\b(chmod \+x|bash -i|sh -c|nc -e|python -c|nohup|crontab|\/tmp\/|rm -rf)\b/.test(cmd) ||
    cat.includes('shell') ||
    cat.includes('execution')
  ) {
    indicators.push('Suspicious Shell Execution');
    stages.push('Execution');
    severity = maxSeverity(severity, 'critical');
    riskContribution += 20;
    mitreCandidates.push({
      techniqueId: 'T1059.004',
      techniqueName: 'Command and Scripting Interpreter: Unix Shell',
      tactic: 'Execution',
      description: 'Interactive shell commands or script execution invoked inside the isolated decoy shell.',
      evidenceSummary: `Shell command "${commandOrPath}" attempted execution in decoy workspace.`,
    });
  }

  // Rule 5: Unusual Web Portal probes (SQLi, Path Traversal, Admin Bypass)
  if (
    /(' or 1=1|union select|\.\.\/|\/admin\/config|\/\.env|wp-login|phpmyadmin|eval\(|<script)/i.test(cmd) ||
    cat.includes('sqli') ||
    cat.includes('traversal') ||
    cat.includes('web_exploit')
  ) {
    indicators.push('Unusual Web Request Pattern');
    stages.push('Application Probing');
    severity = maxSeverity(severity, 'high');
    riskContribution += 18;
    mitreCandidates.push({
      techniqueId: 'T1190',
      techniqueName: 'Exploit Public-Facing Application',
      tactic: 'Initial Access',
      description: 'Suspicious SQL injection, path traversal, or configuration probing sent to the fake web portal.',
      evidenceSummary: `HTTP payload/path "${commandOrPath}" matched application probe pattern.`,
    });
  }

  // Rule 6: SCADA / OT unauthorized command or register write
  if (
    cat.includes('scada') ||
    cat.includes('modbus') ||
    /\b(write_coil|write_register|override|actuator|plc|valve)\b/i.test(cmd) ||
    rawPayload.action === 'write_register' ||
    rawPayload.action === 'write_coil'
  ) {
    indicators.push('Unauthorized OT/SCADA Command');
    stages.push('OT Process Manipulation');
    severity = maxSeverity(
      severity,
      rawPayload.action === 'write_register' || rawPayload.action === 'write_coil' || cat.includes('write')
        ? 'critical'
        : 'high'
    );
    riskContribution += 20;
    mitreCandidates.push({
      techniqueId: 'T0855',
      techniqueName: 'Unauthorized Command Message (ICS)',
      tactic: 'Impair Process Control',
      description: 'Attempt to read restricted PLC registers or send state-changing commands to the SCADA decoy.',
      evidenceSummary: `SCADA decoy received "${commandOrPath || category}" targeting simulated PLC registers.`,
    });
  }

  if (indicators.length === 0) {
    indicators.push('Decoy Perimeter Interaction');
  }

  return {
    indicators: Array.from(new Set(indicators)),
    severity,
    stages: Array.from(new Set(stages)),
    mitreCandidates,
    riskContribution,
  };
}

export function calculateExplainableRiskScore(sessionEvents: {
  severity: Severity;
  behaviourIndicators: string[];
  commandOrPath: string | null;
  eventCategory: string;
}[]): RiskBreakdown {
  const count = sessionEvents.length;

  // 1. Severity Factor (max 25)
  let highest: Severity = 'low';
  for (const ev of sessionEvents) {
    highest = maxSeverity(highest, ev.severity);
  }
  const severityScoreMap: Record<Severity, number> = {
    low: 6,
    medium: 13,
    high: 20,
    critical: 25,
  };
  const severityScore = severityScoreMap[highest];

  // 2. Frequency Factor (max 20)
  const frequencyScore = Math.min(20, count * 3 + (count >= 5 ? 3 : 0));

  // 3. Behaviour Factor (max 30)
  const uniqueIndicators = new Set<string>();
  for (const ev of sessionEvents) {
    for (const ind of ev.behaviourIndicators) {
      uniqueIndicators.add(ind);
    }
  }
  let behaviourPoints = 0;
  if (uniqueIndicators.has('Authentication Failure')) behaviourPoints += 4;
  if (uniqueIndicators.has('Repeated Authentication Failures')) behaviourPoints += 7;
  if (uniqueIndicators.has('Decoy Credential Acceptance')) behaviourPoints += 6;
  if (uniqueIndicators.has('System Reconnaissance Activity')) behaviourPoints += 7;
  if (uniqueIndicators.has('Suspicious Shell Execution')) behaviourPoints += 10;
  if (uniqueIndicators.has('File-Transfer Attempt')) behaviourPoints += 10;
  if (uniqueIndicators.has('Unusual Web Request Pattern')) behaviourPoints += 9;
  if (uniqueIndicators.has('Unauthorized OT/SCADA Command')) behaviourPoints += 10;
  if (behaviourPoints === 0 && uniqueIndicators.size > 0) behaviourPoints = 4;
  const behaviourScore = Math.min(30, behaviourPoints);

  // 4. Progression Factor (max 15)
  const observedStages = new Set<string>();
  for (const ev of sessionEvents) {
    const cat = ev.eventCategory.toLowerCase();
    const cmd = (ev.commandOrPath || '').toLowerCase();
    if (
      cat.includes('connect') ||
      cat.includes('probe') ||
      cat.includes('scan') ||
      cat.includes('session_open')
    ) {
      observedStages.add('contact');
    }
    if (cat.includes('auth') || cat.includes('login')) observedStages.add('auth');
    if (
      ev.behaviourIndicators.includes('System Reconnaissance Activity') ||
      cat.includes('recon')
    ) {
      observedStages.add('recon');
    }
    if (
      ev.behaviourIndicators.includes('Suspicious Shell Execution') ||
      ev.behaviourIndicators.includes('File-Transfer Attempt') ||
      ev.behaviourIndicators.includes('Unauthorized OT/SCADA Command') ||
      ev.behaviourIndicators.includes('Unusual Web Request Pattern') ||
      cmd.includes('wget') ||
      cmd.includes('curl')
    ) {
      observedStages.add('action');
    }
  }
  const stageCount = observedStages.size;
  const progressionScore =
    stageCount >= 4 ? 15 : stageCount === 3 ? 12 : stageCount === 2 ? 8 : 4;

  // 5. Confidence Factor (max 10)
  const hasPayloadOrCommand = sessionEvents.some((e) => Boolean(e.commandOrPath));
  const confidenceScore =
    count >= 3 && hasPayloadOrCommand ? 10 : count >= 2 || hasPayloadOrCommand ? 7 : 4;

  const total = Math.min(
    100,
    severityScore + frequencyScore + behaviourScore + progressionScore + confidenceScore
  );

  const factors: RiskFactorDetail[] = [
    {
      key: 'severity',
      label: 'Severity Factor',
      score: severityScore,
      maxScore: 25,
      explanation: `Highest observed event severity in this session is "${highest.toUpperCase()}".`,
    },
    {
      key: 'frequency',
      label: 'Frequency Factor',
      score: frequencyScore,
      maxScore: 20,
      explanation: `${count} correlated interaction${count === 1 ? '' : 's'} captured inside this decoy session window.`,
    },
    {
      key: 'behaviour',
      label: 'Behaviour Factor',
      score: behaviourScore,
      maxScore: 30,
      explanation: `${uniqueIndicators.size} distinct behaviour pattern${uniqueIndicators.size === 1 ? '' : 's'} matched (${Array.from(uniqueIndicators).slice(0, 3).join(', ')}).`,
    },
    {
      key: 'progression',
      label: 'Progression Factor',
      score: progressionScore,
      maxScore: 15,
      explanation: `Observed ${stageCount} distinct activity stage${stageCount === 1 ? '' : 's'} across the session sequence.`,
    },
    {
      key: 'confidence',
      label: 'Confidence Factor',
      score: confidenceScore,
      maxScore: 10,
      explanation: hasPayloadOrCommand
        ? 'Direct command, credential, or request payload captured by the decoy sensor.'
        : 'Connection-level metadata recorded without deep payload inspection.',
    },
  ];

  return {
    total,
    factors,
    summary:
      'Explainable triage score (0–100) derived strictly from observed decoy telemetry. Does not represent mathematical attack success probability.',
  };
}

export function processIncomingEvent(input: IncomingNormalizedInput): {
  event: ThreatEvent;
  session: ThreatSession;
} {
  const honeypot = db
    .prepare('SELECT * FROM honeypots WHERE id = ?')
    .get(input.honeypotId) as
    | {
        id: string;
        name: string;
        protocol: string;
        status: string;
        monitoring_enabled: number;
      }
    | undefined;

  if (!honeypot) {
    throw new Error(`Unknown target honeypot "${input.honeypotId}".`);
  }
  if (!honeypot.monitoring_enabled || honeypot.status === 'paused') {
    throw new Error(`Monitoring is currently paused for "${honeypot.name}".`);
  }

  const timestamp = input.timestamp || new Date().toISOString();
  const protocol = input.protocol || honeypot.protocol;

  // Step 4: Session correlation (use explicit sessionHint or correlate within 15-min window per IP + honeypot + simulation flag)
  let sessionRow:
    | {
        id: string;
        source_ip: string;
        source_country: string;
        source_city: string;
        latitude: number | null;
        longitude: number | null;
        geo_verified: number;
        honeypot_id: string;
        honeypot_name: string;
        protocol: string;
        first_seen: string;
        last_seen: string;
        event_count: number;
        overall_severity: Severity;
        risk_score: number;
        risk_breakdown_json: string;
        mitre_techniques_json: string;
        investigation_status: 'open' | 'investigating' | 'resolved';
        is_simulated: number;
        updated_at: string;
      }
    | undefined;

  if (input.sessionHint) {
    sessionRow = db
      .prepare('SELECT * FROM sessions WHERE id = ?')
      .get(input.sessionHint) as typeof sessionRow;
  }

  if (!sessionRow) {
    const windowCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    sessionRow = db
      .prepare(
        `SELECT * FROM sessions
         WHERE source_ip = ? AND honeypot_id = ? AND is_simulated = ? AND last_seen >= ?
         ORDER BY last_seen DESC LIMIT 1`
      )
      .get(input.sourceIp, honeypot.id, input.isSimulated ? 1 : 0, windowCutoff) as typeof sessionRow;
  }

  const sessionId =
    sessionRow?.id ||
    input.sessionHint ||
    `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  // Check prior auth failures in this session for brute-force correlation
  const priorAuthRow = sessionRow
    ? (db
        .prepare(
          `SELECT COUNT(*) as cnt FROM events WHERE session_id = ? AND lower(event_category) LIKE '%failed%'`
        )
        .get(sessionId) as { cnt: number })
    : { cnt: 0 };

  // Step 5: Behaviour analysis
  const analysis = analyzeBehaviour(
    input.eventCategory,
    input.commandOrPath,
    protocol,
    input.rawPayload,
    priorAuthRow.cnt
  );
  const eventSeverity = input.severityHint
    ? maxSeverity(analysis.severity, input.severityHint)
    : analysis.severity;

  const primaryMitre = analysis.mitreCandidates[0] || null;
  const eventId = `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const tx = db.transaction(() => {
    if (!sessionRow) {
      const initialBreakdown = calculateExplainableRiskScore([
        {
          severity: eventSeverity,
          behaviourIndicators: analysis.indicators,
          commandOrPath: input.commandOrPath || null,
          eventCategory: input.eventCategory,
        },
      ]);
      db.prepare(
        `INSERT INTO sessions (
          id, source_ip, source_country, source_city, latitude, longitude, geo_verified,
          honeypot_id, honeypot_name, protocol, first_seen, last_seen, event_count,
          overall_severity, risk_score, risk_breakdown_json, mitre_techniques_json,
          investigation_status, is_simulated, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        sessionId,
        input.sourceIp,
        input.sourceCountry || 'Unknown',
        input.sourceCity || 'Unknown',
        input.latitude ?? null,
        input.longitude ?? null,
        input.geoVerified ? 1 : 0,
        honeypot.id,
        honeypot.name,
        protocol,
        timestamp,
        timestamp,
        0,
        eventSeverity,
        initialBreakdown.total,
        JSON.stringify(initialBreakdown),
        JSON.stringify(analysis.mitreCandidates),
        'open',
        input.isSimulated ? 1 : 0,
        timestamp
      );
    }

    db.prepare(
      `INSERT INTO events (
        id, session_id, honeypot_id, honeypot_name, timestamp, source_ip, source_country,
        geo_verified, protocol, event_category, severity, summary, command_or_path,
        raw_payload_json, behaviour_indicators_json, mitre_technique_id, mitre_technique_name,
        risk_contribution, event_status, is_simulated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      eventId,
      sessionId,
      honeypot.id,
      honeypot.name,
      timestamp,
      input.sourceIp,
      input.sourceCountry || 'Unknown',
      input.geoVerified ? 1 : 0,
      protocol,
      input.eventCategory,
      eventSeverity,
      input.summary,
      input.commandOrPath || null,
      JSON.stringify(input.rawPayload),
      JSON.stringify(analysis.indicators),
      primaryMitre?.techniqueId || null,
      primaryMitre?.techniqueName || null,
      analysis.riskContribution,
      'correlated',
      input.isSimulated ? 1 : 0
    );

    // Recompute session totals, explainable risk score, and merged MITRE evidence
    const allSessionEvents = db
      .prepare('SELECT * FROM events WHERE session_id = ? ORDER BY timestamp ASC')
      .all(sessionId) as {
      severity: Severity;
      behaviour_indicators_json: string;
      command_or_path: string | null;
      event_category: string;
      raw_payload_json: string;
      protocol: string;
    }[];

    const parsedForRisk = allSessionEvents.map((row) => ({
      severity: row.severity,
      behaviourIndicators: JSON.parse(row.behaviour_indicators_json) as string[],
      commandOrPath: row.command_or_path,
      eventCategory: row.event_category,
    }));

    const updatedBreakdown = calculateExplainableRiskScore(parsedForRisk);

    let overallSeverity: Severity = 'low';
    const existingMitreRaw = sessionRow
      ? (JSON.parse(sessionRow.mitre_techniques_json) as MitreEvidence[])
      : [];
    const mitreMap = new Map<string, MitreEvidence>();
    for (const m of existingMitreRaw) {
      mitreMap.set(m.techniqueId, m);
    }
    for (const m of analysis.mitreCandidates) {
      mitreMap.set(m.techniqueId, m);
    }
    for (const ev of parsedForRisk) {
      overallSeverity = maxSeverity(overallSeverity, ev.severity);
    }

    db.prepare(
      `UPDATE sessions SET
        last_seen = ?,
        event_count = ?,
        overall_severity = ?,
        risk_score = ?,
        risk_breakdown_json = ?,
        mitre_techniques_json = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(
      timestamp,
      allSessionEvents.length,
      overallSeverity,
      updatedBreakdown.total,
      JSON.stringify(updatedBreakdown),
      JSON.stringify(Array.from(mitreMap.values())),
      timestamp,
      sessionId
    );

    db.prepare(
      `UPDATE honeypots SET interaction_count = interaction_count + 1, last_activity = ? WHERE id = ?`
    ).run(timestamp, honeypot.id);
  });

  tx();

  const savedEvent = getEventById(eventId)!;
  const savedSession = getSessionById(sessionId)!;

  if (broadcaster) {
    broadcaster('event:created', { event: savedEvent, session: savedSession });
  }

  return { event: savedEvent, session: savedSession };
}

export function mapEventRow(row: Record<string, unknown>): ThreatEvent {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    honeypotId: String(row.honeypot_id),
    honeypotName: String(row.honeypot_name),
    timestamp: String(row.timestamp),
    sourceIp: String(row.source_ip),
    sourceCountry: String(row.source_country),
    geoVerified: Boolean(row.geo_verified),
    protocol: String(row.protocol),
    eventCategory: String(row.event_category),
    severity: row.severity as Severity,
    summary: String(row.summary),
    commandOrPath: row.command_or_path ? String(row.command_or_path) : null,
    rawPayload: JSON.parse(String(row.raw_payload_json || '{}')),
    behaviourIndicators: JSON.parse(String(row.behaviour_indicators_json || '[]')),
    mitreTechniqueId: row.mitre_technique_id ? String(row.mitre_technique_id) : null,
    mitreTechniqueName: row.mitre_technique_name ? String(row.mitre_technique_name) : null,
    riskContribution: Number(row.risk_contribution || 0),
    eventStatus: row.event_status as ThreatEvent['eventStatus'],
    isSimulated: Boolean(row.is_simulated),
  };
}

export function mapSessionRow(row: Record<string, unknown>): ThreatSession {
  return {
    id: String(row.id),
    sourceIp: String(row.source_ip),
    sourceCountry: String(row.source_country),
    sourceCity: String(row.source_city),
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    geoVerified: Boolean(row.geo_verified),
    honeypotId: String(row.honeypot_id),
    honeypotName: String(row.honeypot_name),
    protocol: String(row.protocol),
    firstSeen: String(row.first_seen),
    lastSeen: String(row.last_seen),
    eventCount: Number(row.event_count || 0),
    overallSeverity: row.overall_severity as Severity,
    riskScore: Number(row.risk_score || 0),
    riskBreakdown: JSON.parse(String(row.risk_breakdown_json || '{}')),
    mitreTechniques: JSON.parse(String(row.mitre_techniques_json || '[]')),
    investigationStatus: row.investigation_status as ThreatSession['investigationStatus'],
    isSimulated: Boolean(row.is_simulated),
    updatedAt: String(row.updated_at),
  };
}

export function getEventById(id: string): ThreatEvent | null {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapEventRow(row) : null;
}

export function getSessionById(id: string): ThreatSession | null {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapSessionRow(row) : null;
}
