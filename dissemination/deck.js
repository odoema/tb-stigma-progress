(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const stage = $('#stage'), slides = $$('.slide');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STATIC = /[?&]static\b/.test(location.search);           // used by the PDF/PPTX renderer
const GCOL = {pwtb: '#B3001B', fam: '#D9A300', com: '#2B2B2B', hw: '#3E6A8A'};
const GLAB = {pwtb: 'People with TB', fam: 'Family members', com: 'Community residents', hw: 'Health care workers'};
let D = null, N = null, cur = 0, step = 0;
const fmtN = d3 => v => (v == null ? '—' : Math.round(v).toLocaleString('en-GB'));
const pct = v => (v == null ? '—' : (v < 1 && v > 0 ? v.toFixed(1) : Math.round(v)) + '%');
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

/* ---------- scaling ---------- */
function fit() {
  document.body.classList.toggle('fs', !!document.fullscreenElement);
  const vp = document.getElementById('viewport').getBoundingClientRect();
  const s = Math.min(vp.width / 1600, vp.height / 900);
  stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit); fit();
let idleT; addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 2500); });

/* ---------- data binding ---------- */
function bind(root) {
  $$('[data-v]', root).forEach(el => {
    const p = el.dataset.v, f = el.dataset.f || 'pct';
    let v = p === 'total' ? Object.values(N.n).reduce((a, b) => a + b, 0) : get(N, p);
    if (v && typeof v === 'object' && 'pct' in v) v = v.pct;
    el.textContent = f === 'n' ? Math.round(v).toLocaleString('en-GB') : f === 'raw' ? (+v).toFixed(0) : pct(v);
  });
}


/* ---------- "where stigma happens": details for one card ---------- */
const BYLAB = {sub: 'Region', gender: 'Sex', age_t: 'Age', res: 'Residence', level: 'Facility level', hiv: 'HIV status', tsince: 'Time since treatment outcome'};
function whereDetail(p, d, st, pl) {
  const X = D.national.places_drill, c = X.pwtb[d[0]][p[0]], F = X.fam && X.fam[d[0]] && X.fam[d[0]][p[0]];
  const pc = o => o.n ? o.k / o.n * 100 : null, r0 = v => Math.round(v) + '%';
  closeWhere();
  const ov = document.createElement('div'); ov.id = 'wdet'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', `${p[1]}, ${d[1]}`);
  const card = document.createElement('div'); card.className = 'wcard'; ov.appendChild(card);
  const v = pc(c), place = p[1].toLowerCase(), stage = d[1].toLowerCase();
  const ci = c.lo != null && c.hi != null ? `95% CI ${r0(c.lo * 100)}–${r0(c.hi * 100)}` : '';
  const fam = F && F.n >= 10 ? `<div class="wfam"><b>${r0(pc(F))}</b> of family members who felt stigmatised named ${place} at this stage too (${F.k} of ${F.n}).</div>` : '';
  card.innerHTML = `<button class="wx" aria-label="Close">×</button>
   <div class="kicker">${p[1]} · ${d[1]}</div>
   <div class="wtop"><div class="wbig">${r0(v)}</div><div class="wsum"><b>${c.k} of ${c.n}</b> people with TB who felt stigmatised said they felt it <b>${p[0] === 'c1' ? 'at a health facility' : p[0] === 'c2' ? 'in the community' : p[0] === 'c3' ? 'at home' : 'at work'}</b> when <b>${stage}</b>.<div class="wci">${ci}${ci ? ' · ' : ''}allows for clustering by TB unit</div>${fam}</div></div>
   <div class="wgrid"><div><h4>This place across the care journey</h4><svg class="wj" viewBox="0 0 560 250"></svg>
     <h4>All places at this stage</h4><svg class="wp" viewBox="0 0 560 190"></svg></div>
     <div><h4>Who reported it</h4><div class="wtabs"></div><svg class="wb" viewBox="0 0 640 520"></svg><div class="wnote">Share of each group naming ${place} at this stage. Groups with fewer than 10 people are not shown.</div></div></div>`;
  $('#stage').appendChild(ov);
  card.querySelector('.wx').onclick = closeWhere; ov.onclick = e => { if (e.target === ov) closeWhere(); };
  // journey: same place, all stages
  const J = st.map(s2 => [s2, pc(X.pwtb[s2[0]][p[0]])]);
  const jx = d3.scaleBand().domain(st.map(s2 => s2[0])).range([10, 550]).padding(.18), jy = d3.scaleLinear().domain([0, 70]).range([200, 10]);
  const jg = d3.select(card).select('.wj').selectAll('g').data(J).join('g').attr('transform', q => `translate(${jx(q[0][0])},0)`);
  jg.append('rect').attr('width', jx.bandwidth()).attr('y', q => jy(q[1])).attr('height', q => 200 - jy(q[1])).attr('rx', 6).attr('fill', q => q[0][0] === d[0] ? '#E8A400' : '#CFC8B8');
  jg.append('text').attr('x', jx.bandwidth() / 2).attr('y', q => jy(q[1]) - 8).attr('text-anchor', 'middle').attr('font-size', 17).attr('font-weight', q => q[0][0] === d[0] ? 800 : 500).attr('fill', '#141414').text(q => r0(q[1]));
  jg.append('foreignObject').attr('y', 206).attr('x', -6).attr('width', jx.bandwidth() + 12).attr('height', 44)
    .html(q => `<div xmlns="http://www.w3.org/1999/xhtml" style="font-size:12.5px;line-height:1.15;text-align:center;color:${q[0][0] === d[0] ? '#B3001B' : '#4a4a4a'}">${q[0][1]}</div>`);
  jg.style('cursor', 'pointer').on('click', (e, q) => whereDetail(p, q[0], st, pl));
  // places at this stage
  const P2 = pl.map(q => [q, pc(X.pwtb[d[0]][q[0]])]);
  const px = d3.scaleLinear().domain([0, 70]).range([0, 330]);
  const pg = d3.select(card).select('.wp').selectAll('g').data(P2).join('g').attr('transform', (q, i) => `translate(0,${8 + i * 44})`).style('cursor', 'pointer').on('click', (e, q) => whereDetail(q[0], d, st, pl));
  pg.append('text').attr('x', 160).attr('y', 18).attr('text-anchor', 'end').attr('font-size', 18).attr('fill', q => q[0][0] === p[0] ? '#B3001B' : '#262626').attr('font-weight', q => q[0][0] === p[0] ? 800 : 500).text(q => q[0][1]);
  pg.append('rect').attr('x', 176).attr('y', 2).attr('height', 26).attr('rx', 5).attr('width', q => px(q[1])).attr('fill', q => q[0][0] === p[0] ? '#E8A400' : '#CFC8B8');
  pg.append('text').attr('x', q => 184 + px(q[1])).attr('y', 21).attr('font-size', 17).attr('fill', '#141414').text(q => r0(q[1]));
  // subgroup tabs
  const keys = Object.keys(c.by).filter(k => BYLAB[k]);
  const tabs = d3.select(card).select('.wtabs').selectAll('button').data(keys).join('button').text(k => BYLAB[k]);
  const draw = k => {
    tabs.classed('on', q => q === k);
    const rows = Object.entries(c.by[k]).filter(([l, o]) => o.n > 0).map(([l, o]) => ({l, n: o.n, k: o.k, v: o.n >= 10 ? pc(o) : null}));
    if (k === 'sub') rows.sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
    const rh = Math.min(44, 440 / Math.max(rows.length, 1)), sx = d3.scaleLinear().domain([0, 100]).range([0, 300]);
    const svg = d3.select(card).select('.wb'); svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 640 450`).attr('preserveAspectRatio', 'xMinYMin meet');
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (q, i) => `translate(0,${4 + i * rh})`);
    const fs = Math.max(13, Math.min(18, rh * .45));
    g.append('text').attr('x', 230).attr('y', rh / 2).attr('dy', '.35em').attr('text-anchor', 'end').attr('font-size', fs).attr('fill', '#262626').text(q => q.l.length > 30 ? q.l.slice(0, 29) + '…' : q.l).append('title').text(q => q.l);
    g.append('rect').attr('x', 244).attr('y', rh * .18).attr('height', rh * .64).attr('width', 300).attr('rx', 4).attr('fill', 'rgba(0,0,0,.05)');
    g.append('rect').attr('x', 244).attr('y', rh * .18).attr('height', rh * .64).attr('rx', 4).attr('fill', '#E8A400').attr('width', 0)
      .transition().duration(RM || STATIC ? 0 : 500).attr('width', q => q.v == null ? 0 : sx(q.v));
    g.append('text').attr('x', 554).attr('y', rh / 2).attr('dy', '.35em').attr('font-size', fs).attr('fill', '#141414').attr('font-weight', 700)
      .text(q => q.v == null ? '—' : r0(q.v));
    g.append('text').attr('x', 600).attr('y', rh / 2).attr('dy', '.35em').attr('font-size', fs - 2).attr('fill', '#6e6e6e').text(q => q.v == null ? `n=${q.n}` : `${q.k}/${q.n}`);
  };
  tabs.on('click', (e, k) => { e.stopPropagation(); draw(k); });
  draw(keys[0]);
  card.querySelector('.wx').focus();
}
function closeWhere() { const o = $('#wdet'); if (o) o.remove(); }

/* ---------- navigation with morph ---------- */
function frags(s) { return $$('.f', s); }
function go(n, st = 0, instant = false) {
  closeWhere(); if (window.__pop) window.__pop.close();
  n = Math.max(0, Math.min(slides.length - 1, n));
  const from = slides[cur], to = slides[n];
  if (n !== cur) {
    const fromRects = {};
    $$('[data-m]', from).forEach(e => fromRects[e.dataset.m] = e.getBoundingClientRect());
    slides.forEach(s => s.classList.remove('active', 'leaving'));
    to.getAnimations().forEach(a => a.cancel()); to.classList.add('active');
    const fl = frags(to);
    if (STATIC || instant || RM || st >= fl.length) fl.forEach(f => { f.style.transitionDelay = ''; f.classList.add('in'); });
    else { fl.forEach(f => f.classList.remove('in')); void to.offsetWidth; fl.forEach((f, i) => { f.style.transitionDelay = (120 + Math.min(i, 8) * 70) + 'ms'; f.classList.add('in'); }); }
    if (!instant && !RM && !STATIC) {
      from.classList.add('leaving');
      const fa = from.animate([{opacity: 1}, {opacity: 0}], {duration: 240, easing: 'ease-out', fill: 'forwards'}); fa.onfinish = () => { from.classList.remove('leaving'); fa.cancel(); };
      const scale = stage.getBoundingClientRect().width / 1600;
      $$('[data-m]', to).forEach(e => {
        const a = fromRects[e.dataset.m]; if (!a) return;
        const b = e.getBoundingClientRect();
        const dx = (a.left - b.left) / scale, dy = (a.top - b.top) / scale, sx = a.width / b.width, sy = a.height / b.height;
        e.animate([{transformOrigin: 'top left', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`}, {transformOrigin: 'top left', transform: 'none'}],
          {duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)'});
      });
      $$('[data-m]', from).forEach(e => { if (!$(`[data-m="${e.dataset.m}"]`, to)) return; e.style.opacity = 0; setTimeout(() => e.style.opacity = '', 260); });
      const others = $$(':scope > *:not([data-m]):not(.bgfx)', to).filter(e => !e.querySelector('[data-m]') && !e.classList.contains('f') && !e.querySelector('.f'));
      others.forEach((e, i) => e.animate([{opacity: 0, transform: 'translateY(24px)'}, {opacity: 1, transform: 'none'}], {duration: 420, delay: 60 + Math.min(i, 5) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'}));
    }
    cur = n; render(to); step = frags(to).length;
  }
  update();
}
function next() {
  const fs = frags(slides[cur]);
  while (step < fs.length && fs[step].classList.contains('in')) step++;   // skip parts already showing (charts add theirs after entry)
  if (step < fs.length) { fs[step].classList.add('in'); step++; update(); }
  else go(cur + 1);
}
function prev() {
  if (cur > 0) { const n = cur - 1; go(n, frags(slides[n]).length); }
}
function update() {
  $('#bar i').style.width = ((cur + 1) / slides.length * 100) + '%';
  $('#count').textContent = `${cur + 1} / ${slides.length} · ${slides[cur].dataset.chapter || ''}`;
  try { history.replaceState(null, '', '#' + (cur + 1)); } catch (e) { /* sandboxed preview: address can't change */ }
  const nt = $('.notes', slides[cur]); $('#notes').textContent = nt ? nt.textContent.trim() : '';
  $$('#ovgrid .th').forEach((t, i) => t.classList.toggle('cur', i === cur));
  const sl = slides[cur], st = $('#stage');
  st.classList.toggle('cover', sl.dataset.kind === 'cover');
  st.classList.toggle('divider', sl.dataset.kind === 'divider');
  st.classList.toggle('mapon', sl.dataset.render === 'map');
  st.classList.toggle('split', sl.dataset.kind === 'split');
  const pg = $('#mfpg'), ch = $('#mfch');
  if (pg) pg.textContent = cur + 1;
  if (ch) ch.textContent = sl.dataset.chapter || '';
}
function ov(open) {
  const o = $('#overview'); o.classList.toggle('open', open ?? !o.classList.contains('open'));
}
function buildOverview() {
  const g = $('#ovgrid');
  slides.forEach((s, i) => {
    const t = document.createElement('div'); t.className = 'th'; t.tabIndex = 0;
    t.innerHTML = `<span>${i + 1} · ${s.dataset.chapter || ''}</span><b></b>`; t.querySelector('b').textContent = s.dataset.title || '';
    t.onclick = () => { ov(false); go(i, 0); }; t.onkeydown = e => { if (e.key === 'Enter') t.onclick(); };
    g.appendChild(t);
  });
}
const mapIdx = () => slides.findIndex(s => s.dataset.render === 'map');
document.addEventListener('keydown', e => {
  if(document.querySelector('#indicatorGuide[open]') || e.target.closest('[data-guide]')) return; if (e.target.matches('input,select,textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
  if ($('#wdet')) { if (e.key === 'Escape') closeWhere(); return; }
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1);
  else if (k === 'o' || k === 'O') ov(); else if (k === 'Escape') { ov(false); $('#help').classList.remove('open'); $('#menu').classList.remove('open'); }
  else if (k === 'n' || k === 'N') $('#notes').classList.toggle('open');
  else if (k === 'm' || k === 'M') go(mapIdx());
  else if (k === 'f' || k === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {}); else document.exitFullscreen?.(); }
  else if (k === '?') $('#help').classList.toggle('open');
});
let tx = null;
stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, {passive: true});
stage.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 60 && !e.target.closest('#mapwrap')) (dx < 0 ? next : prev)(); tx = null; });
$('#bPrev').onclick = prev; $('#bNext').onclick = next; $('#bOv').onclick = () => ov(); $('#bNotes').onclick = () => $('#notes').classList.toggle('open');
$('#bMap').onclick = () => go(mapIdx()); $('#bHelp').onclick = () => $('#help').classList.toggle('open');
$('#bDl').onclick = e => { e.stopPropagation(); $('#menu').classList.toggle('open'); };
document.addEventListener('click', e => { if (!e.target.closest('#menu')) $('#menu').classList.remove('open'); });
$('#help').onclick = () => $('#help').classList.remove('open');

