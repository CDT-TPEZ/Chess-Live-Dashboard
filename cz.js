// The Claude dashboard's own drawing code (cz.js), with the private parts left out
// (coach's questions, puzzles, losses to learn from).
window.cz = {
  num: (v) => (v == null ? '—' : Math.round(v).toLocaleString('en-US')),
  sint: (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('en-US')),
  signed: (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1)),
  pct: (v) => (v == null ? '—' : v.toFixed(1) + '%'),
  pct0: (v) => (v == null ? '—' : Math.round(v) + '%'),
  mmss: (s) => (s == null ? '—' : Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0')),
  safeLink: (u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? u : null),
  NS: 'http://www.w3.org/2000/svg',
  svg: (tag, attrs, parent) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  },
  el: (tag, cls, text, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  },
  where: (el) => {
    const w = el.getAttribute('data-where') || '';
    const i = w.indexOf('=');
    return [decodeURIComponent(w.slice(0, i)), decodeURIComponent(w.slice(i + 1))];
  },
  row: (el, src) => {
    const d = dash.data(src || el.getAttribute('data-source'));
    if (d.status !== 'ok') return { status: d.status };
    if (el.hasAttribute('data-row')) return { status: 'ok', row: d.data[+el.getAttribute('data-row')] };
    const [k, v] = window.cz.where(el);
    return { status: 'ok', row: d.data.find((r) => String(r[k]) === v) };
  },
  statusCls: (s) => (s === 'On target' ? 'is-ok' : s === 'Improving' ? 'is-warn' : s === 'Not yet' ? 'is-bad' : ''),
  statusColor: (s) => (s === 'On target' ? 'var(--color-ok)' : s === 'Improving' ? 'var(--color-warn)' : s === 'Not yet' ? 'var(--color-bad)' : 'var(--color-fg-muted)'),
  fmtMetric: (key, v) => (v == null ? '—' : key === 'hung_per_game' ? v.toFixed(2) : /clock/.test(key) ? window.cz.mmss(v) : Math.round(v) + '%'),
  tip: (el) => { const t = document.createElement('div'); t.className = 'cz-tip'; t.hidden = true; el.appendChild(t); return t; },
  place: (el, tip, px, py) => {
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(0, px - tw / 2), Math.max(0, el.clientWidth - tw)) + 'px';
    tip.style.top = Math.max(0, py - tip.offsetHeight - 10) + 'px';
  },
  failed: (el, d, what) => {
    if (d.status === 'error' || d.status === 'missing') { el.replaceChildren(); el.textContent = what + " couldn't load."; return true; }
    if (d.status !== 'ok') { el.replaceChildren(); el.textContent = '—'; return true; }
    return false;
  },
};

dash.calc('habits_on_target', {
  title: 'Habits on target',
  inputs: ['training_metrics'],
  fn: (metrics) => metrics.filter((m) => ['hung_per_game', 'free_taken_pct', 'm1_found_pct', 'end_clock_s', 'conv_pct', 'loss_blunder_pct'].includes(m.key) && m.status === 'On target').length,
});

// ---- single values
dash.draw('cell', (el) => {
  const Z = window.cz;
  const r = Z.row(el);
  el.classList.toggle('dash-skeleton', r.status === 'loading');
  el.classList.remove('cz-pos', 'cz-neg');
  if (r.status !== 'ok' || !r.row) { el.textContent = '—'; return; }
  const v = r.row[el.getAttribute('data-field')];
  const f = el.getAttribute('data-fmt');
  if (v == null || v === '') { el.textContent = '—'; return; }
  el.textContent = f === 'int' ? Z.num(v) : f === 'sint' ? Z.sint(v) : f === 'signed' ? Z.signed(v) : f === 'pct' ? Z.pct(v) : f === 'pct0' ? Z.pct0(v) : String(v);
  if (el.getAttribute('data-tone') && typeof v === 'number') { if (v > 0) el.classList.add('cz-pos'); else if (v < 0) el.classList.add('cz-neg'); }
});

dash.draw('calc-value', (el) => {
  const d = dash.data(el.getAttribute('data-source'));
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  el.textContent = d.status === 'ok' && d.data != null ? String(d.data) : '—';
});

