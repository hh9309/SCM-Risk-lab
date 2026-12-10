import React, {useMemo, useState} from 'react';
import {ArrowRight, Check} from 'lucide-react';
import {CaseStudy, IndustryType} from '../../types/risk';

interface Module02CasesProps {
  cases: CaseStudy[];
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  onProceedToIdentification: () => void;
}

const INDUSTRIES: Array<'全部' | IndustryType> = [
  '全部',
  '制造业',
  '零售业',
  '汽车',
  '医药',
  '电子',
  '跨境供应链',
];

const DRIVERS = ['全部', '供应中断', '需求激增', '物流梗阻'];

export const Module02Cases: React.FC<Module02CasesProps> = ({
  cases,
  activeCaseId,
  onSelectCase,
  onProceedToIdentification,
}) => {
  const [industryFilter, setIndustryFilter] = useState<'全部' | IndustryType>('全部');
  const [driverFilter, setDriverFilter] = useState<string>('全部');
  const [inspectCaseId, setInspectCaseId] = useState<string>(activeCaseId);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      const matchInd = industryFilter === '全部' || c.industry === industryFilter;
      const matchDrv = driverFilter === '全部' || c.primaryDriver === driverFilter;
      return matchInd && matchDrv;
    });
  }, [cases, industryFilter, driverFilter]);

  const inspectedCase =
    cases.find((c) => c.id === inspectCaseId) ?? cases.find((c) => c.id === activeCaseId) ?? cases[0];

  // Compute 6-industry average radar profile
  const avgProfile = useMemo(() => {
    const n = cases.length;
    return {
      supply: Math.round(cases.reduce((s, c) => s + c.radarProfile.supply, 0) / n),
      demand: Math.round(cases.reduce((s, c) => s + c.radarProfile.demand, 0) / n),
      logistics: Math.round(cases.reduce((s, c) => s + c.radarProfile.logistics, 0) / n),
      finance: Math.round(cases.reduce((s, c) => s + c.radarProfile.finance, 0) / n),
      external: Math.round(cases.reduce((s, c) => s + c.radarProfile.external, 0) / n),
    };
  }, [cases]);

  const radarAxes: Array<{key: keyof typeof avgProfile; label: string}> = [
    {key: 'supply', label: '供应脆弱度'},
    {key: 'demand', label: '需求波动度'},
    {key: 'logistics', label: '物流敏感度'},
    {key: 'finance', label: '财务传导性'},
    {key: 'external', label: '外部冲击力'},
  ];

  const cx = 150;
  const cy = 140;
  const maxR = 92;

  const getPoint = (idx: number, val: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    const r = (val / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const buildPolygon = (profile: typeof avgProfile) =>
    radarAxes
      .map((ax, i) => {
        const pt = getPoint(i, profile[ax.key]);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Slicers Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              六大行业典型供应链风险实战案例库
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              按行业与核心致险因子切片筛选案例，右侧雷达图实时对比所选案例与全行业均值的五维风险指纹。
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            共 {filteredCases.length} / {cases.length} 个行业实验场景
          </div>
        </div>

        {/* Slicer Bars */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {INDUSTRIES.map((ind) => (
              <button
                key={ind}
                type="button"
                onClick={() => setIndustryFilter(ind)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  industryFilter === ind
                    ? 'bg-white text-[#1E3A5F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ind}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {DRIVERS.map((drv) => (
              <button
                key={drv}
                type="button"
                onClick={() => setDriverFilter(drv)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  driverFilter === drv
                    ? 'bg-white text-[#1E3A5F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {drv}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Case Cards + Radar Profile Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCases.length === 0 ? (
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <div className="text-sm font-medium text-slate-700">当前筛选条件下暂无匹配案例</div>
              <button
                type="button"
                onClick={() => {
                  setIndustryFilter('全部');
                  setDriverFilter('全部');
                }}
                className="text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                重置筛选条件
              </button>
            </div>
          ) : (
            filteredCases.map((c) => {
              const isLoaded = c.id === activeCaseId;
              const isInspected = c.id === inspectedCase.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setInspectCaseId(c.id)}
                  className={`bg-white rounded-xl p-5 border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                    isLoaded
                      ? 'border-[#1E3A5F] ring-1 ring-[#1E3A5F]/15'
                      : isInspected
                      ? 'border-slate-400'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2.5">
                    {/* Unboxed clean metadata line */}
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#1E3A5F]">{c.industry}</span>
                        <span aria-hidden="true">·</span>
                        <span>主导因子：{c.primaryDriver}</span>
                      </div>
                      {isLoaded && (
                        <span className="inline-flex items-center gap-1 text-[#047857] font-medium">
                          <Check className="h-3.5 w-3.5" /> 当前实验室已载入
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">{c.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{c.subtitle}</p>
                    </div>

                    <p className="text-[13px] text-slate-600 leading-relaxed">{c.summary}</p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div>
                        <div className="text-slate-400 text-[11px]">年营收规模</div>
                        <div className="font-semibold text-slate-800">{c.annualRevenue} 亿元</div>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[11px]">基准 OTIF</div>
                        <div className="font-semibold text-slate-800">{c.baselineOtif}%</div>
                      </div>
                      <div>
                        <div className="text-slate-400 text-[11px]">平均交付周期</div>
                        <div className="font-semibold text-slate-800">{c.avgLeadTimeDays} 天</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCase(c.id);
                          setInspectCaseId(c.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          isLoaded
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
                        }`}
                      >
                        {isLoaded ? '已载入此场景' : '载入此案例至实验室'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCase(c.id);
                          onProceedToIdentification();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        进入风险识别 <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: 5D Radar & Failure Chain Profile */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 sticky top-20">
          <div>
            <div className="text-xs text-slate-500">案例五维风险指纹对比</div>
            <h3 className="text-[15px] font-semibold text-slate-900 mt-0.5">
              {inspectedCase.title}
            </h3>
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 300 270" className="w-full max-w-[290px] h-auto overflow-visible">
              {/* Concentric Pentagons */}
              {[20, 40, 60, 80, 100].map((level) => (
                <polygon
                  key={level}
                  points={radarAxes
                    .map((_, i) => {
                      const pt = getPoint(i, level);
                      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}

              {/* Axis Spokes & Labels */}
              {radarAxes.map((ax, i) => {
                const outer = getPoint(i, 100);
                const labelPt = getPoint(i, 122);
                return (
                  <g key={ax.key}>
                    <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#E2E8F0" strokeWidth="1" />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-slate-600 text-[11px] font-medium"
                    >
                      {ax.label}
                    </text>
                  </g>
                );
              })}

              {/* 6-Industry Average Polygon */}
              <polygon
                points={buildPolygon(avgProfile)}
                fill="#94A3B8"
                fillOpacity="0.14"
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />

              {/* Selected Case Polygon */}
              <polygon
                points={buildPolygon(inspectedCase.radarProfile)}
                fill="#1E3A5F"
                fillOpacity="0.18"
                stroke="#1E3A5F"
                strokeWidth="2.2"
              />
            </svg>
          </div>

          <div className="flex items-center justify-center gap-5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#1E3A5F] inline-block" /> 所选案例
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-400 inline-block" /> 六行业均值
            </span>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-medium text-slate-700">典型失效传导链条</div>
            <p className="text-xs text-slate-600 leading-relaxed bg-[#F8FAFC] p-3 rounded-lg">
              {inspectedCase.failureChain}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-1.5 pt-1 text-center tabular-nums">
            {radarAxes.map((ax) => (
              <div key={ax.key} className="p-2 rounded-lg bg-[#F8FAFC]">
                <div className="text-[10px] text-slate-400">{ax.label.slice(0, 2)}</div>
                <div className="text-xs font-semibold text-slate-800 mt-0.5">
                  {inspectedCase.radarProfile[ax.key]}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
