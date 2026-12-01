import {
  Activity,
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Play,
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
import { useState, type FormEvent, type ReactNode } from 'react';
import { api, parseApiError } from '../lib/api.ts';
import type {
  AuditLogEntry,
  DemoStatus,
  UserProfile,
  UserRole,
} from '../../shared/types.ts';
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
  wsConnected: boolean;
  demoStatus: DemoStatus;
  onStartDemo: () => Promise<void>;
  onStopDemo: () => Promise<void>;
  onInjectBurst: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenDecoyPortal: () => void;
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
  wsConnected,
  demoStatus,
  onStartDemo,
  onStopDemo,
  onInjectBurst,
  onResetDemo,
  onOpenDecoyPortal,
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

  const activeTitle = NAV_ITEMS.find((i) => i.id === activeSection)?.label || 'Overview';
  const userInitials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#17213D] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[276px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E3E0D6] z-30 shadow-[4px_0_24px_rgba(23,33,61,0.03)]">
        <div className="px-6 py-6 border-b border-[#E3E0D6] bg-gradient-to-br from-[#F0EDFF]/70 via-white to-[#EDF5FF]/60">
          <TrapNetLogo
            size="md"
            showSubtitle
            subtitleText="Deception-Driven Threat Detection"
          />
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2" aria-label="Primary SOC Navigation">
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
                    ? 'bg-gradient-to-r from-[#F0EDFF] to-[#EDF5FF] text-[#4338CA] font-bold border border-[#DCD4FF] shadow-[0_4px_12px_rgba(67,56,202,0.08)]'
                    : 'text-[#475066] font-medium hover:bg-[#F7F6F1] hover:text-[#17213D] border border-transparent'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-gradient-to-br from-[#4338CA] to-[#7357ED] text-white shadow-xs'
                      : 'bg-[#F0EDFF]/60 text-[#4338CA]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E3E0D6] space-y-3 bg-[#F7F6F1]/50">
          <button
            type="button"
            onClick={onOpenDecoyPortal}
            className="w-full flex items-center justify-between px-4 py-3 rounded-2xl text-[13px] font-semibold text-[#4338CA] bg-[#EDF5FF] hover:bg-[#E1EEFF] border border-[#C9E2FF] transition-colors cursor-pointer"
          >
            <span>Test Fake Web Portal</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          <div className="bg-white border border-[#E3E0D6] rounded-2xl p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4338CA] to-[#16B8D4] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                {userInitials || 'OP'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#17213D] truncate">{user.name}</div>
                <div className="text-xs text-[#6C7489] truncate">{user.role}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openSettingsModal('profile')}
                title="Settings & Audit Logs"
                aria-label="Settings and Operator Menu"
                className="p-2 rounded-xl text-[#475066] hover:bg-[#F0EDFF] hover:text-[#4338CA] cursor-pointer transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 rounded-xl text-[#475066] hover:bg-[#FDF0F0] hover:text-[#E5484D] cursor-pointer transition-colors"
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
            className="fixed inset-0 bg-[#17213D]/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-76 bg-white h-full border-r border-[#E3E0D6] flex flex-col z-10 p-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#E3E0D6]">
              <TrapNetLogo size="sm" compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#475066]"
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
                        ? 'bg-[#F0EDFF] text-[#4338CA] font-bold'
                        : 'text-[#475066]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="pt-4 border-t border-[#E3E0D6] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettingsModal('profile');
                }}
                className="text-sm font-semibold text-[#475066]"
              >
                Settings &amp; Profile
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="text-sm font-semibold text-[#E5484D]"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-[276px] flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-[#F7F6F1]/95 backdrop-blur-md border-b border-[#E3E0D6] px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#475066] hover:bg-white"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#6C7489] truncate">
              <span className="font-display font-bold text-[#4338CA]">TRAPNET</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#17213D] truncate">{activeTitle}</span>
            </div>
            <span
              className={`hidden sm:inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-lg border whitespace-nowrap ${
                wsConnected
                  ? 'bg-[#CFF2DF]/50 border-[#8CE0B3] text-[#1D6B4A]'
                  : 'bg-[#FEF4EC] border-[#FAD4B8] text-[#B8591E]'
              }`}
              title="Real-time WebSocket stream status"
            >
              <span
                className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-[#36A77C]' : 'bg-[#F08A45]'}`}
                aria-hidden="true"
              />
              <span>{wsConnected ? 'Live Stream Connected' : 'Reconnecting'}</span>
            </span>
          </div>

          {/* Explicit Demo Mode Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {(demoStatus.running || demoStatus.simulatedEvents > 0) && (
              <span className="text-xs font-semibold text-[#4338CA] bg-[#F0EDFF] border border-[#DCD4FF] px-3 py-1.5 rounded-xl whitespace-nowrap tabular-nums">
                Demo Mode · {demoStatus.simulatedEvents} simulated
              </span>
            )}

            {!demoStatus.running ? (
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => runDemoAction(onStartDemo)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Start Demo Simulation</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => runDemoAction(onStopDemo)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#17213D] hover:bg-[#243259] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop Simulation</span>
              </button>
            )}

            <button
              type="button"
              disabled={demoBusy}
              onClick={() => runDemoAction(onInjectBurst)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#17213D] bg-white hover:bg-[#EDF5FF] border border-[#D8D4C8] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#16B8D4]" aria-hidden="true" />
              <span>Inject Test Burst</span>
            </button>

            {demoStatus.simulatedEvents > 0 && (
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => runDemoAction(onResetDemo)}
                title="Clears simulated demo data only; real collected telemetry is preserved"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#475066] hover:text-[#E5484D] bg-white hover:bg-[#FDF0F0] border border-[#D8D4C8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Demo Data</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1460px] w-full mx-auto">{children}</main>
      </div>

      {/* Operator Profile, User Management & Audit Logs Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17213D]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E3E0D6] rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-view-enter">
            <div className="px-6 py-5 border-b border-[#E3E0D6] bg-gradient-to-r from-[#F0EDFF]/60 to-[#EDF5FF]/60 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#17213D]">
                  Console Settings &amp; Governance
                </h2>
                <p className="text-xs text-[#6C7489] mt-0.5">
                  Operator profile, role-based access control, and administrative audit logs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-2 rounded-lg text-[#475066] hover:bg-white cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 pt-3 border-b border-[#E3E0D6] flex items-center gap-2 bg-[#F7F6F1]">
              <button
                type="button"
                onClick={() => openSettingsModal('profile')}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  settingsTab === 'profile'
                    ? 'border-[#4338CA] text-[#4338CA]'
                    : 'border-transparent text-[#475066] hover:text-[#17213D]'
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
                        ? 'border-[#4338CA] text-[#4338CA]'
                        : 'border-transparent text-[#475066] hover:text-[#17213D]'
                    }`}
                  >
                    User Management
                  </button>
                  <button
                    type="button"
                    onClick={() => openSettingsModal('audit')}
                    className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                      settingsTab === 'audit'
                        ? 'border-[#4338CA] text-[#4338CA]'
                        : 'border-transparent text-[#475066] hover:text-[#17213D]'
                    }`}
                  >
                    Audit Logs
                  </button>
                </>
              )}
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {settingsError && (
                <div className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-xl px-4 py-3 text-sm">
                  {settingsError}
                </div>
              )}
              {userNotice && (
                <div className="bg-[#ECF8F2] border border-[#B9E8D3] text-[#1D6B4A] rounded-xl px-4 py-3 text-sm">
                  {userNotice}
                </div>
              )}

              {settingsTab === 'profile' && (
                <div className="space-y-4">
                  <div className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-xs text-[#6C7489]">Operator Name</div>
                      <div className="font-bold text-[#17213D] mt-0.5">{user.name}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6C7489]">Email</div>
                      <div className="font-mono text-[#17213D] mt-0.5">{user.email}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6C7489]">Assigned Role</div>
                      <div className="font-semibold text-[#4338CA] mt-0.5 inline-flex items-center gap-1.5">
                        <Shield className="w-4 h-4" />
                        <span>{user.role}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6C7489]">Real vs Simulated Telemetry</div>
                      <div className="text-[#17213D] mt-0.5 tabular-nums font-medium">
                        {demoStatus.realEvents} real · {demoStatus.simulatedEvents} simulated
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#6C7489]">
                    Note: TrapNet never displays credentials or auto-blocks production IPs without explicit external response integration.
                  </p>
                </div>
              )}

              {settingsTab === 'users' && user.role === 'Administrator' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateUser}
                    className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-[#17213D]">
                      <UserPlus className="w-4 h-4 text-[#4338CA]" />
                      <span>Provision Operator Account</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="px-3.5 py-2 text-sm bg-white border border-[#D8D4C8] rounded-xl"
                      />
                      <input
                        type="email"
                        required
                        placeholder="operator@trapnet.local"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        className="px-3.5 py-2 text-sm bg-white border border-[#D8D4C8] rounded-xl"
                      />
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="px-3.5 py-2 text-sm bg-white border border-[#D8D4C8] rounded-xl"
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
                        className="px-3.5 py-2 text-sm bg-white border border-[#D8D4C8] rounded-xl"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#4338CA] hover:bg-[#7357ED] rounded-xl cursor-pointer"
                    >
                      Create Account
                    </button>
                  </form>

                  <div>
                    <h3 className="text-sm font-semibold text-[#17213D] mb-3">
                      Active Console Operators
                    </h3>
                    {settingsLoading ? (
                      <p className="text-sm text-[#6C7489]">Loading operators...</p>
                    ) : (
                      <div className="border border-[#E3E0D6] rounded-2xl overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-[#F7F6F1] text-xs text-[#6C7489]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Name</th>
                              <th className="px-4 py-2.5 font-medium">Email</th>
                              <th className="px-4 py-2.5 font-medium">Role</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E3E0D6]">
                            {usersList.map((u) => (
                              <tr key={u.id}>
                                <td className="px-4 py-2.5 font-medium text-[#17213D]">{u.name}</td>
                                <td className="px-4 py-2.5 font-mono text-xs text-[#475066]">
                                  {u.email}
                                </td>
                                <td className="px-4 py-2.5 text-xs font-semibold text-[#4338CA]">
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
                  <h3 className="text-sm font-semibold text-[#17213D] mb-3">
                    Recent Security &amp; Administrative Audit Trail
                  </h3>
                  {settingsLoading ? (
                    <p className="text-sm text-[#6C7489]">Loading audit trail...</p>
                  ) : auditLogs.length === 0 ? (
                    <p className="text-sm text-[#6C7489]">No audit entries recorded yet.</p>
                  ) : (
                    <div className="border border-[#E3E0D6] rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F7F6F1] text-[#6C7489]">
                          <tr>
                            <th className="px-3.5 py-2.5 font-medium">Time</th>
                            <th className="px-3.5 py-2.5 font-medium">Actor</th>
                            <th className="px-3.5 py-2.5 font-medium">Action</th>
                            <th className="px-3.5 py-2.5 font-medium">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3E0D6]">
                          {auditLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="px-3.5 py-2 font-mono text-[#6C7489] whitespace-nowrap tabular-nums">
                                {new Date(log.createdAt).toLocaleTimeString()}
                              </td>
                              <td className="px-3.5 py-2 text-[#17213D] whitespace-nowrap">
                                {log.actorEmail}
                              </td>
                              <td className="px-3.5 py-2 font-mono font-medium text-[#4338CA] whitespace-nowrap">
                                {log.action}
                              </td>
                              <td className="px-3.5 py-2 text-[#475066]">{log.details}</td>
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
