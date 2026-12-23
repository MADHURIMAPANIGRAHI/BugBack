import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  BUG0_TYPES,
  BUG_TYPES,
  BUG_TYPE_KEYS,
  BUG_TYPE_LIST,
  COLLEGE_JS_TYPES,
  DEFAULT_ALLOWED_BUG_TYPES,
} from '../../constants/bugTypes';
import {
  AlertIcon,
  ArrowRightIcon,
  BarChartIcon,
  CheckIcon,
  CopyIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
  SlidersIcon,
  UsersIcon,
  XIcon,
} from '../../components/Icons';

const GLASS_CARD =
  'rounded-2xl border border-white/[0.08] bg-[#0b0e14]/70 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-200';

function formatShortDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function BugTypeSelector({ selected, onChange }) {
  const toggle = (key) => {
    if (selected.includes(key)) {
      onChange(selected.filter((k) => k !== key));
    } else {
      onChange([...selected, key]);
    }
  };

  const renderGroup = (title, accentClass, badgeClass, items) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className={`text-xs font-semibold uppercase tracking-wider ${accentClass}`}>
          {title}
        </span>
        <span className="font-mono text-[11px] text-ink-muted">
          {items.filter((i) => selected.includes(i.key)).length}/{items.length} active
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => {
          const active = selected.includes(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => toggle(item.key)}
              aria-pressed={active}
              className={`group flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 ${
                active
                  ? 'border-pine/55 bg-pine/10 shadow-[0_0_20px_-8px_rgba(0,166,230,0.45)]'
                  : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      active
                        ? 'border-pine bg-pine text-[#04070d]'
                        : 'border-white/20 bg-transparent group-hover:border-white/40'
                    }`}
                  >
                    {active && <CheckIcon className="h-3 w-3" strokeWidth="2.6" />}
                  </span>
                  {item.shortLabel}
                </span>
                {item.popular && (
                  <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${badgeClass}`}>
                    Popular
                  </span>
                )}
              </div>
              <p className="mt-1 pl-6 text-xs leading-snug text-ink-muted">{item.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange([...BUG_TYPE_KEYS])}
          className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-pine/50 hover:text-ink"
        >
          Select all
        </button>
        <button
          type="button"
          onClick={() => onChange(BUG0_TYPES.map((t) => t.key))}
          className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-pink/50 hover:text-ink"
        >
          Bug0 only
        </button>
        <button
          type="button"
          onClick={() => onChange(['syntax'])}
          className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-pine/50 hover:text-ink"
        >
          Syntax only
        </button>
        <button
          type="button"
          onClick={() => onChange([])}
          className="rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-danger/50 hover:text-danger"
        >
          Clear
        </button>
      </div>

      {renderGroup(
        'Bug0 Categories',
        'text-pink',
        'border-pink-border bg-pink-soft text-pink',
        BUG0_TYPES
      )}
      {renderGroup(
        'College JS Lab Bugs',
        'text-pine',
        'border-pine-border bg-pine-soft text-pine',
        COLLEGE_JS_TYPES
      )}
    </div>
  );
}

function GlassModal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-reveal flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0d13]/95 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-20px_rgba(0,166,230,0.4)] backdrop-blur-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-ink-muted transition-colors hover:border-white/20 hover:text-ink"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function FacultyDashboard() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [allowedBugTypes, setAllowedBugTypes] = useState(DEFAULT_ALLOWED_BUG_TYPES);
  const [allowFallback, setAllowFallback] = useState(true);
  const [questionCount, setQuestionCount] = useState(1);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit bug types modal state
  const [editing, setEditing] = useState(null);
  const [editBugTypes, setEditBugTypes] = useState([]);
  const [editFallback, setEditFallback] = useState(true);
  const [editQuestionCount, setEditQuestionCount] = useState(1);
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadAssignments = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/assignments', { signal });
      setAssignments(Array.isArray(data?.assignments) ? data.assignments : []);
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

  const stats = useMemo(() => {
    const totalStudents = assignments.reduce((sum, a) => sum + (a.studentCount || 0), 0);
    const activeFallback = assignments.filter((a) => a.allowFallback).length;
    const uniqueTypes = new Set();
    const counts = {};
    BUG_TYPE_KEYS.forEach((k) => {
      counts[k] = 0;
    });
    assignments.forEach((a) => {
      (a.allowedBugTypes || []).forEach((k) => {
        uniqueTypes.add(k);
        if (counts[k] !== undefined) counts[k] += 1;
      });
    });
    return {
      totalAssignments: assignments.length,
      totalStudents,
      uniqueTypesCount: uniqueTypes.size,
      activeFallback,
      bugCounts: counts,
    };
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q) ||
        (a.joinCode || '').toLowerCase().includes(q)
    );
  }, [assignments, search]);

  async function handleCopyCode(assignment) {
    try {
      await navigator.clipboard.writeText(assignment.joinCode);
      setCopiedId(assignment.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === assignment.id ? null : prev));
      }, 1800);
    } catch {
      // Fallback if clipboard API is restricted
      window.prompt('Copy join code:', assignment.joinCode);
    }
  }

  function resetCreateForm() {
    setTitle('');
    setDescription('');
    setAllowedBugTypes(DEFAULT_ALLOWED_BUG_TYPES);
    setAllowFallback(true);
    setQuestionCount(1);
    setCreateError('');
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateError('');
    if (title.trim().length < 2) {
      setCreateError('Please enter an assignment title (at least 2 characters).');
      return;
    }
    if (allowedBugTypes.length === 0) {
      setCreateError('Select at least one bug type for this assignment.');
      return;
    }

    setCreating(true);
    try {
      const data = await apiRequest('/assignments', {
        method: 'POST',
        body: {
          title: title.trim(),
          description: description.trim(),
          allowedBugTypes,
          allowFallback,
          questionCount: Math.min(10, Math.max(1, Number(questionCount) || 1)),
        },
      });
      setAssignments((prev) => [data.assignment, ...prev]);
      setCreateOpen(false);
      resetCreateForm();
    } catch (err) {
      setCreateError(err.message || 'Could not create assignment.');
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(assignment) {
    setEditing(assignment);
    setEditBugTypes([...(assignment.allowedBugTypes || [])]);
    setEditFallback(Boolean(assignment.allowFallback));
    setEditQuestionCount(assignment.questionCount || 1);
    setEditError('');
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editing) return;
    setEditError('');
    if (editBugTypes.length === 0) {
      setEditError('Select at least one bug type.');
      return;
    }

    setSavingEdit(true);
    try {
      const data = await apiRequest(`/assignments/${editing.id}/bug-types`, {
        method: 'PATCH',
        body: {
          allowedBugTypes: editBugTypes,
          allowFallback: editFallback,
          questionCount: Math.min(10, Math.max(1, Number(editQuestionCount) || 1)),
        },
      });
      setAssignments((prev) =>
        prev.map((item) => (item.id === editing.id ? data.assignment : item))
      );
      setEditing(null);
    } catch (err) {
      setEditError(err.message || 'Could not update bug types.');
    } finally {
      setSavingEdit(false);
    }
  }

  const maxCount = Math.max(1, ...Object.values(stats.bugCounts));

  return (
    <main className="relative min-h-screen overflow-hidden bg-paper pt-[76px]">
      {/* Subtle atmospheric cerulean + pink glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-[12%] h-[380px] w-[480px] rounded-full bg-pine/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] top-[24%] h-[300px] w-[360px] rounded-full bg-pink/[0.07] blur-[130px]"
      />

      <div className="relative z-10 mx-auto max-w-[1400px] space-y-8 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* Top header bar */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Faculty Console
            </h1>
            <p className="text-sm text-ink-muted sm:text-[15px]">
              Welcome back, <span className="text-ink-secondary">{user?.name || 'Faculty'}</span>.
              Manage assignments, bug categories, and class join codes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-pine px-5 py-2.5 text-sm font-semibold text-[#04070d] shadow-[0_0_24px_-4px_rgba(0,166,230,0.6)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-pine-hover hover:shadow-[0_0_32px_-2px_rgba(0,166,230,0.75)]"
          >
            <PlusIcon className="h-4 w-4" strokeWidth="2.4" />
            New assignment
          </button>
        </header>

        {/* Glassmorphism KPI Analytics Strip */}
        <section
          aria-label="Dashboard summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              label: 'Assignments',
              value: loading ? '—' : stats.totalAssignments,
              sub: 'Active class rooms',
              icon: LayersIcon,
              tone: 'pine',
            },
            {
              label: 'Enrolled students',
              value: loading ? '—' : stats.totalStudents,
              sub: 'Across all assignments',
              icon: UsersIcon,
              tone: 'pine',
            },
            {
              label: 'Bug types in use',
              value: loading ? '—' : `${stats.uniqueTypesCount}/${BUG_TYPE_KEYS.length}`,
              sub: 'Bug0 & College JS rules',
              icon: SlidersIcon,
              tone: 'pink',
            },
            {
              label: 'Fallback enabled',
              value: loading ? '—' : stats.activeFallback,
              sub: 'Auto-fallback if no match',
              icon: BarChartIcon,
              tone: 'pine',
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            const isPink = kpi.tone === 'pink';
            return (
              <div
                key={kpi.label}
                className={`${GLASS_CARD} group relative overflow-hidden p-5 hover:-translate-y-0.5 hover:border-white/[0.16]`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${
                    isPink ? 'bg-pink/20' : 'bg-pine/20'
                  }`}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
                    {loading ? (
                      <div className="skeleton h-9 w-16 rounded-lg" aria-busy="true" />
                    ) : (
                      <p className="font-mono text-3xl font-semibold tracking-tight text-ink">
                        {kpi.value}
                      </p>
                    )}
                    <p className="text-xs text-ink-muted">{kpi.sub}</p>
                  </div>
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                      isPink
                        ? 'border-pink-border bg-pink-soft text-pink shadow-[0_0_18px_-6px_rgba(255,16,168,0.5)]'
                        : 'border-pine-border bg-pine-soft text-pine shadow-[0_0_18px_-6px_rgba(0,166,230,0.5)]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
              </div>
            );
          })}
        </section>

        {/* Main 2-column dashboard workspace: Assignments + Live Bug Coverage Analytics */}
        <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          {/* Left: Assignments panel */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                Your assignments
                {!loading && (
                  <span className="ml-2 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-xs font-normal text-ink-muted">
                    {filtered.length}
                  </span>
                )}
              </h2>

              <div className="relative w-full sm:w-64">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title or code..."
                  aria-label="Search assignments"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#0b0e14]/75 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted backdrop-blur-xl transition-colors focus:border-pine/60 focus:outline-none focus:ring-2 focus:ring-pine-soft"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger-border bg-danger-soft px-4 py-3.5 text-sm text-danger backdrop-blur-xl"
              >
                <span className="flex items-center gap-2">
                  <AlertIcon className="h-4 w-4 shrink-0" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => loadAssignments()}
                  className="rounded-lg border border-danger-border bg-black/30 px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-black/50"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid gap-4" aria-busy="true" aria-label="Loading assignments">
                {[1, 2, 3].map((n) => (
                  <div key={n} className={`${GLASS_CARD} p-5`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2.5">
                        <div className="skeleton h-5 w-2/5 rounded-md" />
                        <div className="skeleton h-3.5 w-3/4 rounded-md" />
                      </div>
                      <div className="skeleton h-9 w-28 shrink-0 rounded-xl" />
                    </div>
                    <div className="mt-5 flex gap-2">
                      <div className="skeleton h-5 w-16 rounded-md" />
                      <div className="skeleton h-5 w-20 rounded-md" />
                      <div className="skeleton h-5 w-14 rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className={`${GLASS_CARD} flex flex-col items-center px-6 py-14 text-center`}>
                <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-pine-border bg-pine-soft text-pine shadow-[0_0_24px_-6px_rgba(0,166,230,0.45)]">
                  <LayersIcon className="h-6 w-6" />
                </span>
                <h3 className="text-base font-semibold text-ink">
                  {assignments.length === 0 ? 'No assignments yet' : 'No matching assignments'}
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-ink-muted">
                  {assignments.length === 0
                    ? 'Create your first assignment to generate a shareable join code and configure bug types.'
                    : 'Try searching by a different title or join code.'}
                </p>
                {assignments.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      resetCreateForm();
                      setCreateOpen(true);
                    }}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-pine px-4 py-2 text-sm font-semibold text-[#04070d] shadow-[0_0_20px_-4px_rgba(0,166,230,0.55)] transition-all hover:bg-pine-hover"
                  >
                    <PlusIcon className="h-4 w-4" strokeWidth="2.4" />
                    Create assignment
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {filtered.map((item) => {
                  const isCopied = copiedId === item.id;
                  const typeList = item.allowedBugTypes || [];
                  return (
                    <article
                      key={item.id}
                      className={`${GLASS_CARD} group p-5 hover:-translate-y-0.5 hover:border-pine/35 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_-24px_rgba(0,166,230,0.45)]`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="truncate text-lg font-semibold tracking-tight text-ink">
                              {item.title}
                            </h3>
                            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                              {item.studentCount || 0}{' '}
                              {item.studentCount === 1 ? 'student' : 'students'}
                            </span>
                            <span className="rounded-md border border-pine-border bg-pine-soft px-2 py-0.5 font-mono text-[11px] text-pine">
                              {item.questionCount || 1}{' '}
                              {(item.questionCount || 1) === 1 ? 'question' : 'questions'}
                            </span>
                          </div>
                          {item.description ? (
                            <p className="line-clamp-2 text-sm text-ink-muted">
                              {item.description}
                            </p>
                          ) : (
                            <p className="text-sm text-ink-muted/70">No description added.</p>
                          )}
                        </div>

                        {/* One-click copy join code badge */}
                        <button
                          type="button"
                          onClick={() => handleCopyCode(item)}
                          title="Click to copy join code"
                          className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold tracking-wider transition-all duration-150 ${
                            isCopied
                              ? 'border-pine/60 bg-pine/15 text-pine shadow-[0_0_20px_-6px_rgba(0,166,230,0.6)]'
                              : 'border-white/[0.12] bg-white/[0.04] text-ink hover:border-pine/50 hover:bg-pine/10 hover:text-pine'
                          }`}
                        >
                          <span>{isCopied ? 'COPIED' : item.joinCode}</span>
                          {isCopied ? (
                            <CheckIcon className="h-3.5 w-3.5" />
                          ) : (
                            <CopyIcon className="h-3.5 w-3.5 text-ink-muted" />
                          )}
                        </button>
                      </div>

                      {/* Bug type chips */}
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {typeList.slice(0, 5).map((key) => {
                          const meta = BUG_TYPES[key];
                          const isBug0 = meta?.group === 'Bug0';
                          return (
                            <span
                              key={key}
                              className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                                isBug0
                                  ? 'border-pink-border bg-pink-soft text-pink'
                                  : 'border-pine-border bg-pine-soft text-pine'
                              }`}
                            >
                              {meta?.shortLabel || key}
                            </span>
                          );
                        })}
                        {typeList.length > 5 && (
                          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                            +{typeList.length - 5} more
                          </span>
                        )}
                      </div>

                      {/* Footer row */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5 text-xs">
                        <span className="text-ink-muted">
                          Created {formatShortDate(item.createdAt)} ·{' '}
                          {item.allowFallback ? 'Fallback on' : 'Strict types'}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 font-medium text-ink-secondary transition-colors hover:border-white/20 hover:text-ink"
                          >
                            <SlidersIcon className="h-3.5 w-3.5" />
                            Bug types
                          </button>
                          <Link
                            to={`/faculty/assignments/${item.id}/report`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-pine-border bg-pine-soft px-3 py-1.5 font-medium text-pine transition-all hover:bg-pine hover:text-[#04070d]"
                          >
                            View report
                            <ArrowRightIcon className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Live Bug Category Analytics Glass Panel */}
          <aside className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight text-ink">Bug type coverage</h2>

            <div className={`${GLASS_CARD} space-y-5 p-5`}>
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span>Enabled across your assignments</span>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-pink" />
                    Bug0
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-pine" />
                    College JS
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {BUG_TYPE_LIST.map((bug) => {
                  const count = stats.bugCounts[bug.key] || 0;
                  const pct = assignments.length === 0 ? 0 : Math.round((count / maxCount) * 100);
                  const isBug0 = bug.group === 'Bug0';
                  return (
                    <div key={bug.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-secondary">{bug.shortLabel}</span>
                        <span className="font-mono text-ink-muted">
                          {count}/{assignments.length || 0}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${
                            isBug0
                              ? 'bg-gradient-to-r from-pink/80 to-pink shadow-[0_0_12px_rgba(255,16,168,0.5)]'
                              : 'bg-gradient-to-r from-pine/80 to-pine shadow-[0_0_12px_rgba(0,166,230,0.5)]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-ink-muted">
                Students only see their own mutated code — allowed bug types and join codes stay
                hidden on the server.
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Create Assignment Modal */}
      {createOpen && (
        <GlassModal
          title="Create assignment"
          subtitle="Pick allowed bug types. BugBack will generate a unique 8-character join code."
          onClose={() => setCreateOpen(false)}
        >
          <form onSubmit={handleCreateSubmit} className="space-y-5">
            {createError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="asgn-title" className="block text-sm font-medium text-ink">
                Assignment title
              </label>
              <input
                id="asgn-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. DSA Lab 3 — Arrays & Loops"
                className="w-full rounded-xl border border-white/[0.12] bg-surface/80 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="asgn-desc" className="block text-sm font-medium text-ink">
                Description <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <textarea
                id="asgn-desc"
                rows={2}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Instructions for students before they upload their .js file."
                className="w-full resize-none rounded-xl border border-white/[0.12] bg-surface/80 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="asgn-questions" className="text-sm font-medium text-ink">
                  Questions per challenge
                </label>
                <span className="font-mono text-xs text-pine">{questionCount} / 10</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="asgn-questions"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#00a6e6]"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  aria-label="Questions per challenge count"
                  value={questionCount}
                  onChange={(e) =>
                    setQuestionCount(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-16 rounded-lg border border-white/[0.12] bg-surface/80 px-2.5 py-1.5 text-center font-mono text-sm text-ink focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
                />
              </div>
              <p className="text-xs text-ink-muted">
                Plants up to {questionCount} unique {questionCount === 1 ? 'bug' : 'bugs'} from each
                student&apos;s file (capped automatically if the file has fewer eligible spots).
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink">Allowed bug types</span>
              <BugTypeSelector selected={allowedBugTypes} onChange={setAllowedBugTypes} />
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition-colors hover:border-white/[0.15]">
              <input
                type="checkbox"
                checked={allowFallback}
                onChange={(e) => setAllowFallback(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#00a6e6]"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-ink">
                  Allow fallback bug type
                </span>
                <span className="block text-xs text-ink-muted">
                  If a student&apos;s file has no match for your selected types, fall back to any
                  supported mutation instead of blocking them.
                </span>
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:border-white/20 hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-pine px-5 py-2 text-sm font-semibold text-[#04070d] shadow-[0_0_20px_-4px_rgba(0,166,230,0.55)] transition-all hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Create assignment'}
              </button>
            </div>
          </form>
        </GlassModal>
      )}

      {/* Edit Bug Types Modal */}
      {editing && (
        <GlassModal
          title={`Bug types — ${editing.title}`}
          subtitle="Changes apply to newly generated challenges for this assignment."
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleSaveEdit} className="space-y-5">
            {editError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="edit-questions" className="text-sm font-medium text-ink">
                  Questions per challenge
                </label>
                <span className="font-mono text-xs text-pine">{editQuestionCount} / 10</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  id="edit-questions"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={editQuestionCount}
                  onChange={(e) => setEditQuestionCount(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#00a6e6]"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  aria-label="Edit questions per challenge count"
                  value={editQuestionCount}
                  onChange={(e) =>
                    setEditQuestionCount(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-16 rounded-lg border border-white/[0.12] bg-surface/80 px-2.5 py-1.5 text-center font-mono text-sm text-ink focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine-soft"
                />
              </div>
            </div>

            <BugTypeSelector selected={editBugTypes} onChange={setEditBugTypes} />

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 transition-colors hover:border-white/[0.15]">
              <input
                type="checkbox"
                checked={editFallback}
                onChange={(e) => setEditFallback(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#00a6e6]"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-ink">
                  Allow fallback bug type
                </span>
                <span className="block text-xs text-ink-muted">
                  Use another supported mutation if a student&apos;s code doesn&apos;t match these
                  types.
                </span>
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:border-white/20 hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-pine px-5 py-2 text-sm font-semibold text-[#04070d] shadow-[0_0_20px_-4px_rgba(0,166,230,0.55)] transition-all hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingEdit ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </GlassModal>
      )}
    </main>
  );
}
