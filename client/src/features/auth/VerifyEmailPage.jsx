import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AlertIcon, CheckIcon } from '../../components/Icons';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const { resendVerification } = useAuth();
  const token = params.get('token') || '';

  const [status, setStatus] = useState(token ? 'verifying' : 'missing'); // verifying | success | error | missing
  const [message, setMessage] = useState('');

  const [email, setEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    apiRequest(`/auth/verify-email?token=${encodeURIComponent(token)}`, {
      token: null,
      signal: controller.signal,
    })
      .then((data) => {
        setStatus('success');
        setMessage(data.message || 'Email verified! You can now sign in.');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setStatus('error');
        setMessage(err.message || 'This verification link is invalid or expired.');
      });
    return () => controller.abort();
  }, [token]);

  async function handleResend(e) {
    e.preventDefault();
    setResendError('');
    setResendMessage('');
    if (!email.trim()) {
      setResendError('Please enter your email address.');
      return;
    }
    setResending(true);
    try {
      const data = await resendVerification({ email: email.trim() });
      setResendMessage(
        data.message || 'If an unverified account exists, a new verification link has been sent.'
      );
    } catch (err) {
      setResendError(err.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-white/[0.1] bg-[#0b0e14]/80 p-8 text-center backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        {status === 'verifying' && (
          <div className="space-y-4">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-pine/30 border-t-pine" />
            <h1 className="text-xl font-semibold text-ink">Verifying your email...</h1>
            <p className="text-sm text-ink-muted">Please wait a moment.</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-pine-border bg-pine-soft text-pine">
              <CheckIcon className="h-6 w-6" />
            </span>
            <h1 className="text-2xl font-semibold text-ink">Email verified</h1>
            <p className="text-sm text-ink-secondary">{message}</p>
            <Link
              to="/login"
              className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-pine px-4 py-3 text-sm font-semibold text-[#04070d] transition-colors hover:bg-pine-hover"
            >
              Sign in to BugBack
            </Link>
          </div>
        )}

        {(status === 'error' || status === 'missing') && (
          <div className="space-y-5 text-left">
            <div className="space-y-2 text-center">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-border bg-pink-soft text-pink">
                <AlertIcon className="h-6 w-6" />
              </span>
              <h1 className="text-xl font-semibold text-ink">Verification link unavailable</h1>
              <p className="text-sm text-ink-muted">
                {message || 'No verification token was found in the URL.'}
              </p>
            </div>

            <form onSubmit={handleResend} className="space-y-3 border-t border-white/[0.08] pt-5">
              <label htmlFor="resend-email" className="block text-sm font-medium text-ink">
                Need a new link?
              </label>
              <input
                id="resend-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                className="w-full rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
              />
              {resendError && <p className="text-xs text-danger">{resendError}</p>}
              {resendMessage && <p className="text-xs text-pine">{resendMessage}</p>}
              <button
                type="submit"
                disabled={resending}
                className="w-full rounded-lg bg-pine px-4 py-2.5 text-sm font-semibold text-[#04070d] hover:bg-pine-hover disabled:opacity-60"
              >
                {resending ? 'Sending...' : 'Resend verification email'}
              </button>
            </form>

            <p className="text-center text-xs text-ink-muted">
              <Link to="/login" className="font-medium text-pine hover:underline">
                Back to sign in
              </Link>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
