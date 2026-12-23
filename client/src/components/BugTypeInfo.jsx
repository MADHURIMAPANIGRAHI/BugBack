import { useEffect, useState } from 'react';
import { BUG0_TYPES, COLLEGE_JS_TYPES } from '../constants/bugTypes';
import { InfoIcon, XIcon } from './Icons';

export function BugTypeInfo({ label = 'Bug type guide', compact = false }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const renderSection = (title, accentClass, badgeClass, items) => (
    <div className="space-y-2">
      <h3 className={`text-xs font-semibold uppercase tracking-wider ${accentClass}`}>{title}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.key}
            className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">{item.label}</span>
              <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${badgeClass}`}>
                {item.group}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] font-medium text-ink-secondary transition-colors hover:border-pine/50 hover:text-pine ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <InfoIcon className="h-3.5 w-3.5" />
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bug-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="animate-reveal flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0d13]/95 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-20px_rgba(0,166,230,0.35)] backdrop-blur-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
              <div>
                <h2 id="bug-guide-title" className="text-base font-semibold text-ink">
                  Bug types reference
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  All 10 deterministic mutation categories BugBack can plant.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close bug type guide"
                className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-ink-muted transition-colors hover:text-ink"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-6">
              {renderSection(
                'Bug0 Categories',
                'text-pink',
                'border-pink-border bg-pink-soft text-pink',
                BUG0_TYPES
              )}
              {renderSection(
                'College JS Lab Bugs',
                'text-pine',
                'border-pine-border bg-pine-soft text-pine',
                COLLEGE_JS_TYPES
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
