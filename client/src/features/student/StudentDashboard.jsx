import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { UploadCode } from './UploadCode';
import {
  AlertIcon,
  ArrowRightIcon,
  ClockIcon,
  FileCodeIcon,
  LayersIcon,
  PlusIcon,
} from '../../components/Icons';

const GLASS_CARD =
  'rounded-2xl border border-white/[0.08] bg-[#0b0e14]/70 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-200';

const STATUS_BADGES = {
  correct: 'border-pine-border bg-pine-soft text-pine',
  wrong: 'border-pink-border bg-pink-soft text-pink',
  skipped: 'border-pink-border bg-pink-soft text-pink',
  timed_out: 'border-pink-border bg-pink-soft text-pink',
  voided: 'border-white/[0.14] bg-white/[0.06] text-ink-muted line-through',
};

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Join assignment bar
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  // Active assignment submissions
  const [submissions, setSubmissions] = useState([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsError, setSubsError] = useState('');
  const [generatingSubId, setGeneratingSubId] = useState(null);
  const [showNewUpload, setShowNewUpload] = useState(false);

  const loadAssignments = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/assignments', { signal });
      const list = Array.isArray(data?.assignments) ? data.assignments : [];
      setAssignments(list);
      setSelectedId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Could not load assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAssignments(controller.signal);
    return () => controller.abort();
  }, [loadAssignments]);

  const loadSubmissions = useCallback(async (assignmentId, signal) => {
    if (!assignmentId) {
      setSubmissions([]);
      return;
    }
    setSubsLoading(true);
    setSubsError('');
    try {
      const data = await apiRequest(`/assignments/${assignmentId}/submissions/me`, { signal });
      setSubmissions(Array.isArray(data?.submissions) ? data.submissions : []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setSubsError(err.message || 'Could not load your submissions.');
    } finally {
      setSubsLoading(false);
    }
  }, []);

  useEffect(() => {
    setShowNewUpload(false);
    const controller = new AbortController();
    loadSubmissions(selectedId, controller.signal);
    return () => controller.abort();
  }, [selectedId, loadSubmissions]);

  async function handleJoin(e) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) {
      setJoinError('Enter the join code from your instructor.');
      return;
    }
    setJoinError('');
    setJoining(true);
    try {
      const data = await apiRequest('/assignments/join', {
        method: 'POST',
        body: { joinCode: cleaned },
      });
      setJoinCode('');
      const joined = data.assignment;
      setAssignments((prev) =>
        prev.some((a) => a.id === joined.id) ? prev : [joined, ...prev]
      );
      setSelectedId(joined.id);
    } catch (err) {
      setJoinError(err.message || 'Could not join assignment.');
    } finally {
      setJoining(false);
    }
  }

  async function handleStartOrGenerate(sub) {
    if (sub.challengeId) {
      navigate(`/challenges/${sub.challengeId}`);
      return;
    }
    setSubsError('');
    setGeneratingSubId(sub.id);
    try {
      const data = await apiRequest(`/submissions/${sub.id}/challenges`, {
        method: 'POST',
        body: {},
      });
      navigate(`/challenges/${data.challenge.id}`);
    } catch (err) {
      setSubsError(err.message || 'Could not generate challenge for this file.');
    } finally {
      setGeneratingSubId(null);
    }
  }

  const activeAssignment = assignments.find((a) => a.id === selectedId) || null;

  const stats = useMemo(() => {
    const graded = submissions.filter((s) => s.attempt && s.attempt.status !== 'voided');
    const avg =
      graded.length > 0
        ? Math.round(graded.reduce((sum, s) => sum + s.attempt.score, 0) / graded.length)
        : null;
    return {
      joined: assignments.length,
      uploads: submissions.length,
      completed: graded.length,
      avgScore: avg,
    };
  }, [assignments, submissions]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-paper pt-[76px]">
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-[14%] h-[360px] w-[460px] rounded-full bg-pine/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] top-[28%] h-[280px] w-[340px] rounded-full bg-pink/[0.06] blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-[1400px] space-y-8 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* Header + Join Assignment Form */}
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Student Workspace
            </h1>
            <p className="text-sm text-ink-muted sm:text-[15px]">
              Welcome back, <span className="text-ink-secondary">{user?.name || 'Student'}</span>.
              Join an assignment, upload a <span className="font-mono text-pine">.js</span> file,
              and complete your 3-minute spot check.
            </p>
          </div>

          <form onSubmit={handleJoin} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="space-y-1">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  if (joinError) setJoinError('');
                }}
                maxLength={12}
                placeholder="JOIN CODE"
                aria-label="Assignment join code"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0b0e14]/80 px-4 py-2.5 font-mono text-sm tracking-widest text-ink placeholder:tracking-normal placeholder:text-ink-muted backdrop-blur-xl focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft sm:w-48"
              />
              {joinError && <p className="text-xs text-danger">{joinError}</p>}
            </div>
            <button
              type="submit"
              disabled={joining}
              className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-pine px-5 text-sm font-semibold text-[#04070d] shadow-[0_0_22px_-6px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:opacity-60"
            >
              <PlusIcon className="h-4 w-4" strokeWidth="2.4" />
              {joining ? 'Joining...' : 'Join class'}
            </button>
          </form>
        </header>

        {/* Glass KPI Summary Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Joined assignments', value: stats.joined, isLoading: loading, tone: 'pine' },
            { label: 'Uploads (selected)', value: stats.uploads, isLoading: subsLoading, tone: 'neutral' },
            { label: 'Completed checks', value: stats.completed, isLoading: subsLoading, tone: 'pine' },
            {
              label: 'Average score',
              value: stats.avgScore !== null ? `${stats.avgScore}` : '—',
              isLoading: loading || subsLoading,
              tone: stats.avgScore !== null && stats.avgScore < 70 ? 'pink' : 'pine',
            },
          ].map((kpi) => (
            <div key={kpi.label} className={`${GLASS_CARD} p-5 hover:border-white/[0.15]`}>
              <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
              {kpi.isLoading ? (
                <div className="skeleton mt-2.5 h-9 w-16 rounded-lg" aria-busy="true" />
              ) : (
                <p
                  className={`mt-2 font-mono text-3xl font-semibold tracking-tight ${
                    kpi.tone === 'pink'
                      ? 'text-pink'
                      : kpi.tone === 'pine'
                        ? 'text-pine'
                        : 'text-ink'
                  }`}
                >
                  {kpi.value}
                </p>
              )}
            </div>
          ))}
        </section>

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
              onClick={() => loadAssignments()}
              className="rounded-lg border border-danger-border bg-black/30 px-3 py-1 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main 2-column workspace */}
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Left: Joined assignments list */}
          <aside className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
              Your classes
            </h2>

            {loading ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading classes">
                {[1, 2].map((n) => (
                  <div key={n} className={`${GLASS_CARD} space-y-2 p-4`}>
                    <div className="skeleton h-4 w-2/3 rounded-md" />
                    <div className="skeleton h-3 w-1/2 rounded-md" />
                  </div>
                ))}
              </div>
            ) : assignments.length === 0 ? (
              <div className={`${GLASS_CARD} p-6 text-center`}>
                <span className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-pine-border bg-pine-soft text-pine">
                  <LayersIcon className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-ink">No classes joined yet</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Enter the join code shared by your faculty above to get started.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {assignments.map((item) => {
                  const isActive = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-2xl border p-4 text-left backdrop-blur-xl transition-all duration-200 ${
                        isActive
                          ? 'border-pine/55 bg-pine/10 shadow-[0_0_24px_-10px_rgba(0,166,230,0.55)]'
                          : 'border-white/[0.08] bg-[#0b0e14]/70 hover:border-white/[0.16] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-ink">{item.title}</span>
                        <span className="shrink-0 font-mono text-[11px] text-pine">
                          {item.questionCount || 1}Q
                        </span>
                      </div>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                          {item.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right: Upload + Submissions workspace */}
          <section className="space-y-5">
            {activeAssignment ? (
              <>
                <div className={`${GLASS_CARD} space-y-5 p-6`}>
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight text-ink">
                      {activeAssignment.title}
                    </h2>
                    {activeAssignment.description && (
                      <p className="mt-1 text-sm text-ink-muted">{activeAssignment.description}</p>
                    )}
                  </div>

                  {subsLoading ? (
                    <div className="skeleton h-24 rounded-2xl" aria-busy="true" />
                  ) : submissions.length > 0 && !showNewUpload ? (
                    (() => {
                      const hasRetakeReady = submissions.some(
                        (s) => Boolean(s.retakeAllowed) && !s.challengeId && !s.attempt
                      );
                      const hasUngenerated = submissions.some((s) => !s.challengeId && !s.attempt);
                      const hasLive = submissions.some((s) => !s.attempt);
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine-border bg-pine-soft/60 px-5 py-4">
                          <div className="space-y-0.5">
                            <p className="text-sm font-medium text-pine">
                              {hasRetakeReady
                                ? 'Retake enabled by your instructor'
                                : hasUngenerated
                                  ? 'File uploaded — upload locked'
                                  : hasLive
                                    ? 'Challenge in progress — upload locked'
                                    : 'Submission completed — upload locked'}
                            </p>
                            <p className="text-xs text-ink-secondary">
                              {hasRetakeReady
                                ? 'Click Generate challenge below to reuse the same file, or upload/paste new code.'
                                : hasUngenerated
                                  ? 'Click Generate challenge below to start your questions (3 min each).'
                                  : hasLive
                                    ? 'Continue your pending questions below. Each question has its own 3-minute timer.'
                                    : 'You have already submitted for this assignment. Wait for your instructor if you need a retake.'}
                            </p>
                          </div>
                          {hasRetakeReady && (
                            <button
                              type="button"
                              onClick={() => setShowNewUpload(true)}
                              className="shrink-0 rounded-xl border border-pine/50 bg-black/30 px-3.5 py-2 text-xs font-medium text-pine transition-colors hover:bg-pine hover:text-[#04070d]"
                            >
                              Upload / paste new code
                            </button>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-3">
                      {showNewUpload && (
                        <div className="flex items-center justify-between text-xs text-ink-muted">
                          <span>Uploading a new file for your retake.</span>
                          <button
                            type="button"
                            onClick={() => setShowNewUpload(false)}
                            className="font-medium text-pine hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      <UploadCode
                        assignmentId={activeAssignment.id}
                        onUploaded={async (uploaded) => {
                          setShowNewUpload(false);
                          if (uploaded?.id) {
                            await handleStartOrGenerate(uploaded);
                          }
                          loadSubmissions(activeAssignment.id);
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className={`${GLASS_CARD} space-y-4 p-6`}>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink">Your submissions</h3>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                      <ClockIcon className="h-3.5 w-3.5 text-pine" />
                      3 min per challenge
                    </span>
                  </div>

                  {subsError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
                    >
                      <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{subsError}</span>
                    </div>
                  )}

                  {subsLoading ? (
                    <div className="space-y-2.5" aria-busy="true" aria-label="Loading submissions">
                      {[1, 2].map((n) => (
                        <div key={n} className="skeleton h-16 rounded-xl" />
                      ))}
                    </div>
                  ) : submissions.length === 0 ? (
                    <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-8 text-center text-sm text-ink-muted">
                      No uploads for this assignment yet. Drop a <span className="font-mono">.js</span>{' '}
                      file above to begin.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/[0.07]">
                      {submissions.map((sub) => {
                        const attempt = sub.attempt;
                        const isBusy = generatingSubId === sub.id;

                        return (
                          <div
                            key={sub.id}
                            className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <FileCodeIcon className="h-4 w-4 shrink-0 text-pine" />
                                <span className="truncate font-mono text-sm text-ink">
                                  {sub.fileName}
                                </span>
                                {attempt && (
                                  <span
                                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                                      STATUS_BADGES[attempt.status] ||
                                      'border-white/[0.1] text-ink-muted'
                                    }`}
                                  >
                                    {attempt.status === 'voided'
                                      ? 'cancelled'
                                      : attempt.status.replace('_', ' ')}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-ink-muted">
                                Uploaded {formatDate(sub.createdAt)}
                                {(sub.questionCount || 1) > 1 &&
                                  ` · ${sub.completedCount || 0}/${sub.questionCount} questions done`}
                                {sub.challengeStarted && !attempt && ' · In progress'}
                              </p>
                            </div>

                            {attempt ? (
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-sm font-semibold text-ink">
                                  {attempt.status === 'voided' ? 'Cancelled' : `${attempt.score} / 100`}
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleStartOrGenerate(sub)}
                                className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl bg-pine px-4 py-2 text-xs font-semibold text-[#04070d] shadow-[0_0_18px_-6px_rgba(0,166,230,0.6)] transition-all hover:bg-pine-hover disabled:opacity-60"
                              >
                                {isBusy
                                  ? 'Preparing...'
                                  : sub.challengeStarted
                                    ? 'Resume challenge'
                                    : sub.challengeId
                                      ? 'Start challenge'
                                      : 'Generate challenge'}
                                <ArrowRightIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className={`${GLASS_CARD} flex min-h-[300px] flex-col items-center justify-center p-10 text-center`}>
                <p className="text-base font-medium text-ink">Select or join an assignment</p>
                <p className="mt-1.5 max-w-sm text-sm text-ink-muted">
                  Once you join a class using your faculty&apos;s join code, you can upload your{' '}
                  <span className="font-mono">.js</span> file and start your 3-minute bug challenge.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
