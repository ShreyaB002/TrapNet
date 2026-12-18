import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { InvestigationStatus, Severity } from '../../shared/types.ts';

const SEVERITY_STYLES: Record<
  Severity,
  { color: string; bg: string; border: string; label: string }
> = {
  critical: { color: '#C9444A', bg: '#FAECEB', border: '#EBC2BF', label: 'Critical' },
  high: { color: '#D17638', bg: '#FBF1E1', border: '#ECCFA3', label: 'High' },
  medium: { color: '#B58926', bg: '#FAF4E1', border: '#E6D49A', label: 'Medium' },
  low: { color: '#2E8A68', bg: '#E6F2EC', border: '#B9DFCD', label: 'Low' },
};

export function SeverityIndicator({ severity }: { severity: Severity }) {
  const cfg = SEVERITY_STYLES[severity] || SEVERITY_STYLES.low;
  const Icon =
    severity === 'critical'
      ? AlertOctagon
      : severity === 'high'
      ? ShieldAlert
      : severity === 'medium'
      ? AlertTriangle
      : Info;

  return (
    <span
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0"
      style={{ color: cfg.color }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function InvestigationStatusText({ status }: { status: InvestigationStatus }) {
  if (status === 'resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2E8A68] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Resolved</span>
      </span>
    );
  }
  if (status === 'investigating') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#3E46B3] whitespace-nowrap shrink-0">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Investigating</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#D17638] whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Open</span>
    </span>
  );
}

export function formatTimeShort(iso: string | null): string {
  if (!iso) return 'No activity yet';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