dash.draw('peak-switch', () => {
  const d = dash.data('rating_kpis');
  let at = false;
  if (d.status === 'ok') {
    const cur = d.data.find((r) => r.metric === 'current'), pk = d.data.find((r) => r.metric === 'peak');
    at = !!(cur && pk && cur.value >= pk.value);
  }
  document.querySelectorAll('#chip-peak').forEach((n) => { n.hidden = !at; });
  const ch = d.status === 'ok' ? d.data.find((r) => r.metric === 'change_30d') : null;
  document.querySelectorAll('#chip30').forEach((n) => {
    n.classList.toggle('is-ok', !!ch && ch.value >= 0);
    n.classList.toggle('is-bad', !!ch && ch.value < 0);
  });
  const s = dash.data('streaks');
  const w = s.status === 'ok' ? s.data.find((r) => r.key === 'win_streak') : null;
  document.querySelectorAll('#chip-wins').forEach((n) => { n.hidden = !(w && w.value >= 2); });
});

dash.draw('status', (el) => {
  const r = window.cz.row(el);
  el.classList.toggle('dash-skeleton', r.status === 'loading');
  el.classList.remove('is-ok', 'is-warn', 'is-bad');
  if (r.status !== 'ok' || !r.row) { el.textContent = '—'; return; }
  el.textContent = r.row.status;
  const c = window.cz.statusCls(r.row.status);
  if (c) el.classList.add(c);
  const card = el.closest('.cz-habit');
  if (card) { card.classList.remove('is-ok', 'is-warn', 'is-bad'); if (c) card.classList.add(c); }
});

// ---- hero: road to 1500, 1800 and 2000
const GOALS = [1500, 1800, 2000];
dash.draw('road', (el) => {
  const Z = window.cz;
  const d = dash.data('goals');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  if (Z.failed(el, d, 'The goal bar')) return;
  if (!d.data.length) { el.replaceChildren(); el.textContent = '—'; return; }
  el.replaceChildren();
  const start = d.data[0].start_rating, cur = d.data[0].current;
  const W = Math.max(280, el.clientWidth), H = 64, padL = 4, padR = 18, barY = 26, barH = 12;
  const x = (v) => padL + (Math.min(Math.max(v, start), 2000) - start) / (2000 - start) * (W - padL - padR);
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `Rating ${cur} on the road from a first rating of ${start} to 1500, 1800 and 2000` }, el);
  Z.svg('rect', { x: padL, y: barY, width: W - padL - padR, height: barH, rx: barH / 2, style: 'fill: var(--color-bg); stroke: var(--color-border-line)' }, svg);
  const fill = Z.svg('rect', { x: padL, y: barY, width: Math.max(barH, x(cur) - padL), height: barH, rx: barH / 2, style: 'fill: var(--color-ok)' }, svg);
  fill.setAttribute('class', 'cz-grow');
  GOALS.forEach((g, i) => {
    const gx = x(g);
    const reached = cur >= g;
    Z.svg('line', { x1: gx, x2: gx, y1: barY - 8, y2: barY + barH + 4, style: 'stroke: var(--color-fg); stroke-width: 1.5' }, svg);
    Z.svg('path', { d: `M${gx} ${barY - 8} l9 3.5 l-9 3.5 z`, style: `fill: ${i === 0 ? 'var(--color-warn)' : 'var(--color-fg-muted)'}` }, svg);
    const t = Z.svg('text', { x: gx, y: barY + barH + 18, 'text-anchor': 'middle', class: i === 0 ? 'cz-svgstrong' : 'cz-svgtext' }, svg);
    t.textContent = (reached ? '✓ ' : '') + g;
  });
  Z.svg('circle', { cx: x(cur), cy: barY + barH / 2, r: 9, style: 'fill: var(--color-bg); stroke: var(--color-ok); stroke-width: 3' }, svg);
  const lab = Z.svg('text', { x: x(cur), y: barY - 12, 'text-anchor': 'middle', class: 'cz-svgstrong' }, svg);
  lab.textContent = `Now: ${cur}`;
  const s0 = Z.svg('text', { x: padL, y: barY + barH + 18, class: 'cz-svgtext' }, svg);
  s0.textContent = `Start ${start}`;
});

