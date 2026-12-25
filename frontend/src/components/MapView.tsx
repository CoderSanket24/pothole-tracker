/// <reference types="leaflet.markercluster" />
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet.markercluster';
import { SEVERITY_META } from '../lib/format';
import type { ReportSummaryResponse, SeverityLevel } from '../types/api';

const DEFAULT_CENTER: [number, number] = [18.5204, 73.8567];

function severityMarkerIcon(severity: SeverityLevel, selected: boolean): L.DivIcon {
  const color = SEVERITY_META[severity].color;
  const scale = selected ? 1.2 : 1;
  const width = Math.round(26 * scale);
  const height = Math.round(34 * scale);
  const stroke = selected ? '#0f172a' : '#ffffff';
  const strokeWidth = selected ? 2.5 : 2;
  return L.divIcon({
    className: 'pothole-marker-wrapper',
    html: `<svg width="${width}" height="${height}" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      <circle cx="14" cy="14" r="5" fill="#FFFFFF"/>
    </svg>`,
    iconSize: [width, height],
    iconAnchor: [width / 2, height],
  });
}

interface MapViewProps {
  reports: ReportSummaryResponse[];
  selectedId?: string | null;
  onSelect?: (report: ReportSummaryResponse) => void;
  heightClass?: string;
  singleMarker?: { latitude: number; longitude: number; severity: SeverityLevel };
}

export function MapView({
  reports,
  selectedId = null,
  onSelect,
  heightClass = 'h-[600px]',
  singleMarker,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = singleMarker
      ? [singleMarker.latitude, singleMarker.longitude]
      : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center,
      zoom: singleMarker ? 16 : 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (layerRef.current) {
      map.removeLayer(layerRef.current);
      layerRef.current = null;
    }

    if (singleMarker) {
      const marker = L.marker([singleMarker.latitude, singleMarker.longitude], {
        icon: severityMarkerIcon(singleMarker.severity, false),
      });
      const group = L.layerGroup([marker]).addTo(map);
      layerRef.current = group;
      map.setView([singleMarker.latitude, singleMarker.longitude], 16);
      return;
    }

    const located = reports.filter(
      (r): r is ReportSummaryResponse & { latitude: number; longitude: number } =>
        r.latitude !== null && r.longitude !== null,
    );

    const clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
    });

    for (const report of located) {
      const marker = L.marker([report.latitude, report.longitude], {
        icon: severityMarkerIcon(report.severity, report.id === selectedId),
      });
      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${report.code}</strong> · ${report.severity}<br/>${
          report.areaName || report.landmark || `${report.potholeCount} pothole(s)`
        }</div>`,
        { direction: 'top', offset: [0, -28] },
      );
      if (onSelect) {
        marker.on('click', () => onSelect(report));
      }
      clusterGroup.addLayer(marker);
    }

    clusterGroup.addTo(map);
    layerRef.current = clusterGroup;

    if (located.length > 0 && !selectedId) {
      const bounds = L.latLngBounds(located.map((r) => [r.latitude, r.longitude] as [number, number]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    }
  }, [reports, selectedId, singleMarker?.latitude, singleMarker?.longitude, singleMarker?.severity]);

  return (
    <div
      ref={containerRef}
      className={`${heightClass} w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100`}
    />
  );
}
