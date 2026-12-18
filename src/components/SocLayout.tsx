import {
  Activity,
  BarChart3,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Play,
  Radio,
  RotateCcw,
  Search,
  Server,
  Settings,
  Shield,
  Square,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, parseApiError } from '../lib/api.ts';
import type {
  AuditLogEntry,
  DemoStatus,
  Honeypot,
  ThreatEvent,
  UserProfile,
  UserRole,
} from '../../shared/types.ts';
import { SeverityIndicator } from './SeverityTag.tsx';
import { TrapNetLogo } from './TrapNetBrand.tsx';

export type SocSection =
  | 'overview'
  | 'deception-network'
  | 'live-threats'
  | 'investigations'
  | 'security-insights';

interface SocLayoutProps {
  activeSection: SocSection;
  onSelectSection: (sec: SocSection) => void;
  user: UserProfile;
  honeypots: Honeypot[];
  wsConnected: boolean;
  demoStatus: DemoStatus;
  liveTrapAlert: ThreatEvent | null;
  onDismissLiveTrapAlert: () => void;
  onInvestigateAlertSession: (sessionId: string) => void;
  onStartDemo: () => Promise<void>;
  onStopDemo: () => Promise<void>;
  onInjectBurst: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenTrap: (trapId: string) => void;
  onLogout: () => Promise<void>;
  children: ReactNode;
}

const NAV_ITEMS: { id: SocSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'deception-network', label: 'Deception Network', icon: Server },
  { id: 'live-threats', label: 'Live Threats', icon: Activity },
  { id: 'investigations', label: 'Investigations', icon: Search },
  { id: 'security-insights', label: 'Security Insights', icon: BarChart3 },
];

