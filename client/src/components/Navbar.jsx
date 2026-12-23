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

  const homePath = user ? (user.role === 'faculty' ? '/faculty' : '/student') : '/';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-6 px-8 py-4 md:px-14 lg:px-20">
        <div className="flex items-center gap-10">
          <Link
            to={homePath}
            className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-ink no-underline"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-pine-border bg-pine-soft text-pine">
              <BugMarkIcon className="h-4 w-4" />
            </span>
            <span className="text-lg text-ink">
              Bug<span className="text-pine">Back</span>
            </span>
          </Link>

          {!user && (
            <nav className="hidden items-center gap-7 md:flex" aria-label="Sections">
              <a href="/#comparison" className="text-[15px] text-ink-secondary transition-colors hover:text-ink">
                Compare
              </a>
              <a href="/#architecture" className="text-[15px] text-ink-secondary transition-colors hover:text-ink">
                How it works
              </a>
              <a href="/#catalog" className="text-[15px] text-ink-secondary transition-colors hover:text-ink">
                Mutations
              </a>
              <a href="/#grading" className="text-[15px] text-ink-secondary transition-colors hover:text-ink">
                Grading
              </a>
              <a href="/#faq" className="text-[15px] text-ink-secondary transition-colors hover:text-ink">
                FAQ
              </a>
            </nav>
          )}
        </div>

        {user ? (
          <nav className="flex items-center gap-4" aria-label="Account navigation">
            <div className="hidden items-center gap-2.5 text-sm text-ink-secondary sm:flex">
              <span className="font-medium text-ink">{user.name}</span>
              <span className="rounded border border-pine-border bg-pine-soft px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-pine">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-pink-border hover:text-pink"
            >
              <LogoutIcon className="h-4 w-4" />
              Sign out
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-3" aria-label="Authentication">
            <Link
              to="/login"
              className="rounded-md px-4 py-2 text-[15px] font-medium text-ink-secondary transition-colors hover:text-ink"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-md bg-pine px-4.5 py-2 text-[15px] font-semibold text-[#04070d] transition-colors hover:bg-pine-hover"
            >
              Create account
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
