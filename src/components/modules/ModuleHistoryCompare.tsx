import React, {useMemo, useState} from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  GitCompare,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {CaseStudy, ExperimentSnapshot} from '../../types/risk';

interface ModuleHistoryCompareProps {
  snapshots: ExperimentSnapshot[];
  cases: CaseStudy[];
  activeCase: CaseStudy;
  onSaveCurrentSnapshot: (customName?: string) => void;
  onGenerateBenchmarkPair: () => void;
  onLoadSnapshot: (snapshot: ExperimentSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onRenameSnapshot: (id: string, name: string) => void;
  onClearAll: () => void;
}

const SERIES_COLORS = ['#1E3A5F', '#0F766E', '#D97706', '#6D28D9'];

const SHOCK_LABELS: Record<string, string> = {
  supply_disruption: '单源断供冲击',
  demand_surge: '需求脉冲激增',
  logistics_congestion: '物流通道梗阻',
  compound_crisis: '复合叠加危机',
};

export const ModuleHistoryCompare: React.FC<ModuleHistoryCompareProps> = ({
  snapshots,
  cases,
  activeCase,
  onSaveCurrentSnapshot,
  onGenerateBenchmarkPair,
  onLoadSnapshot,
  onDeleteSnapshot,
  onRenameSnapshot,
  onClearAll,
}) => {
  const [newLabel, setNewLabel] = useState('');
  const [caseFilter, setCaseFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    snapshots.slice(0, 3).map((s) => s.id)
  );
  const [baselineId, setBaselineId] = useState<string>(snapshots[0]?.id ?? '');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const prevTopIdRef = React.useRef<string | undefined>(snapshots[0]?.id);

  React.useEffect(() => {
    const topId = snapshots[0]?.id;
    if (topId && topId !== prevTopIdRef.current) {
      // Automatically include newly added top snapshots (up to 4)
      const latestIds = snapshots.slice(0, Math.min(4, snapshots.length)).map((s) => s.id);
      setSelectedIds(latestIds);
      if (snapshots.length >= 2) {
        setBaselineId(snapshots[1].id);
      } else {
        setBaselineId(topId);
      }
    }
    prevTopIdRef.current = topId;
  }, [snapshots]);

  const filteredSnapshots = useMemo(() => {
    if (caseFilter === 'all') return snapshots;
    return snapshots.filter((s) => s.caseId === caseFilter);
  }, [snapshots, caseFilter]);

  // Keep selectedIds synced with existing snapshots
  const activeSelected = useMemo(() => {
    const valid = selectedIds.filter((id) => snapshots.some((s) => s.id === id));
    if (valid.length > 0) {
      return valid
        .map((id) => snapshots.find((s) => s.id === id)!)
        .slice(0, 4);
    }
    return snapshots.slice(0, Math.min(3, snapshots.length));
  }, [selectedIds, snapshots]);

  const effectiveBaseline =
    activeSelected.find((s) => s.id === baselineId) ?? activeSelected[0] ?? null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const valid = prev.filter((pid) => snapshots.some((s) => s.id === pid));
      if (valid.includes(id)) {
        if (valid.length <= 1) return valid;
        return valid.filter((pid) => pid !== id);
      }
      if (valid.length >= 4) {
        return [...valid.slice(1), id];
      }
      return [...valid, id];
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrentSnapshot(newLabel.trim() || undefined);
    setNewLabel('');
  };

