import express from 'express';
import path from 'path';
import {existsSync} from 'fs';
import {spawn, spawnSync} from 'child_process';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import {GoogleGenAI, Type, ThinkingLevel} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface PythonRuntime {
  command: string;
  version: string;
  label: string;
}

let cachedPythonRuntime: PythonRuntime | null | undefined;

function resolvePythonRuntime(): PythonRuntime | null {
  if (cachedPythonRuntime !== undefined) return cachedPythonRuntime;

  const bundledPath = path.resolve(
    __dirname,
    'server',
    'runtime',
    'python',
    process.platform === 'win32' ? 'python.exe' : path.join('bin', 'python3')
  );

  const candidates: Array<{command: string; label: string}> = [];
  if (process.env.PYTHON_BIN) {
    candidates.push({command: process.env.PYTHON_BIN, label: 'PYTHON_BIN 环境变量'});
  }
  if (existsSync(bundledPath)) {
    candidates.push({command: bundledPath, label: '项目内置 Python'});
  }
  if (process.platform === 'win32') {
    candidates.push({command: 'python', label: '系统 PATH'});
    candidates.push({command: 'python3', label: '系统 PATH'});
  } else {
    candidates.push({command: 'python3', label: '系统 PATH'});
    candidates.push({command: 'python', label: '系统 PATH'});
  }

  for (const candidate of candidates) {
    const probe = spawnSync(candidate.command, ['--version'], {
      encoding: 'utf-8',
      timeout: 5000,
      windowsHide: true,
    });
    if (!probe.error && probe.status === 0) {
      cachedPythonRuntime = {
        command: candidate.command,
        version: `${probe.stdout || probe.stderr}`.trim() || 'Python',
        label: candidate.label,
      };
      return cachedPythonRuntime;
    }
  }

  cachedPythonRuntime = null;
  return null;
}

