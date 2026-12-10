import{g as e,h as t,l as n,r,s as i,t as a}from"./index-DzKxw0su.js";import{t as o}from"./download-C6RxrYKE.js";import{t as s}from"./play-hSNs4j_d.js";import{t as c}from"./refresh-cw-B-p2MySl.js";var l=n(`copy`,[[`rect`,{width:`14`,height:`14`,x:`8`,y:`8`,rx:`2`,ry:`2`,key:`17jyea`}],[`path`,{d:`M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2`,key:`zix9uf`}]]),u=e(t(),1),d=a();function f(e,t,n,r,i,a){if(e===`var_cvar`)return`import numpy as np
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
plt.show()`}var p=({fig:e})=>{let t=e.series.find(e=>e.type===`hist`),n=e.series.find(e=>e.type===`bar`),r=e.series.filter(e=>e.type===`line`),i=0,a=1,o=0,s=1;if(t)i=t.edges[0]??0,a=t.edges[t.edges.length-1]??1,o=0,s=Math.max(...t.counts,1)*1.12;else if(n)o=0,s=Math.max(...n.values,1)*1.15;else if(r.length>0){let e=r.flatMap(e=>e.x),t=r.flatMap(e=>e.y);i=Math.min(...e),a=Math.max(...e);let n=Math.min(...t),c=Math.max(...t);o=n>=0&&n<c*.25?0:n*.92,s=c*1.08||1}let c=e=>54+(e-i)/Math.max(1e-9,a-i)*466,l=e=>30+(1-(e-o)/Math.max(1e-9,s-o))*178;return(0,d.jsxs)(`div`,{className:`bg-[#F8FAFC] border border-slate-200/80 rounded-lg p-3.5 space-y-2`,children:[e.title&&(0,d.jsx)(`div`,{className:`text-xs font-semibold text-slate-900 text-center`,children:e.title}),(0,d.jsxs)(`svg`,{viewBox:`0 0 540 250`,className:`w-full h-auto overflow-visible`,children:[[0,.25,.5,.75,1].map(e=>{let t=30+e*178,n=o+(1-e)*(s-o);return(0,d.jsxs)(`g`,{children:[(0,d.jsx)(`line`,{x1:54,y1:t,x2:520,y2:t,stroke:`#E2E8F0`,strokeDasharray:`3 3`}),(0,d.jsx)(`text`,{x:47,y:t+3,textAnchor:`end`,className:`fill-slate-500 text-[10px] font-mono`,children:n>=100?Math.round(n):n.toFixed(1)})]},e)}),t&&t.counts.map((e,n)=>{let r=c(t.edges[n]),i=c(t.edges[n+1]),a=e/Math.max(1e-9,s-o)*178;return(0,d.jsxs)(`g`,{children:[(0,d.jsx)(`rect`,{x:r+1,y:208-a,width:Math.max(2,i-r-2),height:Math.max(0,a),rx:`1.5`,fill:t.color||`#1E3A5F`,fillOpacity:`0.82`}),n%4==0&&(0,d.jsx)(`text`,{x:r,y:222,textAnchor:`middle`,className:`fill-slate-500 text-[9px] font-mono`,children:Math.round(t.edges[n])})]},n)}),n&&n.values.map((e,t)=>{let r=n.values.length,i=466/Math.max(1,r),a=Math.min(34,i*.62),c=54+t*i+(i-a)/2,l=e/Math.max(1e-9,s-o)*178;return(0,d.jsxs)(`g`,{children:[(0,d.jsx)(`rect`,{x:c,y:208-l,width:a,height:Math.max(1,l),rx:`2`,fill:n.color||`#1E3A5F`,fillOpacity:`0.85`}),(0,d.jsx)(`text`,{x:c+a/2,y:222,textAnchor:`middle`,className:`fill-slate-600 text-[10px] font-mono`,children:n.labels[t]}),(0,d.jsx)(`text`,{x:c+a/2,y:208-l-4,textAnchor:`middle`,className:`fill-slate-700 text-[9px] font-mono`,children:e.toFixed(2)})]},t)}),r.map((e,t)=>{let n=e.x.map((t,n)=>`${n===0?`M`:`L`} ${c(t).toFixed(1)} ${l(e.y[n]).toFixed(1)}`).join(` `);return(0,d.jsxs)(`g`,{children:[(0,d.jsx)(`path`,{d:n,fill:`none`,stroke:e.color||`#1E3A5F`,strokeWidth:`2.2`,strokeDasharray:e.dashed?`4 3`:void 0}),e.x.map((t,n)=>(0,d.jsx)(`circle`,{cx:c(t),cy:l(e.y[n]),r:`3`,fill:e.color||`#1E3A5F`,stroke:`#FFFFFF`,strokeWidth:`1`},n))]},t)}),r.length>0&&[0,.25,.5,.75,1].map(e=>{let t=i+e*(a-i);return(0,d.jsx)(`text`,{x:c(t),y:222,textAnchor:`middle`,className:`fill-slate-500 text-[9px] font-mono`,children:t>=100?Math.round(t):t.toFixed(1)},e)}),!n&&e.vlines.map((e,t)=>{let n=Math.min(520,Math.max(54,c(e.x)));return(0,d.jsxs)(`g`,{children:[(0,d.jsx)(`line`,{x1:n,y1:30,x2:n,y2:208,stroke:e.color,strokeWidth:`1.8`,strokeDasharray:e.dashed?`4 3`:void 0}),e.label&&(0,d.jsx)(`text`,{x:n,y:23+t%2*10,textAnchor:`middle`,className:`text-[9px] font-mono font-semibold`,fill:e.color,children:e.label})]},t)}),e.xlabel&&(0,d.jsx)(`text`,{x:287,y:244,textAnchor:`middle`,className:`fill-slate-600 text-[10px] font-medium`,children:e.xlabel}),e.ylabel&&(0,d.jsx)(`text`,{x:14,y:119,textAnchor:`middle`,transform:`rotate(-90 14 119)`,className:`fill-slate-600 text-[10px] font-medium`,children:e.ylabel})]}),e.hasLegend&&(0,d.jsxs)(`div`,{className:`flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600 pt-1`,children:[e.series.map((e,t)=>(0,d.jsxs)(`span`,{className:`inline-flex items-center gap-1.5`,children:[(0,d.jsx)(`span`,{className:`w-2.5 h-2.5 rounded-sm inline-block`,style:{backgroundColor:e.color||`#1E3A5F`}}),e.label]},t)),e.vlines.filter(e=>e.label).map((e,t)=>(0,d.jsxs)(`span`,{className:`inline-flex items-center gap-1.5`,children:[(0,d.jsx)(`span`,{className:`w-3 h-0.5 inline-block`,style:{backgroundColor:e.color}}),e.label]},`vl-${t}`))]})]})},m=({caseStudy:e,params:t,mcResult:n,onNextModule:a})=>{let[m,h]=(0,u.useState)(`var_cvar`),[g,_]=(0,u.useState)(1.96),[v,y]=(0,u.useState)(1),[b,x]=(0,u.useState)(()=>f(`var_cvar`,e,t,n,1.96,1)),[S,C]=(0,u.useState)(!1),[w,T]=(0,u.useState)(null),[E,D]=(0,u.useState)(null),[O,k]=(0,u.useState)(!1),[A,j]=(0,u.useState)(null);(0,u.useEffect)(()=>{fetch(`/api/python/status`).then(e=>e.ok?e.json():null).then(e=>{e&&j(e)}).catch(()=>{j({available:!1,version:null,source:null})})},[]);let M=(0,u.useCallback)(async e=>{C(!0),D(null);try{let t=await fetch(`/api/python/run`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({code:e})}),n=await t.json();if(!t.ok)throw Error(n.error||`代码运行失败`);T(n)}catch(e){D(e instanceof Error?e.message:`Python 执行服务连接失败`)}finally{C(!1)}},[]);return(0,u.useEffect)(()=>{let r=f(m,e,t,n,g,v);x(r),M(r)},[m,e,t,n,g,v,M]),(0,d.jsxs)(`div`,{className:`space-y-6 max-w-[1360px] mx-auto`,children:[(0,d.jsxs)(`div`,{className:`bg-white border border-slate-200 rounded-xl p-5 space-y-4`,children:[(0,d.jsxs)(`div`,{className:`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4`,children:[(0,d.jsxs)(`div`,{children:[(0,d.jsx)(`h2`,{className:`text-base font-semibold text-slate-900`,children:`Python 风险量化计算脚本与算法验证工作台`}),(0,d.jsx)(`p`,{className:`text-[13px] text-slate-500 mt-0.5`,children:`支持直接编辑并运行代码，在右侧输出窗口实时查看控制台结果与英文标注可视化图表，也可一键复制代码至外部环境运行。`}),(0,d.jsxs)(`div`,{className:`mt-2 inline-flex items-center gap-1.5 text-[11px]`,children:[(0,d.jsx)(`span`,{className:`h-1.5 w-1.5 rounded-full ${A===null?`bg-slate-300`:A.available?`bg-[#047857]`:`bg-[#B91C1C]`}`}),(0,d.jsx)(`span`,{className:`text-slate-500`,children:A===null?`正在检测 Python 运行环境...`:A.available?`运行环境就绪：${A.version}（${A.source}）`:`未检测到 Python 运行环境，请安装 Python 3 或使用项目内置运行时`})]})]}),(0,d.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2 shrink-0`,children:[(0,d.jsxs)(`button`,{type:`button`,disabled:S,onClick:()=>M(b),className:`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] disabled:opacity-50 transition-colors whitespace-nowrap`,children:[(0,d.jsx)(s,{className:`h-3.5 w-3.5`}),(0,d.jsx)(`span`,{children:S?`运行中...`:`运行代码`})]}),(0,d.jsxs)(`button`,{type:`button`,onClick:async()=>{try{await navigator.clipboard.writeText(b),k(!0)}catch{let e=document.createElement(`textarea`);e.value=b,document.body.appendChild(e),e.select(),document.execCommand(`copy`),document.body.removeChild(e),k(!0)}window.setTimeout(()=>k(!1),1800)},className:`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${O?`bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]`:`border-slate-200 text-slate-700 hover:bg-slate-50`}`,children:[O?(0,d.jsx)(i,{className:`h-3.5 w-3.5`}):(0,d.jsx)(l,{className:`h-3.5 w-3.5`}),(0,d.jsx)(`span`,{children:O?`已复制代码`:`复制代码`})]}),(0,d.jsxs)(`button`,{type:`button`,onClick:()=>{let e=new Blob([b],{type:`text/x-python;charset=utf-8`}),t=URL.createObjectURL(e),n=document.createElement(`a`);n.href=t,n.download=`sc_risk_${m}.py`,n.click(),URL.revokeObjectURL(t)},className:`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap`,children:[(0,d.jsx)(o,{className:`h-3.5 w-3.5`}),` 导出 .py`]}),(0,d.jsx)(`button`,{type:`button`,onClick:a,className:`text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap ml-1`,children:`下一步：AI 风险诊断 →`})]})]}),(0,d.jsx)(`div`,{className:`flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit`,children:[{id:`var_cvar`,label:`01. VaR / CVaR 概率求解`},{id:`safety_stock`,label:`02. 多级安全库存解析`},{id:`eigen_cascade`,label:`03. 网络传导特征度`},{id:`sensitivity_scan`,label:`04. 风险梯度敏感性扫描`}].map(e=>(0,d.jsx)(`button`,{type:`button`,onClick:()=>h(e.id),className:`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${m===e.id?`bg-white text-[#1E3A5F] shadow-sm`:`text-slate-600 hover:text-slate-900`}`,children:e.label},e.id))})]}),(0,d.jsxs)(`div`,{className:`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start`,children:[(0,d.jsxs)(`div`,{className:`lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5`,children:[(0,d.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100`,children:[(0,d.jsx)(`div`,{className:`flex items-center gap-2 text-xs font-medium text-slate-700`,children:(0,d.jsx)(`span`,{children:`代码编辑区 (支持直接修改变量或绘图语句)`})}),(0,d.jsxs)(`div`,{className:`flex flex-wrap items-center gap-3 text-xs`,children:[(0,d.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,d.jsx)(`span`,{className:`text-slate-500`,children:`z值`}),(0,d.jsxs)(`select`,{value:g,onChange:e=>_(Number(e.target.value)),className:`bg-slate-50 border border-slate-200 rounded px-2 py-1 font-mono text-xs`,children:[(0,d.jsx)(`option`,{value:1.28,children:`1.28 (90%)`}),(0,d.jsx)(`option`,{value:1.65,children:`1.65 (95%)`}),(0,d.jsx)(`option`,{value:1.96,children:`1.96 (97.5%)`}),(0,d.jsx)(`option`,{value:2.33,children:`2.33 (99%)`})]})]}),(0,d.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,d.jsx)(`span`,{className:`text-slate-500`,children:`波动缩放`}),(0,d.jsx)(`input`,{type:`range`,min:.5,max:2,step:.1,value:v,onChange:e=>y(Number(e.target.value)),className:`w-16`}),(0,d.jsxs)(`span`,{className:`font-mono font-semibold text-[#1E3A5F] tabular-nums w-8`,children:[v.toFixed(1),`×`]})]}),(0,d.jsxs)(`button`,{type:`button`,onClick:()=>{let r=f(m,e,t,n,g,v);x(r),M(r)},title:`恢复同步当前实验室参数模板`,className:`inline-flex items-center gap-1 text-slate-500 hover:text-[#1E3A5F]`,children:[(0,d.jsx)(c,{className:`h-3 w-3`}),` 重置模板`]})]})]}),(0,d.jsx)(`textarea`,{value:b,onChange:e=>x(e.target.value),spellCheck:!1,"aria-label":`Python 代码编辑器`,className:`w-full h-[520px] p-4 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/40`})]}),(0,d.jsxs)(`div`,{className:`lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4`,children:[(0,d.jsxs)(`div`,{className:`flex items-center justify-between pb-3 border-b border-slate-100`,children:[(0,d.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,d.jsx)(r,{className:`h-4 w-4 text-[#1E3A5F]`}),(0,d.jsx)(`h3`,{className:`text-sm font-semibold text-slate-900`,children:`输出窗口`})]}),w&&(0,d.jsxs)(`span`,{className:`text-[11px] font-mono text-slate-500 tabular-nums`,children:[`退出码 `,w.exitCode,` · 耗时 `,w.durationMs,`ms`]})]}),E&&(0,d.jsx)(`div`,{className:`p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-mono`,children:E}),(0,d.jsxs)(`div`,{className:`space-y-1.5`,children:[(0,d.jsx)(`div`,{className:`text-xs font-medium text-slate-600`,children:`标准输出结果 (Console)`}),(0,d.jsx)(`pre`,{className:`p-3.5 rounded-lg bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto min-h-[120px] max-h-[200px] overflow-y-auto whitespace-pre-wrap`,children:S?`Executing Python script...`:w?.stderr?`${w.stdout?w.stdout+`
`:``}[Error]\n${w.stderr}`:w?.stdout||`点击上方「运行代码」查看输出结果`})]}),(0,d.jsxs)(`div`,{className:`space-y-2.5`,children:[(0,d.jsx)(`div`,{className:`text-xs font-medium text-slate-600`,children:`图形输出 (Figures)`}),w&&w.figures.length>0?(0,d.jsx)(`div`,{className:`space-y-3`,children:w.figures.map((e,t)=>(0,d.jsx)(p,{fig:e},t))}):(0,d.jsx)(`div`,{className:`p-8 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-center text-xs text-slate-400`,children:S?`正在渲染图形输出...`:`当前脚本运行未生成 plt 图形，或请点击「运行代码」执行绘图语句`})]})]})]})]})};export{m as Module09PythonEngine};