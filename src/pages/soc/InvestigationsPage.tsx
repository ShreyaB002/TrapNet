import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Info,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  formatDateTime,
  InvestigationStatusText,
  SeverityIndicator,
} from '../../components/SeverityTag.tsx';
import { api, parseApiError } from '../../lib/api.ts';
import type {
  InvestigationNote,
  InvestigationStatus,
  RiskFactorDetail,
  ThreatEvent,
  ThreatSession,
} from '../../../shared/types.ts';

interface InvestigationsPageProps {
  sessions: ThreatSession[];
  initialSessionId: string | null;
  onRefreshSessions: () => Promise<void>;
}

const FACTOR_COLORS: Record<RiskFactorDetail['key'], string> = {
  severity: '#C9444A',
  frequency: '#D17638',
  behaviour: '#3E46B3',
  progression: '#1B7F88',
  confidence: '#2E8A68',
};

function CircularRiskGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 76
      ? '#C9444A'
      : clamped >= 51
      ? '#D17638'
      : clamped >= 26
      ? '#B58926'
      : '#2E8A68';

  const label =
    clamped >= 76 ? 'Critical Risk' : clamped >= 51 ? 'High Risk' : clamped >= 26 ? 'Elevated' : 'Low Risk';

  return (
    <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 124 124" aria-hidden="true">
        <circle
          cx="62"
          cy="62"
          r={radius}
          fill="none"
          stroke="#E4DDD0"
          strokeWidth="11"
        />
        <circle
          cx="62"
          cy="62"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-[34px] font-extrabold text-[#1F2430] leading-none tabular-nums">
          {clamped}
        </span>
        <span className="text-[11px] font-bold mt-1" style={{ color }}>
          {label}
        </span>
        <span className="text-[10px] text-[#767D8D]">/ 100 pts</span>
      </div>
    </div>
  );
}

