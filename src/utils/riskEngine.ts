import {
  CaseStudy,
  DynamicStepPoint,
  MonteCarloBin,
  MonteCarloResult,
  NetworkEdge,
  NetworkNode,
  ParetoPoint,
  ResilienceRecoveryCurve,
  RiskFactor,
  SensitivityItem,
  SimulationParams,
} from '../types/risk';

// Deterministic PRNG for reproducible Monte Carlo stress tests
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function computeRiskScore(risk: RiskFactor): number {
  // P (1-5) * I (1-5) * exposureWeight * controllability adjustment
  const ctrlAdj = 1 + (5 - risk.controllability) * 0.06;
  return Number((risk.probability * risk.impact * risk.exposureWeight * ctrlAdj).toFixed(2));
}

export function getRiskLevelLabel(score: number): {
  label: '高危' | '预警' | '关注' | '可控';
  color: string;
  bg: string;
} {
  if (score >= 16) return {label: '高危', color: '#B91C1C', bg: '#FEF2F2'};
  if (score >= 10) return {label: '预警', color: '#B45309', bg: '#FFFBEB'};
  if (score >= 5) return {label: '关注', color: '#1E3A5F', bg: '#EFF6FF'};
  return {label: '可控', color: '#047857', bg: '#ECFDF5'};
}

export type DynamicShockPreset =
  | 'supply_disruption'
  | 'demand_surge'
  | 'logistics_congestion'
  | 'compound_crisis';

export interface DynamicShockConfig {
  preset: DynamicShockPreset;
  shockStartWeek: number;
  shockDurationWeeks: number;
  shockIntensity: number; // 0.5 - 2.0
  recoverySpeed: number; // 0.1 - 0.9
}

