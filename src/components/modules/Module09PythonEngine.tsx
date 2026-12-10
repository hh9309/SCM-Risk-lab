import React, {useCallback, useEffect, useState} from 'react';
import {Check, Copy, Download, Play, RefreshCw, Terminal} from 'lucide-react';
import {CaseStudy, MonteCarloResult, SimulationParams} from '../../types/risk';

interface Module09PythonEngineProps {
  caseStudy: CaseStudy;
  params: SimulationParams;
  mcResult: MonteCarloResult;
  onNextModule: () => void;
}

type ScriptId = 'var_cvar' | 'safety_stock' | 'eigen_cascade' | 'sensitivity_scan';

interface PlotLineSeries {
  type: 'line';
  x: number[];
  y: number[];
  label: string;
  color: string;
  dashed?: boolean;
}

interface PlotBarSeries {
  type: 'bar';
  labels: string[];
  values: number[];
  label: string;
  color: string;
}

interface PlotHistSeries {
  type: 'hist';
  counts: number[];
  edges: number[];
  label: string;
  color: string;
}

type PlotSeries = PlotLineSeries | PlotBarSeries | PlotHistSeries;

interface PlotVLine {
  x: number;
  label: string;
  color: string;
  dashed?: boolean;
}

interface SerializedFigure {
  title: string;
  xlabel: string;
  ylabel: string;
  series: PlotSeries[];
  vlines: PlotVLine[];
  hasLegend: boolean;
}

interface PythonRunOutput {
  stdout: string;
  stderr: string;
  figures: SerializedFigure[];
  exitCode: number;
  durationMs: number;
}

interface PythonEnvStatus {
  available: boolean;
  version: string | null;
  source: string | null;
}