// ---- habit track: baseline (○) → now (●), target zone in green; right is always better
dash.draw('track', (el) => {
  const Z = window.cz;
  const r = Z.row(el);
  el.classList.toggle('dash-skeleton', r.status === 'loading');
  if (r.status !== 'ok' || !r.row) { el.replaceChildren(); el.textContent = r.status === 'error' || r.status === 'missing' ? "This metric couldn't load." : '—'; return; }
  el.replaceChildren();
  const m = r.row;
  const b = m.baseline_value, n = m.current_value, t = m.target_value, low = !!m.lower_better;
  const vals = [b, t, n].filter((v) => v != null);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 1);
  lo -= span * 0.25; hi += span * 0.25;
  if (/pct/.test(m.key)) { lo = Math.max(0, lo); hi = Math.min(100, hi); }
  if (lo < 0) lo = 0;
  const W = Math.max(220, el.clientWidth), H = 58, pad = 14, y = 30;
  const x0 = (v) => pad + (v - lo) / (hi - lo) * (W - 2 * pad);
  const x = (v) => (low ? W - x0(v) : x0(v));
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${m.metric}: baseline ${m.baseline}, now ${m.current}, target ${m.target}` }, el);
  Z.svg('line', { x1: pad, x2: W - pad, y1: y, y2: y, style: 'stroke: var(--color-border-line); stroke-width: 6; stroke-linecap: round' }, svg);
  const tx = x(t);
  Z.svg('line', { x1: tx, x2: W - pad, y1: y, y2: y, style: 'stroke: var(--color-ok); stroke-opacity: .35; stroke-width: 6; stroke-linecap: round' }, svg);
  Z.svg('line', { x1: tx, x2: tx, y1: y - 9, y2: y + 9, style: 'stroke: var(--color-ok); stroke-width: 2' }, svg);
  const tl = Z.svg('text', { x: tx, y: y + 22, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg); tl.textContent = 'target';
  Z.svg('circle', { cx: x(b), cy: y, r: 6, style: 'fill: var(--color-panel); stroke: var(--color-fg-muted); stroke-width: 2' }, svg);
  const bl = Z.svg('text', { x: x(b), y: y + 22, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg); bl.textContent = 'base';
  if (n != null) {
    const c = Z.statusColor(m.status);
    const dx = x(n) - x(b);
    if (Math.abs(dx) > 14) Z.svg('path', { d: `M${x(b) + Math.sign(dx) * 8} ${y} L${x(n) - Math.sign(dx) * 9} ${y}`, style: `stroke: ${c}; stroke-width: 2.5; stroke-dasharray: 3 3` }, svg);
    Z.svg('circle', { cx: x(n), cy: y, r: 8, style: `fill: ${c}; stroke: var(--color-panel); stroke-width: 2` }, svg);
    const nl = Z.svg('text', { x: x(n), y: y - 14, 'text-anchor': 'middle', class: 'cz-svgstrong' }, svg); nl.textContent = Math.abs(dx) < 6 ? 'now = base' : 'now';
    if (Math.abs(dx) < 6) bl.textContent = '';
  } else {
    const wl = Z.svg('text', { x: W / 2, y: y - 14, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg); wl.textContent = 'now: needs 10 games after the baseline';
  }
});

// ---- habit sparkline: running value after each game since the baseline
const SPARK_MIN_GAMES = 10;
dash.draw('spark', (el) => {
  const Z = window.cz;
  const key = el.getAttribute('data-metric');
  const d = dash.data('habit_trend'), md = dash.data('training_metrics');
  el.classList.toggle('dash-skeleton', d.status === 'loading' || md.status === 'loading');
  el.replaceChildren();
  if (d.status !== 'ok' || md.status !== 'ok') { if (d.status === 'error' || md.status === 'error') el.textContent = "The trend couldn't load."; return; }
  const pts = d.data.filter((r) => r.metric_key === key);
  const games = d.data.reduce((a, r) => Math.max(a, r.game), 0);
  const m = md.data.find((r) => r.key === key);
  if (!m || games < SPARK_MIN_GAMES || pts.length < 2) { el.style.minHeight = '0px'; return; }
  el.style.minHeight = '';
  const W = Math.max(220, el.clientWidth), H = 54, padL = 4, padR = 44, top = 6, bot = 14;
  const vals = pts.map((p) => p.value).concat([m.target_value, m.baseline_value]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  const x = (g) => padL + (g - 1) / Math.max(1, games - 1) * (W - padL - padR);
  const y = (v) => top + (hi - v) / (hi - lo) * (H - top - bot);
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${m.metric}: running value over the ${games} games since the baseline` }, el);
  const yt = y(m.target_value), yb = y(m.baseline_value);
  const nudge = Math.abs(yt - yb) < 11 ? (11 - Math.abs(yt - yb)) / 2 : 0;
  [['target', yt, yt <= yb ? -nudge : nudge, 'var(--color-ok)', '3 3'], ['base', yb, yb < yt ? -nudge : nudge, 'var(--color-fg-muted)', '1 3']].forEach(([lab, yy, dy, c, dash_]) => {
    Z.svg('line', { x1: padL, x2: W - padR, y1: yy, y2: yy, style: `stroke: ${c}; stroke-dasharray: ${dash_}` }, svg);
    const t = Z.svg('text', { x: W - padR + 4, y: yy + 4 + dy, class: 'cz-svgtext' }, svg); t.textContent = lab;
  });
  const c = Z.statusColor(m.status);
  Z.svg('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.game)} ${y(p.value)}`).join(' '), style: `fill: none; stroke: ${c}; stroke-width: 2; stroke-linejoin: round` }, svg);
  const last = pts[pts.length - 1];
  Z.svg('circle', { cx: x(last.game), cy: y(last.value), r: 3.5, style: `fill: ${c}` }, svg);
  const g1 = Z.svg('text', { x: padL, y: H - 2, class: 'cz-svgtext' }, svg); g1.textContent = 'game 1';
  const g2 = Z.svg('text', { x: W - padR, y: H - 2, 'text-anchor': 'end', class: 'cz-svgtext' }, svg); g2.textContent = `game ${games}`;
  const tip = Z.tip(el);
  const show = (ev) => {
    const rect = svg.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (W / rect.width);
    let best = pts[0];
    pts.forEach((p) => { if (Math.abs(x(p.game) - sx) < Math.abs(x(best.game) - sx)) best = p; });
    tip.textContent = `After game ${best.game} (${best.date}): ${Z.fmtMetric(key, best.value)}`;
    tip.hidden = false;
    Z.place(el, tip, x(best.game) * rect.width / W, y(best.value) * rect.height / H);
  };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
});

