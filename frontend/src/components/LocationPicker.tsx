import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertCircle, Crosshair, Loader2, MapPin, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { formatCoords } from '../lib/format';
import type { CoordinatesDto, NearbyReportDto } from '../types/api';
import { SeverityBadge } from './SeverityBadge';

// Default view centered over Pune (matches sample local workflow) until user selects a pin.
const DEFAULT_CENTER: [number, number] = [18.5204, 73.8567];

function createPinIcon(color = '#ea580c'): L.DivIcon {
  return L.divIcon({
    className: 'pothole-marker-wrapper',
    html: `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="14" cy="14" r="5" fill="#FFFFFF"/>
    </svg>`,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
  });
}

interface LocationPickerProps {
  coords: CoordinatesDto | null;
  source: 'exif' | 'gps' | 'map' | null;
  address: string;
  areaName: string;
  onCoordsChange: (coords: CoordinatesDto | null, source: 'exif' | 'gps' | 'map' | null) => void;
  onAddressResolved: (address: string, areaName: string) => void;
}

export function LocationPicker({
  coords,
  source,
  address,
  areaName,
  onCoordsChange,
  onAddressResolved,
}: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [nearby, setNearby] = useState<NearbyReportDto[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: coords ? [coords.latitude, coords.longitude] : DEFAULT_CENTER,
      zoom: coords ? 16 : 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      setGeoError(null);
      onCoordsChange(
        {
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
        },
        'map',
      );
    });

    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!coords) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      setNearby([]);
      return;
    }

    const latLng: [number, number] = [coords.latitude, coords.longitude];
    if (!markerRef.current) {
      markerRef.current = L.marker(latLng, { icon: createPinIcon() }).addTo(map);
    } else {
      markerRef.current.setLatLng(latLng);
    }
    map.setView(latLng, Math.max(map.getZoom(), 15), { animate: true });

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLookingUp(true);
      try {
        const [geo, dupes] = await Promise.all([
          api.reverseGeocode(coords.latitude, coords.longitude).catch(() => null),
          api.getNearbyReports(coords.latitude, coords.longitude, 25).catch(() => []),
        ]);
        if (cancelled) return;
        if (geo?.available) {
          onAddressResolved(geo.address ?? '', geo.areaName ?? '');
        }
        setNearby(dupes);
      } finally {
        if (!cancelled) setLookingUp(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [coords?.latitude, coords?.longitude]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setGeoError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onCoordsChange(
          {
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          },
          'gps',
        );
      },
      () => {
        setLocating(false);
        setGeoError('Could not access browser location. Click directly on the map to drop a pin.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-600" />
          <span className="text-xs font-semibold text-slate-800">
            Location Pin <span className="font-normal text-slate-500">(optional)</span>
          </span>
          {source === 'exif' && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-600/20">
              Auto-filled from EXIF GPS
            </span>
          )}
          {source === 'gps' && (
            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-600/20">
              Browser GPS
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
            Use My Location
          </button>
          {coords && (
            <button
              type="button"
              onClick={() => {
                onCoordsChange(null, null);
                onAddressResolved('', '');
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-56 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {coords ? (
            <>
              Pinned at{' '}
              <span className="font-mono font-medium text-slate-800">
                {formatCoords(coords.latitude, coords.longitude)}
              </span>
            </>
          ) : (
            'Click anywhere on the map to pin the pothole location.'
          )}
        </span>
        {lookingUp && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Loader2 className="h-3 w-3 animate-spin" />
            Checking address &amp; nearby reports...
          </span>
        )}
      </div>

      {(address || areaName) && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200/80">
          {areaName && <span className="font-semibold text-slate-900">{areaName}: </span>}
          {address}
        </p>
      )}

      {geoError && (
        <p className="text-xs font-medium text-amber-700">{geoError}</p>
      )}

      {nearby.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-semibold">
                {nearby.length} active report{nearby.length === 1 ? '' : 's'} already within 25 m
              </p>
              <p className="text-amber-900/80">
                You can still submit a new report, or confirm an existing one instead:
              </p>
              <ul className="space-y-1 pt-0.5">
                {nearby.slice(0, 3).map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/reports/${item.id}`}
                        className="font-mono font-semibold text-slate-900 underline decoration-amber-400 underline-offset-2"
                      >
                        {item.code}
                      </Link>
                      <SeverityBadge severity={item.severity} />
                      {item.landmark && <span className="truncate text-slate-600">{item.landmark}</span>}
                    </div>
                    <span className="font-mono text-[11px] font-medium text-amber-800">
                      {item.distanceMeters.toFixed(1)} m away
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
