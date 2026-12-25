import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  Layers,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import {
  REPORT_STATUS_OPTIONS,
  SEVERITY_META,
  SEVERITY_OPTIONS,
  STATUS_META,
} from '../lib/format';
import type { StatsResponse } from '../types/api';

const RANGE_OPTIONS = [
  { days: 7, label: '7d' },
  { days: 30, label: '30d' },
  { days: 90, label: '90d' },
  { days: 365, label: '1y' },
];

export function DashboardPage() {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getStats(days);
        if (!cancelled) setStats(res);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [days]);

  const statusData = stats
    ? REPORT_STATUS_OPTIONS.map((key) => ({
        name: STATUS_META[key].label,
        value: stats.byStatus[key] ?? 0,
        color: STATUS_META[key].color,
      }))
    : [];

  const severityData = stats
    ? SEVERITY_OPTIONS.map((key) => ({
        name: SEVERITY_META[key].label,
        value: stats.bySeverity[key] ?? 0,
        color: SEVERITY_META[key].color,
      })).filter((item) => item.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Aggregated directly in PostgreSQL using conditional counts, trends, and locality hotspots.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => setDays(opt.days)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                days === opt.days
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading && !stats ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <LoadingState label="Loading analytics..." />
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              icon={Layers}
              label="Total Reports"
              value={String(stats.totalReports)}
              tone="slate"
            />
            <KpiCard
              icon={FileWarning}
              label="Open Queue"
              value={String(stats.openReports + stats.verifiedReports + stats.inProgressReports)}
              sub={`${stats.openReports} open`}
              tone="sky"
            />
            <KpiCard
              icon={AlertTriangle}
              label="High-Severity Active"
              value={String(stats.highSeverityOpen)}
              tone="red"
            />
            <KpiCard
              icon={CheckCircle2}
              label="Resolved"
              value={String(stats.resolvedReports)}
              sub={`${stats.totalPotholesDetected} pothole${stats.totalPotholesDetected === 1 ? '' : 's'} total`}
              tone="emerald"
            />
            <KpiCard
              icon={Clock}
              label="Avg Resolution"
              value={stats.avgResolutionHours !== null ? `${stats.avgResolutionHours.toFixed(1)}h` : '—'}
              sub="Resolved items"
              tone="amber"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trend */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                Reports Over Time (Last {days} days)
              </h2>
              {stats.dailyTrend.length === 0 ? (
                <EmptyChart message="No reports logged inside this date window yet." />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.dailyTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name="Reports"
                        stroke="#d97706"
                        strokeWidth={2}
                        fill="#fef3c7"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Severity Donut */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                Severity Distribution
              </h2>
              {severityData.length === 0 ? (
                <EmptyChart message="No severity data yet." />
              ) : (
                <>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={severityData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {severityData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs">
                    {severityData.map((entry) => (
                      <span key={entry.name} className="inline-flex items-center gap-1.5 text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: entry.color }}
                        />
                        {entry.name}: <strong className="tabular-nums">{entry.value}</strong>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Status Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                Reports by Status
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Reports" radius={[6, 6, 0, 0]}>
                      {statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Areas */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                Top Hotspot Localities
              </h2>
              {stats.topAreas.length === 0 ? (
                <EmptyChart message="Submit pinned reports with a locality to track hotspots." />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.topAreas} layout="vertical" margin={{ left: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis
                        type="category"
                        dataKey="areaName"
                        width={110}
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" name="Total" fill="#0f172a" radius={[0, 6, 6, 0]} />
                      <Bar
                        dataKey="highSeverityCount"
                        name="High Severity"
                        fill="#dc2626"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: typeof Layers;
  label: string;
  value: string;
  sub?: string;
  tone: 'slate' | 'sky' | 'red' | 'emerald' | 'amber';
}) {
  const toneClasses = {
    slate: 'bg-slate-100 text-slate-700',
    sky: 'bg-sky-100 text-sky-700',
    red: 'bg-red-100 text-red-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
  }[tone];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${toneClasses}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-slate-900">
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500">
      {message}
    </div>
  );
}
