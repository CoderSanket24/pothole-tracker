import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, ApiClientError, resolveMediaUrl } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { SeverityBadge } from '../components/SeverityBadge';
import { StatusBadge } from '../components/StatusBadge';
import {
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  saveAuthSession,
} from '../lib/auth';
import {
  formatShortDate,
  REPORT_STATUS_OPTIONS,
  STATUS_META,
} from '../lib/format';
import type {
  AuthUserResponse,
  ReportStatus,
  ReportSummaryResponse,
} from '../types/api';

const ALLOWED_TRANSITIONS: Record<ReportStatus, { status: ReportStatus; label: string; style: string }[]> = {
  OPEN: [
    { status: 'VERIFIED', label: 'Verify', style: 'bg-indigo-600 text-white hover:bg-indigo-700' },
    { status: 'REJECTED', label: 'Reject', style: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100' },
  ],
  VERIFIED: [
    { status: 'IN_PROGRESS', label: 'Start Work', style: 'bg-amber-600 text-white hover:bg-amber-700' },
    { status: 'REJECTED', label: 'Reject', style: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100' },
  ],
  IN_PROGRESS: [
    { status: 'RESOLVED', label: 'Mark Resolved', style: 'bg-emerald-600 text-white hover:bg-emerald-700' },
    { status: 'REJECTED', label: 'Reject', style: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100' },
  ],
  RESOLVED: [],
  REJECTED: [],
};

export function AdminPage() {
  const [user, setUser] = useState<AuthUserResponse | null>(() => getStoredUser());
  const [checkingSession, setCheckingSession] = useState(() => Boolean(getAuthToken()));

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [reports, setReports] = useState<ReportSummaryResponse[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [search, setSearch] = useState('');

  const [pendingAction, setPendingAction] = useState<{
    report: ReportSummaryResponse;
    targetStatus: ReportStatus;
    label: string;
  } | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<ReportSummaryResponse | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    let cancelled = false;
    api
      .getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadReports = async () => {
    setLoadingReports(true);
    setError(null);
    try {
      const res = await api.listReports({
        status: statusFilter,
        search: search.trim(),
        sort: 'newest',
        page: 0,
        size: 50,
      });
      setReports(res.items);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void loadReports();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [user, statusFilter, search]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoggingIn(true);
    try {
      const res = await api.login(username.trim(), password);
      saveAuthSession(res);
      setUser(res.user);
      setPassword('');
    } catch (err) {
      setError(err);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
    setReports([]);
    setPendingAction(null);
    setConfirmDelete(null);
    setToast(null);
  };

  const handleAuthError = (err: unknown) => {
    if (err instanceof ApiClientError && err.status === 401) {
      handleLogout();
    }
    setError(err);
  };

  const handleConfirmTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;
    setBusyId(pendingAction.report.id);
    setError(null);
    setToast(null);
    try {
      const updated = await api.updateReportStatus(pendingAction.report.id, {
        status: pendingAction.targetStatus,
        note: transitionNote.trim() || undefined,
      });
      setReports((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...item, status: updated.status, updatedAt: updated.updatedAt, resolvedAt: updated.resolvedAt }
            : item,
        ),
      );
      setToast(`${updated.code} transitioned to ${STATUS_META[updated.status].label}.`);
      setPendingAction(null);
      setTransitionNote('');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRepairUpload = async (report: ReportSummaryResponse, file: File | undefined) => {
    if (!file) return;
    setBusyId(report.id);
    setError(null);
    setToast(null);
    try {
      await api.uploadRepairPhoto(report.id, file);
      setToast(`Uploaded after-repair photo for ${report.code}.`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (report: ReportSummaryResponse) => {
    setBusyId(report.id);
    setError(null);
    setToast(null);
    try {
      await api.deleteReport(report.id);
      setReports((prev) => prev.filter((item) => item.id !== report.id));
      setToast(`Deleted report ${report.code} and its stored images.`);
      setConfirmDelete(null);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyId(null);
    }
  };

  if (checkingSession) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white">
        <LoadingState label="Checking admin session..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold tracking-tight text-slate-900">
            Admin Triage Sign In
          </h1>
          <p className="mt-1 text-center text-xs text-slate-500">
            Sign in with the account configured in <code className="font-mono">backend/.env</code> to verify, resolve, or remove reports.
          </p>

          <div className="mt-4">
            <ErrorBanner error={error} onDismiss={() => setError(null)} />
          </div>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-username" className="mb-1 block text-xs font-medium text-slate-700">
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-xs font-medium text-slate-700">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Triage Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <strong className="font-mono text-slate-900">{user.username}</strong> ({user.role}). Server-side state machine enforces valid workflow transitions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {toast}
        </div>
      )}

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reports..."
            className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-9 text-sm outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              statusFilter === '' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All
          </button>
          {REPORT_STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                statusFilter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {STATUS_META[st].label}
            </button>
          ))}
        </div>
      </div>

      {loadingReports ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <LoadingState label="Loading reports queue..." />
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">
          No reports in this queue.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const nextSteps = ALLOWED_TRANSITIONS[report.status];
            const isBusy = busyId === report.id;

            return (
              <div
                key={report.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center"
              >
                <Link to={`/reports/${report.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
                  <img
                    src={resolveMediaUrl(report.annotatedImageUrl)}
                    alt={report.code}
                    className="h-16 w-24 shrink-0 rounded-lg border border-slate-200 bg-slate-900 object-cover"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">{report.code}</span>
                      <StatusBadge status={report.status} />
                      <SeverityBadge severity={report.severity} score={report.severityScore} />
                    </div>
                    <p className="truncate text-xs text-slate-700">
                      {report.title || report.landmark || 'Untitled inspection'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {report.areaName || 'Unpinned'} · {report.potholeCount} pothole{report.potholeCount === 1 ? '' : 's'} · {report.upvotes} vote{report.upvotes === 1 ? '' : 's'} · {formatShortDate(report.createdAt)}
                    </p>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  {nextSteps.map((step) => (
                    <button
                      key={step.status}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setPendingAction({ report, targetStatus: step.status, label: step.label });
                        setTransitionNote('');
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${step.style}`}
                    >
                      {step.label}
                    </button>
                  ))}

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" />
                    Repair Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isBusy}
                      className="hidden"
                      onChange={(e) => {
                        void handleRepairUpload(report, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmDelete(report)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                    aria-label={`Delete ${report.code}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Status transition modal */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmTransition}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pendingAction.label} — {pendingAction.report.code}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Transition from <strong>{STATUS_META[pendingAction.report.status].label}</strong> to{' '}
                <strong>{STATUS_META[pendingAction.targetStatus].label}</strong>. Recorded permanently in status history.
              </p>
            </div>

            <div>
              <label htmlFor="transition-note" className="mb-1 block text-xs font-medium text-slate-700">
                Audit Note <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="transition-note"
                rows={3}
                maxLength={1000}
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder="e.g. Dispatched ward road crew; scheduled patching."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === pendingAction.report.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {busyId === pendingAction.report.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Transition
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              Delete {confirmDelete.code}?
            </h2>
            <p className="text-xs text-slate-600">
              This permanently removes the report, its detections, status history, upvotes, and stored images.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={() => void handleDelete(confirmDelete)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId === confirmDelete.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
