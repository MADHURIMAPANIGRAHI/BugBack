import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BugMarkIcon, LogoutIcon } from './Icons';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const homePath = user ? (user.role === 'faculty' ? '/faculty' : '/student') : '/login';

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
        <Link
          to={homePath}
          className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-ink no-underline hover:text-pine"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-pine text-white">
            <BugMarkIcon className="h-4 w-4" />
          </span>
          <span className="text-[1.02rem]">BugBack</span>
        </Link>

        {user ? (
          <nav className="flex items-center gap-3" aria-label="Account navigation">
            <div className="hidden items-center gap-2 text-sm text-ink-secondary sm:flex">
              <span className="font-medium text-ink">{user.name}</span>
              <span className="rounded-full border border-line bg-subtle px-2 py-0.5 font-mono text-[0.7rem] font-medium uppercase tracking-wide text-ink-secondary">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-subtle"
            >
              <LogoutIcon className="h-3.5 w-3.5" />
              Sign out
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-2" aria-label="Authentication navigation">
            <Link
              to="/login"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-md bg-pine px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-pine-hover"
            >
              Create account
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