function getAiClient(userApiKey?: string) {
  const apiKey = userApiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('未提供 Gemini API-Key，请在设置面板中输入 AIza... 开头的密钥。');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({limit: '2mb'}));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // Health & configured model availability (booleans only, never exposes keys)
  app.get('/api/models/status', (_req, res) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
    });
  });

  // Python runtime availability for the in-app workbench
  app.get('/api/python/status', (_req, res) => {
    const runtime = resolvePythonRuntime();
    res.json({
      available: Boolean(runtime),
      version: runtime?.version ?? null,
      source: runtime?.label ?? null,
    });
  });

  async function callDeepSeek(
    systemInstruction: string,
    userPrompt: string,
    expectJson: boolean,
    userApiKey?: string
  ): Promise<string> {
    const apiKey = userApiKey?.trim() || process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      throw new Error(
        '未提供 DeepSeek API-Key，请在设置面板中输入 sk-... 开头的密钥后重试，或切换至 Gemini 3 Flash。'
      );
    }
    const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
    const modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
    const resp = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          {role: 'system', content: systemInstruction},
          {role: 'user', content: userPrompt},
        ],
        ...(expectJson ? {response_format: {type: 'json_object'}} : {}),
      }),
    });
    const data = (await resp.json()) as {
      choices?: Array<{message?: {content?: string}}>;
      error?: {message?: string};
    };
    if (!resp.ok) {
      throw new Error(data.error?.message || `DeepSeek 接口返回错误 (${resp.status})`);
    }
    return (data.choices?.[0]?.message?.content ?? '').trim();
  }

  // Module 10: AI Risk Root-Cause Diagnosis & Recommendations
  app.post('/api/diagnose', async (req, res) => {
    try {
      const {snapshot, modelChoice, apiKey} = req.body as {
        snapshot: Record<string, unknown>;
        modelChoice?: 'gemini-3-flash' | 'deepseek-v4-pro';
        apiKey?: string;
      };
      if (!snapshot) {
        return res.status(400).json({error: '缺少当前实验快照数据。'});
      }

      const systemInstruction = `你是供应链风险管理与运筹优化资深专家。请基于用户当前实验室的量化指标与风险网络快照，使用简体中文进行严谨、可执行、条理清晰的供应链风险根因诊断与决策导引。
要求：
1. 诊断结论必须紧扣提供的具体案例名称、中断概率、需求波动率、物流延误天数、OTIF低谷值、蒙特卡洛 VaR/CVaR 以及活跃风险条目。
2. 避免空泛套话，给出可落地的分级预警和韧性调度措施（例如安全库存、双源替代、空运切换阈值、牛鞭效应抑制等）。
3. 必须返回合法 JSON，包含键：executiveSummary, overallRiskLevel(可控/关注/预警/高危), rootCauses([{title,mechanism,impactNode}]), earlyWarnings([{indicator,threshold,action}]), mitigationRoadmap([{horizon,strategy,expectedGain}]), theoreticalInsight。`;

      const prompt = `请对以下供应链风险实验快照进行综合诊断与知识导引：\n${JSON.stringify(snapshot, null, 2)}`;

      if (modelChoice === 'deepseek-v4-pro') {
        const raw = await callDeepSeek(systemInstruction, prompt, true, apiKey);
        const parsed = JSON.parse(raw || '{}');
        return res.json({diagnosis: parsed, usedModel: 'DeepSeek-V4-Pro'});
      }

      const ai = getAiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description: '总体风险态势研判与核心矛盾概括（120字以内）',
              },
              overallRiskLevel: {
                type: Type.STRING,
                description: '总体风险评级：可控 / 关注 / 预警 / 高危',
              },
              rootCauses: {
                type: Type.ARRAY,
                description: '前3个核心风险根因及其传导链条',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {type: Type.STRING},
                    mechanism: {type: Type.STRING},
                    impactNode: {type: Type.STRING},
                  },
                },
              },
              earlyWarnings: {
                type: Type.ARRAY,
                description: '3条可监测的分级预警指标与触发阈值建议',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    indicator: {type: Type.STRING},
                    threshold: {type: Type.STRING},
                    action: {type: Type.STRING},
                  },
                },
              },
              mitigationRoadmap: {
                type: Type.ARRAY,
                description: '短期（7天内）、中期（1-3月）、长期（结构重构）优化建议',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    horizon: {type: Type.STRING},
                    strategy: {type: Type.STRING},
                    expectedGain: {type: Type.STRING},
                  },
                },
              },
              theoreticalInsight: {
                type: Type.STRING,
                description: '关联供应链风险管理理论模型（如牛鞭效应、CVaR尾部分布或韧性三角理论）的深度解析',
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({diagnosis: parsed, usedModel: 'Gemini 3 Flash'});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI诊断服务调用失败';
      console.error('[/api/diagnose] Error:', err);
      res.status(500).json({error: message});
    }
  });

  // Module 10: Interactive Knowledge Guidance & Q&A
  app.post('/api/chat', async (req, res) => {
    try {
      const {messages, snapshot, modelChoice, apiKey} = req.body as {
        messages: Array<{role: 'user' | 'assistant'; content: string}>;
        snapshot?: Record<string, unknown>;
        modelChoice?: 'gemini-3-flash' | 'deepseek-v4-pro';
        apiKey?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({error: '请提供对话问题内容。'});
      }

      const systemInstruction = `你是「供应链风险管理实验平台」的学术与实战导引助手。请用简洁、专业、平实的简体中文回答用户在风险代数建模、网络传导、蒙特卡洛 VaR/CVaR、安全库存优化与案例分析中的疑问。
如果提供了当前实验快照，请结合当前实验数值（如 VaR95、OTIF 最低值、当前案例行业等）作答，不要编造未出现的实验数值。回答控制在300字以内，条理分明。
当前实验上下文：
${snapshot ? JSON.stringify(snapshot) : '未提供额外上下文'}`;

      const conversationPrompt = messages
        .map((m) => `${m.role === 'user' ? '实验者' : '导引专家'}：${m.content}`)
        .join('\n');

      if (modelChoice === 'deepseek-v4-pro') {
        const reply = await callDeepSeek(systemInstruction, conversationPrompt, false, apiKey);
        return res.json({reply: reply || '暂未获得有效响应，请重试。', usedModel: 'DeepSeek-V4-Pro'});
      }

      const ai = getAiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationPrompt,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
        },
      });

      res.json({reply: response.text ?? '暂未获得有效响应，请重试。', usedModel: 'Gemini 3 Flash'});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '知识导引对话失败';
      console.error('[/api/chat] Error:', err);
      res.status(500).json({error: message});
    }
  });

  // Module 09: In-App Python Workbench Execution
  app.post('/api/python/run', async (req, res) => {
    try {
      const {code} = req.body as {code?: string};
      if (typeof code !== 'string' || !code.trim()) {
        return res.status(400).json({error: '请提供可执行的 Python 代码。'});
      }
      if (code.length > 30000) {
        return res.status(400).json({error: '代码长度超出限制。'});
      }

      const pyRuntimeDir = path.resolve(__dirname, 'server', 'py_runtime');
      const runtime = resolvePythonRuntime();
      if (!runtime) {
        return res.status(503).json({
          error:
            '未检测到可用的 Python 运行环境。请安装 Python 3（或设置 PYTHON_BIN 环境变量），项目内置运行时位于 server/runtime/python。',
        });
      }

      const encoded = Buffer.from(code, 'utf-8').toString('base64');
      const runnerScript = [
        'import sys, base64',
        `sys.path.insert(0, ${JSON.stringify(pyRuntimeDir)})`,
        'code = base64.b64decode(sys.argv[1]).decode("utf-8")',
        'ns = {"__name__": "__main__"}',
        'try:',
        '    exec(compile(code, "risk_workbench.py", "exec"), ns)',
        'finally:',
        '    if "matplotlib.pyplot" in sys.modules:',
        '        sys.modules["matplotlib.pyplot"]._flush_figures()',
      ].join('\n');

      const started = Date.now();
      const child = spawn(runtime.command, ['-u', '-c', runnerScript, encoded], {
        env: {
          ...process.env,
          PYTHONPATH: pyRuntimeDir,
          PYTHONIOENCODING: 'utf-8',
        },
        windowsHide: true,
      });

      let stdoutRaw = '';
      let stderrRaw = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, 6000);

      child.stdout.on('data', (chunk) => {
        stdoutRaw += chunk.toString('utf-8');
      });
      child.stderr.on('data', (chunk) => {
        stderrRaw += chunk.toString('utf-8');
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        res.status(500).json({
          error: `Python 执行器启动失败（${runtime.label}: ${runtime.command}）: ${err.message}`,
        });
      });

      child.on('close', (exitCode) => {
        clearTimeout(timer);
        const durationMs = Date.now() - started;

        let figures: unknown[] = [];
        let cleanStdout = stdoutRaw;
        const marker = '__MPL_FIGURES_JSON__:';
        const markerIdx = stdoutRaw.indexOf(marker);
        if (markerIdx !== -1) {
          cleanStdout = stdoutRaw.slice(0, markerIdx).trimEnd();
          const jsonPart = stdoutRaw.slice(markerIdx + marker.length).trim();
          try {
            figures = JSON.parse(jsonPart);
          } catch {
            figures = [];
          }
        }

        if (timedOut) {
          stderrRaw += '\nExecutionError: Script timed out after 6 seconds.';
        }

        res.json({
          stdout: cleanStdout.trim(),
          stderr: stderrRaw.trim(),
          figures,
          exitCode: exitCode ?? (timedOut ? 124 : 0),
          durationMs,
        });
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Python 运行失败';
      res.status(500).json({error: message});
    }
  });

  // Vite middleware in development vs static serve in production
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Supply Chain Risk Lab server running on http://localhost:${PORT}`);
  });
}

startServer();
