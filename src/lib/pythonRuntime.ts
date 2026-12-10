import numpyShimSource from '../../server/py_runtime/numpy.py?raw';
import matplotlibInitSource from '../../server/py_runtime/matplotlib/__init__.py?raw';
import matplotlibPyplotSource from '../../server/py_runtime/matplotlib/pyplot.py?raw';

export interface PlotLineSeries {
  type: 'line';
  x: number[];
  y: number[];
  label: string;
  color: string;
  dashed?: boolean;
}

export interface PlotBarSeries {
  type: 'bar';
  labels: string[];
  values: number[];
  label: string;
  color: string;
}

export interface PlotHistSeries {
  type: 'hist';
  counts: number[];
  edges: number[];
  label: string;
  color: string;
}

export type PlotSeries = PlotLineSeries | PlotBarSeries | PlotHistSeries;

export interface PlotVLine {
  x: number;
  label: string;
  color: string;
  dashed?: boolean;
}

export interface SerializedFigure {
  title: string;
  xlabel: string;
  ylabel: string;
  series: PlotSeries[];
  vlines: PlotVLine[];
  hasLegend: boolean;
}

export interface PythonRunOutput {
  stdout: string;
  stderr: string;
  figures: SerializedFigure[];
  exitCode: number;
  durationMs: number;
}

interface PyodideApi {
  version: string;
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: string): void;
  };
  globals: {
    set(name: string, value: unknown): void;
    get(name: string): unknown;
  };
  runPython(code: string): unknown;
  setStdout(options: {batched: (text: string) => void}): void;
  setStderr(options: {batched: (text: string) => void}): void;
}

declare global {
  interface Window {
    loadPyodide?: (options: {indexURL: string}) => Promise<PyodideApi>;
  }
}

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const SHIM_DIR = '/home/pyodide/risk_workbench_shim';
const FIGURE_MARKER = '__MPL_FIGURES_JSON__:';

const BOOTSTRAP_SCRIPT = `import traceback
import matplotlib.pyplot as plt

plt._FIGURES.clear()
plt._CURRENT_FIG = None
_risk_error = ""
try:
    exec(compile(_risk_source, "risk_workbench.py", "exec"), {"__name__": "__main__"})
except Exception:
    _risk_error = traceback.format_exc()
finally:
    plt._flush_figures()
`;

let scriptPromise: Promise<void> | null = null;
let runtimePromise: Promise<PyodideApi> | null = null;
let runQueue: Promise<unknown> = Promise.resolve();

function injectPyodideScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('无法加载浏览器内置 Python 运行时（Pyodide），请检查网络连接后刷新页面重试。'));
    document.head.appendChild(script);
  });
}

function ensurePyodideScript(): Promise<void> {
  if (window.loadPyodide) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = injectPyodideScript(`${PYODIDE_INDEX_URL}pyodide.js`)
      .then(() => {
        if (!window.loadPyodide) {
          throw new Error('Python 运行时脚本加载异常，请刷新页面重试。');
        }
      })
      .catch((err: unknown) => {
        scriptPromise = null;
        throw err;
      });
  }
  return scriptPromise;
}

/**
 * Lazily boots the in-browser Python runtime. The Pyodide core is fetched from a CDN
 * on first use, so the workbench keeps working on static hosting such as GitHub Pages
 * where no backend is available.
 */
export function ensurePythonRuntime(): Promise<PyodideApi> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      await ensurePyodideScript();
      const py = await window.loadPyodide!({indexURL: PYODIDE_INDEX_URL});
      py.FS.mkdirTree(`${SHIM_DIR}/matplotlib`);
      py.FS.writeFile(`${SHIM_DIR}/numpy.py`, numpyShimSource);
      py.FS.writeFile(`${SHIM_DIR}/matplotlib/__init__.py`, matplotlibInitSource);
      py.FS.writeFile(`${SHIM_DIR}/matplotlib/pyplot.py`, matplotlibPyplotSource);
      py.runPython(`import sys
if ${JSON.stringify(SHIM_DIR)} not in sys.path:
    sys.path.insert(0, ${JSON.stringify(SHIM_DIR)})
`);
      return py;
    })().catch((err: unknown) => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

function parseRunOutput(stdout: string, stderr: string, errorText: string, durationMs: number): PythonRunOutput {
  let cleanStdout = stdout;
  let figures: SerializedFigure[] = [];
  const markerIdx = stdout.indexOf(FIGURE_MARKER);
  if (markerIdx !== -1) {
    cleanStdout = stdout.slice(0, markerIdx);
    const jsonPart = stdout.slice(markerIdx + FIGURE_MARKER.length).trim();
    try {
      const parsed: unknown = JSON.parse(jsonPart);
      if (Array.isArray(parsed)) {
        figures = parsed as SerializedFigure[];
      }
    } catch {
      figures = [];
    }
  }

  return {
    stdout: cleanStdout.trim(),
    stderr: [stderr.trim(), errorText.trim()].filter(Boolean).join('\n'),
    figures,
    exitCode: errorText ? 1 : 0,
    durationMs,
  };
}

function execute(sourceCode: string): Promise<PythonRunOutput> {
  return ensurePythonRuntime().then((py) => {
    let stdout = '';
    let stderr = '';
    py.setStdout({batched: (text: string) => { stdout += `${text}\n`; }});
    py.setStderr({batched: (text: string) => { stderr += `${text}\n`; }});
    py.globals.set('_risk_source', sourceCode);

    const started = performance.now();
    py.runPython(BOOTSTRAP_SCRIPT);
    const durationMs = Math.round(performance.now() - started);

    const errorText = String(py.globals.get('_risk_error') ?? '');
    return parseRunOutput(stdout, stderr, errorText, durationMs);
  });
}

/**
 * Executes Python source inside the browser. Runs are serialized so that rapid
 * parameter changes never interleave stdout buffers or figure state.
 */
export function runPythonInBrowser(sourceCode: string): Promise<PythonRunOutput> {
  const task = runQueue.then(() => execute(sourceCode), () => execute(sourceCode));
  runQueue = task.catch(() => undefined);
  return task;
}
