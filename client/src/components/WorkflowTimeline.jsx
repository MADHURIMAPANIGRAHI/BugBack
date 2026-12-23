import { useEffect, useState } from 'react';
import { useInView } from '../hooks/useInView';
import { CheckIcon } from './Icons';

const STEPS = [
  {
    step: '01',
    title: 'Faculty creates an assignment',
    detail: 'Picks allowed bug types and shares a short join code with the class.',
  },
  {
    step: '02',
    title: 'Student uploads one .js file',
    detail: 'Checked for file type, size (up to 200 KB), and valid syntax.',
  },
  {
    step: '03',
    title: 'One small bug is planted safely',
    detail: 'Code is read as structure without ever running it, keeping line numbers intact.',
  },
  {
    step: '04',
    title: 'The answer stays locked away',
    detail: 'Only the changed function is sent to the browser — never the answer.',
  },
  {
    step: '05',
    title: '3-minute timed spot check',
    detail: 'Refreshing never resets the clock; late or duplicate submits are blocked.',
  },
  {
    step: '06',
    title: 'Instant score & viva list',
    detail: '70 pts for the line, 30 for the bug type, with unfair-bug review.',
  },
];

// Auto-looping step-by-step vertical path (segments sit strictly BETWEEN nodes — zero crossing)
export function WorkflowTimeline() {
  const [sectionRef, inView] = useInView({ threshold: 0.2 });
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || !inView) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % STEPS.length);
    }, 2200);
    return () => clearInterval(id);
  }, [paused, inView]);

  return (
    <ol
      ref={sectionRef}
      className="flex flex-col"
      onMouseLeave={() => setPaused(false)}
    >
      {STEPS.map((item, idx) => {
        const isCurrent = idx === active;
        const isDone = idx < active;
        const isLast = idx === STEPS.length - 1;
        const connectorLit = idx < active;

        return (
          <li key={item.step} className="grid grid-cols-[44px_1fr] gap-5">
            {/* Left column: opaque node circle + strictly separated connector segment below */}
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold transition-all duration-300 ${
                  isCurrent
                    ? 'scale-105 border-pink bg-[#1f0a16] text-pink shadow-[0_0_22px_-4px_rgba(255,46,147,0.7)]'
                    : isDone
                      ? 'border-pine bg-[#061c26] text-pine'
                      : 'border-line-strong bg-[#0a0d12] text-ink-muted'
                }`}
              >
                {isCurrent && (
                  <span className="absolute inset-0 animate-ping rounded-full border border-pink opacity-30" />
                )}
                {isDone ? <CheckIcon className="h-4 w-4" /> : item.step}
              </span>

              {/* Connector line sits strictly BELOW this circle and ABOVE the next */}
              {!isLast && (
                <div className="relative my-1 w-[2px] flex-1 min-h-[28px] overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{
                      transform: connectorLit ? 'scaleY(1)' : 'scaleY(0)',
                      transformOrigin: 'top center',
                    }}
                    className={`h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      idx === active - 1
                        ? 'bg-gradient-to-b from-pine to-pink'
                        : 'bg-pine'
                    }`}
                  />
                </div>
              )}
            </div>

            {/* Right column: step description card (hover/click jumps & pauses; leaving resumes) */}
            <button
              type="button"
              onMouseEnter={() => {
                setPaused(true);
                setActive(idx);
              }}
              onFocus={() => {
                setPaused(true);
                setActive(idx);
              }}
              onBlur={() => setPaused(false)}
              onClick={() => setActive(idx)}
              className={`rounded-xl border px-5 py-4 text-left transition-all duration-300 ${
                !isLast ? 'mb-3' : ''
              } ${
                isCurrent
                  ? 'border-pink-border/75 bg-surface-elevated shadow-[0_12px_28px_-18px_rgba(255,46,147,0.5)]'
                  : isDone
                    ? 'border-pine-border/40 bg-paper/90 hover:border-pine-border/75'
                    : 'border-line bg-paper/50 hover:border-line-strong hover:bg-surface'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-[15.5px] font-semibold transition-colors duration-300 ${
                    isCurrent ? 'text-ink' : isDone ? 'text-ink-secondary' : 'text-ink-muted'
                  }`}
                >
                  {item.title}
                </span>
                {isCurrent && (
                  <span className="font-mono text-[10px] uppercase tracking-widest text-pink">
                    Active
                  </span>
                )}
              </div>
              <p
                className={`mt-1 text-sm leading-relaxed transition-colors duration-300 ${
                  isCurrent ? 'text-ink-secondary' : 'text-ink-muted/75'
                }`}
              >
                {item.detail}
              </p>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
