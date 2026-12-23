import { useEffect, useState } from 'react';

const SLIDES = [
  { id: 'boundary', label: 'Boundary bug', before: '<', after: '<=', caption: 'Off-by-one loop condition' },
  { id: 'logical', label: 'Logical bug', before: '&&', after: '||', caption: 'Boolean branch inverted' },
  { id: 'assign', label: 'Assignment bug', before: '===', after: '=', caption: 'Comparison turned into assign' },
  { id: 'await', label: 'Missing await', before: 'await', after: '∅', caption: 'Promise left unresolved' },
];

function formatClock(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HeroVisualDeck() {
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(172);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const slideTimer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 3000);

    const clockTimer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 180 : prev - 1));
    }, 1000);

    return () => {
      clearInterval(slideTimer);
      clearInterval(clockTimer);
    };
  }, []);

  const current = SLIDES[index];
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const progress = secondsLeft / 180;
  const dashOffset = circumference * (1 - progress);
  const isUrgent = secondsLeft <= 30;

  return (
    <div className="relative mx-auto flex w-full max-w-[540px] flex-col items-center justify-center py-8 text-center">
      {/* Subtle circular hairline rings echoing a radar / dial */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto h-[380px] w-[380px] rounded-full border border-white/[0.045] sm:h-[440px] sm:w-[440px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto h-[290px] w-[290px] rounded-full border border-white/[0.06] sm:h-[330px] sm:w-[330px]"
      />

      {/* Giant typographic operator swap (no heavy boxes!) */}
      <div key={current.id} className="animate-reveal relative z-10 flex flex-col items-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-pink">
          {current.label}
        </span>

        <div className="mt-4 flex items-center justify-center gap-6 sm:gap-9">
          <span className="font-mono text-5xl font-semibold tracking-tight text-pine/90 sm:text-6xl">
            {current.before}
          </span>
          <span
            aria-hidden="true"
            className="h-px w-10 bg-gradient-to-r from-pine to-pink sm:w-14"
          />
          <span className="font-mono text-5xl font-semibold tracking-tight text-pink sm:text-6xl">
            {current.after}
          </span>
        </div>

        <p className="mt-3 text-sm text-ink-secondary">{current.caption}</p>
      </div>

      {/* Live 180s circular dial */}
      <div className="relative z-10 mt-10 flex items-center justify-center">
        <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="dial-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isUrgent ? '#ff2e93' : '#00a6e6'} />
              <stop offset="100%" stopColor="#ff2e93" />
            </linearGradient>
          </defs>
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="rgba(5,6,8,0.65)"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="4"
          />
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="url(#dial-grad)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.9s linear' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-mono text-3xl font-semibold tabular-nums ${
              isUrgent ? 'text-pink' : 'text-ink'
            }`}
          >
            {formatClock(secondsLeft)}
          </span>
          <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            timer
          </span>
        </div>
      </div>

      {/* Minimal hairline score split */}
      <div className="relative z-10 mt-8 flex items-center gap-6 font-mono text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-pine" aria-hidden="true" />
          <strong className="text-ink">70</strong> line
        </span>
        <span className="h-3.5 w-px bg-line-strong" aria-hidden="true" />
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-pink" aria-hidden="true" />
          <strong className="text-ink">30</strong> type
        </span>
      </div>

      {/* Slide selector */}
      <div
        className="relative z-10 mt-6 flex items-center gap-2.5"
        role="tablist"
        aria-label="Mutation highlights"
      >
        {SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={idx === index}
            aria-label={s.label}
            onClick={() => setIndex(idx)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === index ? 'w-8 bg-pine' : 'w-2 bg-white/20 hover:bg-white/40'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
