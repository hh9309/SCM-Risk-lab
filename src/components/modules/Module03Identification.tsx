import React, {useMemo, useState} from 'react';
import {Plus, Search} from 'lucide-react';
import {NodeTier, RiskCategory, RiskFactor} from '../../types/risk';
import {computeRiskScore, getRiskLevelLabel} from '../../utils/riskEngine';

interface Module03IdentificationProps {
  risks: RiskFactor[];
  onToggleRisk: (id: string) => void;
  onUpdateRisk: (id: string, patch: Partial<RiskFactor>) => void;
  onAddRisk: (risk: RiskFactor) => void;
  onNextModule: () => void;
}

const CATEGORIES: Array<'全部' | RiskCategory> = [
  '全部',
  '供应风险',
  '需求风险',
  '物流风险',
  '财务风险',
  '外部风险',
];

const TIERS: Array<'全部' | NodeTier> = [
  '全部',
  'Tier-2 上游原料',
  'Tier-1 核心供应',
  '核心制造/总装',
  '仓储与分拨',
  '终端需求市场',
];

const CATEGORY_COLORS: Record<RiskCategory, string> = {
  供应风险: '#1E3A5F',
  需求风险: '#0F766E',
  物流风险: '#B45309',
  财务风险: '#475569',
  外部风险: '#991B1B',
};