export function SocLayout({
  activeSection,
  onSelectSection,
  user,
  honeypots,
  wsConnected,
  demoStatus,
  liveTrapAlert,
  onDismissLiveTrapAlert,
  onInvestigateAlertSession,
  onStartDemo,
  onStopDemo,
  onInjectBurst,
  onResetDemo,
  onOpenTrap,
  onLogout,
  children,
}: SocLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'users' | 'audit'>('profile');

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Security Analyst');
  const [newPassword, setNewPassword] = useState('');
  const [userNotice, setUserNotice] = useState<string | null>(null);

  const [demoBusy, setDemoBusy] = useState(false);
  const [simMenuOpen, setSimMenuOpen] = useState(false);
  const [copiedTrapId, setCopiedTrapId] = useState<string | null>(null);
  const simMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!simMenuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (simMenuRef.current && !simMenuRef.current.contains(e.target as Node)) {
        setSimMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [simMenuOpen]);

  async function openSettingsModal(tab: 'profile' | 'users' | 'audit' = 'profile') {
    setSettingsTab(tab);
    setSettingsOpen(true);
    setSettingsError(null);
    setUserNotice(null);

    if (user.role === 'Administrator' && (tab === 'users' || tab === 'audit')) {
      setSettingsLoading(true);
      try {
        if (tab === 'users') {
          const res = await api.getUsers();
          setUsersList(res.users);
        } else {
          const res = await api.getAuditLogs();
          setAuditLogs(res.logs);
        }
      } catch (err) {
        setSettingsError(parseApiError(err));
      } finally {
        setSettingsLoading(false);
      }
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setSettingsError(null);
    setUserNotice(null);
    try {
      const res = await api.createUser({
        email: newEmail.trim(),
        name: newName.trim(),
        role: newRole,
        password: newPassword,
      });
      setUsersList((prev) => [...prev, res.user]);
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      setUserNotice(`Provisioned ${res.user.role} account for ${res.user.email}.`);
    } catch (err) {
      setSettingsError(parseApiError(err));
    }
  }

  async function runDemoAction(fn: () => Promise<void>) {
    setDemoBusy(true);
    try {
      await fn();
    } finally {
      setDemoBusy(false);
    }
  }

  function handleCopyTrapLink(trapId: string) {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/trap/${encodeURIComponent(trapId)}`
        : `/trap/${encodeURIComponent(trapId)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedTrapId(trapId);
    setTimeout(() => {
      setCopiedTrapId((curr) => (curr === trapId ? null : curr));
    }, 1800);
  }

  const activeTitle = NAV_ITEMS.find((i) => i.id === activeSection)?.label || 'Overview';
  const userInitials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#1F2430] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[282px] lg:flex-col lg:fixed lg:inset-y-0 bg-[#FAF7F0] border-r border-[#DED6C6] z-30 shadow-[4px_0_24px_rgba(31,36,48,0.03)]">
        <div className="px-6 py-5 border-b border-[#DED6C6] bg-gradient-to-br from-[#EFECE7] via-[#FAF7F0] to-[#EAEFF2]">
          <TrapNetLogo
            size="md"
            showSubtitle
            subtitleText="Deception-Driven Threat Detection"
          />
        </div>

        <nav className="flex-1 px-4 py-5 space-y-1.5 overflow-y-auto" aria-label="Primary SOC Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[15px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#ECEAF7] to-[#E7F1F6] text-[#3E46B3] font-bold border border-[#D4CEF0] shadow-[0_4px_12px_rgba(62,70,179,0.08)]'
                    : 'text-[#4F5666] font-medium hover:bg-[#EFE9DD] hover:text-[#1F2430] border border-transparent'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-gradient-to-br from-[#3E46B3] to-[#5A54CC] text-[#FAF7F0] shadow-xs'
                      : 'bg-[#ECEAF7] text-[#3E46B3]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Dedicated Per-Trap Interactive Links */}
          <div className="pt-5 mt-4 border-t border-[#DED6C6]">
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#767D8D]">
                <Link2 className="w-3.5 h-3.5 text-[#1B7F88]" aria-hidden="true" />
                <span>Direct Trap Links</span>
              </span>
              <span className="text-[11px] font-mono text-[#767D8D] tabular-nums">
                {honeypots.length}
              </span>
            </div>
            <div className="space-y-1.5">
              {honeypots.slice(0, 5).map((hp) => {
                const trapHref = `/trap/${encodeURIComponent(hp.id)}`;
                const isCopied = copiedTrapId === hp.id;
                return (
                  <div
                    key={hp.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-[#EFE9DD]/75 border border-[#DED6C6] hover:border-[#C4BCE6] transition-colors"
                  >
                    <a
                      href={trapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 min-w-0 flex-1 text-xs font-semibold text-[#1F2430] hover:text-[#3E46B3]"
                      title={`Open ${hp.name} in a new tab (/trap/${hp.id})`}
                    >
                      <span className="truncate">{hp.name}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 text-[#3E46B3]" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyTrapLink(hp.id)}
                      title={`Copy link /trap/${hp.id}`}
                      aria-label={`Copy link for ${hp.name}`}
                      className="p-1 rounded-lg text-[#767D8D] hover:text-[#3E46B3] hover:bg-[#FAF7F0] cursor-pointer shrink-0"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-[#2E8A68]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="p-4 border-t border-[#DED6C6] space-y-3 bg-[#EFE9DD]/45">
          <div className="bg-[#FAF7F0] border border-[#DED6C6] rounded-2xl p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3E46B3] to-[#1B7F88] text-[#FAF7F0] font-display font-bold text-xs flex items-center justify-center shrink-0">
                {userInitials || 'OP'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1F2430] truncate">{user.name}</div>
                <div className="text-xs text-[#767D8D] truncate">{user.role}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openSettingsModal('profile')}
                title="Settings & Audit Logs"
                aria-label="Settings and Operator Menu"
                className="p-2 rounded-xl text-[#4F5666] hover:bg-[#ECEAF7] hover:text-[#3E46B3] cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 rounded-xl text-[#4F5666] hover:bg-[#FAECEB] hover:text-[#C9444A] cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F2430]/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-76 bg-[#FAF7F0] h-full border-r border-[#DED6C6] flex flex-col z-10 p-5 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#DED6C6]">
              <TrapNetLogo size="sm" compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#4F5666]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[15px] font-medium ${
                      active
                        ? 'bg-[#ECEAF7] text-[#3E46B3] font-bold'
                        : 'text-[#4F5666]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-4 mt-3 border-t border-[#DED6C6] space-y-1.5">
                <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#767D8D]">
                  Direct Trap Links
                </div>
                {honeypots.map((hp) => (
                  <button
                    key={hp.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenTrap(hp.id);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#EFE9DD] text-xs font-semibold text-[#1F2430]"
                  >
                    <span className="truncate">{hp.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#3E46B3] shrink-0" />
                  </button>
                ))}
              </div>
            </nav>
            <div className="pt-4 border-t border-[#DED6C6] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettingsModal('profile');
                }}
                className="text-sm font-semibold text-[#4F5666]"
              >
                Settings &amp; Profile
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="text-sm font-semibold text-[#C9444A]"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-[282px] flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-[#F4EFE6]/95 backdrop-blur-md border-b border-[#DED6C6] px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#4F5666] hover:bg-[#FAF7F0]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#767D8D] truncate">
              <span className="font-display font-bold text-[#3E46B3]">TRAPNET</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#1F2430] truncate">{activeTitle}</span>
            </div>
            <span
              className={`hidden sm:inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-lg border whitespace-nowrap ${
                wsConnected
                  ? 'bg-[#E6F2EC] border-[#B9DFCD] text-[#1E6B4B]'
                  : 'bg-[#FBF1E1] border-[#ECCFA3] text-[#9A5517]'
              }`}
              title="Real-time WebSocket stream status"
            >
              <span
                className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-[#2E8A68]' : 'bg-[#D17638]'}`}
                aria-hidden="true"
              />
              <span>{wsConnected ? 'Live Stream Connected' : 'Reconnecting'}</span>
            </span>
          </div>

          {/* Live Capture Status + Secondary Simulation Tools Dropdown */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B7F88] bg-[#E7F1F6] border border-[#C3DCE6] px-3 py-1.5 rounded-xl whitespace-nowrap tabular-nums">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Live Capture Ready · {demoStatus.realEvents} real event
                {demoStatus.realEvents === 1 ? '' : 's'}
              </span>
            </span>

            {demoStatus.running && (
              <span className="text-xs font-semibold text-[#3E46B3] bg-[#ECEAF7] border border-[#D4CEF0] px-2.5 py-1.5 rounded-xl whitespace-nowrap tabular-nums">
                Sim Running ({demoStatus.simulatedEvents})
              </span>
            )}

            <div className="relative" ref={simMenuRef}>
              <button
                type="button"
                onClick={() => setSimMenuOpen((v) => !v)}
                aria-expanded={simMenuOpen}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#4F5666] hover:text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] border border-[#DED6C6] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Simulation Tools</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${simMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {simMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-[#FAF7F0] border border-[#DED6C6] rounded-2xl shadow-xl p-2 z-40 space-y-1">
                  <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#767D8D]">
                    Optional Synthetic Generator
                  </div>

                  {!demoStatus.running ? (
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={() => {
                        setSimMenuOpen(false);
                        runDemoAction(onStartDemo);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#3E46B3] hover:bg-[#ECEAF7] rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start Demo Simulation</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={() => {
                        setSimMenuOpen(false);
                        runDemoAction(onStopDemo);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#A83236] hover:bg-[#FAECEB] rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Stop Simulation</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={demoBusy}
                    onClick={() => {
                      setSimMenuOpen(false);
                      runDemoAction(onInjectBurst);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#1F2430] hover:bg-[#EFE9DD] rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#1B7F88]" aria-hidden="true" />
                    <span>Inject Test Burst</span>
                  </button>

                  {demoStatus.simulatedEvents > 0 && (
                    <button
                      type="button"
                      disabled={demoBusy}
                      onClick={() => {
                        setSimMenuOpen(false);
                        runDemoAction(onResetDemo);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#A83236] hover:bg-[#FAECEB] rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Demo Data ({demoStatus.simulatedEvents})</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Real-Time Trap Detection Banner */}
        {liveTrapAlert && (
          <div className="bg-[#FAF7F0] border-b border-[#D4CEF0] px-5 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3 animate-event-enter">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#ECEAF7] text-[#3E46B3] flex items-center justify-center shrink-0">
                <Radio className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1F2430]">Live Trap Activity Detected</span>
                  <SeverityIndicator severity={liveTrapAlert.severity} />
                  <span className="font-mono text-xs text-[#3E46B3] font-semibold">
                    {liveTrapAlert.honeypotName}
                  </span>
                  <span className="font-mono text-xs text-[#767D8D] tabular-nums">
                    from {liveTrapAlert.sourceIp}
                  </span>
                </div>
                <p className="text-xs text-[#4F5666] truncate mt-0.5">
                  {liveTrapAlert.summary}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onInvestigateAlertSession(liveTrapAlert.sessionId)}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#FAF7F0] bg-[#3E46B3] hover:bg-[#5A54CC] rounded-xl cursor-pointer transition-colors whitespace-nowrap"
              >
                Investigate Session
              </button>
              <button
                type="button"
                onClick={onDismissLiveTrapAlert}
                aria-label="Dismiss live alert"
                className="p-1.5 rounded-lg text-[#767D8D] hover:bg-[#EFE9DD] hover:text-[#1F2430] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-[1460px] w-full mx-auto">{children}</main>
      </div>

      {/* Operator Profile, User Management & Audit Logs Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2430]/35 backdrop-blur-xs">
          <div className="bg-[#FAF7F0] border border-[#DED6C6] rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-view-enter">
            <div className="px-6 py-5 border-b border-[#DED6C6] bg-gradient-to-r from-[#ECEAF7]/70 to-[#E7F1F6]/70 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1F2430]">
                  Console Settings &amp; Governance
                </h2>
                <p className="text-xs text-[#767D8D] mt-0.5">
                  Operator profile, role-based access control, and administrative audit logs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-2 rounded-lg text-[#4F5666] hover:bg-[#EFE9DD] cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 pt-3 border-b border-[#DED6C6] flex items-center gap-2 bg-[#EFE9DD]">
              <button
                type="button"
                onClick={() => openSettingsModal('profile')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  settingsTab === 'profile'
                    ? 'border-[#3E46B3] text-[#3E46B3]'
                    : 'border-transparent text-[#4F5666] hover:text-[#1F2430]'
                }`}
              >
                Operator Profile
              </button>
              {user.role === 'Administrator' && (
                <>
                  <button
                    type="button"
                    onClick={() => openSettingsModal('users')}
                    className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                      settingsTab === 'users'
                        ? 'border-[#3E46B3] text-[#3E46B3]'
                        : 'border-transparent text-[#4F5666] hover:text-[#1F2430]'
                    }`}
                  >
                    User Management
                  </button>
                  <button
                    type="button"
                    onClick={() => openSettingsModal('audit')}
                    className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                      settingsTab === 'audit'
                        ? 'border-[#3E46B3] text-[#3E46B3]'
                        : 'border-transparent text-[#4F5666] hover:text-[#1F2430]'
                    }`}
                  >
                    Audit Logs
                  </button>
                </>
              )}
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {settingsError && (
                <div className="bg-[#FAECEB] border border-[#EBC2BF] text-[#A83236] rounded-xl px-4 py-3 text-sm">
                  {settingsError}
                </div>
              )}
              {userNotice && (
                <div className="bg-[#E6F2EC] border border-[#B9DFCD] text-[#1E6B4B] rounded-xl px-4 py-3 text-sm">
                  {userNotice}
                </div>
              )}

              {settingsTab === 'profile' && (
                <div className="space-y-4">
                  <div className="bg-[#EFE9DD] border border-[#DED6C6] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-xs text-[#767D8D]">Operator Name</div>
                      <div className="font-bold text-[#1F2430] mt-0.5">{user.name}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#767D8D]">Email</div>
                      <div className="font-mono text-[#1F2430] mt-0.5">{user.email}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#767D8D]">Assigned Role</div>
                      <div className="font-semibold text-[#3E46B3] mt-0.5 inline-flex items-center gap-1.5">
                        <Shield className="w-4 h-4" />
                        <span>{user.role}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#767D8D]">Real vs Simulated Telemetry</div>
                      <div className="text-[#1F2430] mt-0.5 tabular-nums font-medium">
                        {demoStatus.realEvents} real · {demoStatus.simulatedEvents} simulated
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#767D8D]">
                    Note: TrapNet never displays credentials or auto-blocks production IPs without explicit external response integration.
                  </p>
                </div>
              )}

              {settingsTab === 'users' && user.role === 'Administrator' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateUser}
                    className="bg-[#EFE9DD] border border-[#DED6C6] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-[#1F2430]">
                      <UserPlus className="w-4 h-4 text-[#3E46B3]" />
                      <span>Provision Operator Account</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="px-3.5 py-2 text-sm bg-[#FAF7F0] border border-[#D8D0BE] rounded-xl text-[#1F2430]"
                      />
                      <input
                        type="email"
                        required
                        placeholder="operator@trapnet.local"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        className="px-3.5 py-2 text-sm bg-[#FAF7F0] border border-[#D8D0BE] rounded-xl text-[#1F2430]"
                      />
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="px-3.5 py-2 text-sm bg-[#FAF7F0] border border-[#D8D0BE] rounded-xl text-[#1F2430]"
                      >
                        <option value="Security Analyst">Security Analyst</option>
                        <option value="Administrator">Administrator</option>
                      </select>
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Password (min 8 chars)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="px-3.5 py-2 text-sm bg-[#FAF7F0] border border-[#D8D0BE] rounded-xl text-[#1F2430]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#3E46B3] hover:bg-[#5A54CC] rounded-xl cursor-pointer"
                    >
                      Create Account
                    </button>
                  </form>

                  <div>
                    <h3 className="text-sm font-semibold text-[#1F2430] mb-3">
                      Active Console Operators
                    </h3>
                    {settingsLoading ? (
                      <p className="text-sm text-[#767D8D]">Loading operators...</p>
                    ) : (
                      <div className="border border-[#DED6C6] rounded-2xl overflow-hidden bg-[#FAF7F0]">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-[#EFE9DD] text-xs text-[#767D8D]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Name</th>
                              <th className="px-4 py-2.5 font-medium">Email</th>
                              <th className="px-4 py-2.5 font-medium">Role</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#DED6C6]">
                            {usersList.map((u) => (
                              <tr key={u.id}>
                                <td className="px-4 py-2.5 font-medium text-[#1F2430]">{u.name}</td>
                                <td className="px-4 py-2.5 font-mono text-xs text-[#4F5666]">
                                  {u.email}
                                </td>
                                <td className="px-4 py-2.5 text-xs font-semibold text-[#3E46B3]">
                                  {u.role}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {settingsTab === 'audit' && user.role === 'Administrator' && (
                <div>
                  <h3 className="text-sm font-semibold text-[#1F2430] mb-3">
                    Recent Security &amp; Administrative Audit Trail
                  </h3>
                  {settingsLoading ? (
                    <p className="text-sm text-[#767D8D]">Loading audit trail...</p>
                  ) : auditLogs.length === 0 ? (
                    <p className="text-sm text-[#767D8D]">No audit entries recorded yet.</p>
                  ) : (
                    <div className="border border-[#DED6C6] rounded-2xl overflow-x-auto bg-[#FAF7F0]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#EFE9DD] text-[#767D8D]">
                          <tr>
                            <th className="px-3.5 py-2.5 font-medium">Time</th>
                            <th className="px-3.5 py-2.5 font-medium">Actor</th>
                            <th className="px-3.5 py-2.5 font-medium">Action</th>
                            <th className="px-3.5 py-2.5 font-medium">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DED6C6]">
                          {auditLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="px-3.5 py-2 font-mono text-[#767D8D] whitespace-nowrap tabular-nums">
                                {new Date(log.createdAt).toLocaleTimeString()}
                              </td>
                              <td className="px-3.5 py-2 text-[#1F2430] whitespace-nowrap">
                                {log.actorEmail}
                              </td>
                              <td className="px-3.5 py-2 font-mono font-medium text-[#3E46B3] whitespace-nowrap">
                                {log.action}
                              </td>
                              <td className="px-3.5 py-2 text-[#4F5666]">{log.details}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
