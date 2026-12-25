import { useState } from 'react';
import { Columns2, Eye, Scan, SlidersHorizontal } from 'lucide-react';
import type { BoundingBoxDto } from '../types/api';

type ViewMode = 'slider' | 'side' | 'annotated' | 'original';

interface CompareViewerProps {
  originalUrl: string;
  annotatedUrl: string;
  boxes?: BoundingBoxDto[];
  imageWidth?: number;
  imageHeight?: number;
  hoveredIndex?: number | null;
}

const MODES: { id: ViewMode; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'slider', label: 'Split', icon: SlidersHorizontal },
  { id: 'side', label: 'Side-by-Side', icon: Columns2 },
  { id: 'annotated', label: 'Detected', icon: Scan },
  { id: 'original', label: 'Original', icon: Eye },
];

export function CompareViewer({
  originalUrl,
  annotatedUrl,
  boxes = [],
  imageWidth,
  imageHeight,
  hoveredIndex = null,
}: CompareViewerProps) {
  const [mode, setMode] = useState<ViewMode>('slider');
  const [splitPct, setSplitPct] = useState(50);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);

  const w = imageWidth ?? naturalSize?.w;
  const h = imageHeight ?? naturalSize?.h;
  const hoveredBox =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < boxes.length
      ? boxes[hoveredIndex]
      : null;

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    }
  };

  const renderHighlightSvg = () => {
    if (!hoveredBox || !w || !h) return null;
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <rect
          x={hoveredBox.x1}
          y={hoveredBox.y1}
          width={Math.max(1, hoveredBox.x2 - hoveredBox.x1)}
          height={Math.max(1, hoveredBox.y2 - hoveredBox.y1)}
          fill="rgba(245, 158, 11, 0.22)"
          stroke="#f59e0b"
          strokeWidth={Math.max(4, Math.round(Math.max(w, h) / 180))}
        />
      </svg>
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <span className="text-xs font-semibold text-slate-700">Image Comparison</span>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode === id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {mode === 'slider' && (
        <div className="bg-slate-950">
          <div className="relative mx-auto w-full select-none overflow-hidden">
            <img
              src={annotatedUrl}
              alt="Annotated pothole detection"
              onLoad={handleLoad}
              className="block max-h-[460px] w-full object-contain"
              draggable={false}
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <img
                src={originalUrl}
                alt="Original uploaded road photo"
                className="block h-full max-h-[460px] w-full object-contain"
                draggable={false}
              />
            </div>

            {renderHighlightSvg()}

            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)]"
              style={{ left: `${splitPct}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-xs font-bold text-white shadow-lg">
                ↔
              </div>
            </div>

            <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
              Original
            </span>
            <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
              Detected
            </span>

            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Comparison split slider"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </div>
      )}

      {mode === 'side' && (
        <div className="grid grid-cols-1 gap-px bg-slate-200 sm:grid-cols-2">
          <div className="relative bg-slate-950">
            <img
              src={originalUrl}
              alt="Original road photo"
              onLoad={handleLoad}
              className="block max-h-[380px] w-full object-contain"
            />
            {renderHighlightSvg()}
            <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white">
              Original
            </span>
          </div>
          <div className="relative bg-slate-950">
            <img
              src={annotatedUrl}
              alt="Annotated pothole detection"
              className="block max-h-[380px] w-full object-contain"
            />
            {renderHighlightSvg()}
            <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white">
              Detected
            </span>
          </div>
        </div>
      )}

      {mode === 'annotated' && (
        <div className="relative bg-slate-950">
          <img
            src={annotatedUrl}
            alt="Annotated pothole detection"
            onLoad={handleLoad}
            className="block max-h-[460px] w-full object-contain"
          />
          {renderHighlightSvg()}
        </div>
      )}

      {mode === 'original' && (
        <div className="relative bg-slate-950">
          <img
            src={originalUrl}
            alt="Original road photo"
            onLoad={handleLoad}
            className="block max-h-[460px] w-full object-contain"
          />
          {renderHighlightSvg()}
        </div>
      )}
    </div>
  );
}
