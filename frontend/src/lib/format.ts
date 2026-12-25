import type { ReportStatus, SeverityLevel } from '../types/api';

export const SEVERITY_META: Record<
  SeverityLevel,
  { label: string; color: string; bg: string; text: string; ring: string; dot: string }
> = {
  LOW: {
    label: 'Low',
    color: '#059669',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    ring: 'ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  MEDIUM: {
    label: 'Medium',
    color: '#d97706',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    ring: 'ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  HIGH: {
    label: 'High',
    color: '#dc2626',
    bg: 'bg-red-50',
    text: 'text-red-800',
    ring: 'ring-red-600/20',
    dot: 'bg-red-500',
  },
};

export const STATUS_META: Record<
  ReportStatus,
  { label: string; color: string; bg: string; text: string; ring: string; dot: string }
> = {
  OPEN: {
    label: 'Open',
    color: '#0284c7',
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    ring: 'ring-sky-600/20',
    dot: 'bg-sky-500',
  },
  VERIFIED: {
    label: 'Verified',
    color: '#4f46e5',
    bg: 'bg-indigo-50',
    text: 'text-indigo-800',
    ring: 'ring-indigo-600/20',
    dot: 'bg-indigo-500',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    color: '#d97706',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    ring: 'ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  RESOLVED: {
    label: 'Resolved',
    color: '#059669',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    ring: 'ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  REJECTED: {
    label: 'Rejected',
    color: '#64748b',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    ring: 'ring-slate-500/20',
    dot: 'bg-slate-400',
  },
};

export const REPORT_STATUS_OPTIONS: ReportStatus[] = [
  'OPEN',
  'VERIFIED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
];

export const SEVERITY_OPTIONS: SeverityLevel[] = ['LOW', 'MEDIUM', 'HIGH'];

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatPercent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatCoords(lat: number | null, lon: number | null): string {
  if (lat === null || lon === null) return 'No location';
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}
