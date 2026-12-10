import React, {useState} from 'react';
import {
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Printer,
  X,
} from 'lucide-react';
import {
  AiDiagnosisResult,
  CaseStudy,
  DynamicStepPoint,
  MonteCarloResult,
  ParetoPoint,
  RiskCategory,
  RiskFactor,
  SimulationParams,
} from '../../types/risk';
import {computeRiskScore, getRiskLevelLabel} from '../../utils/riskEngine';

interface Module11ReportProps {
  cases: CaseStudy[];
  caseStudy: CaseStudy;
  params: SimulationParams;
  risks: RiskFactor[];
  dynamicSeries: DynamicStepPoint[];
  minOtif: number;
  simTotalLoss: number;
  mcResult: MonteCarloResult;
  recommendedPortfolio: ParetoPoint;
  diagnosis: AiDiagnosisResult | null;
  onJumpToAi: () => void;
}

export const Module11Report: React.FC<Module11ReportProps> = ({
  cases,
  caseStudy,
  params,
  risks,
  dynamicSeries,
  minOtif,
  simTotalLoss,
  mcResult,
  recommendedPortfolio,
  diagnosis,
  onJumpToAi,
}) => {
  const [rawCaseId, setRawCaseId] = useState<string>(caseStudy.id);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);

  const selectedRawCase = cases.find((c) => c.id === rawCaseId) ?? caseStudy;

  const handlePrint = () => {
    if (previewOpen) {
      setPreviewOpen(false);
      window.setTimeout(() => window.print(), 90);
    } else {
      window.print();
    }
  };

  const activeRisks = risks
    .filter((r) => r.active)
    .sort((a, b) => computeRiskScore(b) - computeRiskScore(a));

  const categorySummary = (
    ['供应风险', '需求风险', '物流风险', '财务风险', '外部风险'] as RiskCategory[]
  ).map((cat) => {
    const items = activeRisks.filter((r) => r.category === cat);
    const total = items.reduce((s, r) => s + computeRiskScore(r), 0);
    return {category: cat, count: items.length, score: Number(total.toFixed(1))};
  });

  const sortedNodes = [...caseStudy.nodes].sort(
    (a, b) => b.vulnerability - a.vulnerability
  );

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download raw case data (CSV or JSON) for any of the 6 cases
  const handleDownloadCaseRawCsv = (targetCase: CaseStudy) => {
    const lines: string[] = [
      `# 案例原始数据: ${targetCase.title} (${targetCase.industry})`,
      `# 年营收(亿元): ${targetCase.annualRevenue}, 基准OTIF(%): ${targetCase.baselineOtif}, 平均交期(天): ${targetCase.avgLeadTimeDays}`,
      ``,
      `[1. 默认实验边界参数]`,
      `供应中断概率(%),需求波动率(%),物流延迟(天),安全库存缓冲(天),备用切换比例(%),价格汇率冲击(%)`,
      `${targetCase.defaultParams.disruptionProb},${targetCase.defaultParams.demandVolatility},${targetCase.defaultParams.logisticsDelayDays},${targetCase.defaultParams.safetyStockDays},${targetCase.defaultParams.backupSwitchRatio},${targetCase.defaultParams.priceShockPct}`,
      ``,
      `[2. 供应链网络节点原始数据]`,
      `节点ID,节点名称,所属层级,所在区域,脆弱度(0-100),缓冲天数,备选替代率(%),日均货值(万元)`,
      ...targetCase.nodes.map(
        (n) =>
          `${n.id},"${n.name}",${n.tier},${n.region},${n.vulnerability},${n.bufferDays},${n.backupRatio},${n.dailyCapacityValue}`
      ),
      ``,
      `[3. 网络传导边原始数据]`,
      `边ID,起点节点,终点节点,流量占比(%),在途天数,传导权重,通道类型`,
      ...targetCase.edges.map(
        (e) =>
          `${e.id},${e.source},${e.target},${e.flowShare},${e.transitDays},${e.transmissionWeight},"${e.channelType}"`
      ),
      ``,
      `[4. 原始风险台账清单]`,
      `编号,风险名称,类别,所属层级,发生概率(1-5),影响程度(1-5),暴露权重,可控度(1-5),缓解建议`,
      ...targetCase.risks.map(
        (r) =>
          `${r.code},"${r.name}",${r.category},${r.tier},${r.probability},${r.impact},${r.exposureWeight},${r.controllability},"${r.mitigationHint}"`
      ),
    ];
    downloadFile(
      '\uFEFF' + lines.join('\n'),
      `raw_dataset_${targetCase.id}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadCaseRawJson = (targetCase: CaseStudy) => {
    downloadFile(
      JSON.stringify(targetCase, null, 2),
      `raw_dataset_${targetCase.id}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleDownloadAllCasesRawJson = () => {
    downloadFile(
      JSON.stringify(cases, null, 2),
      `all_6_cases_raw_datasets.json`,
      'application/json;charset=utf-8'
    );
  };

  const generateMarkdown = () => {
    const lines: string[] = [
      `# 供应链风险评估与韧性决策实验报告`,
      ``,
      `- **实验场景**：${caseStudy.title}（${caseStudy.industry}）`,
      `- **生成时间**：${new Date().toLocaleString('zh-CN')}`,
      ``,
      `## 一、实验背景与风险边界参数设定`,
      `- 年营收基准：**${caseStudy.annualRevenue} 亿元** · 基准 OTIF：**${caseStudy.baselineOtif}%** · 平均交付周期：**${caseStudy.avgLeadTimeDays} 天**`,
      `- 典型失效链条：${caseStudy.failureChain}`,
      `- 边界参数：供应中断概率 ${params.disruptionProb}% · 需求波动率 ${params.demandVolatility}% · 物流延迟 ${params.logisticsDelayDays} 天 · 安全库存 ${params.safetyStockDays} 天 · 备用切换 ${params.backupSwitchRatio}% · 价格冲击 ${params.priceShockPct}%`,
      ``,
      `## 二、风险识别分类与热力矩阵评估`,
      ...categorySummary.map((c) => `- ${c.category}：${c.count} 项，累计暴露分 ${c.score}`),
      ``,
      `| 编号 | 风险事件 | 分类 | 概率 | 影响 | 综合风险分 | 等级 |`,
      `| --- | --- | --- | --- | --- | --- | --- |`,
      ...activeRisks.slice(0, 6).map((r) => {
        const s = computeRiskScore(r);
        return `| ${r.code} | ${r.name} | ${r.category} | ${r.probability} | ${r.impact} | ${s} | ${getRiskLevelLabel(s).label} |`;
      }),
      ``,
      `## 三、多级网络拓扑脆弱度与传导结构`,
      `| 节点名称 | 层级 | 区域 | 脆弱度 | 缓冲天数 | 备选替代率 |`,
      `| --- | --- | --- | --- | --- | --- |`,
      ...sortedNodes.map(
        (n) => `| ${n.name} | ${n.tier} | ${n.region} | ${n.vulnerability} | ${n.bufferDays}天 | ${n.backupRatio}% |`
      ),
      ``,
      `## 四、动态仿真与蒙特卡洛压力测试结论`,
      `- 30周动态仿真 OTIF 谷值：**${minOtif.toFixed(1)}%** · 累计仿真损失：**${simTotalLoss.toLocaleString('zh-CN')} 万元**`,
      `- 蒙特卡洛抽样 (${mcResult.iterations}次) 年化期望损失：**${mcResult.meanLoss} 万元**`,
      `- ${mcResult.confidenceLevel}% VaR：**${mcResult.varValue} 万元** · CVaR 尾部期望：**${mcResult.cvarValue} 万元**`,
      ``,
      `## 五、供应链韧性优化方案与 ROI 决策`,
      `- **推荐最优方案**：${recommendedPortfolio.name}`,
      `- **投入与减损**：投入 ${recommendedPortfolio.investment} 万元 → 预期减损 ${recommendedPortfolio.expectedLossReduction} 万元（净收益 +${recommendedPortfolio.netBenefit} 万元）`,
      `- **恢复能力**：恢复周期 ${recommendedPortfolio.recoveryDays} 天 · 优化后 OTIF ${recommendedPortfolio.otifAfter}%`,
      ``,
      `## 六、AI 智能风险诊断与闭环管理建议`,
    ];

    if (diagnosis) {
      lines.push(
        `- **总体研判（${diagnosis.overallRiskLevel}）**：${diagnosis.executiveSummary}`,
        ...diagnosis.mitigationRoadmap.map(
          (m) => `- **${m.horizon}**：${m.strategy}（${m.expectedGain}）`
        )
      );
    } else {
      lines.push(
        `- 建议针对「${sortedNodes[0]?.name}」等高脆弱度节点优先落实安全库存与双源切换预案，并在模块 10 运行 AI 深度诊断以补充定制化阈值预警。`
      );
    }

    return lines.join('\n');
  };

  const handleExportCsv = () => {
    const header = '编号,风险名称,风险类别,所属层级,概率(1-5),影响(1-5),综合风险分,等级,应对建议\n';
    const rows = activeRisks
      .map((r) => {
        const s = computeRiskScore(r);
        return `${r.code},"${r.name}",${r.category},${r.tier},${r.probability},${r.impact},${s},${getRiskLevelLabel(s).label},"${r.mitigationHint}"`;
      })
      .join('\n');
    downloadFile('\uFEFF' + header + rows, `risk_register_${caseStudy.id}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      caseStudy: {id: caseStudy.id, title: caseStudy.title, industry: caseStudy.industry},
      parameters: params,
      categorySummary,
      activeRisks: activeRisks.map((r) => ({...r, score: computeRiskScore(r)})),
      networkNodes: sortedNodes,
      simulationSummary: {minOtif, simTotalLoss},
      monteCarloSummary: {
        iterations: mcResult.iterations,
        confidenceLevel: mcResult.confidenceLevel,
        meanLoss: mcResult.meanLoss,
        varValue: mcResult.varValue,
        cvarValue: mcResult.cvarValue,
      },
      recommendedPortfolio,
      aiDiagnosis: diagnosis,
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `sc_risk_experiment_${caseStudy.id}.json`,
      'application/json;charset=utf-8'
    );
  };

  // Reusable 6-section report body for both inline view and full-screen preview
  const reportContent = (
    <article className="print-area bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-7">
      {/* Title Block */}
      <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 break-inside-avoid">
        <div>
          <div className="text-xs text-slate-500">供应链风险管理实验平台 · 决策评估报告</div>
          <h3 className="text-xl font-semibold text-slate-900 mt-1">
            {caseStudy.title} — 风险评估与韧性决策方案
          </h3>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums text-left sm:text-right">
          <div>行业分类 · {caseStudy.industry}</div>
          <div>年营收基准 · {caseStudy.annualRevenue} 亿元</div>
        </div>
      </div>

      {/* Part 1 */}
      <section className="space-y-3 break-inside-avoid">
        <h4 className="text-sm font-semibold text-slate-900">
          1. 实验背景与风险边界参数设定
        </h4>
        <p className="text-xs text-slate-600 leading-relaxed">{caseStudy.summary}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs tabular-nums">
          {[
            {k: '供应中断概率', v: `${params.disruptionProb}%`},
            {k: '需求波动率', v: `${params.demandVolatility}%`},
            {k: '物流延迟时间', v: `${params.logisticsDelayDays} 天`},
            {k: '安全库存缓冲', v: `${params.safetyStockDays} 天`},
            {k: '备用切换比例', v: `${params.backupSwitchRatio}%`},
            {k: '价格汇率冲击', v: `${params.priceShockPct}%`},
          ].map((item) => (
            <div key={item.k} className="p-2.5 rounded-lg bg-[#F8FAFC]">
              <div className="text-[11px] text-slate-400">{item.k}</div>
              <div className="font-mono font-semibold text-slate-800 mt-0.5">{item.v}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Part 2 */}
      <section className="space-y-3 break-inside-avoid">
        <h4 className="text-sm font-semibold text-slate-900">
          2. 风险识别分类与热力矩阵评估
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs tabular-nums">
          {categorySummary.map((c) => (
            <div key={c.category} className="p-2.5 rounded-lg bg-[#F8FAFC] flex items-center justify-between">
              <span className="text-slate-600">{c.category}</span>
              <span className="font-mono font-semibold text-slate-900">{c.score}</span>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-2">编号</th>
                <th className="py-2 px-2">风险事件</th>
                <th className="py-2 px-2">类别 / 节点</th>
                <th className="py-2 px-2 text-right">综合风险分</th>
                <th className="py-2 px-2 text-right">评级</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {activeRisks.slice(0, 6).map((r) => {
                const s = computeRiskScore(r);
                const lv = getRiskLevelLabel(s);
                return (
                  <tr key={r.id}>
                    <td className="py-2 px-2 font-mono text-slate-500">{r.code}</td>
                    <td className="py-2 px-2 font-medium text-slate-800">{r.name}</td>
                    <td className="py-2 px-2 text-slate-500">
                      {r.category} · {r.tier}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold">{s.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right font-medium" style={{color: lv.color}}>
                      {lv.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part 3 */}
      <section className="space-y-3 break-inside-avoid">
        <h4 className="text-sm font-semibold text-slate-900">
          3. 多级网络拓扑脆弱度与传导结构
        </h4>
        <div className="text-xs text-slate-600 bg-[#F8FAFC] p-3 rounded-lg">
          典型失效链条：{caseStudy.failureChain}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 px-2">关键节点</th>
                <th className="py-2 px-2">拓扑层级</th>
                <th className="py-2 px-2">区域</th>
                <th className="py-2 px-2 text-right">脆弱度</th>
                <th className="py-2 px-2 text-right">局部缓冲</th>
                <th className="py-2 px-2 text-right">备选替代率</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sortedNodes.slice(0, 5).map((n) => (
                <tr key={n.id}>
                  <td className="py-2 px-2 font-medium text-slate-800">{n.name}</td>
                  <td className="py-2 px-2 text-slate-500">{n.tier}</td>
                  <td className="py-2 px-2 text-slate-500">{n.region}</td>
                  <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                    {n.vulnerability}
                  </td>
                  <td className="py-2 px-2 text-right font-mono">{n.bufferDays} 天</td>
                  <td className="py-2 px-2 text-right font-mono">{n.backupRatio}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part 4 */}
      <section className="space-y-3 break-inside-avoid">
        <h4 className="text-sm font-semibold text-slate-900">
          4. 动态仿真与蒙特卡洛压力测试结论
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-lg bg-[#F8FAFC]">
            <div className="text-[11px] text-slate-500">30周 OTIF 谷值</div>
            <div className="text-lg font-semibold text-slate-900 mt-0.5">{minOtif.toFixed(1)}%</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F8FAFC]">
            <div className="text-[11px] text-slate-500">30周累计损失</div>
            <div className="text-lg font-semibold text-slate-900 mt-0.5">
              {simTotalLoss.toLocaleString('zh-CN')} 万
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F8FAFC]">
            <div className="text-[11px] text-slate-500">{mcResult.confidenceLevel}% VaR 在险损失</div>
            <div className="text-lg font-semibold text-[#B45309] mt-0.5">
              {mcResult.varValue.toLocaleString('zh-CN')} 万
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F8FAFC]">
            <div className="text-[11px] text-slate-500">{mcResult.confidenceLevel}% CVaR 尾部期望</div>
            <div className="text-lg font-semibold text-[#B91C1C] mt-0.5">
              {mcResult.cvarValue.toLocaleString('zh-CN')} 万
            </div>
          </div>
        </div>

        {/* Embedded Executive Summary Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Left Chart: 30-Week OTIF Trajectory */}
          <div className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2">
              <span className="font-medium text-slate-800">30周 OTIF 交付走势曲线</span>
              <span className="font-mono text-slate-500">基准 {caseStudy.baselineOtif}%</span>
            </div>
            {(() => {
              const W = 420;
              const H = 165;
              const padL = 34;
              const padR = 14;
              const padT = 18;
              const padB = 26;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const pts = dynamicSeries.length > 0 ? dynamicSeries : [];
              const rawMin = pts.length > 0 ? Math.min(...pts.map((p) => p.otif)) : 60;
              const yMin = Math.max(0, Math.floor((rawMin - 6) / 10) * 10);
              const yMax = 100;
              const xFor = (idx: number) =>
                padL + (pts.length > 1 ? (idx / (pts.length - 1)) * plotW : 0);
              const yFor = (val: number) =>
                padT + ((yMax - Math.min(yMax, Math.max(yMin, val))) / Math.max(1, yMax - yMin)) * plotH;

              const linePoints = pts.map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.otif).toFixed(1)}`).join(' ');
              const areaPath =
                pts.length > 1
                  ? `M ${xFor(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${pts
                      .map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.otif).toFixed(1)}`)
                      .join(' L ')} L ${xFor(pts.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
                  : '';

              let minIdx = 0;
              pts.forEach((p, idx) => {
                if (p.otif < pts[minIdx].otif) minIdx = idx;
              });
              const minPt = pts[minIdx];
              const baselineY = yFor(caseStudy.baselineOtif);

              return (
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="30周OTIF交付走势图">
                  {[yMin, Math.round((yMin + yMax) / 2), yMax].map((tick) => {
                    const yy = yFor(tick);
                    return (
                      <g key={tick}>
                        <line x1={padL} y1={yy} x2={W - padR} y2={yy} stroke="#E2E8F0" strokeWidth="1" />
                        <text x={padL - 5} y={yy + 3} textAnchor="end" fontSize="9" fill="#64748B" className="font-mono">
                          {tick}%
                        </text>
                      </g>
                    );
                  })}
                  <line
                    x1={padL}
                    y1={baselineY}
                    x2={W - padR}
                    y2={baselineY}
                    stroke="#0F766E"
                    strokeDasharray="4 3"
                    strokeWidth="1.2"
                  />
                  {areaPath && <path d={areaPath} fill="#1E3A5F" fillOpacity="0.08" />}
                  {linePoints && (
                    <polyline
                      fill="none"
                      stroke="#1E3A5F"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={linePoints}
                    />
                  )}
                  {minPt && (
                    <g>
                      <circle cx={xFor(minIdx)} cy={yFor(minPt.otif)} r="3.8" fill="#B91C1C" stroke="#FFFFFF" strokeWidth="1.2" />
                      <text
                        x={Math.min(W - padR - 24, Math.max(padL + 24, xFor(minIdx)))}
                        y={Math.max(padT + 10, yFor(minPt.otif) - 7)}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill="#B91C1C"
                        className="font-mono"
                      >
                        谷值 {minPt.otif.toFixed(1)}%
                      </text>
                    </g>
                  )}
                  {[0, 9, 19, Math.max(0, pts.length - 1)].map((idx) => {
                    const item = pts[idx];
                    if (!item) return null;
                    return (
                      <text
                        key={idx}
                        x={xFor(idx)}
                        y={H - 8}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#64748B"
                        className="font-mono"
                      >
                        W{item.week}
                      </text>
                    );
                  })}
                </svg>
              );
            })()}
          </div>

          {/* Right Chart: Monte Carlo Loss Histogram with VaR/CVaR */}
          <div className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-3.5">
            <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2">
              <span className="font-medium text-slate-800">蒙特卡洛损失分布 ({mcResult.iterations}次)</span>
              <span className="font-mono text-slate-500">
                均值 {mcResult.meanLoss.toLocaleString('zh-CN')} 万
              </span>
            </div>
            {(() => {
              const W = 420;
              const H = 165;
              const padL = 28;
              const padR = 14;
              const padT = 22;
              const padB = 26;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const bins = mcResult.bins;
              const maxFreq = Math.max(0.01, ...bins.map((b) => b.frequency));
              const minStart = bins[0]?.rangeStart ?? 0;
              const maxEnd = Math.max(minStart + 1, bins[bins.length - 1]?.rangeEnd ?? mcResult.maxLoss);
              const barW = bins.length > 0 ? plotW / bins.length : plotW;
              const xVal = (val: number) =>
                padL + (Math.min(maxEnd, Math.max(minStart, val)) - minStart) / (maxEnd - minStart) * plotW;

              const varX = xVal(mcResult.varValue);
              const cvarX = xVal(mcResult.cvarValue);

              return (
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="蒙特卡洛损失分布图">
                  <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#CBD5E1" strokeWidth="1" />
                  {bins.map((b, i) => {
                    const barH = (b.frequency / maxFreq) * plotH;
                    const x = padL + i * barW + 1;
                    const y = padT + plotH - barH;
                    const isTail = b.isTail95 || b.rangeStart >= mcResult.varValue;
                    return (
                      <rect
                        key={i}
                        x={x}
                        y={y}
                        width={Math.max(2, barW - 2)}
                        height={Math.max(1, barH)}
                        rx="1.5"
                        fill={isTail ? '#DC2626' : '#1E3A5F'}
                        fillOpacity={isTail ? 0.72 : 0.65}
                      />
                    );
                  })}
                  {/* VaR Line */}
                  <line x1={varX} y1={padT - 4} x2={varX} y2={padT + plotH} stroke="#B45309" strokeWidth="1.5" strokeDasharray="3 2" />
                  <text
                    x={Math.min(varX, cvarX - 28)}
                    y={padT - 7}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="#B45309"
                    className="font-mono"
                  >
                    VaR {mcResult.varValue}
                  </text>
                  {/* CVaR Line */}
                  <line x1={cvarX} y1={padT - 4} x2={cvarX} y2={padT + plotH} stroke="#B91C1C" strokeWidth="1.5" strokeDasharray="3 2" />
                  <text
                    x={Math.min(W - padR - 24, Math.max(varX + 26, cvarX))}
                    y={padT + 5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="#B91C1C"
                    className="font-mono"
                  >
                    CVaR {mcResult.cvarValue}
                  </text>
                  {/* X axis min/mid/max */}
                  {[minStart, Math.round((minStart + maxEnd) / 2), maxEnd].map((val, idx) => (
                    <text
                      key={idx}
                      x={xVal(val)}
                      y={H - 8}
                      textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
                      fontSize="9"
                      fill="#64748B"
                      className="font-mono"
                    >
                      {Math.round(val)}万
                    </text>
                  ))}
                </svg>
              );
            })()}
          </div>
        </div>
      </section>

      {/* Part 5 */}
      <section className="space-y-3 break-inside-avoid">
        <h4 className="text-sm font-semibold text-slate-900">
          5. 供应链韧性优化方案与 ROI 决策
        </h4>
        <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/70 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs tabular-nums">
          <div>
            <div className="text-slate-400">最优推荐方案</div>
            <div className="font-semibold text-slate-900 mt-0.5">{recommendedPortfolio.name}</div>
          </div>
          <div>
            <div className="text-slate-400">投入 / 预期减损</div>
            <div className="font-semibold text-[#0F766E] mt-0.5">
              {recommendedPortfolio.investment} 万 → -{recommendedPortfolio.expectedLossReduction} 万
            </div>
          </div>
          <div>
            <div className="text-slate-400">净风险收益 (ROI)</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              +{recommendedPortfolio.netBenefit} 万元
            </div>
          </div>
          <div>
            <div className="text-slate-400">恢复天数 / OTIF</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              {recommendedPortfolio.recoveryDays} 天 · {recommendedPortfolio.otifAfter}%
            </div>
          </div>
        </div>
      </section>

      {/* Part 6 */}
      <section className="space-y-3 break-inside-avoid">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-900">
            6. AI 智能诊断与闭环治理建议
          </h4>
          {!diagnosis && (
            <button
              type="button"
              onClick={() => {
                setPreviewOpen(false);
                onJumpToAi();
              }}
              className="no-print text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              前往模块 10 生成深度 AI 诊断 →
            </button>
          )}
        </div>
        {diagnosis ? (
          <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed bg-[#F8FAFC] p-4 rounded-lg">
            <div>
              <span className="font-semibold text-slate-900">总体研判（{diagnosis.overallRiskLevel}）：</span>
              {diagnosis.executiveSummary}
            </div>
            <div className="space-y-1">
              {diagnosis.mitigationRoadmap.map((m, i) => (
                <div key={i}>
                  <span className="font-medium text-[#1E3A5F]">{m.horizon}：</span>
                  {m.strategy}（预期成效：{m.expectedGain}）
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5 text-xs text-slate-600 bg-[#F8FAFC] p-4 rounded-lg leading-relaxed">
            <div>
              • 重点加固高脆弱度节点（<span className="font-medium text-slate-800">{sortedNodes[0]?.name}</span>，脆弱度 {sortedNodes[0]?.vulnerability}），建议保持 ≥ {Math.max(14, params.safetyStockDays)} 天安全缓冲。
            </div>
            <div>
              • 围绕首要风险项（<span className="font-medium text-slate-800">{activeRisks[0]?.name}</span>）落实方案：{activeRisks[0]?.mitigationHint}。
            </div>
          </div>
        )}
      </section>
    </article>
  );

  return (
    <div className="space-y-6 max-w-[1120px] mx-auto">
      {/* Export & Preview Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            闭环实验风险评估报告与多格式决策导出
          </h2>
          <p className="text-[13px] text-slate-500 mt-0.5">
            完整汇总六大结构化分析章节，支持独立公文预览、多格式报告导出以及六大行业案例原始数据集下载。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F766E] text-white hover:bg-[#0D655E] transition-colors whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5" /> 预览报告
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                generateMarkdown(),
                `sc_risk_report_${caseStudy.id}.md`,
                'text/markdown;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" /> 导出 Markdown
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> 导出台账 CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5" /> 导出数据 JSON
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" /> 打印 / PDF
          </button>
        </div>
      </div>

      {/* Six Cases Raw Dataset Download Strip */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">六大实战案例原始数据下载</h3>
            <p className="text-xs text-slate-500">
              含各案例节点拓扑、边传导权重、基准参数与完整风险台账，支持单案例或全库打包下载。
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAllCasesRawJson}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="h-3.5 w-3.5" /> 打包下载全部 6 案例原始数据 (.json)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {cases.map((c) => {
            const isSel = c.id === rawCaseId;
            return (
              <div
                key={c.id}
                onClick={() => setRawCaseId(c.id)}
                className={`p-3 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSel
                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {c.industry} · {c.title}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                    {c.nodes.length}节点 / {c.edges.length}链路 / {c.risks.length}风险项
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadCaseRawCsv(c);
                    }}
                    className="px-2 py-1 text-[11px] font-mono font-medium rounded border border-slate-200 bg-white text-slate-700 hover:text-[#1E3A5F] hover:border-[#1E3A5F]"
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadCaseRawJson(c);
                    }}
                    className="px-2 py-1 text-[11px] font-mono font-medium rounded border border-slate-200 bg-white text-slate-700 hover:text-[#1E3A5F] hover:border-[#1E3A5F]"
                  >
                    JSON
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
          <span>当前选中原始数据预览：{selectedRawCase.title}</span>
          <span className="font-mono">
            年营收 {selectedRawCase.annualRevenue} 亿元 · 基准 OTIF {selectedRawCase.baselineOtif}%
          </span>
        </div>
      </div>

      {/* Inline 6-Section Report */}
      {reportContent}

      {/* Full-Screen Report Preview Modal */}
      {previewOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6">
          <div className="bg-[#F6F8FA] border border-slate-200 rounded-2xl w-full max-w-[980px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="text-sm font-semibold text-slate-900">
                报告独立排版预览 · {caseStudy.title}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      generateMarkdown(),
                      `sc_risk_report_${caseStudy.id}.md`,
                      'text/markdown;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
                >
                  <Download className="h-3.5 w-3.5" /> 导出 Markdown
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" /> 打印 / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  aria-label="关闭预览"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 sm:p-8">{reportContent}</div>
          </div>
        </div>
      )}
    </div>
  );
};