/* ---------- helpers for charts ---------- */
function T(sel, ms) {
  if (!(RM || STATIC)) {
    const t = sel.transition().duration(Math.round((ms || 900) * .6)).ease(d3.easeCubicOut), od = t.delay;
    t.delay = function (f) { return od.call(this, typeof f === 'function' ? function (d, i, n) { return Math.min(700, f.call(this, d, i, n) * .45); } : Math.min(700, f * .45)); };
    return t;
  }
  const w = {delay: () => w, duration: () => w, ease: () => w,
    attr(n, v) { sel.attr(n, v); return w; }, style(n, v) { sel.style(n, v); return w; },
    tween(n, f) { sel.each(function (d, i) { const g = f.call(this, d, i); if (g) g.call(this, 1); }); return w; }};
  return w;
}
function countUp(el, to, dur = 1400) {
  if (RM || STATIC) { el.textContent = Math.round(to).toLocaleString('en-GB'); return; }
  const t0 = performance.now();
  (function f(t) { const k = Math.min(1, (t - t0) / dur), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = Math.round(v).toLocaleString('en-GB'); if (k < 1) requestAnimationFrame(f); })(t0);
}
function hbars(svg, rows, o = {}) {
  // rows: {label, v, lo, hi, n, color, sub}
  const W = +svg.attr('viewBox').split(' ')[2], H = +svg.attr('viewBox').split(' ')[3];
  const L = o.left ?? 330, R = 90, top = o.top ?? 10, rh = Math.min(o.rh ?? 54, (H - top - 30) / rows.length);
  const x = d3.scaleLinear().domain([0, o.max ?? 100]).range([L, W - R]);
  svg.selectAll('*').remove();
  svg.append('g').selectAll('line').data(d3.range(0, (o.max ?? 100) + 1, o.tick ?? 20)).join('line')
    .attr('x1', d => x(d)).attr('x2', d => x(d)).attr('y1', top).attr('y2', top + rows.length * rh).attr('stroke', 'rgba(0,0,0,.07)');
  const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${top + i * rh})`);
  g.append('text').attr('x', L - 16).attr('y', rh / 2).attr('dy', '.35em').attr('text-anchor', 'end').attr('fill', '#262626').attr('font-size', o.fs ?? 19).text(d => d.label);
  if (rows.some(r => r.sub)) g.append('text').attr('x', L - 16).attr('y', rh / 2 + 19).attr('dy', '.35em').attr('text-anchor', 'end').attr('fill', '#6e6e6e').attr('font-size', 13).text(d => d.sub || '');
  g.append('rect').attr('x', L).attr('y', rh * .2).attr('height', rh * .6).attr('rx', 6).attr('width', x(o.max ?? 100) - L).attr('fill', 'rgba(0,0,0,.05)');
  const bar = g.append('rect').attr('x', L).attr('y', rh * .2).attr('height', rh * .6).attr('rx', 6).attr('fill', d => d.color || '#E8A400').attr('width', 0);
  T(bar, 1000).delay((d, i) => i * 70).attr('width', d => x(d.v) - L);
  const ci = g.filter(d => d.lo != null).append('g').attr('opacity', 0);
  ci.append('line').attr('x1', d => x(d.lo)).attr('x2', d => x(d.hi)).attr('y1', rh / 2).attr('y2', rh / 2).attr('stroke', '#141414').attr('stroke-width', 2.5);
  ci.append('line').attr('x1', d => x(d.lo)).attr('x2', d => x(d.lo)).attr('y1', rh * .34).attr('y2', rh * .66).attr('stroke', '#141414').attr('stroke-width', 2.5);
  ci.append('line').attr('x1', d => x(d.hi)).attr('x2', d => x(d.hi)).attr('y1', rh * .34).attr('y2', rh * .66).attr('stroke', '#141414').attr('stroke-width', 2.5);
  T(ci, 500).delay(900).attr('opacity', .75);
  const lab = g.append('text').attr('y', rh / 2).attr('dy', '.35em').attr('font-weight', 800).attr('font-size', o.vfs ?? 22).attr('fill', '#141414').attr('x', L + 8).text('0%');
  T(lab, 1000).delay((d, i) => i * 70).attr('x', d => Math.max(x(d.v), x(d.hi ?? d.v)) + 12)
    .tween('text', function (d) { const i = d3.interpolate(0, d.v); return t => { this.textContent = Math.round(i(t)) + '%'; }; });
  if (o.ntext) g.append('text').attr('x', W - 6).attr('y', rh / 2).attr('dy', '.35em').attr('text-anchor', 'end').attr('fill', '#6e6e6e').attr('font-size', 13).text(d => d.n || '');
  return {x, rh, top};
}
const it = (o) => ({v: o.pct, lo: o.lo, hi: o.hi, n: o.n ? `${o.yes.toLocaleString('en-GB')} of ${o.n.toLocaleString('en-GB')}` : ''});

/* ---------- renderers ---------- */
let TOPO = null;
const R = {
  title(s, id = '#titlemap') {
    const svg = d3.select(id); if (!TOPO) return; svg.selectAll('*').remove();
    const fc = topojson.feature(TOPO, TOPO.objects.districts);
    const proj = d3.geoMercator().fitExtent([[880, 60], [1560, 860]], fc), path = d3.geoPath(proj);
    const g = svg.append('g');
    const p = g.selectAll('path').data(fc.features).join('path').attr('d', path).attr('fill', 'rgba(0,0,0,.03)').attr('stroke', 'rgba(0,0,0,.18)').attr('stroke-width', .6);
    if (!RM && !STATIC) p.attr('opacity', 0).transition().duration(900).delay((d, i) => i * 6).attr('opacity', 1);
    const us = Object.entries(D.units).filter(([, u]) => u.lat != null);
    const c = g.selectAll('circle').data(us).join('circle').attr('cx', d => proj([d[1].lon, d[1].lat])[0]).attr('cy', d => proj([d[1].lon, d[1].lat])[1]).attr('fill', '#E8A400').attr('r', 0).attr('opacity', .9);
    T(c, 700).delay((d, i) => 600 + i * 9).attr('r', 4.5);
  },
  title2(s) { R.title(s, '#endmap'); },
  glance(s) {
    $$('[data-count]', s).forEach(el => countUp(el, N.n[el.dataset.count]));
    const bar = (id, parts) => { const el = $(id, s); if (!el) return; const tot = parts.reduce((a, p) => a + p[1], 0);
      el.innerHTML = parts.map(([l, v, c]) => `<div style="flex:${v} 1 0;background:${c}" title="${l}: ${v.toLocaleString('en-GB')}"><b>${v.toLocaleString('en-GB')}</b><span>${l}</span></div>`).join(''); };
    bar('#gbSurvey', [['people with TB', N.n.pwtb, GCOL.pwtb], ['family members', N.n.fam, GCOL.fam], ['community residents', N.n.com, GCOL.com], ['health workers', N.n.hw, GCOL.hw]]);
    bar('#gbRec', [['FGDs', 257, '#000'], ['IDIs', 142, '#d90000'], ['KIIs', 108, '#c99a00'], ['costing', 139, '#8a8478']]);
  },
  wheel(s) {
    const g = d3.select('#wseg'); g.selectAll('*').remove();
    const cols = ['#000', '#d90000', '#c99a00', '#000', '#d90000', '#c99a00'], order = [2, 1, 0, 3, 4, 5];
    const arc = d3.arc().innerRadius(96).outerRadius(190).padAngle(.03).cornerRadius(6);
    const pie = d3.pie().value(1).sort(null).startAngle(-Math.PI).endAngle(Math.PI)(d3.range(6));
    pie.forEach((d, k) => { const i = order[k];
      const p = g.append('path').attr('d', arc(d)).attr('fill', cols[i]);
      const c = arc.centroid(d); g.append('text').attr('x', c[0]).attr('y', c[1] + 14).attr('text-anchor', 'middle').attr('font-size', 44).attr('font-weight', 900).attr('fill', cols[i] === '#c99a00' ? '#000' : (cols[i] === '#000' ? '#fcdc04' : '#fff')).text(i + 1);
      if (!RM && !STATIC) p.attr('opacity', 0).transition().delay(80 + k * 70).duration(300).attr('opacity', 1); });
  },
  methods(s) {
    const svg = d3.select('#methodsvg'); svg.selectAll('*').remove();
    const nodes = [
      {x: 40, y: 220, w: 270, h: 120, t: '112 TB units', s: '15 MoH regions, by notifications', c: '#E8A400'},
      {x: 430, y: 20, w: 330, h: 92, t: 'People with TB', s: '12 per unit · TB register lists', c: GCOL.pwtb},
      {x: 430, y: 130, w: 330, h: 92, t: 'Family members', s: '12 per unit · one per person with TB', c: GCOL.fam},
      {x: 430, y: 240, w: 330, h: 92, t: 'Community residents', s: '35 households per unit · Kish selection', c: GCOL.com},
      {x: 430, y: 350, w: 330, h: 92, t: 'Health care workers', s: '5 per unit · TB service staff', c: GCOL.hw},
      {x: 430, y: 460, w: 330, h: 92, t: 'KIIs · IDIs · FGDs', s: '1 KII, 2 IDIs, 3 FGDs per unit', c: '#6A4C93'},
      {x: 880, y: 130, w: 260, h: 120, t: 'Stigma scales', s: 'Stop TB Partnership, by group', c: '#8A8478'},
      {x: 880, y: 290, w: 260, h: 120, t: 'Uganda modules', s: 'cascade, acts, knowledge', c: '#8A8478'},
      {x: 1200, y: 130, w: 200, h: 120, t: 'Findings', s: 'Objectives 1 and 2', c: '#E8A400'},
      {x: 1200, y: 290, w: 200, h: 120, t: 'Costed plan', s: 'Objective 3, 2027–2031', c: '#E8A400'}];
    const links = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [2, 6], [3, 6], [4, 6], [1, 7], [3, 7], [4, 7], [6, 8], [7, 8], [5, 8], [5, 9], [8, 9]];
    const lk = svg.append('g').selectAll('path').data(links).join('path').attr('fill', 'none').attr('stroke', 'rgba(0,0,0,.25)').attr('stroke-width', 2)
      .attr('d', ([a, b]) => { const A = nodes[a], B = nodes[b]; const x1 = A.x + A.w, y1 = A.y + A.h / 2, x2 = B.x, y2 = B.y + B.h / 2; return `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`; });
    if (!RM && !STATIC) lk.each(function (d, i) { const L = this.getTotalLength(); d3.select(this).attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().delay(300 + i * 60).duration(800).attr('stroke-dashoffset', 0); });
    const g = svg.append('g').selectAll('g').data(nodes).join('g').attr('transform', d => `translate(${d.x},${d.y})`);
    g.append('rect').attr('width', d => d.w).attr('height', d => d.h).attr('rx', 16).attr('fill', '#FAF8F3').attr('stroke', d => d.c).attr('stroke-opacity', .7);
    g.append('text').attr('x', 18).attr('y', 38).attr('fill', d => d.c).attr('font-size', 22).attr('font-weight', 800).text(d => d.t);
    g.append('text').attr('x', 18).attr('y', 68).attr('fill', '#4a4a4a').attr('font-size', 15).text(d => d.s);
    if (!RM && !STATIC) g.attr('opacity', 0).transition().delay((d, i) => i * 70).duration(600).attr('opacity', 1);
  },
  fieldwork(s) {
    const svg = d3.select('#fwsvg'); svg.selectAll('*').remove();
    const plan = {pwtb: 1344, fam: 1344, com: 3920, hw: 560};
    const rows = ['pwtb', 'fam', 'com', 'hw'].map(g => {
      const st = N.status[g] || {}; const comp = st.completed || 0; const other = Object.entries(st).filter(([k]) => k !== 'completed').reduce((a, [, v]) => a + v, 0);
      return {g, comp, other, plan: plan[g]};
    });
    const L = 250, W = 760, rh = 118, x = d3.scaleLinear().domain([0, 100]).range([L, W - 60]);
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${20 + i * rh})`);
    g.append('text').attr('x', L - 16).attr('y', 38).attr('text-anchor', 'end').attr('fill', d => GCOL[d.g]).attr('font-size', 22).attr('font-weight', 800).text(d => GLAB[d.g]);
    g.append('text').attr('x', L - 16).attr('y', 64).attr('text-anchor', 'end').attr('fill', '#6e6e6e').attr('font-size', 15).text(d => `plan ${d.plan.toLocaleString('en-GB')}`);
    g.append('rect').attr('x', L).attr('y', 18).attr('height', 46).attr('rx', 8).attr('width', x(100) - L).attr('fill', 'rgba(0,0,0,.06)');
    const b1 = g.append('rect').attr('x', L).attr('y', 18).attr('height', 46).attr('rx', 8).attr('fill', d => GCOL[d.g]).attr('width', 0);
    T(b1, 1100).delay((d, i) => i * 120).attr('width', d => x(Math.min(100, d.comp / d.plan * 100)) - L);
    const b2 = g.append('rect').attr('y', 18).attr('height', 46).attr('fill', 'rgba(0,0,0,.18)').attr('x', d => x(Math.min(100, d.comp / d.plan * 100))).attr('width', 0);
    T(b2, 900).delay((d, i) => 900 + i * 120).attr('width', d => Math.max(0, x(Math.min(100, (d.comp + d.other) / d.plan * 100)) - x(Math.min(100, d.comp / d.plan * 100))));
    g.append('text').attr('x', L + 14).attr('y', 48).attr('fill', '#fff').attr('font-weight', 900).attr('font-size', 22).text(d => d.comp.toLocaleString('en-GB'));
    g.append('text').attr('x', W - 50).attr('y', 48).attr('text-anchor', 'end').attr('fill', '#141414').attr('font-weight', 800).attr('font-size', 22).text(d => Math.round(d.comp / d.plan * 100) + '%');
    g.append('text').attr('x', L).attr('y', 92).attr('fill', '#6e6e6e').attr('font-size', 14).text(d => `+ ${d.other.toLocaleString('en-GB')} not completed (refused, ineligible, not reached)`);
  },
  felt(s) {
    const box = $('#feltDials'); box.innerHTML = '';
    [['pwtb', 'felt'], ['fam', 'felt'], ['hw', 'felt']].forEach(([g]) => {
      const d = N.felt[g]; const c = document.createElement('div'); c.className = 'card';
      c.innerHTML = `<svg viewBox="0 0 300 220" style="width:100%;height:220px"></svg><div style="font-size:21px;color:${GCOL[g]};font-weight:800;text-align:center">${GLAB[g]}</div>
        <div style="font-size:15px;color:#6e6e6e;text-align:center;margin-top:6px">${g === 'pwtb' ? 'because of their TB' : g === 'fam' ? "because of a relative's TB" : 'because their work involves TB'} · 95% CI ${Math.round(d.lo)}–${Math.round(d.hi)}%</div>`;
      box.appendChild(c);
      const svg = d3.select(c.querySelector('svg')); const arc = d3.arc().innerRadius(80).outerRadius(104).startAngle(-Math.PI * .75);
      svg.append('path').attr('transform', 'translate(150,128)').attr('d', arc.endAngle(Math.PI * .75)()).attr('fill', 'rgba(0,0,0,.08)');
      const fg = svg.append('path').attr('transform', 'translate(150,128)').attr('fill', GCOL[g]);
      const tx = svg.append('text').attr('x', 150).attr('y', 145).attr('text-anchor', 'middle').attr('font-size', 58).attr('font-weight', 900).attr('fill', '#141414');
      const end = -Math.PI * .75 + Math.PI * 1.5 * d.pct / 100;
      if (RM || STATIC) { fg.attr('d', arc.endAngle(end)()); tx.text(Math.round(d.pct) + '%'); }
      else fg.transition().duration(850).ease(d3.easeCubicOut).attrTween('d', () => { const i = d3.interpolate(-Math.PI * .75, end); return t => arc.endAngle(i(t))(); })
        .tween('text', () => { const i = d3.interpolate(0, d.pct); return t => tx.text(Math.round(i(t)) + '%'); });
    });
  },
  levels(s) {
    const order = ['com', 'fam', 'pwtb', 'hw'];
    hbars(d3.select('#lvlsvg'), order.map(g => ({label: GLAB[g], v: N.level[g].pct, lo: N.level[g].lo, hi: N.level[g].hi, color: GCOL[g], sub: `mean ${N.level[g].mean.toFixed(2)} of 4 · alpha ${N.level[g].alpha.toFixed(2)}`})), {left: 280, rh: 115, top: 20, fs: 22, vfs: 30});
  },
  held(s) {
    const h = N.held;
    const rows = [['Stigma in the community', '3-b', h.community], ['Own feelings about TB', '1-b', h.self], ['Stigma at home', '2-b', h.home], ['Stigma at work', '5', h.work], ['Stigma in clinics and hospitals', '4-b', h.clinic]]
      .map(([l, c, o]) => Object.assign(it(o), {label: l, sub: 'radar indicator ' + c, color: c.includes('b') && c !== '2-b' ? '#C8102E' : '#E8A400'}));
    hbars(d3.select('#heldsvg'), rows, {left: 400, rh: 98, max: 50, tick: 10, fs: 22, vfs: 26, ntext: true});
  },
  cascade(s) {
    const t = N.t24; const svg = d3.select('#cassvg'); svg.selectAll('*').remove();
    const steps = [['Fear of stigma delayed seeking care', t.q04, 'all people with TB'], ['Stigma delayed starting treatment', t.q06, 'all people with TB'],
      ['Missed a dose for fear others would find out', t.q10, 'of those who missed a dose'], ['Stigma was a reason for stopping treatment', t.q14, 'of those who stopped']];
    const W = 1420, cw = W / 4, y = d3.scaleLinear().domain([0, 60]).range([360, 40]);
    const g = svg.selectAll('g').data(steps).join('g').attr('transform', (d, i) => `translate(${i * cw},0)`);
    g.append('rect').attr('x', 60).attr('width', cw - 150).attr('y', y(60)).attr('height', y(0) - y(60)).attr('rx', 14).attr('fill', 'rgba(0,0,0,.05)');
    const r = g.append('rect').attr('x', 60).attr('width', cw - 150).attr('rx', 14).attr('fill', '#B3001B').attr('y', y(0)).attr('height', 0);
    T(r, 1100).delay((d, i) => i * 220).attr('y', d => y(d[1].pct)).attr('height', d => y(0) - y(d[1].pct));
    const v = g.append('text').attr('x', 60 + (cw - 150) / 2).attr('text-anchor', 'middle').attr('font-size', 54).attr('font-weight', 900).attr('fill', '#141414').attr('y', y(0) - 14);
    T(v, 1100).delay((d, i) => i * 220).attr('y', d => y(d[1].pct) - 16).tween('text', function (d) { const i = d3.interpolate(0, d[1].pct); return t => this.textContent = Math.round(i(t)) + '%'; });
    g.append('foreignObject').attr('x', 30).attr('y', 375).attr('width', cw - 90).attr('height', 95)
      .html(d => `<div xmlns="http://www.w3.org/1999/xhtml" style="font-size:19px;color:#262626;line-height:1.3;text-align:center">${d[0]}<div style="font-size:14px;color:#6e6e6e;margin-top:4px">${d[2]} · ${d[1].yes} of ${d[1].n}</div></div>`);
  },
  where(s) {
    const P = D.national.places_felt.pwtb, svg = d3.select('#wheresvg'); svg.selectAll('*').remove();
    const st = [['recog', 'Recognising symptoms'], ['seek', 'Seeking care'], ['diag', 'Diagnosis'], ['begin', 'Starting treatment'], ['adh', 'Adherence support'], ['compl', 'Completing treatment'], ['post', 'After treatment']];
    const pl = [['c2', 'Community'], ['c1', 'Health facility'], ['c3', 'Home'], ['c4', 'Work']];
    const L = 220, cw = (1420 - L) / 7, rh = 96, top = 70, b = P.N_base;
    const col = d3.scaleSequential(d3.interpolateRgbBasis(['#FFF8DC', '#FCDC04', '#F28C00', '#C8102E'])).domain([0, 60]);
    svg.selectAll('.h').data(st).join('text').attr('x', (d, i) => L + i * cw + cw / 2).attr('y', 40).attr('text-anchor', 'middle').attr('fill', '#4a4a4a').attr('font-size', 17).text(d => d[1]);
    const rows = svg.selectAll('.r').data(pl).join('g').attr('transform', (d, i) => `translate(0,${top + i * rh})`);
    rows.append('text').attr('x', L - 18).attr('y', rh / 2).attr('dy', '.35em').attr('text-anchor', 'end').attr('fill', '#262626').attr('font-size', 22).attr('font-weight', 700).text(d => d[1]);
    rows.each(function (p, ri) {
      const cells = d3.select(this).selectAll('g').data(st).join('g').attr('transform', (d, i) => `translate(${L + i * cw},0)`);
      const v = d => P.stages[d[0]][p[0]] / b * 100;
      const best = d => pl.every(q => P.stages[d[0]][q[0]] <= P.stages[d[0]][p[0]]);
      const r = cells.append('rect').attr('x', 4).attr('y', 4).attr('width', cw - 8).attr('height', rh - 8).attr('rx', 10).attr('fill', '#FFF8DC');
      T(r, 700).delay((d, i) => ri * 150 + i * 80).attr('fill', d => col(v(d)));
      cells.append('text').attr('x', cw / 2).attr('y', rh / 2).attr('dy', '.35em').attr('text-anchor', 'middle').attr('font-size', d => best(d) ? 30 : 24).attr('font-weight', d => best(d) ? 900 : 500)
        .attr('fill', d => v(d) > 42 ? '#141414' : '#141414').attr('pointer-events', 'none').text(d => Math.round(v(d)) + '%');
      if (D.national.places_drill) cells.attr('class', 'hcell').attr('tabindex', 0).attr('role', 'button')
        .attr('aria-label', d => `${p[1]}, ${d[1]}: ${Math.round(v(d))}%. Show details`)
        .on('click', (e, d) => { e.stopPropagation(); whereDetail(p, d, st, pl); })
        .on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); whereDetail(p, d, st, pl); } });
    });
    svg.append('text').attr('x', L).attr('y', top + 4 * rh + 30).attr('fill', '#6e6e6e').attr('font-size', 15).text(`Base: ${b} people with TB who felt stigmatised. Largest value at each stage in bold.` + (D.national.places_drill ? ' Click any card for details.' : ''));
  },
  acts(s) {
    const t = N.t24, f = N.t25;
    hbars(d3.select('#acts1'), [['HIV assumed because of TB', t.v01], ['Any enacted stigma', t.any_ds], ['Gossip, insults, blame or threats', t.dsc_s07], ['Refused shared meals or seating', t.dsc_s06], ['Avoided community activities', t.dsc_s10], ['Diagnosis disclosed without permission', t.dsc_s02], ['Partner left or threatened to', t.dsc_s08], ['Excluded from religious or community events', t.dsc_s09]]
      .map(([l, o]) => Object.assign(it(o), {label: l, color: GCOL.pwtb})), {left: 380, rh: 58, fs: 17, vfs: 20});
    hbars(d3.select('#acts2'), [['Relative asked to sleep separately', f.h02], ['Any act against the family member', f.any_f], ['Relative kept from eating with others', f.h01], ['Gossip, insults or blame', f.f03], ['Concealed the diagnosis', f.f06], ['Neighbours avoided me', f.f01], ['Stigma delayed helping relative seek care', f.t01], ['Relative excluded from household decisions', f.h03]]
      .map(([l, o]) => Object.assign(it(o), {label: l, color: GCOL.fam})), {left: 380, rh: 58, fs: 17, vfs: 20});
  },
  triple(s) {
    const box = $('#triple'); box.innerHTML = '';
    const t = N.t24;
    [[t.v01, 'assumed to have HIV because they had TB', '#B3001B'], [t.v02, 'said fear of that assumption affected disclosure or care', '#B3001B'],
     [t.phq2, 'screened positive for depression (PHQ-2 ≥ 3)', '#6A4C93'], [t.p06, 'lost work, customers or income because of TB', '#E8A400']].forEach(([o, l, c]) => {
      const d = document.createElement('div'); d.className = 'card'; d.style.textAlign = 'center';
      d.innerHTML = `<svg viewBox="0 0 260 260" style="width:100%;height:260px"></svg><div style="font-size:20px;color:#262626;line-height:1.35;margin-top:6px">${l}</div><div style="font-size:14px;color:#6e6e6e;margin-top:8px">people with TB · ${o.yes} of ${o.n}</div>`;
      box.appendChild(d);
      const svg = d3.select(d.querySelector('svg')); const arc = d3.arc().innerRadius(88).outerRadius(118);
      svg.append('path').attr('transform', 'translate(130,130)').attr('d', arc({startAngle: 0, endAngle: 2 * Math.PI})).attr('fill', 'rgba(0,0,0,.07)');
      const p = svg.append('path').attr('transform', 'translate(130,130)').attr('fill', c);
      const tx = svg.append('text').attr('x', 130).attr('y', 148).attr('text-anchor', 'middle').attr('font-size', 54).attr('font-weight', 900).attr('fill', '#141414');
      const e = 2 * Math.PI * o.pct / 100;
      if (RM || STATIC) { p.attr('d', arc({startAngle: 0, endAngle: e})); tx.text(Math.round(o.pct) + '%'); }
      else p.transition().duration(850).ease(d3.easeCubicOut).attrTween('d', () => t2 => arc({startAngle: 0, endAngle: e * t2})).tween('text', () => t2 => tx.text(Math.round(o.pct * t2) + '%'));
    });
  },
  paradox(s) {
    const t = N.t36, it6 = D.national.items.com, svg = d3.select('#parsvg'); svg.selectAll('*').remove();
    const left = [['Should be welcomed back after treatment', t.u3_2.pct], ['Deserve the same respect', t.u3_11.pct], ['TB should be discussed openly', t.u3_12.pct], ['Comfortable talking with a neighbour with TB', t.u3_1.pct]];
    const right = [['People keep their distance', it6[4].pct], ['People are afraid of them', it6[7].pct], ["Won't eat with relatives who have TB", it6[9].pct], ['People gossip about TB', t.u3_5.pct]];
    const mid = 710, x = d3.scaleLinear().domain([0, 100]).range([0, 560]), rh = 104;
    svg.append('text').attr('x', mid - 30).attr('y', 30).attr('text-anchor', 'end').attr('fill', '#2E7D5B').attr('font-size', 24).attr('font-weight', 800).text('What residents believe');
    svg.append('text').attr('x', mid + 30).attr('y', 30).attr('fill', '#C8102E').attr('font-size', 24).attr('font-weight', 800).text('What they say happens around them');
    const gl = svg.selectAll('.l').data(left).join('g').attr('transform', (d, i) => `translate(0,${60 + i * rh})`);
    gl.append('text').attr('x', mid - 20).attr('y', 22).attr('text-anchor', 'end').attr('fill', '#262626').attr('font-size', 19).text(d => d[0]);
    const bl = gl.append('rect').attr('y', 34).attr('height', 40).attr('rx', 8).attr('fill', '#2E7D5B').attr('x', mid - 20).attr('width', 0);
    T(bl, 1000).delay((d, i) => i * 90).attr('x', d => mid - 20 - x(d[1])).attr('width', d => x(d[1]));
    gl.append('text').attr('x', d => mid - 30 - x(d[1]) - 10).attr('y', 63).attr('text-anchor', 'end').attr('fill', '#141414').attr('font-size', 26).attr('font-weight', 900).text(d => Math.round(d[1]) + '%');
    const gr = svg.selectAll('.r').data(right).join('g').attr('transform', (d, i) => `translate(0,${60 + i * rh})`);
    gr.append('text').attr('x', mid + 20).attr('y', 22).attr('fill', '#262626').attr('font-size', 19).text(d => d[0]);
    const br = gr.append('rect').attr('y', 34).attr('height', 40).attr('rx', 8).attr('fill', '#C8102E').attr('x', mid + 20).attr('width', 0);
    T(br, 1000).delay((d, i) => 300 + i * 90).attr('width', d => x(d[1]));
    gr.append('text').attr('x', d => mid + 30 + x(d[1]) + 10).attr('y', 63).attr('fill', '#141414').attr('font-size', 26).attr('font-weight', 900).text(d => Math.round(d[1]) + '%');
    svg.append('line').attr('x1', mid).attr('x2', mid).attr('y1', 60).attr('y2', 60 + 4 * rh).attr('stroke', 'rgba(0,0,0,.35)');
    svg.append('text').attr('x', mid).attr('y', 520).attr('text-anchor', 'middle').attr('fill', '#4a4a4a').attr('font-size', 19)
      .text(`Yet ${Math.round(t.u4_6.pct)}% had personally avoided someone with TB, and ${Math.round(t.u5_7.pct)}% had delayed their own TB care for fear of stigma.`);
  },
  myths(s) {
    const K = D.national.know, svg = d3.select('#mythsvg'); svg.selectAll('*').remove();
    const f = (g, k) => K[g].find(x => x.field === k);
    const rows = [
      ['TB can be cured', [['pwtb', f('pwtb', 'r03')], ['fam', f('fam', 'k03')], ['com', f('com', 'u2_3')], ['hw', f('hw', 'u203')]]],
      ['TB spreads through the air', [['pwtb', f('pwtb', 'r01')], ['fam', f('fam', 'k01')], ['com', f('com', 'u2_2')], ['hw', f('hw', 'u201')]]],
      ['Not everyone with TB has HIV', [['pwtb', f('pwtb', 'r04')], ['fam', f('fam', 'k04')], ['com', f('com', 'u2_6')], ['hw', f('hw', 'u204')]]],
      ['Sharing plates or cups is not a usual way TB spreads', [['pwtb', f('pwtb', 'r02')], ['fam', f('fam', 'k02')], ['hw', f('hw', 'u202')]]]];
    const L = 520, x = d3.scaleLinear().domain([0, 100]).range([L, 1360]), rh = 118;
    svg.append('g').selectAll('line').data([0, 25, 50, 75, 100]).join('line').attr('x1', x).attr('x2', x).attr('y1', 20).attr('y2', 20 + 4 * rh).attr('stroke', 'rgba(0,0,0,.08)');
    svg.append('g').selectAll('text').data([0, 25, 50, 75, 100]).join('text').attr('x', x).attr('y', 20 + 4 * rh + 26).attr('text-anchor', 'middle').attr('fill', '#6e6e6e').attr('font-size', 15).text(d => d + '% correct');
    const g = svg.selectAll('.r').data(rows).join('g').attr('transform', (d, i) => `translate(0,${20 + i * rh})`);
    g.append('foreignObject').attr('x', 0).attr('y', rh / 2 - 34).attr('width', L - 30).attr('height', 70).html((d, i) => `<div xmlns="http://www.w3.org/1999/xhtml" style="height:70px;display:flex;align-items:center;justify-content:flex-end;text-align:right;font-size:21px;font-weight:700;line-height:1.2;color:${i === 3 ? '#C8102E' : '#262626'}">${d[0]}</div>`);
    g.append('line').attr('x1', d => x(d3.min(d[1], e => e[1].pct))).attr('x2', d => x(d3.max(d[1], e => e[1].pct))).attr('y1', rh / 2).attr('y2', rh / 2).attr('stroke', 'rgba(0,0,0,.3)').attr('stroke-width', 3);
    g.each(function (d) {
      const c = d3.select(this).selectAll('g').data(d[1]).join('g');
      const cc = c.append('circle').attr('cy', rh / 2).attr('r', 15).attr('fill', e => GCOL[e[0]]).attr('stroke', '#141414').attr('stroke-width', 2).attr('cx', x(0));
      T(cc, 1100).attr('cx', e => x(e[1].pct));
      const pts = d[1].map(e => ({e, x: x(e[1].pct)})).sort((a, b) => a.x - b.x);
      for (let k = 1; k < pts.length; k++) pts[k].lx = Math.max(pts[k].x, (pts[k - 1].lx ?? pts[k - 1].x) + 46);
      pts[0].lx = pts[0].x; const over = pts[pts.length - 1].lx - Math.max(pts[pts.length - 1].x, x(100));
      if (over > 0) pts.forEach(p => p.lx -= over);
      d3.select(this).selectAll('.vl').data(pts).join('text').attr('y', rh / 2 - 26).attr('text-anchor', 'middle').attr('fill', p => GCOL[p.e[0]]).attr('font-size', 15).attr('font-weight', 700)
        .attr('x', p => p.lx).text(p => Math.round(p.e[1].pct) + '%');
    });
    const lg = svg.append('g').attr('transform', `translate(${L},${20 + 4 * rh + 50})`);
    ['pwtb', 'fam', 'com', 'hw'].forEach((k, i) => { lg.append('circle').attr('cx', i * 230).attr('cy', 0).attr('r', 8).attr('fill', GCOL[k]); lg.append('text').attr('x', i * 230 + 16).attr('y', 5).attr('fill', '#4a4a4a').attr('font-size', 16).text(GLAB[k]); });
  },
  facility(s) {
    const t = N.t37, hr = N.hw_reports;
    hbars(d3.select('#fac1'), [['Patients deserve dignity whatever their HIV status', t.u305, '#2E7D5B'], ['Comfortable giving the same standard of care', t.u302, '#2E7D5B'], ['Worry about catching TB even with protection', t.u301, '#C8102E'],
      ['Fear of TB affects how I interact with patients', t.u311, '#C8102E'], ['Avoided non-essential contact out of fear', t.u308, '#C8102E'], ['Patients said fear of stigma delayed their care', hr.u701, '#E8A400']]
      .map(([l, o, c]) => Object.assign(it(o), {label: l, color: c})), {left: 440, rh: 70, fs: 15, vfs: 20});
    hbars(d3.select('#fac2'), [['Written infection-control guidance', t.u601, '#2E7D5B'], ['Private place for TB consultations', t.u501, '#2E7D5B'], ['Respirators consistently available', t.u603, '#E8A400'],
      ['Know how to report an inappropriate disclosure', t.u508, '#E8A400'], ['Infection-control refresher in past 2 years', t.u602, '#C8102E'], ['Shortages lead to humiliating practices', t.u606, '#C8102E']]
      .map(([l, o, c]) => Object.assign(it(o), {label: l, color: c})), {left: 400, rh: 70, fs: 16, vfs: 20});
  },
  who(s) {
    const box = $('#whocards'); box.innerHTML = '';
        const cards = [
      ['People with TB reporting income loss vs no loss', `aOR ${D.national.adjusted_income.aOR.toFixed(2)}`, 'adjusted odds ratio for a self-stigma score above 2', `95% CI ${D.national.adjusted_income.lo.toFixed(2)}–${D.national.adjusted_income.hi.toFixed(2)} · n = ${D.national.adjusted_income.n}`],
      ['Felt stigma, people with TB', `${Math.round(D.national.felt_lost?.yes ?? 65)}% vs ${Math.round(D.national.felt_lost?.no ?? 45)}%`, 'lost income vs not', 'Unadjusted comparison'],
      ['Community residents who know someone with TB', `${Math.round(D.national.seen_known?.two ?? 61)}% vs ${Math.round(D.national.seen_known?.none ?? 14)}%`, 'have seen stigma: know two or more vs none', 'Unadjusted comparison']];
    cards.forEach(([h, big, sub, note]) => {
      const d = document.createElement('div'); d.className = 'card f in';
      d.innerHTML = `<div style="font-size:18px;color:#4a4a4a">${h}</div><div style="font-size:58px;font-weight:900;color:#B3001B;margin:14px 0 6px;letter-spacing:-.02em">${big}</div><div style="font-size:19px;color:#262626">${sub}</div><div style="font-size:15px;color:#6e6e6e;margin-top:10px">${note}</div>`;
      box.appendChild(d);
    });
  },
  cost(s) {
    const yrs = [[2027, 10.459], [2028, 16.755], [2029, 29.539], [2030, 21.204], [2031, 24.760]];
    const svg = d3.select('#cost1'); svg.selectAll('*').remove();
    const x = d3.scaleBand().domain(yrs.map(d => d[0])).range([50, 670]).padding(.28), y = d3.scaleLinear().domain([0, 32]).range([400, 30]);
    const b = svg.selectAll('rect').data(yrs).join('rect').attr('x', d => x(d[0])).attr('width', x.bandwidth()).attr('rx', 10).attr('fill', d => d[0] === 2029 ? '#C8102E' : '#2B2B2B').attr('y', y(0)).attr('height', 0);
    T(b, 1000).delay((d, i) => i * 120).attr('y', d => y(d[1])).attr('height', d => y(0) - y(d[1]));
    svg.selectAll('.v').data(yrs).join('text').attr('x', d => x(d[0]) + x.bandwidth() / 2).attr('y', d => y(d[1]) - 12).attr('text-anchor', 'middle').attr('fill', '#141414').attr('font-size', 24).attr('font-weight', 800).text(d => d[1].toFixed(1));
    svg.selectAll('.y').data(yrs).join('text').attr('x', d => x(d[0]) + x.bandwidth() / 2).attr('y', 432).attr('text-anchor', 'middle').attr('fill', '#4a4a4a').attr('font-size', 18).text(d => d[0]);
    const parts = [['Training CHEWs, VHTs and peer educators', 53.43, '#E8A400'], ['Community outreach, parish and village', 35.88, '#2B2B2B'], ['Community radio', 7.88, '#2E7D5B'], ['Community dialogues', 3.15, '#6A4C93'], ['IEC, media, hotline, M&E and other', 2.17, '#6e6e6e']];
    const s2 = d3.select('#cost2'); s2.selectAll('*').remove();
    const pie = d3.pie().sort(null).value(d => d[1])(parts), arc = d3.arc().innerRadius(110).outerRadius(175);
    const g = s2.append('g').attr('transform', 'translate(190,225)');
    const p = g.selectAll('path').data(pie).join('path').attr('fill', d => d.data[2]).attr('stroke', '#141414').attr('stroke-width', 3);
    if (RM || STATIC) p.attr('d', arc); else p.transition().duration(800).attrTween('d', d => { const i = d3.interpolate({startAngle: d.startAngle, endAngle: d.startAngle}, d); return t => arc(i(t)); });
    g.append('text').attr('text-anchor', 'middle').attr('y', -4).attr('fill', '#141414').attr('font-size', 40).attr('font-weight', 900).text('87%');
    g.append('text').attr('text-anchor', 'middle').attr('y', 26).attr('fill', '#4a4a4a').attr('font-size', 16).text('community-based');
    const lg = s2.selectAll('.lg').data(parts).join('g').attr('transform', (d, i) => `translate(400,${80 + i * 66})`);
    lg.append('rect').attr('width', 16).attr('height', 16).attr('rx', 4).attr('fill', d => d[2]);
    lg.append('text').attr('x', 26).attr('y', 13).attr('fill', '#141414').attr('font-size', 20).attr('font-weight', 800).text(d => (d[1] / 102.51 * 100).toFixed(d[1] < 5 ? 1 : 0) + '%');
    lg.append('foreignObject').attr('x', 26).attr('y', 20).attr('width', 270).attr('height', 44).html(d => `<div xmlns="http://www.w3.org/1999/xhtml" style="font-size:14px;color:#4a4a4a;line-height:1.25">${d[0]}</div>`);
  },
  map(s) { if (window.MAP) window.MAP.enter(); }
};
const rendered = new Set();
function render(s) {
  bind(s);
  const r = s.dataset.render;
  if (r && R[r]) { try { R[r](s); } catch (e) { console.error(r, e); } }
}

