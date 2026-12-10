import React from 'react';
import {RefreshCw} from 'lucide-react';
import {MonteCarloResult} from '../../types/risk';
import {MonteCarloConfig} from '../../utils/riskEngine';

interface Module07MonteCarloProps {
  mcConfig: MonteCarloConfig;
  onChangeMcConfig: (next: MonteCarloConfig) => void;
  result: MonteCarloResult;
  onNextModule: () => void;
}

export const Module07MonteCarlo: React.FC<Module07MonteCarloProps> = ({
  mcConfig,
  onChangeMcConfig,
  result,
  onNextModule,
}) => {
  const maxFreq = Math.max(...result.bins.map((b) => b.frequency), 5);
  const W = 680;
  const H = 250;
  const padL = 46;
  const padR = 20;
  const padT = 24;
  const padB = 34;

  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const barW = plotW / result.bins.length;

  const minRange = result.bins[0]?.rangeStart ?? 0;
  const maxRange = result.bins[result.bins.length - 1]?.rangeEnd ?? 1;
  const valToX = (v: number) =>
    padL + ((v - minRange) / Math.max(1, maxRange - minRange)) * plotW;

  const maxTornadoSwing = Math.max(...result.sensitivity.map((s) => s.highImpact), 100);

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Control Slicers */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              蒙特卡洛随机扰动压力测试与尾部分布 (VaR / CVaR)
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              联合抽样供应断供事件、需求正态波动、物流随机延误及系统相关系数 ρ，定量测算极端尾部风险损失。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onChangeMcConfig({
                  ...mcConfig,
                  seed: (mcConfig.seed ?? 202612) + 7919,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" /> 重新随机抽样
            </button>
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              下一步：韧性与恢复策略优化 →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">抽样次数</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {[1000, 2000, 5000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeMcConfig({...mcConfig, iterations: n})}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors ${
                      mcConfig.iterations === n
                        ? 'bg-white text-[#1E3A5F] font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {n}次
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">置信水平</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {[90, 95, 99].map((cl) => (
                  <button
                    key={cl}
                    type="button"
                    onClick={() => onChangeMcConfig({...mcConfig, confidenceLevel: cl})}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors ${
                      mcConfig.confidenceLevel === cl
                        ? 'bg-white text-[#1E3A5F] font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cl}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label htmlFor="mc-rho" className="text-slate-600 font-medium whitespace-nowrap">
              系统相关性系数 ρ
            </label>
            <input
              id="mc-rho"
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              value={mcConfig.correlationRho}
              onChange={(e) =>
                onChangeMcConfig({...mcConfig, correlationRho: Number(e.target.value)})
              }
              className="w-28"
            />
            <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums w-10">
              {mcConfig.correlationRho.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">期望年化损失均值</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {result.meanLoss.toLocaleString('zh-CN')} <span className="text-xs font-normal">万</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">损失标准差 σ</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {result.stdDev.toLocaleString('zh-CN')} <span className="text-xs font-normal">万</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{result.confidenceLevel}% 在险价值 VaR</div>
          <div className="text-xl font-semibold text-[#B45309] mt-1">
            {result.varValue.toLocaleString('zh-CN')} <span className="text-xs font-normal">万</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{result.confidenceLevel}% 条件风险 CVaR</div>
          <div className="text-xl font-semibold text-[#B91C1C] mt-1">
            {result.cvarValue.toLocaleString('zh-CN')} <span className="text-xs font-normal">万</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">模拟极端最大损失</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {result.maxLoss.toLocaleString('zh-CN')} <span className="text-xs font-normal">万</span>
          </div>
        </div>
      </div>

      {/* Main Visualizations: Histogram + Tornado & Scenario Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Histogram */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                随机损失概率分布直方图与尾部 VaR 阈值
              </h3>
              <p className="text-xs text-slate-500">
                红色柱体代表超出 {result.confidenceLevel}% VaR 置信阈值的极端尾部损失区域
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1E3A5F]" /> 常态区间
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" /> 尾部区间
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + t * plotH;
              const pct = (maxFreq * (1 - t)).toFixed(1);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {pct}%
                  </text>
                </g>
              );
            })}

            {result.bins.map((bin, idx) => {
              const bh = (bin.frequency / (maxFreq * 1.08)) * plotH;
              const x = padL + idx * barW + 1.5;
              const y = padT + plotH - bh;
              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={Math.max(4, barW - 3)}
                    height={Math.max(1, bh)}
                    rx="2"
                    fill={bin.isTail95 ? '#DC2626' : '#1E3A5F'}
                    fillOpacity={bin.isTail95 ? 0.78 : 0.82}
                  />
                  {idx % 3 === 0 && (
                    <text
                      x={x + barW / 2}
                      y={H - 10}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {bin.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Mean marker */}
            <line
              x1={valToX(result.meanLoss)}
              y1={padT}
              x2={valToX(result.meanLoss)}
              y2={padT + plotH}
              stroke="#0F766E"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <text
              x={valToX(result.meanLoss)}
              y={padT - 6}
              textAnchor="middle"
              className="fill-[#0F766E] text-[10px] font-mono font-semibold"
            >
              均值 {Math.round(result.meanLoss)}
            </text>

            {/* VaR marker */}
            <line
              x1={valToX(result.varValue)}
              y1={padT}
              x2={valToX(result.varValue)}
              y2={padT + plotH}
              stroke="#B45309"
              strokeWidth="1.8"
              strokeDasharray="3 2"
            />
            <text
              x={valToX(result.varValue)}
              y={padT + 10}
              textAnchor="middle"
              className="fill-[#B45309] text-[10px] font-mono font-semibold"
            >
              VaR {Math.round(result.varValue)}
            </text>

            {/* CVaR marker */}
            <line
              x1={Math.min(W - padR, valToX(result.cvarValue))}
              y1={padT}
              x2={Math.min(W - padR, valToX(result.cvarValue))}
              y2={padT + plotH}
              stroke="#B91C1C"
              strokeWidth="1.8"
            />
            <text
              x={Math.min(W - padR - 20, valToX(result.cvarValue))}
              y={padT - 6}
              textAnchor="middle"
              className="fill-[#B91C1C] text-[10px] font-mono font-semibold"
            >
              CVaR {Math.round(result.cvarValue)}
            </text>
          </svg>
        </div>

        {/* Right: Sensitivity Tornado + Stress Scenarios */}
        <div className="lg:col-span-5 space-y-5">
          {/* Sensitivity Tornado */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                单因素敏感性龙卷风图 (Tornado Analysis)
              </h3>
              <p className="text-xs text-slate-500">
                各风险参数 ±30% 波动对期望年化损失的影响跨度（万元）
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {result.sensitivity.map((item) => {
                const lowPct = (item.lowImpact / (maxTornadoSwing * 1.05)) * 100;
                const highPct = (item.highImpact / (maxTornadoSwing * 1.05)) * 100;
                return (
                  <div key={item.factor} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.factor}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        跨度 ±{Math.round(item.swing / 2)} 万
                      </span>
                    </div>
                    <div className="relative h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 bg-[#1E3A5F]/80 rounded-full"
                        style={{
                          left: `${Math.max(0, lowPct * 0.65)}%`,
                          width: `${Math.max(8, highPct - lowPct * 0.65)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stress Scenario Contrast */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">三类情景压力损失对比</h3>
            <div className="space-y-2.5 text-xs tabular-nums">
              {[
                {label: '基准常态情景 (50%分位)', val: result.scenarioComparison.baseline, color: '#0F766E'},
                {label: '中度承压情景 (75%分位)', val: result.scenarioComparison.moderate, color: '#D97706'},
                {label: '极端尾部情景 (99%分位)', val: result.scenarioComparison.extreme99, color: '#DC2626'},
              ].map((sc) => {
                const wPct = Math.round(
                  (sc.val / Math.max(1, result.scenarioComparison.extreme99)) * 100
                );
                return (
                  <div key={sc.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-600">{sc.label}</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {sc.val.toLocaleString('zh-CN')} 万元
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{width: `${wPct}%`, backgroundColor: sc.color}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