function buildTemplateCode(
  scriptId: ScriptId,
  caseStudy: CaseStudy,
  params: SimulationParams,
  mcResult: MonteCarloResult,
  zScoreService: number,
  demandSigmaMultiplier: number
): string {
  if (scriptId === 'var_cvar') {
    return `import numpy as np
import matplotlib.pyplot as plt

# Case: ${caseStudy.id} (${caseStudy.industry})
annual_rev_wan = ${caseStudy.annualRevenue * 10000}
p_disrupt = ${(params.disruptionProb / 100).toFixed(2)}
demand_vol = ${((params.demandVolatility / 100) * demandSigmaMultiplier).toFixed(3)}
delay_days = ${params.logisticsDelayDays}
safety_days = ${params.safetyStockDays}
backup_ratio = ${(params.backupSwitchRatio / 100).toFixed(2)}
N = ${mcResult.iterations}

rng = np.random.default_rng(seed=202612)
z_d = rng.normal(0, 1, N)

buffer_mit = min(0.65, safety_days / 60.0 + backup_ratio * 0.45)
disrupt_loss = np.where(
    rng.random(N) < p_disrupt,
    annual_rev_wan * 0.032 * (1.0 - buffer_mit * 0.65),
    0.0,
)
demand_loss = annual_rev_wan * 0.045 * np.abs(z_d) * demand_vol
total_loss = disrupt_loss + demand_loss + annual_rev_wan * 0.0008 * delay_days

mean_loss = total_loss.mean()
var_val = np.percentile(total_loss, ${mcResult.confidenceLevel})
cvar_val = total_loss[total_loss >= var_val].mean()

print(f"Samples N = {N}")
print(f"Expected Annual Loss = {mean_loss:.2f} (10k CNY)")
print(f"VaR (${mcResult.confidenceLevel}%) = {var_val:.2f} (10k CNY)")
print(f"CVaR (${mcResult.confidenceLevel}%) = {cvar_val:.2f} (10k CNY)")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.hist(total_loss, bins=16, color="#1E3A5F", label="Loss Histogram")
ax.axvline(mean_loss, color="#0F766E", linestyle="--", label="Mean Loss")
ax.axvline(var_val, color="#B45309", linestyle="--", label="VaR ${mcResult.confidenceLevel}%")
ax.axvline(cvar_val, color="#B91C1C", linestyle="-", label="CVaR ${mcResult.confidenceLevel}%")
ax.set_title("Monte Carlo Supply Chain Loss Distribution")
ax.set_xlabel("Annual Loss (10k CNY)")
ax.set_ylabel("Frequency (Samples)")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`;
  }

  if (scriptId === 'safety_stock') {
    return `import math
import numpy as np
import matplotlib.pyplot as plt

# Multi-Echelon Analytical Safety Stock Solver
daily_demand = ${(caseStudy.annualRevenue * 10000 / 365).toFixed(2)}
sigma_d = daily_demand * ${((params.demandVolatility / 100) * demandSigmaMultiplier).toFixed(3)}
lead_time = ${caseStudy.avgLeadTimeDays + params.logisticsDelayDays}
sigma_L = ${Math.max(1.5, params.logisticsDelayDays * 0.45).toFixed(2)}
selected_z = ${zScoreService}

def calc_ss(z_val):
    return z_val * math.sqrt(lead_time * (sigma_d ** 2) + (daily_demand ** 2) * (sigma_L ** 2))

z_grid = np.linspace(1.0, 2.6, 9)
ss_curve = [calc_ss(float(z)) for z in z_grid]
ss_opt = calc_ss(selected_z)
ss_days = ss_opt / daily_demand

print(f"Daily Demand Baseline = {daily_demand:.2f} (10k CNY/day)")
print(f"Effective Lead Time = {lead_time} days (sigma_L = {sigma_L:.2f})")
print(f"Selected Service Factor z = {selected_z}")
print(f"Recommended Safety Stock = {ss_opt:.2f} (10k CNY) | Coverage = {ss_days:.1f} days")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(z_grid, ss_curve, color="#1E3A5F", label="Safety Stock Curve")
ax.axvline(selected_z, color="#0F766E", linestyle="--", label="Selected z")
ax.set_title("Safety Stock Buffer vs. Service Level Z-Score")
ax.set_xlabel("Service Level Factor (z)")
ax.set_ylabel("Recommended Safety Stock (10k CNY)")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`;
  }

  if (scriptId === 'eigen_cascade') {
    const nCount = caseStudy.nodes.length;
    const nodeIdxMap: Record<string, number> = {};
    caseStudy.nodes.forEach((n, idx) => {
      nodeIdxMap[n.id] = idx;
    });
    const edgeLines = caseStudy.edges
      .map((e) => {
        const s = nodeIdxMap[e.source] ?? 0;
        const t = nodeIdxMap[e.target] ?? 0;
        const w = ((e.flowShare / 100) * e.transmissionWeight).toFixed(3);
        const wBack = ((e.flowShare / 100) * e.transmissionWeight * 0.35).toFixed(3);
        return `A[${s}, ${t}] = ${w}\nA[${t}, ${s}] = ${wBack}`;
      })
      .join('\n');
    const vulnList = caseStudy.nodes.map((n) => n.vulnerability).join(', ');
    const labelsList = caseStudy.nodes.map((_, i) => `"N${i + 1}"`).join(', ');

    return `import numpy as np
import matplotlib.pyplot as plt

# Supply Chain Cascade Matrix & Node Centrality
node_labels = [${labelsList}]
vuln_scores = np.array([${vulnList}])
n = len(node_labels)
A = np.zeros((n, n))
${edgeLines}

eigvals, eigvecs = np.linalg.eig(A)
spectral_radius = np.max(np.abs(eigvals))

# Outgoing + incoming weighted propagation score
centrality = []
for i in range(n):
    w_sum = sum(A[i, j] + A[j, i] for j in range(n))
    centrality.append(round((w_sum * vuln_scores[i]) / 60.0, 3))

print(f"Total Nodes = {n}, Spectral Radius = {spectral_radius:.4f}")
for lbl, sc in zip(node_labels, centrality):
    print(f"Node {lbl}: Cascade Centrality = {sc:.3f}")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.bar(node_labels, centrality, color="#1E3A5F", label="Node Centrality Score")
ax.set_title("Supply Chain Node Risk Propagation Centrality")
ax.set_xlabel("Supply Chain Node ID")
ax.set_ylabel("Cascade Centrality Score")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`;
  }

  return `import numpy as np
import matplotlib.pyplot as plt

# First-Order Sensitivity Scan over Disruption Probability Ps
ps_grid = np.linspace(5.0, 40.0, 8)
base_rev = ${caseStudy.annualRevenue * 10000}
demand_vol = ${((params.demandVolatility / 100) * demandSigmaMultiplier).toFixed(3)}
backup_ratio = ${(params.backupSwitchRatio / 100).toFixed(2)}

losses = [
    base_rev * ((float(p) / 100.0) * 0.032 * (1.0 - backup_ratio / 2.2) + demand_vol * 0.016)
    for p in ps_grid
]

for p, l in zip(ps_grid, losses):
    print(f"Ps = {float(p):4.1f}% -> Expected Loss = {l:8.2f} (10k CNY)")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(ps_grid, losses, color="#B45309", label="Expected Loss Curve")
ax.axvline(${params.disruptionProb}, color="#1E3A5F", linestyle="--", label="Current Ps")
ax.set_title("Expected Loss Sensitivity to Disruption Probability")
ax.set_xlabel("Disruption Probability Ps (%)")
ax.set_ylabel("Expected Annual Loss (10k CNY)")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`;
}

