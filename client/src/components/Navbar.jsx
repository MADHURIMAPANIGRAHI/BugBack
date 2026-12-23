import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BugMarkIcon, LogoutIcon, MenuIcon, XIcon } from './Icons';

const SECTION_LINKS = [
  { href: '/#comparison', label: 'Compare' },
  { href: '/#architecture', label: 'How it works' },
  { href: '/#catalog', label: 'Mutations' },
  { href: '/#grading', label: 'Grading' },
  { href: '/#faq', label: 'FAQ' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu when route changes
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/login');
  }

  const dashboardPath = user ? (user.role === 'faculty' ? '/faculty' : '/student') : '/';
  const userInitial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();

  // Compute morphing outer pill styles cleanly for both scrolled and expanded states
  const containerClasses = scrolled
    ? `max-w-3xl mt-5 border border-white/[0.12] bg-[#080b10]/80 backdrop-blur-xl shadow-[0_20px_50px_-16px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.08)] ${
        menuOpen ? 'rounded-3xl' : 'rounded-full'
      }`
    : `max-w-full mt-0 border border-transparent ${
        menuOpen
          ? 'bg-[#080b10]/92 backdrop-blur-xl border-b-white/[0.1] rounded-b-2xl'
          : 'bg-transparent rounded-none'
      }`;

  return (
    <header className="animate-navbar-spring pointer-events-none fixed inset-x-0 top-0 z-50 px-3 sm:px-4">
      <div
        className={`nav-pill-morph pointer-events-auto mx-auto w-full overflow-hidden ${containerClasses}`}
      >
        {/* Main horizontal bar */}
        <div
          className={`flex items-center justify-between gap-4 transition-[height,padding] duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] ${
            scrolled ? 'h-14 px-4 sm:px-5' : 'h-[72px] px-4 sm:px-8 lg:px-14'
          }`}
        >
          {/* Left: Brand logo */}
          <Link
            to={dashboardPath}
            className="inline-flex shrink-0 items-center gap-2.5 font-semibold tracking-tight text-ink no-underline"
          >
            <span
              className={`inline-flex items-center justify-center rounded-lg border border-pine-border bg-pine-soft text-pine transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] ${
                scrolled ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <BugMarkIcon className="h-4 w-4" />
            </span>
            <span className="text-[25px] text-ink">
              Bug<span className="text-pine">Back</span>
            </span>
          </Link>

          {/* Right (desktop): section links + CTA / Dashboard button */}
          <div className="hidden items-center gap-6 md:flex">
            {!user && (
              <nav className="flex items-center gap-5" aria-label="Sections">
                {SECTION_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="nav-link-underline text-sm font-medium text-ink-secondary transition-colors hover:text-ink"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
            )}

            {user ? (
              <nav className="flex items-center gap-2.5" aria-label="Account navigation">
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.06] py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-ink transition-all duration-200 hover:border-pine/50 hover:bg-pine/10"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-pine text-xs font-semibold text-[#04070d]">
                    {userInitial}
                  </span>
                  <span>Dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-ink-secondary transition-colors hover:border-pink/50 hover:text-pink"
                >
                  <LogoutIcon className="h-4 w-4" />
                </button>
              </nav>
            ) : (
              <Link
                to="/register"
                className="rounded-full bg-pine px-4 py-2 text-sm font-semibold text-[#04070d] shadow-[0_0_22px_-6px_rgba(0,166,230,0.7)] transition-all duration-200 hover:bg-pine-hover hover:shadow-[0_0_28px_-4px_rgba(0,166,230,0.85)]"
              >
                Get started
              </Link>
            )}
          </div>

          {/* Mobile (< md): hamburger / close icon */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-ink transition-colors hover:border-pine/50 hover:text-pine md:hidden"
          >
            {menuOpen ? <XIcon className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile animated accordion dropdown inside the navbar container */}
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] md:hidden ${
            menuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div
              className={`space-y-3 border-t border-white/[0.08] pb-5 pt-3 ${
                scrolled ? 'px-5' : 'px-4 sm:px-8'
              }`}
            >
              {!user && (
                <nav className="flex flex-col gap-1" aria-label="Mobile sections">
                  {SECTION_LINKS.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-white/[0.05] hover:text-ink"
                    >
                      {link.label}
                    </a>
                  ))}
                </nav>
              )}

              {user ? (
                <div className="flex flex-col gap-2 border-t border-white/[0.07] pt-3">
                  <Link
                    to={dashboardPath}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center gap-2.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3 py-2.5 text-sm font-medium text-ink"
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-pine text-xs font-semibold text-[#04070d]">
                      {userInitial}
                    </span>
                    <span>Dashboard</span>
                    <span className="ml-auto rounded border border-pine-border bg-pine-soft px-1.5 py-0.5 font-mono text-[10px] uppercase text-pine">
                      {user.role}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-pink/50 hover:text-pink"
                  >
                    <LogoutIcon className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 border-t border-white/[0.07] pt-3">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-center text-sm font-medium text-ink transition-colors hover:border-white/25"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-full bg-pine px-4 py-2.5 text-center text-sm font-semibold text-[#04070d] shadow-[0_0_20px_-6px_rgba(0,166,230,0.65)] transition-colors hover:bg-pine-hover"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
