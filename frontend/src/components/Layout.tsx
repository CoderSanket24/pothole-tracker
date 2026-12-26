import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Camera,
  FileText,
  Map as MapIcon,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { HealthSnapshot } from '../types/api';

const NAV_ITEMS = [
  { to: '/', label: 'Detect', icon: Camera, end: true },
  { to: '/map', label: 'Map', icon: MapIcon, end: false },
  { to: '/reports', label: 'Reports', icon: FileText, end: false },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3, end: false },
  { to: '/admin', label: 'Admin', icon: ShieldCheck, end: false },
];

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [health, setHealth] = useState<HealthSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      const snapshot = await api.checkHealth();
      if (active) setHealth(snapshot);
    };
    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const healthDotClass =
    health?.status === 'UP'
      ? 'bg-emerald-500'
      : health?.status === 'DOWN'
        ? 'bg-amber-500'
        : 'bg-slate-400';

  const healthTitle = health
    ? `API: ${health.status} · DB: ${health.dbStatus} · ML: ${health.mlStatus}${
        health.modelName ? ` (${health.modelName})` : ''
      }`
    : 'Checking backend status...';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <NavLink to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-amber-400 shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 19 8 5" strokeLinecap="round" />
                <path d="M20 19 16 5" strokeLinecap="round" />
                <path d="M12 6v2M12 12v2M12 18v1" strokeLinecap="round" />
              </svg>
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                Pothole Tracker
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                AI Road Inspection
              </span>
            </div>
          </NavLink>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div
              title={healthTitle}
              className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 sm:flex"
            >
              <span className={`h-2 w-2 rounded-full ${healthDotClass}`} />
              <span>
                {health?.status === 'UP'
                  ? health.modelName ?? 'Ready'
                  : health?.status === 'DOWN'
                    ? 'Degraded'
                    : 'Offline'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <div className="mt-2 flex items-center gap-2 border-t border-slate-100 px-3 pt-2.5 text-xs text-slate-500">
                <span className={`h-2 w-2 rounded-full ${healthDotClass}`} />
                <span>{healthTitle}</span>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>Pothole Tracker · Spring Boot · FastAPI YOLOv8 · PostgreSQL</span>
          <span>Severity is an estimated score from bounding-box coverage &amp; count.</span>
        </div>
      </footer>
    </div>
  );
}
