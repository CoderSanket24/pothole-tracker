import { useEffect, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { api } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { MapView } from '../components/MapView';
import { ReportDrawer } from '../components/ReportDrawer';
import {
  REPORT_STATUS_OPTIONS,
  SEVERITY_META,
  SEVERITY_OPTIONS,
  STATUS_META,
} from '../lib/format';
import type { ReportStatus, ReportSummaryResponse, SeverityLevel } from '../types/api';

export function MapPage() {
  const [reports, setReports] = useState<ReportSummaryResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [severity, setSeverity] = useState<SeverityLevel | ''>('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ReportSummaryResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.listReports({
          status,
          severity,
          search: search.trim(),
          sort: 'newest',
          page: 0,
          size: 100,
        });
        if (cancelled) return;
        setReports(res.items);
        setTotalElements(res.totalElements);
        setSelected((prev) =>
          prev ? res.items.find((r) => r.id === prev.id) ?? null : null,
        );
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = window.setTimeout(() => {
      void load();
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [status, severity, search]);

  const locatedCount = reports.filter((r) => r.latitude !== null && r.longitude !== null).length;
  const unlocatedCount = reports.length - locatedCount;

  const handleUpvoted = (reportId: string, upvotes: number) => {
    setReports((prev) =>
      prev.map((item) => (item.id === reportId ? { ...item, upvotes } : item)),
    );
    setSelected((prev) =>
      prev && prev.id === reportId ? { ...prev, upvotes } : prev,
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Live Pothole Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {locatedCount} mapped report{locatedCount === 1 ? '' : 's'}
            {totalElements > reports.length ? ` (showing newest 100 of ${totalElements})` : ''}
            {unlocatedCount > 0 ? ` · ${unlocatedCount} without a pinned location` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          {SEVERITY_OPTIONS.map((sev) => (
            <span key={sev} className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: SEVERITY_META[sev].color }}
              />
              {SEVERITY_META[sev].label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Filter className="h-3.5 w-3.5" />
          Filters
        </div>

        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, area, landmark..."
            className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-9 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ReportStatus | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-amber-500"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {REPORT_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>

        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as SeverityLevel | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-amber-500"
          aria-label="Filter by severity"
        >
          <option value="">All Severities</option>
          {SEVERITY_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {SEVERITY_META[s].label}
            </option>
          ))}
        </select>

        {(status || severity || search) && (
          <button
            type="button"
            onClick={() => {
              setStatus('');
              setSeverity('');
              setSearch('');
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading && reports.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <LoadingState label="Loading pothole locations..." />
        </div>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="min-w-0 flex-1">
            <MapView
              reports={reports}
              selectedId={selected?.id ?? null}
              onSelect={(r) => setSelected(r)}
              heightClass="h-[580px]"
            />
          </div>
          {selected && (
            <ReportDrawer
              report={selected}
              onClose={() => setSelected(null)}
              onUpvoted={handleUpvoted}
            />
          )}
        </div>
      )}
    </div>
  );
}
