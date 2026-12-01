import { useId } from 'react';

interface TrapNetLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitleText?: string;
  compact?: boolean;
  darkText?: boolean;
}

export function TrapNetMark({ size = 44 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const shieldGrad = `tn-shield-${uid}`;
  const bevelGrad = `tn-bevel-${uid}`;
  const nodeGrad = `tn-node-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_6px_14px_rgba(67,56,202,0.28)]"
    >
      <defs>
        <linearGradient id={shieldGrad} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="52%" stopColor="#7357ED" />
          <stop offset="100%" stopColor="#16B8D4" />
        </linearGradient>
        <linearGradient id={bevelGrad} x1="12" y1="8" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#DCD4FF" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#61D8D0" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id={nodeGrad} x1="20" y1="20" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#61D8D0" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>

      {/* Outer 3D shadow crest */}
      <path
        d="M32 5L55 14.5V30.5C55 44.5 45.2 54.6 32 59.5C18.8 54.6 9 44.5 9 30.5V14.5L32 5Z"
        fill="#17213D"
        fillOpacity="0.16"
        transform="translate(0, 2)"
      />

      {/* Primary Shield Body */}
      <path
        d="M32 5L54 14V30C54 43.8 44.5 53.7 32 58.5C19.5 53.7 10 43.8 10 30V14L32 5Z"
        fill={`url(#${shieldGrad})`}
      />

      {/* Inner 3D Faceted Rim */}
      <path
        d="M32 8.2L50.8 15.9V29.8C50.8 41.8 42.6 50.4 32 54.8C21.4 50.4 13.2 41.8 13.2 29.8V15.9L32 8.2Z"
        stroke={`url(#${bevelGrad})`}
        strokeWidth="1.6"
        fill="#17213D"
        fillOpacity="0.14"
      />

      {/* Left/Right subtle 3D fold */}
      <path
        d="M32 8.2V54.8C21.4 50.4 13.2 41.8 13.2 29.8V15.9L32 8.2Z"
        fill="#FFFFFF"
        fillOpacity="0.08"
      />

      {/* Deception Network Lattice */}
      <path
        d="M32 18L43 26.5L38.8 39.5H25.2L21 26.5L32 18Z"
        stroke="#61D8D0"
        strokeWidth="1.7"
        strokeLinejoin="round"
        fill="#17213D"
        fillOpacity="0.22"
      />
      <path
        d="M32 18V30.5M43 26.5L32 30.5M21 26.5L32 30.5M38.8 39.5L32 30.5M25.2 39.5L32 30.5"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="1.3"
      />

      {/* Network Nodes + Core Decoy Trap Hub */}
      <circle cx="32" cy="18" r="2.4" fill="#FFFFFF" />
      <circle cx="43" cy="26.5" r="2.3" fill="#61D8D0" />
      <circle cx="21" cy="26.5" r="2.3" fill="#61D8D0" />
      <circle cx="38.8" cy="39.5" r="2.2" fill="#DCD4FF" />
      <circle cx="25.2" cy="39.5" r="2.2" fill="#DCD4FF" />
      <circle cx="32" cy="30.5" r="4.2" fill={`url(#${nodeGrad})`} />
      <circle cx="32" cy="30.5" r="1.9" fill="#4338CA" />
    </svg>
  );
}

export function TrapNetLogo({
  size = 'md',
  showSubtitle = true,
  subtitleText = 'Deception-Driven Threat Detection Platform',
  compact = false,
  darkText = true,
}: TrapNetLogoProps) {
  const iconSize = size === 'xl' ? 58 : size === 'lg' ? 48 : size === 'md' ? 40 : 32;
  const titleClass =
    size === 'xl'
      ? 'text-[30px]'
      : size === 'lg'
      ? 'text-[24px]'
      : size === 'md'
      ? 'text-[21px]'
      : 'text-[18px]';

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <TrapNetMark size={iconSize} />
        <span
          className={`font-display ${titleClass} font-extrabold tracking-tight ${
            darkText ? 'text-[#17213D]' : 'text-white'
          }`}
        >
          TRAPNET
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-3.5">
      <TrapNetMark size={iconSize} />
      <div className="min-w-0">
        <div
          className={`font-display ${titleClass} font-extrabold tracking-tight leading-none ${
            darkText ? 'text-[#17213D]' : 'text-white'
          }`}
        >
          TRAPNET
        </div>
        {showSubtitle && (
          <div
            className={`text-[12px] font-medium mt-1 leading-snug ${
              darkText ? 'text-[#475066]' : 'text-[#DCD4FF]'
            }`}
          >
            {subtitleText}
          </div>
        )}
      </div>
    </div>
  );
}

export function TrapNetLoadingScreen({
  title = 'Initializing TRAPNET SOC',
  subtitle = 'Synchronizing isolated deception sensors and real-time telemetry stream...',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="min-h-[420px] flex flex-col items-center justify-center p-8 text-center animate-view-enter">
      <div className="relative w-32 h-32 flex items-center justify-center mb-6">
        <svg
          className="absolute inset-0 w-32 h-32 animate-orbit-slow"
          viewBox="0 0 128 128"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="64"
            cy="64"
            r="56"
            stroke="#DCD4FF"
            strokeWidth="1.5"
            strokeDasharray="8 6"
          />
          <circle cx="64" cy="8" r="4" fill="#16B8D4" />
          <circle cx="112" cy="92" r="3.5" fill="#7357ED" />
          <circle cx="16" cy="92" r="3.5" fill="#4338CA" />
        </svg>
        <div className="animate-shield-float">
          <TrapNetMark size={64} />
        </div>
      </div>

      <div className="font-display text-[24px] font-extrabold tracking-tight text-[#17213D]">
        TRAPNET
      </div>
      <div className="text-[13px] font-semibold text-[#4338CA] mt-0.5">
        Deception-Driven Threat Detection Platform
      </div>
      <h2 className="font-display text-lg font-semibold text-[#17213D] mt-5">{title}</h2>
      <p className="text-[15px] text-[#475066] max-w-md mt-1.5 leading-relaxed">{subtitle}</p>
    </div>
  );
}
