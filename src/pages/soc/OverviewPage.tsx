import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Play,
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
import type { DashboardOverviewData, DemoStatus, Honeypot } from '../../../shared/types.ts';

interface OverviewPageProps {
  data: DashboardOverviewData | null;
  honeypots: Honeypot[];
  wsConnected: boolean;
  loading: boolean;
  error: string | null;
  demoStatus: DemoStatus;
  onStartDemo: () => Promise<void>;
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
  demoStatus,
  onStartDemo,
  onInjectBurst,
  onOpenSession,
  onOpenLiveThreats,
}: OverviewPageProps) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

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
      <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-2xl p-6 text-[15px]">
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
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #F0EDFF 100%)',
      iconBg: 'bg-gradient-to-br from-[#4338CA] to-[#7357ED] text-white',
      accentColor: '#4338CA',
      trendKey: 'events' as const,
    },
    {
      label: 'Active Incidents',
      value: metrics.activeIncidents,
      sub: 'Open or investigating',
      icon: ShieldAlert,
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #FFF4EB 100%)',
      iconBg: 'bg-[#FFF0E2] text-[#F08A45] border border-[#FAD4B8]',
      accentColor: '#F08A45',
      trendKey: null,
    },
    {
      label: 'Critical Alerts',
      value: metrics.criticalAlerts,
      sub: 'High-impact detections',
      icon: AlertOctagon,
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #FDF0F0 100%)',
      iconBg: 'bg-[#FDE8E8] text-[#E5484D] border border-[#F5C2C4]',
      accentColor: '#E5484D',
      trendKey: 'critical' as const,
    },
    {
      label: 'Resolved Threats',
      value: metrics.containedThreats,
      sub: 'Contained in sandbox',
      icon: CheckCircle2,
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #ECF8F2 100%)',
      iconBg: 'bg-[#CFF2DF] text-[#227D57]',
      accentColor: '#36A77C',
      trendKey: null,
    },
    {
      label: 'Active Honeypots',
      value: metrics.activeHoneypots,
      sub: 'Isolated sensors online',
      icon: Server,
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #EDF5FF 100%)',
      iconBg: 'bg-gradient-to-br from-[#16B8D4] to-[#0EA5E9] text-white',
      accentColor: '#16B8D4',
      trendKey: null,
    },
    {
      label: 'Correlated Sessions',
      value: metrics.suspiciousSessions,
      sub: 'Behaviour sequences',
      icon: Radar,
      cardBg: 'linear-gradient(155deg, #FFFFFF 45%, #F0EDFF 100%)',
      iconBg: 'bg-[#DCD4FF] text-[#4338CA]',
      accentColor: '#7357ED',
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
            <span className="text-xs font-bold tracking-wider uppercase text-[#4338CA]">
              TRAPNET SECURITY OPERATIONS CENTER
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                wsConnected
                  ? 'bg-[#CFF2DF]/60 border-[#8CE0B3] text-[#1D6B4A]'
                  : 'bg-[#FEF4EC] border-[#FAD4B8] text-[#B8591E]'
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
          <h1 className="font-display text-[32px] sm:text-[40px] font-extrabold tracking-tight text-[#17213D] leading-tight">
            Your deception network. One unified security view.
          </h1>
        </div>

        {!demoStatus.running && (
          <button
            type="button"
            onClick={onStartDemo}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_20px_rgba(67,56,202,0.22)]"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start Demo Simulation</span>
          </button>
        )}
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
                <span className="text-[14px] font-semibold text-[#475066] leading-snug">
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
                  <div className="font-display text-[34px] leading-none font-extrabold text-[#17213D] tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-xs font-medium text-[#6C7489] mt-2 truncate tabular-nums">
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

      {/* Empty State Banner when zero events exist */}
      {isEmpty && (
        <div
          className="border border-[#DCD4FF] rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
          style={{
            background: 'linear-gradient(135deg, #F0EDFF 0%, #EDF5FF 100%)',
          }}
        >
          <div>
            <h2 className="font-display text-xl font-bold text-[#17213D]">
              Decoy Sensors Armed — Awaiting First Interaction
            </h2>
            <p className="text-[15px] text-[#475066] mt-1">
              Start the Demo Simulation for a live multi-honeypot demonstration, inject a controlled test burst, or probe the Live Fake Web Portal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartDemo}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start Demo Simulation</span>
            </button>
            <button
              type="button"
              onClick={onInjectBurst}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#17213D] bg-white border border-[#D8D4C8] hover:bg-[#EDF5FF] rounded-xl cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#16B8D4]" />
              <span>Inject Test Burst</span>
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
                <h3 className="font-display text-[20px] font-bold text-[#17213D]">
                  Live Threat Timeline
                </h3>
                <p className="text-[14px] text-[#475066] mt-0.5">
                  Click any event to inspect payload, behaviour indicators, and session context.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLiveThreats}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#4338CA] hover:underline whitespace-nowrap shrink-0 cursor-pointer pt-1"
              >
                <span>View all</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!data || data.recentEvents.length === 0 ? (
              <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center text-center border border-dashed border-[#D8D4C8] rounded-2xl bg-[#F7F6F1] p-6">
                <p className="font-display text-base font-bold text-[#17213D]">
                  No events recorded yet
                </p>
                <p className="text-sm text-[#6C7489] mt-1 max-w-xs">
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
                          ? 'bg-[#FDF0F0]/75 border-[#F5C2C4] hover:border-[#E5484D]'
                          : 'bg-[#F7F6F1]/70 border-[#E3E0D6] hover:bg-[#F0EDFF]/55 hover:border-[#C7BFF9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <SeverityIndicator severity={ev.severity} />
                          <span className="text-xs text-[#6C7489]">·</span>
                          <span className="font-mono text-xs font-bold text-[#17213D] tabular-nums truncate">
                            {ev.sourceIp}
                          </span>
                          <span className="text-[11px] font-semibold text-[#4338CA] whitespace-nowrap">
                            · {ev.isSimulated ? 'Simulated Demo' : 'Real Telemetry'}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-[#6C7489] tabular-nums shrink-0">
                          {formatTimeShort(ev.timestamp)}
                        </span>
                      </div>

                      <div className="text-[14px] font-semibold text-[#17213D] mt-1.5 truncate">
                        {ev.eventCategory} ·{' '}
                        <span className="font-normal text-[#475066]">{ev.honeypotName}</span>
                      </div>
                      <div className="text-[13px] text-[#475066] mt-0.5 truncate">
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
        {/* Attack Activity Graph */}
        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#17213D]">Attack Activity</h3>
          <p className="text-sm text-[#6C7489] mt-0.5 mb-4">
            Observed decoy interactions grouped across recent intervals.
          </p>
          <div className="h-[235px]">
            {data && data.activityTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.activityTimeline}>
                  <defs>
                    <linearGradient id="ovEventsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4338CA" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#16B8D4" stopOpacity={0.04} />
                    </linearGradient>
                    <linearGradient id="ovCritGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E5484D" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#E5484D" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 12, fill: '#6C7489' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6C7489' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DCD4FF',
                      borderRadius: '14px',
                      fontSize: '13px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="events"
                    name="Total Events"
                    stroke="#4338CA"
                    fill="url(#ovEventsGrad)"
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="critical"
                    name="High/Critical"
                    stroke="#E5484D"
                    fill="url(#ovCritGrad)"
                    strokeWidth={2.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#6C7489] bg-[#F7F6F1] rounded-2xl">
                Activity curve populates once telemetry arrives.
              </div>
            )}
          </div>
        </div>

        {/* Threat Severity Distribution */}
        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#17213D]">
            Threat Severity Distribution
          </h3>
          <p className="text-sm text-[#6C7489] mt-0.5 mb-4">
            Breakdown of captured events by evaluated severity level.
          </p>
          <div className="h-[235px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.severityDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#475066' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6C7489' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DCD4FF',
                    borderRadius: '14px',
                    fontSize: '13px',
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

        {/* Most Targeted Honeypots */}
        <div className="trapnet-card rounded-3xl p-6">
          <h3 className="font-display text-[19px] font-bold text-[#17213D]">
            Most Targeted Honeypots
          </h3>
          <p className="text-sm text-[#6C7489] mt-0.5 mb-4">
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
                    <stop offset="0%" stopColor="#4338CA" />
                    <stop offset="100%" stopColor="#16B8D4" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#6C7489' }} />
                <YAxis
                  type="category"
                  dataKey="protocol"
                  width={95}
                  tick={{ fontSize: 12, fill: '#17213D', fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DCD4FF',
                    borderRadius: '14px',
                    fontSize: '13px',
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
