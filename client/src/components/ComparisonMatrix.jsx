import { useEffect, useState } from 'react';
import bugback3d from '../assets/bugback-3d.jpg';
import { Tilt3D } from './Tilt3D';
import { useInView } from '../hooks/useInView';
import { CheckIcon } from './Icons';

const OPTIONS = [
  {
    id: 'bugback',
    name: 'BugBack',
    verdict: 'Recommended',
    accent: 'pine',
    points: [
      'Uses the student’s own .js file',
      '3-minute server-timed check',
      'Auto-graded 70 line / 30 type',
    ],
    detail: 'Isolates one deterministic AST mutation so faculty immediately see who may need a viva.',
  },
  {
    id: 'viva',
    name: 'Oral viva',
    verdict: 'Too slow to scale',
    accent: 'pink',
    points: [
      'Checks real understanding',
      'Requires 1-on-1 faculty time',
      'Manual grading only',
    ],
    detail: 'Great signal, but faculty rarely have time to question every student on every submission.',
  },
  {
    id: 'plagiarism',
    name: 'Plagiarism checker',
    verdict: 'Similarity only',
    accent: 'pink',
    points: [
      'Fast automated scan',
      'Compares text across files',
      'Does not test understanding',
    ],
    detail: 'Flags copied code, yet misses when a student submits code they cannot explain.',
  },
  {
    id: 'coding',
    name: 'Coding test',
    verdict: 'Wrong code',
    accent: 'pink',
    points: [
      'Auto-graded and timed',
      'Uses fresh generic puzzles',
      'Ignores the student’s submission',
    ],
    detail: 'Measures general puzzle skill rather than ownership of the project they handed in.',
  },
];

export function ComparisonMatrix() {
  const [sectionRef, inView] = useInView({ threshold: 0.2 });
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || !inView) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % OPTIONS.length);
    }, 4000);
    return () => clearInterval(id);
  }, [auto, inView]);

  const current = OPTIONS[active];
  const isBugBack = current.accent === 'pine';

  return (
    <div ref={sectionRef} className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] xl:gap-16">
      {/* Left: Animated bespoke 3D studio render floating seamlessly into Jet Black */}
      <Tilt3D
        maxTilt={6}
        spotlightColor={isBugBack ? 'rgba(0, 166, 230, 0.16)' : 'rgba(255, 46, 147, 0.14)'}
        className="relative overflow-hidden rounded-2xl"
      >
        <div
          data-cursor="code"
          className="relative overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <img
            src={bugback3d}
            alt="Isometric 3D layers representing code parsing with one highlighted neon pink bug"
            className="h-auto w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.03]"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 88% 84% at 50% 50%, black 60%, transparent 100%)',
              maskImage:
                'radial-gradient(ellipse 88% 84% at 50% 50%, black 60%, transparent 100%)',
            }}
          />

          {/* Dynamic smooth bottom overlay reflecting active option */}
          <div
            key={current.id}
            className="animate-reveal absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-paper/85 px-4 py-3 backdrop-blur-md"
          >
            <span className="text-sm font-semibold text-ink">{current.name}</span>
            <span
              className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-medium ${
                isBugBack
                  ? 'border-pine-border bg-pine-soft text-pine'
                  : 'border-pink-border bg-pink-soft text-pink'
              }`}
            >
              {current.verdict}
            </span>
          </div>
        </div>
      </Tilt3D>

      {/* Right: Interactive accordion-style comparison list (smooth CSS height expand) */}
      <div className="divide-y divide-line border-y border-line">
        {OPTIONS.map((item, idx) => {
          const isOpen = idx === active;
          const isGood = item.accent === 'pine';

          return (
            <div key={item.id} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setActive(idx);
                  setAuto(false);
                }}
                className="flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-ink"
              >
                <span className="flex items-center gap-3.5">
                  <span
                    className={`h-2 w-2 rounded-full transition-all duration-300 ${
                      isOpen
                        ? isGood
                          ? 'scale-125 bg-pine'
                          : 'scale-125 bg-pink'
                        : 'bg-white/20'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-xl font-semibold transition-colors ${
                      isOpen ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
                    }`}
                  >
                    {item.name}
                  </span>
                </span>
                <span
                  className={`font-mono text-xs transition-colors ${
                    isOpen ? (isGood ? 'text-pine' : 'text-pink') : 'text-ink-muted'
                  }`}
                >
                  {item.verdict}
                </span>
              </button>

              {/* Smooth animated grid-rows collapse/expand */}
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-4 pb-5 pl-5">
                    <p className="text-base leading-relaxed text-ink-secondary">{item.detail}</p>
                    <ul className="space-y-2 text-sm text-ink">
                      {item.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-2.5">
                          <CheckIcon
                            className={`h-4 w-4 shrink-0 ${isGood ? 'text-pine' : 'text-pink'}`}
                          />
                          <span className="text-ink-secondary">{pt}</span>
                        </li>
                      ))}
                    </ul>
                    {/* Auto-cycle progress indicator when auto-playing */}
                    {isOpen && auto && inView && (
                      <div className="h-[2px] w-full overflow-hidden rounded-full bg-line">
                        <div
                          key={`${item.id}-prog`}
                          style={{ animation: 'compareFill 4s linear forwards' }}
                          className={`h-full w-full origin-left ${isGood ? 'bg-pine' : 'bg-pink'}`}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
