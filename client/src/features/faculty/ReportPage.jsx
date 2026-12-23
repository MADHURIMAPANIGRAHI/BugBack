import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { BUG_TYPES, BUG_TYPE_LIST } from '../../constants/bugTypes';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  FileCodeIcon,
  FlagIcon,
  SearchIcon,
  SlidersIcon,
  UsersIcon,
  XIcon,
} from '../../components/Icons';

const GLASS_CARD =
  'rounded-2xl border border-white/[0.08] bg-[#0b0e14]/70 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-200';

const STATUS_STYLES = {
  correct: {
    label: 'Correct',
    className: 'border-pine-border bg-pine-soft text-pine',
  },
  wrong: {
    label: 'Wrong',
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
    label: 'Voided',
    className: 'border-white/[0.14] bg-white/[0.06] text-ink-muted line-through',
  },
  not_attempted: {
    label: 'Pending',
    className: 'border-white/[0.1] bg-white/[0.04] text-ink-secondary',
  },
};

function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.not_attempted;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

function ModalShell({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-reveal w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0d13]/95 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-20px_rgba(0,166,230,0.35)] backdrop-blur-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-ink-muted transition-colors hover:text-ink"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ReportPage() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  // Void confirmation modal
  const [voidTarget, setVoidTarget] = useState(null);
  const [voiding, setVoiding] = useState(false);

  // Generate challenge modal (with optional faculty preferredType override)
  const [genTarget, setGenTarget] = useState(null);
  const [preferredType, setPreferredType] = useState('');
  const [generating, setGenerating] = useState(false);

  // Expanded unfair-reason row
  const [expandedRow, setExpandedRow] = useState(null);

  const loadReport = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const data = await apiRequest(`/assignments/${id}/report`, { signal });
        setReport(data);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Could not load assignment report.');
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadReport(controller.signal);
    return () => controller.abort();
  }, [loadReport]);

  async function handleCopyCode() {
    const code = report?.assignment?.joinCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Copy join code:', code);
    }
  }

  async function handleConfirmVoid() {
    if (!voidTarget?.attempt?.id) return;
    setActionError('');
    setVoiding(true);
    try {
      await apiRequest(`/attempts/${voidTarget.attempt.id}/void`, {
        method: 'PATCH',
      });
      setVoidTarget(null);
      await loadReport();
    } catch (err) {
      setActionError(err.message || 'Could not void attempt.');
    } finally {
      setVoiding(false);
    }
  }

  async function handleGenerateChallenge(e) {
    e.preventDefault();
    if (!genTarget?.submission?.id) return;
    setActionError('');
    setGenerating(true);
    try {
      const body = preferredType ? { preferredType } : {};
      await apiRequest(`/submissions/${genTarget.submission.id}/challenges`, {
        method: 'POST',
        body,
      });
      setGenTarget(null);
      setPreferredType('');
      await loadReport();
    } catch (err) {
      setActionError(err.message || 'Could not generate challenge.');
    } finally {
      setGenerating(false);
    }
  }

  const rows = report?.rows || [];
  const reportedCount = useMemo(
    () => rows.filter((r) => Boolean(r.attempt?.unfairReason)).length,
    [rows]
  );

  const visibleRows = useMemo(() => {
    let list = rows;
    if (tab === 'needs_viva') list = report?.needsViva || [];
    else if (tab === 'not_attempted') list = report?.notAttempted || [];
    else if (tab === 'voided') list = report?.voided || [];
    else if (tab === 'reported') list = rows.filter((r) => Boolean(r.attempt?.unfairReason));

    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.student.name.toLowerCase().includes(q) ||
        r.student.email.toLowerCase().includes(q) ||
        (r.submission?.fileName || '').toLowerCase().includes(q)
    );
  }, [rows, report, tab, search]);

  const summary = report?.summary;
  const tabs = [
    { id: 'all', label: 'All students', count: summary?.totalStudents ?? 0 },
    { id: 'needs_viva', label: 'Needs viva', count: summary?.needsVivaCount ?? 0, pink: true },
    { id: 'not_attempted', label: 'Not attempted', count: summary?.notAttemptedCount ?? 0 },
    { id: 'reported', label: 'Reported unfair', count: reportedCount, pink: reportedCount > 0 },
    { id: 'voided', label: 'Voided', count: summary?.voidedCount ?? 0 },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-paper pt-[76px]">
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-[15%] h-[340px] w-[420px] rounded-full bg-pine/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] top-[22%] h-[280px] w-[340px] rounded-full bg-pink/[0.06] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-[1400px] space-y-6 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* Back link + Header */}
        <header className="space-y-4">
          <Link
            to="/faculty"
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back to assignments
          </Link>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {loading ? 'Loading report...' : report?.assignment?.title || 'Assignment Report'}
              </h1>
              <p className="text-sm text-ink-muted">
                Review scores, planted bug details, flagged unfair reports, and who may need a
                follow-up viva.
              </p>
            </div>

            {report?.assignment?.joinCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                className={`inline-flex w-fit items-center gap-2 rounded-xl border px-4 py-2 font-mono text-xs font-semibold tracking-wider backdrop-blur-xl transition-all ${
                  copied
                    ? 'border-pine/60 bg-pine/15 text-pine shadow-[0_0_20px_-6px_rgba(0,166,230,0.6)]'
                    : 'border-white/[0.12] bg-white/[0.04] text-ink hover:border-pine/50 hover:text-pine'
                }`}
              >
                <span>{copied ? 'COPIED' : report.assignment.joinCode}</span>
                {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger-border bg-danger-soft px-4 py-3.5 text-sm text-danger"
          >
            <span className="flex items-center gap-2">
              <AlertIcon className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => loadReport()}
              className="rounded-lg border border-danger-border bg-black/30 px-3 py-1 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-soft px-4 py-2.5 text-sm text-danger"
          >
            <span className="flex items-center gap-2">
              <AlertIcon className="h-4 w-4 shrink-0" />
              {actionError}
            </span>
            <button
              type="button"
              onClick={() => setActionError('')}
              aria-label="Dismiss error"
              className="text-ink-muted hover:text-ink"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Glass KPI Summary Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Enrolled', value: summary?.totalStudents ?? '—', tone: 'neutral' },
            { label: 'Attempted', value: summary?.attemptedCount ?? '—', tone: 'pine' },
            {
              label: 'Avg score',
              value:
                summary?.averageScore !== null && summary?.averageScore !== undefined
                  ? `${summary.averageScore}`
                  : '—',
              sub: 'Voided excluded',
              tone: 'pine',
            },
            {
              label: 'Needs viva',
              value: summary?.needsVivaCount ?? '—',
              sub: 'Screening signal',
              tone: (summary?.needsVivaCount ?? 0) > 0 ? 'pink' : 'neutral',
            },
            {
              label: 'Not attempted',
              value: summary?.notAttemptedCount ?? '—',
              sub: `${summary?.voidedCount ?? 0} voided`,
              tone: 'neutral',
            },
          ].map((kpi) => (
            <div key={kpi.label} className={`${GLASS_CARD} p-4 hover:border-white/[0.15]`}>
              <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
              <p
                className={`mt-1.5 font-mono text-2xl font-semibold ${
                  kpi.tone === 'pink'
                    ? 'text-pink'
                    : kpi.tone === 'pine'
                      ? 'text-pine'
                      : 'text-ink'
                }`}
              >
                {loading ? '—' : kpi.value}
              </p>
              {kpi.sub && <p className="mt-1 text-[11px] text-ink-muted">{kpi.sub}</p>}
            </div>
          ))}
        </section>

        {/* Filter Tabs + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? item.pink
                        ? 'border-pink/60 bg-pink/15 text-pink shadow-[0_0_16px_-6px_rgba(255,46,147,0.55)]'
                        : 'border-pine/60 bg-pine/15 text-pine shadow-[0_0_16px_-6px_rgba(0,166,230,0.55)]'
                      : 'border-white/[0.08] bg-white/[0.03] text-ink-secondary hover:border-white/20 hover:text-ink'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="font-mono text-[10px] opacity-80">{item.count}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or file..."
              aria-label="Search report rows"
              className="w-full rounded-xl border border-white/[0.09] bg-[#0b0e14]/75 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted backdrop-blur-xl focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine-soft"
            />
          </div>
        </div>

        {/* Report Table */}
        <section className={`${GLASS_CARD} overflow-hidden`}>
          {loading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded-xl bg-white/[0.04]" />
              ))}
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-ink-muted">
                <UsersIcon className="h-5 w-5" />
              </span>
              <p className="text-sm font-medium text-ink">
                {rows.length === 0 ? 'No students joined yet' : 'No matching students in this view'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {rows.length === 0
                  ? 'Share the join code above so students can join and upload their .js files.'
                  : 'Try switching filters or clearing your search.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    <th className="px-5 py-3.5 font-medium">Student</th>
                    <th className="px-4 py-3.5 font-medium">Submission</th>
                    <th className="px-4 py-3.5 font-medium">Planted bug</th>
                    <th className="px-4 py-3.5 font-medium">Status</th>
                    <th className="px-4 py-3.5 font-medium">Score</th>
                    <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {visibleRows.map((row) => {
                    const ch = row.challenge;
                    const at = row.attempt;
                    const bugMeta = ch?.bugType ? BUG_TYPES[ch.bugType] : null;
                    const hasReport = Boolean(at?.unfairReason);
                    const isExpanded = expandedRow === row.student.id;

                    return (
                      <Fragment key={row.student.id}>
                        <tr className="transition-colors hover:bg-white/[0.025]">
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-ink">{row.student.name}</div>
                            <div className="text-xs text-ink-muted">{row.student.email}</div>
                          </td>

                          <td className="px-4 py-3.5">
                            {row.submission ? (
                              <div className="space-y-0.5">
                                <div className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-secondary">
                                  <FileCodeIcon className="h-3.5 w-3.5 text-pine" />
                                  {row.submission.fileName}
                                </div>
                                {ch?.functionName && (
                                  <div className="font-mono text-[11px] text-ink-muted">
                                    {ch.functionName}()
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-ink-muted">No upload yet</span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {ch ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${
                                      bugMeta?.group === 'Bug0'
                                        ? 'border-pink-border bg-pink-soft text-pink'
                                        : 'border-pine-border bg-pine-soft text-pine'
                                    }`}
                                  >
                                    {bugMeta?.shortLabel || ch.bugType}
                                  </span>
                                  {ch.usedFallback && (
                                    <span className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                                      fallback
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-ink-muted">
                                  line {ch.answerLine}
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-ink-muted">—</span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={row.resultStatus} />
                              {hasReport && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedRow(isExpanded ? null : row.student.id)
                                  }
                                  title="View student's unfair-bug report"
                                  className="inline-flex items-center gap-1 rounded border border-pink-border bg-pink-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-pink hover:brightness-110"
                                >
                                  <FlagIcon className="h-3 w-3" />
                                  Flagged
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            {at && at.status !== 'voided' ? (
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 font-mono text-sm font-semibold text-ink">
                                  {at.score}
                                </span>
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.08]">
                                  <div
                                    style={{ width: `${Math.min(100, Math.max(0, at.score))}%` }}
                                    className={`h-full rounded-full ${
                                      at.score >= 70 ? 'bg-pine' : 'bg-pink'
                                    }`}
                                  />
                                </div>
                              </div>
                            ) : (
                              <span className="font-mono text-xs text-ink-muted">—</span>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {row.submission && !ch && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGenTarget(row);
                                    setPreferredType('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-pine-border bg-pine-soft px-2.5 py-1 text-xs font-medium text-pine transition-colors hover:bg-pine hover:text-[#04070d]"
                                >
                                  <SlidersIcon className="h-3.5 w-3.5" />
                                  Pick bug
                                </button>
                              )}
                              {at && at.status !== 'voided' && (
                                <button
                                  type="button"
                                  onClick={() => setVoidTarget(row)}
                                  className="rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-pink/50 hover:text-pink"
                                >
                                  Void
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {hasReport && isExpanded && (
                          <tr className="bg-pink/[0.04]">
                            <td colSpan={6} className="px-5 py-3">
                              <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                                <div className="space-y-1">
                                  <span className="font-semibold text-pink">
                                    Student unfair-bug report:
                                  </span>
                                  <p className="text-ink-secondary">{at.unfairReason}</p>
                                </div>
                                <span className="font-mono text-[11px] text-ink-muted">
                                  Reported {formatDateTime(at.reportedAt)}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Void confirmation modal */}
      {voidTarget && (
        <ModalShell
          title="Void this attempt?"
          subtitle={`${voidTarget.student.name} — ${voidTarget.submission?.fileName || 'Submission'}`}
          onClose={() => setVoidTarget(null)}
        >
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-ink-secondary">
              Voiding marks this attempt as <span className="font-mono text-ink">voided</span> and
              excludes it from both the class average and the needs-viva list.
            </p>
            {voidTarget.attempt?.unfairReason && (
              <div className="rounded-xl border border-pink-border bg-pink-soft p-3 text-xs text-ink-secondary">
                <span className="font-semibold text-pink">Student note: </span>
                {voidTarget.attempt.unfairReason}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm text-ink-secondary hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={voiding}
                onClick={handleConfirmVoid}
                className="rounded-xl bg-pink px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {voiding ? 'Voiding...' : 'Confirm void'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Faculty preferred bug type modal */}
      {genTarget && (
        <ModalShell
          title="Generate bug challenge"
          subtitle={`Choose a specific bug type for ${genTarget.student.name}, or leave random.`}
          onClose={() => setGenTarget(null)}
        >
          <form onSubmit={handleGenerateChallenge} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-type" className="block text-sm font-medium text-ink">
                Preferred bug type
              </label>
              <select
                id="pref-type"
                value={preferredType}
                onChange={(e) => setPreferredType(e.target.value)}
                className="w-full rounded-xl border border-white/[0.12] bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
              >
                <option value="">Random (from assignment allowed types)</option>
                {BUG_TYPE_LIST.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.label} ({b.group})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGenTarget(null)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm text-ink-secondary hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generating}
                className="rounded-xl bg-pine px-4 py-2 text-sm font-semibold text-[#04070d] hover:bg-pine-hover disabled:opacity-60"
              >
                {generating ? 'Generating...' : 'Generate challenge'}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </main>
  );
}
