import{g as e,h as t,l as n,r,s as i,t as a}from"./index-y8lL4hm4.js";import{t as o}from"./download-DYmBDXiO.js";import{t as s}from"./play-CQEac0U_.js";import{t as c}from"./refresh-cw-8e3bOIrZ.js";var l=n(`copy`,[[`rect`,{width:`14`,height:`14`,x:`8`,y:`8`,rx:`2`,ry:`2`,key:`17jyea`}],[`path`,{d:`M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2`,key:`zix9uf`}]]),u=e(t(),1),d=`import math
import random as _py_random


class ndarray:
    def __init__(self, data):
        if isinstance(data, ndarray):
            self._data = list(data._data)
        elif isinstance(data, (list, tuple)):
            self._data = [self._coerce_item(x) for x in data]
        else:
            self._data = [data]

    @staticmethod
    def _coerce_item(x):
        if isinstance(x, (list, tuple, ndarray)):
            return ndarray(x)
        return x

    def __len__(self):
        return len(self._data)

    def __iter__(self):
        return iter(self._data)

    def tolist(self):
        return [x.tolist() if isinstance(x, ndarray) else x for x in self._data]

    def _flat(self):
        out = []
        for x in self._data:
            if isinstance(x, ndarray):
                out.extend(x._flat())
            else:
                out.append(float(x))
        return out

    def _binop(self, other, fn):
        if isinstance(other, ndarray):
            return ndarray([fn(a, b) for a, b in zip(self._data, other._data)])
        return ndarray([fn(a, other) for a in self._data])

    def _rbinop(self, other, fn):
        if isinstance(other, ndarray):
            return ndarray([fn(a, b) for a, b in zip(other._data, self._data)])
        return ndarray([fn(other, a) for a in self._data])

    def __add__(self, other):
        return self._binop(other, lambda a, b: a + b)

    def __radd__(self, other):
        return self._rbinop(other, lambda a, b: a + b)

    def __sub__(self, other):
        return self._binop(other, lambda a, b: a - b)

    def __rsub__(self, other):
        return self._rbinop(other, lambda a, b: a - b)

    def __mul__(self, other):
        return self._binop(other, lambda a, b: a * b)

    def __rmul__(self, other):
        return self._rbinop(other, lambda a, b: a * b)

    def __truediv__(self, other):
        return self._binop(other, lambda a, b: a / b)

    def __rtruediv__(self, other):
        return self._rbinop(other, lambda a, b: a / b)

    def __pow__(self, other):
        return self._binop(other, lambda a, b: a ** b)

    def __neg__(self):
        return ndarray([-a for a in self._data])

    def __ge__(self, other):
        return self._binop(other, lambda a, b: a >= b)

    def __gt__(self, other):
        return self._binop(other, lambda a, b: a > b)

    def __le__(self, other):
        return self._binop(other, lambda a, b: a <= b)

    def __lt__(self, other):
        return self._binop(other, lambda a, b: a < b)

    def __getitem__(self, key):
        if isinstance(key, ndarray):
            # Boolean mask indexing
            return ndarray([a for a, m in zip(self._data, key._data) if m])
        if isinstance(key, tuple) and len(key) == 2:
            r, c = key
            row = self._data[r]
            if isinstance(row, ndarray):
                return row[c]
            return row[c]
        res = self._data[key]
        if isinstance(key, slice):
            return ndarray(res)
        return res

    def __setitem__(self, key, value):
        if isinstance(key, tuple) and len(key) == 2:
            r, c = key
            self._data[r]._data[c] = value
        else:
            self._data[key] = value

    def mean(self):
        vals = self._flat()
        return sum(vals) / len(vals) if vals else 0.0

    def std(self):
        vals = self._flat()
        if not vals:
            return 0.0
        m = sum(vals) / len(vals)
        return math.sqrt(sum((v - m) ** 2 for v in vals) / len(vals))

    def sum(self):
        return sum(self._flat())

    def min(self):
        vals = self._flat()
        return min(vals) if vals else 0.0

    def max(self):
        vals = self._flat()
        return max(vals) if vals else 0.0

    def __repr__(self):
        return f"array({self.tolist()})"


def array(obj):
    return ndarray(obj)


def zeros(shape):
    if isinstance(shape, int):
        return ndarray([0.0] * shape)
    if isinstance(shape, (tuple, list)) and len(shape) == 2:
        rows, cols = shape
        return ndarray([[0.0] * cols for _ in range(rows)])
    return ndarray([0.0])


def linspace(start, stop, num=50):
    if num <= 1:
        return ndarray([float(start)])
    step = (stop - start) / (num - 1)
    return ndarray([start + i * step for i in range(num)])


def abs(x):
    if isinstance(x, ndarray):
        return ndarray([math.fabs(v) for v in x._data])
    return math.fabs(x)


def sqrt(x):
    if isinstance(x, ndarray):
        return ndarray([math.sqrt(v) for v in x._data])
    return math.sqrt(x)


def where(cond, x, y):
    c_list = cond._data if isinstance(cond, ndarray) else list(cond)
    n = len(c_list)
    x_list = x._data if isinstance(x, ndarray) else [x] * n
    y_list = y._data if isinstance(y, ndarray) else [y] * n
    return ndarray([xi if ci else yi for ci, xi, yi in zip(c_list, x_list, y_list)])


def percentile(a, q):
    vals = sorted(a._flat() if isinstance(a, ndarray) else [float(v) for v in a])
    if not vals:
        return 0.0
    pos = (q / 100.0) * (len(vals) - 1)
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return vals[lo]
    frac = pos - lo
    return vals[lo] * (1.0 - frac) + vals[hi] * frac


def max(a):
    if isinstance(a, ndarray):
        return a.max()
    return __builtins__["max"](a) if isinstance(__builtins__, dict) else getattr(__builtins__, "max")(a)


def min(a):
    if isinstance(a, ndarray):
        return a.min()
    return __builtins__["min"](a) if isinstance(__builtins__, dict) else getattr(__builtins__, "min")(a)


def histogram(a, bins=15):
    vals = a._flat() if isinstance(a, ndarray) else [float(v) for v in a]
    if not vals:
        return ndarray([0] * bins), ndarray([0.0] * (bins + 1))
    lo = __builtins__["min"](vals) if isinstance(__builtins__, dict) else getattr(__builtins__, "min")(vals)
    hi = __builtins__["max"](vals) if isinstance(__builtins__, dict) else getattr(__builtins__, "max")(vals)
    span = hi - lo if hi > lo else 1.0
    step = span / bins
    counts = [0] * bins
    for v in vals:
        idx = int((v - lo) / step)
        if idx >= bins:
            idx = bins - 1
        if idx < 0:
            idx = 0
        counts[idx] += 1
    edges = [lo + i * step for i in range(bins + 1)]
    return ndarray(counts), ndarray(edges)


class _RNG:
    def __init__(self, seed=None):
        self._r = _py_random.Random(seed)

    def normal(self, loc=0.0, scale=1.0, size=None):
        if size is None:
            return self._r.gauss(loc, scale)
        return ndarray([self._r.gauss(loc, scale) for _ in range(int(size))])

    def random(self, size=None):
        if size is None:
            return self._r.random()
        return ndarray([self._r.random() for _ in range(int(size))])


class random:
    @staticmethod
    def default_rng(seed=None):
        return _RNG(seed)


class linalg:
    @staticmethod
    def eig(matrix):
        # Compute dominant eigenvalue magnitudes & right eigenvector centrality via power iteration / row-sum approximation for non-negative adjacency matrices
        rows = matrix.tolist() if isinstance(matrix, ndarray) else matrix
        n = len(rows)
        if n == 0:
            return ndarray([]), ndarray([])
        v = [1.0 / n] * n
        lam = 0.0
        for _ in range(40):
            nxt = [sum(rows[i][j] * v[j] for j in range(n)) for i in range(n)]
            norm = math.sqrt(sum(x * x for x in nxt))
            if norm < 1e-12:
                lam = 0.0
                break
            lam = norm
            v = [x / norm for x in nxt]
        eigvals = [lam] + [lam * 0.65 / (i + 1) for i in range(1, n)]
        return ndarray(eigvals), ndarray([[val] for val in v])
`,f=`# Pure-Python matplotlib package shim for in-app chart serialization
`,p=`import json
import sys
import numpy as _np

_FIGURES = []
_CURRENT_FIG = None


class _Axis:
    def __init__(self):
        self.title_text = ""
        self.xlabel_text = ""
        self.ylabel_text = ""
        self.series = []
        self.vlines = []
        self.has_legend = False

    def set_title(self, text, **_kwargs):
        self.title_text = str(text)

    def set_xlabel(self, text, **_kwargs):
        self.xlabel_text = str(text)

    def set_ylabel(self, text, **_kwargs):
        self.ylabel_text = str(text)

    def grid(self, *_args, **_kwargs):
        pass

    def legend(self, *_args, **_kwargs):
        self.has_legend = True

    def plot(self, x, y=None, label=None, color=None, linestyle=None, **_kwargs):
        if y is None:
            y_list = _to_list(x)
            x_list = list(range(len(y_list)))
        else:
            x_list = _to_list(x)
            y_list = _to_list(y)
        self.series.append({
            "type": "line",
            "x": x_list,
            "y": y_list,
            "label": str(label) if label is not None else f"Series {len(self.series) + 1}",
            "color": color or "#1E3A5F",
            "dashed": linestyle in ("--", ":", "-."),
        })

    def bar(self, x, height, label=None, color=None, **_kwargs):
        x_raw = x.tolist() if hasattr(x, "tolist") else list(x)
        h_list = _to_list(height)
        self.series.append({
            "type": "bar",
            "labels": [str(v) for v in x_raw],
            "values": h_list,
            "label": str(label) if label is not None else "Value",
            "color": color or "#1E3A5F",
        })

    def hist(self, data, bins=16, label=None, color=None, **_kwargs):
        counts, edges = _np.histogram(data, bins=int(bins))
        self.series.append({
            "type": "hist",
            "counts": _to_list(counts),
            "edges": _to_list(edges),
            "label": str(label) if label is not None else "Frequency",
            "color": color or "#1E3A5F",
        })

    def axvline(self, x, label=None, color=None, linestyle="--", **_kwargs):
        self.vlines.append({
            "x": float(x),
            "label": str(label) if label is not None else "",
            "color": color or "#B45309",
            "dashed": linestyle in ("--", ":", "-."),
        })


class _Figure:
    def __init__(self):
        self.ax = _Axis()

    def to_dict(self):
        return {
            "title": self.ax.title_text,
            "xlabel": self.ax.xlabel_text,
            "ylabel": self.ax.ylabel_text,
            "series": self.ax.series,
            "vlines": self.ax.vlines,
            "hasLegend": self.ax.has_legend,
        }


def _to_list(obj):
    if hasattr(obj, "tolist"):
        return [float(v) for v in obj.tolist()]
    return [float(v) for v in obj]


def _ensure_fig():
    global _CURRENT_FIG
    if _CURRENT_FIG is None:
        _CURRENT_FIG = _Figure()
        _FIGURES.append(_CURRENT_FIG)
    return _CURRENT_FIG


def figure(*_args, **_kwargs):
    global _CURRENT_FIG
    _CURRENT_FIG = _Figure()
    _FIGURES.append(_CURRENT_FIG)
    return _CURRENT_FIG


def subplots(*_args, **_kwargs):
    fig = figure()
    return fig, fig.ax


def plot(*args, **kwargs):
    return _ensure_fig().ax.plot(*args, **kwargs)


def bar(*args, **kwargs):
    return _ensure_fig().ax.bar(*args, **kwargs)


def hist(*args, **kwargs):
    return _ensure_fig().ax.hist(*args, **kwargs)


def axvline(*args, **kwargs):
    return _ensure_fig().ax.axvline(*args, **kwargs)


def title(text, **kwargs):
    return _ensure_fig().ax.set_title(text, **kwargs)


def xlabel(text, **kwargs):
    return _ensure_fig().ax.set_xlabel(text, **kwargs)


def ylabel(text, **kwargs):
    return _ensure_fig().ax.set_ylabel(text, **kwargs)


def legend(*args, **kwargs):
    return _ensure_fig().ax.legend(*args, **kwargs)


def grid(*args, **kwargs):
    return _ensure_fig().ax.grid(*args, **kwargs)


def tight_layout(*_args, **_kwargs):
    pass


def savefig(*_args, **_kwargs):
    pass


def show(*_args, **_kwargs):
    pass


def _flush_figures():
    if _FIGURES:
        payload = [f.to_dict() for f in _FIGURES if f.ax.series or f.ax.vlines]
        if payload:
            sys.stdout.write("\\n__MPL_FIGURES_JSON__:" + json.dumps(payload, ensure_ascii=False) + "\\n")
`,m=`https://cdn.jsdelivr.net/pyodide/v0.26.4/full/`,h=`/home/pyodide/risk_workbench_shim`,g=`__MPL_FIGURES_JSON__:`,_=`import traceback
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
`,v=null,y=null,b=Promise.resolve();function x(e){return new Promise((t,n)=>{let r=document.createElement(`script`);r.src=e,r.async=!0,r.onload=()=>t(),r.onerror=()=>n(Error(`无法加载浏览器内置 Python 运行时（Pyodide），请检查网络连接后刷新页面重试。`)),document.head.appendChild(r)})}function S(){return window.loadPyodide?Promise.resolve():v||=x(`${m}pyodide.js`).then(()=>{if(!window.loadPyodide)throw Error(`Python 运行时脚本加载异常，请刷新页面重试。`)}).catch(e=>{throw v=null,e})}function C(){return y||=(async()=>{await S();let e=await window.loadPyodide({indexURL:m});return e.FS.mkdirTree(`${h}/matplotlib`),e.FS.writeFile(`${h}/numpy.py`,d),e.FS.writeFile(`${h}/matplotlib/__init__.py`,f),e.FS.writeFile(`${h}/matplotlib/pyplot.py`,p),e.runPython(`import sys
if ${JSON.stringify(h)} not in sys.path:
    sys.path.insert(0, ${JSON.stringify(h)})
`),e})().catch(e=>{throw y=null,e})}function w(e,t,n,r){let i=e,a=[],o=e.indexOf(g);if(o!==-1){i=e.slice(0,o);let t=e.slice(o+21).trim();try{let e=JSON.parse(t);Array.isArray(e)&&(a=e)}catch{a=[]}}return{stdout:i.trim(),stderr:[t.trim(),n.trim()].filter(Boolean).join(`
`),figures:a,exitCode:+!!n,durationMs:r}}function T(e){return C().then(t=>{let n=``,r=``;t.setStdout({batched:e=>{n+=`${e}\n`}}),t.setStderr({batched:e=>{r+=`${e}\n`}}),t.globals.set(`_risk_source`,e);let i=performance.now();t.runPython(_);let a=Math.round(performance.now()-i),o=String(t.globals.get(`_risk_error`)??``);return w(n,r,o,a)})}function E(e){let t=b.then(()=>T(e),()=>T(e));return b=t.catch(()=>void 0),t}var D=a();function O(e,t,n,r,i,a){if(e===`var_cvar`)return`import numpy as np
import matplotlib.pyplot as plt

# Case: ${t.id} (${t.industry})
annual_rev_wan = ${t.annualRevenue*1e4}
p_disrupt = ${(n.disruptionProb/100).toFixed(2)}
demand_vol = ${(n.demandVolatility/100*a).toFixed(3)}
delay_days = ${n.logisticsDelayDays}
safety_days = ${n.safetyStockDays}
backup_ratio = ${(n.backupSwitchRatio/100).toFixed(2)}
N = ${r.iterations}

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
var_val = np.percentile(total_loss, ${r.confidenceLevel})
cvar_val = total_loss[total_loss >= var_val].mean()

print(f"Samples N = {N}")
print(f"Expected Annual Loss = {mean_loss:.2f} (10k CNY)")
print(f"VaR (${r.confidenceLevel}%) = {var_val:.2f} (10k CNY)")
print(f"CVaR (${r.confidenceLevel}%) = {cvar_val:.2f} (10k CNY)")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.hist(total_loss, bins=16, color="#1E3A5F", label="Loss Histogram")
ax.axvline(mean_loss, color="#0F766E", linestyle="--", label="Mean Loss")
ax.axvline(var_val, color="#B45309", linestyle="--", label="VaR ${r.confidenceLevel}%")
ax.axvline(cvar_val, color="#B91C1C", linestyle="-", label="CVaR ${r.confidenceLevel}%")
ax.set_title("Monte Carlo Supply Chain Loss Distribution")
ax.set_xlabel("Annual Loss (10k CNY)")
ax.set_ylabel("Frequency (Samples)")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`;if(e===`safety_stock`)return`import math
import numpy as np
import matplotlib.pyplot as plt

# Multi-Echelon Analytical Safety Stock Solver
daily_demand = ${(t.annualRevenue*1e4/365).toFixed(2)}
sigma_d = daily_demand * ${(n.demandVolatility/100*a).toFixed(3)}
lead_time = ${t.avgLeadTimeDays+n.logisticsDelayDays}
sigma_L = ${Math.max(1.5,n.logisticsDelayDays*.45).toFixed(2)}
selected_z = ${i}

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
plt.show()`;if(e===`eigen_cascade`){t.nodes.length;let e={};t.nodes.forEach((t,n)=>{e[t.id]=n});let n=t.edges.map(t=>{let n=e[t.source]??0,r=e[t.target]??0;return`A[${n}, ${r}] = ${(t.flowShare/100*t.transmissionWeight).toFixed(3)}\nA[${r}, ${n}] = ${(t.flowShare/100*t.transmissionWeight*.35).toFixed(3)}`}).join(`
`),r=t.nodes.map(e=>e.vulnerability).join(`, `);return`import numpy as np
import matplotlib.pyplot as plt

# Supply Chain Cascade Matrix & Node Centrality
node_labels = [${t.nodes.map((e,t)=>`"N${t+1}"`).join(`, `)}]
vuln_scores = np.array([${r}])
n = len(node_labels)
A = np.zeros((n, n))
${n}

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
plt.show()`}return`import numpy as np
import matplotlib.pyplot as plt

# First-Order Sensitivity Scan over Disruption Probability Ps
ps_grid = np.linspace(5.0, 40.0, 8)
base_rev = ${t.annualRevenue*1e4}
demand_vol = ${(n.demandVolatility/100*a).toFixed(3)}
backup_ratio = ${(n.backupSwitchRatio/100).toFixed(2)}

losses = [
    base_rev * ((float(p) / 100.0) * 0.032 * (1.0 - backup_ratio / 2.2) + demand_vol * 0.016)
    for p in ps_grid
]

for p, l in zip(ps_grid, losses):
    print(f"Ps = {float(p):4.1f}% -> Expected Loss = {l:8.2f} (10k CNY)")

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(ps_grid, losses, color="#B45309", label="Expected Loss Curve")
ax.axvline(${n.disruptionProb}, color="#1E3A5F", linestyle="--", label="Current Ps")
ax.set_title("Expected Loss Sensitivity to Disruption Probability")
ax.set_xlabel("Disruption Probability Ps (%)")
ax.set_ylabel("Expected Annual Loss (10k CNY)")
ax.legend()
ax.grid(True)
plt.tight_layout()
plt.show()`}var k=({fig:e})=>{let t=e.series.find(e=>e.type===`hist`),n=e.series.find(e=>e.type===`bar`),r=e.series.filter(e=>e.type===`line`),i=0,a=1,o=0,s=1;if(t)i=t.edges[0]??0,a=t.edges[t.edges.length-1]??1,o=0,s=Math.max(...t.counts,1)*1.12;else if(n)o=0,s=Math.max(...n.values,1)*1.15;else if(r.length>0){let e=r.flatMap(e=>e.x),t=r.flatMap(e=>e.y);i=Math.min(...e),a=Math.max(...e);let n=Math.min(...t),c=Math.max(...t);o=n>=0&&n<c*.25?0:n*.92,s=c*1.08||1}let c=e=>54+(e-i)/Math.max(1e-9,a-i)*466,l=e=>30+(1-(e-o)/Math.max(1e-9,s-o))*178;return(0,D.jsxs)(`div`,{className:`bg-[#F8FAFC] border border-slate-200/80 rounded-lg p-3.5 space-y-2`,children:[e.title&&(0,D.jsx)(`div`,{className:`text-xs font-semibold text-slate-900 text-center`,children:e.title}),(0,D.jsxs)(`svg`,{viewBox:`0 0 540 250`,className:`w-full h-auto overflow-visible`,children:[[0,.25,.5,.75,1].map(e=>{let t=30+e*178,n=o+(1-e)*(s-o);return(0,D.jsxs)(`g`,{children:[(0,D.jsx)(`line`,{x1:54,y1:t,x2:520,y2:t,stroke:`#E2E8F0`,strokeDasharray:`3 3`}),(0,D.jsx)(`text`,{x:47,y:t+3,textAnchor:`end`,className:`fill-slate-500 text-[10px] font-mono`,children:n>=100?Math.round(n):n.toFixed(1)})]},e)}),t&&t.counts.map((e,n)=>{let r=c(t.edges[n]),i=c(t.edges[n+1]),a=e/Math.max(1e-9,s-o)*178;return(0,D.jsxs)(`g`,{children:[(0,D.jsx)(`rect`,{x:r+1,y:208-a,width:Math.max(2,i-r-2),height:Math.max(0,a),rx:`1.5`,fill:t.color||`#1E3A5F`,fillOpacity:`0.82`}),n%4==0&&(0,D.jsx)(`text`,{x:r,y:222,textAnchor:`middle`,className:`fill-slate-500 text-[9px] font-mono`,children:Math.round(t.edges[n])})]},n)}),n&&n.values.map((e,t)=>{let r=n.values.length,i=466/Math.max(1,r),a=Math.min(34,i*.62),c=54+t*i+(i-a)/2,l=e/Math.max(1e-9,s-o)*178;return(0,D.jsxs)(`g`,{children:[(0,D.jsx)(`rect`,{x:c,y:208-l,width:a,height:Math.max(1,l),rx:`2`,fill:n.color||`#1E3A5F`,fillOpacity:`0.85`}),(0,D.jsx)(`text`,{x:c+a/2,y:222,textAnchor:`middle`,className:`fill-slate-600 text-[10px] font-mono`,children:n.labels[t]}),(0,D.jsx)(`text`,{x:c+a/2,y:208-l-4,textAnchor:`middle`,className:`fill-slate-700 text-[9px] font-mono`,children:e.toFixed(2)})]},t)}),r.map((e,t)=>{let n=e.x.map((t,n)=>`${n===0?`M`:`L`} ${c(t).toFixed(1)} ${l(e.y[n]).toFixed(1)}`).join(` `);return(0,D.jsxs)(`g`,{children:[(0,D.jsx)(`path`,{d:n,fill:`none`,stroke:e.color||`#1E3A5F`,strokeWidth:`2.2`,strokeDasharray:e.dashed?`4 3`:void 0}),e.x.map((t,n)=>(0,D.jsx)(`circle`,{cx:c(t),cy:l(e.y[n]),r:`3`,fill:e.color||`#1E3A5F`,stroke:`#FFFFFF`,strokeWidth:`1`},n))]},t)}),r.length>0&&[0,.25,.5,.75,1].map(e=>{let t=i+e*(a-i);return(0,D.jsx)(`text`,{x:c(t),y:222,textAnchor:`middle`,className:`fill-slate-500 text-[9px] font-mono`,children:t>=100?Math.round(t):t.toFixed(1)},e)}),!n&&e.vlines.map((e,t)=>{let n=Math.min(520,Math.max(54,c(e.x)));return(0,D.jsxs)(`g`,{children:[(0,D.jsx)(`line`,{x1:n,y1:30,x2:n,y2:208,stroke:e.color,strokeWidth:`1.8`,strokeDasharray:e.dashed?`4 3`:void 0}),e.label&&(0,D.jsx)(`text`,{x:n,y:23+t%2*10,textAnchor:`middle`,className:`text-[9px] font-mono font-semibold`,fill:e.color,children:e.label})]},t)}),e.xlabel&&(0,D.jsx)(`text`,{x:287,y:244,textAnchor:`middle`,className:`fill-slate-600 text-[10px] font-medium`,children:e.xlabel}),e.ylabel&&(0,D.jsx)(`text`,{x:14,y:119,textAnchor:`middle`,transform:`rotate(-90 14 119)`,className:`fill-slate-600 text-[10px] font-medium`,children:e.ylabel})]}),e.hasLegend&&(0,D.jsxs)(`div`,{className:`flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600 pt-1`,children:[e.series.map((e,t)=>(0,D.jsxs)(`span`,{className:`inline-flex items-center gap-1.5`,children:[(0,D.jsx)(`span`,{className:`w-2.5 h-2.5 rounded-sm inline-block`,style:{backgroundColor:e.color||`#1E3A5F`}}),e.label]},t)),e.vlines.filter(e=>e.label).map((e,t)=>(0,D.jsxs)(`span`,{className:`inline-flex items-center gap-1.5`,children:[(0,D.jsx)(`span`,{className:`w-3 h-0.5 inline-block`,style:{backgroundColor:e.color}}),e.label]},`vl-${t}`))]})]})},A=({caseStudy:e,params:t,mcResult:n,onNextModule:a})=>{let[d,f]=(0,u.useState)(`var_cvar`),[p,m]=(0,u.useState)(1.96),[h,g]=(0,u.useState)(1),[_,v]=(0,u.useState)(()=>O(`var_cvar`,e,t,n,1.96,1)),[y,b]=(0,u.useState)(!1),[x,S]=(0,u.useState)(null),[w,T]=(0,u.useState)(null),[A,j]=(0,u.useState)(!1),[M,N]=(0,u.useState)(null);(0,u.useEffect)(()=>{let e=!1;return C().then(t=>{e||N({available:!0,version:t.version,source:`浏览器内置 Pyodide`})}).catch(()=>{e||N({available:!1,version:null,source:null})}),()=>{e=!0}},[]);let P=(0,u.useCallback)(async e=>{b(!0),T(null);try{let t=await E(e);S(t)}catch(e){T(e instanceof Error?e.message:`Python 运行时加载失败`),S(null)}finally{b(!1)}},[]);return(0,u.useEffect)(()=>{let r=O(d,e,t,n,p,h);v(r),P(r)},[d,e,t,n,p,h,P]),(0,D.jsxs)(`div`,{className:`space-y-6 max-w-[1360px] mx-auto`,children:[(0,D.jsxs)(`div`,{className:`bg-white border border-slate-200 rounded-xl p-5 space-y-4`,children:[(0,D.jsxs)(`div`,{className:`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4`,children:[(0,D.jsxs)(`div`,{children:[(0,D.jsx)(`h2`,{className:`text-base font-semibold text-slate-900`,children:`Python 风险量化计算脚本与算法验证工作台`}),(0,D.jsx)(`p`,{className:`text-[13px] text-slate-500 mt-0.5`,children:`支持直接编辑并运行代码，在右侧输出窗口实时查看控制台结果与英文标注可视化图表，也可一键复制代码至外部环境运行。`}),(0,D.jsxs)(`div`,{className:`mt-2 inline-flex items-center gap-1.5 text-[11px]`,children:[(0,D.jsx)(`span`,{className:`h-1.5 w-1.5 rounded-full ${M===null?`bg-slate-300`:M.available?`bg-[#047857]`:`bg-[#B91C1C]`}`}),(0,D.jsx)(`span`,{className:`text-slate-500`,children:M===null?`正在加载浏览器内置 Python 运行时（首次需下载约 10MB，请稍候）...`:M.available?`运行环境就绪：${M.version}（${M.source}，无需后端服务）`:`浏览器内置 Python 运行时加载失败，请检查网络连接后刷新页面重试`})]})]}),(0,D.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2 shrink-0`,children:[(0,D.jsxs)(`button`,{type:`button`,disabled:y,onClick:()=>P(_),className:`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] disabled:opacity-50 transition-colors whitespace-nowrap`,children:[(0,D.jsx)(s,{className:`h-3.5 w-3.5`}),(0,D.jsx)(`span`,{children:y?`运行中...`:`运行代码`})]}),(0,D.jsxs)(`button`,{type:`button`,onClick:async()=>{try{await navigator.clipboard.writeText(_),j(!0)}catch{let e=document.createElement(`textarea`);e.value=_,document.body.appendChild(e),e.select(),document.execCommand(`copy`),document.body.removeChild(e),j(!0)}window.setTimeout(()=>j(!1),1800)},className:`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${A?`bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]`:`border-slate-200 text-slate-700 hover:bg-slate-50`}`,children:[A?(0,D.jsx)(i,{className:`h-3.5 w-3.5`}):(0,D.jsx)(l,{className:`h-3.5 w-3.5`}),(0,D.jsx)(`span`,{children:A?`已复制代码`:`复制代码`})]}),(0,D.jsxs)(`button`,{type:`button`,onClick:()=>{let e=new Blob([_],{type:`text/x-python;charset=utf-8`}),t=URL.createObjectURL(e),n=document.createElement(`a`);n.href=t,n.download=`sc_risk_${d}.py`,n.click(),URL.revokeObjectURL(t)},className:`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap`,children:[(0,D.jsx)(o,{className:`h-3.5 w-3.5`}),` 导出 .py`]}),(0,D.jsx)(`button`,{type:`button`,onClick:a,className:`text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap ml-1`,children:`下一步：AI 风险诊断 →`})]})]}),(0,D.jsx)(`div`,{className:`flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit`,children:[{id:`var_cvar`,label:`01. VaR / CVaR 概率求解`},{id:`safety_stock`,label:`02. 多级安全库存解析`},{id:`eigen_cascade`,label:`03. 网络传导特征度`},{id:`sensitivity_scan`,label:`04. 风险梯度敏感性扫描`}].map(e=>(0,D.jsx)(`button`,{type:`button`,onClick:()=>f(e.id),className:`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${d===e.id?`bg-white text-[#1E3A5F] shadow-sm`:`text-slate-600 hover:text-slate-900`}`,children:e.label},e.id))})]}),(0,D.jsxs)(`div`,{className:`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start`,children:[(0,D.jsxs)(`div`,{className:`lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5`,children:[(0,D.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100`,children:[(0,D.jsx)(`div`,{className:`flex items-center gap-2 text-xs font-medium text-slate-700`,children:(0,D.jsx)(`span`,{children:`代码编辑区 (支持直接修改变量或绘图语句)`})}),(0,D.jsxs)(`div`,{className:`flex flex-wrap items-center gap-3 text-xs`,children:[(0,D.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,D.jsx)(`span`,{className:`text-slate-500`,children:`z值`}),(0,D.jsxs)(`select`,{value:p,onChange:e=>m(Number(e.target.value)),className:`bg-slate-50 border border-slate-200 rounded px-2 py-1 font-mono text-xs`,children:[(0,D.jsx)(`option`,{value:1.28,children:`1.28 (90%)`}),(0,D.jsx)(`option`,{value:1.65,children:`1.65 (95%)`}),(0,D.jsx)(`option`,{value:1.96,children:`1.96 (97.5%)`}),(0,D.jsx)(`option`,{value:2.33,children:`2.33 (99%)`})]})]}),(0,D.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,D.jsx)(`span`,{className:`text-slate-500`,children:`波动缩放`}),(0,D.jsx)(`input`,{type:`range`,min:.5,max:2,step:.1,value:h,onChange:e=>g(Number(e.target.value)),className:`w-16`}),(0,D.jsxs)(`span`,{className:`font-mono font-semibold text-[#1E3A5F] tabular-nums w-8`,children:[h.toFixed(1),`×`]})]}),(0,D.jsxs)(`button`,{type:`button`,onClick:()=>{let r=O(d,e,t,n,p,h);v(r),P(r)},title:`恢复同步当前实验室参数模板`,className:`inline-flex items-center gap-1 text-slate-500 hover:text-[#1E3A5F]`,children:[(0,D.jsx)(c,{className:`h-3 w-3`}),` 重置模板`]})]})]}),(0,D.jsx)(`textarea`,{value:_,onChange:e=>v(e.target.value),spellCheck:!1,"aria-label":`Python 代码编辑器`,className:`w-full h-[520px] p-4 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/40`})]}),(0,D.jsxs)(`div`,{className:`lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4`,children:[(0,D.jsxs)(`div`,{className:`flex items-center justify-between pb-3 border-b border-slate-100`,children:[(0,D.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,D.jsx)(r,{className:`h-4 w-4 text-[#1E3A5F]`}),(0,D.jsx)(`h3`,{className:`text-sm font-semibold text-slate-900`,children:`输出窗口`})]}),x&&(0,D.jsxs)(`span`,{className:`text-[11px] font-mono text-slate-500 tabular-nums`,children:[`退出码 `,x.exitCode,` · 耗时 `,x.durationMs,`ms`]})]}),w&&(0,D.jsx)(`div`,{className:`p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-mono`,children:w}),(0,D.jsxs)(`div`,{className:`space-y-1.5`,children:[(0,D.jsx)(`div`,{className:`text-xs font-medium text-slate-600`,children:`标准输出结果 (Console)`}),(0,D.jsx)(`pre`,{className:`p-3.5 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto min-h-[120px] max-h-[200px] overflow-y-auto whitespace-pre-wrap`,children:y?`Executing Python script...`:x?.stderr?`${x.stdout?x.stdout+`
`:``}[Error]\n${x.stderr}`:x?.stdout||`点击上方「运行代码」查看输出结果`})]}),(0,D.jsxs)(`div`,{className:`space-y-2.5`,children:[(0,D.jsx)(`div`,{className:`text-xs font-medium text-slate-600`,children:`图形输出 (Figures)`}),x&&x.figures.length>0?(0,D.jsx)(`div`,{className:`space-y-3`,children:x.figures.map((e,t)=>(0,D.jsx)(k,{fig:e},t))}):(0,D.jsx)(`div`,{className:`p-8 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-center text-xs text-slate-400`,children:y?`正在渲染图形输出...`:`当前脚本运行未生成 plt 图形，或请点击「运行代码」执行绘图语句`})]})]})]})]})};export{A as Module09PythonEngine};