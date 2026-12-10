export type ModuleId =
  | 'algebra'
  | 'cases'
  | 'identification'
  | 'matrix'
  | 'network'
  | 'simulation'
  | 'montecarlo'
  | 'resilience'
  | 'python'
  | 'ai'
  | 'report'
  | 'history';

export type IndustryType =
  | '制造业'
  | '零售业'
  | '汽车'
  | '医药'
  | '电子'
  | '跨境供应链';

export type RiskCategory =
  | '供应风险'
  | '需求风险'
  | '物流风险'
  | '财务风险'
  | '外部风险';

export type NodeTier =
  | 'Tier-2 上游原料'
  | 'Tier-1 核心供应'
  | '核心制造/总装'
  | '仓储与分拨'
  | '终端需求市场';

export interface RiskFactor {
  id: string;
  code: string;
  name: string;
  category: RiskCategory;
  tier: NodeTier;
  probability: number; // 1-5 scale (also maps to %)
  impact: number; // 1-5 scale
  exposureWeight: number; // 0.5 - 1.5
  controllability: number; // 1 (难控) - 5 (可控)
  active: boolean;
  driver: string;
  mitigationHint: string;
}

export interface NetworkNode {
  id: string;
  name: string;
  tier: NodeTier;
  region: string;
  x: number; // 0-1000 SVG viewBox coordinate
  y: number; // 0-480 SVG viewBox coordinate
  vulnerability: number; // 0-100
  bufferDays: number;
  backupRatio: number; // 0-100%
  dailyCapacityValue: number; // 万元/天
}

export interface NetworkEdge {
  id: string;
  source: string;
  target: string;
  flowShare: number; // 0-100%
  transitDays: number;
  transmissionWeight: number; // 0.1 - 1.0
  channelType: string;
}

export interface SimulationParams {
  disruptionProb: number; // % (1 - 45)
  demandVolatility: number; // % (5 - 60)
  logisticsDelayDays: number; // 天 (0 - 30)
  safetyStockDays: number; // 天 (3 - 45)
  backupSwitchRatio: number; // % (0 - 90)
  priceShockPct: number; // % (0 - 40)
}

export interface CaseStudy {
  id: string;
  industry: IndustryType;
  title: string;
  subtitle: string;
  primaryDriver: string;
  annualRevenue: number; // 亿元
  baselineOtif: number; // %
  avgLeadTimeDays: number;
  summary: string;
  failureChain: string;
  radarProfile: {
    supply: number;
    demand: number;
    logistics: number;
    finance: number;
    external: number;
  };
  defaultParams: SimulationParams;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  risks: RiskFactor[];
}

export interface DynamicStepPoint {
  week: number;
  otif: number; // %
  rawInventoryDays: number;
  fgInventoryDays: number;
  backlogOrders: number; // 万元
  weeklyLoss: number; // 万元
  cumulativeLoss: number; // 万元
  demandIndex: number; // 基准=100
}

export interface MonteCarloBin {
  rangeStart: number;
  rangeEnd: number;
  label: string;
  count: number;
  frequency: number;
  isTail95: boolean;
}

export interface SensitivityItem {
  factor: string;
  lowImpact: number;
  highImpact: number;
  swing: number;
}

export interface MonteCarloResult {
  iterations: number;
  confidenceLevel: number;
  meanLoss: number;
  medianLoss: number;
  stdDev: number;
  varValue: number;
  cvarValue: number;
  maxLoss: number;
  bins: MonteCarloBin[];
  scenarioComparison: {
    baseline: number;
    moderate: number;
    extreme99: number;
  };
  sensitivity: SensitivityItem[];
}

export interface ParetoPoint {
  id: string;
  name: string;
  investment: number; // 万元
  expectedLossReduction: number; // 万元
  netBenefit: number; // 万元
  recoveryDays: number;
  otifAfter: number; // %
  isOptimal: boolean;
  weights: {
    safetyStock: number;
    dualSourcing: number;
    expediteLogistics: number;
    capacityReserve: number;
  };
}

export interface ResilienceRecoveryCurve {
  day: number;
  baselineOtif: number;
  optimizedOtif: number;
}

export interface AiDiagnosisResult {
  executiveSummary: string;
  overallRiskLevel: string;
  rootCauses: Array<{
    title: string;
    mechanism: string;
    impactNode: string;
  }>;
  earlyWarnings: Array<{
    indicator: string;
    threshold: string;
    action: string;
  }>;
  mitigationRoadmap: Array<{
    horizon: string;
    strategy: string;
    expectedGain: string;
  }>;
  theoreticalInsight: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ExperimentSnapshot {
  id: string;
  name: string;
  createdAt: string;
  caseId: string;
  caseTitle: string;
  industry: IndustryType;
  params: SimulationParams;
  shockPreset: string;
  budgetLimitWan: number;
  targetOtif: number;
  mcConfidenceLevel: number;
  mcIterations: number;
  metrics: {
    activeRiskCount: number;
    avgRiskScore: number;
    minOtif: number;
    simTotalLoss: number;
    meanLoss: number;
    varValue: number;
    cvarValue: number;
    recommendedPlanName: string;
    recommendedInvestment: number;
    expectedLossReduction: number;
    netBenefit: number;
    recoveryDays: number;
    otifAfter: number;
  };
  otifSeries: Array<{week: number; otif: number}>;
}
