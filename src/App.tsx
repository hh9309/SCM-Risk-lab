import {lazy, Suspense, useEffect, useMemo, useState} from 'react';
import {CASE_STUDIES} from './data/cases';
import {
  AiDiagnosisResult,
  CaseStudy,
  ExperimentSnapshot,
  ModuleId,
  RiskFactor,
  SimulationParams,
} from './types/risk';
import {
  computeRiskScore,
  DynamicShockConfig,
  MonteCarloConfig,
  optimizeResilienceStrategies,
  runDynamicPropagation,
  runMonteCarloSimulation,
} from './utils/riskEngine';
import {Sidebar} from './components/Sidebar';
import {TopBar} from './components/TopBar';
import {GlobalSlicerBar} from './components/GlobalSlicerBar';

const Module01Algebra = lazy(() =>
  import('./components/modules/Module01Algebra').then((m) => ({default: m.Module01Algebra}))
);
const Module02Cases = lazy(() =>
  import('./components/modules/Module02Cases').then((m) => ({default: m.Module02Cases}))
);
const Module03Identification = lazy(() =>
  import('./components/modules/Module03Identification').then((m) => ({
    default: m.Module03Identification,
  }))
);
const Module04Matrix = lazy(() =>
  import('./components/modules/Module04Matrix').then((m) => ({default: m.Module04Matrix}))
);
const Module05Network = lazy(() =>
  import('./components/modules/Module05Network').then((m) => ({default: m.Module05Network}))
);
const Module06Simulation = lazy(() =>
  import('./components/modules/Module06Simulation').then((m) => ({default: m.Module06Simulation}))
);
const Module07MonteCarlo = lazy(() =>
  import('./components/modules/Module07MonteCarlo').then((m) => ({default: m.Module07MonteCarlo}))
);
const Module08Resilience = lazy(() =>
  import('./components/modules/Module08Resilience').then((m) => ({default: m.Module08Resilience}))
);
const Module09PythonEngine = lazy(() =>
  import('./components/modules/Module09PythonEngine').then((m) => ({
    default: m.Module09PythonEngine,
  }))
);
const Module10AiDiagnosis = lazy(() =>
  import('./components/modules/Module10AiDiagnosis').then((m) => ({
    default: m.Module10AiDiagnosis,
  }))
);
const Module11Report = lazy(() =>
  import('./components/modules/Module11Report').then((m) => ({default: m.Module11Report}))
);
const ModuleHistoryCompare = lazy(() =>
  import('./components/modules/ModuleHistoryCompare').then((m) => ({
    default: m.ModuleHistoryCompare,
  }))
);

const SNAPSHOT_STORAGE_KEY = 'sc_risk_lab_snapshots_v1';
const LAB_STATE_STORAGE_KEY = 'sc_risk_lab_state_v1';

const VALID_MODULES: ReadonlySet<ModuleId> = new Set([
  'algebra',
  'cases',
  'identification',
  'matrix',
  'network',
  'simulation',
  'montecarlo',
  'resilience',
  'python',
  'ai',
  'report',
  'history',
]);

interface PersistedLabState {
  activeModule: ModuleId;
  activeCaseId: string;
  params: SimulationParams;
}

function loadPersistedLabState(): PersistedLabState {
  const fallbackCase = CASE_STUDIES[0];
  try {
    const raw = localStorage.getItem(LAB_STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validCase = CASE_STUDIES.find((c) => c.id === parsed?.activeCaseId) ?? fallbackCase;
      const validModule: ModuleId = VALID_MODULES.has(parsed?.activeModule)
        ? parsed.activeModule
        : 'algebra';
      const p = parsed?.params;
      const validParams: SimulationParams =
        p &&
        typeof p.disruptionProb === 'number' &&
        typeof p.demandVolatility === 'number' &&
        typeof p.logisticsDelayDays === 'number' &&
        typeof p.safetyStockDays === 'number' &&
        typeof p.backupSwitchRatio === 'number' &&
        typeof p.priceShockPct === 'number'
          ? {
              disruptionProb: p.disruptionProb,
              demandVolatility: p.demandVolatility,
              logisticsDelayDays: p.logisticsDelayDays,
              safetyStockDays: p.safetyStockDays,
              backupSwitchRatio: p.backupSwitchRatio,
              priceShockPct: p.priceShockPct,
            }
          : {...validCase.defaultParams};
      return {
        activeModule: validModule,
        activeCaseId: validCase.id,
        params: validParams,
      };
    }
  } catch {
    // Ignore malformed localStorage
  }
  return {
    activeModule: 'algebra',
    activeCaseId: fallbackCase.id,
    params: {...fallbackCase.defaultParams},
  };
}

