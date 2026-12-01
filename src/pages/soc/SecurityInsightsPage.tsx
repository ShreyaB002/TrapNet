import {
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
import type { SecurityInsightsData } from '../../../shared/types.ts';

interface SecurityInsightsPageProps {
  data: SecurityInsightsData | null;
  loading: boolean;
  error: string | null;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#D94A50',
  High: '#E88A45',
  Medium: '#D5A83E',
  Low: '#48A77B',
};

export function SecurityInsightsPage({ data, loading, error }: SecurityInsightsPageProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-72 bg-[#ECE9DF] rounded-xl animate-pulse" />
        <div className="h-72 bg-white border border-[#E7E4DA] rounded-2xl animate-pulse" />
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#20243A] leading-tight">
          Security Insights
        </h1>
        <p className="text-[16px] text-[#555B6C] mt-1.5">
          Broader deception intelligence across risk scoring, honeypot targeting, and observed MITRE ATT&amp;CK patterns.
        </p>
      </div>

      {/* A. Risk Analytics */}
      <section className="bg-white border border-[#E7E4DA] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E7E4DA] pb-5">
          <div>
            <p className="text-xs font-semibold text-[#4135C8]">01 — Risk Analytics</p>
            <h2 className="font-display text-[24px] font-bold text-[#20243A] mt-1">
              Session Risk &amp; Observed Behaviour Patterns
            </h2>
          </div>
          <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-2xl px-5 py-3 text-right">
            <div className="text-xs text-[#858A98]">Average Session Risk Score</div>
            <div className="font-display text-[28px] font-bold text-[#4135C8] leading-tight tabular-nums">
              {insights.averageRiskScore}{' '}
              <span className="text-sm font-normal text-[#858A98]">/ 100</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-[#20243A] mb-3">
              Risk Score Distribution
            </h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.riskDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                  <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#555B6C' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Sessions" fill="#4135C8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#20243A] mb-3">
              Sessions by Severity
            </h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.sessionSeverityCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                  <XAxis dataKey="severity" tick={{ fontSize: 12, fill: '#555B6C' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Sessions" radius={[8, 8, 0, 0]}>
                    {insights.sessionSeverityCounts.map((s) => (
                      <Cell
                        key={s.severity}
                        fill={SEVERITY_COLORS[s.severity] || '#5849D6'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#20243A] mb-3">
              Most Common Suspicious Behaviours
            </h3>
            {insights.commonBehaviours.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center bg-[#F8F7F2] rounded-xl text-xs text-[#858A98]">
                No behaviour patterns recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {insights.commonBehaviours.map((b) => (
                  <div
                    key={b.behaviour}
                    className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl px-4 py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="text-[#20243A] font-medium truncate pr-2">
                      {b.behaviour}
                    </span>
                    <span className="font-mono font-bold text-[#4135C8] tabular-nums shrink-0">
                      {b.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* B. Honeypot Performance */}
      <section className="bg-white border border-[#E7E4DA] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E7E4DA] pb-5">
          <p className="text-xs font-semibold text-[#4135C8]">02 — Honeypot Performance</p>
          <h2 className="font-display text-[24px] font-bold text-[#20243A] mt-1">
            Decoy Targeting, Protocol Breakdown &amp; Telemetry Volume
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#20243A]">Most Targeted Decoys</h3>
            {insights.honeypotPerformance.map((hp) => (
              <div
                key={hp.name}
                className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-4 flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-sm text-[#20243A]">{hp.name}</div>
                  <div className="text-xs text-[#858A98] font-mono mt-0.5">
                    {hp.protocol} · {hp.sessions} session{hp.sessions === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="font-mono text-lg font-bold text-[#20243A] tabular-nums">
                  {hp.interactions}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold text-[#20243A] mb-3">Protocol Distribution</h3>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.protocolDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                  <XAxis dataKey="protocol" tick={{ fontSize: 11, fill: '#555B6C' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Events" fill="#5849D6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4">
            <h3 className="text-sm font-semibold text-[#20243A] mb-3">
              Real vs Simulated Activity Over Time
            </h3>
            <div className="h-[240px]">
              {insights.activityOverTime.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={insights.activityOverTime}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE0" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#858A98' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#858A98' }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="real"
                      name="Real Telemetry"
                      stroke="#48A77B"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="simulated"
                      name="Simulated Demo"
                      stroke="#4135C8"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center bg-[#F8F7F2] rounded-xl text-xs text-[#858A98]">
                  Activity timeline populates as telemetry arrives.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* C. MITRE ATT&CK Insights */}
      <section className="bg-white border border-[#E7E4DA] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E7E4DA] pb-5">
          <p className="text-xs font-semibold text-[#4135C8]">03 — MITRE ATT&amp;CK Insights</p>
          <h2 className="font-display text-[24px] font-bold text-[#20243A] mt-1">
            Evidence-Supported Tactics &amp; Techniques Observed
          </h2>
        </div>

        {insights.mitreInsights.length === 0 ? (
          <div className="py-12 text-center bg-[#F8F7F2] border border-dashed border-[#DCD8CC] rounded-2xl text-sm text-[#858A98]">
            No MITRE ATT&amp;CK techniques have been observed yet. Techniques appear only when session evidence matches documented rules.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {insights.mitreInsights.map((m) => (
              <div
                key={m.techniqueId}
                className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#4135C8]">{m.techniqueId}</span>
                    <span className="font-medium text-[#555B6C]">{m.tactic}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#20243A] mt-2">
                    {m.techniqueName}
                  </h3>
                  <p className="text-xs text-[#555B6C] mt-1.5 leading-relaxed">{m.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E7E4DA] text-xs font-medium text-[#20243A] tabular-nums">
                  Observed across <strong>{m.sessionCount}</strong> session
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
