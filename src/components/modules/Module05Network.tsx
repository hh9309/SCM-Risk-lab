import React, {useMemo, useState} from 'react';
import {AlertTriangle, Zap} from 'lucide-react';
import {CaseStudy, NetworkNode, NodeTier, SimulationParams} from '../../types/risk';
import {computeNetworkPropagation} from '../../utils/riskEngine';

interface Module05NetworkProps {
  caseStudy: CaseStudy;
  params: SimulationParams;
  onNextModule: () => void;
}

const TIER_FILTERS: Array<'全部层级' | NodeTier> = [
  '全部层级',
  'Tier-2 上游原料',
  'Tier-1 核心供应',
  '核心制造/总装',
  '仓储与分拨',
  '终端需求市场',
];

export const Module05Network: React.FC<Module05NetworkProps> = ({
  caseStudy,
  params,
  onNextModule,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(caseStudy.nodes[0]?.id ?? '');
  const [disruptedNodeId, setDisruptedNodeId] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<'全部层级' | NodeTier>('全部层级');
  const [riskThreshold, setRiskThreshold] = useState<number>(0);

  const {nodeRiskMap, edgeLoadMap} = useMemo(
    () => computeNetworkPropagation(caseStudy.nodes, caseStudy.edges, disruptedNodeId, params),
    [caseStudy.nodes, caseStudy.edges, disruptedNodeId, params]
  );

  const selectedNode: NetworkNode =
    caseStudy.nodes.find((n) => n.id === selectedNodeId) ?? caseStudy.nodes[0];

  const getNodeColor = (risk: number) => {
    if (risk >= 75) return {fill: '#FEF2F2', stroke: '#DC2626', text: '#991B1B', label: '高危传导'};
    if (risk >= 55) return {fill: '#FFFBEB', stroke: '#D97706', text: '#92400E', label: '中度承压'};
    return {fill: '#F0FDF4', stroke: '#059669', text: '#065F46', label: '相对稳态'};
  };

  const rankedNodes = useMemo(() => {
    return [...caseStudy.nodes]
      .filter((n) => (tierFilter === '全部层级' || n.tier === tierFilter) && (nodeRiskMap[n.id] ?? 0) >= riskThreshold)
      .sort((a, b) => (nodeRiskMap[b.id] ?? 0) - (nodeRiskMap[a.id] ?? 0));
  }, [caseStudy.nodes, tierFilter, riskThreshold, nodeRiskMap]);

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Top Slicer Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              多级供应链风险拓扑网络与级联传播地图
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              点击网络中任意节点查看局部缓冲与脆弱度，并可点击「模拟该节点中断」实时推演下游风险级联放大路径。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {disruptedNodeId && (
              <button
                type="button"
                onClick={() => setDisruptedNodeId(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
              >
                解除中断注入（恢复常态）
              </button>
            )}
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              下一步：动态时序传导仿真 →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {TIER_FILTERS.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTierFilter(tf)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tierFilter === tf
                    ? 'bg-white text-[#1E3A5F] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label htmlFor="net-threshold" className="text-slate-600 font-medium whitespace-nowrap">
              节点风险过滤阈值 ≥
            </label>
            <input
              id="net-threshold"
              type="range"
              min={0}
              max={85}
              step={5}
              value={riskThreshold}
              onChange={(e) => setRiskThreshold(Number(e.target.value))}
              className="w-28"
            />
            <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums w-8">
              {riskThreshold}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: SVG Topological Canvas + Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>拓扑流向：上游原材料 → 核心制造/总装 → 仓储分拨 → 终端市场</span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" /> 稳态 (&lt;55)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> 承压 (55–74)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> 高危 (≥75)
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/70 overflow-hidden">
            <svg viewBox="0 0 1000 460" className="w-full h-auto select-none">
              <defs>
                <marker
                  id="arrow-normal"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8" />
                </marker>
                <marker
                  id="arrow-hot"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
                </marker>
              </defs>

              {/* Subtle Tier Background Columns */}
              <text x="110" y="34" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                Tier-2 上游原料
              </text>
              <text x="325" y="34" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                Tier-1 核心供应
              </text>
              <text x="540" y="34" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                制造 / 集货枢纽
              </text>
              <text x="740" y="34" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                仓储 / 跨境通道
              </text>
              <text x="915" y="34" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                终端需求市场
              </text>

              {/* Edges */}
              {caseStudy.edges.map((edge) => {
                const src = caseStudy.nodes.find((n) => n.id === edge.source);
                const tgt = caseStudy.nodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;

                const load = edgeLoadMap[edge.id] ?? 30;
                const isHot = load >= 55;
                const strokeW = Math.max(1.5, (edge.flowShare / 100) * 4.5);
                const mx = (src.x + tgt.x) / 2;
                const d = `M ${src.x + 56} ${src.y} C ${mx} ${src.y}, ${mx} ${tgt.y}, ${
                  tgt.x - 56
                } ${tgt.y}`;

                return (
                  <g key={edge.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={isHot ? '#DC2626' : '#94A3B8'}
                      strokeOpacity={isHot ? 0.78 : 0.45}
                      strokeWidth={strokeW}
                      markerEnd={isHot ? 'url(#arrow-hot)' : 'url(#arrow-normal)'}
                    />
                    <text
                      x={mx}
                      y={(src.y + tgt.y) / 2 - 8}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${
                        isHot ? 'fill-[#B91C1C] font-semibold' : 'fill-slate-500'
                      }`}
                    >
                      {edge.channelType} · {edge.transitDays}d
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {caseStudy.nodes.map((node) => {
                const risk = nodeRiskMap[node.id] ?? 40;
                const style = getNodeColor(risk);
                const isSelected = selectedNode?.id === node.id;
                const isDisrupted = disruptedNodeId === node.id;
                const dimmed =
                  (tierFilter !== '全部层级' && node.tier !== tierFilter) ||
                  risk < riskThreshold;

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.25 : 1}
                  >
                    {isDisrupted && (
                      <rect
                        x={node.x - 66}
                        y={node.y - 36}
                        width="132"
                        height="72"
                        rx="12"
                        fill="none"
                        stroke="#DC2626"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    )}
                    <rect
                      x={node.x - 58}
                      y={node.y - 29}
                      width="116"
                      height="58"
                      rx="9"
                      fill={style.fill}
                      stroke={isSelected ? '#1E3A5F' : style.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x={node.x}
                      y={node.y - 7}
                      textAnchor="middle"
                      className="fill-slate-900 text-[11px] font-semibold"
                    >
                      {node.name.length > 9 ? node.name.slice(0, 9) + '…' : node.name}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 12}
                      textAnchor="middle"
                      className="text-[10px] font-mono tabular-nums"
                      fill={style.text}
                    >
                      风险 {risk} · 缓冲 {node.bufferDays}d
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Cascading Value-at-Risk Waterfall Visualization */}
          {(() => {
            const focusNode =
              (disruptedNodeId
                ? caseStudy.nodes.find((n) => n.id === disruptedNodeId)
                : selectedNode) ?? caseStudy.nodes[0];
            if (!focusNode) return null;

            const grossDailyExposure = focusNode.dailyCapacityValue;
            const bufferShield = Number(
              (grossDailyExposure * Math.min(0.42, focusNode.bufferDays / 55)).toFixed(1)
            );
            const backupShield = Number(
              (grossDailyExposure * (focusNode.backupRatio / 100) * 0.55).toFixed(1)
            );
            const netDownstreamLoss = Math.max(
              15,
              Number((grossDailyExposure - bufferShield - backupShield).toFixed(1))
            );
            const steps = [
              {label: '源节点日均货值', val: grossDailyExposure, start: 0, end: grossDailyExposure, color: '#1E3A5F'},
              {label: '安全缓冲抵消', val: -bufferShield, start: grossDailyExposure - bufferShield, end: grossDailyExposure, color: '#0F766E'},
              {label: '备选替代分流', val: -backupShield, start: netDownstreamLoss, end: grossDailyExposure - bufferShield, color: '#059669'},
              {label: '净下游传导敞口', val: netDownstreamLoss, start: 0, end: netDownstreamLoss, color: '#DC2626'},
            ];
            const maxW = Math.max(grossDailyExposure * 1.12, 100);
            const wH = 148;
            const wW = 680;
            const pL = 44;
            const pR = 20;
            const pT = 18;
            const pB = 26;
            const colW = (wW - pL - pR) / steps.length;
            const yFn = (v: number) => pT + (1 - v / maxW) * (wH - pT - pB);

            return (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">
                    节点中断日均货值传导与缓冲抵消瀑布图（{focusNode.name}）
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    净传导敞口 {netDownstreamLoss} 万元/天
                  </span>
                </div>

                <svg viewBox={`0 0 ${wW} ${wH}`} className="w-full h-auto overflow-visible">
                  {[0, 0.5, 1].map((t) => {
                    const y = pT + t * (wH - pT - pB);
                    const v = Math.round(maxW * (1 - t));
                    return (
                      <g key={t}>
                        <line x1={pL} y1={y} x2={wW - pR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                        <text x={pL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                          {v}
                        </text>
                      </g>
                    );
                  })}

                  {steps.map((st, idx) => {
                    const bw = Math.min(72, colW * 0.52);
                    const x = pL + idx * colW + (colW - bw) / 2;
                    const yTop = yFn(st.end);
                    const yBot = yFn(st.start);
                    const h = Math.max(4, yBot - yTop);
                    return (
                      <g key={st.label}>
                        <rect
                          x={x}
                          y={yTop}
                          width={bw}
                          height={h}
                          rx="3"
                          fill={st.color}
                          fillOpacity="0.86"
                        />
                        <text
                          x={x + bw / 2}
                          y={yTop - 5}
                          textAnchor="middle"
                          className="text-[10px] font-mono font-semibold"
                          fill={st.color}
                        >
                          {st.val > 0 ? st.val : st.val}万
                        </text>
                        <text
                          x={x + bw / 2}
                          y={wH - 8}
                          textAnchor="middle"
                          className="fill-slate-600 text-[10px]"
                        >
                          {st.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            );
          })()}
        </div>

        {/* Right: Node Inspector & Cascade Ranking */}
        <div className="xl:col-span-4 space-y-5">
          {selectedNode && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">
                    {selectedNode.tier} · {selectedNode.region}
                  </div>
                  <h3 className="text-[15px] font-semibold text-slate-900 mt-0.5">
                    {selectedNode.name}
                  </h3>
                </div>
                <span
                  className="text-xs font-mono font-semibold tabular-nums"
                  style={{color: getNodeColor(nodeRiskMap[selectedNode.id] ?? 40).text}}
                >
                  传导指数 {nodeRiskMap[selectedNode.id]}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#F8FAFC]">
                  <div className="text-slate-400 text-[11px]">固有脆弱度</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedNode.vulnerability} / 100
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAFC]">
                  <div className="text-slate-400 text-[11px]">局部安全缓冲</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedNode.bufferDays} 天
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAFC]">
                  <div className="text-slate-400 text-[11px]">备选替代能力</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedNode.backupRatio}%
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F8FAFC]">
                  <div className="text-slate-400 text-[11px]">日均承载货值</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedNode.dailyCapacityValue} 万元/天
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDisruptedNodeId(
                    disruptedNodeId === selectedNode.id ? null : selectedNode.id
                  )
                }
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                  disruptedNodeId === selectedNode.id
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                }`}
              >
                {disruptedNodeId === selectedNode.id ? (
                  <>
                    <Zap className="h-3.5 w-3.5" /> 解除此节点中断故障
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" /> 模拟该节点中断级联传导
                  </>
                )}
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">节点级联风险排行</h3>
              <span className="text-xs text-slate-400 tabular-nums">{rankedNodes.length} 个节点</span>
            </div>
            <div className="space-y-2">
              {rankedNodes.map((n) => {
                const val = nodeRiskMap[n.id] ?? 0;
                const st = getNodeColor(val);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNodeId(n.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors ${
                      selectedNode?.id === n.id
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-medium text-slate-800 truncate">{n.name}</span>
                    <span className="font-mono font-semibold tabular-nums" style={{color: st.text}}>
                      {val} ({st.label})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
