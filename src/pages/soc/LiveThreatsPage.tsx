import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDateTime, SeverityIndicator } from '../../components/SeverityTag.tsx';
import { api, parseApiError } from '../../lib/api.ts';
import type { ThreatEvent, ThreatSession } from '../../../shared/types.ts';

interface LiveThreatsPageProps {
  events: ThreatEvent[];
  onOpenSession: (sessionId: string) => void;
}

export function LiveThreatsPage({ events, onOpenSession }: LiveThreatsPageProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [originFilter, setOriginFilter] = useState<'all' | 'real' | 'simulated'>('all');
  const [search, setSearch] = useState('');

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<{
    event: ThreatEvent;
    session: ThreatSession | null;
    sessionHistory: ThreatEvent[];
  } | null>(null);

  const filteredEvents = events.filter((ev) => {
    if (severityFilter !== 'all' && ev.severity !== severityFilter) return false;
    if (originFilter === 'real' && ev.isSimulated) return false;
    if (originFilter === 'simulated' && !ev.isSimulated) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hit =
        ev.sourceIp.toLowerCase().includes(q) ||
        ev.sessionId.toLowerCase().includes(q) ||
        ev.eventCategory.toLowerCase().includes(q) ||
        ev.honeypotName.toLowerCase().includes(q) ||
        ev.summary.toLowerCase().includes(q) ||
        (ev.commandOrPath || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  useEffect(() => {
    if (!selectedEventId) {
      setDetailData(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    api
      .getEventDetail(selectedEventId)
      .then((res) => {
        if (!active) return;
        setDetailData(res);
      })
      .catch((err) => {
        if (!active) return;
        setDetailError(parseApiError(err));
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#20243A] leading-tight">
          Live Threat Intelligence
        </h1>
        <p className="text-[16px] text-[#555B6C] mt-1.5">
          Real-time stream of normalized decoy interactions updated automatically over WebSockets.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-[#E7E4DA] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5F3EC] rounded-xl">
          {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === sev
                  ? 'bg-white text-[#20243A] shadow-xs'
                  : 'text-[#555B6C] hover:text-[#20243A]'
              }`}
            >
              {sev === 'all' ? 'All Events' : sev.charAt(0).toUpperCase() + sev.slice(1)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F5F3EC] rounded-xl">
            {(
              [
                { id: 'all', label: 'All Sources' },
                { id: 'real', label: 'Real Telemetry' },
                { id: 'simulated', label: 'Simulated Demo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOriginFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  originFilter === opt.id
                    ? 'bg-white text-[#4135C8] font-semibold shadow-xs'
                    : 'text-[#555B6C] hover:text-[#20243A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[240px] flex-1 sm:flex-initial">
            <Search
              className="w-4 h-4 text-[#858A98] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search IP, session ID, command..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl text-[#20243A] focus:outline-none focus:border-[#4135C8] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Events Table */}
      <div className="bg-white border border-[#E7E4DA] rounded-2xl overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="py-20 px-6 text-center">
            <p className="font-display text-lg font-semibold text-[#20243A]">
              No matching events found
            </p>
            <p className="text-sm text-[#555B6C] mt-1 max-w-md mx-auto">
              Adjust your severity or search filters, or trigger Demo Simulation / probe a live decoy to observe real-time telemetry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8F7F2] border-b border-[#E7E4DA] text-xs font-semibold text-[#858A98]">
                <tr>
                  <th className="px-5 py-3.5">Severity</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5">Source IP</th>
                  <th className="px-5 py-3.5">Event Category</th>
                  <th className="px-5 py-3.5">Target Decoy</th>
                  <th className="px-5 py-3.5">Session ID</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E4DA] text-sm">
                {filteredEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => setSelectedEventId(ev.id)}
                    className={`hover:bg-[#F8F7F2] transition-colors cursor-pointer ${
                      selectedEventId === ev.id ? 'bg-[#EEEAFE]/40' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <SeverityIndicator severity={ev.severity} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#555B6C] whitespace-nowrap tabular-nums">
                      {formatDateTime(ev.timestamp)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#20243A] whitespace-nowrap tabular-nums">
                      {ev.sourceIp}
                      {ev.isSimulated && (
                        <span className="ml-2 font-sans text-[11px] font-semibold text-[#4135C8]">
                          Demo
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-[#20243A] font-medium whitespace-nowrap">
                      {ev.eventCategory}
                    </td>
                    <td className="px-5 py-3.5 text-[#555B6C] whitespace-nowrap">
                      {ev.honeypotName}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#555B6C] whitespace-nowrap">
                      {ev.sessionId}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-[#555B6C] capitalize whitespace-nowrap">
                      {ev.eventStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Event Detail Side Panel */}
      {selectedEventId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#20243A]/30 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white h-full border-l border-[#E7E4DA] flex flex-col shadow-2xl">
            <div className="px-6 py-5 border-b border-[#E7E4DA] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#20243A]">
                  Event Telemetry Detail
                </h2>
                <p className="text-xs font-mono text-[#858A98] mt-0.5">{selectedEventId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="p-2 rounded-lg text-[#555B6C] hover:bg-[#F5F3EC] cursor-pointer"
                aria-label="Close event panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {detailLoading ? (
                <p className="text-sm text-[#858A98]">Loading event context...</p>
              ) : detailError ? (
                <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-xl p-4 text-sm">
                  {detailError}
                </div>
              ) : detailData ? (
                <>
                  <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-2xl p-5 space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <SeverityIndicator severity={detailData.event.severity} />
                      <span className="text-xs font-semibold text-[#555B6C]">
                        {detailData.event.isSimulated ? 'Simulated Demo Data' : 'Real Sensor Telemetry'}
                      </span>
                    </div>
                    <div className="font-semibold text-[#20243A] text-base">
                      {detailData.event.summary}
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E7E4DA] text-xs">
                      <div>
                        <span className="text-[#858A98] block">Source IP</span>
                        <span className="font-mono font-medium text-[#20243A]">
                          {detailData.event.sourceIp}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#858A98] block">Target Decoy</span>
                        <span className="font-medium text-[#20243A]">
                          {detailData.event.honeypotName}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#858A98] block">Session ID</span>
                        <span className="font-mono text-[#20243A]">
                          {detailData.event.sessionId}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#858A98] block">Risk Contribution</span>
                        <span className="font-mono font-semibold text-[#4135C8] tabular-nums">
                          +{detailData.event.riskContribution} pts
                        </span>
                      </div>
                    </div>
                  </div>

                  {detailData.event.commandOrPath && (
                    <div>
                      <h3 className="text-xs font-semibold text-[#858A98] mb-2">
                        Captured Interaction / Command / Path
                      </h3>
                      <pre className="bg-[#20243A] text-[#EEEAFE] font-mono text-xs p-4 rounded-2xl overflow-x-auto">
                        {detailData.event.commandOrPath}
                      </pre>
                    </div>
                  )}

                  <div>
                    <h3 className="text-xs font-semibold text-[#858A98] mb-2">
                      Observed Behaviour Indicators
                    </h3>
                    <div className="space-y-1.5">
                      {detailData.event.behaviourIndicators.map((ind) => (
                        <div
                          key={ind}
                          className="text-sm text-[#20243A] bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl px-3.5 py-2"
                        >
                          {ind}
                        </div>
                      ))}
                    </div>
                  </div>

                  {detailData.event.mitreTechniqueId && (
                    <div className="bg-[#EEEAFE]/60 border border-[#D8D1FA] rounded-2xl p-4">
                      <div className="text-xs font-semibold text-[#4135C8]">
                        Evidence-Supported MITRE ATT&amp;CK Technique
                      </div>
                      <div className="text-sm font-semibold text-[#20243A] mt-1 font-mono">
                        {detailData.event.mitreTechniqueId} — {detailData.event.mitreTechniqueName}
                      </div>
                    </div>
                  )}

                  <div>
                    <h3 className="text-xs font-semibold text-[#858A98] mb-2">
                      Correlated Session History ({detailData.sessionHistory.length})
                    </h3>
                    <div className="space-y-2">
                      {detailData.sessionHistory.map((rel) => (
                        <div
                          key={rel.id}
                          className={`border rounded-xl p-3 text-xs ${
                            rel.id === detailData.event.id
                              ? 'border-[#4135C8] bg-[#EEEAFE]/30'
                              : 'border-[#E7E4DA]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#20243A]">
                              {rel.eventCategory}
                            </span>
                            <span className="font-mono text-[#858A98] tabular-nums">
                              {formatDateTime(rel.timestamp)}
                            </span>
                          </div>
                          <div className="text-[#555B6C] mt-1">{rel.summary}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {detailData?.session && (
              <div className="p-5 border-t border-[#E7E4DA] bg-[#F8F7F2] flex items-center justify-between">
                <div className="text-xs text-[#555B6C] tabular-nums">
                  Session Risk Score:{' '}
                  <strong className="text-[#20243A]">{detailData.session.riskScore}/100</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const sid = detailData.session!.id;
                    setSelectedEventId(null);
                    onOpenSession(sid);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl cursor-pointer"
                >
                  <span>Open in Investigation Center</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