// ---- rating curve with range buttons
window.czRange = window.czRange || 'all';
document.querySelectorAll('#rating .cz-seg button').forEach((b) => {
  b.addEventListener('click', () => {
    window.czRange = b.getAttribute('data-range');
    document.querySelectorAll('#rating .cz-seg button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    dash.draw('rating-chart');
  });
});
const MILESTONES = [500, 1000];
dash.draw('rating-chart', (el) => {
  const Z = window.cz;
  const d = dash.data('rating_1510');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  if (Z.failed(el, d, 'The rating chart')) return;
  el.replaceChildren();
  const parse = (s) => new Date(s.replace(' ', 'T'));
  const all = d.data.map((r) => ({ t: parse(r.datetime), y: +r.rating_pre, r }));
  if (!all.length) { el.textContent = '—'; return; }
  const lastT = all[all.length - 1].t;
  const days = window.czRange === 'all' ? null : +window.czRange;
  const pts = days ? all.filter((p) => p.t >= new Date(lastT - days * 864e5)) : all;
  if (pts.length < 2) { el.textContent = 'Not enough games in this range yet.'; return; }
  const W = Math.max(280, el.clientWidth), H = 280;
  const m = { top: 16, right: 14, bottom: 26, left: 40 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const ymin = Math.min(...pts.map((p) => p.y)), ymax = Math.max(...pts.map((p) => p.y));
  const showGoal = days === null || ymax > 1400;
  const lo = Math.max(0, Math.floor((ymin - 30) / 50) * 50), hi = Math.ceil((Math.max(ymax + 30, showGoal ? 1560 : 0)) / 50) * 50;
  const x = (t) => m.left + (t - t0) / Math.max(1, t1 - t0) * (W - m.left - m.right);
  const y = (v) => m.top + (hi - v) / (hi - lo) * (H - m.top - m.bottom);
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `Line chart of rapid 15+10 rating before each game, ${days ? 'last ' + days + ' days' : 'all games'}, with the 1500 goal and milestones` }, el);
  const step = (hi - lo) > 800 ? 250 : (hi - lo) > 300 ? 100 : 50;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    Z.svg('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v), style: 'stroke: var(--cds-chart-grid, var(--color-border-line))' }, svg);
    const tt = Z.svg('text', { x: m.left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'cz-svgtext' }, svg); tt.textContent = v;
  }
  const ticks = [];
  if (!days || days > 60) { const c = new Date(t0.getFullYear(), t0.getMonth() + 1, 1); while (c <= t1) { ticks.push(new Date(c)); c.setMonth(c.getMonth() + 1); } }
  else { const c = new Date(t0); c.setHours(0, 0, 0, 0); c.setDate(c.getDate() + 1); while (c <= t1) { ticks.push(new Date(c)); c.setDate(c.getDate() + (days > 20 ? 7 : 2)); } }
  const every = Math.max(1, Math.ceil(ticks.length / Math.floor(W / 70)));
  ticks.forEach((tk, i) => {
    if (i % every) return;
    const lab = Z.svg('text', { x: x(tk), y: H - 8, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg);
    lab.textContent = tk.toLocaleDateString('en-US', !days || days > 60 ? { month: 'short' } : { month: 'short', day: 'numeric' });
  });
  if (showGoal && hi >= 1500) {
    Z.svg('line', { x1: m.left, x2: W - m.right, y1: y(1500), y2: y(1500), style: 'stroke: var(--color-warn); stroke-dasharray: 5 4; stroke-width: 1.5' }, svg);
    const gl = Z.svg('text', { x: W - m.right, y: y(1500) - 6, 'text-anchor': 'end', class: 'cz-svgstrong' }, svg); gl.textContent = 'Goal 1500';
  }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.y).toFixed(1)}`).join(' ');
  Z.svg('path', { d: `${line} L${x(t1)} ${y(lo)} L${x(t0)} ${y(lo)} Z`, style: 'fill: var(--color-ok); fill-opacity: .08; stroke: none' }, svg);
  Z.svg('path', { d: line, style: 'fill: none; stroke: var(--color-ok); stroke-width: 2.2; stroke-linejoin: round' }, svg);
  MILESTONES.forEach((lv) => {
    const p = all.find((q) => q.y >= lv);
    if (!p || p.t < t0) return;
    Z.svg('circle', { cx: x(p.t), cy: y(p.y), r: 6, style: 'fill: var(--color-warn); stroke: var(--color-panel); stroke-width: 2' }, svg);
    const right = x(p.t) > W * 0.6;
    const ml = Z.svg('text', { x: right ? x(p.t) - 8 : x(p.t) + 8, y: y(p.y) - 12, 'text-anchor': right ? 'end' : 'start', class: 'cz-svgstrong' }, svg);
    ml.textContent = `${lv} reached · ${p.t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  });
  const resColor = (res) => (res === 'Win' ? 'var(--color-ok)' : res === 'Loss' ? 'var(--color-bad)' : 'var(--color-fg-muted)');
  if (pts.length <= 120) pts.forEach((p) => Z.svg('circle', { cx: x(p.t), cy: y(p.y), r: 3, style: `fill: ${resColor(p.r.result)}; stroke: var(--color-panel); stroke-width: 1` }, svg));
  const last = pts[pts.length - 1];
  Z.svg('circle', { cx: x(last.t), cy: y(last.y), r: 5, style: 'fill: var(--color-ok); stroke: var(--color-panel); stroke-width: 2' }, svg);
  const tip = Z.tip(el);
  const dot = Z.svg('circle', { r: 6, style: 'display: none; stroke: var(--color-panel); stroke-width: 2' }, svg);
  const move = (ev) => {
    const rect = svg.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (W / rect.width);
    let lo_ = 0, hi_ = pts.length - 1;
    while (hi_ - lo_ > 1) { const mid = (lo_ + hi_) >> 1; if (x(pts[mid].t) < sx) lo_ = mid; else hi_ = mid; }
    const p = Math.abs(x(pts[lo_].t) - sx) < Math.abs(x(pts[hi_].t) - sx) ? pts[lo_] : pts[hi_];
    dot.setAttribute('cx', x(p.t)); dot.setAttribute('cy', y(p.y)); dot.style.display = ''; dot.style.fill = resColor(p.r.result);
    tip.replaceChildren();
    Z.el('div', null, `${p.t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}: ${p.y} → ${p.r.rating_post}`, tip);
    Z.el('div', 'cz-tip-sub', `${p.r.result} vs a ${p.r.opp_rating}-rated opponent`, tip);
    tip.hidden = false;
    Z.place(el, tip, x(p.t) * rect.width / W, y(p.y) * rect.height / H);
  };
  const hit = Z.svg('rect', { x: m.left, y: m.top, width: W - m.left - m.right, height: H - m.top - m.bottom, style: 'fill: transparent' }, svg);
  hit.addEventListener('pointermove', move);
  hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { tip.hidden = true; dot.style.display = 'none'; });
});

