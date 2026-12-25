import * as acorn from 'acorn';

export interface EvolvedModuleVersion {
  version: number;
  code: string;
  note: string;
  createdAt: string;
  safetyScore: number;
}

export interface SafetyScanResult {
  status: 'safe' | 'warning' | 'blocked';
  score: number;
  errors: string[];
  warnings: string[];
  scriptCount: number;
  byteSize: number;
}

export interface EvolvedModule {
  id: string;
  title: string;
  description: string;
  prompt: string;
  category: 'tool' | 'calculator' | 'game' | 'tracker' | 'utility' | 'creative';
  icon: string;
  code: string;
  version: number;
  versions: EvolvedModuleVersion[];
  enabled: boolean;
  approved: boolean;
  source: 'gemini-helium' | 'local-engine';
  safety: SafetyScanResult;
  deployStatus?: 'draft' | 'verified' | 'deployed' | 'blocked';
  lastDeployedAt?: string;
  lastDeployHash?: string;
  lastDeployVersion?: number;
  deployLog?: Array<{ at: string; version: number; hash: string; score: number; status: 'deployed' | 'blocked'; note: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface EvolvePreset {
  id: string;
  label: string;
  icon: string;
  category: EvolvedModule['category'];
  prompt: string;
}

export const EVOLVE_STARTERS: EvolvePreset[] = [
  {
    id: 'emi_calc',
    label: 'EMI Calculator',
    icon: '📊',
    category: 'calculator',
    prompt: 'Loan EMI calculator with loan amount, interest rate, tenure sliders, monthly EMI, total interest, and visual principal vs interest breakdown bar.',
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro Timer',
    icon: '⏱️',
    category: 'tool',
    prompt: 'Pomodoro focus timer with 25 min focus / 5 min break modes, start/pause/reset buttons, circular progress ring, and completed session counter.',
  },
  {
    id: 'expense_tracker',
    label: 'Expense Tracker',
    icon: '💰',
    category: 'tracker',
    prompt: 'Personal daily expense tracker where I can add income or expense entries with category, see live total balance, filter items, and delete entries.',
  },
  {
    id: 'unit_converter',
    label: 'Unit Converter',
    icon: '📐',
    category: 'utility',
    prompt: 'Multi-mode unit converter supporting Length (m, km, ft, mi), Weight (kg, g, lb), and Temperature (C, F, K) with instant conversion.',
  },
  {
    id: 'habit_streak',
    label: 'Habit Streak Board',
    icon: '🔥',
    category: 'tracker',
    prompt: 'Daily habit streak tracker where users add custom habits, toggle done today, see streak counters, and completion percentage bar.',
  },
  {
    id: 'reaction_game',
    label: 'Reaction Speed Game',
    icon: '🎮',
    category: 'game',
    prompt: 'Interactive reaction speed test game where screen changes from wait to click, measures reaction time in ms, tracks best score and average.',
  },
];

const STORAGE_KEY = 'icallog_evolved_modules_v1';
const SETTINGS_KEY = 'icallog_evolve_settings_v1';
const MAX_MODULES = 25;
const MAX_VERSIONS_PER_MODULE = 8;

export interface EvolveSettings {
  requireApproval: boolean;
  autoHealEnabled: boolean;
  safeModeOnly: boolean;
  autoAstRefactor: boolean;
}

export function loadEvolveSettings(): EvolveSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        requireApproval: Boolean(parsed.requireApproval),
        autoHealEnabled: parsed.autoHealEnabled !== false,
        safeModeOnly: Boolean(parsed.safeModeOnly),
        autoAstRefactor: parsed.autoAstRefactor !== false,
      };
    }
  } catch {
    // ignore storage read errors
  }
  return {
    requireApproval: false,
    autoHealEnabled: true,
    safeModeOnly: false,
    autoAstRefactor: true,
  };
}

