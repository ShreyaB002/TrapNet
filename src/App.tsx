import { useCallback, useEffect, useState } from 'react';
import { SocLayout, type SocSection } from './components/SocLayout.tsx';
import {
  api,
  connectTrapNetSocket,
  parseApiError,
  setAuthToken,
} from './lib/api.ts';
import { DecoyPortalPage } from './pages/DecoyPortalPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { DeceptionNetworkPage } from './pages/soc/DeceptionNetworkPage.tsx';
import { InvestigationsPage } from './pages/soc/InvestigationsPage.tsx';
import { LiveThreatsPage } from './pages/soc/LiveThreatsPage.tsx';
import { OverviewPage } from './pages/soc/OverviewPage.tsx';
import { SecurityInsightsPage } from './pages/soc/SecurityInsightsPage.tsx';
import type {
  DashboardOverviewData,
  DemoStatus,
  Honeypot,
  SecurityInsightsData,
  ThreatEvent,
  ThreatSession,
  UserProfile,
} from '../shared/types.ts';

type AppView = 'landing' | 'login' | 'decoy-portal' | 'soc';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [socSection, setSocSection] = useState<SocSection>('overview');

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [overview, setOverview] = useState<DashboardOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [honeypots, setHoneypots] = useState<Honeypot[]>([]);
  const [events, setEvents] = useState<ThreatEvent[]>([]);
  const [sessions, setSessions] = useState<ThreatSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<SecurityInsightsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [demoStatus, setDemoStatus] = useState<DemoStatus>({
    running: false,
    startedAt: null,
    simulatedEvents: 0,
    simulatedSessions: 0,
    realEvents: 0,
  });

  const refreshCoreSocData = useCallback(async () => {
    if (!token) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const [ovRes, hpRes, evRes, sessRes, demoRes] = await Promise.all([
        api.getOverview(),
        api.getHoneypots(),
        api.getEvents(),
        api.getSessions(),
        api.getDemoStatus(),
      ]);
      setOverview(ovRes);
      setHoneypots(hpRes.honeypots);
      setEvents(evRes.events);
      setSessions(sessRes.sessions);
      setDemoStatus(demoRes);
    } catch (err) {
      setOverviewError(parseApiError(err, 'Failed to load SOC telemetry.'));
    } finally {
      setOverviewLoading(false);
    }
  }, [token]);

  const refreshAnalytics = useCallback(async () => {
    if (!token) return;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const res = await api.getAnalytics();
      setAnalytics(res);
    } catch (err) {
      setAnalyticsError(parseApiError(err));
    } finally {
      setAnalyticsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (view === 'soc' && token) {
      refreshCoreSocData();
    }
  }, [view, token, refreshCoreSocData]);

  useEffect(() => {
    if (view === 'soc' && token && socSection === 'security-insights') {
      refreshAnalytics();
    }
  }, [view, token, socSection, refreshAnalytics]);

  // Real-time WebSocket stream for live updates without page refresh
  useEffect(() => {
    if (!token || view !== 'soc') {
      setWsConnected(false);
      return;
    }

    const disconnect = connectTrapNetSocket(
      token,
      (msg) => {
        if (msg.type === 'event:created') {
          const { event, session } = msg.payload;
          // Idempotent prepend on live events list
          setEvents((prev) => {
            if (prev.some((e) => e.id === event.id)) return prev;
            return [event, ...prev].slice(0, 150);
          });
          setSessions((prev) => {
            const exists = prev.some((s) => s.id === session.id);
            const next = exists
              ? prev.map((s) => (s.id === session.id ? session : s))
              : [session, ...prev];
            return next.sort(
              (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
            );
          });
          // Refresh aggregated overview metrics, honeypot counts & insights silently
          api.getOverview().then(setOverview).catch(() => {});
          api.getHoneypots().then((r) => setHoneypots(r.honeypots)).catch(() => {});
          api.getDemoStatus().then(setDemoStatus).catch(() => {});
          if (socSection === 'security-insights') {
            api.getAnalytics().then(setAnalytics).catch(() => {});
          }
        } else if (msg.type === 'honeypot:updated') {
          const updated = msg.payload;
          setHoneypots((prev) => {
            const exists = prev.some((h) => h.id === updated.id);
            return exists ? prev.map((h) => (h.id === updated.id ? updated : h)) : [...prev, updated];
          });
        } else if (msg.type === 'session:updated') {
          const updated = msg.payload;
          setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          api.getOverview().then(setOverview).catch(() => {});
        } else if (msg.type === 'demo:status') {
          setDemoStatus(msg.payload);
        } else if (msg.type === 'demo:reset') {
          refreshCoreSocData();
          if (socSection === 'security-insights') {
            refreshAnalytics();
          }
        }
      },
      setWsConnected
    );

    return () => {
      disconnect();
    };
  }, [token, view, socSection, refreshCoreSocData, refreshAnalytics]);

  function handleAuthSuccess(newToken: string, newUser: UserProfile) {
    setAuthToken(newToken);
    setToken(newToken);
    setUser(newUser);
    setSocSection('overview');
    setView('soc');
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Ignore network error on logout
    }
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setOverview(null);
    setEvents([]);
    setSessions([]);
    setView('landing');
  }

  function handleOpenSession(sessionId: string) {
    setSelectedSessionId(sessionId);
    setSocSection('investigations');
  }

  if (view === 'decoy-portal') {
    return (
      <DecoyPortalPage
        onBack={() => setView(token && user ? 'soc' : 'landing')}
      />
    );
  }

  if (view === 'login') {
    return (
      <LoginPage
        onSuccess={handleAuthSuccess}
        onBackToLanding={() => setView('landing')}
      />
    );
  }

  if (view === 'soc' && token && user) {
    return (
      <SocLayout
        activeSection={socSection}
        onSelectSection={setSocSection}
        user={user}
        wsConnected={wsConnected}
        demoStatus={demoStatus}
        onStartDemo={async () => {
          const st = await api.startDemo();
          setDemoStatus(st);
          await refreshCoreSocData();
        }}
        onStopDemo={async () => {
          const st = await api.stopDemo();
          setDemoStatus(st);
        }}
        onInjectBurst={async () => {
          const res = await api.injectDemoBurst();
          setDemoStatus(res.status);
          await refreshCoreSocData();
        }}
        onResetDemo={async () => {
          const res = await api.resetDemo();
          setDemoStatus(res.status);
          setSelectedSessionId(null);
          await refreshCoreSocData();
          if (socSection === 'security-insights') {
            await refreshAnalytics();
          }
        }}
        onOpenDecoyPortal={() => setView('decoy-portal')}
        onLogout={handleLogout}
      >
        {socSection === 'overview' && (
          <OverviewPage
            data={overview}
            honeypots={honeypots}
            wsConnected={wsConnected}
            loading={overviewLoading}
            error={overviewError}
            demoStatus={demoStatus}
            onStartDemo={async () => {
              const st = await api.startDemo();
              setDemoStatus(st);
              await refreshCoreSocData();
            }}
            onInjectBurst={async () => {
              const res = await api.injectDemoBurst();
              setDemoStatus(res.status);
              await refreshCoreSocData();
            }}
            onOpenSession={handleOpenSession}
            onOpenLiveThreats={() => setSocSection('live-threats')}
          />
        )}

        {socSection === 'deception-network' && (
          <DeceptionNetworkPage
            honeypots={honeypots}
            user={user}
            onRefresh={refreshCoreSocData}
            onOpenDecoyPortal={() => setView('decoy-portal')}
          />
        )}

        {socSection === 'live-threats' && (
          <LiveThreatsPage
            events={events}
            onOpenSession={handleOpenSession}
          />
        )}

        {socSection === 'investigations' && (
          <InvestigationsPage
            sessions={sessions}
            initialSessionId={selectedSessionId}
            onRefreshSessions={async () => {
              const res = await api.getSessions();
              setSessions(res.sessions);
              const ov = await api.getOverview();
              setOverview(ov);
            }}
          />
        )}

        {socSection === 'security-insights' && (
          <SecurityInsightsPage
            data={analytics}
            loading={analyticsLoading}
            error={analyticsError}
          />
        )}
      </SocLayout>
    );
  }

  return (
    <LandingPage
      onLaunchConsole={() => setView(token && user ? 'soc' : 'login')}
      onOpenDecoyPortal={() => setView('decoy-portal')}
    />
  );
}
