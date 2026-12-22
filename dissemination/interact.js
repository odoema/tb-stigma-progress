/* Interaction layer: every element on every slide responds to a click.
   - [data-d] elements and the live infographics open a detail card
   - chart marks are highlighted and their values shown
   - headings show the speaker note, kickers open the slide overview, sources open in full
   - numbers replay their count, any other block is brought into focus */
(function boot() {
'use strict';
if (!window.__deck) { setTimeout(boot, 50); return; }
const DK = window.__deck;
const {slides, R, STATIC, RM} = DK;
const stage = document.getElementById('stage');
if (STATIC) document.body.classList.add('static');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const RED = '#C8102E', GOLD = '#E8A400', INK = '#2B2B2B', BLUE = '#3E6A8A', GREY = '#6B6B6B';
const tcol = c => c === GOLD ? '#9A6B00' : c;

/* ---------- detail card ---------- */
const pop = document.createElement('div'); pop.id = 'pop'; pop.setAttribute('role', 'dialog'); stage.appendChild(pop);
let popFor = null;
function scale() { return stage.getBoundingClientRect().width / 1600; }
function local(r) { const s = stage.getBoundingClientRect(), k = scale(); return {x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k}; }
function open(el, title, html, accent) {
  pop.innerHTML = `<button class="px" aria-label="Close">×</button>${title ? `<h4 style="${accent ? `color:${tcol(accent)}` : ''}">${esc(title)}</h4>` : ''}<div class="pb">${html}</div>`;
  pop.style.borderTopColor = accent || RED;
  pop.classList.add('open'); popFor = el;
  pop.querySelector('.px').onclick = e => { e.stopPropagation(); close(); };
  const W = 1600, H = 900, pw = Math.min(560, pop.offsetWidth || 480), ph = pop.offsetHeight;
  const b = el ? local(el.getBoundingClientRect()) : {x: W / 2 - 1, y: H / 2 - 1, w: 2, h: 2};
  let x = b.x + b.w + 24, y = b.y + b.h / 2 - ph / 2;
  if (x + pw > W - 30) x = b.x - pw - 24;
  if (x < 30) { x = Math.min(Math.max(30, b.x + b.w / 2 - pw / 2), W - pw - 30); y = b.y + b.h + 18; if (y + ph > H - 60) y = b.y - ph - 18; }
  y = Math.max(200, Math.min(y, H - ph - 60));
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
function close() { pop.classList.remove('open'); popFor = null; clearSpot(); }
window.__pop = {open, close};

/* ---------- focus ---------- */
function clearSpot() { $$('.spot,.dim,.pick,.mute').forEach(e => e.classList.remove('spot', 'dim', 'pick', 'mute')); }
function spot(el) {
  clearSpot(); el.classList.add('spot');
  const p = el.parentElement; if (p) [...p.children].forEach(c => { if (c !== el && !c.classList.contains('notes')) c.classList.add('dim'); });
}
function pulse(el) { if (RM) return; el.animate([{transform: 'scale(1)'}, {transform: 'scale(1.06)'}, {transform: 'scale(1)'}], {duration: 380, easing: 'ease-out'}); }

/* ---------- describing chart data ---------- */
const isCol = v => typeof v === 'string' && /^(#|rgb)/.test(v);
const GL = {pwtb: 'People with TB', fam: 'Family members', com: 'Community residents', hw: 'Health care workers'};
function describe(d, ctx) {
  if (d == null) return '';
  if (typeof d !== 'object') return `<p class="big">${esc(GL[d] || d)}</p>${ctx ? `<p>${esc(ctx)}</p>` : ''}`;
  if (Array.isArray(d)) {
    const parts = d.filter(v => (typeof v === 'string' && !isCol(v)) || typeof v === 'number').map(v => typeof v === 'number' ? (+v.toFixed(1)).toLocaleString('en-GB') : v);
    return parts.length ? esc(parts.join(' · ')) : '';
  }
  if (d.properties) return describe(d.properties);
  const lab = d.label || d.name || d.lab || d.k || d.r || d.t || '';
  const rows = Object.entries(d).filter(([k, v]) => !['label', 'name', 'lab', 'color', 'col', 'c', 'x', 'y', 'i'].includes(k) && !isCol(v) && (typeof v === 'number' || (typeof v === 'string' && v.length < 60)))
    .slice(0, 5).map(([k, v]) => `<div class="kv"><span>${esc(KEYS[k] || k)}</span><b>${esc(typeof v === 'number' ? (+v.toFixed(1)).toLocaleString('en-GB') + (/pct|^v$/.test(k) ? '%' : '') : v)}</b></div>`);
  return (lab ? `<p class="big">${esc(lab)}</p>` : '') + rows.join('');
}
const KEYS = {v: 'Value', pct: 'Percent', lo: 'Lower 95% CI', hi: 'Upper 95% CI', n: 'Number', sub: 'Note', yes: 'Yes', g: 'Group'};
function textOf(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }

/* ---------- section jumps from outline and dividers ---------- */
function chapterJump(li) {
  const sl = li.closest('.slide'), i = slides.indexOf(sl), items = $$('li', li.parentElement), k = items.indexOf(li);
  const divs = slides.map((s, j) => s.dataset.kind === 'divider' ? j : -1).filter(j => j > 0);
  if (sl.dataset.title === 'Presentation outline') {
    const t = textOf(li).toLowerCase();
    let j = slides.findIndex(s => s.dataset.kind !== 'divider' && t.split(/[ ,]+/).some(w => w.length > 5 && (s.dataset.title || '').toLowerCase().includes(w)));
    if (j < 0) j = divs[Math.min(k, divs.length - 1)];
    return DK.go(j);
  }
  const ch = sl.dataset.chapter, own = slides.map((s, j) => j).filter(j => j > i && slides[j].dataset.chapter === ch && slides[j].dataset.kind !== 'divider');
  if (!own.length) return;
  const t = textOf(li).toLowerCase();
  let j = own.find(j => t.split(/[ ,:]+/).some(w => w.length > 5 && (slides[j].dataset.title || '').toLowerCase().includes(w)));
  if (j == null) j = own[Math.min(own.length - 1, Math.floor(k * own.length / items.length))];
  DK.go(j);
}

/* ---------- the click handler ---------- */
const BLOCKS = '.f, li, tr, .card, .pan p, .th, .gb > *, .semkey > div, .ringkey > div, .chain > span, .tl > *, .gfacts > div, .grid2 > div, .grid3 > div, img, p, h3';
function ripple(e) {
  if (RM) return; const s = stage.getBoundingClientRect(), k = scale(), d = document.createElement('i');
  d.className = 'rip'; d.style.left = (e.clientX - s.left) / k + 'px'; d.style.top = (e.clientY - s.top) / k + 'px';
  stage.appendChild(d); setTimeout(() => d.remove(), 650);
}
stage.addEventListener('click', e => {
  ripple(e);
  const t = e.target, sl = t.closest('.slide');
  if (!sl || !sl.classList.contains('active')) return;
  if (t.closest('#pop')) return;
  if (t.closest('button, a, input, select, textarea, label, #wdet, .zoomctl, #mapwrap, #panel, .wtabs, [data-own]')) return;
  if (sl.dataset.render === 'map' || sl.dataset.render === 'where' && t.closest('svg')) return;
  if (getComputedStyle(t).cursor === 'pointer' && t.closest('svg') && !t.closest('.live')) { const own = t.__data__ && typeof t.__data__ === 'object'; if (own && sl.dataset.render === 'where') return; }

  // cover: any click moves on
  if (sl.dataset.kind === 'cover' && sl === slides[0]) { DK.go(1); return; }
  // explicit detail
  const dd = t.closest('[data-d]');
  if (dd) { e.stopPropagation(); if (popFor === dd) return close(); spot(dd); pulse(dd); open(dd, dd.dataset.t || '', dd.dataset.d, dd.dataset.c); return; }
  // section lists
  const li = t.closest('li');
  if (li && (sl.dataset.kind === 'divider')) { chapterJump(li); return; }
  // heading: speaker note
  const h2 = t.closest('h2');
  if (h2) { const n = $('.notes', sl); spot(h2); open(h2, 'Speaker note', `<p>${esc(n ? textOf(n) : 'No note for this slide.')}</p>`); return; }
  if (t.closest('.kicker')) { DK.ov(true); return; }
  const foot = t.closest('.foot');
  if (foot) { open(foot, 'Source', `<p>${esc(textOf(foot))}</p>`, GREY); return; }
  // chart marks
  const svg = t.closest('svg');
  if (svg && t !== svg && !t.closest('.live')) {
    let mark = t.tagName === 'tspan' ? t.parentNode : t, d = mark.__data__;
    let grp = mark.parentNode && mark.parentNode.tagName === 'g' && mark.parentNode !== svg ? mark.parentNode : mark;
    if (d == null && grp.__data__ != null) d = grp.__data__;
    clearSpot();
    const sib = grp.parentNode ? [...grp.parentNode.children] : [];
    if (sib.length > 1 && sib.length < 80) sib.forEach(c => { if (c !== grp) c.classList.add('mute'); });
    grp.classList.add('pick');
    const ctxT = textOf(grp).slice(0, 220), html = describe(d, typeof d !== 'object' ? ctxT : '') || (textOf(grp) ? `<p class="big">${esc(textOf(grp))}</p>` : '');
    if (html) open(grp, '', html); else { pop.classList.remove('open'); }
    return;
  }
  // numbers replay their count
  const txt = textOf(t);
  if (t.children.length === 0 && /^[\d.,]+%?$/.test(txt) && txt.length < 10) {
    const v = parseFloat(txt.replace(/,/g, '')), suf = txt.endsWith('%') ? '%' : '', dec = (txt.split('.')[1] || '').replace('%', '').length;
    if (!RM && isFinite(v)) { const t0 = performance.now(); (function f(n) { const k = Math.min(1, (n - t0) / 900), x = v * (1 - Math.pow(1 - k, 3)); t.textContent = (dec ? x.toFixed(dec) : Math.round(x).toLocaleString('en-GB')) + suf; if (k < 1) requestAnimationFrame(f); else t.textContent = txt; })(t0); }
    pulse(t); return;
  }
  // any other block comes into focus
  let blk = t.closest(BLOCKS);
  if (!blk || !sl.contains(blk) || blk === sl) {
    close();
    const gb = $('#gearbox', sl); if (gb) $$('.gr', gb).forEach(x => x.getAnimations().forEach(a => { a.playbackRate = 4; setTimeout(() => a.playbackRate = 1, 1000); }));
    return;
  }
  if (popFor === blk) return close();
  spot(blk); pulse(blk);
  const tx = textOf(blk);
  if (tx.length > 0) open(blk, '', `<p class="big">${esc(tx)}</p>`);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop.classList.contains('open')) { e.stopImmediatePropagation(); close(); } }, true);

/* ---------- live infographic: drivers of stigma ---------- */
const DRV = [
  ['TB–HIV misconceptions', '63% of people with TB said someone assumed they had HIV', RED, ['63% were assumed to have HIV because they had TB', '37% said fear of that assumption affected disclosure or care'], '“The belief that is common is that every patient that has TB is HIV positive, which is actually wrong.”', 'Key informant, Lango'],
  ['Fear of infection', '73% of people with TB kept a distance to avoid spreading it', GOLD, ['73% kept a distance to avoid spreading TB', '46% were refused a shared meal or seat'], '“You drink from your own cup. You use your own things; people fear you because they think you’re going to make them get sick.”', 'In-depth interview, Kigezi'],
  ['Household rejection', '21% said a partner left, threatened to leave, or refused intimacy (of those it applied to)', INK, ['21% said a partner left, threatened to leave, or refused intimacy (of those it applied to)', '17% said stigma affected finding a partner or marrying'], '“A woman was divorced and rejected by her own partner and even her family members.”', 'In-depth interview, Teso'],
  ['Community gossip', '51% met gossip, insults, blame or threats', BLUE, ['51% met gossip, insults, blame or threats', '44% avoided community activities expecting discrimination'], '“Having neighbours and then they know you have TB. When they see you, they run away.”', 'In-depth interview, Teso'],
  ['Breaches of confidentiality', '21% had their diagnosis disclosed without permission', RED, ['21% had their diagnosis disclosed without permission', '14% heard their diagnosis discussed where others could hear', '20% avoided a clinic because going could reveal it'], '“You shouted them, or you humiliate them, go back and buy a mask ... Those are things that sometimes turn them off.”', 'Key informant, Kampala'],
  ['Poverty', '26% lost work, customers or income because of TB', GOLD, ['26% lost work, customers or income because of TB', 'Food and transport costs push people to present late'], '“There is no money, there is no food, I cannot work, I’m weak.”', 'In-depth interview, Karamoja'],
  ['Institutional constraints', 'Staff shortages, stock-outs and distant diagnostics', INK, ['Too few staff for TB follow-up', 'Medicine stock-outs and distant diagnostics'], '“The drugs for TB have been there, but the human resource is not there.”', 'Key informant, Teso']];
function drvDetail(i) {
  const [t, , c, pts, q, who] = DRV[i];
  return `<ul>${pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul><blockquote>${esc(q)}<cite>${esc(who)}</cite></blockquote>`;
}
R.drivers = function (s) {
  const box = $('#drvbox', s); if (box.dataset.done) return; box.dataset.done = 1;
  const W = 1500, H = 640, cx = 750, cy = 320, Rr = 205, r = 76;
  const pts = DRV.map((d, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 7; return [cx + Rr * Math.cos(a), cy + Rr * Math.sin(a)]; });
  let g = '', defs = '';
  DRV.forEach((d, i) => {
    const a0 = -Math.PI / 2 + i * 2 * Math.PI / 7, a1 = a0 + 2 * Math.PI / 7, [x0, y0] = [cx + Rr * Math.cos(a0), cy + Rr * Math.sin(a0)], [x1, y1] = [cx + Rr * Math.cos(a1), cy + Rr * Math.sin(a1)];
    defs += `<linearGradient id="dlk${i}" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"><stop offset="0" stop-color="${d[2]}"/><stop offset="1" stop-color="${DRV[(i + 1) % 7][2]}"/></linearGradient>`;
    g += `<path d="M${x0},${y0} A${Rr},${Rr} 0 0 1 ${x1},${y1}" fill="none" stroke="url(#dlk${i})" stroke-width="24" stroke-linecap="round" opacity=".9"/>`;
  });
  g += `<circle cx="${cx}" cy="${cy}" r="${Rr}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="6 30" class="flow"/>`;
  const right = [0, 1, 2, 3], left = [6, 5, 4];
  const lab = [];
  [['R', right], ['L', left]].forEach(([side, ids]) => ids.forEach((i, k) => {
    const ly = 50 + k * (H - 140) / (ids.length - 1), [x, y] = pts[i], lx = side === 'R' ? 1065 : 435, anc = side === 'R' ? 'start' : 'end';
    lab.push(`<g class="dl" data-i="${i}"><line x1="${side === 'R' ? x + r + 14 : x - r - 14}" y1="${y}" x2="${lx + (side === 'R' ? -12 : 12)}" y2="${ly - 8}" stroke="${DRV[i][2]}" stroke-width="2.5" stroke-dasharray="3 6"/>
      <text x="${lx}" y="${ly}" text-anchor="${anc}" font-size="25" font-weight="800" fill="${tcol(DRV[i][2])}">${esc(DRV[i][0])}</text>
      ${wrap(DRV[i][1], 32).map((l, j) => `<text x="${lx}" y="${ly + 30 + j * 25}" text-anchor="${anc}" font-size="19" fill="#555">${esc(l)}</text>`).join('')}
      <rect x="${side === 'R' ? lx - 6 : lx - 390}" y="${ly - 30}" width="396" height="${40 + 25 * wrap(DRV[i][1], 32).length}" fill="transparent"/></g>`);
  }));
  const rings = pts.map(([x, y], i) => `<g class="dr" data-i="${i}" style="--d:${i * 0.12}s"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${DRV[i][2]}" stroke-width="22"/><text x="${x}" y="${y + 19}" text-anchor="middle" font-size="54" font-weight="900" fill="${tcol(DRV[i][2])}">${i + 1}</text></g>`).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="1440" height="${H * 1440 / W}"><defs>${defs}<filter id="dsh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-opacity=".18"/></filter></defs>${g}<g filter="url(#dsh)">${rings}</g>
    <text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="30" font-weight="800" fill="${INK}">Drivers of</text><text x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="30" font-weight="800" fill="${RED}">TB stigma</text>${lab.join('')}</svg>`;
  $$('.dr, .dl', box).forEach(el => el.addEventListener('click', e => {
    e.stopPropagation(); const i = +el.dataset.i, ring = $(`.dr[data-i="${i}"]`, box);
    $$('.dr, .dl', box).forEach(x => x.classList.toggle('mute', +x.dataset.i !== i));
    pulse(ring); open(ring, `${i + 1} · ${DRV[i][0]}`, drvDetail(i), DRV[i][2]);
  }));
};
function wrap(s, n) { const o = []; let c = ''; s.split(' ').forEach(w => { if (c && (c + ' ' + w).length > n) { o.push(c); c = w; } else c = (c + ' ' + w).trim(); }); if (c) o.push(c); return o; }

/* ---------- live infographic: four voices ---------- */
const VOC = [
  ['Interpersonal', '“They are kept in a different room very far. Even sometimes food is given to this person and pushed through the door.”', 'Key informant, West Nile', RED,
    ['Isolation and withdrawal of care at home', 'Fear of disclosure, self-stigma and emotional toll'], 'Selective disclosure, faith and peer support'],
  ['Community', '“TB stigma mainly occurs through gossip. If a neighbour knows that his other neighbour is sick, they tell the other people around.”', 'Focus group, Bukedi', GOLD,
    ['Misconceptions: TB as HIV, heredity, witchcraft and poverty', 'Gossip, exclusion and the visibility of TB and its treatment'], 'People are welcomed back once treatment is complete'],
  ['Institutional', '“Those days we used to treat TB patients; they came in a separate clinic alone and everyone would know.”', 'Key informant, Bunyoro', BLUE,
    ['Health-worker conduct, privacy and confidentiality', 'Service design: visible, fragmented or community-based care'], 'Community-based DOT and VHT follow-up protect privacy'],
  ['Structural', '“I am willing to swallow the drugs but I don’t have what to eat.”', 'Key informant, Karamoja', INK,
    ['Poverty, food, transport and late presentation', 'Thin staffing, funding, diagnostics and supplies'], 'Nutrition and transport support keep people in care']];
R.voices = function (s) {
  const box = $('#vocbox', s); if (box.dataset.done) return; box.dataset.done = 1;
  box.innerHTML = VOC.map((v, i) => `<div class="vb" data-i="${i}" style="--c:${v[3]};--tc:${v[3] === GOLD ? INK : '#fff'};left:${300 + i * 110}px;top:${i * 148}px;--d:${i * .18}s">
    <div class="vn" style="color:${tcol(v[3])}">0${i + 1}<small>${esc(v[2])}</small></div>
    <div class="vq"><b>${esc(v[0].toUpperCase())}</b><p>${esc(v[1])}</p></div></div>`).join('');
  $$('.vb', box).forEach(el => el.addEventListener('click', e => {
    e.stopPropagation(); const i = +el.dataset.i, v = VOC[i];
    $$('.vb', box).forEach(x => x.classList.toggle('mute', x !== el));
    open($('.vq', el), `Theme ${i + 1} · ${v[0]}`, `<p class="lbl">What participants described</p><ul>${v[4].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="lbl">What helps</p><p>${esc(v[5])}</p>`, v[3]);
  }));
};

/* ---------- live infographic: turning gears ---------- */
const GEARS = [
  ['Training CHEWs, VHTs and peer educators', RED, [620, 470], 250, 18, 1, [['Sensitisation and training of CHEWs, VHTs and TB peer educators', 53427268593]]],
  ['Community outreaches and dialogues', GOLD, [978, 330], 205, 15, -1, [['Community outreaches at parish and village level', 35884078140], ['Community dialogues at sub-county level', 3150205109], ['Outreaches at hospitals and HC IVs', 140009116]]],
  ['Radio, TV, social media and IEC', INK, [978, 700], 140, 11, 1, [['Community radio', 7875512771], ['Printing and dissemination of IEC materials', 1100801064], ['Regional radio adverts', 359612455], ['TV campaigns', 143844982], ['Social media campaigns', 35961246]]],
  ['Systems: devices, supervision and M&E', BLUE, [340, 222], 105, 9, -1, [['Digital devices for data collection', 204400000], ['Routine supervision', 70004558], ['Monitoring and evaluation', 35002279]]],
  ['Counselling and referral hotline', GREY, [312, 700], 100, 9, -1, [['Hotline for counselling and referral', 80912802]]]];
const TOT = 102507613115;
const bn = v => v >= 1e9 ? (v / 1e9).toFixed(v >= 1e10 ? 1 : 2) + ' bn' : (v / 1e6).toFixed(0) + ' m';
const pc = v => { const p = v / TOT * 100; return p >= 1 ? p.toFixed(0) + '%' : p >= .1 ? p.toFixed(1) + '%' : p.toFixed(2) + '%'; };
function gearPath(r, n) {
  const ri = r * .86, tw = Math.PI / n * .55, p = [];
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; [[a - tw * 1.25, ri], [a - tw * .7, r], [a + tw * .7, r], [a + tw * 1.25, ri]].forEach(([aa, rr]) => p.push(`${(rr * Math.cos(aa)).toFixed(1)},${(rr * Math.sin(aa)).toFixed(1)}`)); }
  return p.join(' ');
}
R.gears = function (s) {
  const box = $('#gearbox', s); if (box.dataset.done) return; box.dataset.done = 1;
  const W = 1500, H = 900;
  let g = '';
  GEARS.forEach(([nm, c, [x, y], r, n, dir, items], i) => {
    const v = items.reduce((a, b) => a + b[1], 0), fs = Math.max(30, r * .34);
    g += `<g class="gear" data-i="${i}" transform="translate(${x},${y})">
      <g class="gr" style="--t:${(n * 1.3).toFixed(1)}s;animation-direction:${dir > 0 ? 'normal' : 'reverse'}"><polygon points="${gearPath(r, n)}" fill="${c}"/><circle r="${r * .86 * .8}" fill="#fff"/><circle r="${r * .86 * .8}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="3 7" opacity=".6"/></g>
      <text y="${fs * .3}" text-anchor="middle" font-size="${fs}" font-weight="900" fill="${tcol(c)}">${pc(v)}</text>
      ${i === 0 ? `<text y="${fs * .3 + 42}" text-anchor="middle" font-size="24" font-weight="800" fill="${INK}">UGX ${bn(v)}</text>` : ''}</g>`;
  });
  const L = [[1, 1200, 300], [2, 1150, 690], [3, 470, 120]];
  L.forEach(([i, x, y]) => { const G = GEARS[i], v = G[6].reduce((a, b) => a + b[1], 0); g += `<g class="gl" data-i="${i}"><text x="${x}" y="${y}" font-size="26" font-weight="800" fill="${tcol(G[1])}">UGX ${bn(v)}</text>${wrap(G[0], i === 1 ? 18 : 24).map((l, j) => `<text x="${x}" y="${y + 34 + j * 30}" font-size="23" fill="${INK}">${esc(l)}</text>`).join('')}</g>`; });
  g += `<g class="gl" data-i="0">${wrap(GEARS[0][0], 18).map((l, j) => `<text x="60" y="${455 + j * 32}" font-size="25" font-weight="800" fill="${INK}">${esc(l)}</text>`).join('')}<line x1="300" y1="470" x2="372" y2="470" stroke="${RED}" stroke-width="3"/></g>`;
  g += `<g class="gl" data-i="4"><text x="60" y="845" font-size="25" font-weight="800" fill="${GREY}">UGX ${bn(80912802)}<tspan dx="14" font-size="23" font-weight="400" fill="${INK}">Counselling and referral hotline</tspan></text></g>`;
  g += `<text x="1440" y="885" font-size="20" fill="${GREY}" text-anchor="end">Click a gear for its interventions. Gear sizes are indicative.</text>`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${1440 * 0.68}" height="${H * 1440 * 0.68 / W}"><defs><filter id="gsh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-opacity=".25"/></filter></defs><g filter="url(#gsh)">${g}</g></svg>`;
  $$('.gear, .gl', box).forEach(el => el.addEventListener('click', e => {
    e.stopPropagation(); const i = +el.dataset.i, G = GEARS[i], gear = $(`.gear[data-i="${i}"]`, box);
    $$('.gear, .gl', box).forEach(x => x.classList.toggle('mute', +x.dataset.i !== i));
    $$('.gr', box).forEach(x => x.getAnimations().forEach(a => { a.playbackRate = 5; setTimeout(() => a.playbackRate = 1, 1200); }));
    const tot = G[6].reduce((a, b) => a + b[1], 0);
    open(gear, G[0], `<p class="big">UGX ${bn(tot)} · USD ${(tot / 4000 / 1e6).toFixed(2)} m · ${pc(tot)} of the plan</p><table>${G[6].map(([n, v]) => `<tr><td>${esc(n)}</td><td>UGX ${bn(v)}</td><td>${pc(v)}</td></tr>`).join('')}</table>`, G[1]);
  }));
};
const cs = slides[DK.cur()]; if (cs && R[cs.dataset.render] && ['drivers','voices','gears'].includes(cs.dataset.render)) R[cs.dataset.render](cs);
})();
