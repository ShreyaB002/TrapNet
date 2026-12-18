import { Search } from 'lucide-react';
import { useState } from 'react';
import { EventDetailDrawer } from '../../components/EventDetailDrawer.tsx';
import { formatDateTime, SeverityIndicator } from '../../components/SeverityTag.tsx';
import type { ThreatEvent } from '../../../shared/types.ts';

interface LiveThreatsPageProps {
  events: ThreatEvent[];
  onOpenSession: (sessionId: string) => void;
}

export function LiveThreatsPage({ events, onOpenSession }: LiveThreatsPageProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  const [originFilter, setOriginFilter] = useState<'all' | 'real' | 'simulated'>('all');
  const [search, setSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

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

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <p className="text-xs font-bold tracking-wider uppercase text-[#3E46B3] mb-1">
          Real-Time WebSocket Telemetry Stream
        </p>
        <h1 className="font-display text-[34px] sm:text-[40px] font-extrabold tracking-tight text-[#1F2430] leading-tight">
          Live Threat Intelligence
        </h1>
        <p className="text-[16px] text-[#4F5666] mt-1.5">
          Normalized decoy interactions updated automatically with source attribution and risk contribution.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="trapnet-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE9DD] rounded-xl">
          {(['all', 'critical', 'high', 'medium', 'low'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === sev
                  ? 'bg-[#FAF7F0] text-[#3E46B3] shadow-xs'
                  : 'text-[#4F5666] hover:text-[#1F2430]'
              }`}
            >
              {sev === 'all' ? 'All Events' : sev.charAt(0).toUpperCase() + sev.slice(1)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EFE9DD] rounded-xl">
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
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  originFilter === opt.id
                    ? 'bg-[#FAF7F0] text-[#3E46B3] shadow-xs'
                    : 'text-[#4F5666] hover:text-[#1F2430]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[240px] flex-1 sm:flex-initial">
            <Search
              className="w-4 h-4 text-[#767D8D] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search IP, session ID, command..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#EFE9DD] border border-[#D8D0BE] rounded-xl text-[#1F2430] focus:outline-none focus:border-[#3E46B3] focus:bg-[#FAF7F0]"
            />
          </div>
        </div>
      </div>

      {/* Events Table */}
      <div className="trapnet-card rounded-3xl overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="py-20 px-6 text-center">
            <p className="font-display text-lg font-bold text-[#1F2430]">
              No matching events found
            </p>
            <p className="text-[15px] text-[#4F5666] mt-1 max-w-md mx-auto">
              Adjust your severity or search filters, or open any dedicated trap link to trigger real-time detections.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#EFE9DD] border-b border-[#DED6C6] text-xs font-bold text-[#767D8D]">
                <tr>
                  <th className="px-5 py-4">Severity</th>
                  <th className="px-5 py-4">Timestamp</th>
                  <th className="px-5 py-4">Source IP</th>
                  <th className="px-5 py-4">Event Category</th>
                  <th className="px-5 py-4">Target Decoy</th>
                  <th className="px-5 py-4">Session ID</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DED6C6] text-[15px]">
                {filteredEvents.map((ev) => {
                  const isCrit = ev.severity === 'critical';
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedEventId(ev.id)}
                      className={`transition-colors cursor-pointer animate-event-enter ${
                        selectedEventId === ev.id
                          ? 'bg-[#ECEAF7]/75'
                          : isCrit
                          ? 'bg-[#FAECEB]/55 hover:bg-[#FAECEB]/85'
                          : 'hover:bg-[#EFE9DD]/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <SeverityIndicator severity={ev.severity} />
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#4F5666] whitespace-nowrap tabular-nums">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#1F2430] whitespace-nowrap tabular-nums">
                        {ev.sourceIp}
                        <span className="ml-2 font-sans text-[11px] font-semibold text-[#3E46B3]">
                          {ev.isSimulated ? 'Demo' : 'Real'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#1F2430] font-semibold whitespace-nowrap">
                        {ev.eventCategory}
                      </td>
                      <td className="px-5 py-3.5 text-[#4F5666] whitespace-nowrap">
                        {ev.honeypotName}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#4F5666] whitespace-nowrap">
                        {ev.sessionId}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#4F5666] capitalize whitespace-nowrap">
                        {ev.eventStatus}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EventDetailDrawer
        eventId={selectedEventId}
        onClose={() => setSelectedEventId(null)}
        onOpenSession={onOpenSession}
      />
    </div>
  );
}
