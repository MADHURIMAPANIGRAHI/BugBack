import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeroVisualDeck } from '../../components/HeroVisualDeck';
import { ComparisonMatrix } from '../../components/ComparisonMatrix';
import { WorkflowTimeline } from '../../components/WorkflowTimeline';
import { AstCanvas3D } from '../../components/AstCanvas3D';
import { Tilt3D } from '../../components/Tilt3D';
import { useScrollReveal } from '../../hooks/useScrollReveal';
import { useInView } from '../../hooks/useInView';
import { BugMarkIcon, CheckIcon, CopyIcon } from '../../components/Icons';

const BUG_TYPES = [
  {
    key: 'syntax',
    label: 'Syntax bug',
    group: 'Bug0',
    reparse: false,
    note: 'Most picked by faculty. Skips re-parse check intentionally.',
    before: 'if (score >= 40) {',
    after: 'if (score >= 40 {',
    lineNum: 4,
  },
  {
    key: 'logical',
    label: 'Logical bug',
    group: 'Bug0',
    reparse: true,
    note: 'Swaps && and || strictly between left.end and right.start.',
    before: 'if (score >= 40 && attendance >= 75) {',
    after: 'if (score >= 40 || attendance >= 75) {',
    lineNum: 2,
  },
  {
    key: 'unit_boundary',
    label: 'Unit / Boundary bug',
    group: 'Bug0',
    reparse: true,
    note: 'Off-by-one swap (< <-> <=, > <-> >=). Ignores strings and comments.',
    before: 'for (let i = 0; i < scores.length; i++) {',
    after: 'for (let i = 0; i <= scores.length; i++) {',
    lineNum: 19,
  },
  {
    key: 'functional',
    label: 'Functional bug',
    group: 'Bug0',
    reparse: true,
    note: 'Flips boolean literals (true <-> false) or binary + <-> -.',
    before: 'total = total + scores[i];',
    after: 'total = total - scores[i];',
    lineNum: 20,
  },
  {
    key: 'data',
    label: 'Data / Equality bug',
    group: 'Bug0',
    reparse: true,
    note: 'Swaps ===, !==, ==, and != to introduce type coercion bugs.',
    before: "if (role === 'admin') {",
    after: "if (role == 'admin') {",
    lineNum: 26,
  },
  {
    key: 'assignment_in_condition',
    label: 'Assignment in condition',
    group: 'College JS',
    reparse: true,
    note: 'Classic exam trap. Only mutates when left side is a plain identifier.',
    before: 'if (count === 0) {',
    after: 'if (count = 0) {',
    lineNum: 9,
  },
  {
    key: 'loop_bug',
    label: 'Loop step / start bug',
    group: 'College JS',
    reparse: true,
    note: 'Swaps i++ <-> i--, += <-> -=, or init 0 -> 1 inside for loops.',
    before: 'for (let i = 0; i < items.length; i++) {',
    after: 'for (let i = 1; i < items.length; i++) {',
    lineNum: 14,
  },
  {
    key: 'return_bug',
    label: 'Missing return value',
    group: 'College JS',
    reparse: true,
    note: 'Single-line return expr; becomes return; (returns undefined).',
    before: 'return record.score;',
    after: 'return;',
    lineNum: 35,
  },
  {
    key: 'array_index',
    label: 'Array index / length',
    group: 'College JS',
    reparse: true,
    note: 'Swaps arr.length - 1 -> arr.length or [0] <-> [1].',
    before: 'const lastIndex = items.length - 1;',
    after: 'const lastIndex = items.length;',
    lineNum: 13,
  },
  {
    key: 'async_await',
    label: 'Missing await',
    group: 'College JS',
    reparse: true,
    note: 'Removes await inside an async function without crossing into callbacks.',
    before: 'const record = await loadRecord(studentId);',
    after: 'const record = loadRecord(studentId);',
    lineNum: 31,
  },
];

const MOCK_REPORT = [
  { name: 'A. Sharma', bug: 'syntax', score: '100', status: 'correct', viva: false },
  { name: 'R. Verma', bug: 'logical', score: '70', status: 'correct', viva: false },
  { name: 'K. Nair', bug: 'loop_bug', score: '30', status: 'wrong', viva: true },
  { name: 'P. Das', bug: 'async_await', score: '0', status: 'skipped', viva: true },
  { name: 'S. Roy', bug: 'data', score: '0', status: 'timed_out', viva: true },
  { name: 'N. Iyer', bug: 'functional', score: '—', status: 'voided', viva: false },
];

