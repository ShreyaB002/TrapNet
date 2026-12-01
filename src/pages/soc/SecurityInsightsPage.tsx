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
import { TrapNetLoadingScreen } from '../../components/TrapNetBrand.tsx';
import type { SecurityInsightsData } from '../../../shared/types.ts';

interface SecurityInsightsPageProps {
  data: SecurityInsightsData | null;
  loading: boolean;
  error: string | null;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#E5484D',
  High: '#F08A45',
  Medium: '#E6B84C',
  Low: '#36A77C',
};

const PROTOCOL_PALETTE = ['#4338CA', '#16B8D4', '#7357ED', '#36A77C', '#F08A45'];

export function SecurityInsightsPage({ data, loading, error }: SecurityInsightsPageProps) {
  if (loading && !data) {
    return (
      <TrapNetLoadingScreen
        title="Compiling Security Insights"
        subtitle="Aggregating session risk scores, decoy targeting statistics, and MITRE ATT&CK patterns..."
      />
    );
  }

  if (error && !data) {
    return (
      <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-2xl p-6 text-sm">
        {error}
      </div>
    );
  }

  const insights = data || {
    averageRiskScore: 0,
    riskDistribution: [],
    sessionSeverityCounts: [],
    commonBehaviours: [],
    honeypotPerformance: [],
    protocolDistribution: [],
    activityOverTime: [],
    mitreInsights: [],
  };

  const maxBehaviourCount = Math.max(
    1,
    ...insights.commonBehaviours.map((b) => b.count)
  );
  const maxHoneypotCount = Math.max(
    1,
    ...insights.honeypotPerformance.map((h) => h.interactions)
  );

  return (
    <div className="space-y-8 animate-view-enter">
      <div>
        <p className="text-xs font-bold tracking-wider uppercase text-[#4338CA] mb-1">
          Deception Intelligence &amp; Analytics
        </p>
        <h1 className="font-display text-[34px] sm:text-[40px] font-extrabold tracking-tight text-[#17213D] leading-tight">
          Security Insights
        </h1>
        <p className="text-[16px] text-[#475066] mt-1.5">
          Actionable analytics across session risk scoring, attack categories, decoy performance, and MITRE ATT&amp;CK evidence.
        </p>
      </div>

      {/* 01. Risk Analytics & Category Breakdown */}
      <section className="trapnet-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E0D6] pb-5">
          <div>
            <p className="text-xs font-bold text-[#4338CA]">01 — Risk &amp; Behaviour Analytics</p>
            <h2 className="font-display text-[26px] font-bold text-[#17213D] mt-1">
              Risk Distribution, Severity &amp; Attack Categories
            </h2>
          </div>
          <div
            className="border border-[#DCD4FF] rounded-2xl px-6 py-3.5 text-right"
            style={{
              background: 'linear-gradient(135deg, #F0EDFF 0%, #EDF5FF 100%)',
            }}
          >
            <div className="text-xs font-semibold text-[#475066]">Average Session Risk Score</div>
            <div className="font-display text-[32px] font-extrabold text-[#4338CA] leading-tight tabular-nums">
              {insights.averageRiskScore}{' '}
              <span className="text-sm font-medium text-[#6C7489]">/ 100</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#17213D] mb-3">
              Risk Score Distribution
            </h3>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.riskDistribution}>
                  <defs>
                    <linearGradient id="riskDistGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4338CA" />
                      <stop offset="100%" stopColor="#7357ED" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                  <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#475066' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6C7489' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DCD4FF',
                      borderRadius: '14px',
                      fontSize: '13px',
                    }}
                  />
                  <Bar dataKey="count" name="Sessions" fill="url(#riskDistGrad)" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="font-display text-[17px] font-bold text-[#17213D] mb-3">
              Severity Distribution
            </h3>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.sessionSeverityCounts}>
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
                  <Bar dataKey="count" name="Sessions" radius={[10, 10, 0, 0]}>
                    {insights.sessionSeverityCounts.map((s) => (
                      <Cell
                        key={s.severity}
                        fill={SEVERITY_COLORS[s.severity] || '#7357ED'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="font-display text-[17px] font-bold text-[#17213D] mb-3">
              Attack Category Breakdown
            </h3>
            {insights.commonBehaviours.length === 0 ? (
              <div className="h-[240px] flex items-center justify-center bg-[#F7F6F1] rounded-2xl text-sm text-[#6C7489]">
                No behaviour patterns recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {insights.commonBehaviours.map((b, idx) => {
                  const pct = Math.round((b.count / maxBehaviourCount) * 100);
                  const barColor = PROTOCOL_PALETTE[idx % PROTOCOL_PALETTE.length];
                  return (
                    <div
                      key={b.behaviour}
                      className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-xl px-4 py-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[#17213D] font-semibold truncate pr-2">
                          {b.behaviour}
                        </span>
                        <span className="font-mono font-bold text-[#4338CA] tabular-nums shrink-0">
                          {b.count}
                        </span>
                      </div>
                      <div className="h-2 bg-white rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 02. Honeypot Performance & Threat Activity Over Time */}
      <section className="trapnet-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E3E0D6] pb-5">
          <p className="text-xs font-bold text-[#16B8D4]">02 — Honeypot Interaction Statistics</p>
          <h2 className="font-display text-[26px] font-bold text-[#17213D] mt-1">
            Decoy Targeting, Protocol Breakdown &amp; Activity Over Time
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h3 className="font-display text-[17px] font-bold text-[#17213D]">
              Honeypot Interaction Volume
            </h3>
            {insights.honeypotPerformance.map((hp, idx) => {
              const pct = Math.round((hp.interactions / maxHoneypotCount) * 100);
              const color = PROTOCOL_PALETTE[idx % PROTOCOL_PALETTE.length];
              return (
                <div
                  key={hp.name}
                  className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-[15px] text-[#17213D]">{hp.name}</div>
                      <div className="text-xs text-[#6C7489] font-mono mt-0.5">
                        {hp.protocol} · {hp.sessions} session{hp.sessions === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="font-mono text-xl font-extrabold text-[#17213D] tabular-nums">
                      {hp.interactions}
                    </div>
                  </div>
                  <div className="h-2 bg-white rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-display text-[17px] font-bold text-[#17213D] mb-3">
              Protocol Distribution
            </h3>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.protocolDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                  <XAxis dataKey="protocol" tick={{ fontSize: 11, fill: '#475066' }} />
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
                    {insights.protocolDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.protocol}
                        fill={PROTOCOL_PALETTE[idx % PROTOCOL_PALETTE.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4">
            <h3 className="font-display text-[17px] font-bold text-[#17213D] mb-3">
              Threat Activity Over Time
            </h3>
            <div className="h-[260px]">
              {insights.activityOverTime.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={insights.activityOverTime}>
                    <defs>
                      <linearGradient id="insRealGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#36A77C" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#36A77C" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="insSimGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16B8D4" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4338CA" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9E6DC" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#6C7489' }} />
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
                      dataKey="real"
                      name="Real Telemetry"
                      stroke="#36A77C"
                      fill="url(#insRealGrad)"
                      strokeWidth={2.5}
                    />
                    <Area
                      type="monotone"
                      dataKey="simulated"
                      name="Simulated Demo"
                      stroke="#4338CA"
                      fill="url(#insSimGrad)"
                      strokeWidth={2.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center bg-[#F7F6F1] rounded-2xl text-sm text-[#6C7489]">
                  Activity timeline populates as telemetry arrives.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 03. MITRE ATT&CK Insights */}
      <section className="trapnet-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E3E0D6] pb-5">
          <p className="text-xs font-bold text-[#7357ED]">03 — MITRE ATT&amp;CK Insights</p>
          <h2 className="font-display text-[26px] font-bold text-[#17213D] mt-1">
            Evidence-Supported Tactics &amp; Techniques Observed
          </h2>
        </div>

        {insights.mitreInsights.length === 0 ? (
          <div className="py-12 text-center bg-[#F7F6F1] border border-dashed border-[#D8D4C8] rounded-2xl text-[15px] text-[#6C7489]">
            No MITRE ATT&amp;CK techniques have been observed yet. Techniques appear only when session evidence matches documented rules.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {insights.mitreInsights.map((m) => (
              <div
                key={m.techniqueId}
                className="bg-gradient-to-br from-[#F0EDFF]/55 to-[#EDF5FF]/55 border border-[#DCD4FF] rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-extrabold text-white bg-[#4338CA] px-2.5 py-0.5 rounded-lg">
                      {m.techniqueId}
                    </span>
                    <span className="font-bold text-[#4338CA]">{m.tactic}</span>
                  </div>
                  <h3 className="font-display text-[18px] font-bold text-[#17213D] mt-3">
                    {m.techniqueName}
                  </h3>
                  <p className="text-sm text-[#475066] mt-1.5 leading-relaxed">{m.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#DCD4FF] text-xs font-semibold text-[#17213D] tabular-nums">
                  Observed across <strong className="text-[#4338CA]">{m.sessionCount}</strong> session
                  {m.sessionCount === 1 ? '' : 's'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
