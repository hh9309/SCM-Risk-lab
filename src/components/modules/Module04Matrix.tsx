import React, {useMemo, useState} from 'react';
import {RiskCategory, RiskFactor} from '../../types/risk';
import {computeRiskScore, getRiskLevelLabel} from '../../utils/riskEngine';

interface Module04MatrixProps {
  risks: RiskFactor[];
  onNextModule: () => void;
}

type QuadrantFilter = 'all' | 'critical' | 'monitor' | 'mitigate' | 'watch';

export const Module04Matrix: React.FC<Module04MatrixProps> = ({risks, onNextModule}) => {
  const [selectedCell, setSelectedCell] = useState<{p: number; i: number} | null>(null);
  const [quadrant, setQuadrant] = useState<QuadrantFilter>('all');
  const [categorySlicer, setCategorySlicer] = useState<'全部' | RiskCategory>('全部');

  const activeRisks = useMemo(
    () =>
      risks.filter(
        (r) => r.active && (categorySlicer === '全部' || r.category === categorySlicer)
      ),
    [risks, categorySlicer]
  );

  const quadrantFilteredRisks = useMemo(() => {
    return activeRisks
      .filter((r) => {
        if (selectedCell) {
          return r.probability === selectedCell.p && r.impact === selectedCell.i;
        }
        const score = r.probability * r.impact;
        if (quadrant === 'critical') return score >= 15;
        if (quadrant === 'monitor') return score >= 9 && score < 15;
        if (quadrant === 'mitigate') return score >= 5 && score < 9;
        if (quadrant === 'watch') return score < 5;
        return true;
      })
      .sort((a, b) => computeRiskScore(b) - computeRiskScore(a));
  }, [activeRisks, selectedCell, quadrant]);

  const cellBg = (p: number, i: number) => {
    const product = p * i;
    if (product >= 15) return 'bg-[#FEF2F2] hover:bg-[#FEE2E2] border-[#FECACA]';
    if (product >= 9) return 'bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FDE68A]';
    if (product >= 5) return 'bg-[#F0F7FF] hover:bg-[#E0EFFE] border-[#BFDBFE]';
    return 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0]';
  };

  const maxScore = Math.max(...activeRisks.map((r) => computeRiskScore(r)), 20);

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Top Slicers */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            5×5 风险概率-影响热力矩阵与定量排序
          </h2>
          <p className="text-[13px] text-slate-500 mt-0.5">
            点击热力格点或象限切片器，联动过滤右侧定量评分榜单与可控度分布。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                {id: 'all', label: '全部象限'},
                {id: 'critical', label: '高危阻断区'},
                {id: 'monitor', label: '重点监控区'},
                {id: 'mitigate', label: '常规缓释区'},
                {id: 'watch', label: '低位观察区'},
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setSelectedCell(null);
                  setQuadrant(q.id);
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  quadrant === q.id && !selectedCell
                    ? 'bg-white text-[#1E3A5F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <select
            value={categorySlicer}
            onChange={(e) => setCategorySlicer(e.target.value as '全部' | RiskCategory)}
            className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
          >
            <option value="全部">全部风险类别</option>
            <option value="供应风险">供应风险</option>
            <option value="需求风险">需求风险</option>
            <option value="物流风险">物流风险</option>
            <option value="财务风险">财务风险</option>
            <option value="外部风险">外部风险</option>
          </select>
        </div>
      </div>

      {/* Main Split: 5x5 Matrix + Ranked Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 5x5 Heatmap */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">概率 × 影响热力矩阵</span>
            {selectedCell && (
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="text-xs text-[#1E3A5F] hover:underline"
              >
                清除格子选中 (P={selectedCell.p}, I={selectedCell.i})
              </button>
            )}
          </div>

          <div className="flex items-stretch gap-3">
            {/* Y-axis label */}
            <div className="flex flex-col justify-between py-4 text-[11px] text-slate-500 font-medium select-none w-10 text-right shrink-0">
              {[5, 4, 3, 2, 1].map((p) => (
                <div key={p} className="h-14 flex items-center justify-end font-mono tabular-nums">
                  P={p}
                </div>
              ))}
            </div>

            {/* 5x5 Grid */}
            <div className="flex-1 space-y-1.5">
              {[5, 4, 3, 2, 1].map((p) => (
                <div key={p} className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((i) => {
                    const cellRisks = activeRisks.filter(
                      (r) => r.probability === p && r.impact === i
                    );
                    const isSelected =
                      selectedCell?.p === p && selectedCell?.i === i;
                    return (
                      <button
                        key={`${p}-${i}`}
                        type="button"
                        onClick={() =>
                          setSelectedCell(isSelected ? null : {p, i})
                        }
                        className={`h-14 rounded-lg border p-1.5 flex flex-col justify-between text-left transition-all ${cellBg(
                          p,
                          i
                        )} ${isSelected ? 'ring-2 ring-[#1E3A5F]' : ''}`}
                      >
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {p * i}
                        </span>
                        {cellRisks.length > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-900 tabular-nums">
                              {cellRisks.length}项
                            </span>
                            <span className="text-[10px] font-mono text-slate-600 truncate max-w-[44px]">
                              {cellRisks[0].code.split('-')[1]}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}

              {/* X-axis labels */}
              <div className="grid grid-cols-5 gap-1.5 pt-1 text-center text-[11px] text-slate-500 font-mono tabular-nums">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i}>I={i}</div>
                ))}
              </div>
              <div className="text-center text-[11px] text-slate-400">
                影响严重度 (Impact, 1=轻微 ~ 5=灾难性)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            <span>高危阻断 ≥ 15 · 重点监控 9–14 · 常规缓释 5–8 · 低位观察 ≤ 4</span>
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              下一步：查看网络拓扑传导 →
            </button>
          </div>
        </div>

        {/* Right: Quantitative Ranking & Controllability Scatter */}
        <div className="lg:col-span-6 space-y-5">
          {/* Quantitative Score Ranking */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                定量风险值 (RPN) 优先级排序
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                显示 {quadrantFilteredRisks.length} 项
              </span>
            </div>

            {quadrantFilteredRisks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                当前格子或切片下无激活的风险因子
              </div>
            ) : (
              <div className="space-y-2.5">
                {quadrantFilteredRisks.map((r) => {
                  const score = computeRiskScore(r);
                  const level = getRiskLevelLabel(score);
                  const pct = Math.min(100, Math.round((score / maxScore) * 100));
                  return (
                    <div key={r.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="truncate font-medium text-slate-800">
                          <span className="font-mono text-slate-400 mr-1.5">{r.code}</span>
                          {r.name}
                        </div>
                        <div className="shrink-0 font-mono tabular-nums flex items-center gap-2">
                          <span style={{color: level.color}} className="font-medium">
                            {level.label}
                          </span>
                          <span className="font-semibold text-slate-900 w-10 text-right">
                            {score.toFixed(1)}
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{width: `${pct}%`, backgroundColor: level.color}}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controllability vs Risk Score Quadrant Plot */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="mb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                风险分值 vs 可控度二维决策分布
              </h3>
              <p className="text-xs text-slate-500">
                横轴为企业可控程度（1=外部难控 ~ 5=内部可控），纵轴为综合风险分值
              </p>
            </div>
            <svg viewBox="0 0 460 190" className="w-full h-auto overflow-visible">
              {/* Quadrant crosshair */}
              <line x1={240} y1={14} x2={240} y2={160} stroke="#CBD5E1" strokeDasharray="3 3" />
              <line x1={42} y1={85} x2={440} y2={85} stroke="#CBD5E1" strokeDasharray="3 3" />

              <text x={50} y={24} className="fill-slate-400 text-[10px]">
                难控高危 (需保险/备源转移)
              </text>
              <text x={335} y={24} className="fill-slate-400 text-[10px]">
                可控高危 (优先内部整改)
              </text>

              {[1, 2, 3, 4, 5].map((c) => {
                const x = 42 + ((c - 1) / 4) * 398;
                return (
                  <text key={c} x={x} y={178} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                    可控={c}
                  </text>
                );
              })}

              {activeRisks.map((r, idx) => {
                const score = computeRiskScore(r);
                const level = getRiskLevelLabel(score);
                // Small deterministic jitter to prevent identical coordinates overlapping completely
                const jitterX = ((idx % 3) - 1) * 7;
                const x = 42 + ((r.controllability - 1) / 4) * 398 + jitterX;
                const y = 160 - Math.min(1, score / 32) * 140;
                return (
                  <g key={r.id}>
                    <circle
                      cx={x}
                      cy={y}
                      r="6"
                      fill={level.color}
                      fillOpacity="0.82"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={x}
                      y={y - 9}
                      textAnchor="middle"
                      className="fill-slate-600 text-[9px] font-mono"
                    >
                      {r.code.split('-')[1]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