const FAQS = [
  {
    q: 'Is my uploaded JavaScript code ever executed?',
    a: 'No. BugBack only parses your file as text structure to locate functions and operators. Uploaded code is never run on the server.',
  },
  {
    q: 'What happens if I refresh the page during the 3-minute timer?',
    a: 'The countdown is tracked on the server, not in your browser. Refreshing brings you right back to the same deadline without resetting the clock.',
  },
  {
    q: 'What if the planted bug feels unfair or changes nothing?',
    a: 'You can submit a short report explaining why. Faculty can review your report and void the attempt so it is excluded from scores and the viva list.',
  },
  {
    q: 'How is the score calculated?',
    a: 'Every attempt is graded automatically out of 100 — 70 points for selecting the right line and 30 points for naming the right bug type. No AI guesses your grade.',
  },
  {
    q: 'Does a low score mean a student cheated?',
    a: 'No. A low score, skip, or timeout is simply a screening signal showing faculty who may benefit from a quick follow-up viva.',
  },
];

const ROADMAP = [
  {
    stage: 'Next',
    title: 'Team quizzes with git blame',
    detail: 'Quiz each group member on the specific lines they committed to a shared repo.',
  },
  {
    stage: 'Planned',
    title: 'Test-verified bugs in a sandbox',
    detail: 'Confirm every planted bug actually breaks a test case inside an isolated runner.',
  },
  {
    stage: 'Planned',
    title: 'Retests & progress by concept',
    detail: 'Let students retry missed bug categories and track weak spots over the semester.',
  },
  {
    stage: 'Exploring',
    title: 'Call-graph impact questions',
    detail: 'Ask how a small change in one function affects downstream callers in multi-file projects.',
  },
];

const CLONE_CMD = 'git clone https://github.com/MADHURIMAPANIGRAHI/BugBack.git';

function statusBadgeClass(status) {
  if (status === 'correct') return 'border-ok-border bg-ok-soft text-ok';
  if (status === 'wrong' || status === 'timed_out') return 'border-pink-border bg-pink-soft text-pink';
  if (status === 'skipped') return 'border-warn-border bg-warn-soft text-warn';
  return 'border-line bg-subtle text-ink-muted';
}

