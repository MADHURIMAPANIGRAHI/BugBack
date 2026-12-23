import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthVisualPane } from '../../components/AuthVisualPane';
import { AlertIcon, ArrowLeftIcon, EyeIcon, EyeOffIcon } from '../../components/Icons';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('student');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'faculty' ? '/faculty' : '/student'} replace />;
  }

  const passwordReady = password.length >= 8;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const created = await register({ name: name.trim(), email: email.trim(), password, role });
      navigate(created.role === 'faculty' ? '/faculty' : '/student', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account.');
      if (Array.isArray(err.details)) {
        const mapped = {};
        err.details.forEach((d) => {
          if (d.field) mapped[d.field] = d.message;
        });
        setFieldErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen w-full bg-paper lg:grid-cols-2">
      <AuthVisualPane
        heading="Built for classrooms and labs."
        subtext="Create a student account to upload JavaScript files, or a faculty account to share join codes and review viva reports."
      />

      <section className="flex flex-col justify-center px-6 py-8 sm:px-12 lg:px-16 xl:px-24">
        <div className="mb-6 flex items-center lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            BugBack
          </Link>
        </div>

        <div className="mx-auto w-full max-w-[420px] animate-reveal">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight text-ink">Create account</h1>
            <p className="text-base text-ink-muted">
              Choose your role to get started with BugBack.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-3 text-sm text-danger"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Sliding segmented role toggle */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink" id="role-label">
                Account role
              </span>
              <div
                role="group"
                aria-labelledby="role-label"
                className="relative grid grid-cols-2 rounded-lg border border-line-strong bg-surface p-1"
              >
                <div
                  aria-hidden="true"
                  style={{
                    transform: role === 'faculty' ? 'translateX(100%)' : 'translateX(0%)',
                  }}
                  className={`pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/2)] rounded-md border transition-transform duration-200 ease-out ${
                    role === 'faculty'
                      ? 'border-pink-border bg-pink-soft'
                      : 'border-pine-border bg-pine-soft'
                  }`}
                />
                {['student', 'faculty'].map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={role === option}
                    onClick={() => setRole(option)}
                    className={`relative z-10 rounded-md px-3 py-2 text-sm font-medium capitalize transition-colors ${
                      role === option
                        ? option === 'faculty'
                          ? 'text-pink'
                          : 'text-pine'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-sm font-medium text-ink">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'reg-name-err' : undefined}
                onChange={(e) => setName(e.target.value)}
                placeholder="Madhurima Panigrahi"
                className="w-full rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft aria-[invalid=true]:border-danger"
              />
              {fieldErrors.name && (
                <p id="reg-name-err" className="text-xs text-danger">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'reg-email-err' : undefined}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                className="w-full rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft aria-[invalid=true]:border-danger"
              />
              {fieldErrors.email && (
                <p id="reg-email-err" className="text-xs text-danger">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'reg-pass-err' : 'reg-pass-hint'}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-lg border border-line-strong bg-surface py-2.5 pl-4 pr-11 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft aria-[invalid=true]:border-danger"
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
              {/* Subtle password length indicator */}
              <div className="h-1 w-full overflow-hidden rounded-full bg-surface">
                <div
                  style={{ width: `${Math.min(100, (password.length / 8) * 100)}%` }}
                  className={`h-full transition-all duration-200 ${
                    passwordReady ? 'bg-pine' : 'bg-pink'
                  }`}
                />
              </div>
              {fieldErrors.password ? (
                <p id="reg-pass-err" className="text-xs text-danger">
                  {fieldErrors.password}
                </p>
              ) : (
                <p id="reg-pass-hint" className="text-xs text-ink-muted">
                  {passwordReady ? 'Meets minimum length.' : 'Minimum 8 characters required.'}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-lg bg-pine px-4 py-3 text-[15px] font-semibold text-[#04070d] shadow-[0_0_22px_-6px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : `Create ${role} account`}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-pink hover:underline">
              Sign in
            </Link>
          </p>
        </div>


      </section>
    </main>
  );
}
