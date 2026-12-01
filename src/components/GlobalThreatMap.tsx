import { useState } from 'react';
import { Globe2, ShieldCheck } from 'lucide-react';
import type { MapMarker, Severity } from '../../shared/types.ts';

const SEVERITY_COLORS: Record<Severity, string> = {
  critical: '#D94A50',
  high: '#E88A45',
  medium: '#D5A83E',
  low: '#48A77B',
};

// Equirectangular projection into a 800x400 SVG canvas
function projectPoint(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * 800;
  const y = ((90 - lat) / 180) * 400;
  return { x, y };
}

// Decoy infrastructure sensor locations (India / DMZ clusters)
const DECOY_INFRA_NODES = [
  { id: 'infra-in-west', name: 'TrapNet Core & Cowrie DMZ (Mumbai Cluster)', lat: 19.076, lon: 72.8777 },
  { id: 'infra-in-south', name: 'SCADA/OT Decoy Zone (Bengaluru Cluster)', lat: 12.9716, lon: 77.5946 },
];

export function GlobalThreatMap({ markers }: { markers: MapMarker[] }) {
  const [hovered, setHovered] = useState<MapMarker | null>(null);

  const verifiedGeo = markers.filter((m) => m.geoVerified && m.latitude !== null && m.longitude !== null);
  const simulatedGeo = markers.filter((m) => m.isSimulated && !m.geoVerified && m.latitude !== null && m.longitude !== null);
  const unknownGeo = markers.filter((m) => !m.geoVerified && !m.isSimulated);

  return (
    <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="text-[18px] font-semibold text-[#20243A]">Global Threat Activity Map</h3>
          <p className="text-sm text-[#555B6C] mt-0.5">
            Decoy infrastructure hubs and observed source origins. Verified geolocation is separated from simulated or unknown origins.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#555B6C]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#4135C8] inline-block" aria-hidden="true" />
            Decoy Cluster
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D94A50] inline-block" aria-hidden="true" />
            Verified Source
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#5849D6] bg-[#EEEAFE] inline-block" aria-hidden="true" />
            Simulated Demo Origin
          </span>
        </div>
      </div>

      <div className="relative bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl overflow-hidden">
        <svg
          viewBox="0 0 800 380"
          className="w-full h-[270px] sm:h-[300px] block"
          role="img"
          aria-label="Global Threat Activity World Map"
        >
          {/* Subtle latitude / longitude grid */}
          <g stroke="#E5E2D8" strokeWidth="0.7" strokeDasharray="3 3">
            <line x1="0" y1="95" x2="800" y2="95" />
            <line x1="0" y1="190" x2="800" y2="190" />
            <line x1="0" y1="285" x2="800" y2="285" />
            <line x1="200" y1="0" x2="200" y2="380" />
            <line x1="400" y1="0" x2="400" y2="380" />
            <line x1="600" y1="0" x2="600" y2="380" />
          </g>

          {/* Clean editorial continent silhouettes */}
          <g fill="#EAE7DC" stroke="#D5D0C3" strokeWidth="1">
            {/* North America */}
            <path d="M 85 68 L 195 55 L 245 85 L 220 135 L 185 162 L 160 185 L 138 175 L 118 140 L 82 110 Z" />
            {/* South America */}
            <path d="M 192 200 L 248 212 L 265 255 L 240 315 L 210 342 L 195 295 L 185 245 Z" />
            {/* Europe */}
            <path d="M 362 74 L 442 64 L 458 102 L 428 126 L 374 128 L 358 102 Z" />
            {/* Africa */}
            <path d="M 366 142 L 448 144 L 478 192 L 454 272 L 415 298 L 392 246 L 358 190 Z" />
            {/* Asia */}
            <path d="M 454 64 L 642 68 L 692 108 L 664 168 L 605 192 L 558 188 L 535 165 L 485 154 L 454 122 Z" />
            {/* India Subcontinent highlight */}
            <path d="M 526 146 L 566 146 L 552 198 L 534 185 Z" fill="#E1DDD0" />
            {/* Australia */}
            <path d="M 622 248 L 698 244 L 712 292 L 666 312 L 626 288 Z" />
          </g>

          {/* Connection arcs from observed origins to primary decoy hub */}
          {(() => {
            const hub = projectPoint(DECOY_INFRA_NODES[0].lat, DECOY_INFRA_NODES[0].lon);
            return [...verifiedGeo, ...simulatedGeo].map((m) => {
              const pt = projectPoint(m.latitude!, m.longitude!);
              const midX = (pt.x + hub.x) / 2;
              const midY = Math.min(pt.y, hub.y) - 28;
              return (
                <path
                  key={`arc-${m.id}`}
                  d={`M ${pt.x} ${pt.y} Q ${midX} ${midY} ${hub.x} ${hub.y}`}
                  fill="none"
                  stroke={m.geoVerified ? SEVERITY_COLORS[m.severity] : '#5849D6'}
                  strokeWidth={m.geoVerified ? 1.5 : 1.1}
                  strokeOpacity={0.45}
                  strokeDasharray={m.isSimulated ? '4 4' : undefined}
                />
              );
            });
          })()}

          {/* Decoy Infrastructure Hubs */}
          {DECOY_INFRA_NODES.map((node) => {
            const pt = projectPoint(node.lat, node.lon);
            return (
              <g key={node.id} transform={`translate(${pt.x}, ${pt.y})`}>
                <rect
                  x="-6"
                  y="-6"
                  width="12"
                  height="12"
                  rx="3"
                  fill="#4135C8"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Verified Geo Markers */}
          {verifiedGeo.map((m) => {
            const pt = projectPoint(m.latitude!, m.longitude!);
            const col = SEVERITY_COLORS[m.severity];
            return (
              <g
                key={m.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(m)}
                onMouseLeave={() => setHovered(null)}
              >
                <circle r="9" fill={col} fillOpacity="0.18" />
                <circle r="4.5" fill={col} stroke="#FFFFFF" strokeWidth="1.5" />
              </g>
            );
          })}

          {/* Simulated Demo Markers (clearly distinct hollow lavender ring) */}
          {simulatedGeo.map((m) => {
            const pt = projectPoint(m.latitude!, m.longitude!);
            return (
              <g
                key={m.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(m)}
                onMouseLeave={() => setHovered(null)}
              >
                <circle
                  r="5.5"
                  fill="#EEEAFE"
                  stroke={SEVERITY_COLORS[m.severity]}
                  strokeWidth="2"
                />
              </g>
            );
          })}
        </svg>

        {hovered && (
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-[#E7E4DA] rounded-xl px-3.5 py-2.5 shadow-sm text-xs max-w-xs">
            <div className="font-mono font-semibold text-[#20243A] tabular-nums">
              {hovered.sourceIp}
            </div>
            <div className="text-[#555B6C] mt-0.5">
              {hovered.label} · {hovered.honeypotName}
            </div>
            <div className="text-[#858A98] mt-0.5 tabular-nums">
              {hovered.eventCount} event{hovered.eventCount === 1 ? '' : 's'} ·{' '}
              {hovered.isSimulated ? 'Simulated Demo Data' : hovered.geoVerified ? 'Verified Geo' : 'Unverified Geo'}
            </div>
          </div>
        )}
      </div>

      {/* Clear summary bar separating verified, simulated, and unknown-geo sessions */}
      <div className="mt-4 pt-3 border-t border-[#E7E4DA] flex flex-wrap items-center justify-between gap-3 text-xs text-[#555B6C]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#4135C8]" aria-hidden="true" />
          <span>
            Active Decoys: <strong className="text-[#20243A] tabular-nums">{DECOY_INFRA_NODES.length}</strong> isolated clusters
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span>
            Verified Geo: <strong className="text-[#20243A]">{verifiedGeo.length}</strong>
          </span>
          <span>
            Simulated Origins: <strong className="text-[#20243A]">{simulatedGeo.length}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5 text-[#858A98]" aria-hidden="true" />
            Unknown Geolocation: <strong className="text-[#20243A]">{unknownGeo.length}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
