import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthVisualPane } from '../../components/AuthVisualPane';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { AlertIcon, ArrowLeftIcon, EyeIcon, EyeOffIcon } from '../../components/Icons';

export function LoginPage() {
  const { user, login, loginWithGoogle, resendVerification } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'faculty' ? '/faculty' : '/student'} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setResendNote('');
    setSubmitting(true);
    try {
      const signedIn = await login({ email: email.trim(), password });
      navigate(signedIn.role === 'faculty' ? '/faculty' : '/student', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign in. Please check your credentials.');
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSuccess(credential) {
    setError('');
    setNeedsVerification(false);
    setSubmitting(true);
    try {
      const signedIn = await loginWithGoogle({ credential });
      navigate(signedIn.role === 'faculty' ? '/faculty' : '/student', { replace: true });
    } catch (err) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setResendNote('');
    setResending(true);
    try {
      const data = await resendVerification({ email: email.trim() });
      setResendNote(data.message || 'Verification email sent.');
    } catch (err) {
      setError(err.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="grid min-h-screen w-full bg-paper lg:grid-cols-2">
      <AuthVisualPane
        heading="A spot check for your own code."
        subtext="Sign in to join an assignment, take your 3-minute challenge, or review student viva reports."
      />

      <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 xl:px-24">
        <div className="mb-8 flex items-center lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            BugBack
          </Link>
        </div>

        <div className="mx-auto w-full max-w-[420px] animate-reveal">
          <div className="mb-8 space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-ink">Sign in</h1>
            <p className="text-base text-ink-muted">
              Enter your email and password to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {error && (
              <div
                role="alert"
                className="space-y-2 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-3 text-sm text-danger"
              >
                <div className="flex items-start gap-2.5">
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {needsVerification && (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResend}
                    className="ml-6 text-xs font-medium text-pine hover:underline disabled:opacity-60"
                  >
                    {resending ? 'Sending link...' : 'Resend verification email'}
                  </button>
                )}
              </div>
            )}

            {resendNote && (
              <div
                role="status"
                className="rounded-lg border border-pine-border bg-pine-soft px-3.5 py-2.5 text-xs text-pine"
              >
                {resendNote}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="login-email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                className="w-full rounded-lg border border-line-strong bg-surface px-4 py-3 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="login-password" className="block text-sm font-medium text-ink">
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
                  className="w-full rounded-lg border border-line-strong bg-surface py-3 pl-4 pr-11 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted transition-colors hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-pine px-4 py-3 text-[15px] font-semibold text-[#04070d] shadow-[0_0_22px_-6px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-[#04070d]/30 border-t-[#04070d]"
                />
              )}
              {submitting ? 'Signing in...' : 'Continue'}
            </button>
          </form>

          <div className="mt-5">
            <GoogleSignInButton
              onSuccess={handleGoogleSuccess}
              onError={(msg) => setError(msg)}
              text="signin_with"
            />
          </div>

          <p className="mt-7 text-center text-sm text-ink-muted">
            New to BugBack?{' '}
            <Link to="/register" className="font-medium text-pink hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