export function LandingPage() {
  const [catalogRef, catalogInView] = useInView({ threshold: 0.2 });
  const [activeBugKey, setActiveBugKey] = useState('syntax');
  const [bugAutoPaused, setBugAutoPaused] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [copied, setCopied] = useState(false);

  useScrollReveal();

  useEffect(() => {
    if (bugAutoPaused || !catalogInView) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => {
      setActiveBugKey((prev) => {
        const idx = BUG_TYPES.findIndex((b) => b.key === prev);
        return BUG_TYPES[(idx + 1) % BUG_TYPES.length].key;
      });
    }, 3200);
    return () => clearInterval(id);
  }, [bugAutoPaused, catalogInView]);

  const activeBug = BUG_TYPES.find((b) => b.key === activeBugKey) || BUG_TYPES[0];

  function handleCopy() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(CLONE_CMD).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <main className="w-full bg-paper text-ink">
      {/* 1. FULL-WIDTH SPLIT HERO + 3D AST LATTICE & VISUAL MUTATION DECK */}
      <section className="relative w-full overflow-hidden border-b border-line bg-hairline-grid">
        <AstCanvas3D className="pointer-events-none absolute -right-12 top-0 h-full w-[780px] opacity-65 md:opacity-80 lg:right-0 lg:w-[880px]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-paper via-paper/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-paper to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1400px] px-8 pb-20 pt-16 md:px-14 md:pb-24 md:pt-24 lg:px-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] xl:gap-20">
            <div className="animate-reveal space-y-7">
              <h1 className="text-5xl font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-6xl xl:text-[4.5rem]">
                A spot check for your own code.
              </h1>

              <p className="max-w-2xl text-lg leading-relaxed text-ink-secondary sm:text-[1.2rem]">
                Students upload one JavaScript file. BugBack parses the AST, plants a single
                deterministic bug, and starts a 3-minute timer to find the line and category.
                Faculty see who may need a viva.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/register"
                  className="inline-flex items-center rounded-md bg-pink px-6 py-3 text-base font-semibold text-white shadow-[0_0_24px_-6px_rgba(255,46,147,0.75)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110"
                >
                  Create an account
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-md border border-pine-border bg-pine-soft/40 px-6 py-3 text-base font-medium text-pine transition-all duration-150 hover:-translate-y-0.5 hover:bg-pine-soft"
                >
                  Sign in
                </Link>
              </div>
            </div>

            <div className="animate-reveal">
              <HeroVisualDeck />
            </div>
          </div>
        </div>
      </section>

      {/* 2. KEY NUMBERS STRIP */}
      <section className="w-full border-b border-line bg-surface">
        <div className="mx-auto grid w-full max-w-[1400px] grid-cols-2 divide-x divide-y divide-line px-2 md:grid-cols-4 md:divide-y-0 md:px-6 lg:px-10">
          {[
            { value: '180s', label: 'Server-enforced attempt timer' },
            { value: '70 / 30', label: 'Points for line vs bug type' },
            { value: '10', label: 'Deterministic AST mutations' },
            { value: '200 KB', label: 'Max .js upload (memory only)' },
          ].map((item, idx) => (
            <div
              key={item.label}
              data-reveal=""
              data-delay={String(idx + 1)}
              className="px-6 py-8 transition-colors hover:bg-surface-elevated md:px-10 lg:px-14"
            >
              <div className="font-mono text-3xl font-semibold tabular-nums text-ink sm:text-4xl">
                {item.value}
              </div>
              <div className="mt-1.5 text-sm text-ink-muted">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. COMPARISON MATRIX */}
      <section id="comparison" className="w-full border-b border-line">
        <div className="mx-auto w-full max-w-[1400px] px-8 py-24 md:px-14 lg:px-20">
          <div data-reveal="" className="mb-12 max-w-2xl space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Why existing checks fall short
            </h2>
            <p className="text-base leading-relaxed text-ink-secondary">
              Students can submit code they cannot explain. Running a full oral viva for every
              submission rarely fits a semester schedule.
            </p>
          </div>

          <ComparisonMatrix />
        </div>
      </section>

      {/* 4. ARCHITECTURE & TRUST BOUNDARY */}
      <section id="architecture" className="w-full border-b border-line bg-surface">
        <div className="mx-auto grid w-full max-w-[1400px] gap-14 px-8 py-24 md:px-14 lg:grid-cols-[1fr_1.2fr] lg:px-20">
          <div data-reveal="left" className="space-y-8">
            <div className="space-y-3">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                How BugBack works behind the scenes
              </h2>
              <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
                Because BugBack creates the bug itself, it already knows the right answer — no AI
                guesswork, and student code is never run.
              </p>
            </div>

            <div className="grid grid-cols-2 border border-line bg-paper">
              <div className="border-r border-line p-6">
                <div className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-pine">
                  Student sees
                </div>
                <ul className="space-y-2.5 text-sm text-ink-secondary">
                  <li>Only the changed function</li>
                  <li>Original line numbers</li>
                  <li>Live 3-minute countdown</li>
                  <li>Final score after submit</li>
                </ul>
              </div>
              <div className="p-6">
                <div className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-pink">
                  Kept private
                </div>
                <ul className="space-y-2.5 text-sm text-ink-secondary">
                  <li>Exact bug line &amp; type</li>
                  <li>Real deadline timestamp</li>
                  <li>Who owns each upload</li>
                  <li>One-attempt lock</li>
                </ul>
              </div>
            </div>
          </div>

          <div data-reveal="right">
            <WorkflowTimeline />
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE 10 BUG TYPES EXPLORER */}
      <section id="catalog" className="w-full border-b border-line">
        <div className="mx-auto w-full max-w-[1400px] px-8 py-24 md:px-14 lg:px-20">
          <div data-reveal="" className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Inspect every planted bug type
              </h2>
              <p className="text-base text-ink-secondary">
                Faculty choose allowed categories per assignment — or override a specific student
                before the challenge is generated.
              </p>
            </div>
            <span className="font-mono text-sm text-ink-muted">
              5 Bug0 + 5 College JS
            </span>
          </div>

          <div
            ref={catalogRef}
            data-reveal="scale"
            onMouseLeave={() => setBugAutoPaused(false)}
            className="grid overflow-hidden border border-line lg:grid-cols-[380px_1fr]"
          >
            <div
              role="tablist"
              aria-label="Supported bug types"
              className="divide-y divide-line border-b border-line bg-surface lg:border-b-0 lg:border-r"
            >
              {BUG_TYPES.map((bug, idx) => {
                const active = bug.key === activeBug.key;
                return (
                  <button
                    key={bug.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onMouseEnter={() => {
                      setBugAutoPaused(true);
                      setActiveBugKey(bug.key);
                    }}
                    onFocus={() => {
                      setBugAutoPaused(true);
                      setActiveBugKey(bug.key);
                    }}
                    onBlur={() => setBugAutoPaused(false)}
                    onClick={() => setActiveBugKey(bug.key)}
                    className={`relative flex w-full items-center justify-between gap-3 overflow-hidden px-5 py-3.5 text-left text-[15px] transition-colors ${
                      active
                        ? 'bg-subtle text-ink shadow-[inset_3px_0_0_var(--color-pine)]'
                        : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3.5">
                      <span className="w-6 font-mono text-xs tabular-nums text-ink-muted">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-medium">{bug.label}</span>
                    </span>
                    <span
                      className={`font-mono text-[11px] uppercase tracking-wider ${
                        bug.group === 'Bug0' ? 'text-pink' : 'text-pine'
                      }`}
                    >
                      {bug.group === 'Bug0' ? 'Bug0' : 'Lab'}
                    </span>
                    {active && !bugAutoPaused && catalogInView && (
                      <span
                        key={`${bug.key}-bar`}
                        aria-hidden="true"
                        style={{ animation: 'compareFill 3.2s linear forwards' }}
                        className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-pine/75"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div
              key={activeBug.key}
              role="tabpanel"
              onMouseEnter={() => setBugAutoPaused(true)}
              className="animate-reveal flex flex-col justify-between bg-terminal p-7 sm:p-10"
            >
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-2xl font-semibold text-ink">{activeBug.label}</h3>
                    <span
                      className={`rounded border px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider ${
                        activeBug.group === 'Bug0'
                          ? 'border-pink-border bg-pink-soft text-pink'
                          : 'border-pine-border bg-pine-soft text-pine'
                      }`}
                    >
                      {activeBug.group}
                    </span>
                  </div>
                  <p className="text-base text-ink-secondary">{activeBug.note}</p>
                </div>

                <div data-cursor="code" className="overflow-x-auto border border-terminal-border bg-paper font-mono text-sm leading-8">
                  <div className="flex items-center justify-between border-b border-terminal-border bg-terminal-bar px-5 py-2.5 text-xs text-terminal-muted">
                    <span>mutation.diff</span>
                    <span>line {activeBug.lineNum}</span>
                  </div>
                  <div className="flex gap-5 bg-pine-soft/40 px-5 py-3 text-terminal-text">
                    <span className="w-4 select-none text-pine">-</span>
                    <span className="whitespace-pre">{activeBug.before}</span>
                  </div>
                  <div className="flex gap-5 bg-pink-soft px-5 py-3 text-white">
                    <span className="w-4 select-none text-pink">+</span>
                    <span className="whitespace-pre">{activeBug.after}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border pt-5 font-mono text-sm text-ink-muted">
                <span>
                  key: <code className="text-ink">{activeBug.key}</code>
                </span>
                <span>
                  re-parse check:{' '}
                  <strong className={activeBug.reparse ? 'text-ok' : 'text-warn'}>
                    {activeBug.reparse ? 'required (valid JS)' : 'skipped (syntax error)'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. GRADING + FACULTY REPORT PREVIEW */}
      <section id="grading" className="w-full border-b border-line bg-surface">
        <div className="mx-auto grid w-full max-w-[1400px] gap-14 px-8 py-24 md:px-14 lg:grid-cols-[0.9fr_1.2fr] lg:px-20">
          <div data-reveal="left" className="space-y-7">
            <div className="space-y-3">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Deterministic scoring and fair viva triage
              </h2>
              <p className="text-base text-ink-secondary">
                Every score is computed strictly on the server. Voided attempts are excluded from
                averages and the needs-viva queue.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex h-3.5 w-full overflow-hidden rounded-sm border border-line bg-paper">
                <div className="h-full w-[70%] bg-pine" title="70 points for exact line" />
                <div className="h-full w-[30%] bg-pink" title="30 points for bug type" />
              </div>
              <div className="flex items-center justify-between font-mono text-sm text-ink-secondary">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 bg-pine" aria-hidden="true" />
                  70 pts · line number
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 bg-pink" aria-hidden="true" />
                  30 pts · bug type
                </span>
              </div>
            </div>

            <dl className="divide-y divide-line border-t border-line text-base">
              <div className="flex justify-between gap-4 py-4">
                <dt className="font-medium text-ink">Needs viva</dt>
                <dd className="text-right text-ink-muted">wrong line, skipped, or timed out</dd>
              </div>
              <div className="flex justify-between gap-4 py-4">
                <dt className="font-medium text-ink">Not attempted</dt>
                <dd className="text-right text-ink-muted">tracked separately from wrong answers</dd>
              </div>
              <div className="flex justify-between gap-4 py-4">
                <dt className="font-medium text-ink">Voided</dt>
                <dd className="text-right text-ink-muted">excluded from scores and viva list</dd>
              </div>
            </dl>
          </div>

          <Tilt3D maxTilt={3.5} spotlightColor="rgba(255, 46, 147, 0.1)" className="h-fit">
            <div data-reveal="right" className="overflow-hidden border border-line bg-paper">
              <div className="flex items-center justify-between border-b border-line bg-surface-elevated px-5 py-3.5 font-mono text-sm">
                <span className="text-ink">Lab 03 · Faculty report preview</span>
                <span className="text-ink-muted">sample data</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-ink-muted">
                      <th className="px-5 py-3.5 font-medium">Student</th>
                      <th className="px-5 py-3.5 font-medium">Bug</th>
                      <th className="px-5 py-3.5 font-medium">Score</th>
                      <th className="px-5 py-3.5 font-medium">Status</th>
                      <th className="px-5 py-3.5 text-right font-medium">Viva</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {MOCK_REPORT.map((row) => (
                      <tr key={row.name} className="hover:bg-surface">
                        <td className="px-5 py-4 font-medium text-ink">{row.name}</td>
                        <td className="px-5 py-4 font-mono text-xs text-ink-secondary">{row.bug}</td>
                        <td className="px-5 py-4 font-mono tabular-nums text-ink">{row.score}</td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 font-mono text-xs ${statusBadgeClass(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-xs">
                          {row.viva ? (
                            <span className="text-pink">flagged</span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Tilt3D>
        </div>
      </section>

      {/* 7. FAQ ACCORDION */}
      <section id="faq" className="w-full border-b border-line">
        <div className="mx-auto grid w-full max-w-[1400px] gap-12 px-8 py-24 md:px-14 lg:grid-cols-[0.85fr_1.4fr] lg:px-20">
          <div data-reveal="left" className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="max-w-md text-base leading-relaxed text-ink-secondary">
              Clear answers on safety, timing, grading, and fairness before you start.
            </p>
          </div>

          <div data-reveal="right" className="divide-y divide-line border-y border-line">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left transition-colors hover:text-ink"
                  >
                    <span
                      className={`text-base font-semibold transition-colors sm:text-lg ${
                        isOpen ? 'text-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {item.q}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-base transition-all duration-200 ${
                        isOpen
                          ? 'rotate-45 border-pink-border bg-pink-soft text-pink'
                          : 'border-line-strong text-ink-muted'
                      }`}
                    >
                      +
                    </span>
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 pr-10 text-base leading-relaxed text-ink-muted">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. ROADMAP ("COMING NEXT") */}
      <section id="roadmap" className="w-full border-b border-line bg-surface">
        <div className="mx-auto w-full max-w-[1400px] px-8 py-24 md:px-14 lg:px-20">
          <div data-reveal="" className="mb-12 max-w-2xl space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Coming next
            </h2>
            <p className="text-base leading-relaxed text-ink-secondary">
              Planned improvements beyond v1 to make code understanding checks even stronger for
              real classrooms.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {ROADMAP.map((item, idx) => (
              <article
                key={item.title}
                data-reveal=""
                data-delay={String(idx + 1)}
                className="group flex flex-col justify-between rounded-xl border border-line bg-paper p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong"
              >
                <div className="space-y-3">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                      item.stage === 'Next'
                        ? 'border-pink-border bg-pink-soft text-pink'
                        : item.stage === 'Planned'
                          ? 'border-pine-border bg-pine-soft text-pine'
                          : 'border-line-strong bg-surface text-ink-muted'
                    }`}
                  >
                    {item.stage}
                  </span>
                  <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.detail}</p>
                </div>
                <div
                  aria-hidden="true"
                  className={`mt-6 h-[2px] w-8 transition-all duration-300 group-hover:w-full ${
                    item.stage === 'Next' ? 'bg-pink' : 'bg-pine'
                  }`}
                />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. QUICKSTART CTA */}
      <section className="mx-auto w-full max-w-[1400px] px-8 py-24 md:px-14 lg:px-20">
        <Tilt3D maxTilt={2} spotlightColor="rgba(0, 166, 230, 0.12)">
          <div data-reveal="scale" className="flex flex-col justify-between gap-8 border border-line-strong bg-surface p-8 sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-3">
              <h2 className="text-3xl font-semibold tracking-tight text-ink">
                Run BugBack locally or start a session
              </h2>
              <p className="text-base text-ink-secondary">
                Includes a sample submission file covering all 10 bug types and an in-memory MongoDB
                test suite.
              </p>
            </div>

            <div className="w-full max-w-lg space-y-4">
              <div className="flex items-center justify-between gap-3 border border-terminal-border bg-terminal px-4 py-3 font-mono text-sm text-terminal-text">
                <span className="truncate">{CLONE_CMD}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy clone command"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-line px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:border-pine-border hover:text-pine"
                >
                  {copied ? <CheckIcon className="h-3.5 w-3.5 text-ok" /> : <CopyIcon className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="rounded-md bg-pink px-5 py-2.5 text-base font-semibold text-white shadow-[0_0_22px_-6px_rgba(255,46,147,0.75)] transition-all hover:brightness-110"
                >
                  Get started
                </Link>
                <Link
                  to="/login"
                  className="rounded-md border border-pine-border bg-pine-soft/40 px-5 py-2.5 text-base font-medium text-pine transition-colors hover:bg-pine-soft"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </Tilt3D>
      </section>

      <footer className="relative w-full overflow-hidden border-t border-line bg-surface">
        <div className="mx-auto grid w-full max-w-[1400px] gap-10 px-8 pb-12 pt-16 sm:grid-cols-2 md:px-14 lg:grid-cols-[1.6fr_1fr_1fr_1.1fr] lg:px-20">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-ink no-underline">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-pine-border bg-pine-soft text-pine">
                <BugMarkIcon className="h-4 w-4" />
              </span>
              <span className="text-lg">
                Bug<span className="text-pine">Back</span>
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
              A spot check for your own code. Plants one small bug inside a student&apos;s
              JavaScript function and grades automatically in 3 minutes.
            </p>
            <a
              href="https://github.com/MADHURIMAPANIGRAHI/BugBack"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-paper px-3 py-1.5 font-mono text-xs text-ink-secondary transition-colors hover:border-pine-border hover:text-pine"
            >
              View on GitHub &rarr;
            </a>
          </div>

          {/* Product */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-ink">Product</div>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li><a href="/#comparison" className="transition-colors hover:text-ink">Compare</a></li>
              <li><a href="/#architecture" className="transition-colors hover:text-ink">How it works</a></li>
              <li><a href="/#catalog" className="transition-colors hover:text-ink">Bug types</a></li>
              <li><a href="/#grading" className="transition-colors hover:text-ink">Grading</a></li>
              <li><a href="/#faq" className="transition-colors hover:text-ink">FAQ</a></li>
              <li><a href="/#roadmap" className="transition-colors hover:text-ink">Coming next</a></li>
            </ul>
          </div>

          {/* Account */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-ink">Account</div>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li><Link to="/login" className="transition-colors hover:text-pine">Sign in</Link></li>
              <li><Link to="/register" className="transition-colors hover:text-pink">Create account</Link></li>
              <li>
                <a
                  href="https://github.com/MADHURIMAPANIGRAHI/BugBack"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-ink"
                >
                  Source repository
                </a>
              </li>
            </ul>
          </div>

          {/* Built with */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-ink">Built with</div>
            <ul className="space-y-2.5 text-sm text-ink-muted">
              <li>MongoDB &amp; Express</li>
              <li>React &amp; Vite</li>
              <li>Babel AST Parser</li>
              <li>Zod, JWT &amp; Jest</li>
            </ul>
          </div>
        </div>

        {/* Subtle oversized typographic wordmark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none overflow-hidden px-6 text-center font-sans text-[clamp(4rem,16vw,13rem)] font-bold leading-[0.82] tracking-[-0.05em] text-white/[0.025]"
        >
          BugBack
        </div>

        {/* Bottom hairline bar */}
        <div className="border-t border-line">
          <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-3 px-8 py-5 text-xs text-ink-muted md:px-14 lg:px-20">
            <span>&copy; 2026 BugBack &middot; Built by Madhurima Panigrahi</span>
            <span>A screening signal for a viva &mdash; not proof of cheating.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
