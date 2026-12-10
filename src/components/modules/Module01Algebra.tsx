import React, {useMemo, useState} from 'react';
import {SimulationParams} from '../../types/risk';

interface Module01AlgebraProps {
  params: SimulationParams;
  onUpdateParams: (next: SimulationParams) => void;
  onNextModule: () => void;
}

type TheoryTab = 'exposure' | 'tradeoff' | 'bullwhip' | 'tail';

export const Module01Algebra: React.FC<Module01AlgebraProps> = ({
  params,
  onUpdateParams,
  onNextModule,
}) => {
  const [activeTab, setActiveTab] = useState<TheoryTab>('exposure');
  const [impactUnitWan, setImpactUnitWan] = useState<number>(850);
  const [exposureCoeff, setExposureCoeff] = useState<number>(1.2);
  const [holdingCostPerDay, setHoldingCostPerDay] = useState<number>(6.5);
  const [leadTimeTier, setLeadTimeTier] = useState<number>(14);

  const pProb = params.disruptionProb / 100;
  const mitigationFactor = 1 - Math.min(0.75, params.backupSwitchRatio / 130 + params.safetyStockDays / 100);

  const metrics = useMemo(() => {
    const rawExposure = pProb * impactUnitWan * exposureCoeff;
    const residualExposure = rawExposure * mitigationFactor;
    const riskReductionPct = ((rawExposure - residualExposure) / Math.max(1, rawExposure)) * 100;
    const bullwhipIndex = Number(
      (1 + (2 * leadTimeTier) / 10 + (2 * leadTimeTier * leadTimeTier) / 220).toFixed(2)
    );
    return {
      rawExposure: Number(rawExposure.toFixed(1)),
      residualExposure: Number(residualExposure.toFixed(1)),
      riskReductionPct: Number(riskReductionPct.toFixed(1)),
      bullwhipIndex,
    };
  }, [pProb, impactUnitWan, exposureCoeff, mitigationFactor, leadTimeTier]);

  // Trade-off curve across buffer days 2..45
  const tradeoffData = useMemo(() => {
    const rows: Array<{days: number; holding: number; stockout: number; total: number}> = [];
    for (let d = 2; d <= 44; d += 2) {
      const holding = d * holdingCostPerDay;
      const stockout = pProb * impactUnitWan * exposureCoeff * Math.exp(-d / 12.5);
      rows.push({
        days: d,
        holding: Number(holding.toFixed(1)),
        stockout: Number(stockout.toFixed(1)),
        total: Number((holding + stockout).toFixed(1)),
      });
    }
    const opt = rows.reduce((best, r) => (r.total < best.total ? r : best), rows[0]);
    return {rows, opt};
  }, [holdingCostPerDay, pProb, impactUnitWan, exposureCoeff]);

  // SVG scales for tradeoff curve
  const maxCost = Math.max(...tradeoffData.rows.map((r) => r.total), 100);
  const chartW = 520;
  const chartH = 240;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 34;

  const toX = (days: number) => padL + ((days - 2) / 42) * (chartW - padL - padR);
  const toY = (val: number) => padT + (1 - val / (maxCost * 1.08)) * (chartH - padT - padB);

  const buildPath = (key: 'holding' | 'stockout' | 'total') =>
    tradeoffData.rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${toX(r.days).toFixed(1)} ${toY(r[key]).toFixed(1)}`)
      .join(' ');

  // Sensitivity curves for RE(P) across 3 exposure weights
  const reCurves = useMemo(() => {
    const probs = [5, 10, 15, 20, 25, 30, 35, 40, 45];
    const tiers = [
      {label: '低暴露节点 (E=0.8)', e: 0.8, color: '#64748B'},
      {label: '当前设定 (E=' + exposureCoeff.toFixed(1) + ')', e: exposureCoeff, color: '#1E3A5F'},
      {label: '关键瓶颈 (E=1.6)', e: 1.6, color: '#B45309'},
    ];
    const maxRe = 0.45 * impactUnitWan * 1.6 * 1.05;
    return {probs, tiers, maxRe};
  }, [exposureCoeff, impactUnitWan]);

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Intro & Theory Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900">
            供应链风险代数体系与数理损失函数实验
          </h2>
          <p className="text-[13px] text-slate-500 leading-relaxed">
            通过调整概率、单次断供损失、暴露系数与缓冲成本参数，直观观察固有风险、残余风险与最优安全库存均衡点 B* 的动态变化。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {(
            [
              {id: 'exposure', label: '风险暴露代数'},
              {id: 'tradeoff', label: '缓冲成本权衡'},
              {id: 'bullwhip', label: '牛鞭效应系数'},
              {id: 'tail', label: '损失分布函数'},
            ] as Array<{id: TheoryTab; label: string}>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-white text-[#1E3A5F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Formula & KPI Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Formula & Interactive Parameter Slicers */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <div className="text-xs font-medium text-slate-500">核心数理表达</div>
            <div className="mt-2 p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200/70 font-mono text-[13px] text-slate-800 space-y-1.5">
              {activeTab === 'exposure' && (
                <>
                  <div>RE_raw = P × I × E</div>
                  <div>RE_res = RE_raw × (1 - M(B_I, R_b))</div>
                </>
              )}
              {activeTab === 'tradeoff' && (
                <>
                  <div>TC(B) = c_h · B + P · I · E · exp(-B / τ)</div>
                  <div>B* = argmin TC(B) = {tradeoffData.opt.days} 天</div>
                </>
              )}
              {activeTab === 'bullwhip' && (
                <>
                  <div>Var(Q) / Var(D) ≥ 1 + (2L / p) + (2L² / p²)</div>
                  <div>当前放大倍数 BWI = {metrics.bullwhipIndex}×</div>
                </>
              )}
              {activeTab === 'tail' && (
                <>
                  <div>L_total = Σ I_i · Bern(p_i) + c_d · |ΔD|</div>
                  <div>CVaR_α = E[ L | L ≥ VaR_α ]</div>
                </>
              )}
            </div>
          </div>

          {/* Interactive Parameters */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">风险事件发生概率 P</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {params.disruptionProb}%
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={45}
                value={params.disruptionProb}
                onChange={(e) => onUpdateParams({...params, disruptionProb: Number(e.target.value)})}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">单次中断基准损失 I</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {impactUnitWan} 万元
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={2500}
                step={50}
                value={impactUnitWan}
                onChange={(e) => setImpactUnitWan(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">节点暴露度权重 E</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {exposureCoeff.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.1}
                value={exposureCoeff}
                onChange={(e) => setExposureCoeff(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">单位库存日持有成本 c_h</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {holdingCostPerDay.toFixed(1)} 万元/天
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={15}
                step={0.5}
                value={holdingCostPerDay}
                onChange={(e) => setHoldingCostPerDay(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 font-medium">当前安全库存缓冲 B_I / 补货提前期 L</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {params.safetyStockDays}天 / {leadTimeTier}天
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="range"
                  min={3}
                  max={45}
                  value={params.safetyStockDays}
                  onChange={(e) => onUpdateParams({...params, safetyStockDays: Number(e.target.value)})}
                  className="w-full"
                />
                <input
                  type="range"
                  min={3}
                  max={30}
                  value={leadTimeTier}
                  onChange={(e) => setLeadTimeTier(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Output Metrics */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-500">固有风险暴露 RE_raw</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                {metrics.rawExposure} <span className="text-xs font-normal text-slate-500">万元</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-500">残余风险暴露 RE_res</div>
              <div className="mt-1 text-lg font-semibold text-[#0F766E] tabular-nums">
                {metrics.residualExposure} <span className="text-xs font-normal text-slate-500">万元</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-500">缓冲风险削减率</div>
              <div className="mt-1 text-lg font-semibold text-[#1E3A5F] tabular-nums">
                {metrics.riskReductionPct}%
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-500">理论最优库存 B*</div>
              <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                {tradeoffData.opt.days} 天
              </div>
            </div>
          </div>
        </div>

        {/* Right: Dual Live Visualizations */}
        <div className="lg:col-span-7 space-y-5">
          {/* Chart 1: Safety Stock vs Total Expected Cost U-Curve */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  安全库存缓冲与期望总损失 U 型权衡曲线
                </h3>
                <p className="text-xs text-slate-500">
                  最优均衡点 B* = {tradeoffData.opt.days} 天（总期望成本 {tradeoffData.opt.total} 万元），当前设定 {params.safetyStockDays} 天
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-[#1E3A5F] inline-block" /> 总期望成本
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-[#D97706] inline-block" /> 缺货风险损失
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 bg-[#0F766E] inline-block" /> 库存持有成本
                </span>
              </div>
            </div>

            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto overflow-visible">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + t * (chartH - padT - padB);
                const val = Math.round(maxCost * 1.08 * (1 - t));
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* X axis labels */}
              {[2, 10, 18, 26, 34, 42].map((d) => (
                <text key={d} x={toX(d)} y={chartH - 10} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                  {d}天
                </text>
              ))}

              {/* Curves */}
              <path d={buildPath('holding')} fill="none" stroke="#0F766E" strokeWidth="1.8" strokeDasharray="4 3" />
              <path d={buildPath('stockout')} fill="none" stroke="#D97706" strokeWidth="1.8" />
              <path d={buildPath('total')} fill="none" stroke="#1E3A5F" strokeWidth="2.5" />

              {/* Optimal B* marker */}
              <line
                x1={toX(tradeoffData.opt.days)}
                y1={padT}
                x2={toX(tradeoffData.opt.days)}
                y2={chartH - padB}
                stroke="#0F766E"
                strokeDasharray="2 2"
              />
              <circle cx={toX(tradeoffData.opt.days)} cy={toY(tradeoffData.opt.total)} r="4.5" fill="#0F766E" stroke="#FFFFFF" strokeWidth="1.5" />
              <text
                x={Math.min(chartW - 60, toX(tradeoffData.opt.days) + 6)}
                y={toY(tradeoffData.opt.total) - 8}
                className="fill-[#0F766E] text-[10px] font-semibold font-mono"
              >
                B*={tradeoffData.opt.days}天
              </text>

              {/* Current B_I marker */}
              {params.safetyStockDays >= 2 && params.safetyStockDays <= 44 && (
                <line
                  x1={toX(params.safetyStockDays)}
                  y1={padT}
                  x2={toX(params.safetyStockDays)}
                  y2={chartH - padB}
                  stroke="#1E3A5F"
                  strokeWidth="1.2"
                  strokeOpacity="0.45"
                />
              )}
            </svg>
          </div>

          {/* Chart 2: Probability-Exposure Response Curves */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  不同暴露系数下的风险暴露线性响应曲线
                </h3>
                <p className="text-xs text-slate-500">
                  纵轴为固有风险暴露 RE_raw（万元），横轴为发生概率 P（%）
                </p>
              </div>
              <button
                type="button"
                onClick={onNextModule}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
              >
                下一步：载入行业实战案例 →
              </button>
            </div>

            <svg viewBox="0 0 520 190" className="w-full h-auto overflow-visible">
              {[0, 0.5, 1].map((t) => {
                const y = 16 + t * 140;
                const val = Math.round(reCurves.maxRe * (1 - t));
                return (
                  <g key={t}>
                    <line x1={48} y1={y} x2={502} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text x={40} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                      {val}
                    </text>
                  </g>
                );
              })}

              {reCurves.probs.map((p) => {
                const x = 48 + ((p - 5) / 40) * 454;
                return (
                  <text key={p} x={x} y={176} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                    {p}%
                  </text>
                );
              })}

              {reCurves.tiers.map((tier) => {
                const d = reCurves.probs
                  .map((p, idx) => {
                    const x = 48 + ((p - 5) / 40) * 454;
                    const re = (p / 100) * impactUnitWan * tier.e;
                    const y = 16 + (1 - re / reCurves.maxRe) * 140;
                    return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ');
                return <path key={tier.label} d={d} fill="none" stroke={tier.color} strokeWidth="2" />;
              })}

              {/* Current P point */}
              <circle
                cx={48 + ((Math.max(5, params.disruptionProb) - 5) / 40) * 454}
                cy={16 + (1 - metrics.rawExposure / reCurves.maxRe) * 140}
                r="4.5"
                fill="#1E3A5F"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </svg>

            <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-600">
              {reCurves.tiers.map((t) => (
                <span key={t.label} className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 inline-block" style={{backgroundColor: t.color}} />
                  {t.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