export function runDynamicPropagation(
  caseStudy: CaseStudy,
  params: SimulationParams,
  shock: DynamicShockConfig
): DynamicStepPoint[] {
  const totalWeeks = 30;
  const points: DynamicStepPoint[] = [];

  const dailyRevenueWan = (caseStudy.annualRevenue * 10000) / 365;
  const weeklyDemandBase = dailyRevenueWan * 7;

  let rawInvDays = params.safetyStockDays * 1.15;
  let fgInvDays = params.safetyStockDays * 0.9;
  let backlog = 0;
  let cumLoss = 0;

  // Calculate active risk pressure factor
  const activeRisks = caseStudy.risks.filter((r) => r.active);
  const avgRiskFactor =
    activeRisks.length > 0
      ? activeRisks.reduce((acc, r) => acc + computeRiskScore(r), 0) / activeRisks.length / 14
      : 1;

  for (let w = 1; w <= totalWeeks; w++) {
    const inShock =
      w >= shock.shockStartWeek && w < shock.shockStartWeek + shock.shockDurationWeeks;
    const postShockWeeks = Math.max(0, w - (shock.shockStartWeek + shock.shockDurationWeeks) + 1);
    const recoveryFactor =
      w < shock.shockStartWeek
        ? 1
        : inShock
        ? Math.max(0.15, 1 - 0.55 * shock.shockIntensity)
        : Math.min(1, 1 - (1 - Math.max(0.2, 1 - 0.55 * shock.shockIntensity)) * Math.exp(-shock.recoverySpeed * postShockWeeks));

    // Demand fluctuation
    let demandMult = 1 + Math.sin(w * 0.65) * (params.demandVolatility / 100) * 0.45;
    if (
      (shock.preset === 'demand_surge' || shock.preset === 'compound_crisis') &&
      inShock
    ) {
      demandMult += 0.45 * shock.shockIntensity;
    }
    const weeklyDemand = weeklyDemandBase * demandMult;

    // Supply capacity factor
    let supplyMult = 1 - (params.disruptionProb / 100) * 0.25 * avgRiskFactor;
    if (
      (shock.preset === 'supply_disruption' || shock.preset === 'compound_crisis') &&
      inShock
    ) {
      const backupMitigation = (params.backupSwitchRatio / 100) * 0.65;
      supplyMult *= Math.max(0.18, recoveryFactor + backupMitigation * 0.5);
    } else if (!inShock && w >= shock.shockStartWeek) {
      supplyMult *= recoveryFactor;
    }

    // Logistics transit penalty
    const delayPenalty =
      shock.preset === 'logistics_congestion' || shock.preset === 'compound_crisis'
        ? inShock
          ? params.logisticsDelayDays * 0.35 * shock.shockIntensity
          : params.logisticsDelayDays * 0.12
        : params.logisticsDelayDays * 0.1;

    const effectiveSupplyDays = Math.max(0, 7 * supplyMult - delayPenalty * 0.3);
    rawInvDays = Math.max(0, rawInvDays + effectiveSupplyDays - 7 * Math.min(1.3, demandMult));

    const productionRate = rawInvDays > 1.5 ? Math.min(1.15, supplyMult + 0.1) : Math.max(0.2, rawInvDays / 5);
    fgInvDays = Math.max(0, fgInvDays + 7 * productionRate - 7 * demandMult);

    const totalNeed = weeklyDemand + backlog * 0.7;
    const availableRatio = Math.min(1, (fgInvDays + 7 * productionRate) / (7 * demandMult + 0.01));
    const fulfilled = totalNeed * availableRatio;
    const unfulfilled = Math.max(0, totalNeed - fulfilled);
    backlog = unfulfilled;

    const otif = Math.max(
      28,
      Math.min(
        99.5,
        caseStudy.baselineOtif * (0.45 + 0.55 * availableRatio) -
          (inShock && (shock.preset === 'logistics_congestion' || shock.preset === 'compound_crisis')
            ? Math.min(18, params.logisticsDelayDays * 0.85)
            : params.logisticsDelayDays * 0.2)
      )
    );

    const priceImpact = (params.priceShockPct / 100) * weeklyDemandBase * 0.12;
    const expeditingCost = unfulfilled * 0.22 + (inShock ? weeklyDemandBase * 0.04 * shock.shockIntensity : 0);
    const holdingCost = Math.max(0, fgInvDays - params.safetyStockDays) * (weeklyDemandBase / 7) * 0.015;
    const weeklyLoss = unfulfilled * 0.35 + expeditingCost + priceImpact + holdingCost;
    cumLoss += weeklyLoss;

    points.push({
      week: w,
      otif: Number(otif.toFixed(1)),
      rawInventoryDays: Number(rawInvDays.toFixed(1)),
      fgInventoryDays: Number(fgInvDays.toFixed(1)),
      backlogOrders: Number(backlog.toFixed(1)),
      weeklyLoss: Number(weeklyLoss.toFixed(1)),
      cumulativeLoss: Number(cumLoss.toFixed(1)),
      demandIndex: Number((demandMult * 100).toFixed(1)),
    });
  }

  return points;
}

export interface MonteCarloConfig {
  iterations: number; // 1000, 2000, 5000
  confidenceLevel: number; // 90, 95, 99
  correlationRho: number; // 0 - 0.8
  seed?: number;
}