// ---- board pictures from the FEN
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
window.czBoard = (fen, flip) => {
  const Z = window.cz;
  const S = 40, M = 14, svg = Z.svg('svg', { viewBox: `0 0 ${8 * S + M} ${8 * S + M}`, class: 'cz-board', role: 'img' });
  const g = Z.svg('g', { transform: `translate(${M},0)` }, svg);
  const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const dr = flip ? 7 - r : r, df = flip ? 7 - f : f;
    Z.svg('rect', { x: df * S, y: dr * S, width: S, height: S, fill: (r + f) % 2 ? '#b58863' : '#f0d9b5' }, g);
  }
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const dr = flip ? 7 - r : r, df = flip ? 7 - f : f;
      const white = ch === ch.toUpperCase();
      const t = Z.svg('text', { x: df * S + S / 2, y: dr * S + S * 0.8, 'text-anchor': 'middle', 'font-size': S * 0.86,
        style: `font-family: 'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans','Arial Unicode MS',serif; fill: ${white ? '#fff' : '#111'}; stroke: #111; stroke-width: ${white ? 1.1 : 0.4}; paint-order: stroke` }, g);
      t.textContent = GLYPH[ch.toLowerCase()] + '︎';
      f++;
    }
  });
  for (let i = 0; i < 8; i++) {
    const file = 'abcdefgh'[flip ? 7 - i : i], rank = flip ? i + 1 : 8 - i;
    const a = Z.svg('text', { x: M + i * S + S / 2, y: 8 * S + M - 3, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg); a.textContent = file;
    const b = Z.svg('text', { x: M / 2, y: i * S + S / 2 + 4, 'text-anchor': 'middle', class: 'cz-svgtext' }, svg); b.textContent = rank;
  }
  return svg;
};

