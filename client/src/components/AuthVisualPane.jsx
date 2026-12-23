import { Link } from 'react-router-dom';
import authVisual from '../assets/auth-visual.jpg';
import { BugMarkIcon } from './Icons';

export function AuthVisualPane({ heading, subtext }) {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-[#050608] px-10 py-9 lg:flex xl:px-14 xl:py-10">
      {/* Full-bleed editorial architectural photograph */}
      <img
        src={authVisual}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Subtle scrims strictly for text legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/85"
      />

      {/* Top-left brand mark linking back home */}
      <Link
        to="/"
        className="relative z-10 inline-flex w-fit items-center gap-2.5 font-semibold tracking-tight text-ink no-underline transition-opacity hover:opacity-85"
      >
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-pine-border bg-black/50 text-pine backdrop-blur-sm">
          <BugMarkIcon className="h-4 w-4" />
        </span>
        <span className="text-lg">
          Bug<span className="text-pine">Back</span>
        </span>
      </Link>

      {/* Bottom statement */}
      <div className="relative z-10 max-w-md space-y-2.5">
        <h2 className="text-3xl font-semibold leading-tight tracking-tight text-ink xl:text-[34px]">
          {heading}
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">{subtext}</p>
      </div>
    </aside>
  );
}
