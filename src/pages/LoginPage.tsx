import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { TrapNetLogo } from '../components/TrapNetBrand.tsx';
import { api, parseApiError } from '../lib/api.ts';
import type { UserProfile } from '../../shared/types.ts';

interface LoginPageProps {
  onSuccess: (token: string, user: UserProfile) => void;
  onBackToLanding: () => void;
}

export function LoginPage({ onSuccess, onBackToLanding }: LoginPageProps) {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [adminName, setAdminName] = useState('Lead SOC Administrator');
  const [adminEmail, setAdminEmail] = useState('admin@trapnet.local');
  const [setupPassword, setSetupPassword] = useState('');
  const [createAnalyst, setCreateAnalyst] = useState(true);
  const [analystPassword, setAnalystPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .authStatus()
      .then((res) => {
        if (!active) return;
        setInitialized(res.initialized);
        setCheckingStatus(false);
      })
      .catch(() => {
        if (!active) return;
        setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid operator email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login({ email: email.trim(), password, rememberMe });
      onSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(parseApiError(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!adminEmail.trim() || !adminEmail.includes('@')) {
      setErrorMsg('Please enter a valid Administrator email address.');
      return;
    }
    if (setupPassword.length < 8) {
      setErrorMsg('Administrator password must be at least 8 characters.');
      return;
    }
    if (createAnalyst && analystPassword.length < 8) {
      setErrorMsg('Security Analyst password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.bootstrapAdmin({
        adminEmail: adminEmail.trim(),
        adminName: adminName.trim() || 'Lead SOC Administrator',
        password: setupPassword,
        createAnalyst,
        analystPassword: createAnalyst ? analystPassword : undefined,
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(parseApiError(err, 'Unable to initialize operator accounts.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F6F1] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Prominent Brand Identity & Visual Showcase */}
      <div
        className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#E3E0D6] p-8 sm:p-12 flex flex-col justify-between"
        style={{
          background:
            'linear-gradient(165deg, #F0EDFF 0%, #EDF5FF 55%, #F7F6F1 100%)',
        }}
      >
        <div>
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#475066] hover:text-[#4338CA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to TRAPNET Overview</span>
          </button>

          <div className="mt-8">
            <TrapNetLogo size="lg" showSubtitle />
            <p className="text-[16px] text-[#475066] mt-4 leading-relaxed">
              Turning suspicious digital interactions into actionable security intelligence across isolated deception infrastructure.
            </p>
          </div>
        </div>

        <div className="my-8">
          <div className="bg-white border border-[#DCD4FF] rounded-3xl p-3 shadow-[0_16px_38px_rgba(23,33,61,0.08)]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/auth_security_vault_1796136653077.jpg"
                alt="Isolated digital observation room illustration"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full max-h-[320px] object-cover rounded-2xl bg-[#EDF5FF]"
              />
            ) : (
              <div className="h-[260px] rounded-2xl bg-[#EDF5FF] flex flex-col items-center justify-center p-6 text-center">
                <ShieldCheck className="w-10 h-10 text-[#4338CA] mb-2" />
                <p className="font-display font-bold text-[#17213D]">
                  Isolated SOC Environment
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3 text-xs text-[#475066]">
          <div className="bg-white/80 border border-[#E3E0D6] rounded-2xl p-3.5 flex items-start gap-2.5">
            <UserCheck className="w-4 h-4 text-[#4338CA] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="text-[#17213D]">Administrator:</strong> Full honeypot provisioning, sensor monitoring toggles, operator management, and audit logs.
            </p>
          </div>
          <div className="bg-white/80 border border-[#E3E0D6] rounded-2xl p-3.5 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#16B8D4] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="text-[#17213D]">Security Analyst:</strong> Live threat monitoring, session investigations, analyst notes, and PDF exports.
            </p>
          </div>
        </div>
      </div>

      {/* Right Column: Authentication Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[460px] bg-white border border-[#E3E0D6] rounded-3xl p-8 sm:p-10 shadow-[0_18px_46px_rgba(23,33,61,0.07)] animate-view-enter">
          {checkingStatus ? (
            <div className="py-12 text-center text-[15px] text-[#475066]">
              Verifying console initialization status...
            </div>
          ) : initialized ? (
            <>
              <div>
                <h2 className="font-display text-[28px] font-bold text-[#17213D]">
                  Operator Sign In
                </h2>
                <p className="text-[15px] text-[#475066] mt-1">
                  Enter your TRAPNET credentials to access the SOC workspace.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-xl px-4 py-3 text-sm"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-semibold text-[#17213D] mb-1.5"
                  >
                    Operator Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@trapnet.local"
                    className="w-full px-4 py-3 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-[#17213D] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-4 py-3 pr-12 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#6C7489] hover:text-[#17213D] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-sm text-[#475066] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#D8D4C8] text-[#4338CA] focus:ring-[#4338CA]"
                    />
                    <span>Remember me (7-day session)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 text-[15px] font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 disabled:opacity-60 rounded-xl transition-opacity cursor-pointer shadow-[0_8px_20px_rgba(67,56,202,0.22)]"
                >
                  {loading ? 'Authenticating...' : 'Login to SOC Console'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <h2 className="font-display text-[26px] font-bold text-[#17213D]">
                  First-Run Operator Setup
                </h2>
                <p className="text-[15px] text-[#475066] mt-1 leading-relaxed">
                  No operator accounts exist yet. Create your Administrator password (hashed with scrypt on the server) to initialize the TRAPNET console.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-xl px-4 py-3 text-sm"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleBootstrap} className="mt-5 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="setup-admin-name"
                    className="block text-sm font-semibold text-[#17213D] mb-1"
                  >
                    Administrator Name
                  </label>
                  <input
                    id="setup-admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-email"
                    className="block text-sm font-semibold text-[#17213D] mb-1"
                  >
                    Administrator Email
                  </label>
                  <input
                    id="setup-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-pass"
                    className="block text-sm font-semibold text-[#17213D] mb-1"
                  >
                    Administrator Password (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      id="setup-admin-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Set a secure Administrator password"
                      className="w-full px-3.5 py-2.5 pr-11 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6C7489] hover:text-[#17213D] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E3E0D6]">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#17213D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createAnalyst}
                      onChange={(e) => setCreateAnalyst(e.target.checked)}
                      className="w-4 h-4 rounded border-[#D8D4C8] text-[#4338CA]"
                    />
                    <span>Also provision Security Analyst account (analyst@trapnet.local)</span>
                  </label>
                  {createAnalyst && (
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={analystPassword}
                      onChange={(e) => setAnalystPassword(e.target.value)}
                      placeholder="Set Analyst password (min 8 chars)"
                      className="mt-2.5 w-full px-3.5 py-2.5 text-[15px] bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl text-[#17213D] focus:outline-none focus:border-[#4338CA] focus:bg-white"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 text-[15px] font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 disabled:opacity-60 rounded-xl transition-opacity cursor-pointer shadow-[0_8px_20px_rgba(67,56,202,0.22)]"
                >
                  {loading ? 'Provisioning Accounts...' : 'Initialize & Enter SOC Console'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
