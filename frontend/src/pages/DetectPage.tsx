import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  ScanSearch,
  Send,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, resolveMediaUrl } from '../api/client';
import { CompareViewer } from '../components/CompareViewer';
import { ErrorBanner } from '../components/ErrorBanner';
import { LocationPicker } from '../components/LocationPicker';
import { PhotoUploader } from '../components/PhotoUploader';
import { SeverityBadge } from '../components/SeverityBadge';
import { StatusBadge } from '../components/StatusBadge';
import { formatPercent } from '../lib/format';
import type {
  CoordinatesDto,
  DetectionPreviewResponse,
  ReportDetailResponse,
} from '../types/api';

export function DetectPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [conf, setConf] = useState(0.25);

  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<DetectionPreviewResponse | null>(null);
  const [hoveredBox, setHoveredBox] = useState<number | null>(null);

  const [coords, setCoords] = useState<CoordinatesDto | null>(null);
  const [coordSource, setCoordSource] = useState<'exif' | 'gps' | 'map' | null>(null);
  const [title, setTitle] = useState('');
  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [areaName, setAreaName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<ReportDetailResponse | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (file: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setDetection(null);
    setSubmitted(null);
    setError(null);
    setHoveredBox(null);
  };

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setDetection(null);
    setHoveredBox(null);
    setCoords(null);
    setCoordSource(null);
    setAddress('');
    setAreaName('');
    setError(null);
  };

  const runDetection = async (threshold = conf) => {
    if (!selectedFile) return;
    setError(null);
    setDetecting(true);
    setHoveredBox(null);
    try {
      const result = await api.detectPhoto(selectedFile, threshold);
      setDetection(result);
      if (result.exifGps && !coords) {
        setCoords(result.exifGps);
        setCoordSource('exif');
      }
    } catch (err) {
      setError(err);
    } finally {
      setDetecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detection) return;
    setError(null);
    setSubmitting(true);
    try {
      const created = await api.createReport({
        detectionId: detection.detectionId,
        title: title.trim() || undefined,
        landmark: landmark.trim() || undefined,
        description: description.trim() || undefined,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        address: address.trim() || undefined,
        areaName: areaName.trim() || undefined,
      });
      setSubmitted(created);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAll = () => {
    handleClearFile();
    setTitle('');
    setLandmark('');
    setDescription('');
    setSubmitted(null);
    setConf(0.25);
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Report Submitted
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your inspection report has been logged and is now visible on the tracker.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-50 px-5 py-4 ring-1 ring-slate-200/80">
            <span className="font-mono text-lg font-bold text-slate-900">{submitted.code}</span>
            <StatusBadge status={submitted.status} size="md" />
            <SeverityBadge severity={submitted.severity} score={submitted.severityScore} size="md" />
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <img
              src={resolveMediaUrl(submitted.annotatedImageUrl)}
              alt={`Submitted report ${submitted.code}`}
              className="mx-auto max-h-64 w-full object-contain"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={`/reports/${submitted.id}`}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              View Report
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/map"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <MapPin className="h-4 w-4" />
              Open Map
            </Link>
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <RefreshCw className="h-4 w-4" />
              Report Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Detect &amp; Report Potholes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload a road photo to preview YOLOv8 detections first, then pin its location to submit a report.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20">
          <Sparkles className="h-3.5 w-3.5" />
          Two-step preview prevents test noise
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Upload & Inference Controls */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                1. Road Photo &amp; Threshold
              </h2>
              {detection && (
                <span className="font-mono text-[11px] text-slate-500">
                  {detection.modelName}
                </span>
              )}
            </div>

            <PhotoUploader
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              disabled={detecting || submitting}
              onSelect={handleSelectFile}
              onClear={handleClearFile}
              onValidationError={(msg) => setError(new Error(msg))}
            />

            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="conf-slider" className="font-medium text-slate-700">
                  Confidence Threshold
                </label>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold tabular-nums text-slate-900">
                  {Math.round(conf * 100)}%
                </span>
              </div>
              <input
                id="conf-slider"
                type="range"
                min={0.05}
                max={0.95}
                step={0.05}
                value={conf}
                disabled={detecting || submitting}
                onChange={(e) => setConf(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>More sensitive (5%)</span>
                <span>Stricter (95%)</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedFile || detecting || submitting}
              onClick={() => void runDetection(conf)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {detecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running YOLOv8 Inference...
                </>
              ) : detection ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Re-run Detection ({Math.round(conf * 100)}%)
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4" />
                  Detect Potholes
                </>
              )}
            </button>
          </div>

          {detection && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Detected Boxes ({detection.potholeCount})
                </h2>
                <span className="text-[11px] text-slate-500">Hover row to highlight</span>
              </div>

              {detection.boxes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                  <p className="text-sm font-medium text-slate-800">
                    No potholes detected above {Math.round(detection.confThreshold * 100)}% confidence
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try lowering the threshold or retaking a clearer road photo. You can still submit manually if needed.
                  </p>
                  {detection.confThreshold > 0.15 && (
                    <button
                      type="button"
                      disabled={detecting}
                      onClick={() => {
                        setConf(0.15);
                        void runDetection(0.15);
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Try 15% Threshold
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                  {detection.boxes.map((box, idx) => (
                    <div
                      key={`${idx}-${box.x1}-${box.y1}`}
                      onMouseEnter={() => setHoveredBox(idx)}
                      onMouseLeave={() => setHoveredBox(null)}
                      className={`flex items-center justify-between px-3.5 py-2.5 text-xs transition ${
                        hoveredBox === idx ? 'bg-amber-50' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 font-mono text-[10px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="font-semibold capitalize text-slate-900">
                            {box.className}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">
                            ({box.x1.toFixed(0)}, {box.y1.toFixed(0)}) → ({box.x2.toFixed(0)}, {box.y2.toFixed(0)})
                          </p>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-slate-900">
                          {formatPercent(box.confidence, 1)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {formatPercent(box.areaRatio, 1)} area
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right column: Preview + Submit Form */}
        <section className="space-y-5 lg:col-span-7">
          {!detection ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <ScanSearch className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Detection Preview Appears Here
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Select a road photo and click <strong>Detect Potholes</strong> to inspect bounding boxes, confidence scores, and estimated severity before submitting.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-sm font-semibold text-slate-900">
                      2. Review Detection Result
                    </h2>
                    <SeverityBadge
                      severity={detection.severity}
                      score={detection.severityScore}
                      size="md"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {detection.inferenceMs.toFixed(0)} ms
                    </span>
                    <span className="font-mono tabular-nums">
                      {detection.imageWidth}×{detection.imageHeight}
                    </span>
                    {detection.originalRotated && (
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                        EXIF rotated
                      </span>
                    )}
                  </div>
                </div>

                <CompareViewer
                  originalUrl={resolveMediaUrl(detection.originalImageUrl)}
                  annotatedUrl={resolveMediaUrl(detection.annotatedImageUrl)}
                  boxes={detection.boxes}
                  imageWidth={detection.imageWidth}
                  imageHeight={detection.imageHeight}
                  hoveredIndex={hoveredBox}
                />

                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-medium text-slate-500">Potholes Found</p>
                    <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">
                      {detection.potholeCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-medium text-slate-500">Peak Confidence</p>
                    <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">
                      {detection.potholeCount > 0 ? formatPercent(detection.maxConfidence) : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <p className="text-[11px] font-medium text-slate-500">Est. Severity</p>
                    <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">
                      {detection.severityScore.toFixed(0)}
                      <span className="text-xs font-medium text-slate-500">/100</span>
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  Estimated severity is computed from bounding-box coverage and count (not physical depth).
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  3. Confirm Location &amp; Submit Report
                </h2>

                <LocationPicker
                  coords={coords}
                  source={coordSource}
                  address={address}
                  areaName={areaName}
                  onCoordsChange={(next, src) => {
                    setCoords(next);
                    setCoordSource(src);
                  }}
                  onAddressResolved={(addr, area) => {
                    setAddress(addr);
                    setAreaName(area);
                  }}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-title" className="mb-1 block text-xs font-medium text-slate-700">
                      Title <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="report-title"
                      type="text"
                      maxLength={160}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Deep crater near bus stop"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-landmark" className="mb-1 block text-xs font-medium text-slate-700">
                      Landmark <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="report-landmark"
                      type="text"
                      maxLength={255}
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Opposite Metro Gate 2"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-area" className="mb-1 block text-xs font-medium text-slate-700">
                      Area / Locality <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="report-area"
                      type="text"
                      maxLength={120}
                      value={areaName}
                      onChange={(e) => setAreaName(e.target.value)}
                      placeholder="Auto-filled from map pin"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-description" className="mb-1 block text-xs font-medium text-slate-700">
                      Notes <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="report-description"
                      type="text"
                      maxLength={2000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Traffic impact, waterlogging, etc."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting Report...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Submit Pothole Report
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