// ---- compact tables
const czTable = (el, id, cols, keyCol) => {
  const Z = window.cz;
  const d = dash.data(id);
  const w = el.closest('.cz-tablewrap');
  if (w) w.classList.toggle('dash-skeleton', d.status === 'loading');
  el.replaceChildren();
  if (d.status === 'error' || d.status === 'missing') { const tr = Z.el('tr', null, null, el); const td = Z.el('td', null, "This table couldn't load.", tr); td.colSpan = cols.length; return; }
  if (d.status !== 'ok') return;
  d.data.forEach((row) => {
    const tr = Z.el('tr', null, null, el);
    tr.setAttribute('data-key', String(row[keyCol]));
    cols.forEach((c) => {
      const td = Z.el('td', c.cls || null, null, tr);
      if (c.node) { const n = c.node(row); if (n) td.appendChild(n); }
      else td.textContent = c.fmt ? c.fmt(row) : (row[c.f] == null ? '—' : String(row[c.f]));
    });
  });
};
dash.draw('experiment-body', (el) => czTable(el, 'experiment', [
  { f: 'group', fmt: (r) => ({ 'Experiment: all games since Nov 24': 'Experiment, all', 'Experiment: opponent 76+ stronger': 'Experiment, 76+ stronger', 'Before: near-equal (within 25)': 'Before, near-equal', 'Before: opponent 76+ stronger': 'Before, 76+ stronger' })[r.group] || r.group },
  { f: 'games', cls: 'cz-num' }, { f: 'wins', cls: 'cz-num' }, { f: 'losses', cls: 'cz-num' },
  { f: 'vs_expectation', cls: 'cz-num', fmt: (r) => window.cz.signed(r.vs_expectation) },
  { f: 'pts_per_game', cls: 'cz-num', fmt: (r) => window.cz.signed(r.pts_per_game) },
], 'group'));

// ---- openings: study-this switch
dash.draw('study-switch', () => {
  const d = dash.data('openings');
  const any = d.status === 'ok' && d.data.some((r) => r.flag);
  document.querySelectorAll('#study-none').forEach((n) => { n.hidden = any; });
  document.querySelectorAll('#study-some').forEach((n) => { n.hidden = !any; });
});

// ---- endings: stacked bars for wins and losses
dash.draw('endings-chart', (el) => {
  const Z = window.cz;
  const d = dash.data('endings');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  if (Z.failed(el, d, 'The endings chart')) return;
  el.replaceChildren();
  const kinds = ['Checkmate', 'Resignation', 'Timeout', 'Abandoned'];
  const colors = ['var(--color-fg)', 'var(--color-fg-muted)', 'var(--color-warn)', 'var(--color-border-line)'];
  const W = Math.max(260, el.clientWidth), bh = 22, left = 54, top = 30;
  const H = top + 2 * (bh + 12);
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'How wins and losses end: checkmate, resignation, timeout or abandonment' }, el);
  let lx = 0;
  kinds.forEach((k, i) => {
    Z.svg('rect', { x: lx, y: 4, width: 10, height: 10, rx: 2, style: `fill: ${colors[i]}` }, svg);
    const t = Z.svg('text', { x: lx + 14, y: 13, class: 'cz-svgtext' }, svg); t.textContent = k;
    lx += 14 + k.length * 6.2 + 12;
  });
  const tip = Z.tip(el);
  ['Wins', 'Losses'].forEach((g, gi) => {
    const yy = top + gi * (bh + 12);
    const total = d.data.filter((r) => r.result === g).reduce((a, r) => a + r.games, 0);
    const gl = Z.svg('text', { x: 0, y: yy + bh / 2 + 4, class: 'cz-svgtext' }, svg); gl.textContent = g;
    let acc = 0;
    kinds.forEach((k, i) => {
      const r = d.data.find((z) => z.result === g && z.ending === k);
      if (!r || !r.share_pct) return;
      const x0 = left + acc / 100 * (W - left), x1 = left + (acc + r.share_pct) / 100 * (W - left);
      acc += r.share_pct;
      const seg = Z.svg('rect', { x: x0, y: yy, width: Math.max(1, x1 - x0), height: bh, style: `fill: ${colors[i]}` }, svg);
      if (x1 - x0 > 36) { const t = Z.svg('text', { x: (x0 + x1) / 2, y: yy + bh / 2 + 4, 'text-anchor': 'middle', style: `fill: ${i < 2 ? 'var(--color-bg)' : 'var(--color-fg)'}; font-size: 11px` }, svg); t.textContent = Math.round(r.share_pct) + '%'; }
      const show = () => {
        tip.replaceChildren();
        Z.el('div', null, `${g}: ${k}`, tip);
        Z.el('div', 'cz-tip-sub', `${r.games} of ${total} games (${Z.pct(r.share_pct)})`, tip);
        tip.hidden = false;
        const sc = el.clientWidth / W;
        Z.place(el, tip, ((x0 + x1) / 2) * sc, yy * sc);
      };
      seg.addEventListener('pointerenter', show); seg.addEventListener('pointerdown', show); seg.addEventListener('pointerleave', () => { tip.hidden = true; });
    });
  });
});

