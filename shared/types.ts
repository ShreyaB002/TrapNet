export type UserRole = 'Administrator' | 'Security Analyst';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type InvestigationStatus = 'open' | 'investigating' | 'resolved';

export type HoneypotType = 'cowrie_ssh' | 'cowrie_telnet' | 'web_portal' | 'scada_api';

export type HoneypotStatus = 'active' | 'paused' | 'isolated';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  lastLogin: string | null;
}

export interface Honeypot {
  id: string;
  name: string;
  type: HoneypotType;
  protocol: string;
  host: string;
  port: number;
  status: HoneypotStatus;
  monitoringEnabled: boolean;
  isolationNetwork: string;
  egressPolicy: string;
  description: string;
  interactionCount: number;
  lastActivity: string | null;
  createdAt: string;
}

export interface PublicTrapInfo {
  id: string;
  name: string;
  type: HoneypotType;
  protocol: string;
  host: string;
  port: number;
  status: HoneypotStatus;
  monitoringEnabled: boolean;
  isolationNetwork: string;
  description: string;
}

export interface RiskFactorDetail {
  key: 'severity' | 'frequency' | 'behaviour' | 'progression' | 'confidence';
  label: string;
  score: number;
  maxScore: number;
  explanation: string;
}

export interface RiskBreakdown {
  total: number;
  factors: RiskFactorDetail[];
  summary: string;
}

export interface MitreEvidence {
  techniqueId: string;
  techniqueName: string;
  tactic: string;
  description: string;
  evidenceSummary: string;
}

export interface ThreatEvent {
  id: string;
  sessionId: string;
  honeypotId: string;
  honeypotName: string;
  timestamp: string;
  sourceIp: string;
  sourceCountry: string;
  geoVerified: boolean;
  protocol: string;
  eventCategory: string;
  severity: Severity;
  summary: string;
  commandOrPath: string | null;
  rawPayload: Record<string, unknown>;
  behaviourIndicators: string[];
  mitreTechniqueId: string | null;
  mitreTechniqueName: string | null;
  riskContribution: number;
  eventStatus: 'observed' | 'correlated' | 'contained';
  isSimulated: boolean;
}

export interface ThreatSession {
  id: string;
  sourceIp: string;
  sourceCountry: string;
  sourceCity: string;
  latitude: number | null;
  longitude: number | null;
  geoVerified: boolean;
  honeypotId: string;
  honeypotName: string;
  protocol: string;
  firstSeen: string;
  lastSeen: string;
  eventCount: number;
  overallSeverity: Severity;
  riskScore: number;
  riskBreakdown: RiskBreakdown;
  mitreTechniques: MitreEvidence[];
  investigationStatus: InvestigationStatus;
  isSimulated: boolean;
  updatedAt: string;
}

export interface InvestigationNote {
  id: string;
  sessionId: string;
  authorEmail: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface MapMarker {
  id: string;
  sourceIp: string;
  label: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  geoVerified: boolean;
  isSimulated: boolean;
  severity: Severity;
  eventCount: number;
  honeypotName: string;
}

export interface DashboardMetrics {
  totalEvents: number;
  activeIncidents: number;
  criticalAlerts: number;
  containedThreats: number;
  activeHoneypots: number;
  suspiciousSessions: number;
  realEventsCount: number;
  simulatedEventsCount: number;
}

export interface DashboardOverviewData {
  metrics: DashboardMetrics;
  recentEvents: ThreatEvent[];
  severityDistribution: { severity: string; count: number; color: string }[];
  activityTimeline: { bucket: string; events: number; critical: number }[];
  targetedHoneypots: { name: string; protocol: string; count: number }[];
  mapMarkers: MapMarker[];
}

export interface SecurityInsightsData {
  averageRiskScore: number;
  riskDistribution: { range: string; count: number }[];
  sessionSeverityCounts: { severity: string; count: number }[];
  commonBehaviours: { behaviour: string; count: number }[];
  honeypotPerformance: { name: string; protocol: string; interactions: number; sessions: number }[];
  protocolDistribution: { protocol: string; count: number }[];
  activityOverTime: { bucket: string; real: number; simulated: number }[];
  mitreInsights: {
    tactic: string;
    techniqueId: string;
    techniqueName: string;
    description: string;
    sessionCount: number;
  }[];
}

export interface DemoStatus {
  running: boolean;
  startedAt: string | null;
  simulatedEvents: number;
  simulatedSessions: number;
  realEvents: number;
}

export type WsMessage =
  | { type: 'connected'; payload: { serverTime: string } }
  | { type: 'event:created'; payload: { event: ThreatEvent; session: ThreatSession } }
  | { type: 'honeypot:updated'; payload: Honeypot }
  | { type: 'session:updated'; payload: ThreatSession }
  | { type: 'demo:status'; payload: DemoStatus }
  | { type: 'demo:reset'; payload: { clearedSimulated: number } };
