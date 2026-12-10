import React from 'react';
import {SimulationParams} from '../types/risk';

interface GlobalSlicerBarProps {
  params: SimulationParams;
  onChange: (next: SimulationParams) => void;
  summaryMetrics: {
    activeRiskCount: number;
    avgRiskScore: number;
    minOtif: number;
    var95: number;
  };
}

export const GlobalSlicerBar: React.FC<GlobalSlicerBarProps> = ({
  params,
  onChange,
  summaryMetrics,
}) => {
  const update = (key: keyof SimulationParams, val: number) => {
    onChange({...params, [key]: val});
  };

  const sliders: Array<{
    key: keyof SimulationParams;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: string;
  }> = [
    {key: 'disruptionProb', label: '供应中断概率', min: 1, max: 45, step: 1, unit: '%'},
    {key: 'demandVolatility', label: '需求波动率', min: 5, max: 60, step: 1, unit: '%'},
    {key: 'logisticsDelayDays', label: '物流延迟时间', min: 0, max: 30, step: 1, unit: '天'},
    {key: 'safetyStockDays', label: '安全库存缓冲', min: 3, max: 45, step: 1, unit: '天'},
    {key: 'backupSwitchRatio', label: '备用切换比例', min: 0, max: 90, step: 5, unit: '%'},
    {key: 'priceShockPct', label: '价格汇率冲击', min: 0, max: 40, step: 1, unit: '%'},
  ];

  const riskBadgeText =
    summaryMetrics.avgRiskScore >= 15
      ? '高危承压'
      : summaryMetrics.avgRiskScore >= 10
      ? '中度预警'
      : '稳态可控';
  const riskBadgeColor =
    summaryMetrics.avgRiskScore >= 15
      ? 'text-[#B91C1C]'
      : summaryMetrics.avgRiskScore >= 10
      ? 'text-[#B45309]'
      : 'text-[#047857]';

  return (
    <section
      aria-label="全局动态实验切片与实时指标"
      className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-4"
    >
      <div className="max-w-[1360px] mx-auto space-y-3.5">
        {/* Top live KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#F8FAFC]">
            <span className="text-xs text-slate-500">活跃风险项 / 均分</span>
            <div className="text-right tabular-nums">
              <span className="text-sm font-semibold text-slate-900">
                {summaryMetrics.activeRiskCount} 项
              </span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className={`text-xs font-medium ${riskBadgeColor}`}>
                {summaryMetrics.avgRiskScore} ({riskBadgeText})
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#F8FAFC]">
            <span className="text-xs text-slate-500">动态仿真 OTIF 谷值</span>
            <span
              className={`text-sm font-semibold tabular-nums ${
                summaryMetrics.minOtif < 80
                  ? 'text-[#B91C1C]'
                  : summaryMetrics.minOtif < 90
                  ? 'text-[#B45309]'
                  : 'text-[#047857]'
              }`}
            >
              {summaryMetrics.minOtif.toFixed(1)}%
            </span>
          </div>

          <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#F8FAFC]">
            <span className="text-xs text-slate-500">95% 置信 VaR 损失</span>
            <span className="text-sm font-semibold text-slate-900 tabular-nums">
              {summaryMetrics.var95.toLocaleString('zh-CN')} 万元
            </span>
          </div>

          <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#F8FAFC]">
            <span className="text-xs text-slate-500">闭环实验流程进度</span>
            <span className="text-xs font-medium text-[#1E3A5F] tabular-nums">
              识别 → 评估 → 传导 → 压测 → 韧性决策
            </span>
          </div>
        </div>

        {/* 6 Interactive Parameter Slicers */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-5 gap-y-3">
          {sliders.map((s) => (
            <div key={s.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={`global-${s.key}`} className="text-slate-600 font-medium">
                  {s.label}
                </label>
                <span className="font-mono text-xs font-semibold text-[#1E3A5F] tabular-nums">
                  {params[s.key]}
                  {s.unit}
                </span>
              </div>
              <input
                id={`global-${s.key}`}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={params[s.key]}
                onChange={(e) => update(s.key, Number(e.target.value))}
                className="w-full"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
