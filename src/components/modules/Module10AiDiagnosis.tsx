import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiDiagnosisResult,
  CaseStudy,
  ChatMessage,
  MonteCarloResult,
  ParetoPoint,
  RiskFactor,
  SimulationParams,
} from '../../types/risk';
import {computeRiskScore} from '../../utils/riskEngine';

type ModelChoice = 'gemini-3-flash' | 'deepseek-v4-pro';

interface Module10AiDiagnosisProps {
  caseStudy: CaseStudy;
  params: SimulationParams;
  risks: RiskFactor[];
  minOtif: number;
  simTotalLoss: number;
  mcResult: MonteCarloResult;
  recommendedPortfolio: ParetoPoint;
  diagnosis: AiDiagnosisResult | null;
  onSetDiagnosis: (res: AiDiagnosisResult) => void;
  onNextModule: () => void;
}

const MODEL_STORAGE_KEY = 'sc_risk_lab_model_choice';
const API_KEY_STORAGE_KEY = 'sc_risk_lab_api_key';

const MODEL_LABELS: Record<ModelChoice, string> = {
  'gemini-3-flash': 'Gemini 3 Flash',
  'deepseek-v4-pro': 'DeepSeek-V4-Pro',
};

const MODEL_OPTIONS: Array<{
  id: ModelChoice;
  name: string;
  apiLabel: string;
  desc: string;
}> = [
  {
    id: 'gemini-3-flash',
    name: 'gemini 3 flash',
    apiLabel: 'Google Gemini REST API（浏览器直连）',
    desc: '低延迟高性价比推理，支持浏览器跨域直连调用，适合 GitHub Pages 纯静态部署。',
  },
  {
    id: 'deepseek-v4-pro',
    name: 'deepseek-v4-pro',
    apiLabel: 'DeepSeek Chat Completions API',
    desc: '深度中文供应链与数学规划分析，需填入 DeepSeek 平台有效 API-Key 后调用。',
  },
];

const QUICK_QUESTIONS = [
  '当前实验状态下，降低 VaR95 最具性价比的措施是什么？',
  '如何结合牛鞭效应原理抑制下游脉冲需求引发的库存振荡？',
  '在预算有限时，应优先提升安全库存还是引入备用供应商？',
  '请结合当前拓扑节点脆弱度，给出双源采购切换的优先级顺序。',
];