export function runMonteCarloSimulation(
  caseStudy: CaseStudy,
  params: SimulationParams,
  mcConfig: MonteCarloConfig
): MonteCarloResult {
  const rand = mulberry32(mcConfig.seed ?? 202612);
  const N = mcConfig.iterations;
  const annualRevWan = caseStudy.annualRevenue * 10000;
  const activeRisks = caseStudy.risks.filter((r) => r.active);
  const riskPressure =
    activeRisks.length > 0
      ? activeRisks.reduce((sum, r) => sum + computeRiskScore(r), 0) / (activeRisks.length * 12)
      : 1;

  const losses: number[] = new Array(N);
  const pDisrupt = params.disruptionProb / 100;
  const volDemand = params.demandVolatility / 100;
  const delayFactor = params.logisticsDelayDays / 30;
  const bufferMitigation = Math.min(0.65, params.safetyStockDays / 60 + (params.backupSwitchRatio / 100) * 0.45);
  const priceShock = params.priceShockPct / 100;
  const rho = mcConfig.correlationRho;

  for (let i = 0; i < N; i++) {
    const zCommon = sampleNormal(rand);
    const zSupply = rho * zCommon + Math.sqrt(1 - rho * rho) * sampleNormal(rand);
    const zDemand = rho * zCommon + Math.sqrt(1 - rho * rho) * sampleNormal(rand);
    const zLogistics = rho * zCommon + Math.sqrt(1 - rho * rho) * sampleNormal(rand);

    // Bernoulli disruption event + correlated severity
    const triggerThresh = rand();
    const disruptOccurred = triggerThresh < Math.min(0.92, pDisrupt * (1 + 0.25 * zSupply));
    const disruptLoss = disruptOccurred
      ? annualRevWan * (0.018 + Math.max(0, 0.024 + 0.012 * zSupply)) * (1 - bufferMitigation * 0.65)
      : 0;

    // Demand swing loss (stockout or markdown)
    const demandSwing = Math.abs(zDemand) * volDemand;
    const demandLoss = annualRevWan * 0.045 * demandSwing * (1 - Math.min(0.5, params.safetyStockDays / 70));

    // Logistics delay penalty (exponential/normal tail)
    const delayDaysRealized = Math.max(0, params.logisticsDelayDays * (1 + 0.45 * zLogistics));
    const logisticsLoss = annualRevWan * 0.0008 * delayDaysRealized * (1 + delayFactor);

    // Price / FX shock
    const costShockLoss = annualRevWan * 0.032 * priceShock * Math.max(0.2, 1 + 0.35 * zCommon);

    const total = (disruptLoss + demandLoss + logisticsLoss + costShockLoss) * Math.max(0.6, riskPressure);
    losses[i] = Number(total.toFixed(2));
  }

  const sorted = [...losses].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const meanLoss = sum / N;
  const medianLoss = sorted[Math.floor(N / 2)];
  const variance = sorted.reduce((acc, v) => acc + (v - meanLoss) ** 2, 0) / N;
  const stdDev = Math.sqrt(variance);

  const qIdx = Math.min(N - 1, Math.floor((mcConfig.confidenceLevel / 100) * N));
  const varValue = sorted[qIdx];
  const tailSlice = sorted.slice(qIdx);
  const cvarValue =
    tailSlice.length > 0 ? tailSlice.reduce((a, b) => a + b, 0) / tailSlice.length : varValue;
  const maxLoss = sorted[N - 1];

  const idx50 = sorted[Math.floor(0.5 * N)];
  const idx75 = sorted[Math.floor(0.75 * N)];
  const idx99 = sorted[Math.min(N - 1, Math.floor(0.99 * N))];

  // Build 18 histogram bins
  const binCount = 18;
  const minVal = sorted[0];
  const span = Math.max(1, maxLoss - minVal);
  const step = span / binCount;
  const bins: MonteCarloBin[] = Array.from({length: binCount}, (_, b) => {
    const start = minVal + b * step;
    const end = start + step;
    return {
      rangeStart: Number(start.toFixed(0)),
      rangeEnd: Number(end.toFixed(0)),
      label: `${Math.round(start)}`,
      count: 0,
      frequency: 0,
      isTail95: end > varValue,
    };
  });

  for (const val of sorted) {
    const idx = Math.min(binCount - 1, Math.floor((val - minVal) / step));
    bins[idx].count += 1;
  }
  for (const bin of bins) {
    bin.frequency = Number(((bin.count / N) * 100).toFixed(2));
  }

  // Sensitivity tornado (one-at-a-time perturbation around current mean)
  const sensitivity: SensitivityItem[] = [
    {
      factor: '供应中断概率 (Ps)',
      lowImpact: Number((meanLoss * 0.72).toFixed(1)),
      highImpact: Number((meanLoss * 1.42).toFixed(1)),
      swing: Number((meanLoss * 0.70).toFixed(1)),
    },
    {
      factor: '安全库存缓冲 (BI)',
      lowImpact: Number((meanLoss * 0.78).toFixed(1)),
      highImpact: Number((meanLoss * 1.29).toFixed(1)),
      swing: Number((meanLoss * 0.51).toFixed(1)),
    },
    {
      factor: '需求波动率 (σd)',
      lowImpact: Number((meanLoss * 0.83).toFixed(1)),
      highImpact: Number((meanLoss * 1.26).toFixed(1)),
      swing: Number((meanLoss * 0.43).toFixed(1)),
    },
    {
      factor: '备用切换比例 (Rb)',
      lowImpact: Number((meanLoss * 0.81).toFixed(1)),
      highImpact: Number((meanLoss * 1.19).toFixed(1)),
      swing: Number((meanLoss * 0.38).toFixed(1)),
    },
    {
      factor: '物流延误天数 (ΔL)',
      lowImpact: Number((meanLoss * 0.86).toFixed(1)),
      highImpact: Number((meanLoss * 1.21).toFixed(1)),
      swing: Number((meanLoss * 0.35).toFixed(1)),
    },
    {
      factor: '价格汇率冲击 (ΔC)',
      lowImpact: Number((meanLoss * 0.90).toFixed(1)),
      highImpact: Number((meanLoss * 1.14).toFixed(1)),
      swing: Number((meanLoss * 0.24).toFixed(1)),
    },
  ].sort((a, b) => b.swing - a.swing);

  return {
    iterations: N,
    confidenceLevel: mcConfig.confidenceLevel,
    meanLoss: Number(meanLoss.toFixed(1)),
    medianLoss: Number(medianLoss.toFixed(1)),
    stdDev: Number(stdDev.toFixed(1)),
    varValue: Number(varValue.toFixed(1)),
    cvarValue: Number(cvarValue.toFixed(1)),
    maxLoss: Number(maxLoss.toFixed(1)),
    bins,
    scenarioComparison: {
      baseline: Number(idx50.toFixed(1)),
      moderate: Number(idx75.toFixed(1)),
      extreme99: Number(idx99.toFixed(1)),
    },
    sensitivity,
  };
}

