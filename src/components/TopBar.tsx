import React from 'react';
import {BookmarkPlus, Check, GitCompare, Menu, RotateCcw, SlidersHorizontal} from 'lucide-react';
import {CaseStudy, ModuleId} from '../types/risk';
import {NAV_ITEMS} from './Sidebar';

interface TopBarProps {
  activeModule: ModuleId;
  activeCaseId: string;
  cases: CaseStudy[];
  onChangeCase: (caseId: string) => void;
  onResetParams: () => void;
  onOpenMobileMenu: () => void;
  showSlicers: boolean;
  onToggleSlicers: () => void;
  onJumpToReport: () => void;
  onSaveSnapshot: () => void;
  onJumpToHistory: () => void;
  snapshotCount: number;
  justSaved: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  activeCaseId,
  cases,
  onChangeCase,
  onResetParams,
  onOpenMobileMenu,
  showSlicers,
  onToggleSlicers,
  onJumpToReport,
  onSaveSnapshot,
  onJumpToHistory,
  snapshotCount,
  justSaved,
}) => {
  const currentItem = NAV_ITEMS.find((i) => i.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      {/* Left: Mobile toggle + Breadcrumb title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          aria-label="打开模块菜单"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 min-w-0 text-sm">
          <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0">
            {currentItem.group}
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="text-[15px] sm:text-base font-semibold text-slate-900 truncate">
            {currentItem.num === '对照' ? currentItem.label : `${currentItem.num}. ${currentItem.label}`}
          </h1>
        </div>
      </div>

      {/* Right: Case Selector + Snapshot Actions + Report */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden xl:flex items-center gap-2 mr-1">
          <label htmlFor="case-switcher" className="text-xs text-slate-500 whitespace-nowrap">
            案例
          </label>
          <select
            id="case-switcher"
            value={activeCaseId}
            onChange={(e) => onChangeCase(e.target.value)}
            className="text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#1E3A5F] max-w-[190px]"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.industry}] {c.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onSaveSnapshot}
          title="将当前参数配置与绩效指标存为历史快照"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            justSaved
              ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
              : 'bg-white text-slate-700 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          {justSaved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
          <span>{justSaved ? '已存快照' : '保存快照'}</span>
        </button>

        <button
          type="button"
          onClick={onJumpToHistory}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            activeModule === 'history'
              ? 'bg-[#1E3A5F]/[0.08] text-[#1E3A5F] border-[#1E3A5F]/25'
              : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">历史对比</span>
          {snapshotCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums">({snapshotCount})</span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleSlicers}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            showSlicers
              ? 'bg-[#1E3A5F]/[0.08] text-[#1E3A5F] border-[#1E3A5F]/25'
              : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden md:inline">全局切片</span>
        </button>

        <button
          type="button"
          onClick={onResetParams}
          title="恢复当前案例默认参数"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">复位</span>
        </button>

        <button
          type="button"
          onClick={onJumpToReport}
          className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          决策报告
        </button>
      </div>
    </header>
  );
};
