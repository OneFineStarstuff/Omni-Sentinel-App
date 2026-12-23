import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface WorkspaceTabItem<T extends string = string> {
  id: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
  badgeText?: string;
  badgeTone?: 'nominal' | 'warn' | 'critical' | 'info';
}

interface WorkspaceTabsProps<T extends string> {
  tabs: WorkspaceTabItem<T>[];
  activeTab: T;
  onSelectTab: (tabId: T) => void;
  ariaLabel?: string;
}

export function WorkspaceTabs<T extends string>({
  tabs,
  activeTab,
  onSelectTab,
  ariaLabel = 'Workspace views',
}: WorkspaceTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="bg-slate-900/90 border border-slate-800 rounded-xl p-1.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5 font-mono"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        const badgeStyles =
          tab.badgeTone === 'critical'
            ? 'bg-rose-950/80 border-rose-700 text-rose-300'
            : tab.badgeTone === 'warn'
            ? 'bg-amber-950/80 border-amber-700 text-amber-300'
            : tab.badgeTone === 'nominal'
            ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
            : 'bg-cyan-950/70 border-cyan-700 text-cyan-300';

        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            data-testid={`workspace-tab-${tab.id.toLowerCase()}`}
            onClick={() => onSelectTab(tab.id)}
            className={`text-left px-3.5 py-2.5 rounded-lg border transition-all flex flex-col justify-between gap-1 ${
              isActive
                ? 'bg-indigo-950/90 border-indigo-500 text-indigo-100 shadow-sm'
                : 'bg-slate-950/60 border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/80 hover:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="flex items-center gap-2 text-xs font-bold truncate">
                {Icon && (
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  />
                )}
                <span className="truncate">{tab.label}</span>
              </span>
              {tab.badgeText && (
                <span
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${badgeStyles}`}
                >
                  {tab.badgeText}
                </span>
              )}
            </div>
            {tab.description && (
              <span
                className={`text-[10px] truncate ${
                  isActive ? 'text-indigo-200/80' : 'text-slate-500'
                }`}
              >
                {tab.description}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