export const Module03Identification: React.FC<Module03IdentificationProps> = ({
  risks,
  onToggleRisk,
  onUpdateRisk,
  onAddRisk,
  onNextModule,
}) => {
  const [catFilter, setCatFilter] = useState<'全部' | RiskCategory>('全部');
  const [tierFilter, setTierFilter] = useState<'全部' | NodeTier>('全部');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add custom risk state
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<RiskCategory>('供应风险');
  const [newTier, setNewTier] = useState<NodeTier>('Tier-1 核心供应');
  const [newProb, setNewProb] = useState(3);
  const [newImpact, setNewImpact] = useState(4);

  const filteredRisks = useMemo(() => {
    return risks.filter((r) => {
      const mCat = catFilter === '全部' || r.category === catFilter;
      const mTier = tierFilter === '全部' || r.tier === tierFilter;
      const mStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && r.active) ||
        (statusFilter === 'inactive' && !r.active);
      const mSearch =
        search.trim() === '' ||
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        r.code.toLowerCase().includes(search.toLowerCase());
      return mCat && mTier && mStatus && mSearch;
    });
  }, [risks, catFilter, tierFilter, statusFilter, search]);

  // Category aggregation for horizontal bar visualization
  const categoryStats = useMemo(() => {
    const cats: RiskCategory[] = ['供应风险', '需求风险', '物流风险', '财务风险', '外部风险'];
    return cats.map((cat) => {
      const items = risks.filter((r) => r.category === cat && r.active);
      const totalScore = items.reduce((s, r) => s + computeRiskScore(r), 0);
      return {
        category: cat,
        count: items.length,
        totalScore: Number(totalScore.toFixed(1)),
        color: CATEGORY_COLORS[cat],
      };
    });
  }, [risks]);

  const maxCatScore = Math.max(...categoryStats.map((c) => c.totalScore), 20);
  const sumCatScore = Math.max(1, categoryStats.reduce((s, c) => s + c.totalScore, 0));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddRisk({
      id: `custom-${Date.now()}`,
      code: `CUS-${String(risks.length + 1).padStart(2, '0')}`,
      name: newName.trim(),
      category: newCat,
      tier: newTier,
      probability: newProb,
      impact: newImpact,
      exposureWeight: 1.15,
      controllability: 3,
      active: true,
      driver: newCat,
      mitigationHint: '用户自定义识别因子，建议纳入矩阵评估与压力测试',
    });
    setNewName('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Top Visualizations: Category Distribution & Interactive Donut Slicer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                五维风险分类累计暴露得分（点击类别可联动切片）
              </h2>
              <p className="text-xs text-slate-500">
                仅统计当前已激活纳入实验的风险因子，实时反映风险结构分布
              </p>
            </div>
            {catFilter !== '全部' && (
              <button
                type="button"
                onClick={() => setCatFilter('全部')}
                className="text-xs text-[#1E3A5F] hover:underline"
              >
                清除分类切片
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-1">
            {/* Interactive SVG Donut Chart */}
            <div className="md:col-span-5 flex flex-col items-center">
              <svg viewBox="0 0 180 180" className="w-40 h-40 overflow-visible">
                {(() => {
                  const r = 64;
                  const c = 2 * Math.PI * r;
                  let acc = 0;
                  return categoryStats.map((item) => {
                    const frac = item.totalScore / sumCatScore;
                    const dash = frac * c;
                    const offset = -acc;
                    acc += dash;
                    const isSelected = catFilter === item.category;
                    return (
                      <circle
                        key={item.category}
                        cx="90"
                        cy="90"
                        r={r}
                        fill="none"
                        stroke={item.color}
                        strokeWidth={isSelected ? 22 : 17}
                        strokeDasharray={`${Math.max(0, dash - 2)} ${c}`}
                        strokeDashoffset={offset}
                        transform="rotate(-90 90 90)"
                        opacity={catFilter === '全部' || isSelected ? 0.92 : 0.3}
                        onClick={() =>
                          setCatFilter(catFilter === item.category ? '全部' : item.category)
                        }
                        className="cursor-pointer transition-all duration-200"
                      />
                    );
                  });
                })()}
                <text x="90" y="86" textAnchor="middle" className="fill-slate-400 text-[10px]">
                  激活总暴露
                </text>
                <text x="90" y="104" textAnchor="middle" className="fill-slate-900 text-base font-semibold font-mono tabular-nums">
                  {sumCatScore.toFixed(1)}
                </text>
              </svg>

              {/* Severity Distribution Stacked Bar */}
              {(() => {
                const activeList = risks.filter((r) => r.active);
                const counts = {高危: 0, 预警: 0, 关注: 0, 可控: 0};
                activeList.forEach((r) => {
                  const lbl = getRiskLevelLabel(computeRiskScore(r)).label;
                  counts[lbl] += 1;
                });
                const total = Math.max(1, activeList.length);
                const segs = [
                  {label: '高危', count: counts.高危, color: '#B91C1C'},
                  {label: '预警', count: counts.预警, color: '#D97706'},
                  {label: '关注', count: counts.关注, color: '#1E3A5F'},
                  {label: '可控', count: counts.可控, color: '#059669'},
                ];
                return (
                  <div className="w-full mt-2 space-y-1.5">
                    <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100">
                      {segs.map((sg) => (
                        <div
                          key={sg.label}
                          style={{
                            width: `${(sg.count / total) * 100}%`,
                            backgroundColor: sg.color,
                          }}
                          title={`${sg.label}: ${sg.count}项`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2.5 text-[10px] text-slate-500 tabular-nums">
                      {segs.map((sg) => (
                        <span key={sg.label} className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full" style={{backgroundColor: sg.color}} />
                          {sg.label} {sg.count}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Category Horizontal Bars */}
            <div className="md:col-span-7 space-y-2.5">
              {categoryStats.map((item) => {
                const pct = Math.round((item.totalScore / maxCatScore) * 100);
                const share = ((item.totalScore / sumCatScore) * 100).toFixed(1);
                const isSelected = catFilter === item.category;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() =>
                      setCatFilter(catFilter === item.category ? '全部' : item.category)
                    }
                    className={`w-full text-left group rounded-lg p-1.5 transition-colors ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800">{item.category}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {item.count} 项 · {item.totalScore} ({share}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: item.color,
                          opacity: catFilter === '全部' || isSelected ? 0.9 : 0.35,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tier Distribution Summary */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">供应链节点层级风险分布</h2>
            <p className="text-xs text-slate-500">按上中下游拓扑位置切片统计风险暴露</p>
          </div>

          <div className="space-y-2.5">
            {TIERS.filter((t) => t !== '全部').map((tier) => {
              const items = risks.filter((r) => r.tier === tier && r.active);
              const score = items.reduce((s, r) => s + computeRiskScore(r), 0);
              const isSel = tierFilter === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tierFilter === tier ? '全部' : (tier as NodeTier))}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-colors ${
                    isSel
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.05] text-[#1E3A5F] font-medium'
                      : 'border-slate-100 bg-[#F8FAFC] text-slate-700 hover:border-slate-200'
                  }`}
                >
                  <span>{tier}</span>
                  <span className="font-mono tabular-nums">
                    {items.length} 项 · {score.toFixed(1)} 分
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              当前激活 {risks.filter((r) => r.active).length} / {risks.length} 项风险因子
            </span>
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              下一步：矩阵热力评估 →
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar + Add Custom Risk */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    catFilter === cat
                      ? 'bg-white text-[#1E3A5F] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  {id: 'all', label: '全部状态'},
                  {id: 'active', label: '已激活'},
                  {id: 'inactive', label: '已屏蔽'},
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st.id
                      ? 'bg-white text-[#1E3A5F] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="检索风险编号或名称..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1E3A5F] w-48"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              新增识别因子
            </button>
          </div>
        </div>

        {/* Inline Custom Risk Creation */}
        {showAddForm && (
          <form
            onSubmit={handleCreate}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-lg bg-[#F8FAFC] border border-slate-200"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="输入风险因子描述，例如：港口工人罢工停摆"
              className="md:col-span-2 px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as RiskCategory)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {CATEGORIES.filter((c) => c !== '全部').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={newTier}
              onChange={(e) => setNewTier(e.target.value as NodeTier)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {TIERS.filter((t) => t !== '全部').map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">P:{newProb}</span>
              <input
                type="range"
                min={1}
                max={5}
                value={newProb}
                onChange={(e) => setNewProb(Number(e.target.value))}
                className="w-16"
              />
              <span className="text-slate-500">I:{newImpact}</span>
              <input
                type="range"
                min={1}
                max={5}
                value={newImpact}
                onChange={(e) => setNewImpact(Number(e.target.value))}
                className="w-16"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg"
              >
                确认添加
              </button>
            </div>
          </form>
        )}

        {/* High-Density Risk Register Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-3">启用</th>
                <th className="py-2.5 px-3">编号 / 风险事件</th>
                <th className="py-2.5 px-3">分类与环节</th>
                <th className="py-2.5 px-3">发生概率 (1-5)</th>
                <th className="py-2.5 px-3">影响程度 (1-5)</th>
                <th className="py-2.5 px-3 text-right">综合风险值</th>
                <th className="py-2.5 px-3 text-right">风险等级</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filteredRisks.map((r) => {
                const score = computeRiskScore(r);
                const level = getRiskLevelLabel(score);
                return (
                  <tr
                    key={r.id}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      !r.active ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={r.active}
                        onChange={() => onToggleRisk(r.id)}
                        className="h-4 w-4 rounded border-slate-300 accent-[#1E3A5F] cursor-pointer"
                        aria-label={`切换启用 ${r.name}`}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">
                        <span className="font-mono text-xs text-slate-400 mr-2">{r.code}</span>
                        {r.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{r.mitigationHint}</div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      <span>{r.category}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-500">{r.tier}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={r.probability}
                          onChange={(e) =>
                            onUpdateRisk(r.id, {probability: Number(e.target.value)})
                          }
                          className="w-20"
                        />
                        <span className="font-mono text-xs tabular-nums w-4 text-slate-700">
                          {r.probability}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={r.impact}
                          onChange={(e) => onUpdateRisk(r.id, {impact: Number(e.target.value)})}
                          className="w-20"
                        />
                        <span className="font-mono text-xs tabular-nums w-4 text-slate-700">
                          {r.impact}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {score.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className="text-xs font-medium"
                        style={{color: level.color}}
                      >
                        {level.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