export function saveEvolveSettings(settings: EvolveSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadEvolvedModules(): EvolvedModule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m.id === 'string' && typeof m.code === 'string')
      .map((m) => ({
        ...m,
        safety: analyzeModuleSafetyAndSyntax(m.code),
      }));
  } catch {
    return [];
  }
}

export function saveEvolvedModules(modules: EvolvedModule[]): void {
  try {
    const trimmed = modules.slice(0, MAX_MODULES).map((m) => ({
      ...m,
      versions: (m.versions || []).slice(0, MAX_VERSIONS_PER_MODULE),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

const BLOCKED_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /\bwindow\.parent\b|\bparent\./i, reason: 'Cross-frame parent access is blocked.' },
  { regex: /\bwindow\.top\b|\btop\.location\b/i, reason: 'Top-window navigation access is blocked.' },
  { regex: /\bdocument\.cookie\b/i, reason: 'Cookie access is blocked.' },
  { regex: /\bdocument\.write\s*\(/i, reason: 'document.write is blocked for safety.' },
  { regex: /\beval\s*\(/i, reason: 'Dynamic eval() execution is blocked.' },
  { regex: /\bnew\s+Function\s*\(/i, reason: 'Dynamic Function() construction is blocked.' },
  { regex: /\blocalStorage\b|\bsessionStorage\b/i, reason: 'Direct browser storage access is blocked in sandbox mode.' },
  { regex: /\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/i, reason: 'Outbound network calls are blocked in sandbox mode.' },
  { regex: /<script[^>]+src\s*=/i, reason: 'External script loading is blocked in sandbox mode.' },
  { regex: /\bjavascript\s*:/i, reason: 'javascript: URL schemes are blocked.' },
];

const WARNING_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /<img[^>]+src\s*=\s*["']https?:/i, reason: 'External image URL may fail offline or return 404/503.' },
  { regex: /\binnerHTML\s*=/i, reason: 'Uses innerHTML; prefer textContent for user text safety.' },
];

export function analyzeModuleSafetyAndSyntax(code: string): SafetyScanResult {
  const safeCode = typeof code === 'string' ? code : '';
  const errors: string[] = [];
  const warnings: string[] = [];
  const byteSize = new Blob([safeCode]).size;

  if (!safeCode.trim()) {
    return {
      status: 'blocked',
      score: 0,
      errors: ['Module code is empty.'],
      warnings: [],
      scriptCount: 0,
      byteSize: 0,
    };
  }

  if (byteSize > 80_000) {
    errors.push('Module code exceeds the 80 KB safe limit.');
  }

  for (const rule of BLOCKED_PATTERNS) {
    if (rule.regex.test(safeCode)) {
      errors.push(rule.reason);
    }
  }

  for (const rule of WARNING_PATTERNS) {
    if (rule.regex.test(safeCode)) {
      warnings.push(rule.reason);
    }
  }

  // Check balanced <script> tags
  const openScripts = (safeCode.match(/<script\b[^>]*>/gi) || []).length;
  const closeScripts = (safeCode.match(/<\/script>/gi) || []).length;
  if (openScripts !== closeScripts) {
    errors.push('Unbalanced <script> tags detected.');
  }

  // Parse inline scripts for JS syntax errors without executing them
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  let scriptCount = 0;
  while ((match = scriptRegex.exec(safeCode)) !== null) {
    scriptCount += 1;
    const body = (match[1] || '').trim();
    if (!body) continue;
    try {
      // Syntax-only ESTree parse check (never compiles or invokes code)
      acorn.parse(body, { ecmaVersion: 'latest', sourceType: 'script', locations: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`JavaScript syntax error in script #${scriptCount}: ${msg}`);
    }
  }

  let score = 100 - errors.length * 30 - warnings.length * 10;
  score = Math.max(0, Math.min(100, score));

  const status: SafetyScanResult['status'] =
    errors.length > 0 ? 'blocked' : warnings.length > 0 ? 'warning' : 'safe';

  return {
    status,
    score,
    errors,
    warnings,
    scriptCount,
    byteSize,
  };
}

export function stripDangerousPatternsForExport(code: string): string {
  return code
    .replace(/<meta[^>]*Content-Security-Policy[^>]*>/gi, '')
    .trim();
}

export function buildSandboxedSrcDoc(rawHtml: string, moduleId: string): string {
  const cspMeta =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';">`;

  const safeIdLiteral = JSON.stringify(moduleId);
  const errorBridge = `<script>
(function(){
  var modId = ${safeIdLiteral};
  function report(msg){
    try {
      parent.postMessage({ source: 'icallog_evolve_sandbox', moduleId: modId, type: 'runtime_error', message: String(msg).slice(0, 400) }, '*');
    } catch (_e) {}
  }
  window.addEventListener('error', function(e){
    report((e && e.message) ? e.message : 'Unknown script error');
  });
  window.addEventListener('unhandledrejection', function(e){
    var r = e && e.reason ? (e.reason.message || String(e.reason)) : 'Unhandled promise rejection';
    report(r);
  });
  window.addEventListener('load', function(){
    try {
      parent.postMessage({ source: 'icallog_evolve_sandbox', moduleId: modId, type: 'ready' }, '*');
    } catch (_e) {}
  });
})();
</script>`;

  const cleaned = stripDangerousPatternsForExport(rawHtml);
  const hasHtmlDoc = /<html[\s>]/i.test(cleaned);

  if (hasHtmlDoc) {
    if (/<head[\s>]/i.test(cleaned)) {
      return cleaned.replace(/<head([^>]*)>/i, `<head$1>${cspMeta}${errorBridge}`);
    }
    return cleaned.replace(/<html([^>]*)>/i, `<html$1><head>${cspMeta}${errorBridge}</head>`);
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${cspMeta}
${errorBridge}
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    background: #0b1120;
    color: #f8fafc;
    min-height: 100vh;
  }
</style>
</head>
<body>
${cleaned}
</body>
</html>`;
}

export function buildLocalFallbackModule(
  prompt: string,
  category: EvolvedModule['category'] = 'tool'
): {
  title: string;
  description: string;
  icon: string;
  category: EvolvedModule['category'];
  code: string;
} {
  const lower = (prompt || '').toLowerCase();

  if (lower.includes('emi') || lower.includes('loan') || lower.includes('interest')) {
    return {
      title: 'Smart Loan EMI Calculator',
      description: 'Interactive monthly EMI, total interest, and principal breakdown calculator.',
      icon: '📊',
      category: 'calculator',
      code: `<!doctype html><html lang="en"><head><meta charset="UTF-8"><style>
body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#0b1120;color:#f1f5f9}
.card{max-width:600px;margin:0 auto;background:#111827;border:1px solid #1e293b;border-radius:18px;padding:24px}
h1{font-size:20px;margin:0 0 6px;color:#38bdf8}.sub{font-size:13px;color:#94a3b8;margin-bottom:20px}
.row{margin-bottom:16px}label{display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;color:#cbd5e1}
input[type=range]{width:100%;accent-color:#06b6d4}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:20px}
.kpi{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:12px;text-align:center}
.kpi small{display:block;color:#94a3b8;font-size:11px;margin-bottom:4px}.kpi strong{font-size:16px;color:#f8fafc}
.bar{height:14px;border-radius:999px;background:#1e293b;overflow:hidden;display:flex;margin-top:18px}
.p-bar{background:#06b6d4;height:100%}.i-bar{background:#a855f7;height:100%}
.legend{display:flex;justify-content:space-between;font-size:12px;color:#94a3b8;margin-top:6px}
</style></head><body><div class="card">
<h1>Loan EMI Calculator</h1><p class="sub">Adjust sliders to calculate monthly EMI instantly.</p>
<div class="row"><label><span>Loan Amount</span><strong id="amtLbl">₹5,00,000</strong></label><input id="amt" name="amt" type="range" min="50000" max="10000000" step="25000" value="500000"></div>
<div class="row"><label><span>Annual Interest Rate</span><strong id="rateLbl">9.5%</strong></label><input id="rate" name="rate" type="range" min="1" max="24" step="0.1" value="9.5"></div>
<div class="row"><label><span>Tenure (Years)</span><strong id="yrLbl">5 yrs</strong></label><input id="yr" name="yr" type="range" min="1" max="30" step="1" value="5"></div>
<div class="grid">
<div class="kpi"><small>Monthly EMI</small><strong id="emiVal">-</strong></div>
<div class="kpi"><small>Total Interest</small><strong id="intVal">-</strong></div>
<div class="kpi"><small>Total Payable</small><strong id="totVal">-</strong></div>
</div>
<div class="bar"><div id="pBar" class="p-bar"></div><div id="iBar" class="i-bar"></div></div>
<div class="legend"><span id="pPct">Principal</span><span id="iPct">Interest</span></div>
</div><script>
function fmt(n){return '₹'+Math.round(n).toLocaleString('en-IN');}
function calc(){
  var P=Number(document.getElementById('amt').value);
  var r=Number(document.getElementById('rate').value)/1200;
  var n=Number(document.getElementById('yr').value)*12;
  var emi=r===0?P/n:(P*r*Math.pow(1+r,n))/(Math.pow(1+r,n)-1);
  var tot=emi*n, intr=tot-P, pp=(P/tot)*100, ip=100-pp;
  document.getElementById('amtLbl').textContent=fmt(P);
  document.getElementById('rateLbl').textContent=Number(document.getElementById('rate').value).toFixed(1)+'%';
  document.getElementById('yrLbl').textContent=(n/12)+' yrs';
  document.getElementById('emiVal').textContent=fmt(emi);
  document.getElementById('intVal').textContent=fmt(intr);
  document.getElementById('totVal').textContent=fmt(tot);
  document.getElementById('pBar').style.width=pp.toFixed(1)+'%';
  document.getElementById('iBar').style.width=ip.toFixed(1)+'%';
  document.getElementById('pPct').textContent='Principal '+pp.toFixed(0)+'%';
  document.getElementById('iPct').textContent='Interest '+ip.toFixed(0)+'%';
}
['amt','rate','yr'].forEach(function(id){document.getElementById(id).addEventListener('input',calc);});
calc();
</script></body></html>`,
    };
  }

  if (lower.includes('pomodoro') || lower.includes('timer') || lower.includes('focus')) {
    return {
      title: 'Focus Pomodoro Timer',
      description: 'Focus/break countdown timer with visual progress and session counter.',
      icon: '⏱️',
      category: 'tool',
      code: `<!doctype html><html lang="en"><head><meta charset="UTF-8"><style>
body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#0b1120;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:92vh}
.box{width:100%;max-width:420px;background:#111827;border:1px solid #1e293b;border-radius:20px;padding:28px;text-align:center}
.modes{display:flex;gap:8px;justify-content:center;margin-bottom:20px}
button{cursor:pointer;border:1px solid #334155;background:#1e293b;color:#f8fafc;padding:8px 14px;border-radius:10px;font-weight:700;font-size:13px}
button.active{background:#06b6d4;color:#020617;border-color:#22d3ee}
.time{font-size:56px;font-weight:800;letter-spacing:2px;margin:16px 0;font-variant-numeric:tabular-nums}
.track{height:10px;background:#0f172a;border-radius:999px;overflow:hidden;margin:16px 0 22px}
.fill{height:100%;background:linear-gradient(90deg,#06b6d4,#8b5cf6);width:100%;transition:width .3s}
.actions{display:flex;gap:10px;justify-content:center}
.primary{background:#10b981;color:#022c22;border-color:#34d399}
.meta{margin-top:16px;font-size:13px;color:#94a3b8}
</style></head><body><div class="box">
<div class="modes">
<button id="mFocus" class="active">Focus 25m</button>
<button id="mBreak">Break 5m</button>
</div>
<div id="clock" class="time">25:00</div>
<div class="track"><div id="fill" class="fill"></div></div>
<div class="actions">
<button id="toggle" class="primary">Start</button>
<button id="reset">Reset</button>
</div>
<div class="meta">Completed sessions: <strong id="sessions">0</strong></div>
</div><script>
var total=25*60, left=total, timer=null, mode='focus', done=0;
function render(){
  var m=Math.floor(left/60), s=left%60;
  document.getElementById('clock').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  document.getElementById('fill').style.width=((left/total)*100)+'%';
  document.getElementById('toggle').textContent=timer?'Pause':'Start';
  document.getElementById('sessions').textContent=String(done);
}
function setMode(next){
  clearInterval(timer);timer=null;mode=next;total=next==='focus'?25*60:5*60;left=total;
  document.getElementById('mFocus').className=next==='focus'?'active':'';
  document.getElementById('mBreak').className=next==='break'?'active':'';
  render();
}
document.getElementById('mFocus').addEventListener('click',function(){setMode('focus');});
document.getElementById('mBreak').addEventListener('click',function(){setMode('break');});
document.getElementById('reset').addEventListener('click',function(){clearInterval(timer);timer=null;left=total;render();});
document.getElementById('toggle').addEventListener('click',function(){
  if(timer){clearInterval(timer);timer=null;render();return;}
  timer=setInterval(function(){
    if(left>0){left--;render();}
    else{clearInterval(timer);timer=null;if(mode==='focus')done++;setMode(mode==='focus'?'break':'focus');}
  },1000);
  render();
});
render();
</script></body></html>`,
    };
  }

  if (lower.includes('reaction') || lower.includes('game') || lower.includes('speed')) {
    return {
      title: 'Reaction Speed Game',
      description: 'Test your click reflex speed in milliseconds and track your best record.',
      icon: '🎮',
      category: 'game',
      code: `<!doctype html><html lang="en"><head><meta charset="UTF-8"><style>
body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#0b1120;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:92vh}
.wrap{width:100%;max-width:520px;text-align:center}
#pad{height:240px;border-radius:20px;display:flex;align-items:center;justify-content:center;flex-direction:column;cursor:pointer;user-select:none;font-size:22px;font-weight:800;border:2px solid #334155;background:#1e293b;transition:background .15s}
#pad.wait{background:#7f1d1d;border-color:#ef4444}
#pad.go{background:#065f46;border-color:#10b981}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}
.s{background:#111827;border:1px solid #1e293b;border-radius:12px;padding:10px}.s small{color:#94a3b8;display:block;font-size:11px}.s strong{font-size:18px}
</style></head><body><div class="wrap">
<div id="pad">Click to Start Reflex Test</div>
<div class="stats">
<div class="s"><small>Last</small><strong id="last">-</strong></div>
<div class="s"><small>Best</small><strong id="best">-</strong></div>
<div class="s"><small>Average</small><strong id="avg">-</strong></div>
</div></div><script>
var state='idle', start=0, timer=null, times=[];
var pad=document.getElementById('pad');
function updateStats(ms){
  document.getElementById('last').textContent=ms+' ms';
  var b=Math.min.apply(null,times);
  var sum=times.reduce(function(a,c){return a+c;},0);
  document.getElementById('best').textContent=b+' ms';
  document.getElementById('avg').textContent=Math.round(sum/times.length)+' ms';
}
pad.addEventListener('click',function(){
  if(state==='idle'||state==='result'){
    state='wait';pad.className='wait';pad.textContent='Wait for green...';
    timer=setTimeout(function(){
      state='go';start=performance.now();pad.className='go';pad.textContent='CLICK NOW!';
    },1200+Math.random()*2400);
  } else if(state==='wait'){
    clearTimeout(timer);state='result';pad.className='';pad.textContent='Too early! Click to retry';
  } else if(state==='go'){
    var ms=Math.round(performance.now()-start);
    times.push(ms);updateStats(ms);state='result';pad.className='';pad.textContent=ms+' ms! Click to play again';
  }
});
</script></body></html>`,
    };
  }

  // Generic interactive custom mini-app scaffold for any idea
  const safeHeading = (prompt || 'Custom Evolved Feature').slice(0, 56).replace(/[<>&"']/g, '');
  const titleLiteral = JSON.stringify(safeHeading);
  return {
    title: safeHeading.length > 3 ? safeHeading : 'Custom Smart Tracker',
    description: `Sandboxed interactive workspace evolved from: "${(prompt || 'custom feature').slice(0, 90)}"`,
    icon: category === 'calculator' ? '📊' : category === 'game' ? '🎮' : category === 'tracker' ? '✅' : '⚡',
    category,
    code: `<!doctype html><html lang="en"><head><meta charset="UTF-8"><style>
body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#0b1120;color:#f8fafc}
.card{max-width:620px;margin:0 auto;background:#111827;border:1px solid #1e293b;border-radius:18px;padding:22px}
h1{font-size:19px;margin:0 0 6px;color:#22d3ee}.sub{font-size:12px;color:#94a3b8;margin-bottom:16px}
.row{display:flex;gap:8px;margin-bottom:14px}
input,select{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;color:#f8fafc;font-size:13px}
input{flex:1}button{background:#06b6d4;color:#020617;border:none;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer}
.list{display:flex;flex-direction:column;gap:8px}
.item{display:flex;align-items:center;justify-content:space-between;background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:10px 12px;font-size:13px}
.item.done span{text-decoration:line-through;color:#64748b}
.del{background:#ef4444;color:#fff;padding:4px 10px;font-size:11px}
.stats{display:flex;gap:12px;font-size:12px;color:#94a3b8;margin-bottom:12px}
</style></head><body><div class="card">
<h1 id="title"></h1><p class="sub">Sandboxed interactive module — add, toggle, filter, or delete items safely.</p>
<div class="row">
<input id="itemInput" name="itemInput" placeholder="Add an entry or task..." />
<select id="tagSel" name="tagSel"><option>General</option><option>Priority</option><option>Idea</option></select>
<button id="addBtn">Add</button>
</div>
<div class="stats"><span id="countTxt">0 items</span><span id="doneTxt">0 done</span></div>
<div id="list" class="list"></div>
</div><script>
document.getElementById('title').textContent = ${titleLiteral};
var items = [];
function render(){
  var list = document.getElementById('list');
  list.textContent = '';
  var doneCount = 0;
  items.forEach(function(it, idx){
    if(it.done) doneCount++;
    var row = document.createElement('div');
    row.className = 'item' + (it.done ? ' done' : '');
    var label = document.createElement('span');
    label.style.cursor = 'pointer';
    label.textContent = '[' + it.tag + '] ' + it.text;
    label.addEventListener('click', function(){ items[idx].done = !items[idx].done; render(); });
    var del = document.createElement('button');
    del.className = 'del';
    del.textContent = 'Delete';
    del.addEventListener('click', function(){ items.splice(idx, 1); render(); });
    row.appendChild(label);
    row.appendChild(del);
    list.appendChild(row);
  });
  document.getElementById('countTxt').textContent = items.length + ' items';
  document.getElementById('doneTxt').textContent = doneCount + ' done';
}
document.getElementById('addBtn').addEventListener('click', function(){
  var inp = document.getElementById('itemInput');
  var val = inp.value.trim();
  if(!val) return;
  items.unshift({ text: val, tag: document.getElementById('tagSel').value, done: false });
  inp.value = '';
  render();
});
document.getElementById('itemInput').addEventListener('keydown', function(e){
  if(e.key === 'Enter') document.getElementById('addBtn').click();
});
render();
</script></body></html>`,
  };
}