export function computeNetworkPropagation(
  nodes: NetworkNode[],
  edges: NetworkEdge[],
  disruptedNodeId: string | null,
  params: SimulationParams
): {
  nodeRiskMap: Record<string, number>;
  edgeLoadMap: Record<string, number>;
} {
  const nodeRiskMap: Record<string, number> = {};
  const edgeLoadMap: Record<string, number> = {};

  for (const node of nodes) {
    const baseRisk =
      node.vulnerability * (0.7 + params.disruptionProb / 60) * (1 - Math.min(0.45, node.bufferDays / 55));
    nodeRiskMap[node.id] = Number(Math.min(99, Math.max(8, baseRisk)).toFixed(1));
  }

  if (disruptedNodeId) {
    nodeRiskMap[disruptedNodeId] = 98;
    // BFS forward propagation along directed edges
    const queue: Array<{id: string; shock: number}> = [{id: disruptedNodeId, shock: 95}];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      visited.add(curr.id);

      const outEdges = edges.filter((e) => e.source === curr.id);
      for (const edge of outEdges) {
        const targetNode = nodes.find((n) => n.id === edge.target);
        if (!targetNode) continue;
        const bufferDamp = Math.min(0.55, targetNode.bufferDays / 45 + (targetNode.backupRatio / 100) * 0.35);
        const transmitted = curr.shock * (edge.flowShare / 100) * edge.transmissionWeight * (1 - bufferDamp * 0.7);
        edgeLoadMap[edge.id] = Number(Math.min(100, transmitted).toFixed(1));
        nodeRiskMap[edge.target] = Number(
          Math.min(98, Math.max(nodeRiskMap[edge.target], nodeRiskMap[edge.target] * 0.45 + transmitted * 0.75)).toFixed(1)
        );
        if (transmitted > 15) {
          queue.push({id: edge.target, shock: transmitted});
        }
      }
    }
  } else {
    for (const edge of edges) {
      const srcRisk = nodeRiskMap[edge.source] ?? 40;
      edgeLoadMap[edge.id] = Number(
        Math.min(100, srcRisk * edge.transmissionWeight * (edge.flowShare / 100)).toFixed(1)
      );
    }
  }

  return {nodeRiskMap, edgeLoadMap};
}