export function InvestigationsPage({
  sessions,
  initialSessionId,
  onRefreshSessions,
}: InvestigationsPageProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | InvestigationStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSessionId);

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    session: ThreatSession;
    timeline: ThreatEvent[];
    notes: InvestigationNote[];
  } | null>(null);

  const [expandedEvents, setExpandedEvents] = useState<Record<string, boolean>>({});
  const [noteInput, setNoteInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialSessionId) {
      setSelectedId(initialSessionId);
    }
  }, [initialSessionId]);

  const filteredSessions = sessions.filter((s) => {
    if (statusFilter !== 'all' && s.investigationStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hit =
        s.id.toLowerCase().includes(q) ||
        s.sourceIp.toLowerCase().includes(q) ||
        s.honeypotName.toLowerCase().includes(q) ||
        s.protocol.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  useEffect(() => {
    if (!selectedId && filteredSessions.length > 0) {
      setSelectedId(filteredSessions[0].id);
    }
  }, [selectedId, filteredSessions]);

  async function loadDetail(id: string) {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await api.getSessionDetail(id);
      setDetail(res);
      setExpandedEvents({});
    } catch (err) {
      setDetailError(parseApiError(err));
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId]);

  // Silently refresh open session detail when WebSocket pushes new events into this session
  useEffect(() => {
    if (!selectedId || !detail || detail.session.id !== selectedId) return;
    const latest = sessions.find((s) => s.id === selectedId);
    if (
      latest &&
      (latest.eventCount !== detail.session.eventCount ||
        latest.lastSeen !== detail.session.lastSeen)
    ) {
      api
        .getSessionDetail(selectedId)
        .then((res) => setDetail(res))
        .catch(() => {});
    }
  }, [sessions, selectedId, detail]);

  async function handleStatusChange(nextStatus: InvestigationStatus) {
    if (!detail) return;
    setActionBusy(true);
    setActionNotice(null);
    setDetailError(null);
    try {
      const res = await api.updateSessionStatus(detail.session.id, nextStatus);
      setDetail((prev) => (prev ? { ...prev, session: res.session } : prev));
      await onRefreshSessions();
      setActionNotice(`Session marked as "${nextStatus}".`);
    } catch (err) {
      setDetailError(parseApiError(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!detail || !noteInput.trim()) return;
    setActionBusy(true);
    setActionNotice(null);
    setDetailError(null);
    try {
      const res = await api.addSessionNote(detail.session.id, noteInput.trim());
      setDetail((prev) =>
        prev ? { ...prev, notes: [res.note, ...prev.notes] } : prev
      );
      setNoteInput('');
      setActionNotice('Investigation note saved to session record.');
    } catch (err) {
      setDetailError(parseApiError(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleExportPdf() {
    if (!detail) return;
    setActionBusy(true);
    setActionNotice(null);
    setDetailError(null);
    try {
      const pdfBlob = await api.exportSessionPdf(detail.session.id);
      const url = URL.createObjectURL(pdfBlob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `trapnet-investigation-${detail.session.id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setActionNotice('PDF investigation summary compiled, downloaded, and logged to audit trail.');
    } catch (err) {
      setDetailError(parseApiError(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleExportJson() {
    if (!detail) return;
    setActionBusy(true);
    setActionNotice(null);
    try {
      const report = await api.exportSessionReport(detail.session.id);
      const blob = new Blob([JSON.stringify(report, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `trapnet-investigation-${detail.session.id}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setActionNotice('Investigation JSON report exported and logged to audit trail.');
    } catch (err) {
      setDetailError(parseApiError(err));
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <p className="text-xs font-bold tracking-wider uppercase text-[#3E46B3] mb-1">
          Analyst Investigation Workspace
        </p>
        <h1 className="font-display text-[34px] sm:text-[40px] font-extrabold tracking-tight text-[#1F2430] leading-tight">
          Investigation Center
        </h1>
        <p className="text-[16px] text-[#4F5666] mt-1.5">
          Correlated session timelines, 5-factor explainable risk scoring, and evidence-backed MITRE ATT&amp;CK mapping.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Session Queue */}
        <div className="xl:col-span-4 trapnet-card rounded-3xl p-5 space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#767D8D] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter sessions by IP, ID, decoy..."
              className="w-full pl-9 pr-4 py-2.5 text-sm bg-[#EFE9DD] border border-[#D8D0BE] rounded-xl text-[#1F2430] focus:outline-none focus:border-[#3E46B3]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFE9DD] rounded-xl">
            {(['all', 'open', 'investigating', 'resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#FAF7F0] text-[#3E46B3] shadow-xs'
                    : 'text-[#4F5666] hover:text-[#1F2430]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredSessions.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-[#D8D0BE] rounded-2xl bg-[#EFE9DD]">
              <p className="text-sm font-bold text-[#1F2430]">No sessions to investigate</p>
              <p className="text-xs text-[#767D8D] mt-1">
                Correlated sessions appear automatically when decoy sensors record activity.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
              {filteredSessions.map((s) => {
                const active = selectedId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#ECEAF7] to-[#E7F1F6] border-[#3E46B3] shadow-xs'
                        : 'bg-[#FAF7F0] border-[#DED6C6] hover:bg-[#EFE9DD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#1F2430] tabular-nums">
                        {s.sourceIp}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-[#3E46B3] tabular-nums">
                        {s.riskScore}/100
                      </span>
                    </div>
                    <div className="text-xs text-[#4F5666] mt-1 truncate">
                      {s.honeypotName} · {s.eventCount} event{s.eventCount === 1 ? '' : 's'}
                    </div>
                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[#DED6C6]/80">
                      <SeverityIndicator severity={s.overallSeverity} />
                      <div className="flex items-center gap-2">
                        {s.isSimulated && (
                          <span className="text-[11px] font-semibold text-[#3E46B3]">Demo</span>
                        )}
                        <InvestigationStatusText status={s.investigationStatus} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Detailed Investigation Workspace */}
        <div className="xl:col-span-8 space-y-6">
          {detailLoading ? (
            <div className="trapnet-card rounded-3xl p-12 text-center text-[15px] text-[#767D8D]">
              Loading session investigation workspace...
            </div>
          ) : detailError ? (
            <div className="bg-[#FAECEB] border border-[#EBC2BF] text-[#A83236] rounded-2xl p-6 text-sm">
              {detailError}
            </div>
          ) : !detail ? (
            <div className="trapnet-card rounded-3xl p-14 text-center">
              <p className="font-display text-lg font-bold text-[#1F2430]">
                Select a session to inspect
              </p>
              <p className="text-[15px] text-[#4F5666] mt-1">
                Choose a correlated session from the queue to examine its timeline, risk breakdown, and MITRE ATT&amp;CK evidence.
              </p>
            </div>
          ) : (
            <>
              {actionNotice && (
                <div className="bg-[#E6F2EC] border border-[#B9DFCD] text-[#1E6B4B] rounded-2xl px-5 py-3.5 text-sm">
                  {actionNotice}
                </div>
              )}

              {/* A. Session Overview + Investigation Actions */}
              <section className="trapnet-card rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-[26px] font-extrabold text-[#1F2430] font-mono tabular-nums">
                        {detail.session.sourceIp}
                      </h2>
                      <SeverityIndicator severity={detail.session.overallSeverity} />
                      <InvestigationStatusText status={detail.session.investigationStatus} />
                      {detail.session.isSimulated && (
                        <span className="text-xs font-bold text-[#3E46B3]">
                          · Simulated Demo Session
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#767D8D] mt-1">
                      Session ID: {detail.session.id} · Target: {detail.session.honeypotName} (
                      {detail.session.protocol})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={actionBusy || detail.session.investigationStatus === 'investigating'}
                      onClick={() => handleStatusChange('investigating')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#3E46B3] bg-[#ECEAF7] hover:bg-[#DFDBF3] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark as Investigating</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy || detail.session.investigationStatus === 'resolved'}
                      onClick={() => handleStatusChange('resolved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#2E8A68] hover:opacity-95 disabled:opacity-50 rounded-xl transition-opacity cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark as Resolved</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleExportPdf}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-gradient-to-r from-[#3E46B3] to-[#5A54CC] hover:opacity-95 disabled:opacity-50 rounded-xl transition-opacity cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleExportJson}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] border border-[#D8D0BE] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <span>JSON</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#DED6C6] text-sm">
                  <div>
                    <div className="text-xs text-[#767D8D]">First Seen</div>
                    <div className="font-mono text-xs font-semibold text-[#1F2430] mt-1 tabular-nums">
                      {formatDateTime(detail.session.firstSeen)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#767D8D]">Last Seen</div>
                    <div className="font-mono text-xs font-semibold text-[#1F2430] mt-1 tabular-nums">
                      {formatDateTime(detail.session.lastSeen)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#767D8D]">Origin Status</div>
                    <div className="text-xs font-semibold text-[#1F2430] mt-1">
                      {detail.session.geoVerified
                        ? `${detail.session.sourceCity}, ${detail.session.sourceCountry}`
                        : detail.session.isSimulated
                        ? 'Simulated Demo Origin'
                        : 'Unverified Geolocation'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#767D8D]">Correlated Events</div>
                    <div className="font-mono text-base font-extrabold text-[#3E46B3] mt-0.5 tabular-nums">
                      {detail.session.eventCount}
                    </div>
                  </div>
                </div>
              </section>

              {/* B. Explainable 5-Factor Risk Score Breakdown */}
              <section
                className="trapnet-card rounded-3xl p-6 space-y-5"
                style={{
                  background: 'linear-gradient(155deg, #FAF7F0 55%, #ECEAF7 100%)',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <CircularRiskGauge score={detail.session.riskScore} />
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#3E46B3]">
                      5-Factor Transparent Scoring Model
                    </div>
                    <h3 className="font-display text-[21px] font-bold text-[#1F2430]">
                      Explainable Risk Score Breakdown
                    </h3>
                    <p className="text-[15px] text-[#4F5666] leading-relaxed">
                      {detail.session.riskBreakdown.summary}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#DED6C6]">
                  {detail.session.riskBreakdown.factors.map((f) => {
                    const pct = Math.round((f.score / f.maxScore) * 100);
                    const barColor = FACTOR_COLORS[f.key] || '#3E46B3';
                    return (
                      <div
                        key={f.key}
                        className="bg-[#FAF7F0] border border-[#DED6C6] rounded-2xl p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-[#1F2430]">{f.label}</span>
                          <span
                            className="font-mono text-xs font-extrabold tabular-nums"
                            style={{ color: barColor }}
                          >
                            {f.score} / {f.maxScore} pts
                          </span>
                        </div>
                        <div className="h-2.5 bg-[#ECEAF7] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: barColor }}
                          />
                        </div>
                        <p className="text-xs text-[#4F5666] leading-relaxed">{f.explanation}</p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* C. Vertical Chronological Attack Timeline & D. MITRE ATT&CK */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 trapnet-card rounded-3xl p-6">
                  <h3 className="font-display text-[20px] font-bold text-[#1F2430] mb-1">
                    Observed Session Sequence
                  </h3>
                  <p className="text-sm text-[#767D8D] mb-6">
                    {detail.session.isSimulated
                      ? 'Explicitly marked simulated demo sequence captured in session.'
                      : 'Actual chronological sequence of observed decoy interactions.'}
                  </p>

                  <ol className="relative space-y-5 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-[#D4CEF0]">
                    {detail.timeline.map((ev, idx) => {
                      const isExpanded = !!expandedEvents[ev.id];
                      return (
                        <li key={ev.id} className="relative pl-9">
                          <span
                            className="absolute left-0 top-1 w-6 h-6 rounded-full bg-gradient-to-br from-[#3E46B3] to-[#1B7F88] text-[#FAF7F0] text-[11px] font-mono font-bold flex items-center justify-center shadow-xs"
                            aria-hidden="true"
                          >
                            {idx + 1}
                          </span>
                          <div className="bg-[#EFE9DD] border border-[#DED6C6] rounded-2xl p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <SeverityIndicator severity={ev.severity} />
                                <span className="text-sm font-bold text-[#1F2430]">
                                  {ev.eventCategory}
                                </span>
                              </div>
                              <span className="font-mono text-xs text-[#767D8D] tabular-nums">
                                {formatDateTime(ev.timestamp)}
                              </span>
                            </div>

                            <p className="text-[14px] text-[#4F5666] mt-1.5 leading-relaxed">
                              {ev.summary}
                            </p>

                            {ev.commandOrPath && (
                              <pre className="mt-2.5 bg-[#232938] text-[#F2EEE4] rounded-xl px-3.5 py-2.5 text-xs font-mono overflow-x-auto">
                                {ev.commandOrPath}
                              </pre>
                            )}

                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="text-xs font-mono text-[#3E46B3] font-semibold">
                                +{ev.riskContribution} risk pts
                                {ev.mitreTechniqueId ? ` · ${ev.mitreTechniqueId}` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedEvents((prev) => ({
                                    ...prev,
                                    [ev.id]: !prev[ev.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F5666] hover:text-[#3E46B3] cursor-pointer"
                              >
                                <span>{isExpanded ? 'Hide technical payload' : 'Technical details'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="mt-3 pt-3 border-t border-[#DED6C6] space-y-2 animate-view-enter">
                                {ev.behaviourIndicators.length > 0 && (
                                  <div className="text-xs text-[#1F2430]">
                                    <span className="font-semibold text-[#767D8D]">Indicators: </span>
                                    {ev.behaviourIndicators.join(' · ')}
                                  </div>
                                )}
                                <pre className="text-[11px] font-mono bg-[#FAF7F0] border border-[#DED6C6] rounded-xl p-3 overflow-x-auto text-[#1F2430]">
                                  {JSON.stringify(ev.rawPayload, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>

                <section className="lg:col-span-5 trapnet-card rounded-3xl p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-[20px] font-bold text-[#1F2430]">
                      MITRE ATT&amp;CK Mapping
                    </h3>
                    <p className="text-sm text-[#767D8D] mt-0.5">
                      Techniques mapped strictly where supporting decoy evidence exists.
                    </p>
                  </div>

                  {detail.session.mitreTechniques.length === 0 ? (
                    <div className="bg-[#EFE9DD] border border-[#DED6C6] rounded-2xl p-4 text-sm text-[#4F5666] flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-[#767D8D] shrink-0 mt-0.5" />
                      <span>
                        Insufficient supporting evidence to map a confirmed ATT&amp;CK technique for this session yet.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {detail.session.mitreTechniques.map((m) => (
                        <div
                          key={m.techniqueId}
                          className="bg-gradient-to-br from-[#ECEAF7]/75 to-[#E7F1F6]/75 border border-[#D4CEF0] rounded-2xl p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-extrabold text-[#FAF7F0] bg-[#3E46B3] px-2.5 py-0.5 rounded-lg">
                              {m.techniqueId}
                            </span>
                            <span className="text-xs font-bold text-[#3E46B3]">{m.tactic}</span>
                          </div>
                          <div className="font-display text-[16px] font-bold text-[#1F2430]">
                            {m.techniqueName}
                          </div>
                          <p className="text-xs text-[#4F5666] leading-relaxed">{m.description}</p>
                          <p className="text-xs text-[#1F2430] pt-2 border-t border-[#D4CEF0]">
                            <strong>Observed Evidence:</strong> {m.evidenceSummary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Analyst Notes */}
              <section className="trapnet-card rounded-3xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#3E46B3]" aria-hidden="true" />
                  <h3 className="font-display text-[20px] font-bold text-[#1F2430]">
                    Analyst Investigation Notes
                  </h3>
                </div>

                <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Record analyst observations, containment context, or escalation findings..."
                    className="flex-1 px-4 py-3 text-[15px] bg-[#EFE9DD] border border-[#D8D0BE] rounded-xl text-[#1F2430] focus:outline-none focus:border-[#3E46B3] focus:bg-[#FAF7F0]"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy || !noteInput.trim()}
                    className="px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-gradient-to-r from-[#3E46B3] to-[#5A54CC] hover:opacity-95 disabled:opacity-50 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add Note
                  </button>
                </form>

                {detail.notes.length === 0 ? (
                  <p className="text-sm text-[#767D8D]">No analyst notes recorded for this session yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {detail.notes.map((n) => (
                      <div
                        key={n.id}
                        className="bg-[#EFE9DD] border border-[#DED6C6] rounded-2xl p-4 text-[15px]"
                      >
                        <div className="flex items-center justify-between text-xs text-[#767D8D]">
                          <span className="font-bold text-[#1F2430]">
                            {n.authorName} ({n.authorEmail})
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatDateTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-[#1F2430] mt-1.5">{n.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
