import React, {useEffect, useMemo, useState} from 'react';
import {Pause, Play, RotateCcw, SkipForward} from 'lucide-react';
import {CaseStudy, SimulationParams} from '../../types/risk';
import {
  DynamicShockConfig,
  DynamicShockPreset,
  runDynamicPropagation,
} from '../../utils/riskEngine';

interface Module06SimulationProps {
  caseStudy: CaseStudy;
  params: SimulationParams;
  shockConfig: DynamicShockConfig;
  onChangeShockConfig: (next: DynamicShockConfig) => void;
  onNextModule: () => void;
}

const PRESETS: Array<{id: DynamicShockPreset; label: string; desc: string}> = [
  {id: 'supply_disruption', label: '单源断供冲击', desc: '上游关键物料停供引发装配欠产'},
  {id: 'demand_surge', label: '需求脉冲激增', desc: '下游突发+45%订单脉冲诱发牛鞭效应'},
  {id: 'logistics_congestion', label: '物流通道梗阻', desc: '干线与港口延误拉长在途周期'},
  {id: 'compound_crisis', label: '复合叠加危机', desc: '断供、需求脉冲与物流延误并发冲击'},
];

export const Module06Simulation: React.FC<Module06SimulationProps> = ({
  caseStudy,
  params,
  shockConfig,
  onChangeShockConfig,
  onNextModule,
}) => {
  const [currentWeek, setCurrentWeek] = useState<number>(30);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const series = useMemo(
    () => runDynamicPropagation(caseStudy, params, shockConfig),
    [caseStudy, params, shockConfig]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentWeek((prev) => {
        if (prev >= 30) {
          setIsPlaying(false);
          return 30;
        }
        return prev + 1;
      });
    }, 220);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const visibleSeries = series.slice(0, currentWeek);
  const latestPoint = visibleSeries[visibleSeries.length - 1] ?? series[0];
  const minOtif = Math.min(...visibleSeries.map((p) => p.otif));
  const totalLoss = latestPoint?.cumulativeLoss ?? 0;

  // SVG dimensions
  const W = 680;
  const H1 = 220;
  const H2 = 210;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 30;

  const toX = (week: number) => padL + ((week - 1) / 29) * (W - padL - padR);
  const toYOtif = (otif: number) => padT + (1 - Math.max(0, otif - 20) / 85) * (H1 - padT - padB);

  const maxInv = Math.max(...series.map((p) => Math.max(p.rawInventoryDays, p.fgInventoryDays)), 30);
  const maxCumLoss = Math.max(...series.map((p) => p.cumulativeLoss), 100);
  const toYInv = (days: number) => padT + (1 - days / (maxInv * 1.15)) * (H2 - padT - padB);
  const toYLoss = (loss: number) => padT + (1 - loss / (maxCumLoss * 1.1)) * (H2 - padT - padB);

  const shockX1 = toX(shockConfig.shockStartWeek);
  const shockX2 = toX(Math.min(30, shockConfig.shockStartWeek + shockConfig.shockDurationWeeks - 1));

  const buildLine = (pts: typeof visibleSeries, yFn: (p: (typeof visibleSeries)[0]) => number) =>
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.week).toFixed(1)} ${yFn(p).toFixed(1)}`)
      .join(' ');

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Shock Presets & Playback Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              30周供应链风险传导与动态离散时间仿真
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              切换冲击情景、调整冲击持续期与恢复速率，动态推演准时交付率（OTIF）、多级库存水位及累计财务损失。
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (currentWeek >= 30) setCurrentWeek(1);
                setIsPlaying(!isPlaying);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? '暂停推演' : '动态推演'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentWeek((w) => (w < 30 ? w + 1 : 30));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <SkipForward className="h-3.5 w-3.5" /> +1周
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentWeek(30);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 完整周期
            </button>
          </div>
        </div>

        {/* Shock Scenario Slicer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          {PRESETS.map((p) => {
            const active = shockConfig.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeShockConfig({...shockConfig, preset: p.id})}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  active
                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.05]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-[#1E3A5F]' : 'text-slate-800'}`}>
                  {p.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{p.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Parameter Deck + Dual Time-Series Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">冲击注入与恢复参数控制</h3>

          <div className="space-y-3.5">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">推演时间窗口</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  第 1 ~ {currentWeek} 周
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={30}
                value={currentWeek}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentWeek(Number(e.target.value));
                }}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">风险冲击发生周次</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  第 {shockConfig.shockStartWeek} 周
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={16}
                value={shockConfig.shockStartWeek}
                onChange={(e) =>
                  onChangeShockConfig({...shockConfig, shockStartWeek: Number(e.target.value)})
                }
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">冲击持续周数</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {shockConfig.shockDurationWeeks} 周
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                value={shockConfig.shockDurationWeeks}
                onChange={(e) =>
                  onChangeShockConfig({...shockConfig, shockDurationWeeks: Number(e.target.value)})
                }
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">冲击烈度倍率</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {shockConfig.shockIntensity.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.1}
                value={shockConfig.shockIntensity}
                onChange={(e) =>
                  onChangeShockConfig({...shockConfig, shockIntensity: Number(e.target.value)})
                }
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600">供应链恢复爬坡速率</span>
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                  {(shockConfig.recoverySpeed * 100).toFixed(0)}% / 周
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.8}
                step={0.05}
                value={shockConfig.recoverySpeed}
                onChange={(e) =>
                  onChangeShockConfig({...shockConfig, recoverySpeed: Number(e.target.value)})
                }
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 tabular-nums">
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-400">OTIF 最低谷值</div>
              <div
                className={`text-base font-semibold mt-0.5 ${
                  minOtif < 80 ? 'text-[#B91C1C]' : 'text-[#B45309]'
                }`}
              >
                {minOtif.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-400">当前累积损失</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5">
                {totalLoss.toLocaleString('zh-CN')} 万
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-400">末期原材料库存</div>
              <div className="text-base font-semibold text-slate-800 mt-0.5">
                {latestPoint?.rawInventoryDays.toFixed(1)} 天
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-400">末期订单积压</div>
              <div className="text-base font-semibold text-slate-800 mt-0.5">
                {latestPoint?.backlogOrders.toLocaleString('zh-CN')} 万
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onNextModule}
            className="w-full py-2 text-xs font-medium text-[#1E3A5F] bg-[#1E3A5F]/[0.06] hover:bg-[#1E3A5F]/[0.12] rounded-lg transition-colors"
          >
            下一步：蒙特卡洛随机压力测试 →
          </button>
        </div>

        {/* Right: Dual Live Curves */}
        <div className="lg:col-span-8 space-y-5">
          {/* Chart A: OTIF Delivery Curve */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  准时足额交付率 (OTIF %) 动态演化轨迹
                </h3>
                <p className="text-xs text-slate-500">
                  浅红阴影区表示风险冲击窗口（第 {shockConfig.shockStartWeek}–
                  {Math.min(30, shockConfig.shockStartWeek + shockConfig.shockDurationWeeks - 1)} 周）
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                基准 {caseStudy.baselineOtif}%
              </span>
            </div>

            <svg viewBox={`0 0 ${W} ${H1}`} className="w-full h-auto overflow-visible">
              {/* Shock window band */}
              <rect
                x={shockX1}
                y={padT}
                width={Math.max(8, shockX2 - shockX1)}
                height={H1 - padT - padB}
                fill="#DC2626"
                fillOpacity="0.07"
              />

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
                <text key={w} x={toX(w)} y={H1 - 8} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                  W{w}
                </text>
              ))}

              {/* Baseline reference */}
              <line
                x1={padL}
                y1={toYOtif(caseStudy.baselineOtif)}
                x2={W - padR}
                y2={toYOtif(caseStudy.baselineOtif)}
                stroke="#94A3B8"
                strokeDasharray="4 4"
              />

              {/* OTIF Line */}
              <path
                d={buildLine(visibleSeries, (p) => toYOtif(p.otif))}
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="2.4"
              />

              {latestPoint && (
                <circle
                  cx={toX(latestPoint.week)}
                  cy={toYOtif(latestPoint.otif)}
                  r="4.5"
                  fill="#1E3A5F"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </svg>
          </div>

          {/* Chart B: Inventory Days & Cumulative Loss */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  多级库存覆盖天数与累计财务损失演化
                </h3>
                <p className="text-xs text-slate-500">
                  左轴为原料与成品库存天数，右轴为累计停线/缺货/加急损失（万元）
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#0F766E] inline-block" /> 原料库存(天)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#D97706] inline-block" /> 成品库存(天)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#B91C1C] inline-block" /> 累计损失(万)
                </span>
              </div>
            </div>

            <svg viewBox={`0 0 ${W} ${H2}`} className="w-full h-auto overflow-visible">
              <rect
                x={shockX1}
                y={padT}
                width={Math.max(8, shockX2 - shockX1)}
                height={H2 - padT - padB}
                fill="#DC2626"
                fillOpacity="0.06"
              />

              {[0, 0.5, 1].map((t) => {
                const y = padT + t * (H2 - padT - padB);
                const dayVal = Math.round(maxInv * 1.15 * (1 - t));
                const lossVal = Math.round(maxCumLoss * 1.1 * (1 - t));
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text x={padL - 8} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                      {dayVal}d
                    </text>
                    <text x={W - padR + 4} y={y + 3} textAnchor="start" className="fill-[#B91C1C] text-[10px] font-mono">
                      {lossVal}
                    </text>
                  </g>
                );
              })}

              {[1, 5, 10, 15, 20, 25, 30].map((w) => (
                <text key={w} x={toX(w)} y={H2 - 8} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                  W{w}
                </text>
              ))}

              <path
                d={buildLine(visibleSeries, (p) => toYInv(p.rawInventoryDays))}
                fill="none"
                stroke="#0F766E"
                strokeWidth="2"
              />
              <path
                d={buildLine(visibleSeries, (p) => toYInv(p.fgInventoryDays))}
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeDasharray="4 2"
              />
              <path
                d={buildLine(visibleSeries, (p) => toYLoss(p.cumulativeLoss))}
                fill="none"
                stroke="#B91C1C"
                strokeWidth="2.2"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
