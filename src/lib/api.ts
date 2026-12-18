import type {
  AuditLogEntry,
  DashboardOverviewData,
  DemoStatus,
  Honeypot,
  HoneypotStatus,
  HoneypotType,
  InvestigationNote,
  InvestigationStatus,
  PublicTrapInfo,
  SecurityInsightsData,
  ThreatEvent,
  ThreatSession,
  UserProfile,
  UserRole,
  WsMessage,
} from '../../shared/types.ts';

// Hold Bearer token strictly in memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function parseApiError(err: unknown, fallback = 'Request failed. Please try again.'): string {
  if (typeof err === 'string' && err.trim() && err !== '[object Object]') {
    return err;
  }
  if (err instanceof Error && err.message && err.message !== '[object Object]') {
    return err.message;
  }
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.error === 'string' && rec.error.trim()) return rec.error;
    if (typeof rec.message === 'string' && rec.message.trim()) return rec.message;
    if (typeof rec.detail === 'string' && rec.detail.trim()) return rec.detail;
  }
  return fallback;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();

  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    throw new Error(parseApiError(parsed, `HTTP ${res.status}: Unable to complete request.`));
  }

  return parsed as T;
}

export const api = {
  authStatus: () =>
    apiFetch<{ initialized: boolean; claimed: boolean; envAdminConfigured: boolean }>('/api/auth/status'),

  bootstrapAdmin: (payload: {
    adminEmail: string;
    adminName: string;
    password: string;
    createAnalyst: boolean;
    analystPassword?: string;
  }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string; rememberMe: boolean }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => apiFetch<{ user: UserProfile }>('/api/auth/me'),

  getUsers: () => apiFetch<{ users: UserProfile[] }>('/api/users'),

  createUser: (payload: { email: string; name: string; role: UserRole; password: string }) =>
    apiFetch<{ user: UserProfile }>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAuditLogs: () => apiFetch<{ logs: AuditLogEntry[] }>('/api/audit-logs'),

  getOverview: () => apiFetch<DashboardOverviewData>('/api/dashboard/overview'),

  getAnalytics: () => apiFetch<SecurityInsightsData>('/api/dashboard/analytics'),

  getHoneypots: () => apiFetch<{ honeypots: Honeypot[] }>('/api/honeypots'),

  createHoneypot: (payload: {
    name: string;
    type: HoneypotType;
    protocol: string;
    host: string;
    port: number;
    isolationNetwork: string;
    egressPolicy: string;
    description: string;
  }) =>
    apiFetch<{ honeypot: Honeypot }>('/api/honeypots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateHoneypot: (
    id: string,
    payload: Partial<{
      name: string;
      protocol: string;
      host: string;
      port: number;
      status: HoneypotStatus;
      isolationNetwork: string;
      egressPolicy: string;
      description: string;
    }>
  ) =>
    apiFetch<{ honeypot: Honeypot }>(`/api/honeypots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleHoneypot: (id: string) =>
    apiFetch<{ honeypot: Honeypot }>(`/api/honeypots/${encodeURIComponent(id)}/toggle`, {
      method: 'POST',
    }),

  getHoneypotEvents: (id: string) =>
    apiFetch<{ events: ThreatEvent[] }>(`/api/honeypots/${encodeURIComponent(id)}/events`),

  getEvents: (params?: { severity?: string; search?: string; origin?: string }) => {
    const q = new URLSearchParams();
    if (params?.severity) q.set('severity', params.severity);
    if (params?.search) q.set('search', params.search);
    if (params?.origin) q.set('origin', params.origin);
    const qs = q.toString();
    return apiFetch<{ events: ThreatEvent[] }>(`/api/events${qs ? `?${qs}` : ''}`);
  },

  getEventDetail: (id: string) =>
    apiFetch<{ event: ThreatEvent; session: ThreatSession | null; sessionHistory: ThreatEvent[] }>(
      `/api/events/${encodeURIComponent(id)}`
    ),

  getSessions: (params?: { status?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return apiFetch<{ sessions: ThreatSession[] }>(`/api/sessions${qs ? `?${qs}` : ''}`);
  },

  getSessionDetail: (id: string) =>
    apiFetch<{ session: ThreatSession; timeline: ThreatEvent[]; notes: InvestigationNote[] }>(
      `/api/sessions/${encodeURIComponent(id)}`
    ),

  updateSessionStatus: (id: string, status: InvestigationStatus) =>
    apiFetch<{ session: ThreatSession }>(`/api/sessions/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  addSessionNote: (id: string, note: string) =>
    apiFetch<{ note: InvestigationNote }>(`/api/sessions/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),

  exportSessionReport: (id: string) =>
    apiFetch<Record<string, unknown>>(`/api/sessions/${encodeURIComponent(id)}/report`),

  exportSessionPdf: async (id: string): Promise<Blob> => {
    const headers = new Headers();
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(`/api/sessions/${encodeURIComponent(id)}/report.pdf`, { headers });
    if (!res.ok) {
      const txt = await res.text();
      let msg = `HTTP ${res.status}: Unable to export PDF report.`;
      try {
        const parsed = JSON.parse(txt) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        if (txt) msg = txt;
      }
      throw new Error(msg);
    }
    return res.blob();
  },

  getDemoStatus: () => apiFetch<DemoStatus>('/api/demo/status'),

  startDemo: () => apiFetch<DemoStatus>('/api/demo/start', { method: 'POST' }),

  stopDemo: () => apiFetch<DemoStatus>('/api/demo/stop', { method: 'POST' }),

  injectDemoBurst: () =>
    apiFetch<{ injected: number; status: DemoStatus }>('/api/demo/burst', { method: 'POST' }),

  resetDemo: () =>
    apiFetch<{ clearedEvents: number; status: DemoStatus }>('/api/demo/reset', {
      method: 'POST',
    }),

  submitDecoyWebPortal: (payload: {
    username: string;
    passwordAttemptLength: number;
    pathProbed: string;
    action: string;
  }) =>
    apiFetch<{ status: string; message: string; eventId?: string }>('/api/decoy/web-portal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  triggerScadaRead: (unit = 1) =>
    apiFetch<{ plcUnit: number; registers: Record<string, number>; eventId: string }>(
      `/api/decoy/scada/registers?unit=${unit}`
    ),

  triggerScadaCommand: (payload: { action: string; register: number; value: number }) =>
    apiFetch<{ decoyResponse: string; eventId: string }>('/api/decoy/scada/command', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPublicTrap: (trapId: string) =>
    apiFetch<{ trap: PublicTrapInfo }>(`/api/traps/${encodeURIComponent(trapId)}`),

  interactWithTrap: async (
    trapId: string,
    payload: Record<string, unknown>
  ): Promise<{
    captured?: boolean;
    authenticated?: boolean;
    eventId?: string;
    sessionId?: string;
    banner?: string;
    message?: string;
    output?: string;
    decoyResponse?: string;
    registers?: Record<string, number>;
    plcUnit?: number;
    status?: string;
  }> => {
    const res = await fetch(`/api/traps/${encodeURIComponent(trapId)}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { error: text };
    }
    // 401/403 with captured:true are intentional deceptive responses from SSH/Web traps
    if (!res.ok && !parsed.captured) {
      throw new Error(parseApiError(parsed, `HTTP ${res.status}: Trap interaction failed.`));
    }
    return parsed as {
      captured?: boolean;
      authenticated?: boolean;
      eventId?: string;
      sessionId?: string;
      banner?: string;
      message?: string;
      output?: string;
      decoyResponse?: string;
      registers?: Record<string, number>;
      plcUnit?: number;
      status?: string;
    };
  },
};

export function connectTrapNetSocket(
  token: string,
  onMessage: (msg: WsMessage) => void,
  onStatusChange: (connected: boolean) => void
): () => void {
  let ws: WebSocket | null = null;
  let closedManually = false;
  let reconnectTimer: number | null = null;

  const connect = () => {
    if (closedManually) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      onStatusChange(true);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as WsMessage;
        onMessage(msg);
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      onStatusChange(false);
      if (!closedManually) {
        reconnectTimer = window.setTimeout(connect, 2500);
      }
    };

    ws.onerror = () => {
      onStatusChange(false);
    };
  };

  connect();

  return () => {
    closedManually = true;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    if (ws) ws.close();
  };
}