// ---- last game and game of the week
const czDate = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const czFirst = (id) => { const d = dash.data(id); return { status: d.status, row: d.status === 'ok' ? d.data[0] : null }; };
const czBoardDraw = (id) => (el) => {
  const r = czFirst(id);
  el.classList.toggle('dash-skeleton', r.status === 'loading');
  el.replaceChildren();
  if (!r.row || !r.row.final_fen) return;
  const b = window.czBoard(r.row.final_fen + ' w', r.row.color === 'Black');
  b.setAttribute('aria-label', `Final position of the game vs ${r.row.opponent}, ${r.row.color} at the bottom`);
  el.appendChild(b);
};
dash.draw('lg-board', czBoardDraw('last_game'));
dash.draw('gotw-board', czBoardDraw('game_of_week'));
dash.draw('lg-date', (el) => { const r = czFirst('last_game'); el.textContent = r.row ? czDate(r.row.date) : '—'; });
dash.draw('gotw-date', (el) => { const r = czFirst('game_of_week'); el.textContent = r.row ? czDate(r.row.date) : '—'; });
dash.draw('lg-result', (el) => {
  const r = czFirst('last_game');
  el.replaceChildren();
  if (!r.row) return;
  const c = window.cz.el('span', 'cz-res ' + (r.row.result === 'Win' ? 'is-win' : r.row.result === 'Loss' ? 'is-loss' : 'is-draw'), `${r.row.result} ${window.cz.sint(r.row.delta)}`, el);
  c.title = `${r.row.my_rating} → ${r.row.rating_after}`;
});
dash.draw('lg-checks', (el) => {
  const Z = window.cz;
  const d = dash.data('last_game_checks');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  el.replaceChildren();
  if (d.status !== 'ok') { if (d.status === 'error') el.textContent = "The checks couldn't load."; return; }
  d.data.forEach((c) => {
    const li = Z.el('li', null, null, el);
    li.setAttribute('data-key', c.key);
    Z.el('span', 'cz-dot' + (c.tone === 'ok' ? ' is-ok' : c.tone === 'bad' ? ' is-bad' : c.tone === 'warn' ? ' is-warn' : ''), c.tone === 'ok' ? '✓' : c.tone === 'bad' ? '✗' : c.tone === 'warn' ? '!' : '–', li);
    Z.el('span', null, c.label + (c.note ? ` (${c.note})` : ''), li);
    Z.el('span', 'cz-v', c.value, li);
  });
});
const czTags = (id) => (el) => {
  const Z = window.cz;
  const r = czFirst(id);
  el.replaceChildren();
  if (!r.row) return;
  const u = Z.safeLink(r.row.link);
  if (u) { const g = Z.el('a', 'cz-tag', 'Open game on chess.com ↗', el); g.href = u; g.target = '_blank'; g.rel = 'noopener noreferrer'; }
};
dash.draw('lg-tags', czTags('last_game'));
dash.draw('gotw-tags', czTags('game_of_week'));
dash.draw('gotw-reasons', (el) => {
  const Z = window.cz;
  const r = czFirst('game_of_week');
  el.classList.toggle('dash-skeleton', r.status === 'loading');
  el.replaceChildren();
  if (!r.row) { if (r.status === 'ok') Z.el('li', null, 'No 15+10 games in the last 7 days.', el); return; }
  let reasons = r.row.reasons || [];
  if (typeof reasons === 'string') { try { reasons = JSON.parse(reasons); } catch (e) { reasons = [reasons]; } }
  reasons.forEach((t) => { const li = Z.el('li', null, null, el); Z.el('span', 'cz-dot is-ok', '✓', li); Z.el('span', null, t, li); });
});