export const Module10AiDiagnosis: React.FC<Module10AiDiagnosisProps> = ({
  caseStudy,
  params,
  risks,
  minOtif,
  simTotalLoss,
  mcResult,
  recommendedPortfolio,
  diagnosis,
  onSetDiagnosis,
  onNextModule,
}) => {
  const [activeModel, setActiveModel] = useState<ModelChoice>(() => {
    try {
      const saved = localStorage.getItem(MODEL_STORAGE_KEY);
      if (saved === 'gemini-3-flash' || saved === 'deepseek-v4-pro') return saved;
    } catch {
      // ignore
    }
    return 'gemini-3-flash';
  });
  const [draftModel, setDraftModel] = useState<ModelChoice>(activeModel);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [draftApiKey, setDraftApiKey] = useState<string>(apiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyError, setApiKeyError] = useState(false);

  const [loadingDiag, setLoadingDiag] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, loadingChat]);

  const handleOpenSettings = () => {
    setDraftModel(activeModel);
    setDraftApiKey(apiKey);
    setShowApiKey(false);
    setApiKeyError(false);
    setSettingsOpen(true);
  };

  const handleConfirmModel = () => {
    const trimmedKey = draftApiKey.trim();
    if (!trimmedKey) {
      setApiKeyError(true);
      return;
    }
    setActiveModel(draftModel);
    setApiKey(trimmedKey);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, draftModel);
      sessionStorage.setItem(API_KEY_STORAGE_KEY, trimmedKey);
    } catch {
      // ignore
    }
    setSettingsOpen(false);
  };

  const buildSnapshot = () => ({
    caseTitle: caseStudy.title,
    industry: caseStudy.industry,
    annualRevenueYi: caseStudy.annualRevenue,
    baselineOtifPct: caseStudy.baselineOtif,
    simulationParameters: params,
    topActiveRisks: risks
      .filter((r) => r.active)
      .sort((a, b) => computeRiskScore(b) - computeRiskScore(a))
      .slice(0, 5)
      .map((r) => ({
        code: r.code,
        name: r.name,
        category: r.category,
        tier: r.tier,
        score: computeRiskScore(r),
      })),
    dynamicSimulation: {
      minOtifPct: minOtif,
      cumulativeLoss30WeeksWan: simTotalLoss,
    },
    monteCarlo: {
      iterations: mcResult.iterations,
      confidenceLevelPct: mcResult.confidenceLevel,
      meanLossWan: mcResult.meanLoss,
      varWan: mcResult.varValue,
      cvarWan: mcResult.cvarValue,
    },
    recommendedResiliencePlan: {
      name: recommendedPortfolio.name,
      investmentWan: recommendedPortfolio.investment,
      expectedLossReductionWan: recommendedPortfolio.expectedLossReduction,
      recoveryDays: recommendedPortfolio.recoveryDays,
    },
  });

  const handleRunDiagnosis = async () => {
    setLoadingDiag(true);
    setDiagError(null);
    try {
      const resp = await fetch('/api/diagnose', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          snapshot: buildSnapshot(),
          modelChoice: activeModel,
          apiKey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI 诊断请求失败');
      }
      onSetDiagnosis(data.diagnosis);
    } catch (err: unknown) {
      setDiagError(err instanceof Error ? err.message : '诊断服务调用异常');
    } finally {
      setLoadingDiag(false);
    }
  };

  const sendChat = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loadingChat) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit'}),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoadingChat(true);
    setChatError(null);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({role: m.role, content: m.content})),
          snapshot: buildSnapshot(),
          modelChoice: activeModel,
          apiKey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '导引问答请求失败');
      }
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: `${data.usedModel || MODEL_LABELS[activeModel]} · ${new Date().toLocaleTimeString(
          'zh-CN',
          {hour: '2-digit', minute: '2-digit'}
        )}`,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : '问答服务异常');
    } finally {
      setLoadingChat(false);
    }
  };

  const levelColor =
    diagnosis?.overallRiskLevel === '高危'
      ? 'text-[#B91C1C]'
      : diagnosis?.overallRiskLevel === '预警'
      ? 'text-[#B45309]'
      : 'text-[#047857]';

  return (
    <div className="space-y-6 max-w-[1360px] mx-auto">
      {/* Header Action Bar with Far-Right Gear Settings Icon */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              AI 供应链风险根因诊断与运筹决策知识导引
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              自动读取当前场景的动态仿真谷值、蒙特卡洛 VaR/CVaR 与高危台账，生成结构化根因剖析、分级预警阈值与韧性路线图。
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenSettings}
            title="大模型设置 (Gemini 3 Flash / DeepSeek-V4-Pro)"
            aria-label="大模型设置"
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1E3A5F] hover:border-[#1E3A5F]/40 hover:bg-slate-50 transition-colors shrink-0"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>当前激活模型：</span>
            <span className="font-medium text-[#1E3A5F]">{MODEL_LABELS[activeModel]}</span>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={handleOpenSettings}
              className="text-[#1E3A5F] hover:underline"
            >
              切换模型
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={loadingDiag}
              onClick={handleRunDiagnosis}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {loadingDiag ? '正在生成深度诊断...' : diagnosis ? '重新生成 AI 诊断' : '生成智能风险诊断'}
              </span>
            </button>
            <button
              type="button"
              onClick={onNextModule}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              下一步：导出实验报告 →
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Structured Diagnosis Report + AI Smart Assistant Chat */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Structured Diagnosis */}
        <div className="xl:col-span-7 space-y-5">
          {diagError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">诊断生成失败</div>
                <div className="mt-0.5">{diagError}</div>
              </div>
            </div>
          )}

          {loadingDiag && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-16 bg-slate-100 rounded" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-24 bg-slate-100 rounded" />
                <div className="h-24 bg-slate-100 rounded" />
                <div className="h-24 bg-slate-100 rounded" />
              </div>
            </div>
          )}

          {!loadingDiag && !diagnosis && (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-sm font-medium text-slate-800">
                尚未对「{caseStudy.title}」执行 AI 综合诊断
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                点击上方「生成智能风险诊断」，系统将调用 {MODEL_LABELS[activeModel]} 基于当前 95% VaR ({mcResult.varValue} 万元) 与 OTIF 谷值 ({minOtif.toFixed(1)}%) 生成结构化诊断建议，并自动纳入模块 11 的决策导出报告中。
              </p>
              <button
                type="button"
                onClick={handleRunDiagnosis}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
              >
                <Sparkles className="h-3.5 w-3.5" /> 立即开始诊断
              </button>
            </div>
          )}

          {!loadingDiag && diagnosis && (
            <div className="space-y-5">
              {/* Executive Summary */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">总体态势研判</span>
                  <span className={`text-xs font-semibold ${levelColor}`}>
                    综合评级 · {diagnosis.overallRiskLevel}
                  </span>
                </div>
                <p className="text-[14px] text-slate-800 leading-relaxed">
                  {diagnosis.executiveSummary}
                </p>
              </div>

              {/* Root Causes */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">核心致险根因与传导链路</h3>
                <div className="divide-y divide-slate-100">
                  {diagnosis.rootCauses.map((rc, idx) => (
                    <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          0{idx + 1}. {rc.title}
                        </span>
                        <span className="text-slate-500">受冲击环节 · {rc.impactNode}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{rc.mechanism}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Early Warnings & Mitigation Roadmap */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">分级预警指标与触发阈值</h3>
                  <div className="space-y-2.5">
                    {diagnosis.earlyWarnings.map((ew, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-[#F8FAFC] space-y-1 text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-900">
                          <span>{ew.indicator}</span>
                          <span className="font-mono text-[#B45309]">{ew.threshold}</span>
                        </div>
                        <div className="text-slate-600">{ew.action}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">短中长期韧性演进路线</h3>
                  <div className="space-y-2.5">
                    {diagnosis.mitigationRoadmap.map((rm, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-[#F8FAFC] space-y-1 text-xs">
                        <div className="flex items-center justify-between font-medium text-slate-900">
                          <span className="text-[#1E3A5F]">{rm.horizon}</span>
                          <span className="text-[#047857]">{rm.expectedGain}</span>
                        </div>
                        <div className="text-slate-600">{rm.strategy}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Theoretical Insight */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                <div className="text-xs font-medium text-slate-500">理论模型关联解析</div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {diagnosis.theoreticalInsight}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: AI Smart Assistant Multi-Turn Q&A Chat */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col h-[620px]">
          <div className="pb-3 border-b border-slate-100 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">AI 智能助手问答对话</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                当前模型：<span className="font-medium text-[#1E3A5F]">{MODEL_LABELS[activeModel]}</span> · 实时结合实验指标解答
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="清空对话记录"
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-50 shrink-0"
              >
                <Trash2 className="h-3 w-3" /> 清空
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="text-xs text-slate-500">
                  可以直接向大模型提问，或点击下方精选导引问题发起对话：
                </div>
                <div className="space-y-2">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendChat(q)}
                      className="w-full text-left p-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/70 text-xs text-slate-700 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#1E3A5F] text-white'
                        : 'bg-[#F8FAFC] border border-slate-200/70 text-slate-800'
                    }`}
                  >
                    {m.content}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">
                    {m.role === 'user' ? '实验者' : 'AI 助手'} · {m.timestamp}
                  </span>
                </div>
              ))
            )}

            {loadingChat && (
              <div className="text-xs text-slate-400 italic">
                {MODEL_LABELS[activeModel]} 正在结合当前实验快照思考回答...
              </div>
            )}

            {chatError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {chatError}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat(input);
            }}
            className="pt-3 border-t border-slate-100 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`向 ${MODEL_LABELS[activeModel]} 提问当前案例或风险模型问题...`}
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1E3A5F]"
            />
            <button
              type="submit"
              disabled={loadingChat || !input.trim()}
              className="p-2 rounded-lg bg-[#1E3A5F] text-white hover:bg-[#162C49] disabled:opacity-40 transition-colors"
              aria-label="发送问题"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Gear Settings Modal: Model Selection & Confirmation */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[560px] shadow-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">大模型参数与 API-Key 设置</h3>
                <p className="text-[13px] text-slate-500 mt-1">
                  浏览器直达模式（适用于 GitHub Pages 静态部署）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-1 -mt-1 text-slate-400 hover:text-slate-700 rounded shrink-0"
                aria-label="关闭设置"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              <div className="space-y-2.5">
                <div className="text-[15px] font-bold text-slate-900">
                  1. 手工输入 API-Key（必填）
                </div>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={draftApiKey}
                    onChange={(e) => {
                      setDraftApiKey(e.target.value);
                      if (apiKeyError) setApiKeyError(false);
                    }}
                    placeholder="输入 AIza...（Gemini）或 sk-...（DeepSeek）"
                    className={`w-full pl-4 pr-11 py-3 text-sm bg-[#F3F6FB] border rounded-xl text-slate-800 placeholder:text-slate-500 focus:outline-none focus:bg-white ${
                      apiKeyError
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-200 focus:border-[#2563EB]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showApiKey ? '隐藏密钥' : '显示密钥'}
                  >
                    {showApiKey ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
                <p className="text-[12.5px] text-slate-500 leading-relaxed">
                  密钥仅保留在当前浏览器会话内存中用于直连请求，不会上传至第三方服务器；请勿在公共设备上保存。
                </p>
                {apiKeyError && (
                  <p className="text-[12px] text-red-600">请先输入有效的 API-Key 后再确认大模型。</p>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="text-[15px] font-bold text-slate-900">2. 选择大模型</div>

                <div className="space-y-3">
                  {MODEL_OPTIONS.map((item) => {
                    const selected = draftModel === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDraftModel(item.id)}
                        className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-[#EFF5FF]'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono text-[15px] font-bold tracking-tight text-slate-900">
                            {item.name}
                          </span>
                          <span
                            className={`text-[12.5px] text-right ${
                              selected ? 'text-slate-600' : 'text-slate-500'
                            }`}
                          >
                            {item.apiLabel}
                          </span>
                        </div>
                        <div className="text-[12.5px] text-slate-500 mt-1.5 leading-relaxed">
                          {item.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-4">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmModel}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
              >
                <Check className="h-4 w-4" />
                <span>3. 确认大模型</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
