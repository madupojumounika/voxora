'use client';

import type { ReactNode } from 'react';

export interface AdminNavItem {
  id: string;
  label: string;
  description?: string;
  badge?: number | string;
}

export interface AdminKpiItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'warning' | 'danger' | 'success';
}

interface AdminSidebarLayoutProps {
  badgeText: string;
  title: string;
  subtitle: string;
  navItems: AdminNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  kpis: AdminKpiItem[];
  errorMsg?: string | null;
  statusMsg?: string | null;
  onDismissAlerts?: () => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function AdminSidebarLayout({
  badgeText,
  title,
  subtitle,
  navItems,
  activeTab,
  onSelectTab,
  kpis,
  errorMsg,
  statusMsg,
  onDismissAlerts,
  headerActions,
  children,
}: AdminSidebarLayoutProps) {
  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            {badgeText}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
      </div>

      {/* Overview KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const ringClass =
            kpi.tone === 'danger'
              ? 'border-rose-200 bg-rose-50/50'
              : kpi.tone === 'warning'
                ? 'border-amber-200 bg-amber-50/50'
                : kpi.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-slate-200 bg-white';
          const valueClass =
            kpi.tone === 'danger'
              ? 'text-rose-700'
              : kpi.tone === 'warning'
                ? 'text-amber-700'
                : kpi.tone === 'success'
                  ? 'text-emerald-700'
                  : 'text-slate-900';

          return (
            <div key={kpi.label} className={`rounded-2xl border p-4 shadow-xs ${ringClass}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {kpi.label}
              </p>
              <p className={`mt-1.5 text-2xl font-bold ${valueClass}`}>{kpi.value}</p>
              {kpi.hint && <p className="mt-0.5 text-xs text-slate-500">{kpi.hint}</p>}
            </div>
          );
        })}
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <span>{errorMsg}</span>
          {onDismissAlerts && (
            <button
              type="button"
              onClick={onDismissAlerts}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{statusMsg}</span>
          {onDismissAlerts && (
            <button
              type="button"
              onClick={onDismissAlerts}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Main Sidebar + Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside aria-label="Admin section navigation" className="lg:sticky lg:top-6 lg:self-start">
          <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs lg:flex-col">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:w-full ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <div>{item.label}</div>
                    {item.description && (
                      <div
                        className={`hidden text-[11px] font-normal lg:block ${
                          active ? 'text-indigo-100' : 'text-slate-400'
                        }`}
                      >
                        {item.description}
                      </div>
                    )}
                  </div>
                  {item.badge !== undefined && Number(item.badge) > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