// ---- repertoire bars, per color
dash.draw('rep-bars', (el) => {
  const Z = window.cz;
  const color = el.getAttribute('data-color');
  const d = dash.data('openings');
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  if (Z.failed(el, d, 'The openings')) return;
  el.replaceChildren();
  const rows = d.data.filter((r) => r.color === color && r.games >= 5);
  if (!rows.length) { el.textContent = 'No line has 5 or more games yet.'; return; }
  const W = Math.max(240, el.clientWidth), bh = 12, rowH = 32;
  const H = rows.length * rowH + 4;
  const ext = Math.max(10, ...d.data.filter((r) => r.games >= 5).map((r) => Math.abs(r.vs_expectation)));
  const mid = W * 0.5, half = W * 0.5 - 46;
  const x = (v) => mid + v / ext * half;
  const svg = Z.svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${color} opening lines: score versus Elo expectation` }, el);
  Z.svg('line', { x1: mid, x2: mid, y1: 12, y2: H, style: 'stroke: var(--color-border-line)' }, svg);
  const tip = Z.tip(el);
  rows.forEach((r, i) => {
    const yy = i * rowH;
    const lab = Z.svg('text', { x: 0, y: yy + 10, class: r.flag ? 'cz-svgstrong' : 'cz-svgtext' }, svg);
    lab.textContent = `${r.line} · ${r.games} games${r.flag ? ' · study this' : ''}`;
    if (r.flag) lab.style.fill = 'var(--color-bad)';
    const v = r.vs_expectation;
    const fill = r.flag ? 'var(--color-bad)' : v >= 0 ? 'var(--color-ok)' : 'var(--cds-chart-muted, var(--color-fg-muted))';
    const bar = Z.svg('rect', { x: Math.min(mid, x(v)), y: yy + 15, width: Math.max(2, Math.abs(x(v) - mid)), height: bh, rx: 3, style: `fill: ${fill}` }, svg);
    const vl = Z.svg('text', { x: v >= 0 ? x(v) + 4 : x(v) - 4, y: yy + 25, 'text-anchor': v >= 0 ? 'start' : 'end', class: 'cz-svgstrong' }, svg);
    vl.textContent = Z.signed(v);
    const show = () => {
      tip.replaceChildren();
      Z.el('div', null, `${r.color}: ${r.line}`, tip);
      Z.el('div', 'cz-tip-sub', `${r.games} games · ${r.wins}-${r.draws}-${r.losses} · score ${Z.pct(r.score_pct)} vs ${Z.pct(r.expected_pct)} expected`, tip);
      tip.hidden = false;
      const sc = el.clientWidth / W;
      Z.place(el, tip, x(v) * sc, (yy + 12) * sc);
    };
    bar.addEventListener('pointerenter', show); bar.addEventListener('pointerdown', show); bar.addEventListener('pointerleave', () => { tip.hidden = true; });
  });
});

// ---- best wins, as small cards
const czGameCards = (id, badge, sub) => (el) => {
  const Z = window.cz;
  const d = dash.data(id);
  el.classList.toggle('dash-skeleton', d.status === 'loading');
  if (Z.failed(el, d, 'These games')) return;
  el.replaceChildren();
  d.data.forEach((r) => {
    const u = Z.safeLink(r.link);
    const card = Z.el(u ? 'a' : 'div', 'cz-gcard', null, el);
    if (u) { card.href = u; card.target = '_blank'; card.rel = 'noopener noreferrer'; card.style.textDecoration = 'none'; }
    card.setAttribute('data-key', r.key);
    const [txt, bg] = badge(r);
    const b = Z.el('span', 'cz-badge', txt, card); b.style.background = bg;
    const main = Z.el('div', 'cz-gmain', null, card);
    Z.el('div', null, `vs ${r.opponent} (${r.opp_rating})`, main).style.fontWeight = '600';
    Z.el('div', 'cz-muted', sub(r), main);
    if (u) Z.el('span', 'cz-muted', '↗', card);
  });
};
dash.draw('best-cards', czGameCards('best_games', (r) => [window.cz.sint(r.rating_gap), 'var(--color-ok)'],
  (r) => `${new Date(r.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} · ${r.color} · ${r.opening}`));
