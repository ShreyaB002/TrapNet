import { useId } from 'react';
import type { HoneypotStatus, HoneypotType } from '../../shared/types.ts';

interface IsometricServerSvgProps {
  type: HoneypotType;
  status: HoneypotStatus;
  monitoringEnabled: boolean;
}

export function IsometricServerSvg({
  type,
  status,
  monitoringEnabled,
}: IsometricServerSvgProps) {
  const uid = useId().replace(/:/g, '');
  const isOnline = monitoringEnabled && status === 'active';
  const isIsolated = status === 'isolated';

  const statusColor = isOnline ? '#36A77C' : isIsolated ? '#F08A45' : '#E5484D';

  const accentPrimary =
    type === 'cowrie_ssh'
      ? '#4338CA'
      : type === 'cowrie_telnet'
      ? '#7357ED'
      : type === 'web_portal'
      ? '#16B8D4'
      : '#0EA5E9';

  const accentSecondary =
    type === 'cowrie_ssh'
      ? '#61D8D0'
      : type === 'cowrie_telnet'
      ? '#DCD4FF'
      : type === 'web_portal'
      ? '#61D8D0'
      : '#FFB66D';

  const gradTop = `iso-top-${uid}`;
  const gradLeft = `iso-left-${uid}`;
  const gradRight = `iso-right-${uid}`;

  return (
    <svg
      width="124"
      height="112"
      viewBox="0 0 124 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradTop} x1="20" y1="14" x2="104" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={accentPrimary} />
          <stop offset="100%" stopColor={accentSecondary} />
        </linearGradient>
        <linearGradient id={gradLeft} x1="20" y1="38" x2="62" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#263359" />
          <stop offset="100%" stopColor="#17213D" />
        </linearGradient>
        <linearGradient id={gradRight} x1="62" y1="38" x2="104" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B2748" />
          <stop offset="100%" stopColor="#101830" />
        </linearGradient>
      </defs>

      {/* Base isolation shadow plinth */}
      <path
        d="M62 104L14 82L62 60L110 82L62 104Z"
        fill="#DCD4FF"
        fillOpacity="0.45"
      />
      <path
        d="M62 98L19 78.5L62 59L105 78.5L62 98Z"
        fill="#EDF5FF"
        stroke="#C7BFF9"
        strokeWidth="1.2"
      />

      {/* Glowing network connection points on base */}
      <circle cx="24" cy="78.5" r="3" fill={accentPrimary} />
      <circle cx="100" cy="78.5" r="3" fill="#16B8D4" />
      <line x1="27" y1="78.5" x2="40" y2="73" stroke={accentPrimary} strokeWidth="1.4" strokeDasharray="3 2" />
      <line x1="97" y1="78.5" x2="84" y2="73" stroke="#16B8D4" strokeWidth="1.4" strokeDasharray="3 2" />

      {/* Bottom Server Layer */}
      <g transform="translate(0, 18)">
        <path d="M62 56L26 39.5V54.5L62 71V56Z" fill={`url(#${gradLeft})`} />
        <path d="M62 56L98 39.5V54.5L62 71V56Z" fill={`url(#${gradRight})`} />
        <path d="M62 23L98 39.5L62 56L26 39.5L62 23Z" fill="#2D3B66" />
        {/* Blade LEDs */}
        <circle cx="34" cy="48" r="2" fill={statusColor} />
        <circle cx="40" cy="51" r="2" fill="#61D8D0" />
        <line x1="69" y1="59" x2="90" y2="49.5" stroke="#61D8D0" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Middle Server Layer */}
      <g transform="translate(0, 0)">
        <path d="M62 56L26 39.5V53.5L62 70V56Z" fill={`url(#${gradLeft})`} />
        <path d="M62 56L98 39.5V53.5L62 70V56Z" fill={`url(#${gradRight})`} />
        <path d="M62 23L98 39.5L62 56L26 39.5L62 23Z" fill="#364677" />
        <circle cx="34" cy="48" r="2" fill={statusColor} />
        <circle cx="40" cy="51" r="2" fill={accentSecondary} />
        <line x1="69" y1="59" x2="90" y2="49.5" stroke="#DCD4FF" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Top Decoy Capstone Module */}
      <g transform="translate(0, -17)">
        <path d="M62 55L26 38.5V50.5L62 67V55Z" fill={`url(#${gradLeft})`} />
        <path d="M62 55L98 38.5V50.5L62 67V55Z" fill={`url(#${gradRight})`} />
        <path d="M62 22L98 38.5L62 55L26 38.5L62 22Z" fill={`url(#${gradTop})`} />
        {/* Top Holographic Decoy Lattice */}
        <path
          d="M62 29L79 37L62 45L45 37L62 29Z"
          fill="#FFFFFF"
          fillOpacity="0.22"
          stroke="#FFFFFF"
          strokeOpacity="0.7"
          strokeWidth="1.2"
        />
        <circle cx="34" cy="46.5" r="2.2" fill={statusColor} />
        <circle cx="40" cy="49.5" r="2" fill="#FFFFFF" />
      </g>

      {/* Floating Status Beacon Above Rack */}
      <circle cx="62" cy="14" r="6" fill={statusColor} fillOpacity="0.2" />
      <circle cx="62" cy="14" r="3.4" fill={statusColor} stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
}
