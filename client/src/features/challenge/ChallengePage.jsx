import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { BUG0_TYPES, BUG_TYPES, COLLEGE_JS_TYPES } from '../../constants/bugTypes';
import { Timer } from '../../components/Timer';
import { BugTypeInfo } from '../../components/BugTypeInfo';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  FileCodeIcon,
  FlagIcon,
  InfoIcon,
} from '../../components/Icons';

const GLASS_CARD =
  'rounded-2xl border border-white/[0.08] bg-[#0b0e14]/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]';

const STATUS_META = {
  correct: {
    label: 'Completed',
    className: 'border-pine-border bg-pine-soft text-pine',
  },
  wrong: {
    label: 'Incorrect',
    className: 'border-pink-border bg-pink-soft text-pink',
  },
  skipped: {
    label: 'Skipped',
    className: 'border-pink-border bg-pink-soft text-pink',
  },
  timed_out: {
    label: 'Timed out',
    className: 'border-pink-border bg-pink-soft text-pink',
  },
  voided: {
    label: 'Cancelled by faculty',
    className: 'border-white/[0.15] bg-white/[0.06] text-ink-muted',
  },
};

export function ChallengePage() {
  const { id } = useParams();

  const [challenge, setChallenge] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Student choice state
  const [chosenLine, setChosenLine] = useState(null);
  const [chosenType, setChosenType] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [timeUp, setTimeUp] = useState(false);

  // Unfair bug report state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportSaved, setReportSaved] = useState(false);

  const startOrLoad = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      setAttempt(null);
      setChosenLine(null);
      setChosenType('');
      setSubmitError('');
      setConfirmSkip(false);
      setTimeUp(false);
      setReportOpen(false);
      setReportReason('');
      setReportError('');
      setReportSaved(false);
      try {
        const data = await apiRequest(`/challenges/${id}/start`, {
          method: 'POST',
          signal,
        });
        setChallenge(data.challenge);
        setSiblings(Array.isArray(data.siblings) ? data.siblings : []);
        if (data.attempt) {
          setAttempt(data.attempt);
          setReportSaved(Boolean(data.attempt.reported));
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Could not start challenge.');
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    startOrLoad(controller.signal);
    return () => controller.abort();
  }, [startOrLoad]);

  const codeLines = useMemo(() => {
    if (!challenge?.mutatedFunction) return [];
    const start = challenge.startLine || 1;
    return challenge.mutatedFunction.split('\n').map((text, idx) => ({
      lineNumber: start + idx,
      text,
    }));
  }, [challenge]);

  const nextSibling = useMemo(() => {
    if (siblings.length <= 1) return null;
    const currentIdx = siblings.findIndex((s) => s.id === id);
    const after = siblings.slice(currentIdx + 1).find((s) => !s.status);
    return after || siblings.find((s) => !s.status && s.id !== id) || null;
  }, [siblings, id]);

  const selectedBugMeta = chosenType ? BUG_TYPES[chosenType] : null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!chosenLine) {
      setSubmitError('Click a line of code first to select where the bug is.');
      return;
    }
    if (!chosenType) {
      setSubmitError('Select a bug type from the dropdown.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      const data = await apiRequest(`/challenges/${id}/attempts`, {
        method: 'POST',
        body: {
          skip: false,
          chosenLine,
          chosenType,
        },
      });
      setAttempt(data.attempt);
      setSiblings((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, status: data.attempt.status, score: data.attempt.score } : s
        )
      );
    } catch (err) {
      if (err.code === 'TIME_EXPIRED' && err.details) {
        setAttempt({
          id: err.details.attemptId,
          status: err.details.status,
          score: err.details.score,
          solution: err.details.solution || null,
        });
        setTimeUp(true);
      } else {
        setSubmitError(err.message || 'Could not submit your answer.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSkip() {
    setSubmitError('');
    setSubmitting(true);
    try {
      const data = await apiRequest(`/challenges/${id}/attempts`, {
        method: 'POST',
        body: { skip: true },
      });
      setAttempt(data.attempt);
      setSiblings((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, status: data.attempt.status, score: data.attempt.score } : s
        )
      );
      setConfirmSkip(false);
    } catch (err) {
      if (err.code === 'TIME_EXPIRED' && err.details) {
        setAttempt({
          id: err.details.attemptId,
          status: err.details.status,
          score: err.details.score,
          solution: err.details.solution || null,
        });
      } else {
        setSubmitError(err.message || 'Could not skip challenge.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReportSubmit(e) {
    e.preventDefault();
    const cleaned = reportReason.trim();
    if (cleaned.length < 5) {
      setReportError('Please enter at least 5 characters explaining why this bug felt unfair.');
      return;
    }
    if (!attempt?.id) return;

    setReportError('');
    setReporting(true);
    try {
      await apiRequest(`/attempts/${attempt.id}/report`, {
        method: 'POST',
        body: { reason: cleaned },
      });
      setReportSaved(true);
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      setReportError(err.message || 'Could not submit report.');
    } finally {
      setReporting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-paper pt-[84px]" aria-busy="true" aria-label="Loading challenge">
        <div className="mx-auto max-w-[1280px] space-y-5 px-6 py-10">
          <div className={`${GLASS_CARD} p-4`}>
            <div className="skeleton h-8 w-64 rounded-lg" />
          </div>
          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <div className={`${GLASS_CARD} space-y-2.5 p-5`}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="skeleton h-5 rounded-md" style={{ width: `${55 + (n % 4) * 10}%` }} />
              ))}
            </div>
            <div className={`${GLASS_CARD} space-y-4 p-6`}>
              <div className="skeleton h-5 w-1/2 rounded-md" />
              <div className="skeleton h-12 rounded-xl" />
              <div className="skeleton h-11 rounded-xl" />
              <div className="skeleton h-11 rounded-xl" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-paper pt-[84px]">
        <div className="mx-auto max-w-xl px-6 py-16">
          <div className={`${GLASS_CARD} space-y-4 p-8 text-center`}>
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl border border-danger-border bg-danger-soft text-danger">
              <AlertIcon className="h-5 w-5" />
            </span>
            <h1 className="text-lg font-semibold text-ink">Unable to open challenge</h1>
            <p className="text-sm text-ink-muted">{error}</p>
            <div className="flex justify-center gap-3 pt-2">
              <Link
                to="/student"
                className="rounded-xl border border-white/[0.12] px-4 py-2 text-sm text-ink-secondary hover:text-ink"
              >
                Back to dashboard
              </Link>
              <button
                type="button"
                onClick={() => startOrLoad()}
                className="rounded-xl bg-pine px-4 py-2 text-sm font-semibold text-[#04070d] hover:bg-pine-hover"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const statusMeta = attempt ? STATUS_META[attempt.status] || STATUS_META.wrong : null;
  const completedSiblings = siblings.filter((s) => Boolean(s.status) && s.status !== 'voided');
  const overallAvg =
    siblings.length > 1 && completedSiblings.length === siblings.length
      ? Math.round(
          completedSiblings.reduce((sum, s) => sum + (s.score || 0), 0) / completedSiblings.length
        )
      : null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-paper pt-[76px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-[15%] h-[320px] w-[420px] rounded-full bg-pine/[0.08] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-[1320px] space-y-6 px-6 py-8 sm:px-8 lg:px-10">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <Link
              to="/student"
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-ink"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              Back to workspace
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Spot the planted bug
              </h1>
              {challenge?.functionName && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-pine-border bg-pine-soft px-2.5 py-1 font-mono text-xs text-pine">
                  <FileCodeIcon className="h-3.5 w-3.5" />
                  {challenge.functionName}()
                </span>
              )}
              {siblings.length > 1 && (
                <span className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-ink-secondary">
                  Question {challenge?.questionIndex || 1} / {siblings.length}
                </span>
              )}
            </div>
          </div>

          {!attempt && challenge?.expiresAt && (
            <div className="w-full sm:w-72">
              <Timer
                expiresAt={challenge.expiresAt}
                serverNow={challenge.serverNow}
                durationSeconds={challenge.durationSeconds || 180}
                onExpire={() => setTimeUp(true)}
              />
            </div>
          )}
        </header>

        {siblings.length > 1 && (
          <nav
            aria-label="Challenge questions"
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#0b0e14]/70 px-4 py-2.5 backdrop-blur-xl"
          >
            {siblings.map((s) => {
              const isCurrent = s.id === id;
              const isDone = Boolean(s.status);
              const isGood = s.status === 'correct';
              return (
                <Link
                  key={s.id}
                  to={`/challenges/${s.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-all ${
                    isCurrent
                      ? 'border-pink bg-pink/20 text-pink shadow-[0_0_16px_-6px_rgba(255,16,168,0.65)]'
                      : isDone
                        ? isGood
                          ? 'border-pine-border bg-pine-soft text-pine/90'
                          : 'border-pink-border bg-pink-soft text-pink/90'
                        : 'border-white/[0.1] bg-white/[0.03] text-ink-muted hover:border-white/20 hover:text-ink'
                  }`}
                >
                  Q{s.questionIndex}
                  {isDone && s.score !== null && (
                    <span className="text-[10px] opacity-80">({s.score})</span>
                  )}
                </Link>
              );
            })}
            {overallAvg !== null && (
              <span className="ml-auto font-mono text-xs font-semibold text-pine">
                Final avg: {overallAvg} / 100
              </span>
            )}
          </nav>
        )}

        {attempt ? (
          /* Result View */
          <section className={`${GLASS_CARD} mx-auto max-w-2xl space-y-6 p-7 sm:p-9`}>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
              <div className="space-y-2">
                <span
                  className={`inline-flex rounded-md border px-2.5 py-0.5 font-mono text-xs font-medium ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
                <h2 className="text-2xl font-semibold text-ink">
                  {attempt.status === 'voided'
                    ? 'Attempt cancelled'
                    : attempt.status === 'skipped'
                      ? 'Challenge skipped'
                      : attempt.status === 'timed_out'
                        ? 'Time ran out'
                        : 'Attempt recorded'}
                </h2>
              </div>

              {attempt.status !== 'voided' && (
                <div className="text-right">
                  <div
                    className={`font-mono text-5xl font-semibold tracking-tight ${
                      attempt.score >= 70 ? 'text-pine' : 'text-pink'
                    }`}
                  >
                    {attempt.score}
                  </div>
                  <div className="font-mono text-xs text-ink-muted">out of 100</div>
                </div>
              )}
            </div>

            {attempt.status !== 'voided' && (
              <div className="space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, attempt.score))}%` }}
                    className={`h-full rounded-full transition-all duration-700 ${
                      attempt.score >= 70 ? 'bg-pine' : 'bg-pink'
                    }`}
                  />
                </div>
                {attempt.lineCorrect !== undefined && (
                  <div className="grid gap-3 pt-3 sm:grid-cols-2">
                    <div
                      className={`rounded-xl border px-4 py-3 text-sm ${
                        attempt.lineCorrect
                          ? 'border-pine-border bg-pine-soft text-pine'
                          : 'border-pink-border bg-pink-soft text-pink'
                      }`}
                    >
                      <span className="block font-mono text-xs opacity-80">Line choice (70 pts)</span>
                      <span className="font-semibold">
                        {attempt.lineCorrect ? 'Matched (+70)' : 'Missed (+0)'}
                      </span>
                    </div>
                    <div
                      className={`rounded-xl border px-4 py-3 text-sm ${
                        attempt.typeCorrect
                          ? 'border-pine-border bg-pine-soft text-pine'
                          : 'border-pink-border bg-pink-soft text-pink'
                      }`}
                    >
                      <span className="block font-mono text-xs opacity-80">Bug type (30 pts)</span>
                      <span className="font-semibold">
                        {attempt.typeCorrect ? 'Matched (+30)' : 'Missed (+0)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Correct answer reveal (only returned by server after attempt is recorded) */}
            {attempt.status !== 'voided' && attempt.solution && (() => {
              const typeMeta = BUG_TYPES.find((t) => t.key === attempt.solution.type);
              const fnLines = (challenge?.mutatedFunction || '').split('\n');
              const relIdx = attempt.solution.line - (challenge?.startLine || 1);
              const buggySnippet =
                relIdx >= 0 && relIdx < fnLines.length ? fnLines[relIdx].trim() : null;
              return (
                <div className="space-y-2.5 rounded-xl border border-pine-border/70 bg-pine-soft/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium uppercase tracking-wider text-pine">
                      Correct answer
                    </span>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className="rounded-md border border-pine-border bg-black/40 px-2.5 py-0.5 text-ink">
                        Line {attempt.solution.line}
                      </span>
                      <span className="rounded-md border border-pink-border bg-pink-soft px-2.5 py-0.5 text-pink">
                        {typeMeta ? typeMeta.label : attempt.solution.type}
                      </span>
                    </div>
                  </div>
                  {buggySnippet && (
                    <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#050608] px-3 py-2 font-mono text-xs text-ink-secondary">
                      <span className="mr-2 select-none text-ink-muted">
                        {attempt.solution.line}
                      </span>
                      <code>{buggySnippet}</code>
                    </pre>
                  )}
                </div>
              );
            })()}

            {/* Report Unfair Bug section */}
            {attempt.status !== 'voided' && (
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                {reportSaved ? (
                  <div className="flex items-center gap-2 text-sm text-pine">
                    <CheckIcon className="h-4 w-4" />
                    <span>Your unfair-bug report was sent to faculty for review.</span>
                  </div>
                ) : reportOpen ? (
                  <form onSubmit={handleReportSubmit} className="space-y-3">
                    <label htmlFor="unfair-reason" className="block text-sm font-medium text-ink">
                      Why did this bug seem unfair or ambiguous?
                    </label>
                    <textarea
                      id="unfair-reason"
                      rows={3}
                      maxLength={500}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Briefly describe the issue (5–500 characters)..."
                      className="w-full resize-none rounded-xl border border-white/[0.12] bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-pink focus:outline-none focus:ring-2 focus:ring-pink-soft"
                    />
                    {reportError && <p className="text-xs text-danger">{reportError}</p>}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReportOpen(false);
                          setReportError('');
                        }}
                        className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-ink-secondary hover:text-ink"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={reporting}
                        className="rounded-lg bg-pink px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        {reporting ? 'Sending...' : 'Submit report'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-ink-muted">
                      Think this mutation was unfair or unclear?
                    </span>
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-pink-border bg-pink-soft px-3 py-1.5 text-xs font-medium text-pink transition-colors hover:brightness-110"
                    >
                      <FlagIcon className="h-3.5 w-3.5" />
                      Report unfair bug
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
              <Link
                to="/student"
                className="rounded-xl border border-white/[0.12] px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-white/25 hover:text-ink"
              >
                Back to dashboard
              </Link>
              {nextSibling && (
                <Link
                  to={`/challenges/${nextSibling.id}`}
                  className="rounded-xl bg-pine px-5 py-2.5 text-sm font-semibold text-[#04070d] shadow-[0_0_20px_-6px_rgba(0,166,230,0.6)] hover:bg-pine-hover"
                >
                  Next question (Q{nextSibling.questionIndex}) →
                </Link>
              )}
            </div>
          </section>
        ) : (
          /* Active Challenge View */
          <div className="grid gap-6 lg:grid-cols-[1.65fr_1fr]">
            {/* Left: Interactive Numbered Code Viewer */}
            <section className={`${GLASS_CARD} overflow-hidden`} data-cursor="code">
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs text-ink-muted">
                <span>Click the single line containing the planted bug</span>
                <span className="font-mono">
                  lines {challenge?.startLine}–{challenge?.endLine}
                </span>
              </div>

              <div className="overflow-x-auto py-2" role="radiogroup" aria-label="Select buggy line">
                {codeLines.map((line) => {
                  const selected = chosenLine === line.lineNumber;
                  return (
                    <button
                      key={line.lineNumber}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setChosenLine(line.lineNumber);
                        if (submitError) setSubmitError('');
                      }}
                      className={`group flex w-full items-stretch border-l-2 px-4 py-1 text-left font-mono text-[13.5px] leading-6 transition-colors duration-100 ${
                        selected
                          ? 'border-pine bg-pine/15 text-ink'
                          : 'border-transparent text-ink-secondary hover:bg-white/[0.04] hover:text-ink'
                      }`}
                    >
                      <span
                        className={`mr-5 w-8 shrink-0 select-none text-right tabular-nums ${
                          selected ? 'font-semibold text-pine' : 'text-ink-muted/70'
                        }`}
                      >
                        {line.lineNumber}
                      </span>
                      <code
                        className="whitespace-pre font-mono"
                        style={{ fontVariantLigatures: 'none' }}
                      >
                        {line.text || ' '}
                      </code>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right: Answer Form */}
            <aside className="space-y-4">
              <form onSubmit={handleSubmit} className={`${GLASS_CARD} space-y-5 p-6`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-ink">Your diagnosis</h2>
                    <p className="text-xs text-ink-muted">
                      70 pts for the exact line · 30 pts for the bug type.
                    </p>
                  </div>
                  <BugTypeInfo label="Guide" compact />
                </div>

                {timeUp && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-pink-border bg-pink-soft px-3.5 py-2.5 text-xs text-pink"
                  >
                    <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      The 3-minute timer ended. Submitting now will record your attempt as timed
                      out.
                    </span>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
                  >
                    <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-sm">
                  <span className="text-ink-muted">Selected line</span>
                  <span
                    className={`font-mono font-semibold ${chosenLine ? 'text-pine' : 'text-ink-muted'}`}
                  >
                    {chosenLine ? `Line ${chosenLine}` : 'None selected'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bug-type-select" className="block text-sm font-medium text-ink">
                    Bug type
                  </label>
                  <select
                    id="bug-type-select"
                    value={chosenType}
                    onChange={(e) => {
                      setChosenType(e.target.value);
                      if (submitError) setSubmitError('');
                    }}
                    className="w-full rounded-xl border border-white/[0.12] bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
                  >
                    <option value="">Choose bug type...</option>
                    <optgroup label="Bug0 Categories">
                      {BUG0_TYPES.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="College JS Lab Bugs">
                      {COLLEGE_JS_TYPES.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {selectedBugMeta && (
                  <div className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs text-ink-muted">
                    <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine" />
                    <span>{selectedBugMeta.description}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-pine px-4 py-3 text-sm font-semibold text-[#04070d] shadow-[0_0_22px_-6px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit answer'}
                </button>

                {confirmSkip ? (
                  <div className="space-y-2.5 rounded-xl border border-pink-border bg-pink-soft p-3.5">
                    <p className="text-xs text-ink-secondary">
                      Skipping records a score of <span className="font-mono text-pink">0</span> and
                      cannot be undone.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmSkip(false)}
                        className="flex-1 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs text-ink-secondary hover:text-ink"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSkip}
                        className="flex-1 rounded-lg bg-pink px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        Confirm skip
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmSkip(true)}
                    className="w-full rounded-xl border border-white/[0.1] bg-white/[0.02] px-4 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:border-pink/50 hover:text-pink"
                  >
                    I don&apos;t know — skip challenge
                  </button>
                )}
              </form>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
