import React from 'react';
import {CheckCircle2} from 'lucide-react';
import {CaseStudy, MonteCarloResult, SimulationParams} from '../../types/risk';
import {optimizeResilienceStrategies} from '../../utils/riskEngine';

interface Module08ResilienceProps {
  caseStudy: CaseStudy;
  params: SimulationParams;
  mcResult: MonteCarloResult;
  budgetLimitWan: number;
  onChangeBudget: (val: number) => void;
  targetOtif: number;
  onChangeTargetOtif: (val: number) => void;
  onApplyRecommendedParams: (next: SimulationParams) => void;
  onNextModule: () => void;
}

export const Module08Resilience: React.FC<Module08ResilienceProps> = ({
  caseStudy,
  params,
  mcResult,
  budgetLimitWan,
  onChangeBudget,
  targetOtif,
  onChangeTargetOtif,
  onApplyRecommendedParams,
  onNextModule,
}) => {
  const {portfolios, recommended, recoveryCurve} = optimizeResilienceStrategies(
    caseStudy,
    params,
    budgetLimitWan,
    targetOtif,
    mcResult.varValue
  );

  // Pareto SVG scales
  const W = 520;
  const H = 220;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 32;

  const maxInv = Math.max(...portfolios.map((p) => p.investment), 100);
  const maxRed = Math.max(...portfolios.map((p) => p.expectedLossReduction), 100);
  const toXP = (inv: number) => padL + (inv / (maxInv * 1.1)) * (W - padL - padR);
  const toYP = (red: number) => padT + (1 - red / (maxRed * 1.15)) * (H - padT - padB);

  const paretoPath = portfolios
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toXP(p.investment).toFixed(1)} ${toYP(p.expectedLossReduction).toFixed(1)}`)
    .join(' ');

  // Recovery Triangle SVG scales
  const toXR = (day: number) => padL + (day / 45) * (W - padL - padR);
  const toYR = (otif: number) => padT + (1 - (otif - 50) / 52) * (H - padT - padB);

  const baseRecPath = recoveryCurve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toXR(pt.day).toFixed(1)} ${toYR(pt.baselineOtif).toFixed(1)}`)
    .join(' ');
  const optRecPath = recoveryCurve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toXR(pt.day).toFixed(1)} ${toYR(pt.optimizedOtif).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Constraint Slicers */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              供应链韧性组合优化与恢复三角（Resilience Triangle）求解
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              设置应急预算约束与目标交付服务水平，在安全库存、双源替代、应急物流与产能预留之间求解帕累托最优恢复方案。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!recommended) return;
                onApplyRecommendedParams({
                  ...params,
                  safetyStockDays: Math.min(45, Math.round(params.safetyStockDays + recommended.weights.safetyStock * 0.14)),
                  backupSwitchRatio: Math.min(90, Math.round(params.backupSwitchRatio + recommended.weights.dualSourcing * 0.65)),
                  logisticsDelayDays: Math.max(1, Math.round(params.logisticsDelayDays * (1 - recommended.weights.expediteLogistics / 140))),
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#0F766E] text-white hover:bg-[#0D655E] transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> 将最优策略同步至实验室参数
            </button>
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              下一步：Python算法脚本验证 →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600 font-medium">年度韧性建设预算上限</span>
              <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                {budgetLimitWan} 万元
              </span>
            </div>
            <input
              type="range"
              min={80}
              max={1500}
              step={20}
              value={budgetLimitWan}
              onChange={(e) => onChangeBudget(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600 font-medium">恢复后最低交付服务目标 (OTIF)</span>
              <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                ≥ {targetOtif.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={88}
              max={98.5}
              step={0.5}
              value={targetOtif}
              onChange={(e) => onChangeTargetOtif(Number(e.target.value))}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Dual Optimization Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pareto Frontier */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              投入成本 vs 期望损失削减（帕累托有效前沿）
            </h3>
            <p className="text-xs text-slate-500">
              绿色高亮节点为预算约束下净收益最大的推荐组合：{recommended?.name}
            </p>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + t * (H - padT - padB);
              const val = Math.round(maxRed * 1.15 * (1 - t));
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Budget vertical line */}
            <line
              x1={toXP(budgetLimitWan)}
              y1={padT}
              x2={toXP(budgetLimitWan)}
              y2={H - padB}
              stroke="#B45309"
              strokeDasharray="4 3"
            />
            <text
              x={toXP(budgetLimitWan)}
              y={padT + 10}
              textAnchor="middle"
              className="fill-[#B45309] text-[10px] font-mono"
            >
              预算线 {budgetLimitWan}万
            </text>

            <path d={paretoPath} fill="none" stroke="#1E3A5F" strokeWidth="2" />

            {portfolios.map((p) => {
              const x = toXP(p.investment);
              const y = toYP(p.expectedLossReduction);
              return (
                <g key={p.id}>
                  <circle
                    cx={x}
                    cy={y}
                    r={p.isOptimal ? 6.5 : 4.5}
                    fill={p.isOptimal ? '#0F766E' : '#1E3A5F'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={x}
                    y={H - 10}
                    textAnchor="middle"
                    className="fill-slate-400 text-[9px] font-mono"
                  >
                    {Math.round(p.investment)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Resilience Triangle Recovery Curve */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                冲击后服务恢复轨迹对比（韧性三角面积压缩）
              </h3>
              <p className="text-xs text-slate-500">
                恢复天数由基线缩短至 {recommended?.recoveryDays} 天，谷值跌幅明显收敛
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-slate-400 inline-block" /> 基线无优化
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0F766E] inline-block" /> 推荐韧性组合
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
            {[60, 75, 90, 100].map((v) => {
              const y = toYR(v);
              return (
                <g key={v}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {v}%
                  </text>
                </g>
              );
            })}
            {[0, 9, 18, 27, 36, 45].map((d) => (
              <text key={d} x={toXR(d)} y={H - 10} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                D{d}
              </text>
            ))}

            <path d={baseRecPath} fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 3" />
            <path d={optRecPath} fill="none" stroke="#0F766E" strokeWidth="2.5" />
          </svg>
        </div>
      </div>

      {/* Portfolio Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900">候选韧性组合配置与 ROI 评估矩阵</h3>
          <span className="text-xs text-slate-500">基于当前 {mcResult.confidenceLevel}% VaR ({mcResult.varValue} 万元) 测算</span>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
              <th className="py-2.5 px-3">方案名称</th>
              <th className="py-2.5 px-3">资源权重分配（库存 / 双源 / 物流 / 产能）</th>
              <th className="py-2.5 px-3 text-right">预算投入</th>
              <th className="py-2.5 px-3 text-right">预期损失削减</th>
              <th className="py-2.5 px-3 text-right">净风险收益</th>
              <th className="py-2.5 px-3 text-right">恢复周期</th>
              <th className="py-2.5 px-3 text-right">优化后 OTIF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[13px] tabular-nums">
            {portfolios.map((p) => (
              <tr
                key={p.id}
                className={p.isOptimal ? 'bg-[#0F766E]/[0.05] font-medium' : 'hover:bg-slate-50'}
              >
                <td className="py-2.5 px-3 text-slate-900">
                  {p.name}
                  {p.isOptimal && (
                    <span className="ml-2 text-xs text-[#0F766E] font-semibold">· 推荐最优</span>
                  )}
                </td>
                <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                  {p.weights.safetyStock}% / {p.weights.dualSourcing}% / {p.weights.expediteLogistics}% / {p.weights.capacityReserve}%
                </td>
                <td className="py-2.5 px-3 text-right font-mono">{p.investment} 万</td>
                <td className="py-2.5 px-3 text-right font-mono text-[#0F766E]">
                  -{p.expectedLossReduction} 万
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                  {p.netBenefit >= 0 ? `+${p.netBenefit}` : p.netBenefit} 万
                </td>
                <td className="py-2.5 px-3 text-right font-mono">{p.recoveryDays} 天</td>
                <td className="py-2.5 px-3 text-right font-mono">{p.otifAfter}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
