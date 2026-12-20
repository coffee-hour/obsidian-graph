// Light Desmos-style graphing app: parser, canvas renderer, sidebar UI.
const COLORS = ['#c74440', '#2d70b3', '#388c46', '#6042a6', '#000000', '#fa7e19'];
const FUNCS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil };
const CONSTS = { pi: Math.PI, e: Math.E };

// Compile an expression string in variable x into a JS function. Returns null on syntax error.
function compile(src) {
  let s = src.trim();
  if (!s) return null;
  const eq = s.indexOf('=');
  if (eq >= 0) {
    const lhs = s.slice(0, eq).trim();
    if (lhs !== 'y') return null;
    s = s.slice(eq + 1);
  }
  const toks = [];
  const re = /\s*(\d+\.?\d*(?:e[+-]?\d+)?|[A-Za-z_]\w*|\*\*|[-+*\/^(),])/y;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < s.length) {
    if (/^\s*$/.test(s.slice(re.lastIndex))) break;
    m = re.exec(s);
    if (!m) return null;
    toks.push(m[1]);
  }
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  function primary() {
    const t = next();
    if (t === undefined) throw new Error('eof');
    if (/^\d/.test(t)) { const v = parseFloat(t); return () => v; }
    if (t === '(') { const f = expr(); if (next() !== ')') throw new Error(')'); return f; }
    if (t === 'x') return (x) => x;
    if (t in CONSTS) { const v = CONSTS[t]; return () => v; }
    if (t in FUNCS && peek() === '(') {
      next(); const a = expr(); if (next() !== ')') throw new Error(')');
      const fn = FUNCS[t]; return (x) => fn(a(x));
    }
    throw new Error('bad token ' + t);
  }
  function unary() {
    if (peek() === '-') { next(); const f = unary(); return (x) => -f(x); }
    if (peek() === '+') { next(); return unary(); }
    return power();
  }
  function power() {
    const b = primary();
    if (peek() === '^' || peek() === '**') {
      next(); const e = unary(); return (x) => Math.pow(b(x), e(x));
    }
    return b;
  }
  function term() {
    let f = unary();
    while (peek() === '*' || peek() === '/') {
      const op = next(); const g = unary(); const h = f;
      f = op === '*' ? (x) => h(x) * g(x) : (x) => h(x) / g(x);
    }
    return f;
  }
  function expr() {
    let f = term();
    while (peek() === '+' || peek() === '-') {
      const op = next(); const g = term(); const h = f;
      f = op === '+' ? (x) => h(x) + g(x) : (x) => h(x) - g(x);
    }
    return f;
  }
  try {
    const f = expr();
    if (i !== toks.length) return null;
    return f;
  } catch (e) { return null; }
}

const state = { exprs: [], view: { cx: 0, cy: 0, scale: 50 } };
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  W = r.width; H = r.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  draw();
}

function toScreenX(x) { return W / 2 + (x - state.view.cx) * state.view.scale; }
function toScreenY(y) { return H / 2 - (y - state.view.cy) * state.view.scale; }

