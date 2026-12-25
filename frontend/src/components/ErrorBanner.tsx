import { AlertTriangle, X } from 'lucide-react';
import { ApiClientError } from '../api/client';

interface ErrorBannerProps {
  error: unknown;
  onDismiss?: () => void;
}

export function ErrorBanner({ error, onDismiss }: ErrorBannerProps) {
  if (!error) return null;

  const isApi = error instanceof ApiClientError;
  const title = isApi ? error.title : 'Something went wrong';
  const detail = error instanceof Error ? error.message : String(error);
  const correlationId = isApi ? error.correlationId : undefined;
  const fieldErrors = isApi ? error.fieldErrors : undefined;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-900"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold text-red-900">{title}</p>
        <p className="text-red-800">{detail}</p>
        {fieldErrors && Object.keys(fieldErrors).length > 0 && (
          <ul className="list-inside list-disc text-xs text-red-700">
            {Object.entries(fieldErrors).map(([field, msg]) => (
              <li key={field}>
                <span className="font-mono font-medium">{field}</span>: {msg}
              </li>
            ))}
          </ul>
        )}
        {correlationId && (
          <p className="pt-0.5 font-mono text-[11px] text-red-700/80">
            Correlation ID: {correlationId}
          </p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-red-600 transition hover:bg-red-100"
          aria-label="Dismiss error"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