const FigureRenderer: React.FC<{fig: SerializedFigure}> = ({fig}) => {
  const W = 540;
  const H = 250;
  const padL = 54;
  const padR = 20;
  const padT = 30;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const histSeries = fig.series.find((s): s is PlotHistSeries => s.type === 'hist');
  const barSeries = fig.series.find((s): s is PlotBarSeries => s.type === 'bar');
  const lineSeries = fig.series.filter((s): s is PlotLineSeries => s.type === 'line');

  // Determine bounds
  let xMin = 0;
  let xMax = 1;
  let yMin = 0;
  let yMax = 1;

  if (histSeries) {
    xMin = histSeries.edges[0] ?? 0;
    xMax = histSeries.edges[histSeries.edges.length - 1] ?? 1;
    yMin = 0;
    yMax = Math.max(...histSeries.counts, 1) * 1.12;
  } else if (barSeries) {
    yMin = 0;
    yMax = Math.max(...barSeries.values, 1) * 1.15;
  } else if (lineSeries.length > 0) {
    const allX = lineSeries.flatMap((s) => s.x);
    const allY = lineSeries.flatMap((s) => s.y);
    xMin = Math.min(...allX);
    xMax = Math.max(...allX);
    const rawYMin = Math.min(...allY);
    const rawYMax = Math.max(...allY);
    yMin = rawYMin >= 0 && rawYMin < rawYMax * 0.25 ? 0 : rawYMin * 0.92;
    yMax = rawYMax * 1.08 || 1;
  }

  const toX = (x: number) =>
    padL + ((x - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
  const toY = (y: number) =>
    padT + (1 - (y - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;

  return (
    <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-lg p-3.5 space-y-2">
      {fig.title && (
        <div className="text-xs font-semibold text-slate-900 text-center">
          {fig.title}
        </div>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
        {/* Y-axis grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + t * plotH;
          const val = yMin + (1 - t) * (yMax - yMin);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 7} y={y + 3} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                {val >= 100 ? Math.round(val) : val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Histogram */}
        {histSeries &&
          histSeries.counts.map((cnt, idx) => {
            const x1 = toX(histSeries.edges[idx]);
            const x2 = toX(histSeries.edges[idx + 1]);
            const bh = (cnt / Math.max(1e-9, yMax - yMin)) * plotH;
            return (
              <g key={idx}>
                <rect
                  x={x1 + 1}
                  y={padT + plotH - bh}
                  width={Math.max(2, x2 - x1 - 2)}
                  height={Math.max(0, bh)}
                  rx="1.5"
                  fill={histSeries.color || '#1E3A5F'}
                  fillOpacity="0.82"
                />
                {idx % 4 === 0 && (
                  <text
                    x={x1}
                    y={padT + plotH + 14}
                    textAnchor="middle"
                    className="fill-slate-500 text-[9px] font-mono"
                  >
                    {Math.round(histSeries.edges[idx])}
                  </text>
                )}
              </g>
            );
          })}

        {/* Bar chart */}
        {barSeries &&
          barSeries.values.map((val, idx) => {
            const n = barSeries.values.length;
            const slotW = plotW / Math.max(1, n);
            const bw = Math.min(34, slotW * 0.62);
            const x = padL + idx * slotW + (slotW - bw) / 2;
            const bh = (val / Math.max(1e-9, yMax - yMin)) * plotH;
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={padT + plotH - bh}
                  width={bw}
                  height={Math.max(1, bh)}
                  rx="2"
                  fill={barSeries.color || '#1E3A5F'}
                  fillOpacity="0.85"
                />
                <text
                  x={x + bw / 2}
                  y={padT + plotH + 14}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10px] font-mono"
                >
                  {barSeries.labels[idx]}
                </text>
                <text
                  x={x + bw / 2}
                  y={padT + plotH - bh - 4}
                  textAnchor="middle"
                  className="fill-slate-700 text-[9px] font-mono"
                >
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

        {/* Line series */}
        {lineSeries.map((ls, sIdx) => {
          const d = ls.x
            .map((xv, i) => `${i === 0 ? 'M' : 'L'} ${toX(xv).toFixed(1)} ${toY(ls.y[i]).toFixed(1)}`)
            .join(' ');
          return (
            <g key={sIdx}>
              <path
                d={d}
                fill="none"
                stroke={ls.color || '#1E3A5F'}
                strokeWidth="2.2"
                strokeDasharray={ls.dashed ? '4 3' : undefined}
              />
              {ls.x.map((xv, i) => (
                <circle
                  key={i}
                  cx={toX(xv)}
                  cy={toY(ls.y[i])}
                  r="3"
                  fill={ls.color || '#1E3A5F'}
                  stroke="#FFFFFF"
                  strokeWidth="1"
                />
              ))}
            </g>
          );
        })}

        {/* Line X-axis ticks */}
        {lineSeries.length > 0 &&
          [0, 0.25, 0.5, 0.75, 1].map((t) => {
            const xv = xMin + t * (xMax - xMin);
            return (
              <text
                key={t}
                x={toX(xv)}
                y={padT + plotH + 14}
                textAnchor="middle"
                className="fill-slate-500 text-[9px] font-mono"
              >
                {xv >= 100 ? Math.round(xv) : xv.toFixed(1)}
              </text>
            );
          })}

        {/* Vertical threshold markers (axvline) */}
        {!barSeries &&
          fig.vlines.map((vl, idx) => {
            const x = Math.min(W - padR, Math.max(padL, toX(vl.x)));
            return (
              <g key={idx}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke={vl.color}
                  strokeWidth="1.8"
                  strokeDasharray={vl.dashed ? '4 3' : undefined}
                />
                {vl.label && (
                  <text
                    x={x}
                    y={padT - 7 + (idx % 2) * 10}
                    textAnchor="middle"
                    className="text-[9px] font-mono font-semibold"
                    fill={vl.color}
                  >
                    {vl.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* Axis Titles */}
        {fig.xlabel && (
          <text
            x={padL + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            className="fill-slate-600 text-[10px] font-medium"
          >
            {fig.xlabel}
          </text>
        )}
        {fig.ylabel && (
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
            className="fill-slate-600 text-[10px] font-medium"
          >
            {fig.ylabel}
          </text>
        )}
      </svg>

      {/* English Legend */}
      {fig.hasLegend && (
        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600 pt-1">
          {fig.series.map((s, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{backgroundColor: s.color || '#1E3A5F'}}
              />
              {s.label}
            </span>
          ))}
          {fig.vlines
            .filter((v) => v.label)
            .map((v, idx) => (
              <span key={`vl-${idx}`} className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 inline-block" style={{backgroundColor: v.color}} />
                {v.label}
              </span>
            ))}
        </div>
      )}
    </div>
  );
};

export const Module09PythonEngine: React.FC<Module09PythonEngineProps> = ({
  caseStudy,
  params,
  mcResult,
  onNextModule,
}) => {
  const [selectedScript, setSelectedScript] = useState<ScriptId>('var_cvar');
  const [zScoreService, setZScoreService] = useState<number>(1.96);
  const [demandSigmaMultiplier, setDemandSigmaMultiplier] = useState<number>(1.0);
  const [code, setCode] = useState<string>(() =>
    buildTemplateCode('var_cvar', caseStudy, params, mcResult, 1.96, 1.0)
  );
  const [running, setRunning] = useState<boolean>(false);
  const [output, setOutput] = useState<PythonRunOutput | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [envStatus, setEnvStatus] = useState<PythonEnvStatus | null>(null);

  useEffect(() => {
    fetch('/api/python/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setEnvStatus(data);
      })
      .catch(() => {
        setEnvStatus({available: false, version: null, source: null});
      });
  }, []);

  const executeCode = useCallback(async (sourceCode: string) => {
    setRunning(true);
    setRunError(null);
    try {
      const resp = await fetch('/api/python/run', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code: sourceCode}),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '代码运行失败');
      }
      setOutput(data);
    } catch (err: unknown) {
      setRunError(err instanceof Error ? err.message : 'Python 执行服务连接失败');
    } finally {
      setRunning(false);
    }
  }, []);

  // Sync template when switching tab, case, or slider parameters
  useEffect(() => {
    const nextCode = buildTemplateCode(
      selectedScript,
      caseStudy,
      params,
      mcResult,
      zScoreService,
      demandSigmaMultiplier
    );
    setCode(nextCode);
    void executeCode(nextCode);
  }, [selectedScript, caseStudy, params, mcResult, zScoreService, demandSigmaMultiplier, executeCode]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
    }
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadPy = () => {
    const blob = new Blob([code], {type: 'text/x-python;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sc_risk_${selectedScript}.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetTemplate = () => {
    const tpl = buildTemplateCode(
      selectedScript,
      caseStudy,
      params,
      mcResult,
      zScoreService,
      demandSigmaMultiplier
    );
    setCode(tpl);
    void executeCode(tpl);
  };

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Header & Script Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Python 风险量化计算脚本与算法验证工作台
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              支持直接编辑并运行代码，在右侧输出窗口实时查看控制台结果与英文标注可视化图表，也可一键复制代码至外部环境运行。
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  envStatus === null
                    ? 'bg-slate-300'
                    : envStatus.available
                    ? 'bg-[#047857]'
                    : 'bg-[#B91C1C]'
                }`}
              />
              <span className="text-slate-500">
                {envStatus === null
                  ? '正在检测 Python 运行环境...'
                  : envStatus.available
                  ? `运行环境就绪：${envStatus.version}（${envStatus.source}）`
                  : '未检测到 Python 运行环境，请安装 Python 3 或使用项目内置运行时'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={running}
              onClick={() => executeCode(code)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? '运行中...' : '运行代码'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyCode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                copied
                  ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? '已复制代码' : '复制代码'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" /> 导出 .py
            </button>

            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap ml-1"
            >
              下一步：AI 风险诊断 →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              {id: 'var_cvar', label: '01. VaR / CVaR 概率求解'},
              {id: 'safety_stock', label: '02. 多级安全库存解析'},
              {id: 'eigen_cascade', label: '03. 网络传导特征度'},
              {id: 'sensitivity_scan', label: '04. 风险梯度敏感性扫描'},
            ] as Array<{id: ScriptId; label: string}>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedScript(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedScript === tab.id
                  ? 'bg-white text-[#1E3A5F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Editable Python Code Editor + Output Window */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Code Editor */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span>代码编辑区 (支持直接修改变量或绘图语句)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">z值</span>
                <select
                  value={zScoreService}
                  onChange={(e) => setZScoreService(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded px-2 py-1 font-mono text-xs"
                >
                  <option value={1.28}>1.28 (90%)</option>
                  <option value={1.65}>1.65 (95%)</option>
                  <option value={1.96}>1.96 (97.5%)</option>
                  <option value={2.33}>2.33 (99%)</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">波动缩放</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={demandSigmaMultiplier}
                  onChange={(e) => setDemandSigmaMultiplier(Number(e.target.value))}
                  className="w-16"
                />
                <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums w-8">
                  {demandSigmaMultiplier.toFixed(1)}×
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetTemplate}
                title="恢复同步当前实验室参数模板"
                className="inline-flex items-center gap-1 text-slate-500 hover:text-[#1E3A5F]"
              >
                <RefreshCw className="h-3 w-3" /> 重置模板
              </button>
            </div>
          </div>

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            aria-label="Python 代码编辑器"
            className="w-full h-[520px] p-4 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/40"
          />
        </div>

        {/* Right: Output Window (Console stdout/stderr + Rendered Charts) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#1E3A5F]" />
              <h3 className="text-sm font-semibold text-slate-900">输出窗口</h3>
            </div>
            {output && (
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                退出码 {output.exitCode} · 耗时 {output.durationMs}ms
              </span>
            )}
          </div>

          {runError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-mono">
              {runError}
            </div>
          )}

          {/* Console Output */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600">标准输出结果 (Console)</div>
            <pre className="p-3.5 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto min-h-[120px] max-h-[200px] overflow-y-auto whitespace-pre-wrap">
              {running
                ? 'Executing Python script...'
                : output?.stderr
                ? `${output.stdout ? output.stdout + '\n' : ''}[Error]\n${output.stderr}`
                : output?.stdout || '点击上方「运行代码」查看输出结果'}
            </pre>
          </div>

          {/* Chart Output */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-600">图形输出 (Figures)</div>
            {output && output.figures.length > 0 ? (
              <div className="space-y-3">
                {output.figures.map((fig, idx) => (
                  <FigureRenderer key={idx} fig={fig} />
                ))}
              </div>
            ) : (
              <div className="p-8 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-center text-xs text-slate-400">
                {running
                  ? '正在渲染图形输出...'
                  : '当前脚本运行未生成 plt 图形，或请点击「运行代码」执行绘图语句'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
