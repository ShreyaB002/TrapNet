import { ArrowRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, parseApiError } from '../lib/api.ts';
import type { ThreatEvent, ThreatSession } from '../../shared/types.ts';
import { formatDateTime, SeverityIndicator } from './SeverityTag.tsx';

interface EventDetailDrawerProps {
  eventId: string | null;
  onClose: () => void;
  onOpenSession: (sessionId: string) => void;
}

export function EventDetailDrawer({
  eventId,
  onClose,
  onOpenSession,
}: EventDetailDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    event: ThreatEvent;
    session: ThreatSession | null;
    sessionHistory: ThreatEvent[];
  } | null>(null);

  useEffect(() => {
    if (!eventId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getEventDetail(eventId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(parseApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  if (!eventId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#17213D]/35 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white h-full border-l border-[#E3E0D6] flex flex-col shadow-2xl animate-view-enter">
        <div className="px-6 py-5 border-b border-[#E3E0D6] bg-gradient-to-r from-[#F0EDFF]/60 to-[#EDF5FF]/60 flex items-center justify-between">
          <div>
            <h2 className="font-display text-[21px] font-bold text-[#17213D]">
              Event Telemetry Detail
            </h2>
            <p className="text-xs font-mono text-[#6C7489] mt-0.5">{eventId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#475066] hover:bg-white transition-colors cursor-pointer"
            aria-label="Close event panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {loading ? (
            <p className="text-[15px] text-[#6C7489]">Loading event telemetry context...</p>
          ) : error ? (
            <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-xl p-4 text-sm">
              {error}
            </div>
          ) : data ? (
            <>
              <div className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <SeverityIndicator severity={data.event.severity} />
                  <span className="text-xs font-semibold text-[#4338CA]">
                    {data.event.isSimulated ? 'Simulated Demo Data' : 'Real Sensor Telemetry'}
                  </span>
                </div>
                <div className="font-semibold text-[#17213D] text-[16px] leading-snug">
                  {data.event.summary}
                </div>
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E3E0D6] text-xs">
                  <div>
                    <span className="text-[#6C7489] block">Source IP</span>
                    <span className="font-mono font-semibold text-[#17213D] text-sm tabular-nums">
                      {data.event.sourceIp}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6C7489] block">Target Decoy</span>
                    <span className="font-semibold text-[#17213D] text-sm">
                      {data.event.honeypotName}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6C7489] block">Session ID</span>
                    <span className="font-mono text-[#17213D]">{data.event.sessionId}</span>
                  </div>
                  <div>
                    <span className="text-[#6C7489] block">Risk Contribution</span>
                    <span className="font-mono font-bold text-[#4338CA] text-sm tabular-nums">
                      +{data.event.riskContribution} pts
                    </span>
                  </div>
                </div>
              </div>

              {data.event.commandOrPath && (
                <div>
                  <h3 className="text-xs font-semibold text-[#6C7489] mb-2">
                    Captured Interaction / Command / Path
                  </h3>
                  <pre className="bg-[#17213D] text-[#EDF5FF] font-mono text-xs p-4 rounded-2xl overflow-x-auto">
                    {data.event.commandOrPath}
                  </pre>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[#6C7489] mb-2">
                  Observed Behaviour Indicators
                </h3>
                <div className="space-y-2">
                  {data.event.behaviourIndicators.map((ind) => (
                    <div
                      key={ind}
                      className="text-sm text-[#17213D] bg-[#F7F6F1] border border-[#E3E0D6] rounded-xl px-4 py-2.5"
                    >
                      {ind}
                    </div>
                  ))}
                </div>
              </div>

              {data.event.mitreTechniqueId && (
                <div className="bg-[#F0EDFF] border border-[#DCD4FF] rounded-2xl p-4">
                  <div className="text-xs font-semibold text-[#4338CA]">
                    Evidence-Supported MITRE ATT&amp;CK Technique
                  </div>
                  <div className="text-sm font-semibold text-[#17213D] mt-1 font-mono">
                    {data.event.mitreTechniqueId} — {data.event.mitreTechniqueName}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-[#6C7489] mb-2">
                  Correlated Session History ({data.sessionHistory.length})
                </h3>
                <div className="space-y-2">
                  {data.sessionHistory.map((rel) => (
                    <div
                      key={rel.id}
                      className={`border rounded-xl p-3.5 text-xs ${
                        rel.id === data.event.id
                          ? 'border-[#4338CA] bg-[#F0EDFF]/60'
                          : 'border-[#E3E0D6] bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#17213D]">{rel.eventCategory}</span>
                        <span className="font-mono text-[#6C7489] tabular-nums">
                          {formatDateTime(rel.timestamp)}
                        </span>
                      </div>
                      <div className="text-[#475066] mt-1">{rel.summary}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {data?.session && (
          <div className="p-5 border-t border-[#E3E0D6] bg-[#F7F6F1] flex items-center justify-between gap-4">
            <div className="text-sm text-[#475066] tabular-nums">
              Session Risk Score:{' '}
              <strong className="text-[#17213D] font-mono">{data.session.riskScore}/100</strong>
            </div>
            <button
              type="button"
              onClick={() => {
                const sid = data.session!.id;
                onClose();
                onOpenSession(sid);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl transition-opacity cursor-pointer"
            >
              <span>Open in Investigation Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
