import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Play,
  Radar,
  Server,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GlobalThreatMap } from '../../components/GlobalThreatMap.tsx';
import { formatTimeShort, SeverityIndicator } from '../../components/SeverityTag.tsx';
import type { DashboardOverviewData, DemoStatus } from '../../../shared/types.ts';

interface OverviewPageProps {
  data: DashboardOverviewData | null;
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
  loading,
  error,
  demoStatus,
  onStartDemo,
  onInjectBurst,
  onOpenSession,
  onOpenLiveThreats,
}: OverviewPageProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-80 bg-[#ECE9DF] rounded-xl animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-32 bg-white border border-[#E7E4DA] rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-[#E7E4DA] rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-2xl p-6 text-sm">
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

  const metricCards = [
    {
      label: 'Total Events',
      value: metrics.totalEvents,
      sub: `${metrics.realEventsCount} real · ${metrics.simulatedEventsCount} demo`,
      icon: Activity,
      tint: 'bg-[#EEEAFE] text-[#4135C8]',
    },
    {
      label: 'Active Incidents',
      value: metrics.activeIncidents,
      sub: 'Open or investigating',
      icon: ShieldAlert,
      tint: 'bg-[#F8E8DF] text-[#B8591E]',
    },
    {
      label: 'Critical Alerts',
      value: metrics.criticalAlerts,
      sub: 'High-impact detections',
      icon: AlertOctagon,
      tint: 'bg-[#FDF0F0] text-[#D94A50]',
    },
    {
      label: 'Contained Threats',
      value: metrics.containedThreats,
      sub: 'Resolved in sandbox',
      icon: CheckCircle2,
      tint: 'bg-[#DDF2E5] text-[#286C4C]',
    },
    {
      label: 'Active Honeypots',
      value: metrics.activeHoneypots,
      sub: 'Isolated sensors online',
      icon: Server,
      tint: 'bg-[#DDF4F5] text-[#1D6368]',
    },
    {
      label: 'Suspicious Sessions',
      value: metrics.suspiciousSessions,
      sub: 'Correlated sequences',
      icon: Radar,
      tint: 'bg-[#F5F3EC] text-[#20243A]',
    },
  ];

  const isEmpty = metrics.totalEvents === 0;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#20243A] leading-tight">
            Security Operations Overview
          </h1>
          <p className="text-[16px] text-[#555B6C] mt-1.5">
            Monitor deception activity, understand suspicious behaviour and investigate emerging threats.
          </p>
        </div>

        {!demoStatus.running && (
          <button
            type="button"
            onClick={onStartDemo}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start Demo Simulation</span>
          </button>
        )}
      </div>

      {/* Six Core Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-[#E7E4DA] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[#555B6C]">{card.label}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.tint}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-4">
                <div className="font-display text-[32px] leading-none font-bold text-[#20243A] tabular-nums">
                  {card.value}
                </div>
                <div className="text-xs text-[#858A98] mt-2 truncate tabular-nums">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Empty State Guidance Banner when zero events exist yet */}
      {isEmpty && (
        <div className="bg-[#EEEAFE]/60 border border-[#D8D1FA] rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#20243A]">
              Decoy Sensors Armed — Awaiting First Interaction
            </h2>
            <p className="text-[15px] text-[#555B6C] mt-1">
              Start the explicit Demo Simulation for a live multi-honeypot demonstration, inject a controlled test burst, or probe the Live Fake Web Portal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start Demo Simulation</span>
            </button>
            <button
              type="button"
              onClick={onInjectBurst}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#20243A] bg-white border border-[#DCD8CC] hover:bg-[#F5F3EC] rounded-xl cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#4135C8]" />
              <span>Inject Test Burst</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Visual Section: Map + Live Threat Timeline */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7">
          <GlobalThreatMap markers={data?.mapMarkers || []} />
        </div>

        <div className="xl:col-span-5 bg-white border border-[#E7E4DA] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[18px] font-semibold text-[#20243A]">Live Threat Timeline</h3>
                <p className="text-sm text-[#555B6C] mt-0.5">
                  Real-time WebSocket feed of correlated decoy events.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLiveThreats}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4135C8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View all</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!data || data.recentEvents.length === 0 ? (
              <div className="py-16 text-center border border-dashed border-[#DCD8CC] rounded-xl bg-[#F8F7F2]">
                <p className="text-sm font-medium text-[#20243A]">No events recorded yet</p>
                <p className="text-xs text-[#858A98] mt-1">
                  Events appear here instantly as decoys receive traffic.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E7E4DA] max-h-[340px] overflow-y-auto pr-1">
                {data.recentEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onOpenSession(ev.sessionId)}
                    className="w-full text-left py-3 hover:bg-[#F8F7F2] px-2 -mx-2 rounded-xl transition-colors cursor-pointer block"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <SeverityIndicator severity={ev.severity} />
                        <span className="text-xs text-[#858A98]">·</span>
                        <span className="font-mono text-xs font-medium text-[#20243A] tabular-nums truncate">
                          {ev.sourceIp}
                        </span>
                        {ev.isSimulated && (
                          <span className="text-[11px] font-semibold text-[#4135C8]">
                            (Simulated)
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono text-[#858A98] tabular-nums shrink-0">
                        {formatTimeShort(ev.timestamp)}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#20243A] mt-1 truncate">
                      {ev.eventCategory} — {ev.honeypotName}
                    </div>
                    <div className="text-xs text-[#555B6C] mt-0.5 truncate">
                      {ev.summary}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Lower Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attack Activity Chart */}
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
          <h3 className="text-[17px] font-semibold text-[#20243A]">Attack Activity</h3>
          <p className="text-xs text-[#858A98] mt-0.5 mb-4">
            Observed decoy interactions grouped across recent intervals.
          </p>
          <div className="h-[220px]">
            {data && data.activityTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.activityTimeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 12, fill: '#858A98' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E7E4DA',
                      borderRadius: '12px',
                      fontSize: '13px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="events"
                    name="Total Events"
                    stroke="#4135C8"
                    fill="#EEEAFE"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="critical"
                    name="High/Critical"
                    stroke="#D94A50"
                    fill="#FDF0F0"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#858A98] bg-[#F8F7F2] rounded-xl">
                Activity curve populates once telemetry arrives.
              </div>
            )}
          </div>
        </div>

        {/* Alert Severity Distribution */}
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
          <h3 className="text-[17px] font-semibold text-[#20243A]">Alert Severity Distribution</h3>
          <p className="text-xs text-[#858A98] mt-0.5 mb-4">
            Breakdown of captured events by evaluated severity level.
          </p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.severityDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#555B6C' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E7E4DA',
                    borderRadius: '12px',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="count" name="Events" radius={[8, 8, 0, 0]}>
                  {(data?.severityDistribution || []).map((entry) => (
                    <Cell key={entry.severity} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Targeted Honeypots */}
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
          <h3 className="text-[17px] font-semibold text-[#20243A]">Most Targeted Honeypots</h3>
          <p className="text-xs text-[#858A98] mt-0.5 mb-4">
            Cumulative interactions observed per isolated decoy service.
          </p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.targetedHoneypots || []}
                layout="vertical"
                margin={{ left: 10, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                <YAxis
                  type="category"
                  dataKey="protocol"
                  width={90}
                  tick={{ fontSize: 12, fill: '#20243A' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E7E4DA',
                    borderRadius: '12px',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="count" name="Interactions" fill="#5849D6" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