  const handleExportCompareCsv = () => {
    if (activeSelected.length === 0) return;
    const headers = ['对比维度', ...activeSelected.map((s) => `"${s.name} (${s.caseTitle})"`)];
    const rows: Array<[string, ...Array<string | number>]> = [
      ['行业案例', ...activeSelected.map((s) => s.industry)],
      ['供应中断概率(%)', ...activeSelected.map((s) => s.params.disruptionProb)],
      ['需求波动率(%)', ...activeSelected.map((s) => s.params.demandVolatility)],
      ['物流延迟(天)', ...activeSelected.map((s) => s.params.logisticsDelayDays)],
      ['安全库存缓冲(天)', ...activeSelected.map((s) => s.params.safetyStockDays)],
      ['备用切换比例(%)', ...activeSelected.map((s) => s.params.backupSwitchRatio)],
      ['韧性预算上限(万元)', ...activeSelected.map((s) => s.budgetLimitWan)],
      ['推荐韧性方案', ...activeSelected.map((s) => `"${s.metrics.recommendedPlanName}"`)],
      ['30周 OTIF 谷值(%)', ...activeSelected.map((s) => s.metrics.minOtif)],
      ['30周累计仿真损失(万元)', ...activeSelected.map((s) => s.metrics.simTotalLoss)],
      ['期望年化损失均值(万元)', ...activeSelected.map((s) => s.metrics.meanLoss)],
      ['在险价值 VaR(万元)', ...activeSelected.map((s) => s.metrics.varValue)],
      ['尾部条件风险 CVaR(万元)', ...activeSelected.map((s) => s.metrics.cvarValue)],
      ['预期净收益 ROI(万元)', ...activeSelected.map((s) => s.metrics.netBenefit)],
      ['冲击后恢复周期(天)', ...activeSelected.map((s) => s.metrics.recoveryDays)],
      ['优化后 OTIF(%)', ...activeSelected.map((s) => s.metrics.otifAfter)],
    ];
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sc_risk_comparison_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Overlay SVG scales for 30-week OTIF comparison
  const W = 560;
  const H = 220;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const toX = (week: number) => padL + ((week - 1) / 29) * (W - padL - padR);
  const toYOtif = (otif: number) => padT + (1 - Math.max(0, otif - 30) / 72) * (H - padT - padB);

  // Grouped Loss Bar Chart scale
  const maxLossVal = Math.max(
    ...activeSelected.flatMap((s) => [
      s.metrics.simTotalLoss,
      s.metrics.meanLoss,
      s.metrics.varValue,
      s.metrics.cvarValue,
    ]),
    100
  );

  const renderDelta = (
    current: number,
    base: number,
    unit: string,
    higherIsBetter: boolean
  ) => {
    const diff = Number((current - base).toFixed(1));
    if (Math.abs(diff) < 0.05) {
      return <span className="text-[11px] text-slate-400 font-mono ml-1.5">持平</span>;
    }
    const improved = higherIsBetter ? diff > 0 : diff < 0;
    const sign = diff > 0 ? '+' : '';
    return (
      <span
        className={`text-[11px] font-mono ml-1.5 ${
          improved ? 'text-[#047857]' : 'text-[#B91C1C]'
        }`}
      >
        {sign}
        {diff}
        {unit}
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Top Action & Snapshot Capture Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              实验参数与绩效历史记录并排对比
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              保存不同韧性配置（如安全库存水平、双源替代比例、预算约束）的实验快照，支持最多 4 组方案并排量化对比。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGenerateBenchmarkPair}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F766E] text-white hover:bg-[#0D655E] transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" /> 一键生成「基线 vs 韧性优化」对比样本
            </button>
            {activeSelected.length >= 2 && (
              <button
                type="button"
                onClick={handleExportCompareCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" /> 导出对比 CSV
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100"
        >
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={`为「${activeCase.title}」当前配置命名，例如：双源35%+库存18天`}
              className="flex-1 min-w-[220px] max-w-md px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1E3A5F]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
            >
              <BookmarkPlus className="h-3.5 w-3.5" /> 保存当前实验快照
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <label htmlFor="history-case-filter" className="text-slate-500">
              按案例筛选
            </label>
            <select
              id="history-case-filter"
              value={caseFilter}
              onChange={(e) => setCaseFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="all">全部案例 ({snapshots.length})</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.industry}] {c.title}
                </option>
              ))}
            </select>
            {snapshots.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs text-slate-400 hover:text-[#B91C1C] transition-colors"
              >
                清空记录
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Empty State */}
      {snapshots.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
            <GitCompare className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-800">暂无已保存的实验对比快照</div>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            您可以在调整任意安全库存、备用供应商切换率或冲击参数后点击「保存当前实验快照」，也可以直接生成一组「基线 vs 韧性优化」对比样本进行并排分析。
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGenerateBenchmarkPair}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
            >
              <Sparkles className="h-3.5 w-3.5" /> 一键生成对比样本
            </button>
            <button
              type="button"
              onClick={() => onSaveCurrentSnapshot()}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              仅保存当前状态
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Snapshot History Selector Strip */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                历史实验快照台账（勾选 2–4 条进入下方并排对比）
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                已选中 {activeSelected.length} / 4 条对比
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {filteredSnapshots.map((snap) => {
                const selIdx = activeSelected.findIndex((s) => s.id === snap.id);
                const isSelected = selIdx !== -1;
                const isBase = effectiveBaseline?.id === snap.id;
                const color = isSelected ? SERIES_COLORS[selIdx % SERIES_COLORS.length] : '#94A3B8';

                return (
                  <div
                    key={snap.id}
                    className={`rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.025]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(snap.id)}
                            className="h-4 w-4 rounded border-slate-300 accent-[#1E3A5F] shrink-0"
                          />
                          {isSelected && (
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{backgroundColor: color}}
                            />
                          )}
                          {editingId === snap.id ? (
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  onRenameSnapshot(snap.id, editingName.trim() || snap.name);
                                  setEditingId(null);
                                }
                              }}
                              onBlur={() => {
                                onRenameSnapshot(snap.id, editingName.trim() || snap.name);
                                setEditingId(null);
                              }}
                              autoFocus
                              className="text-xs font-semibold text-slate-900 border border-slate-300 rounded px-1.5 py-0.5 w-full"
                            />
                          ) : (
                            <span className="text-[13px] font-semibold text-slate-900 truncate">
                              {snap.name}
                            </span>
                          )}
                        </label>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(snap.id);
                              setEditingName(snap.name);
                            }}
                            title="重命名"
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSnapshot(snap.id)}
                            title="删除快照"
                            className="p-1 text-slate-400 hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-500 truncate">
                        {snap.industry} · {snap.caseTitle} · {snap.createdAt}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums bg-[#F8FAFC] p-2 rounded-lg">
                      <div>
                        <div className="text-slate-400">OTIF谷值</div>
                        <div className="font-semibold text-slate-800">{snap.metrics.minOtif}%</div>
                      </div>
                      <div>
                        <div className="text-slate-400">VaR</div>
                        <div className="font-semibold text-slate-800">
                          {Math.round(snap.metrics.varValue)}万
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">恢复</div>
                        <div className="font-semibold text-slate-800">
                          {snap.metrics.recoveryDays}天
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isSelected) toggleSelect(snap.id);
                          setBaselineId(snap.id);
                        }}
                        className={`font-medium ${
                          isBase ? 'text-[#0F766E]' : 'text-slate-500 hover:text-[#1E3A5F]'
                        }`}
                      >
                        {isBase ? '当前对比基准' : '设为基准'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadSnapshot(snap)}
                        className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" /> 载入实验室
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Visual Side-by-Side Comparison Charts */}
          {activeSelected.length >= 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Chart 1: 30-Week OTIF Overlay */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      30周 OTIF 交付韧性演化曲线叠加对比
                    </h3>
                    <p className="text-xs text-slate-500">
                      对比各策略配置在冲击期的交付抗跌能力与恢复爬坡速度
                    </p>
                  </div>
                </div>

                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
                  {[40, 60, 80, 100].map((v) => {
                    const y = toYOtif(v);
                    return (
                      <g key={v}>
                        <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                        <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                          {v}%
                        </text>
                      </g>
                    );
                  })}
                  {[1, 5, 10, 15, 20, 25, 30].map((w) => (
                    <text key={w} x={toX(w)} y={H - 8} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                      W{w}
                    </text>
                  ))}

                  {activeSelected.map((snap, idx) => {
                    const color = SERIES_COLORS[idx % SERIES_COLORS.length];
                    const path = snap.otifSeries
                      .map(
                        (pt, i) =>
                          `${i === 0 ? 'M' : 'L'} ${toX(pt.week).toFixed(1)} ${toYOtif(pt.otif).toFixed(1)}`
                      )
                      .join(' ');
                    return (
                      <path
                        key={snap.id}
                        d={path}
                        fill="none"
                        stroke={color}
                        strokeWidth={snap.id === effectiveBaseline?.id ? 2.4 : 2}
                        strokeDasharray={snap.id === effectiveBaseline?.id ? undefined : '5 3'}
                      />
                    );
                  })}
                </svg>

                <div className="flex flex-wrap gap-4 text-[11px] text-slate-600 pt-1">
                  {activeSelected.map((snap, idx) => (
                    <span key={snap.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-3 h-0.5 inline-block"
                        style={{backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length]}}
                      />
                      {snap.name}
                    </span>
                  ))}
                </div>
              </div>

              {/* Chart 2: Grouped Financial Loss & VaR Comparison */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    核心财务风险指标并排对比（万元）
                  </h3>
                  <p className="text-xs text-slate-500">
                    横向比较 30周累计损失、年化期望损失、VaR 及极端尾部 CVaR
                  </p>
                </div>

                <div className="space-y-3.5 pt-1">
                  {(
                    [
                      {key: 'simTotalLoss', label: '30周累计仿真损失'},
                      {key: 'meanLoss', label: '年化期望损失均值'},
                      {key: 'varValue', label: '在险价值 VaR'},
                      {key: 'cvarValue', label: '尾部条件风险 CVaR'},
                    ] as const
                  ).map((metric) => (
                    <div key={metric.key} className="space-y-1.5">
                      <div className="text-xs font-medium text-slate-700">{metric.label}</div>
                      <div className="space-y-1">
                        {activeSelected.map((snap, idx) => {
                          const val = snap.metrics[metric.key];
                          const pct = Math.max(3, Math.round((val / (maxLossVal * 1.05)) * 100));
                          const color = SERIES_COLORS[idx % SERIES_COLORS.length];
                          return (
                            <div key={snap.id} className="flex items-center gap-2 text-[11px] tabular-nums">
                              <span className="w-28 truncate text-slate-500">{snap.name}</span>
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-200"
                                  style={{width: `${pct}%`, backgroundColor: color}}
                                />
                              </div>
                              <span className="font-mono font-semibold text-slate-800 w-16 text-right">
                                {Math.round(val).toLocaleString('zh-CN')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Side-by-Side Parameter & Performance Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  参数配置与供应链绩效并排对比矩阵
                </h3>
                <p className="text-xs text-slate-500">
                  以「{effectiveBaseline?.name}」作为对比基准，后续列自动标注差值 Δ（绿色代表绩效改善，红色代表承压加剧）
                </p>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3 w-48">对比维度 / 指标</th>
                  {activeSelected.map((snap, idx) => (
                    <th key={snap.id} className="py-2.5 px-3 min-w-[180px]">
                      <div className="flex items-center gap-1.5 text-slate-900 font-semibold">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length]}}
                        />
                        <span className="truncate">{snap.name}</span>
                      </div>
                      <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                        {snap.industry} · {snap.id === effectiveBaseline?.id ? '对比基准' : snap.createdAt}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {/* Group 1: Strategy Parameters */}
                <tr className="bg-slate-50/70">
                  <td colSpan={activeSelected.length + 1} className="py-1.5 px-3 text-[11px] font-semibold text-slate-500">
                    一、韧性策略与风险边界参数
                  </td>
                </tr>
                {(
                  [
                    {label: '供应中断概率 Ps', get: (s: ExperimentSnapshot) => s.params.disruptionProb, unit: '%'},
                    {label: '需求波动率 σd', get: (s: ExperimentSnapshot) => s.params.demandVolatility, unit: '%'},
                    {label: '物流延迟时间 ΔL', get: (s: ExperimentSnapshot) => s.params.logisticsDelayDays, unit: '天'},
                    {label: '安全库存缓冲 BI', get: (s: ExperimentSnapshot) => s.params.safetyStockDays, unit: '天'},
                    {label: '备用切换比例 Rb', get: (s: ExperimentSnapshot) => s.params.backupSwitchRatio, unit: '%'},
                    {label: '价格汇率冲击 ΔC', get: (s: ExperimentSnapshot) => s.params.priceShockPct, unit: '%'},
                    {label: '年度韧性预算上限', get: (s: ExperimentSnapshot) => s.budgetLimitWan, unit: '万'},
                  ] as const
                ).map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 text-slate-600">{row.label}</td>
                    {activeSelected.map((snap) => (
                      <td key={snap.id} className="py-2 px-3 font-mono text-slate-800">
                        {row.get(snap)}
                        {row.unit}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="hover:bg-slate-50/60">
                  <td className="py-2 px-3 text-slate-600">动态冲击情景</td>
                  {activeSelected.map((snap) => (
                    <td key={snap.id} className="py-2 px-3 text-slate-700">
                      {SHOCK_LABELS[snap.shockPreset] ?? snap.shockPreset}
                    </td>
                  ))}
                </tr>
                <tr className="hover:bg-slate-50/60">
                  <td className="py-2 px-3 text-slate-600">推荐韧性组合</td>
                  {activeSelected.map((snap) => (
                    <td key={snap.id} className="py-2 px-3 font-medium text-[#1E3A5F]">
                      {snap.metrics.recommendedPlanName}
                    </td>
                  ))}
                </tr>

                {/* Group 2: Performance Metrics with Delta */}
                <tr className="bg-slate-50/70">
                  <td colSpan={activeSelected.length + 1} className="py-1.5 px-3 text-[11px] font-semibold text-slate-500">
                    二、供应链交付与财务风险绩效（含相对基准差值 Δ）
                  </td>
                </tr>
                {(
                  [
                    {
                      label: '30周 OTIF 最低谷值',
                      get: (s: ExperimentSnapshot) => s.metrics.minOtif,
                      unit: '%',
                      higherIsBetter: true,
                    },
                    {
                      label: '优化后交付能力 OTIF',
                      get: (s: ExperimentSnapshot) => s.metrics.otifAfter,
                      unit: '%',
                      higherIsBetter: true,
                    },
                    {
                      label: '冲击后恢复周期 (TTR)',
                      get: (s: ExperimentSnapshot) => s.metrics.recoveryDays,
                      unit: '天',
                      higherIsBetter: false,
                    },
                    {
                      label: '30周累计仿真损失',
                      get: (s: ExperimentSnapshot) => s.metrics.simTotalLoss,
                      unit: '万',
                      higherIsBetter: false,
                    },
                    {
                      label: '年化期望损失均值',
                      get: (s: ExperimentSnapshot) => s.metrics.meanLoss,
                      unit: '万',
                      higherIsBetter: false,
                    },
                    {
                      label: '在险价值 VaR',
                      get: (s: ExperimentSnapshot) => s.metrics.varValue,
                      unit: '万',
                      higherIsBetter: false,
                    },
                    {
                      label: '尾部条件风险 CVaR',
                      get: (s: ExperimentSnapshot) => s.metrics.cvarValue,
                      unit: '万',
                      higherIsBetter: false,
                    },
                    {
                      label: '预期净风险收益 (ROI)',
                      get: (s: ExperimentSnapshot) => s.metrics.netBenefit,
                      unit: '万',
                      higherIsBetter: true,
                    },
                  ] as const
                ).map((row) => {
                  const baseVal = effectiveBaseline ? row.get(effectiveBaseline) : 0;
                  return (
                    <tr key={row.label} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-medium text-slate-700">{row.label}</td>
                      {activeSelected.map((snap) => {
                        const val = row.get(snap);
                        const isBase = snap.id === effectiveBaseline?.id;
                        return (
                          <td key={snap.id} className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            <span>
                              {val.toLocaleString('zh-CN')}
                              {row.unit}
                            </span>
                            {isBase ? (
                              <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                                <Check className="h-3 w-3 inline mr-0.5" />
                                基准
                              </span>
                            ) : (
                              effectiveBaseline &&
                              renderDelta(val, baseVal, row.unit, row.higherIsBetter)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
