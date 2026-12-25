import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  RotateCcw,
  Search,
  ThumbsUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, resolveMediaUrl } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { SeverityBadge } from '../components/SeverityBadge';
import { StatusBadge } from '../components/StatusBadge';
import {
  formatShortDate,
  REPORT_STATUS_OPTIONS,
  SEVERITY_META,
  SEVERITY_OPTIONS,
  STATUS_META,
} from '../lib/format';
import type {
  PagedResponse,
  ReportStatus,
  ReportSummaryResponse,
  SeverityLevel,
} from '../types/api';

const PAGE_SIZE = 12;

export function ReportsPage() {
  const [data, setData] = useState<PagedResponse<ReportSummaryResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');
  const [severity, setSeverity] = useState<SeverityLevel | ''>('');
  const [area, setArea] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(0);

  const filterParams = {
    status,
    severity,
    area: area.trim(),
    search: search.trim(),
    dateFrom,
    dateTo,
    sort,
    page,
    size: PAGE_SIZE,
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.listReports(filterParams);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = window.setTimeout(() => {
      void load();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, status, severity, area, dateFrom, dateTo, sort, page]);

  const hasFilters = Boolean(search || status || severity || area || dateFrom || dateTo || sort !== 'newest');

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setSeverity('');
    setArea('');
    setDateFrom('');
    setDateTo('');
    setSort('newest');
    setPage(0);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reports Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data ? `${data.totalElements} report${data.totalElements === 1 ? '' : 's'} matching filters` : 'Browse, filter, and export submitted pothole reports.'}
          </p>
        </div>

        <a
          href={api.getExportCsvUrl(filterParams)}
          download="pothole-reports.csv"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </a>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search code, title, landmark..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ReportStatus | '');
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-amber-500"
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
          onChange={(e) => {
            setSeverity(e.target.value as SeverityLevel | '');
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-amber-500"
          aria-label="Filter by severity"
        >
          <option value="">All Severities</option>
          {SEVERITY_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {SEVERITY_META[s].label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setPage(0);
          }}
          placeholder="Locality / area"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
        />

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-amber-500"
          aria-label="Sort reports"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="severity">Highest Severity</option>
          <option value="upvotes">Most Confirmed</option>
          <option value="potholes">Most Potholes</option>
        </select>

        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(0);
            }}
            aria-label="From date"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-amber-500"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(0);
            }}
            aria-label="To date"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-amber-500"
          />
        </div>

        {hasFilters && (
          <div className="flex items-center justify-end lg:col-span-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          </div>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <LoadingState label="Fetching reports..." />
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <p className="text-base font-semibold text-slate-900">No reports found</p>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? 'Try widening your filters or clearing the search query.'
              : 'Submit your first road inspection photo to populate the tracker.'}
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Detect &amp; Report
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Report</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Count</th>
                  <th className="px-4 py-3 text-right">Votes</th>
                  <th className="px-4 py-3">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((report) => (
                  <tr key={report.id} className="transition hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <Link to={`/reports/${report.id}`} className="flex items-center gap-3">
                        <img
                          src={resolveMediaUrl(report.annotatedImageUrl)}
                          alt={report.code}
                          className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 bg-slate-900 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {report.code}
                          </p>
                          <p className="truncate text-xs text-slate-600">
                            {report.title || report.landmark || 'Untitled inspection'}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge severity={report.severity} score={report.severityScore} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {report.areaName ? (
                        <span className="font-medium text-slate-800">{report.areaName}</span>
                      ) : report.landmark ? (
                        <span>{report.landmark}</span>
                      ) : (
                        <span className="text-slate-400">Unpinned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-800">
                      {report.potholeCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {report.upvotes}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatShortDate(report.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {data.items.map((report) => (
              <Link
                key={report.id}
                to={`/reports/${report.id}`}
                className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
              >
                <img
                  src={resolveMediaUrl(report.annotatedImageUrl)}
                  alt={report.code}
                  className="h-20 w-24 shrink-0 rounded-lg bg-slate-900 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {report.code}
                    </span>
                    <StatusBadge status={report.status} />
                  </div>
                  <SeverityBadge severity={report.severity} score={report.severityScore} />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {report.areaName || report.landmark || 'No location'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <ThumbsUp className="h-3 w-3" />
                      {report.upvotes}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Page <strong>{data.page + 1}</strong> of <strong>{data.totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.page <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={data.page + 1 >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
