import {
  CheckCircle2,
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
  ThreatEvent,
  ThreatSession,
} from '../../../shared/types.ts';

interface InvestigationsPageProps {
  sessions: ThreatSession[];
  initialSessionId: string | null;
  onRefreshSessions: () => Promise<void>;
}

function CircularRiskGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 76
      ? '#D94A50'
      : clamped >= 51
      ? '#E88A45'
      : clamped >= 26
      ? '#D5A83E'
      : '#48A77B';

  return (
    <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke="#ECE9DF"
          strokeWidth="9"
        />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[26px] font-bold text-[#20243A] leading-none tabular-nums">
          {clamped}
        </span>
        <span className="text-[11px] font-medium text-[#858A98] mt-1">/ 100</span>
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#20243A] leading-tight">
          Investigation Center
        </h1>
        <p className="text-[16px] text-[#555B6C] mt-1.5">
          Correlated session timelines, 5-factor explainable risk scoring, and evidence-backed MITRE ATT&amp;CK mapping.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Session Queue */}
        <div className="xl:col-span-4 bg-white border border-[#E7E4DA] rounded-2xl p-5 space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#858A98] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter sessions by IP, ID, decoy..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl text-[#20243A] focus:outline-none focus:border-[#4135C8]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F5F3EC] rounded-xl">
            {(['all', 'open', 'investigating', 'resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#20243A] font-semibold shadow-xs'
                    : 'text-[#555B6C] hover:text-[#20243A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredSessions.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-[#DCD8CC] rounded-xl bg-[#F8F7F2]">
              <p className="text-sm font-semibold text-[#20243A]">No sessions to investigate</p>
              <p className="text-xs text-[#858A98] mt-1">
                Correlated sessions appear automatically when decoy sensors record activity.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
              {filteredSessions.map((s) => {
                const active = selectedId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEEAFE]/55 border-[#4135C8]'
                        : 'bg-white border-[#E7E4DA] hover:bg-[#F8F7F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#20243A] tabular-nums">
                        {s.sourceIp}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#4135C8] tabular-nums">
                        {s.riskScore}/100
                      </span>
                    </div>
                    <div className="text-xs text-[#555B6C] mt-1 truncate">
                      {s.honeypotName} · {s.eventCount} event{s.eventCount === 1 ? '' : 's'}
                    </div>
                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[#E7E4DA]/70">
                      <SeverityIndicator severity={s.overallSeverity} />
                      <div className="flex items-center gap-2">
                        {s.isSimulated && (
                          <span className="text-[11px] font-semibold text-[#4135C8]">Demo</span>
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
            <div className="bg-white border border-[#E7E4DA] rounded-2xl p-12 text-center text-sm text-[#858A98]">
              Loading session investigation workspace...
            </div>
          ) : detailError ? (
            <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-2xl p-6 text-sm">
              {detailError}
            </div>
          ) : !detail ? (
            <div className="bg-white border border-[#E7E4DA] rounded-2xl p-14 text-center">
              <p className="font-display text-lg font-semibold text-[#20243A]">
                Select a session to inspect
              </p>
              <p className="text-sm text-[#555B6C] mt-1">
                Choose a correlated session from the queue to examine its timeline, risk breakdown, and MITRE ATT&amp;CK evidence.
              </p>
            </div>
          ) : (
            <>
              {actionNotice && (
                <div className="bg-[#EEF8F3] border border-[#BFE6D3] text-[#286C4C] rounded-2xl px-5 py-3 text-sm">
                  {actionNotice}
                </div>
              )}

              {/* A. Session Overview + Investigation Actions */}
              <section className="bg-white border border-[#E7E4DA] rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-2xl font-bold text-[#20243A] font-mono tabular-nums">
                        {detail.session.sourceIp}
                      </h2>
                      <SeverityIndicator severity={detail.session.overallSeverity} />
                      <InvestigationStatusText status={detail.session.investigationStatus} />
                      {detail.session.isSimulated && (
                        <span className="text-xs font-semibold text-[#4135C8]">
                          · Simulated Demo Session
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#858A98] mt-1">
                      Session ID: {detail.session.id} · Target: {detail.session.honeypotName} (
                      {detail.session.protocol})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={actionBusy || detail.session.investigationStatus === 'investigating'}
                      onClick={() => handleStatusChange('investigating')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4135C8] bg-[#EEEAFE] hover:bg-[#E1DAFD] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark as Investigating</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy || detail.session.investigationStatus === 'resolved'}
                      onClick={() => handleStatusChange('resolved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#48A77B] hover:bg-[#3A8F67] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark as Resolved</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleExportPdf}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleExportJson}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20243A] bg-white hover:bg-[#F5F3EC] border border-[#DCD8CC] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <span>JSON</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E7E4DA] text-sm">
                  <div>
                    <div className="text-xs text-[#858A98]">First Seen</div>
                    <div className="font-mono text-xs text-[#20243A] mt-1 tabular-nums">
                      {formatDateTime(detail.session.firstSeen)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#858A98]">Last Seen</div>
                    <div className="font-mono text-xs text-[#20243A] mt-1 tabular-nums">
                      {formatDateTime(detail.session.lastSeen)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#858A98]">Origin Status</div>
                    <div className="text-xs font-medium text-[#20243A] mt-1">
                      {detail.session.geoVerified
                        ? `${detail.session.sourceCity}, ${detail.session.sourceCountry}`
                        : detail.session.isSimulated
                        ? 'Simulated Demo Origin'
                        : 'Unverified Geolocation'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#858A98]">Correlated Events</div>
                    <div className="font-mono text-sm font-semibold text-[#20243A] mt-0.5 tabular-nums">
                      {detail.session.eventCount}
                    </div>
                  </div>
                </div>
              </section>

              {/* C. Explainable Risk Score */}
              <section className="bg-white border border-[#E7E4DA] rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <CircularRiskGauge score={detail.session.riskScore} />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-[19px] font-semibold text-[#20243A]">
                      Explainable Risk Score Breakdown
                    </h3>
                    <p className="text-sm text-[#555B6C] leading-relaxed">
                      {detail.session.riskBreakdown.summary}
                    </p>
                  </div>
                </div>

                <div className="space-y-3.5 pt-3 border-t border-[#E7E4DA]">
                  {detail.session.riskBreakdown.factors.map((f) => {
                    const pct = Math.round((f.score / f.maxScore) * 100);
                    return (
                      <div key={f.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#20243A]">{f.label}</span>
                          <span className="font-mono text-xs font-semibold text-[#4135C8] tabular-nums">
                            {f.score} / {f.maxScore} pts
                          </span>
                        </div>
                        <div className="h-2 bg-[#F5F3EC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#4135C8] rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-[#555B6C]">{f.explanation}</p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* B. Chronological Attack Timeline & D. MITRE ATT&CK */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-6">
                  <h3 className="font-display text-[18px] font-semibold text-[#20243A] mb-1">
                    Chronological Attack Timeline
                  </h3>
                  <p className="text-xs text-[#858A98] mb-5">
                    {detail.session.isSimulated
                      ? 'Explicitly marked simulated demo sequence captured in session.'
                      : 'Actual sequence of observed decoy interactions.'}
                  </p>

                  <ol className="space-y-4">
                    {detail.timeline.map((ev, idx) => (
                      <li
                        key={ev.id}
                        className="relative pl-6 pb-4 border-b border-[#E7E4DA] last:border-b-0 last:pb-0"
                      >
                        <span
                          className="absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full bg-[#4135C8]"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#20243A]">
                            {idx + 1}. {ev.eventCategory}
                          </span>
                          <span className="font-mono text-[11px] text-[#858A98] tabular-nums">
                            {formatDateTime(ev.timestamp)}
                          </span>
                        </div>
                        <p className="text-sm text-[#555B6C] mt-1">{ev.summary}</p>
                        {ev.commandOrPath && (
                          <pre className="mt-2 bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl px-3 py-2 text-xs font-mono text-[#20243A] overflow-x-auto">
                            {ev.commandOrPath}
                          </pre>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="lg:col-span-5 bg-white border border-[#E7E4DA] rounded-2xl p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-[18px] font-semibold text-[#20243A]">
                      MITRE ATT&amp;CK Mapping
                    </h3>
                    <p className="text-xs text-[#858A98] mt-0.5">
                      Techniques mapped strictly where supporting decoy evidence exists.
                    </p>
                  </div>

                  {detail.session.mitreTechniques.length === 0 ? (
                    <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-4 text-xs text-[#555B6C] flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#858A98] shrink-0 mt-0.5" />
                      <span>
                        Insufficient supporting evidence to map a confirmed ATT&amp;CK technique for this session yet.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {detail.session.mitreTechniques.map((m) => (
                        <div
                          key={m.techniqueId}
                          className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#4135C8]">
                              {m.techniqueId}
                            </span>
                            <span className="text-xs font-medium text-[#555B6C]">{m.tactic}</span>
                          </div>
                          <div className="text-sm font-semibold text-[#20243A]">
                            {m.techniqueName}
                          </div>
                          <p className="text-xs text-[#555B6C]">{m.description}</p>
                          <p className="text-xs text-[#20243A] pt-1 border-t border-[#E7E4DA]">
                            <strong>Evidence:</strong> {m.evidenceSummary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Analyst Notes */}
              <section className="bg-white border border-[#E7E4DA] rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#4135C8]" aria-hidden="true" />
                  <h3 className="font-display text-[18px] font-semibold text-[#20243A]">
                    Analyst Investigation Notes
                  </h3>
                </div>

                <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Record analyst observations, containment context, or escalation findings..."
                    className="flex-1 px-4 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl text-[#20243A] focus:outline-none focus:border-[#4135C8] focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy || !noteInput.trim()}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] disabled:opacity-50 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add Note
                  </button>
                </form>

                {detail.notes.length === 0 ? (
                  <p className="text-xs text-[#858A98]">No analyst notes recorded for this session yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {detail.notes.map((n) => (
                      <div
                        key={n.id}
                        className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-4 text-sm"
                      >
                        <div className="flex items-center justify-between text-xs text-[#858A98]">
                          <span className="font-semibold text-[#20243A]">
                            {n.authorName} ({n.authorEmail})
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatDateTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-[#20243A] mt-1.5">{n.note}</p>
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