function gridStep() {
  const target = 90 / state.view.scale;
  const p = Math.pow(10, Math.floor(Math.log10(target)));
  const n = target / p;
  return (n < 2 ? 1 : n < 5 ? 2 : 5) * p;
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const step = gridStep();
  const x0 = state.view.cx - W / 2 / state.view.scale, x1 = state.view.cx + W / 2 / state.view.scale;
  const y0 = state.view.cy - H / 2 / state.view.scale, y1 = state.view.cy + H / 2 / state.view.scale;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#ececec';
  ctx.beginPath();
  for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { const sx = Math.round(toScreenX(x)) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, H); }
  for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { const sy = Math.round(toScreenY(y)) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(W, sy); }
  ctx.stroke();
  // axes
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const ax = Math.round(toScreenX(0)) + 0.5, ay = Math.round(toScreenY(0)) + 0.5;
  ctx.moveTo(ax, 0); ctx.lineTo(ax, H); ctx.moveTo(0, ay); ctx.lineTo(W, ay);
  ctx.stroke();
  // axis labels
  ctx.fillStyle = '#757575';
  ctx.font = '12px Helvetica, Arial, sans-serif';
  for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) {
    if (Math.abs(x) < step / 2) continue;
    ctx.fillText(String(+x.toPrecision(6)), toScreenX(x) + 3, Math.min(H - 4, Math.max(12, ay + 14)));
  }
  for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) {
    if (Math.abs(y) < step / 2) continue;
    ctx.fillText(String(+y.toPrecision(6)), Math.min(W - 40, Math.max(4, ax + 5)), toScreenY(y) - 3);
  }
  // curves
  for (const ex of state.exprs) {
    if (!ex.fn) continue;
    ctx.strokeStyle = ex.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let pen = false, prevY = null;
    const dx = 1 / state.view.scale * 0.5; // sample at half-pixel resolution
    for (let x = x0; x <= x1; x += Math.max(dx, (x1 - x0) / (W * 2))) {
      let y;
      try { y = ex.fn(x); } catch (e) { y = NaN; }
      if (!isFinite(y) || Math.abs(y) > 1e7) { pen = false; prevY = null; continue; }
      const sx = toScreenX(x), sy = toScreenY(y);
      if (prevY !== null && Math.abs(y - prevY) * state.view.scale > H * 4) pen = false;
      if (!pen) { ctx.moveTo(sx, sy); pen = true; } else ctx.lineTo(sx, sy);
      prevY = y;
    }
    ctx.stroke();
  }
}

let nextId = 0;
function addExpr(text, color) {
  const ex = { id: nextId++, text: text || '', color: color || COLORS[state.exprs.length % COLORS.length], fn: null };
  if (text) ex.fn = compile(text);
  state.exprs.push(ex);
  renderList();
  draw();
  return ex;
}

function renderList() {
  const box = document.getElementById('exprs');
  box.innerHTML = '';
  for (const ex of state.exprs) {
    const row = document.createElement('div');
    row.className = 'expr' + (ex.text && !ex.fn ? ' err' : '');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = ex.color;
    sw.title = 'Click to change color';
    sw.onclick = () => { ex.color = COLORS[(COLORS.indexOf(ex.color) + 1) % COLORS.length]; renderList(); draw(); };
    const inp = document.createElement('input');
    inp.value = ex.text;
    inp.placeholder = 'y = ...';
    inp.spellcheck = false;
    inp.oninput = () => { ex.text = inp.value; ex.fn = compile(ex.text); row.classList.toggle('err', !!ex.text && !ex.fn); draw(); };
    const del = document.createElement('button');
    del.className = 'del';
    del.innerHTML = '&times;';
    del.title = 'Delete';
    del.onclick = () => { state.exprs = state.exprs.filter(e => e !== ex); renderList(); draw(); };
    row.append(sw, inp, del);
    box.append(row);
  }
}

// Pointer panning and wheel zoom
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: state.view.cx, cy: state.view.cy }; canvas.classList.add('drag'); canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  state.view.cx = drag.cx - (e.clientX - drag.x) / state.view.scale;
  state.view.cy = drag.cy + (e.clientY - drag.y) / state.view.scale;
  draw();
});
const endDrag = () => { drag = null; canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY); }, { passive: false });

function zoom(f, px, py) {
  const v = state.view;
  const mx = v.cx + (px - W / 2) / v.scale, my = v.cy - (py - H / 2) / v.scale;
  v.scale = Math.min(1e7, Math.max(1e-6, v.scale * f));
  v.cx = mx - (px - W / 2) / v.scale;
  v.cy = my + (py - H / 2) / v.scale;
  draw();
}

document.getElementById('zin').onclick = () => zoom(1.5, W / 2, H / 2);
document.getElementById('zout').onclick = () => zoom(1 / 1.5, W / 2, H / 2);
document.getElementById('home').onclick = () => { state.view = { cx: 0, cy: 0, scale: 50 }; draw(); };
document.getElementById('add').onclick = () => { const ex = addExpr('', null); const inp = document.querySelector('#exprs .expr:last-child input'); if (inp) inp.focus(); };
window.addEventListener('resize', resize);

addExpr('y=sin(x)');
addExpr('y=x^2/4-1');
resize();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
