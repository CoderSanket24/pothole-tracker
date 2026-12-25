import { useState } from 'react';
import { ArrowRight, MapPin, ThumbsUp, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, resolveMediaUrl } from '../api/client';
import { formatCoords, formatDateTime, formatPercent } from '../lib/format';
import type { ReportSummaryResponse } from '../types/api';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';

interface ReportDrawerProps {
  report: ReportSummaryResponse | null;
  onClose: () => void;
  onUpvoted?: (reportId: string, upvotes: number) => void;
}

export function ReportDrawer({ report, onClose, onUpvoted }: ReportDrawerProps) {
  const [upvoting, setUpvoting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!report) return null;

  const handleUpvote = async () => {
    setUpvoting(true);
    setMessage(null);
    try {
      const res = await api.upvoteReport(report.id);
      onUpvoted?.(report.id, res.upvotes);
      setMessage(res.newlyAdded ? 'Confirmed! Thank you.' : 'Already confirmed by this device.');
    } catch {
      setMessage('Could not confirm right now.');
    } finally {
      setUpvoting(false);
    }
  };

  return (
    <aside className="flex w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg lg:w-96 lg:shrink-0">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-slate-900">{report.code}</span>
          <StatusBadge status={report.status} />
        </div>
        <button
          type="button"
          onClick={() => {
            setMessage(null);
            onClose();
          }}
          className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          aria-label="Close report drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto">
        <div className="aspect-[16/10] w-full bg-slate-950">
          <img
            src={resolveMediaUrl(report.annotatedImageUrl)}
            alt={`Annotated detection for ${report.code}`}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SeverityBadge severity={report.severity} score={report.severityScore} size="md" />
            <span className="text-xs text-slate-500">{formatDateTime(report.createdAt)}</span>
          </div>

          {report.title && (
            <h3 className="text-base font-semibold text-slate-900">{report.title}</h3>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200/70">
              <p className="text-[11px] font-medium text-slate-500">Potholes</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
                {report.potholeCount}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200/70">
              <p className="text-[11px] font-medium text-slate-500">Peak Confidence</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
                {formatPercent(report.maxConfidence)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-600">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <div>
              {report.areaName && (
                <p className="font-semibold text-slate-800">{report.areaName}</p>
              )}
              {report.landmark && <p>{report.landmark}</p>}
              <p className="font-mono text-[11px] text-slate-500">
                {formatCoords(report.latitude, report.longitude)}
              </p>
            </div>
          </div>

          {message && (
            <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
              {message}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={upvoting}
              onClick={handleUpvote}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              Still There ({report.upvotes})
            </button>
            <Link
              to={`/reports/${report.id}`}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              View Detail
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