/* ---------- boot ---------- */
async function load(u) { if (window.__DATA && window.__DATA[u]) return window.__DATA[u]; const r = await fetch(u+'?v=20261222adj'); return r.json(); }
Promise.all([load('data/deck_data.json'), load('data/uganda.topo.json')]).then(([d, topo]) => {
  D = d; N = d.national; TOPO = topo; window.DECK = {D, TOPO, GCOL, GLAB};
  slides.forEach(s => bind(s));
  buildOverview();
  initMap();
  const h = parseInt(location.hash.slice(1), 10);
  cur = -1; const start = (h > 0 ? h - 1 : 0);
  slides.forEach(s => s.classList.remove('active'));
  cur = start === 0 ? 1 : 0; go(start, 0, true);
  if (STATIC) { document.body.classList.add('static'); fit(); }
  window.deckGo = (i) => go(i, 0, true);
  window.__deck = {go: (i) => go(i), cur: () => cur, ov, slides, R, STATIC, RM, countUp};
  window.deckReady = true;
});

/* ================= interactive map ================= */
function initMap() {
  const svg = d3.select('#mapsvg'), tip = $('#tip'), panel = $('#panel');
  const W = 1040, H = 900; svg.attr('viewBox', `0 0 ${W} ${H}`);
  const regionsFC = topojson.feature(TOPO, TOPO.objects.regions), distFC = topojson.feature(TOPO, TOPO.objects.districts);
  const proj = d3.geoMercator().fitExtent([[40, 110], [W - 40, H - 70]], regionsFC), path = d3.geoPath(proj);
  const root = svg.append('g'), gReg = root.append('g'), gDist = root.append('g'), gUnits = root.append('g'), gLab = root.append('g');
  const units = Object.entries(D.units).map(([code, u]) => Object.assign({code}, u)).filter(u => u.lat != null);
  units.forEach(u => { const p = proj([u.lon, u.lat]); u.x = p[0]; u.y = p[1]; });
  const IND = [
    {k: 'done', g: 'all', lab: 'Interviews completed (% of target)', unit: '%', dom: [0, 100], ramp: ['#FFF8DC', '#2E7D5B']},
    {k: 'score', g: 'pwtb', lab: 'Self-stigma level, people with TB', unit: '%', dom: [30, 70], ramp: ['#FFF8DC', '#B3001B']},
    {k: 'felt', g: 'pwtb', lab: 'Felt stigmatised, people with TB', unit: '%', dom: [20, 80], ramp: ['#FFF8DC', '#B3001B']},
    {k: 'delay_care', g: 'pwtb', lab: 'Fear of stigma delayed seeking care', unit: '%', dom: [10, 70], ramp: ['#FFF8DC', '#C8102E']},
    {k: 'hiv_assumed', g: 'pwtb', lab: 'Assumed to have HIV because of TB', unit: '%', dom: [30, 90], ramp: ['#FFF8DC', '#B3001B']},
    {k: 'disclosed', g: 'pwtb', lab: 'Diagnosis disclosed without permission', unit: '%', dom: [0, 50], ramp: ['#FFF8DC', '#C8102E']},
    {k: 'lost_income', g: 'pwtb', lab: 'Lost work or income because of TB', unit: '%', dom: [0, 60], ramp: ['#FFF8DC', '#E8A400']},
    {k: 'score', g: 'fam', lab: 'Secondary stigma level, family members', unit: '%', dom: [30, 75], ramp: ['#FFF8DC', '#D9A300']},
    {k: 'delay_help', g: 'fam', lab: 'Stigma delayed helping relative seek care', unit: '%', dom: [10, 70], ramp: ['#FFF8DC', '#D9A300']},
    {k: 'score', g: 'com', lab: 'Community stigma level', unit: '%', dom: [50, 85], ramp: ['#FFF8DC', '#2B2B2B']},
    {k: 'seen', g: 'com', lab: 'Has seen someone stigmatised for TB', unit: '%', dom: [10, 60], ramp: ['#FFF8DC', '#2B2B2B']},
    {k: 'avoided', g: 'com', lab: 'Personally avoided someone with TB', unit: '%', dom: [5, 50], ramp: ['#FFF8DC', '#C8102E']},
    {k: 'hiv_myth', g: 'com', lab: 'Knows not everyone with TB has HIV', unit: '%', dom: [30, 80], ramp: ['#FFF8DC', '#2E7D5B']},
    {k: 'score', g: 'hw', lab: 'Stigmatising attitudes, health workers', unit: '%', dom: [35, 60], ramp: ['#FFF8DC', '#2E7D5B']},
    {k: 'trained', g: 'hw', lab: 'Health workers trained on TB stigma', unit: '%', dom: [0, 80], ramp: ['#FFF8DC', '#2E7D5B']},
    {k: 'respirators', g: 'hw', lab: 'Respirators consistently available', unit: '%', dom: [30, 100], ramp: ['#FFF8DC', '#2E7D5B']}];
  const sel = $('#indSel');
  IND.forEach((d, i) => { const o = document.createElement('option'); o.value = i; o.textContent = d.lab; sel.appendChild(o); });
  let ind = IND[0], level = 'nation', curReg = null, curDist = null, curUnit = null, thr = 0;
  const targetOf = rec => ({pwtb: 12, fam: 12, com: 35, hw: 5});
  function valRec(rec, isUnit) {
    if (!rec) return null;
    if (ind.k === 'done') {
      if (isUnit) { const f = rec.fieldwork, t = rec.target; let a = 0, b = 0; for (const g in t) { a += Math.min(f[g].done, t[g]); b += t[g]; } return b ? a / b * 100 : null; }
      return null;
    }
    const g = rec[ind.g] || (rec.ind && rec.ind[ind.g]); if (!g) return null;
    const v = g[ind.k]; if (v == null) return null;
    return Array.isArray(v) ? v[0] : (ind.k === 'score' ? v : null);
  }
  function regVal(name) {
    if (ind.k === 'done') { const us = Object.values(D.units).filter(u => u.region === name); let a = 0, b = 0; us.forEach(u => { for (const g in u.target) { a += Math.min(u.fieldwork[g].done, u.target[g]); b += u.target[g]; } }); return b ? a / b * 100 : null; }
    return valRec(D.sub[name], false);
  }
  function distVal(name) {
    if (ind.k === 'done') { const us = Object.values(D.units).filter(u => u.map_district === name); if (!us.length) return null; let a = 0, b = 0; us.forEach(u => { for (const g in u.target) { a += Math.min(u.fieldwork[g].done, u.target[g]); b += u.target[g]; } }); return b ? a / b * 100 : null; }
    return valRec(D.districts[name], false);
  }
  const color = v => v == null ? '#E6E2DA' : d3.scaleLinear().domain(ind.dom).range(ind.ramp).clamp(true).interpolate(d3.interpolateRgb)(v);
  function legend() {
    $('#mapLegend').innerHTML = `<span>${ind.dom[0]}%</span><span class="ramp" style="background:linear-gradient(90deg,${ind.ramp[0]},${ind.ramp[1]})"></span><span>${ind.dom[1]}%</span><span style="margin-left:12px;display:inline-flex;align-items:center;gap:6px"><span style="width:14px;height:14px;border-radius:3px;background:#E6E2DA;border:1px solid #2b4a70;display:inline-block"></span>no data or n &lt; 10</span>`;
  }
  const regPaths = gReg.selectAll('path').data(regionsFC.features).join('path').attr('class', 'region').attr('d', path)
    .on('mousemove', (e, d) => showTip(e, `<b>${d.properties.r}</b><br>${fmtV(regVal(d.properties.r))}<br><span style="color:#6e6e6e">click to zoom in</span>`)).on('mouseleave', hideTip)
    .on('click', (e, d) => zoomRegion(d.properties.r));
  const regLab = gLab.selectAll('text').data(regionsFC.features).join('text').attr('class', 'lab').attr('x', d => path.centroid(d)[0]).attr('y', d => path.centroid(d)[1]).text(d => d.properties.r).style('font-size', '13px');
  const fmtV = v => v == null ? '<span style="color:#6e6e6e">no data</span>' : `${ind.lab}: <b>${Math.round(v)}%</b>`;
  function showTip(e, html) { const r = $('#mapL').getBoundingClientRect(), sc = r.width / ($('#mapL').offsetWidth || 1); tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = ((e.clientX - r.left) / sc + 16) + 'px'; tip.style.top = ((e.clientY - r.top) / sc + 12) + 'px'; }
  function hideTip() { tip.style.opacity = 0; }
  function paint() {
    regPaths.attr('fill', d => color(regVal(d.properties.r))).attr('opacity', d => level === 'nation' || d.properties.r === curReg ? 1 : .25);
    gDist.selectAll('path').attr('fill', d => color(distVal(d.properties.d)));
    gUnits.selectAll('circle').attr('fill', u => { const v = valRec(u, true); return v == null ? '#B8B2A6' : color(v); })
      .attr('stroke', u => thr > 0 && (valRec(u, true) ?? -1) >= thr ? '#000' : '#141414').attr('stroke-width', u => thr > 0 && (valRec(u, true) ?? -1) >= thr ? 3 : 1.2)
      .attr('r', u => (thr > 0 && (valRec(u, true) ?? -1) >= thr ? 1.5 : 1) * (level === 'nation' ? 5.5 : 7) / kScale);
    legend();
  }
  let kScale = 1;
  function restyle(k) {
    regPaths.attr('stroke-width', null); gDist.selectAll('path').attr('stroke-width', null);
    gLab.selectAll('text').style('font-size', (13 / k) + 'px').attr('stroke-width', 3 / k);
    gUnits.selectAll('circle').attr('r', u => (thr > 0 && (valRec(u, true) ?? -1) >= thr ? 1.5 : 1) * (level === 'nation' ? 5.5 : 7) / k);
  }
  // Mouse wheel / trackpad pinch zooms around the pointer, drag pans, clicks still drill down.
  const zoom = d3.zoom().scaleExtent([0.7, 60]).translateExtent([[-W, -H], [2 * W, 2 * H]])
    .filter(e => (!e.ctrlKey || e.type === 'wheel') && !e.button && e.type !== 'dblclick')
    .on('zoom', e => { root.attr('transform', e.transform); kScale = e.transform.k; restyle(kScale); hideTip(); });
  svg.call(zoom).on('dblclick.zoom', null);
  svg.on('wheel.stop', e => e.preventDefault(), {passive: false});
  function zoomTo(bounds, dur = 900) {
    const [[x0, y0], [x1, y1]] = bounds, k = Math.min(8, 0.85 / Math.max((x1 - x0) / W, (y1 - y0) / (H - 120)));
    const tx = W / 2 - k * (x0 + x1) / 2, ty = (H + 60) / 2 - k * (y0 + y1) / 2;
    const t = d3.zoomIdentity.translate(tx, ty).scale(k);
    if (RM || STATIC) svg.call(zoom.transform, t); else svg.transition().duration(dur).ease(d3.easeCubicInOut).call(zoom.transform, t);
  }
  function zoomBy(f) { svg.transition().duration(300).call(zoom.scaleBy, f); }
  const zc = d3.select('#mapL').append('div').attr('class', 'zoomctl');
  zc.append('button').attr('title', 'Zoom in').text('+').on('click', () => zoomBy(1.6));
  zc.append('button').attr('title', 'Zoom out').text('−').on('click', () => zoomBy(1 / 1.6));
  zc.append('button').attr('title', 'Back to the whole of Uganda').text('↺').on('click', () => nation());
  d3.select('#mapL').append('div').attr('class', 'zoomhint').text('Scroll to zoom · drag to move');
  function drawUnits(list) {
    gUnits.selectAll('circle').data(list, u => u.code).join(enter => enter.append('circle').attr('class', 'unitdot').attr('cx', u => u.x).attr('cy', u => u.y).attr('r', 0)
      .on('mousemove', (e, u) => showTip(e, `<b>${u.name}</b><br>${u.district} · DTU ${u.code}<br>${ind.k === 'done' ? 'Completed: <b>' + Math.round(valRec(u, true)) + '%</b> of target' : fmtV(valRec(u, true))}`))
      .on('mouseleave', hideTip).on('click', (e, u) => { e.stopPropagation(); openUnit(u.code); }), up => up, ex => ex.remove())
      .classed('sel', u => u.code === curUnit);
    paint();
  }
  function nation() {
    level = 'nation'; curReg = curDist = curUnit = null;
    gDist.selectAll('path').remove(); regLab.attr('opacity', 1);
    zoomTo(path.bounds(regionsFC)); drawUnits(units); paint();
    $('#mapTitle').textContent = 'Uganda'; crumb(); nationalPanel();
  }
  function zoomRegion(r) {
    level = 'region'; curReg = r; curDist = null; curUnit = null;
    const f = regionsFC.features.find(x => x.properties.r === r);
    const ds = distFC.features.filter(x => x.properties.r === r);
    gDist.selectAll('path').data(ds, d => d.properties.d).join('path').attr('class', 'district').attr('d', path)
      .on('mousemove', (e, d) => showTip(e, `<b>${d.properties.d}</b><br>${fmtV(distVal(d.properties.d))}`)).on('mouseleave', hideTip)
      .on('click', (e, d) => zoomDistrict(d.properties.d));
    regLab.attr('opacity', 0);
    zoomTo(path.bounds(f)); drawUnits(units.filter(u => u.region === r));
    $('#mapTitle').textContent = r; crumb(); regionPanel(r);
  }
  function zoomDistrict(dn) {
    const f = distFC.features.find(x => x.properties.d === dn); if (!f) return;
    if (curReg !== f.properties.r) zoomRegion(f.properties.r);
    level = 'district'; curDist = dn; curUnit = null;
    zoomTo(path.bounds(f)); drawUnits(units.filter(u => u.region === f.properties.r));
    $('#mapTitle').textContent = dn + ' district'; crumb(); districtPanel(dn);
  }
  function openUnit(code) {
    const u = D.units[code]; if (!u) return;
    const f = distFC.features.find(x => x.properties.d === u.map_district);
    if (f && curDist !== u.map_district) zoomDistrict(u.map_district); else if (!f && curReg !== u.region) zoomRegion(u.region);
    level = 'unit'; curUnit = code; drawUnits(units.filter(x => x.region === u.region));
    $('#mapTitle').textContent = u.name; crumb(); unitPanel(code);
  }
  function crumb() {
    const c = $('#crumb'); c.innerHTML = '';
    const a = (t, fn) => { const e = document.createElement('a'); e.textContent = t; e.onclick = fn; c.appendChild(e); };
    const sep = () => c.appendChild(document.createTextNode('  ›  '));
    a('Uganda', nation);
    if (curReg) { sep(); a(curReg, () => zoomRegion(curReg)); }
    if (curDist) { sep(); a(curDist, () => zoomDistrict(curDist)); }
    if (curUnit) { sep(); const s = document.createElement('span'); s.textContent = D.units[curUnit].name; c.appendChild(s); }
  }
  const bar = (lab, v, color, right) => `<div class="b"><span>${lab}</span><span class="t"><i style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${color}"></i></span><b style="text-align:right">${right ?? (v == null ? '—' : Math.round(v) + '%')}</b></div>`;
  (function install(){
const info={
pwtb_score:['People with TB','This combines several questions about stigma, including shame and worries about how others see you. Felt stigmatised asks about a specific experience.','I feel ashamed of having TB, even when nobody says anything.'],
felt:['People with TB','They reported ever feeling stigmatised because of TB. Someone can feel judged without agreeing with that judgement.','I felt people treated me differently after my diagnosis.'],
delay_care:['People with TB','Fear of gossip or rejection led them to wait before seeking TB care.','I put off visiting the clinic because neighbours might see me.'],
hiv_assumed:['People with TB','They reported that others assumed they had HIV because they had TB. This tells us nothing about their actual HIV status.','When I mentioned TB, people assumed I also had HIV.'],
fam_score:['Family members','This combines responses about stigma linked to having a relative with TB. Delayed help measures one possible consequence.','I worry people will gossip about our family.'],
delay_help:['Family members','Stigma concerns delayed the help they gave a relative seeking TB care.','I waited to take my sister to the clinic because I feared gossip.'],
com_score:['Community members','This combines several questions about TB-related attitudes in the community. The other two rows ask what people witnessed and what they did themselves.','People here may be reluctant to eat with someone who has TB.'],
seen:['Community members','They witnessed someone being stigmatised because of TB. They may have had no part in it.','I saw neighbours exclude someone after learning they had TB.'],
avoided:['Community members','They personally avoided someone because of TB. This asks about their own behaviour.','I stopped visiting a friend when I heard they had TB.'],
hw_score:['Health workers','This combines answers to several questions about attitudes towards people with TB. The training indicator separately measures exposure to training.','I worry about how colleagues might treat a staff member with TB.'],
trained:['Health workers','They reported receiving training on TB stigma. This question does not measure how their attitudes changed.','I attended a session on reducing stigma in TB care.']
}
const d=document.createElement('dialog')
d.id='indicatorGuide'
d.setAttribute('aria-labelledby','guideHeading')
document.body.append(d)
d.onclick=e=>{if(e.target===d || e.target.closest('button'))d.close()}
document.addEventListener('click',e=>{
const b=e.target.closest('[data-guide]')
if(!b)return
const key=b.dataset.guide,[group,meaning,example]=info[key],value=b.querySelector('b').textContent.trim()
const [pct,n]=value.split(/\s*n=/)
const read=key.endsWith('_score')?pct+' is the group’s average scale score. It does not mean '+pct+' of people experienced stigma.':pct+' answered yes.'+(n?' This question had '+n+' valid responses.':'')
d.innerHTML='<article><small>'+group+'</small><h2 id="guideHeading">'+b.firstElementChild.textContent+'</h2><strong>'+value+'</strong><p>'+read+'</p><p>'+meaning+'</p><aside>Illustrative example<br>“'+example+'”</aside><button autofocus>Close</button></article>'
d.showModal()
})
})();
  function indBlock(rec) {
    if (!rec) return '<p class="uncap">No completed interviews here yet.</p>';
    const rows = [];
    const add = (g, k, lab) => { const x = rec[g]; if (!x) return; const v = x[k]; if (v == null) return; const val = Array.isArray(v) ? v[0] : v; rows.push(bar(lab, val, GCOL[g], Math.round(val) + '%' + (Array.isArray(v) ? `<span style="color:#6e6e6e;font-weight:400"> n=${v[1]}</span>` : '')).replace('<div class=', '<button type="button" data-guide="'+(k==='score'?g+'_score':k)+'" class=').replace('</div>', '</button>')); };
    add('pwtb', 'score', 'Self-stigma level'); add('pwtb', 'felt', 'Felt stigmatised'); add('pwtb', 'delay_care', 'Delayed seeking care'); add('pwtb', 'hiv_assumed', 'HIV assumed');
    add('fam', 'score', 'Family stigma level'); add('fam', 'delay_help', 'Family delayed help');
    add('com', 'score', 'Community stigma level'); add('com', 'seen', 'Seen stigma'); add('com', 'avoided', 'Avoided someone');
    add('hw', 'score', 'HW attitudes level'); add('hw', 'trained', 'HW trained on stigma');
    return rows.length ? `<div class="uncap">Select an indicator for its meaning and an example.</div><div class="bars">${rows.join('')}</div>` : '<p class="uncap">Too few respondents to show indicators (fewer than 10 per group).</p>';
  }
  function countsBlock(rec) {
    const g = ['pwtb', 'fam', 'com', 'hw'];
    return `<div class="kv">${g.map(k => `<span><span class="dot" style="background:${GCOL[k]};margin-right:8px"></span>${GLAB[k]}</span><b>${rec && rec[k] ? rec[k].n.toLocaleString('en-GB') : 0}</b>`).join('')}</div>`;
  }
  function currentCounts(us){return Object.fromEntries(Object.keys(N.n).map(k=>[k,{n:us.reduce((s,[,u])=>s+u.fieldwork[k].done,0)}]))}
  function nationalPanel() {
    const n = D.national.n;
    panel.innerHTML = `<h3 style="margin:4px 0 6px">${Object.values(n).reduce((a, b) => a + b, 0).toLocaleString('en-GB')} completed interviews</h3>
      <div class="kv">${['pwtb', 'fam', 'com', 'hw'].map(k => `<span><span class="dot" style="background:${GCOL[k]};margin-right:8px"></span>${GLAB[k]}</span><b>${n[k].toLocaleString('en-GB')}</b>`).join('')}</div>
      <h3 style="margin:18px 0 6px;font-size:20px">Regions ranked</h3><div class="bars" id="rank"></div>`;
    const rk = regionsFC.features.map(f => [f.properties.r, regVal(f.properties.r)]).filter(d => d[1] != null).sort((a, b) => b[1] - a[1]);
    $('#rank').innerHTML = rk.map(([r, v]) => bar(`<a style="color:inherit;cursor:pointer" data-r="${r}">${r}</a>`, v, ind.ramp[1])).join('');
    $$('#rank a').forEach(a => a.onclick = () => zoomRegion(a.dataset.r));
  }
  function regionPanel(r) {
    const us = Object.entries(D.units).filter(([, u]) => u.region === r);
    panel.innerHTML = `<h3 style="margin:4px 0 8px">${r} region</h3>${countsBlock(currentCounts(us))}<h3 style="margin:16px 0 6px;font-size:20px">Indicators · 22 Dec 2026</h3>${indBlock(D.sub[r])}
      <h3 style="margin:16px 0 6px;font-size:20px">TB units (${us.length})</h3><div class="bars">${us.map(([c, u]) => { const v = valRec(u, true); return bar(`<a style="color:inherit;cursor:pointer" data-u="${c}">${u.name.replace(/Health Cent(re|er)/, 'HC')}</a>`, v, ind.ramp[1]); }).join('')}</div>`;
    $$('#panel a[data-u]').forEach(a => a.onclick = () => openUnit(a.dataset.u));
  }
  function districtPanel(dn) {
    const us = Object.entries(D.units).filter(([, u]) => u.map_district === dn);
    panel.innerHTML = `<h3 style="margin:4px 0 8px">${dn} district</h3>${countsBlock(currentCounts(us))}<h3 style="margin:16px 0 6px;font-size:20px">Indicators · 22 Dec 2026</h3>${indBlock(D.districts[dn])}
      <h3 style="margin:16px 0 6px;font-size:20px">Sampled TB units</h3>${us.length ? us.map(([c, u]) => `<div><a style="color:var(--gold);cursor:pointer" data-u="${c}">${u.name}</a> <span class="uncap">DTU ${c}</span></div>`).join('') : '<p class="uncap">No sampled TB unit in this district.</p>'}`;
    $$('#panel a[data-u]').forEach(a => a.onclick = () => openUnit(a.dataset.u));
  }
  function unitPanel(code) {
    const u = D.units[code], f = u.fieldwork;
    const st = ['pwtb', 'fam', 'com', 'hw'].map(g => {
      const o = f[g].other, oth = Object.entries(o).map(([k, v]) => `${v} ${k.replace(/_/g, ' ')}`).join(', ');
      const pctv = u.target[g] ? f[g].done / u.target[g] * 100 : 0;
      return `<div class="b"><span style="color:${GCOL[g]}">${GLAB[g]}</span><span class="t"><i style="width:${Math.min(100, pctv)}%;background:${GCOL[g]}"></i></span><b style="text-align:right">${f[g].done}/${u.target[g]}</b></div>${oth ? `<div class="uncap" style="margin:-2px 0 6px 180px">also: ${oth}</div>` : ''}`;
    }).join('');
    panel.innerHTML = `<h3 style="margin:4px 0 2px">${u.name}</h3><div class="uncap">DTU ${code} · ${u.district} · ${u.region}${u.loc_basis && u.loc_basis !== 'facility' ? ' · map position approximate' : ''}</div>
      <h3 style="margin:14px 0 4px;font-size:20px">Completed interviews against target</h3><div class="bars">${st}</div>
      <h3 style="margin:14px 0 6px;font-size:20px">Indicators · 22 Dec 2026</h3>${indBlock(u.ind)}`;
  }
  sel.value = 0;
  sel.onchange = () => { ind = IND[+sel.value]; paint(); if (level === 'nation') nationalPanel(); else if (level === 'region') regionPanel(curReg); };
  const thrEl = $('#thr'); thrEl.oninput = () => { thr = +thrEl.value; $('#thrv').textContent = thr ? thr + '%' : 'off'; paint(); };
  const dl = $('#searchList');
  const opts = [...regionsFC.features.map(f => ['Region: ' + f.properties.r, () => zoomRegion(f.properties.r)]),
    ...distFC.features.map(f => ['District: ' + f.properties.d, () => zoomDistrict(f.properties.d)]),
    ...Object.entries(D.units).map(([c, u]) => [`TB unit: ${u.name} (DTU ${c})`, () => openUnit(c)])];
  opts.forEach(([t]) => { const o = document.createElement('option'); o.value = t; dl.appendChild(o); });
  $('#search').addEventListener('change', e => { const o = opts.find(x => x[0] === e.target.value); if (o) { o[1](); e.target.value = ''; e.target.blur(); } });
  svg.on('click', e => { if (e.target === svg.node() && level !== 'nation') { if (level === 'unit' || level === 'district') zoomRegion(curReg); else nation(); } });
  window.MAP = {enter() { if (level === 'nation') nation(); }, nation, zoomRegion, zoomDistrict, openUnit};
  nation();
}
})();

