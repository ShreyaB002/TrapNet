import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Radar,
  Server,
  ShieldAlert,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EventDetailDrawer } from '../../components/EventDetailDrawer.tsx';
import { GlobalThreatMap } from '../../components/GlobalThreatMap.tsx';
import { formatTimeShort, SeverityIndicator } from '../../components/SeverityTag.tsx';
import { TrapNetLoadingScreen } from '../../components/TrapNetBrand.tsx';
import type { DashboardOverviewData, Honeypot } from '../../../shared/types.ts';

interface OverviewPageProps {
  data: DashboardOverviewData | null;
  honeypots: Honeypot[];
  wsConnected: boolean;
  loading: boolean;
  error: string | null;
  onInjectBurst: () => Promise<void>;
  onOpenSession: (sessionId: string) => void;
  onOpenLiveThreats: () => void;
}

export function OverviewPage({
  data,
  honeypots,
  wsConnected,
  loading,
  error,
  onInjectBurst,
  onOpenSession,
  onOpenLiveThreats,
}: OverviewPageProps) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyTrapLink(hpId: string) {
    const path = `/trap/${encodeURIComponent(hpId)}`;
    const full = typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    navigator.clipboard?.writeText(full).catch(() => {});
    setCopiedId(hpId);
    setTimeout(() => {
      setCopiedId((curr) => (curr === hpId ? null : curr));
    }, 1800);
  }

  function getTrapActivitySummary(type: Honeypot['type']): string {
    switch (type) {
      case 'cowrie_ssh':
        return 'Test SSH brute-force logins, Linux shell commands, /etc/passwd reads & payload downloads.';
      case 'cowrie_telnet':
        return 'Test embedded router Telnet auth, BusyBox enumeration & IoT malware fetch commands.';
      case 'web_portal':
        return 'Test fake Corporate SSO, SQL injection, directory search, /.env traversal & password reset.';
      case 'scada_api':
        return 'Test Modbus PLC register reads, unit bus scans & unauthorized breaker/RPM overrides.';
      default:
        return 'Open decoy endpoint to interact directly and stream live telemetry.';
    }
  }

  if (loading && !data) {
    return (
      <TrapNetLoadingScreen
        title="Loading Security Operations Center"
        subtitle="Preparing the interactive 3D threat globe, live WebSocket timeline, and deception sensor metrics..."
      />
    );
  }

  if (error && !data) {
    return (
      <div className="bg-[#FAECEB] border border-[#EBC2BF] text-[#A83236] rounded-2xl p-6 text-[15px]">
        {error}
      </div>
    );
  }

  const metrics = data?.metrics || {
    totalEvents: 0,
    activeIncidents: 0,
    criticalAlerts: 0,
    containedThreats: 0,
    activeHoneypots: 0,
    suspiciousSessions: 0,
    realEventsCount: 0,
    simulatedEventsCount: 0,
  };

  const timelineTrend = data?.activityTimeline || [];
  const hasTrend = timelineTrend.length > 1;

  const metricCards = [
    {
      label: 'Total Events',
      value: metrics.totalEvents,
      sub: `${metrics.realEventsCount} real · ${metrics.simulatedEventsCount} demo`,
      icon: Activity,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #ECEAF7 100%)',
      iconBg: 'bg-gradient-to-br from-[#3E46B3] to-[#5A54CC] text-[#FAF7F0]',
      accentColor: '#3E46B3',
      trendKey: 'events' as const,
    },
    {
      label: 'Active Incidents',
      value: metrics.activeIncidents,
      sub: 'Open or investigating',
      icon: ShieldAlert,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #FBF1E1 100%)',
      iconBg: 'bg-[#FBF1E1] text-[#D17638] border border-[#ECCFA3]',
      accentColor: '#D17638',
      trendKey: null,
    },
    {
      label: 'Critical Alerts',
      value: metrics.criticalAlerts,
      sub: 'High-impact detections',
      icon: AlertOctagon,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #FAECEB 100%)',
      iconBg: 'bg-[#FAECEB] text-[#C9444A] border border-[#EBC2BF]',
      accentColor: '#C9444A',
      trendKey: 'critical' as const,
    },
    {
      label: 'Resolved Threats',
      value: metrics.containedThreats,
      sub: 'Contained in sandbox',
      icon: CheckCircle2,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #E6F2EC 100%)',
      iconBg: 'bg-[#E6F2EC] text-[#1E6B4B] border border-[#B9DFCD]',
      accentColor: '#2E8A68',
      trendKey: null,
    },
    {
      label: 'Active Honeypots',
      value: metrics.activeHoneypots,
      sub: 'Isolated sensors online',
      icon: Server,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #E7F1F6 100%)',
      iconBg: 'bg-gradient-to-br from-[#1B7F88] to-[#27959E] text-[#FAF7F0]',
      accentColor: '#1B7F88',
      trendKey: null,
    },
    {
      label: 'Correlated Sessions',
      value: metrics.suspiciousSessions,
      sub: 'Behaviour sequences',
      icon: Radar,
      cardBg: 'linear-gradient(155deg, #FAF7F0 48%, #ECEAF7 100%)',
      iconBg: 'bg-[#ECEAF7] text-[#3E46B3] border border-[#D4CEF0]',
      accentColor: '#5A54CC',
      trendKey: null,
    },
  ];

  const isEmpty = metrics.totalEvents === 0;

  return (
    <div className="space-y-8 animate-view-enter">
      {/* Top SOC Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <span className="text-xs font-bold tracking-wider uppercase text-[#3E46B3]">
              TRAPNET SECURITY OPERATIONS CENTER
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                wsConnected
                  ? 'bg-[#E6F2EC] border-[#B9DFCD] text-[#1E6B4B]'
                  : 'bg-[#FBF1E1] border-[#ECCFA3] text-[#9A5517]'
              }`}
            >
              {wsConnected ? (
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{wsConnected ? 'Real-Time Telemetry Active' : 'Stream Reconnecting'}</span>
            </span>
          </div>
          <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold tracking-tight text-[#1F2430] leading-tight">
            Your deception network. One unified security view.
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenLiveThreats}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] border border-[#DED6C6] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Activity className="w-4 h-4 text-[#3E46B3]" aria-hidden="true" />
          <span>Inspect Live Feed</span>
          <ArrowUpRight className="w-4 h-4 text-[#767D8D]" aria-hidden="true" />
        </button>
      </div>

      {/* Six Enhanced Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              style={{ background: card.cardBg }}
              className="trapnet-card trapnet-card-interactive rounded-2xl p-5 flex flex-col justify-between min-h-[152px]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[14px] font-semibold text-[#4F5666] leading-snug">
                  {card.label}
                </span>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${card.iconBg}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-[34px] leading-none font-extrabold text-[#1F2430] tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-xs font-medium text-[#767D8D] mt-2 truncate tabular-nums">
                    {card.sub}
                  </div>
                </div>

                {hasTrend && card.trendKey && (
                  <div className="w-16 h-9 shrink-0" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={timelineTrend}>
                        <Line
                          type="monotone"
                          dataKey={card.trendKey}
                          stroke={card.accentColor}
                          strokeWidth={2.2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Dedicated 4 Live Honeypots — Open in New Tab & Capture Real Activity */}
      {honeypots.length > 0 && (
        <section className="trapnet-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3E46B3] to-[#1B7F88] text-[#FAF7F0] flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-[18px] font-bold text-[#1F2430]">
                  4 Live Honeypot Endpoints — Direct Interactive Links
                </h2>
                <p className="text-xs text-[#4F5666] mt-0.5">
                  Open any honeypot link below in a separate browser tab and perform attacker actions — every interaction captures live into this console.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-[#1E6B4B] bg-[#E6F2EC] border border-[#B9DFCD] px-3 py-1 rounded-lg">
              {honeypots.filter((h) => h.monitoringEnabled && h.status !== 'paused').length} /{' '}
              {honeypots.length} Armed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {honeypots.map((hp) => {
              const trapPath = `/trap/${encodeURIComponent(hp.id)}`;
              const isCopied = copiedId === hp.id;
              return (
                <div
                  key={hp.id}
                  className="bg-[#EFE9DD] border border-[#DED6C6] hover:border-[#3E46B3]/50 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#3E46B3] bg-[#ECEAF7] px-2 py-0.5 rounded-md">
                        {hp.protocol} · {hp.port}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#1B7F88] tabular-nums">
                        {hp.interactionCount} captured
                      </span>
                    </div>
                    <div className="font-display text-[15px] font-bold text-[#1F2430] mt-2 truncate">
                      {hp.name}
                    </div>
                    <p className="text-xs text-[#4F5666] mt-1 leading-relaxed">
                      {getTrapActivitySummary(hp.type)}
                    </p>
                    <code className="text-[11px] font-mono text-[#3E46B3] truncate block mt-2 bg-[#FAF7F0] border border-[#DED6C6] rounded-lg px-2 py-1">
                      {trapPath}
                    </code>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DED6C6]">
                    <a
                      href={trapPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#FAF7F0] bg-[#3E46B3] hover:bg-[#5A54CC] rounded-xl transition-colors"
                    >
                      <span>Open Honeypot</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={() => copyTrapLink(hp.id)}
                      aria-label={`Copy URL for ${hp.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#4F5666] hover:text-[#1F2430] bg-[#FAF7F0] border border-[#DED6C6] rounded-xl cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3 h-3 text-[#2E8A68]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{isCopied ? 'Copied' : 'Copy URL'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty State Banner when zero events exist */}
      {isEmpty && (
        <div
          className="border border-[#D4CEF0] rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
          style={{
            background: 'linear-gradient(135deg, #ECEAF7 0%, #E7F1F6 100%)',
          }}
        >
          <div>
            <h2 className="font-display text-xl font-bold text-[#1F2430]">
              All 4 Honeypot Sensors Armed — Ready for Live Activity
            </h2>
            <p className="text-[15px] text-[#4F5666] mt-1">
              Click <strong>Open Honeypot</strong> on any sensor above to open it in a new tab and test logins, shell commands, web probes, or PLC overrides — every action appears here live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="/trap/hp-web-portal"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-gradient-to-r from-[#3E46B3] to-[#5A54CC] hover:opacity-95 rounded-xl"
            >
              <span>Open Fake Web Portal</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onInjectBurst}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#4F5666] bg-[#FAF7F0] border border-[#D8D0BE] hover:bg-[#EFE9DD] rounded-xl cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#1B7F88]" />
              <span>Synthetic Test Burst</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Visual Section: 3D Earth Globe (Left) + Interactive Live Threat Timeline (Right) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7">
          <GlobalThreatMap
            markers={data?.mapMarkers || []}
            honeypots={honeypots}
            recentEvents={data?.recentEvents || []}
          />
        </div>

        <div className="xl:col-span-5 trapnet-card rounded-3xl p-6 flex flex-col justify-between">
          <div className="flex flex-col h-full">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-[20px] font-bold text-[#1F2430]">
                  Live Threat Timeline
                </h3>
                <p className="text-[14px] text-[#4F5666] mt-0.5">
                  Click any event to inspect payload, behaviour indicators, and session context.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLiveThreats}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#3E46B3] hover:underline whitespace-nowrap shrink-0 cursor-pointer pt-1"
              >
                <span>View all</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!data || data.recentEvents.length === 0 ? (
              <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center text-center border border-dashed border-[#D8D0BE] rounded-2xl bg-[#EFE9DD] p-6">
                <p className="font-display text-base font-bold text-[#1F2430]">
                  No events recorded yet
                </p>
                <p className="text-sm text-[#767D8D] mt-1 max-w-xs">
                  Events slide in here automatically as decoys receive traffic over WebSockets.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[470px] overflow-y-auto pr-1">
                {data.recentEvents.map((ev) => {
                  const isCritical = ev.severity === 'critical';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEventId(ev.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer block animate-event-enter ${
                        isCritical
                          ? 'bg-[#FAECEB]/80 border-[#EBC2BF] hover:border-[#C9444A]'
                          : 'bg-[#EFE9DD]/75 border-[#DED6C6] hover:bg-[#ECEAF7]/70 hover:border-[#C4BCE6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <SeverityIndicator severity={ev.severity} />
                          <span className="text-xs text-[#767D8D]">·</span>
                          <span className="font-mono text-xs font-bold text-[#1F2430] tabular-nums truncate">
                            {ev.sourceIp}
                          </span>
                          <span className="text-[11px] font-semibold text-[#3E46B3] whitespace-nowrap">
                            · {ev.isSimulated ? 'Simulated Demo' : 'Real Telemetry'}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-[#767D8D] tabular-nums shrink-0">
                          {formatTimeShort(ev.timestamp)}
                        </span>
                      </div>

                      <div className="text-[14px] font-semibold text-[#1F2430] mt-1.5 truncate">
                        {ev.eventCategory} ·{' '}
                        <span className="font-normal text-[#4F5666]">{ev.honeypotName}</span>
                      </div>
                      <div className="text-[13px] text-[#4F5666] mt-0.5 truncate">
                        {ev.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Lower Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#1F2430]">Attack Activity</h3>
          <p className="text-sm text-[#767D8D] mt-0.5 mb-4">
            Observed decoy interactions grouped across recent intervals.
          </p>
          <div className="h-[235px]">
            {data && data.activityTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.activityTimeline}>
                  <defs>
                    <linearGradient id="ovEventsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3E46B3" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#1B7F88" stopOpacity={0.04} />
                    </linearGradient>
                    <linearGradient id="ovCritGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C9444A" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#C9444A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4DDD0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 12, fill: '#767D8D' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#767D8D' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF7F0',
                      borderColor: '#D4CEF0',
                      borderRadius: '14px',
                      fontSize: '13px',
                      color: '#1F2430',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="events"
                    name="Total Events"
                    stroke="#3E46B3"
                    fill="url(#ovEventsGrad)"
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="critical"
                    name="High/Critical"
                    stroke="#C9444A"
                    fill="url(#ovCritGrad)"
                    strokeWidth={2.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#767D8D] bg-[#EFE9DD] rounded-2xl">
                Activity curve populates once telemetry arrives.
              </div>
            )}
          </div>
        </div>

        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#1F2430]">
            Threat Severity Distribution
          </h3>
          <p className="text-sm text-[#767D8D] mt-0.5 mb-4">
            Breakdown of captured events by evaluated severity level.
          </p>
          <div className="h-[235px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.severityDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DDD0" />
                <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#4F5666' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#767D8D' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF7F0',
                    borderColor: '#D4CEF0',
                    borderRadius: '14px',
                    fontSize: '13px',
                    color: '#1F2430',
                  }}
                />
                <Bar dataKey="count" name="Events" radius={[10, 10, 0, 0]}>
                  {(data?.severityDistribution || []).map((entry) => (
                    <Cell key={entry.severity} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#1F2430]">
            Most Targeted Honeypots
          </h3>
          <p className="text-sm text-[#767D8D] mt-0.5 mb-4">
            Cumulative interactions observed per isolated decoy service.
          </p>
          <div className="h-[235px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.targetedHoneypots || []}
                layout="vertical"
                margin={{ left: 10, right: 16 }}
              >
                <defs>
                  <linearGradient id="ovHoneypotGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#3E46B3" />
                    <stop offset="100%" stopColor="#1B7F88" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DDD0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#767D8D' }} />
                <YAxis
                  type="category"
                  dataKey="protocol"
                  width={95}
                  tick={{ fontSize: 12, fill: '#1F2430', fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF7F0',
                    borderColor: '#D4CEF0',
                    borderRadius: '14px',
                    fontSize: '13px',
                    color: '#1F2430',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Interactions"
                  fill="url(#ovHoneypotGrad)"
                  radius={[0, 10, 10, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <EventDetailDrawer
        eventId={selectedEventId}
        onClose={() => setSelectedEventId(null)}
        onOpenSession={onOpenSession}
      />
    </div>
  );
}
