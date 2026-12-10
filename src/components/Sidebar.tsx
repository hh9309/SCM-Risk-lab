import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  FileText,
  GitBranch,
  GitCompare,
  Grid2X2,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import {ModuleId} from '../types/risk';

export interface NavItem {
  id: ModuleId;
  num: string;
  label: string;
  group: string;
  icon: React.FC<{className?: string}>;
}

export const NAV_ITEMS: NavItem[] = [
  {id: 'algebra', num: '01', label: '风险代数与理论模型', group: '理论与案例基础', icon: Calculator},
  {id: 'cases', num: '02', label: '六大实战案例库', group: '理论与案例基础', icon: BookOpen},
  {id: 'identification', num: '03', label: '风险识别与分类引擎', group: '识别评估与拓扑', icon: Layers},
  {id: 'matrix', num: '04', label: '风险评估与矩阵分析', group: '识别评估与拓扑', icon: Grid2X2},
  {id: 'network', num: '05', label: '供应链风险网络地图', group: '识别评估与拓扑', icon: GitBranch},
  {id: 'simulation', num: '06', label: '风险传导与动态仿真', group: '仿真压测与优化', icon: Activity},
  {id: 'montecarlo', num: '07', label: '蒙特卡洛风险压力测试', group: '仿真压测与优化', icon: BarChart3},
  {id: 'resilience', num: '08', label: '供应链韧性与恢复优化', group: '仿真压测与优化', icon: ShieldCheck},
  {id: 'python', num: '09', label: 'Python风险计算引擎', group: '计算智能与决策', icon: Terminal},
  {id: 'ai', num: '10', label: 'AI风险诊断与知识导引', group: '计算智能与决策', icon: Sparkles},
  {id: 'report', num: '11', label: '风险报告与决策导出', group: '计算智能与决策', icon: FileText},
  {id: 'history', num: '对照', label: '实验历史与绩效对比', group: '实验记录与对比', icon: GitCompare},
];

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  activeCaseTitle: string;
  activeCaseIndustry: string;
  snapshotCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  activeCaseTitle,
  activeCaseIndustry,
  snapshotCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const groups = Array.from(new Set(NAV_ITEMS.map((item) => item.group)));

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90 w-[264px]">
      {/* Brand Area */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="6" cy="12" r="2.5" />
              <circle cx="18" cy="6" r="2.5" />
              <circle cx="18" cy="18" r="2.5" />
              <path d="M8.3 10.8L15.7 7.2M8.3 13.2L15.7 16.8" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-slate-900 truncate">
              供应链风险实验室
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              量化仿真与韧性决策平台
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="关闭导航"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Modules */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="实验室功能模块">
        {groups.map((group) => (
          <div key={group}>
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
              {group}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectModule(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#1E3A5F]/[0.07] text-[#1E3A5F] font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-normal'
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] tabular-nums w-5 shrink-0 ${
                        isActive ? 'text-[#1E3A5F] font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {item.num}
                    </span>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#1E3A5F]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.id === 'history' && snapshotCount > 0 && (
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {snapshotCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Active Case Context Footer */}
      <div className="border-t border-slate-100 px-5 py-3.5 bg-slate-50/70">
        <div className="text-[11px] text-slate-400">当前载入实验场景</div>
        <div className="mt-0.5 text-[13px] font-medium text-slate-800 truncate">
          {activeCaseTitle}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">
          行业分类 · {activeCaseIndustry}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-20">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-xl">{content}</div>
        </div>
      )}
    </>
  );
};
