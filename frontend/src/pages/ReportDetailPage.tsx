import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Cpu,
  MapPin,
  ThumbsUp,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, resolveMediaUrl } from '../api/client';
import { CompareViewer } from '../components/CompareViewer';
import { ErrorBanner } from '../components/ErrorBanner';
import { LoadingState } from '../components/LoadingState';
import { MapView } from '../components/MapView';
import { SeverityBadge } from '../components/SeverityBadge';
import { StatusBadge } from '../components/StatusBadge';
import { formatCoords, formatDateTime, formatPercent, STATUS_META } from '../lib/format';
import type { ReportDetailResponse } from '../types/api';

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [hoveredBox, setHoveredBox] = useState<number | null>(null);
  const [upvoting, setUpvoting] = useState(false);
  const [upvoteNote, setUpvoteNote] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getReport(id);
        if (!cancelled) setReport(res);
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
  }, [id]);

  const handleUpvote = async () => {
    if (!report) return;
    setUpvoting(true);
    setUpvoteNote(null);
    try {
      const res = await api.upvoteReport(report.id);
      setReport((prev) => (prev ? { ...prev, upvotes: res.upvotes } : prev));
      setUpvoteNote(
        res.newlyAdded
          ? 'Thanks for confirming this pothole is still present.'
          : 'You already confirmed this report from this browser.',
      );
    } catch (err) {
      setError(err);
    } finally {
      setUpvoting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white">
        <LoadingState label="Loading report details..." />
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="space-y-4">
        <Link
          to="/reports"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Reports
        </Link>
        <ErrorBanner error={error} />
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            to="/reports"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Reports
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
              {report.code}
            </h1>
            <StatusBadge status={report.status} size="md" />
            <SeverityBadge severity={report.severity} score={report.severityScore} size="md" />
          </div>
          {report.title && (
            <p className="text-base font-medium text-slate-700">{report.title}</p>
          )}
          <p className="text-xs text-slate-500">
            Reported {formatDateTime(report.createdAt)}
            {report.resolvedAt ? ` · Resolved ${formatDateTime(report.resolvedAt)}` : ''}
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <button
            type="button"
            disabled={upvoting}
            onClick={() => void handleUpvote()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
          >
            <ThumbsUp className="h-4 w-4" />
            Still There ({report.upvotes})
          </button>
          {upvoteNote && (
            <p className="text-xs text-slate-600">{upvoteNote}</p>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <CompareViewer
            originalUrl={resolveMediaUrl(report.originalImageUrl)}
            annotatedUrl={resolveMediaUrl(report.annotatedImageUrl)}
            boxes={report.detections}
            hoveredIndex={hoveredBox}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Detection Breakdown ({report.detections.length})
            </h2>
            {report.detections.length === 0 ? (
              <p className="text-sm text-slate-500">
                Submitted manually with zero detections above {formatPercent(report.confThreshold)}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Class</th>
                      <th className="py-2 pr-3">Confidence</th>
                      <th className="py-2 pr-3">Area Ratio</th>
                      <th className="py-2">Bounding Box (px)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {report.detections.map((d, idx) => (
                      <tr
                        key={d.id}
                        onMouseEnter={() => setHoveredBox(idx)}
                        onMouseLeave={() => setHoveredBox(null)}
                        className={hoveredBox === idx ? 'bg-amber-50' : 'hover:bg-slate-50'}
                      >
                        <td className="py-2 pr-3 font-bold text-slate-900">{idx + 1}</td>
                        <td className="py-2 pr-3 font-sans font-medium capitalize text-slate-800">
                          {d.className}
                        </td>
                        <td className="py-2 pr-3 font-semibold text-slate-900">
                          {formatPercent(d.confidence, 1)}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {formatPercent(d.areaRatio, 2)}
                        </td>
                        <td className="py-2 text-slate-500">
                          [{d.x1.toFixed(0)}, {d.y1.toFixed(0)}] → [{d.x2.toFixed(0)}, {d.y2.toFixed(0)}]
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {report.repairedImageUrl && (
            <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-5 py-3">
                <h2 className="text-sm font-semibold text-emerald-950">
                  After-Repair Verification Photo
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  Admin Uploaded
                </span>
              </div>
              <div className="bg-slate-950">
                <img
                  src={resolveMediaUrl(report.repairedImageUrl)}
                  alt={`After-repair photo for ${report.code}`}
                  className="mx-auto max-h-[420px] w-full object-contain"
                />
              </div>
            </div>
          )}

          {report.description && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-2 text-sm font-semibold text-slate-900">Reporter Notes</h2>
              <p className="whitespace-pre-line text-sm text-slate-700">{report.description}</p>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MapPin className="h-4 w-4 text-slate-500" />
              Location
            </div>
            {report.latitude !== null && report.longitude !== null ? (
              <>
                <MapView
                  reports={[]}
                  heightClass="h-52"
                  singleMarker={{
                    latitude: report.latitude,
                    longitude: report.longitude,
                    severity: report.severity,
                  }}
                />
                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  {report.areaName && (
                    <p className="font-semibold text-slate-900">{report.areaName}</p>
                  )}
                  {report.landmark && <p>{report.landmark}</p>}
                  {report.address && <p className="text-slate-500">{report.address}</p>}
                  <p className="font-mono text-[11px] text-slate-500">
                    {formatCoords(report.latitude, report.longitude)}
                  </p>
                </div>
              </>
            ) : (
              <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                No GPS pin was attached to this report.
                {report.landmark ? ` Landmark: ${report.landmark}` : ''}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-slate-500" />
              Inference Metadata
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Model</dt>
                <dd className="font-mono font-medium text-slate-900">{report.modelName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Threshold</dt>
                <dd className="font-mono font-medium text-slate-900">
                  {formatPercent(report.confThreshold)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Inference Time</dt>
                <dd className="font-mono font-medium text-slate-900">
                  {report.inferenceMs.toFixed(1)} ms
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Severity Score</dt>
                <dd className="font-mono font-medium text-slate-900">
                  {report.severityScore.toFixed(1)} / 100
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-slate-500" />
              Status History
            </div>
            <ol className="relative space-y-4 border-l border-slate-200 pl-4">
              {report.statusHistory.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white"
                    style={{ backgroundColor: STATUS_META[item.toStatus].color }}
                  />
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      {item.fromStatus && (
                        <>
                          <span className="text-slate-500">{STATUS_META[item.fromStatus].label}</span>
                          <span className="text-slate-400">→</span>
                        </>
                      )}
                      <span>{STATUS_META[item.toStatus].label}</span>
                    </div>
                    {item.note && (
                      <p className="text-xs text-slate-600">{item.note}</p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {formatDateTime(item.changedAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
