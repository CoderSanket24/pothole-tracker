import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  label?: string;
  compact?: boolean;
}

export function LoadingState({ label = 'Loading...', compact = false }: LoadingStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2.5 text-slate-500 ${
        compact ? 'py-8' : 'py-20'
      }`}
    >
      <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
