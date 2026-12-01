import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { Honeypot } from '../shared/types.ts';

const dbPath = process.env.TRAPNET_DB_PATH
  ? path.resolve(process.cwd(), process.env.TRAPNET_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'trapnet.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Administrator', 'Security Analyst')),
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login TEXT
    );

    CREATE TABLE IF NOT EXISTS honeypots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('cowrie_ssh', 'cowrie_telnet', 'web_portal', 'scada_api')),
      protocol TEXT NOT NULL,
      host TEXT NOT NULL,
      port INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active', 'paused', 'isolated')),
      monitoring_enabled INTEGER NOT NULL DEFAULT 1,
      isolation_network TEXT NOT NULL,
      egress_policy TEXT NOT NULL,
      description TEXT NOT NULL,
      interaction_count INTEGER NOT NULL DEFAULT 0,
      last_activity TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      source_ip TEXT NOT NULL,
      source_country TEXT NOT NULL,
      source_city TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      geo_verified INTEGER NOT NULL DEFAULT 0,
      honeypot_id TEXT NOT NULL,
      honeypot_name TEXT NOT NULL,
      protocol TEXT NOT NULL,
      first_seen TEXT NOT NULL,
      last_seen TEXT NOT NULL,
      event_count INTEGER NOT NULL DEFAULT 0,
      overall_severity TEXT NOT NULL CHECK(overall_severity IN ('critical', 'high', 'medium', 'low')),
      risk_score INTEGER NOT NULL DEFAULT 0,
      risk_breakdown_json TEXT NOT NULL,
      mitre_techniques_json TEXT NOT NULL,
      investigation_status TEXT NOT NULL CHECK(investigation_status IN ('open', 'investigating', 'resolved')),
      is_simulated INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (honeypot_id) REFERENCES honeypots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      honeypot_id TEXT NOT NULL,
      honeypot_name TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      source_ip TEXT NOT NULL,
      source_country TEXT NOT NULL,
      geo_verified INTEGER NOT NULL DEFAULT 0,
      protocol TEXT NOT NULL,
      event_category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('critical', 'high', 'medium', 'low')),
      summary TEXT NOT NULL,
      command_or_path TEXT,
      raw_payload_json TEXT NOT NULL,
      behaviour_indicators_json TEXT NOT NULL,
      mitre_technique_id TEXT,
      mitre_technique_name TEXT,
      risk_contribution INTEGER NOT NULL DEFAULT 0,
      event_status TEXT NOT NULL CHECK(event_status IN ('observed', 'correlated', 'contained')),
      is_simulated INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (honeypot_id) REFERENCES honeypots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS investigation_notes (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      author_email TEXT NOT NULL,
      author_name TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);
    CREATE INDEX IF NOT EXISTS idx_events_severity ON events(severity);
    CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON sessions(last_seen DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_risk ON sessions(risk_score DESC);
  `);

  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM honeypots').get() as { cnt: number };
  if (countRow.cnt === 0) {
    const now = new Date().toISOString();
    const insertHp = db.prepare(`
      INSERT INTO honeypots (
        id, name, type, protocol, host, port, status, monitoring_enabled,
        isolation_network, egress_policy, description, interaction_count, last_activity, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const defaultHoneypots: Omit<Honeypot, 'monitoringEnabled'>[] = [
      {
        id: 'hp-cowrie-ssh',
        name: 'Cowrie SSH Decoy',
        type: 'cowrie_ssh',
        protocol: 'SSH',
        host: '10.90.12.10 (DMZ VLAN-90)',
        port: 2222,
        status: 'active',
        isolationNetwork: 'trapnet-dmz-isolated-01',
        egressPolicy: 'Deny All Outbound (Air-gapped)',
        description: 'Medium-interaction Cowrie SSH sensor capturing credential brute force, shell commands, and malware staging URLs inside an isolated container.',
        interactionCount: 0,
        lastActivity: null,
        createdAt: now,
      },
      {
        id: 'hp-cowrie-telnet',
        name: 'Cowrie Telnet Decoy',
        type: 'cowrie_telnet',
        protocol: 'Telnet',
        host: '10.90.12.11 (DMZ VLAN-90)',
        port: 2223,
        status: 'active',
        isolationNetwork: 'trapnet-dmz-isolated-01',
        egressPolicy: 'Deny All Outbound (Air-gapped)',
        description: 'Cowrie Telnet emulation attracting automated IoT scanner traffic, default credential sprays, and busybox reconnaissance commands.',
        interactionCount: 0,
        lastActivity: null,
        createdAt: now,
      },
      {
        id: 'hp-web-portal',
        name: 'Enterprise Fake Web Portal',
        type: 'web_portal',
        protocol: 'HTTPS',
        host: '/decoy-portal (Isolated Edge)',
        port: 443,
        status: 'active',
        isolationNetwork: 'trapnet-web-sandbox-02',
        egressPolicy: 'Sensor Webhook Only (Read-Only FS)',
        description: 'Deceptive corporate SSO and administrative portal recording credential spraying, SQL injection payloads, and path probing with zero real directory access.',
        interactionCount: 0,
        lastActivity: null,
        createdAt: now,
      },
      {
        id: 'hp-scada-api',
        name: 'Custom SCADA/API Decoy',
        type: 'scada_api',
        protocol: 'Modbus/REST',
        host: '/api/decoy/scada (OT Decoy)',
        port: 5020,
        status: 'active',
        isolationNetwork: 'trapnet-ot-decoy-03',
        egressPolicy: 'Deny All Outbound (Simulated PLC State)',
        description: 'Custom OT/ICS REST and Modbus register decoy monitoring unauthorized coil reads, actuator write commands, and industrial telemetry reconnaissance.',
        interactionCount: 0,
        lastActivity: null,
        createdAt: now,
      },
    ];

    const tx = db.transaction(() => {
      for (const hp of defaultHoneypots) {
        insertHp.run(
          hp.id,
          hp.name,
          hp.type,
          hp.protocol,
          hp.host,
          hp.port,
          hp.status,
          1,
          hp.isolationNetwork,
          hp.egressPolicy,
          hp.description,
          hp.interactionCount,
          hp.lastActivity,
          hp.createdAt
        );
      }
    });
    tx();
  }
}

export function writeAuditLog(params: {
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  ipAddress: string;
}): void {
  const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(`
    INSERT INTO audit_logs (id, actor_email, actor_role, action, target, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.actorEmail,
    params.actorRole,
    params.action,
    params.target,
    params.details,
    params.ipAddress,
    new Date().toISOString()
  );
}
