import { useRef, useState } from 'react';
import { Camera, ImagePlus, Upload, X } from 'lucide-react';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

interface PhotoUploaderProps {
  selectedFile: File | null;
  previewUrl: string | null;
  disabled?: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
  onValidationError: (message: string) => void;
}

export function PhotoUploader({
  selectedFile,
  previewUrl,
  disabled = false,
  onSelect,
  onClear,
  onValidationError,
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.has(file.type.toLowerCase())) {
      onValidationError('Please select a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      onValidationError('Image exceeds the 10 MB maximum upload size.');
      return;
    }
    onSelect(file);
  };

  if (selectedFile && previewUrl) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        <div className="relative aspect-[16/10] w-full overflow-hidden">
          <img
            src={previewUrl}
            alt="Selected road photo preview"
            className="h-full w-full object-contain"
          />
          {!disabled && (
            <button
              type="button"
              onClick={onClear}
              className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-950/80 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-slate-950"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
        <div className="flex items-center justify-between bg-white px-3.5 py-2.5 text-xs text-slate-600">
          <span className="truncate font-medium text-slate-800">{selectedFile.name}</span>
          <span className="ml-3 shrink-0 font-mono tabular-nums text-slate-500">
            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) handleFile(e.dataTransfer.files[0]);
      }}
      className={`rounded-xl border-2 border-dashed p-8 text-center transition ${
        dragging
          ? 'border-amber-500 bg-amber-50/70'
          : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
      }`}
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
        <ImagePlus className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">
        Upload a road photo
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        Drag and drop JPEG, PNG, or WEBP (up to 10 MB). Phone EXIF GPS is read automatically.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Choose Photo
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
        >
          <Camera className="h-3.5 w-3.5" />
          Take Photo
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