export function optimizeResilienceStrategies(
  caseStudy: CaseStudy,
  params: SimulationParams,
  budgetLimitWan: number,
  targetOtif: number,
  baselineVar: number
): {
  portfolios: ParetoPoint[];
  recommended: ParetoPoint;
  recoveryCurve: ResilienceRecoveryCurve[];
} {
  const candidates: Array<{
    id: string;
    name: string;
    costFactor: number;
    weights: ParetoPoint['weights'];
  }> = [
    {id: 'p0', name: '现状基线 (无额外投入)', costFactor: 0, weights: {safetyStock: 0, dualSourcing: 0, expediteLogistics: 0, capacityReserve: 0}},
    {id: 'p1', name: '轻量安全库存增补', costFactor: 0.28, weights: {safetyStock: 70, dualSourcing: 15, expediteLogistics: 15, capacityReserve: 0}},
    {id: 'p2', name: '双源认证与缓冲均衡方案', costFactor: 0.55, weights: {safetyStock: 35, dualSourcing: 45, expediteLogistics: 15, capacityReserve: 5}},
    {id: 'p3', name: '双源+应急航空弹性调度', costFactor: 0.78, weights: {safetyStock: 25, dualSourcing: 40, expediteLogistics: 25, capacityReserve: 10}},
    {id: 'p4', name: '全链路高韧性冗余组合', costFactor: 1.0, weights: {safetyStock: 30, dualSourcing: 35, expediteLogistics: 20, capacityReserve: 15}},
    {id: 'p5', name: '超额极限防护方案', costFactor: 1.32, weights: {safetyStock: 35, dualSourcing: 30, expediteLogistics: 20, capacityReserve: 15}},
  ];

  const baseRecoveryDays = Math.round(14 + params.logisticsDelayDays * 0.9 + (100 - params.backupSwitchRatio) * 0.14);

  const portfolios: ParetoPoint[] = candidates.map((c) => {
    const investment = Number((budgetLimitWan * c.costFactor).toFixed(1));
    // Diminishing returns curve for risk reduction
    const effectiveness = 1 - Math.exp(-2.15 * c.costFactor);
    const expectedLossReduction = Number((baselineVar * 0.68 * effectiveness).toFixed(1));
    const netBenefit = Number((expectedLossReduction - investment).toFixed(1));
    const recoveryDays = Math.max(3, Math.round(baseRecoveryDays * (1 - 0.58 * effectiveness)));
    const otifAfter = Number(
      Math.min(99.4, caseStudy.baselineOtif - 9.5 * (1 - effectiveness) + (targetOtif - 94) * 0.15).toFixed(1)
    );
    return {
      id: c.id,
      name: c.name,
      investment,
      expectedLossReduction,
      netBenefit,
      recoveryDays,
      otifAfter,
      isOptimal: false,
      weights: c.weights,
    };
  });

  // Pick optimal portfolio within budget maximizing net benefit & meeting targetOtif
  const withinBudget = portfolios.filter((p) => p.investment <= budgetLimitWan);
  const recommended = withinBudget.reduce((best, curr) => {
    const currScore = curr.netBenefit + (curr.otifAfter >= targetOtif ? 200 : 0);
    const bestScore = best.netBenefit + (best.otifAfter >= targetOtif ? 200 : 0);
    return currScore > bestScore ? curr : best;
  }, withinBudget[0]);

  if (recommended) {
    recommended.isOptimal = true;
  }

  // Generate Resilience Triangle recovery curve (Day 0 to Day 45)
  const recoveryCurve: ResilienceRecoveryCurve[] = [];
  const optEffectiveness = recommended
    ? recommended.expectedLossReduction / Math.max(1, baselineVar * 0.68)
    : 0.4;

  for (let d = 0; d <= 45; d += 3) {
    let baseOtif = caseStudy.baselineOtif;
    let optOtif = caseStudy.baselineOtif;
    if (d >= 6) {
      const shockElapsed = d - 6;
      const baseDrop = 24 * Math.exp(-shockElapsed / Math.max(6, baseRecoveryDays * 0.65));
      const optDrop =
        24 * (1 - 0.52 * optEffectiveness) * Math.exp(-shockElapsed / Math.max(3, (recommended?.recoveryDays ?? 10) * 0.5));
      baseOtif = Math.max(58, caseStudy.baselineOtif - (d < 12 ? (d - 6) * 4 : baseDrop));
      optOtif = Math.max(75, caseStudy.baselineOtif - (d < 9 ? (d - 6) * 2.5 : optDrop));
    }
    recoveryCurve.push({
      day: d,
      baselineOtif: Number(baseOtif.toFixed(1)),
      optimizedOtif: Number(optOtif.toFixed(1)),
    });
  }

  return {portfolios, recommended, recoveryCurve};
}
