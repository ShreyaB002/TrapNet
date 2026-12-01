import { ArrowLeft, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, parseApiError } from '../lib/api.ts';

interface DecoyPortalPageProps {
  onBack: () => void;
}

export function DecoyPortalPage({ onBack }: DecoyPortalPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; eventId?: string } | null>(null);

  async function handleAttempt(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.submitDecoyWebPortal({
        username: username || 'anonymous',
        passwordAttemptLength: password.length,
        pathProbed: '/decoy-portal/sso/authenticate',
        action: 'login_attempt',
      });
      setFeedback({
        message: 'Invalid directory credentials or unauthorized gateway token.',
      });
    } catch (err) {
      setFeedback({ message: parseApiError(err, 'Authentication denied.') });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProbe(pathProbed: string) {
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.submitDecoyWebPortal({
        username: username || 'probe',
        passwordAttemptLength: 0,
        pathProbed,
        action: 'admin_tab_probe',
      });
      setFeedback({
        message: `Access restricted: "${pathProbed}" requires hardware token verification.`,
      });
    } catch (err) {
      setFeedback({ message: parseApiError(err, 'Access restricted.') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F3EC] flex flex-col justify-between p-6">
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#555B6C] hover:text-[#4135C8] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Return to TrapNet</span>
        </button>
        <span className="text-xs font-mono text-[#858A98]">
          TrapNet Sensor · Isolated Web Decoy (Zero Real Credentials)
        </span>
      </div>

      <div className="max-w-md w-full mx-auto bg-white border border-[#E7E4DA] rounded-3xl p-8 shadow-[0_12px_36px_rgba(32,36,58,0.06)] my-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#20243A] text-white flex items-center justify-center">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#20243A]">
              ApexCorp Internal Gateway
            </h1>
            <p className="text-xs text-[#858A98]">Corporate Single Sign-On &amp; Vault Access</p>
          </div>
        </div>

        <form onSubmit={handleAttempt} className="space-y-4">
          <div>
            <label htmlFor="decoy-user" className="block text-sm font-medium text-[#20243A] mb-1">
              Employee ID or Username
            </label>
            <input
              id="decoy-user"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. admin or ' OR 1=1 --"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl text-[#20243A] focus:outline-none focus:border-[#4135C8]"
            />
          </div>

          <div>
            <label htmlFor="decoy-pass" className="block text-sm font-medium text-[#20243A] mb-1">
              Directory Passphrase
            </label>
            <input
              id="decoy-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter passphrase"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl text-[#20243A] focus:outline-none focus:border-[#4135C8]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#20243A] hover:bg-[#313756] rounded-xl transition-colors cursor-pointer"
          >
            {submitting ? 'Verifying...' : 'Sign In to Gateway'}
          </button>
        </form>

        {feedback && (
          <div className="mt-4 bg-[#FDF4EC] border border-[#F3D5BA] text-[#8F4B14] rounded-xl px-4 py-3 text-sm flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-[#E7E4DA]">
          <p className="text-xs font-medium text-[#858A98] mb-2.5">
            Restricted Internal Endpoints (Test Sensor Capture):
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleProbe('/decoy-portal/admin/config')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#555B6C] bg-[#F8F7F2] hover:bg-[#EEEAFE] hover:text-[#4135C8] border border-[#E7E4DA] rounded-lg transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>/admin/config</span>
            </button>
            <button
              type="button"
              onClick={() => handleProbe('/decoy-portal/../../.env')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#555B6C] bg-[#F8F7F2] hover:bg-[#EEEAFE] hover:text-[#4135C8] border border-[#E7E4DA] rounded-lg transition-colors cursor-pointer"
            >
              <span>/.env probe</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto w-full text-center text-xs text-[#858A98]">
        Any interaction on this decoy portal generates real telemetry directly inside the TrapNet SOC Console.
      </div>
    </div>
  );
}