export default function App() {
  const [initialState] = useState<PersistedLabState>(() => loadPersistedLabState());
  const [activeModule, setActiveModule] = useState<ModuleId>(initialState.activeModule);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSlicers, setShowSlicers] = useState(true);
  const [justSaved, setJustSaved] = useState(false);

  const [activeCaseId, setActiveCaseId] = useState<string>(initialState.activeCaseId);
  const [params, setParams] = useState<SimulationParams>(initialState.params);
  const [risksByCase, setRisksByCase] = useState<Record<string, RiskFactor[]>>(() => {
    const map: Record<string, RiskFactor[]> = {};
    for (const c of CASE_STUDIES) {
      map[c.id] = c.risks;
    }
    return map;
  });

  const [shockConfig, setShockConfig] = useState<DynamicShockConfig>({
    preset: 'supply_disruption',
    shockStartWeek: 7,
    shockDurationWeeks: 5,
    shockIntensity: 1.0,
    recoverySpeed: 0.35,
  });

  const [mcConfig, setMcConfig] = useState<MonteCarloConfig>({
    iterations: 2000,
    confidenceLevel: 95,
    correlationRho: 0.35,
    seed: 202612,
  });

  const [budgetLimitWan, setBudgetLimitWan] = useState<number>(480);
  const [targetOtif, setTargetOtif] = useState<number>(95.0);
  const [diagnosisByCase, setDiagnosisByCase] = useState<Record<string, AiDiagnosisResult | null>>({});

  const [snapshots, setSnapshots] = useState<ExperimentSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read failure
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshots));
    } catch {
      // Ignore storage quota failure
    }
  }, [snapshots]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LAB_STATE_STORAGE_KEY,
        JSON.stringify({activeModule, activeCaseId, params})
      );
    } catch {
      // Ignore storage quota failure
    }
  }, [activeModule, activeCaseId, params]);

  const baseCase = useMemo(
    () => CASE_STUDIES.find((c) => c.id === activeCaseId) ?? CASE_STUDIES[0],
    [activeCaseId]
  );

  const currentRisks = risksByCase[baseCase.id] ?? baseCase.risks;
  const activeCase: CaseStudy = useMemo(
    () => ({...baseCase, risks: currentRisks}),
    [baseCase, currentRisks]
  );

  const handleSelectCase = (caseId: string) => {
    const target = CASE_STUDIES.find((c) => c.id === caseId);
    if (!target) return;
    setActiveCaseId(caseId);
    setParams({...target.defaultParams});
  };

  const handleResetParams = () => {
    setParams({...baseCase.defaultParams});
    setRisksByCase((prev) => ({...prev, [baseCase.id]: baseCase.risks}));
  };

  const handleToggleRisk = (riskId: string) => {
    setRisksByCase((prev) => ({
      ...prev,
      [baseCase.id]: (prev[baseCase.id] ?? baseCase.risks).map((r) =>
        r.id === riskId ? {...r, active: !r.active} : r
      ),
    }));
  };

  const handleUpdateRisk = (riskId: string, patch: Partial<RiskFactor>) => {
    setRisksByCase((prev) => ({
      ...prev,
      [baseCase.id]: (prev[baseCase.id] ?? baseCase.risks).map((r) =>
        r.id === riskId ? {...r, ...patch} : r
      ),
    }));
  };

  const handleAddRisk = (newRisk: RiskFactor) => {
    setRisksByCase((prev) => ({
      ...prev,
      [baseCase.id]: [newRisk, ...(prev[baseCase.id] ?? baseCase.risks)],
    }));
  };

  // Shared live calculations feeding Global KPI Strip & all modules
  const dynamicSeries = useMemo(
    () => runDynamicPropagation(activeCase, params, shockConfig),
    [activeCase, params, shockConfig]
  );

  const minOtif = useMemo(
    () => Math.min(...dynamicSeries.map((p) => p.otif)),
    [dynamicSeries]
  );

  const simTotalLoss = useMemo(
    () => dynamicSeries[dynamicSeries.length - 1]?.cumulativeLoss ?? 0,
    [dynamicSeries]
  );

  const mcResult = useMemo(
    () => runMonteCarloSimulation(activeCase, params, mcConfig),
    [activeCase, params, mcConfig]
  );

  const resilienceOutput = useMemo(
    () =>
      optimizeResilienceStrategies(
        activeCase,
        params,
        budgetLimitWan,
        targetOtif,
        mcResult.varValue
      ),
    [activeCase, params, budgetLimitWan, targetOtif, mcResult.varValue]
  );

  const summaryMetrics = useMemo(() => {
    const active = currentRisks.filter((r) => r.active);
    const avgRiskScore =
      active.length > 0
        ? Number(
            (active.reduce((s, r) => s + computeRiskScore(r), 0) / active.length).toFixed(1)
          )
        : 0;
    return {
      activeRiskCount: active.length,
      avgRiskScore,
      minOtif,
      var95: mcResult.varValue,
    };
  }, [currentRisks, minOtif, mcResult.varValue]);

  const buildSnapshotRecord = (
    name: string,
    customParams: SimulationParams,
    customBudget: number
  ): ExperimentSnapshot => {
    const dyn = runDynamicPropagation(activeCase, customParams, shockConfig);
    const dynMinOtif = Math.min(...dyn.map((p) => p.otif));
    const dynLoss = dyn[dyn.length - 1]?.cumulativeLoss ?? 0;
    const mc = runMonteCarloSimulation(activeCase, customParams, mcConfig);
    const opt = optimizeResilienceStrategies(
      activeCase,
      customParams,
      customBudget,
      targetOtif,
      mc.varValue
    );
    const activeList = currentRisks.filter((r) => r.active);
    const avgScore =
      activeList.length > 0
        ? Number(
            (activeList.reduce((s, r) => s + computeRiskScore(r), 0) / activeList.length).toFixed(1)
          )
        : 0;

    return {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      createdAt: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      caseId: activeCase.id,
      caseTitle: activeCase.title,
      industry: activeCase.industry,
      params: {...customParams},
      shockPreset: shockConfig.preset,
      budgetLimitWan: customBudget,
      targetOtif,
      mcConfidenceLevel: mcConfig.confidenceLevel,
      mcIterations: mcConfig.iterations,
      metrics: {
        activeRiskCount: activeList.length,
        avgRiskScore: avgScore,
        minOtif: Number(dynMinOtif.toFixed(1)),
        simTotalLoss: Number(dynLoss.toFixed(1)),
        meanLoss: mc.meanLoss,
        varValue: mc.varValue,
        cvarValue: mc.cvarValue,
        recommendedPlanName: opt.recommended.name,
        recommendedInvestment: opt.recommended.investment,
        expectedLossReduction: opt.recommended.expectedLossReduction,
        netBenefit: opt.recommended.netBenefit,
        recoveryDays: opt.recommended.recoveryDays,
        otifAfter: opt.recommended.otifAfter,
      },
      otifSeries: dyn.map((p) => ({week: p.week, otif: p.otif})),
    };
  };

  const handleSaveCurrentSnapshot = (
    customName?: string,
    overrideParams?: SimulationParams
  ) => {
    const idx = snapshots.length + 1;
    const effectiveParams = overrideParams ?? params;
    const label =
      customName ??
      `实验 #${idx} · 库存${effectiveParams.safetyStockDays}d/备源${effectiveParams.backupSwitchRatio}%`;
    const snap = buildSnapshotRecord(label, effectiveParams, budgetLimitWan);
    setSnapshots((prev) => [snap, ...prev]);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  const handleGenerateBenchmarkPair = () => {
    const baseParams: SimulationParams = {...baseCase.defaultParams};
    const optParams: SimulationParams = {
      ...baseCase.defaultParams,
      safetyStockDays: Math.min(45, baseCase.defaultParams.safetyStockDays + 10),
      backupSwitchRatio: Math.min(90, baseCase.defaultParams.backupSwitchRatio + 35),
      logisticsDelayDays: Math.max(2, Math.round(baseCase.defaultParams.logisticsDelayDays * 0.65)),
    };
    const s1 = buildSnapshotRecord(`${baseCase.industry} · 基准配置`, baseParams, 240);
    const s2 = buildSnapshotRecord(`${baseCase.industry} · 双源+缓冲优化`, optParams, 680);
    setSnapshots((prev) => [s2, s1, ...prev]);
  };

  const handleLoadSnapshot = (snap: ExperimentSnapshot) => {
    setActiveCaseId(snap.caseId);
    setParams({...snap.params});
    setBudgetLimitWan(snap.budgetLimitWan);
    setTargetOtif(snap.targetOtif);
    setShockConfig((prev) => ({
      ...prev,
      preset: snap.shockPreset as DynamicShockConfig['preset'],
    }));
    setActiveModule('simulation');
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8FA] text-[#0F172A]">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        activeCaseTitle={activeCase.title}
        activeCaseIndustry={activeCase.industry}
        snapshotCount={snapshots.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeModule={activeModule}
          activeCaseId={activeCase.id}
          cases={CASE_STUDIES}
          onChangeCase={handleSelectCase}
          onResetParams={handleResetParams}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          showSlicers={showSlicers}
          onToggleSlicers={() => setShowSlicers((s) => !s)}
          onJumpToReport={() => setActiveModule('report')}
          onSaveSnapshot={() => handleSaveCurrentSnapshot()}
          onJumpToHistory={() => setActiveModule('history')}
          snapshotCount={snapshots.length}
          justSaved={justSaved}
        />

        {showSlicers && (
          <GlobalSlicerBar
            params={params}
            onChange={setParams}
            summaryMetrics={summaryMetrics}
          />
        )}

        <main className="flex-1 p-4 sm:p-6">
          <Suspense
            fallback={
              <div className="max-w-[1400px] mx-auto bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                正在加载实验模块...
              </div>
            }
          >
            {activeModule === 'algebra' && (
              <Module01Algebra
                params={params}
                onUpdateParams={setParams}
                onNextModule={() => setActiveModule('cases')}
              />
            )}

            {activeModule === 'cases' && (
              <Module02Cases
                cases={CASE_STUDIES}
                activeCaseId={activeCase.id}
                onSelectCase={handleSelectCase}
                onProceedToIdentification={() => setActiveModule('identification')}
              />
            )}

            {activeModule === 'identification' && (
              <Module03Identification
                risks={currentRisks}
                onToggleRisk={handleToggleRisk}
                onUpdateRisk={handleUpdateRisk}
                onAddRisk={handleAddRisk}
                onNextModule={() => setActiveModule('matrix')}
              />
            )}

            {activeModule === 'matrix' && (
              <Module04Matrix
                risks={currentRisks}
                onNextModule={() => setActiveModule('network')}
              />
            )}

            {activeModule === 'network' && (
              <Module05Network
                key={activeCase.id}
                caseStudy={activeCase}
                params={params}
                onNextModule={() => setActiveModule('simulation')}
              />
            )}

            {activeModule === 'simulation' && (
              <Module06Simulation
                key={activeCase.id}
                caseStudy={activeCase}
                params={params}
                shockConfig={shockConfig}
                onChangeShockConfig={setShockConfig}
                onNextModule={() => setActiveModule('montecarlo')}
              />
            )}

            {activeModule === 'montecarlo' && (
              <Module07MonteCarlo
                mcConfig={mcConfig}
                onChangeMcConfig={setMcConfig}
                result={mcResult}
                onNextModule={() => setActiveModule('resilience')}
              />
            )}

            {activeModule === 'resilience' && (
              <Module08Resilience
                caseStudy={activeCase}
                params={params}
                mcResult={mcResult}
                budgetLimitWan={budgetLimitWan}
                onChangeBudget={setBudgetLimitWan}
                targetOtif={targetOtif}
                onChangeTargetOtif={setTargetOtif}
                onApplyRecommendedParams={(next) => {
                  setParams(next);
                  handleSaveCurrentSnapshot(`应用${resilienceOutput.recommended.name}`, next);
                }}
                onNextModule={() => setActiveModule('python')}
              />
            )}

            {activeModule === 'python' && (
              <Module09PythonEngine
                caseStudy={activeCase}
                params={params}
                mcResult={mcResult}
                onNextModule={() => setActiveModule('ai')}
              />
            )}

            {activeModule === 'ai' && (
              <Module10AiDiagnosis
                caseStudy={activeCase}
                params={params}
                risks={currentRisks}
                minOtif={minOtif}
                simTotalLoss={simTotalLoss}
                mcResult={mcResult}
                recommendedPortfolio={resilienceOutput.recommended}
                diagnosis={diagnosisByCase[activeCase.id] ?? null}
                onSetDiagnosis={(res) =>
                  setDiagnosisByCase((prev) => ({...prev, [activeCase.id]: res}))
                }
                onNextModule={() => setActiveModule('report')}
              />
            )}

            {activeModule === 'report' && (
              <Module11Report
                key={activeCase.id}
                cases={CASE_STUDIES}
                caseStudy={activeCase}
                params={params}
                risks={currentRisks}
                dynamicSeries={dynamicSeries}
                minOtif={minOtif}
                simTotalLoss={simTotalLoss}
                mcResult={mcResult}
                recommendedPortfolio={resilienceOutput.recommended}
                diagnosis={diagnosisByCase[activeCase.id] ?? null}
                onJumpToAi={() => setActiveModule('ai')}
              />
            )}

            {activeModule === 'history' && (
              <ModuleHistoryCompare
                snapshots={snapshots}
                cases={CASE_STUDIES}
                activeCase={activeCase}
                onSaveCurrentSnapshot={handleSaveCurrentSnapshot}
                onGenerateBenchmarkPair={handleGenerateBenchmarkPair}
                onLoadSnapshot={handleLoadSnapshot}
                onDeleteSnapshot={(id) =>
                  setSnapshots((prev) => prev.filter((s) => s.id !== id))
                }
                onRenameSnapshot={(id, name) =>
                  setSnapshots((prev) =>
                    prev.map((s) => (s.id === id ? {...s, name} : s))
                  )
                }
                onClearAll={() => setSnapshots([])}
              />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
