// Field map section (study team only).
// The map data is published encrypted (data/field_map.enc.json). Signing in derives the key from the
// team email and password in this browser (PBKDF2-SHA256 + AES-GCM); nothing is sent anywhere and
// nothing is stored. Without the right email and password the file cannot be read.
(function () {
  const ENC_URL = 'data/field_map.enc.json';
  const D3_URL = 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js';
  const root = document.getElementById('fieldmap-root');
  if (!root) return;

  const css = `
  #fieldmap-root .fm-login{max-width:420px;margin:6px auto 4px;border:1px solid var(--line,#e2e6ec);border-radius:12px;padding:20px 22px;background:var(--panel,#fff)}
  #fieldmap-root .fm-login h3{margin:0 0 4px;font-size:17px}
  #fieldmap-root .fm-login p{margin:0 0 14px;font-size:13px;color:var(--muted,#666)}
  #fieldmap-root .fm-login label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}
  #fieldmap-root .fm-login input{width:100%;font:inherit;padding:9px 10px;border:1px solid #cfd5dd;border-radius:8px}
  #fieldmap-root .fm-login button{margin-top:14px;width:100%;padding:10px;font:inherit;font-weight:600;border-radius:8px;border:0;background:#1b4f8a;color:#fff;cursor:pointer}
  #fieldmap-root .fm-login button[disabled]{opacity:.6;cursor:wait}
  #fieldmap-root .fm-msg{min-height:18px;margin-top:10px;font-size:13px;color:#b42318}
  #fieldmap-root .fm-lock{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;font-size:13px;color:var(--muted,#666)}
  #fieldmap-root .fm-controls{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;border:1px solid var(--line,#e2e6ec);border-radius:10px;padding:10px 12px;background:var(--panel,#fff)}
  #fieldmap-root .fm-controls label{font-size:12px;color:var(--muted,#666);display:flex;flex-direction:column;gap:3px}
  #fieldmap-root select,#fieldmap-root input[type=date]{font:inherit;padding:5px 8px;border:1px solid #cfd5dd;border-radius:6px;background:#fff;min-width:120px}
  #fieldmap-root .fm-btn{font:inherit;padding:6px 12px;border:1px solid #cfd5dd;border-radius:6px;background:#fff;cursor:pointer}
  #fieldmap-root .fm-legend{display:flex;gap:6px;flex-wrap:wrap}
  #fieldmap-root .fm-lg{display:flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid var(--line,#e2e6ec);border-radius:16px;cursor:pointer;user-select:none;background:#fff;font-size:13px}
  #fieldmap-root .fm-lg.off{opacity:.4}
  #fieldmap-root .fm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}
  #fieldmap-root .fm-kpi{border:1px solid var(--line,#e2e6ec);border-radius:10px;padding:10px 12px;background:var(--panel,#fff)}
  #fieldmap-root .fm-kpi .v{font-size:22px;font-weight:700}#fieldmap-root .fm-kpi .l{font-size:12px;color:var(--muted,#666)}
  #fieldmap-root .fm-main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:12px}
  @media(max-width:900px){#fieldmap-root .fm-main{grid-template-columns:1fr}}
  #fieldmap-root .fm-mapbox{position:relative;border:1px solid var(--line,#e2e6ec);border-radius:10px;overflow:hidden;background:#fbfcfd}
  #fieldmap-root svg.fm-map{display:block;width:100%;height:640px;cursor:grab}
  #fieldmap-root .fm-district{stroke:#fff;stroke-width:.5}#fieldmap-root .fm-district:hover{stroke:#191919;stroke-width:1.2}#fieldmap-root .fm-outline{fill:none;stroke:#5b6573;stroke-width:2.4}#fieldmap-root .fm-rlab{pointer-events:none;text-anchor:middle;fill:#1f2933;paint-order:stroke;stroke:rgba(255,255,255,.85);stroke-linejoin:round}#fieldmap-root .fm-rlab .n{font-weight:700}#fieldmap-root .fm-rlab .s{fill:#4b5563}
  #fieldmap-root .fm-pt{stroke:#191919;cursor:pointer}
  #fieldmap-root .fm-zoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:4px}
  #fieldmap-root .fm-zoom button{width:32px;height:32px;padding:0;font-size:18px;line-height:1;border:1px solid #cfd5dd;border-radius:6px;background:#fff;cursor:pointer}
  #fieldmap-root .fm-scale{border-top:1px solid var(--line,#e2e6ec);background:#fff;padding:8px 12px;font-size:12px;color:var(--muted,#666)}
  #fieldmap-root .fm-ramp{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:4px 12px;margin-top:6px}#fieldmap-root .fm-ramp div{display:flex;align-items:center;gap:4px;white-space:nowrap}#fieldmap-root .fm-ramp i{width:10px;height:10px;border-radius:2px;display:inline-block;border:1px solid rgba(0,0,0,.08)}
  #fieldmap-root .fm-detail{border:1px solid var(--line,#e2e6ec);border-radius:10px;padding:12px 14px;background:var(--panel,#fff);font-size:13px}
  #fieldmap-root .fm-detail h4{margin:0 0 8px;font-size:15px}
  #fieldmap-root .fm-detail dl{margin:0;display:grid;grid-template-columns:105px 1fr;gap:4px 8px}#fieldmap-root .fm-detail dt{color:var(--muted,#666)}#fieldmap-root .fm-detail dd{margin:0;word-break:break-word}
  #fieldmap-root .fm-flag{display:inline-block;background:#fff4e5;color:#b54708;border:1px solid #f1d8a0;border-radius:10px;padding:1px 7px;font-size:11px;margin:2px 3px 0 0}
  #fieldmap-root h4.fm-h{font-size:15px;margin:18px 0 6px}
  #fieldmap-root table.fm-t{width:100%;border-collapse:collapse;font-size:13px}
  #fieldmap-root table.fm-t th,#fieldmap-root table.fm-t td{padding:6px 8px;border-bottom:1px solid var(--line,#e2e6ec);text-align:left}
  #fieldmap-root table.fm-t th{color:var(--muted,#666);font-weight:600;cursor:pointer;white-space:nowrap}
  #fieldmap-root .num{text-align:right}
  #fieldmap-root .fm-who{color:#1b4f8a;font-weight:600;cursor:pointer;text-decoration:underline;text-decoration-color:#9db7d6;text-underline-offset:2px;background:none;border:0;padding:0;font:inherit}
  #fieldmap-root .fm-who:hover{color:#0f2a4a}
  #fieldmap-root .fm-ra{scroll-margin-top:80px;border:2px solid #1b4f8a;border-radius:12px;padding:14px 16px;margin:0 0 12px;background:#f7faff}
  #fieldmap-root .fm-ra-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap}
  #fieldmap-root .fm-ra h3{margin:0;font-size:19px;color:#0f2a4a}#fieldmap-root .fm-ra .sub{font-size:12.5px;color:#5b6675;margin-top:2px}
  #fieldmap-root .fm-ra-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}
  #fieldmap-root .fm-ra-k div{background:#fff;border:1px solid #dbe3ee;border-radius:9px;padding:8px 10px}
  #fieldmap-root .fm-ra-k b{display:block;font-size:20px;color:#0f2a4a}#fieldmap-root .fm-ra-k span{font-size:11.5px;color:#5b6675}
  #fieldmap-root .fm-ra-k small{display:block;font-size:11px;color:#7a8594;margin-top:2px}
  #fieldmap-root .fm-ra-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
  #fieldmap-root .fm-ra-cols h5{margin:4px 0 6px;font-size:13px;color:#0f2a4a}
  #fieldmap-root .fm-ra-bar{display:grid;grid-template-columns:minmax(110px,40%) 1fr 30px;gap:6px;align-items:center;font-size:12.5px;margin:3px 0}
  #fieldmap-root .fm-ra-bar i{display:block;height:9px;border-radius:5px;background:#1b4f8a}#fieldmap-root .fm-ra-bar.sel{font-weight:700}#fieldmap-root .fm-ra-bar.sel i{background:#c8a24a}
  #fieldmap-root .fm-ra-chk{margin:10px 0 0;padding:8px 10px;border-radius:8px;font-size:13px}
  #fieldmap-root .fm-ra-chk.ok{background:#e8f5ec;color:#127a3e}#fieldmap-root .fm-ra-chk.warn{background:#fff4e5;color:#8a4b06}
  #fieldmap-root .fm-note{font-size:12px;color:var(--muted,#666);margin-top:10px;line-height:1.5}
  .fm-tip{position:fixed;pointer-events:none;background:#191919;color:#fff;padding:7px 10px;border-radius:6px;font-size:12px;line-height:1.45;max-width:280px;display:none;z-index:50}
  .fm-tip .t{font-weight:600}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- sign in ----------
  root.innerHTML = `<form class="fm-login" autocomplete="on">
      <h3>Study team sign-in</h3>
      <p>The field map shows where interviews took place and who conducted them, so it is restricted to the study team.</p>
      <label for="fm-email">Email</label><input id="fm-email" type="email" autocomplete="username" required>
      <label for="fm-pass">Password</label><input id="fm-pass" type="password" autocomplete="current-password" required>
      <button type="submit">Open the field map</button>
      <div class="fm-msg" role="alert"></div>
    </form>`;
  const form = root.querySelector('form'), msg = root.querySelector('.fm-msg'), btn = root.querySelector('button');
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    msg.textContent = ''; btn.disabled = true; btn.textContent = 'Checking…';
    try {
      const r = await fetch(ENC_URL + '?t=' + Date.now(), {cache: 'no-store'});
      if (!r.ok) throw new Error('nofile');
      const doc = await r.json();
      const email = root.querySelector('#fm-email').value.trim().toLowerCase();
      const pass = root.querySelector('#fm-pass').value;
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(email + '\n' + pass), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: b64(doc.salt), iterations: doc.iter}, base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
      let plain;
      try { plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64(doc.iv)}, key, b64(doc.ct)); }
      catch (_) { throw new Error('badpass'); }
      const json = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      const payload = JSON.parse(json);
      root.querySelector('#fm-pass').value = '';
      if (!window.d3) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = D3_URL; s.onload = ok; s.onerror = () => no(new Error('d3')); document.head.appendChild(s); });
      showMap(payload.data, payload.geo, doc.updated);
      try { window.dispatchEvent(new CustomEvent('tb-team-unlock', {detail: {email, pass}})); } catch (_) {}   // also opens interview time intelligence
    } catch (err) {
      msg.textContent = err.message === 'badpass' ? 'Email or password not recognised.'
        : err.message === 'nofile' ? 'The field map has not been published yet. Try again later.'
        : err.message === 'd3' ? 'Could not load the map library. Check your internet connection.'
        : 'Something went wrong opening the map. Please try again.';
      btn.disabled = false; btn.textContent = 'Open the field map';
    }
  });

  // ---------- map ----------
  function showMap(DATA, GEO, updated) {
    const d3 = window.d3;
    root.innerHTML = `
      <div class="fm-lock"><span class="fm-upd"></span><button type="button" class="fm-btn fm-signout">Sign out</button></div>
      <div class="fm-controls">
        <div class="fm-legend"></div>
        <label>Status<select class="fm-status"><option value="completed">Completed only</option><option value="all">All submissions</option><option value="other">Not completed</option></select></label>
        <label>From<input type="date" class="fm-from"></label>
        <label>To<input type="date" class="fm-to"></label>
        <label>Region<select class="fm-region"><option value="">All regions</option></select></label>
        <label>Interviewer<select class="fm-int"><option value="">All interviewers</option></select></label>
        <button type="button" class="fm-btn fm-reset">Reset</button>
      </div>
      <div class="fm-kpis">
        <div class="fm-kpi"><div class="v" data-k="n">0</div><div class="l">Interviews on the map</div></div>
        <div class="fm-kpi"><div class="v" data-k="u">0</div><div class="l">TB units with interviews</div></div>
        <div class="fm-kpi"><div class="v" data-k="i">0</div><div class="l">Interviewers active</div></div>
        <div class="fm-kpi"><div class="v" data-k="g">0</div><div class="l">Without GPS</div></div>
        <div class="fm-kpi"><div class="v" data-k="f">0</div><div class="l">Flagged for checking</div></div>
      </div>
      <div class="fm-ra" hidden></div>
      <div class="fm-main">
        <div class="fm-mapbox"><svg class="fm-map" role="img" aria-label="Map of Uganda showing interview locations"></svg>
          <div class="fm-zoom"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="fit" aria-label="Reset view">&#8634;</button></div>
          <div class="fm-scale">Study regions (hover over an area for its interview count). Hollow markers: no GPS, location estimated<div class="fm-ramp"></div><div class="fm-rampl"></div></div></div>
        <div class="fm-detail"><h4>Interview details</h4><p class="fm-note" style="margin:0">Hover over a point for a summary, or click it to show the details here. Scroll or use + and &minus; to zoom; drag to move.</p></div>
      </div>
      <h4 class="fm-h">Interviewers</h4>
      <div style="overflow-x:auto"><table class="fm-t fm-int-t"><thead><tr>
        <th data-k="name">Interviewer</th><th data-k="ras">Assigned research assistant(s)</th><th data-k="units">TB units</th>
        <th class="num" data-k="n">Interviews</th><th class="num" data-k="pwtb">People with TB</th><th class="num" data-k="fam">Family</th><th class="num" data-k="com">Community</th><th class="num" data-k="hw">Health workers</th>
        <th class="num" data-k="med">Median min</th><th class="num" data-k="short">Short</th><th class="num" data-k="nogps">No GPS</th><th data-k="last">Last interview</th></tr></thead><tbody></tbody></table></div>
      <h4 class="fm-h">Flagged interviews</h4>
      <div style="overflow-x:auto"><table class="fm-t fm-flag-t"><thead><tr><th>Date</th><th>Questionnaire</th><th>TB unit</th><th>Interviewer</th><th>Issue</th><th>Record ID</th></tr></thead><tbody></tbody></table></div>
      <p class="fm-note fm-foot"></p>`;
    const q = s => root.querySelector(s);
    let tipEl = document.querySelector('.fm-tip'); if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'fm-tip'; document.body.appendChild(tipEl); }
    q('.fm-signout').onclick = () => { tipEl.style.display = 'none'; location.reload(); };
    q('.fm-upd').textContent = 'Signed in. Map data updated ' + new Date(updated).toLocaleString('en-GB', {timeZone: 'Africa/Kampala', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) + ' (Kampala time).';

    const COLORS = {pwtb: '#257de0', fam: '#f47230', com: '#00b894', hw: '#f2a600'};
    const SHAPES = {pwtb: d3.symbolCircle, fam: d3.symbolSquare, com: d3.symbolTriangle, hw: d3.symbolDiamond};
    const SHORT = 15, LONG = 180, LOWACC = 50;
    const UG = {minLon: 29.4, maxLon: 35.2, minLat: -1.6, maxLat: 4.4};
    const who = p => p.ini || 'Initials not recorded';
    const P = DATA.points.map((p, i) => {
      const flags = [];
      if (p.est) flags.push('No GPS: location estimated'); else if (p.lat == null) flags.push('No GPS');
      else if (p.lon < UG.minLon || p.lon > UG.maxLon || p.lat < UG.minLat || p.lat > UG.maxLat) flags.push('GPS outside Uganda');
      if (p.acc != null && p.acc > LOWACC) flags.push('GPS accuracy ' + p.acc + ' m');
      if (p.st === 'completed' && p.dur != null && p.dur < SHORT) flags.push('Short: ' + Math.round(p.dur) + ' min');
      if (p.dur != null && p.dur > LONG) flags.push('Open ' + Math.round(p.dur / 60) + ' h before sending');
      if (p.st === 'completed' && !p.ras.length) flags.push('Unit has no assigned RA');
      return Object.assign({i, flags, done: p.st === 'completed'}, p);
    });
    window.TB_POINTS = P; window.dispatchEvent(new Event('tbpoints'));   // lets the page build single-day figures
    // Estimated locations often coincide (e.g. several interviews placed at the same TB unit): give each a slot.
    const stack = {}; P.forEach(p => { if (p.est && p.lat != null) { const key = p.lat + ',' + p.lon; p.jit = stack[key] = (stack[key] == null ? 0 : stack[key] + 1); } });
    const features = GEO && GEO.features ? GEO.features : [];
    // The boundary file's rings run anticlockwise; D3 reads that as "everything except this area", which
    // fills the globe and hides Uganda. Reverse any polygon that comes out larger than a hemisphere.
    const fixPoly = rings => d3.geoArea({type: 'Polygon', coordinates: rings}) > 2 * Math.PI ? rings.map(r => r.slice().reverse()) : rings;
    features.forEach(f => { const g = f.geometry; if (!g) return; if (g.type === 'Polygon') g.coordinates = fixPoly(g.coordinates); else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(fixPoly); });
    // County (geoBoundaries ADM2) -> study region, as used in the unit list.
    const REGION_OF = {};
    Object.entries({
      'Acholi': 'Agago Aruu Aswa Chua Kilak Lamwo Nwoya Omoro',
      'Lango': 'Dokolo Erute Kioga Kole Kwania Maruzi Moroto Otuke Oyam',
      'West Nile': 'Aringa Ayivu Koboko Madi-Okollo Maracha Obongi Okoro Padyere Jonam Terego Vurra|East Moyo|West Moyo',
      'Karamoja': 'Bokora Chekwii Dodoth Jie Labwor Matheniko Pian Pokot',
      'Teso': 'Amuria Bukedea Kaberamaido Kalaki Kasilo Kumi Ngora Serere Soroti Usuk',
      'Bugisu': 'Bubulo Budadiri Bulambuli Bungokho Kongasis Kween Manjiya Tingey',
      'Bukedi': 'Budaka Bunyole Butebo Kibuku Pallisa Samia-Bugwe Tororo|West Budama',
      'Busoga': 'Budiope Bugabula Bugweri Bukooli Bulamogi Bunya Busiki Butembe Buzaaya Kagoma Kigulu Luuka',
      'North Buganda': 'Bamunanika Bbaale Buikwe Buruli Busujju Buvuma Buwekula Kassanda Katikamu Kiboga Mityana Mukono Nakaseke Nakifuma Ntenjeru',
      'South Buganda': 'Bujjumba Bukomansimbi Bukuto Busiro Butambala Gomba Kabula Kakuuto Kalungu Kooki Kyadondo Kyamuswa Kyotera Lwemiyaga Mawogola Mawokota',
      'Kampala': 'Kampala',
      'Bunyoro': 'Bugahya Bugangaizi Buhaguzi Bujenje Buliisa Buruuli Buyaga Buyanja Kibanda',
      'Tooro': 'Bughendra Bukonjo Bunyangabu Burahya Busongora Kibale Kitagwenda Kyaka Mwenge Ntoroko',
      'Ankole': 'Buhweju Bukanga Bunyaruguru Ibanda Igara Isingiro Kajara Kashari Kazo Nyabushozi Ruhaama Ruhinda Rushenyi Rwampara Sheema',
      'Kigezi': 'Bufumbira Bujumbura Kinkiizi Ndorwa Rubabo Rubanda Rukiga'
    }).forEach(([r, list]) => list.split('|').forEach((part, i) => (i ? [part] : part.split(' ')).forEach(n => { REGION_OF[n.toLowerCase()] = r; })));
    const REGION_COL = {'West Nile': '#a9c4ea', 'Acholi': '#8fb0e0', 'Lango': '#c6ddf5', 'Karamoja': '#f6d9bf', 'Teso': '#d3ecc4', 'Bugisu': '#a7dcc9', 'Bukedi': '#d6d9de',
      'Busoga': '#b9dfae', 'North Buganda': '#fbe2a8', 'South Buganda': '#f7ecca', 'Kampala': '#e3ad5c', 'Bunyoro': '#eba7a3', 'Tooro': '#f1bfd8', 'Ankole': '#f8ccd3', 'Kigezi': '#d9c5ea'};
    features.forEach(f => { f._region = REGION_OF[String(f.properties.name).toLowerCase()] || null; });
    P.forEach(p => { if (p.lat != null) { const f = features.find(f => d3.geoContains(f, [p.lon, p.lat])); p.dist = f ? f.properties.name : null; p.gpsRegion = f ? f._region : null; } });

    const state = {groups: new Set(Object.keys(DATA.groups)), status: 'completed', from: DATA.from || '', to: '', region: '', int: '', sel: null};
    Object.entries(DATA.groups).forEach(([g, label]) => {
      const el = document.createElement('div'); el.className = 'fm-lg'; el.dataset.g = g; el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.innerHTML = '<svg width="14" height="14"><path transform="translate(7,7)" stroke="#191919" stroke-width="1"></path></svg><span></span><b></b>';
      el.querySelector('path').setAttribute('d', d3.symbol(SHAPES[g], 90)()); el.querySelector('path').style.fill = COLORS[g];
      el.querySelector('span').textContent = label;
      const toggle = () => { state.groups.has(g) ? state.groups.delete(g) : state.groups.add(g); el.classList.toggle('off', !state.groups.has(g)); render(); };
      el.onclick = toggle; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
      q('.fm-legend').appendChild(el);
    });
    [...new Set(DATA.units.map(u => u.region))].sort().forEach(r => { const o = document.createElement('option'); o.value = r; o.textContent = r; q('.fm-region').appendChild(o); });
    [...new Set(P.map(who))].sort().forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; q('.fm-int').appendChild(o); });
    q('.fm-from').value = state.from;
    q('.fm-status').onchange = e => { state.status = e.target.value; render(); };
    q('.fm-from').onchange = e => { state.from = e.target.value; render(); };
    q('.fm-to').onchange = e => { state.to = e.target.value; render(); };
    q('.fm-region').onchange = e => { state.region = e.target.value; render(); zoomToRegion(); };
    q('.fm-int').onchange = e => { state.int = e.target.value; render(); drawRA(); };
    q('.fm-reset').onclick = () => { Object.assign(state, {groups: new Set(Object.keys(DATA.groups)), status: 'completed', from: DATA.from || '', to: '', region: '', int: ''});
      q('.fm-status').value = 'completed'; q('.fm-from').value = state.from; q('.fm-to').value = ''; q('.fm-region').value = ''; q('.fm-int').value = '';
      root.querySelectorAll('.fm-lg').forEach(l => l.classList.remove('off')); render(); drawRA(); fit(); };
    // Follow the page's "Show data for" day selector (All days or a single fieldwork day).
    const setDay = d => { state.from = d || DATA.from || ''; state.to = d || ''; q('.fm-from').value = state.from; q('.fm-to').value = state.to; };
    if (window.TB_DAY) setDay(window.TB_DAY);
    window.addEventListener('tbday', e => { setDay(e.detail); render(); drawRA(); });
    function passes(p, ignoreGroup) {
      if (!ignoreGroup && !state.groups.has(p.g)) return false;
      if (state.status === 'completed' && !p.done) return false;
      if (state.status === 'other' && p.done) return false;
      if (state.from && p.d && p.d < state.from) return false;
      if (state.to && p.d && p.d > state.to) return false;
      if (state.region && p.region !== state.region) return false;
      if (state.int && who(p) !== state.int) return false;
      return true;
    }

    const svg = d3.select(q('svg.fm-map')); const W = 760, H = 640;
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet');
    const bbox = {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[UG.minLon, UG.minLat], [UG.maxLon, UG.minLat], [UG.maxLon, UG.maxLat], [UG.minLon, UG.maxLat], [UG.minLon, UG.minLat]]]}};
    const proj = d3.geoMercator().fitExtent([[20, 20], [W - 20, H - 20]], features.length ? {type: 'FeatureCollection', features} : bbox);
    const pathG = d3.geoPath(proj);
    const g0 = svg.append('g'), gO = g0.append('g'), gD = g0.append('g'), gL = g0.append('g'), gP = g0.append('g');
    // Country outline: a thick stroke under the filled areas, so only its outer half shows.
    const outline = gO.selectAll('path').data(features).join('path').attr('class', 'fm-outline').attr('d', pathG);
    if (!features.length) g0.insert('path', ':first-child').datum(d3.geoGraticule().step([1, 1])()).attr('d', pathG).attr('fill', 'none').attr('stroke', '#e2e6ec');
    const RAMP = ['#f4f6f9', '#e4e8ee', '#d3d9e2', '#c1c9d4', '#adb7c4', '#98a3b2'];
    const districts = gD.selectAll('path').data(features).join('path').attr('class', 'fm-district').attr('d', pathG)
      .attr('fill', f => REGION_COL[f._region] || '#eef1f5')
      .on('mousemove', (e, f) => tip(e, [f.properties.name + ' county', (f._region || 'Region not mapped'), (f._n || 0) + ' completed interviews shown'])).on('mouseleave', hideTip);
    // Region labels at the area-weighted centre of each region, with the number of TB units sampled there.
    const unitsIn = d3.rollup(DATA.units, v => v.length, u => u.region);
    const labs = [...d3.group(features.filter(f => f._region), f => f._region)].map(([r, fs]) => {
      let a = 0, x = 0, y = 0; fs.forEach(f => { const w = pathG.area(f), c = pathG.centroid(f); if (w > 0 && isFinite(c[0])) { a += w; x += c[0] * w; y += c[1] * w; } });
      return {r, x: x / a, y: y / a, n: unitsIn.get(r) || 0};
    }).filter(l => isFinite(l.x));
    const OFFSET = {'Kampala': [26, 14], 'South Buganda': [-10, 26]};
    const labG = gL.selectAll('text').data(labs).join('text').attr('class', 'fm-rlab')
      .attr('transform', l => { const o = OFFSET[l.r] || [0, 0]; return `translate(${l.x + o[0]},${l.y + o[1]})`; });
    labG.append('tspan').attr('class', 'n').attr('x', 0).text(l => l.r);
    labG.append('tspan').attr('class', 's').attr('x', 0).attr('dy', '1.15em').text(l => l.n ? l.n + ' TB unit' + (l.n === 1 ? '' : 's') : 'not sampled');
    function sizeLabels() { labG.style('font-size', (11.5 / Math.sqrt(k)) + 'px').attr('stroke-width', 3 / k); outline.attr('stroke-width', 2.4 / k); }
    let k = 1;
    const zoom = d3.zoom().scaleExtent([1, 40]).on('zoom', e => { k = e.transform.k; g0.attr('transform', e.transform);
      gP.selectAll('path').attr('d', p => d3.symbol(SHAPES[p.g], 60 / (k * 0.85))()).attr('stroke-width', p => (p.i === state.sel ? 2.5 : p.est ? 1.8 : 1) / k).style('stroke', p => p.est ? COLORS[p.g] : null); districts.attr('stroke-width', .5 / k); sizeLabels(); });
    svg.call(zoom);
    root.querySelector('[data-z=in]').onclick = () => svg.transition().call(zoom.scaleBy, 1.6);
    root.querySelector('[data-z=out]').onclick = () => svg.transition().call(zoom.scaleBy, 1 / 1.6);
    root.querySelector('[data-z=fit]').onclick = () => fit();
    sizeLabels();
    function fit() { svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity); }
    function zoomToRegion() {
      const fs = features.filter(f => f._region === state.region);
      if (!state.region || !fs.length) return fit();
      const [[x0, y0], [x1, y1]] = pathG.bounds({type: 'FeatureCollection', features: fs});
      const s = Math.min(8, 0.85 / Math.max((x1 - x0 + 20) / W, (y1 - y0 + 20) / H));
      svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(s).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    }
    function tip(e, lines) { tipEl.replaceChildren(...lines.map((t, i) => { const d = document.createElement('div'); if (!i) d.className = 't'; d.textContent = t; return d; }));
      tipEl.style.display = 'block'; tipEl.style.left = Math.min(e.clientX + 14, innerWidth - 300) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px'; }
    function hideTip() { tipEl.style.display = 'none'; }
    function details(p) {
      const box = q('.fm-detail'); box.replaceChildren();
      const h = document.createElement('h4'); h.textContent = DATA.groups[p.g] + ' interview'; box.appendChild(h);
      const dl = document.createElement('dl');
      const row = (kk, v) => { const dt = document.createElement('dt'); dt.textContent = kk; const dd = document.createElement('dd'); dd.textContent = v == null || v === '' ? 'Not recorded' : v; dl.append(dt, dd); };
      row('Status', p.st.replace(/_/g, ' ')); row('Date', p.d); row('TB unit', p.unit);
      row('District', p.district); row('Region', p.region);
      row('Map location', p.lat == null ? null : p.dist ? p.dist + ' county' + (p.gpsRegion ? ', ' + p.gpsRegion : '') : 'Outside the boundary map'); row('Interviewer', p.ini); { const dds = dl.querySelectorAll('dd'); const dd = dds[dds.length - 1]; if (dd && dd.textContent === p.ini && p.ini) dd.replaceChildren(whoBtn(who(p))); }
      row('Assigned RA(s)', p.ras.length ? p.ras.join('; ') : 'None assigned');
      row('Duration', p.dur != null ? Math.round(p.dur) + ' minutes' : null); row(p.est ? 'Location' : 'GPS accuracy', p.est ? (p.est.n ? 'Estimated from ' + p.est.n + ' GPS reading' + (p.est.n === 1 ? '' : 's') + ' (' + p.est.basis + ')' : 'Estimated. ' + p.est.basis) : p.acc != null ? p.acc + ' m' : null); row('Record ID', p.id);
      box.appendChild(dl);
      if (p.flags.length) { const f = document.createElement('div'); f.style.marginTop = '8px'; p.flags.forEach(t => { const s = document.createElement('span'); s.className = 'fm-flag'; s.textContent = t; f.appendChild(s); }); box.appendChild(f); }
    }
    let sortKey = 'n', sortDir = -1;
    // ---- Interviewer performance card (click an interviewer's initials anywhere in the field map)
    function whoBtn(name) { const b = document.createElement('button'); b.type = 'button'; b.className = 'fm-who'; b.textContent = name; b.title = 'Show performance for ' + name; b.onclick = e => { e.stopPropagation(); openRA(name); }; return b; }
    function openRA(name) { state.int = name; q('.fm-int').value = name; render(); drawRA(); q('.fm-ra').scrollIntoView({behavior: 'smooth', block: 'start'}); }
    function drawRA() {
      const box = q('.fm-ra'), name = state.int;
      if (!name) { box.hidden = true; box.replaceChildren(); return; }
      const mine = P.filter(p => who(p) === name), done = mine.filter(p => p.done);
      const all = P.filter(p => p.done), med = a => { const v = a.filter(x => x != null); return v.length ? Math.round(d3.median(v)) : null; };
      const days = [...d3.rollup(done, v => v.length, p => p.d)].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      const teamDayCounts = [...d3.rollup(all, v => v.length, who, p => p.d).values()].flatMap(m => [...m.values()]);
      const perDay = days.length ? done.length / days.length : 0, teamPerDay = teamDayCounts.length ? d3.mean(teamDayCounts) : 0;
      const myMed = med(done.map(p => p.dur)), teamMed = med(all.map(p => p.dur));
      const short = done.filter(p => p.dur != null && p.dur < SHORT).length, nogps = mine.filter(p => p.lat == null || p.est).length;
      const refused = mine.filter(p => p.st === 'refused').length, flagged = mine.filter(p => p.flags.length);
      const ras = [...new Set(mine.flatMap(p => p.ras.map(r => r.split(' (')[0])))];
      const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';
      const units = [...d3.rollup(done, v => v.length, p => p.unit)].sort((a, b) => b[1] - a[1]);
      const groups = Object.entries(DATA.groups).map(([g, l]) => [l, done.filter(p => p.g === g).length]).filter(x => x[1]);
      const checks = [];
      if (short) checks.push(short + ' interview' + (short > 1 ? 's' : '') + ' under ' + SHORT + ' minutes');
      if (myMed != null && teamMed && myMed < teamMed * 0.6) checks.push('typical interview (' + myMed + ' min) much shorter than the team (' + teamMed + ' min)');
      if (mine.length && nogps / mine.length > 0.25) checks.push(pc(nogps, mine.length) + ' of submissions without GPS');
      if (perDay && teamPerDay && perDay > teamPerDay * 2 && days.length) checks.push('about ' + perDay.toFixed(1) + ' interviews a day, over twice the team average (' + teamPerDay.toFixed(1) + ')');
      const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
      box.replaceChildren();
      const top = h('div', 'fm-ra-top'), left = h('div');
      left.append(h('h3', '', 'Interviewer ' + name), h('div', 'sub', (ras.length ? 'Assigned research assistant(s) at these units: ' + ras.join(', ') + ' · ' : '') + 'All fieldwork days, all questionnaires'));
      const close = h('button', 'fm-btn', 'Close and show everyone'); close.type = 'button'; close.onclick = () => { state.int = ''; q('.fm-int').value = ''; render(); drawRA(); };
      top.append(left, close); box.appendChild(top);
      const k = h('div', 'fm-ra-k');
      [[done.length, 'completed interviews', pc(done.length, mine.length) + ' of ' + mine.length + ' submissions'],
       [days.length, 'days with interviews', perDay ? perDay.toFixed(1) + ' a day (team ' + teamPerDay.toFixed(1) + ')' : ''],
       [myMed == null ? '—' : myMed + ' min', 'median interview length', teamMed ? 'team median ' + teamMed + ' min' : ''],
       [short, 'short interviews', 'under ' + SHORT + ' minutes'],
       [pc(mine.length - nogps, mine.length), 'with a GPS reading', nogps + ' without'],
       [refused, 'refusals recorded', ''],
       [units.length, 'TB units worked', '']].forEach(([v, l, n]) => { const d = h('div'); d.append(h('b', '', String(v)), h('span', '', l)); if (n) d.appendChild(h('small', '', n)); k.appendChild(d); });
      box.appendChild(k);
      const cols = h('div', 'fm-ra-cols');
      const barList = (title, list, sel) => { const c = h('div'); c.appendChild(h('h5', '', title)); const max = d3.max(list, x => x[1]) || 1;
        if (!list.length) c.appendChild(h('div', 'fm-note', 'None yet.'));
        list.forEach(([lab, v]) => { const r = h('div', 'fm-ra-bar' + (sel && lab === sel ? ' sel' : '')); const i = h('i'); i.style.width = Math.max(4, 100 * v / max) + '%'; const w = h('div'); w.appendChild(i); r.append(h('span', '', lab), w, h('span', 'num', String(v))); c.appendChild(r); }); return c; };
      cols.append(barList('Completed interviews by day', days.map(([d, v]) => [new Date(d + 'T12:00:00').toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short'}), v]), window.TB_DAY ? new Date(window.TB_DAY + 'T12:00:00').toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short'}) : ''),
        barList('By questionnaire', groups), barList('By TB unit', units.map(([u, v]) => [u.replace(/ Health Centre /, ' HC ').replace(/Regional Referral Hospital/, 'RRH'), v])));
      box.appendChild(cols);
      const chk = h('div', 'fm-ra-chk ' + (checks.length ? 'warn' : 'ok'), checks.length ? 'Points for the supervisor to check: ' + checks.join('; ') + '.' : 'No quality concerns in this interviewer\'s submissions.');
      box.appendChild(chk);
      if (flagged.length) { const fl = h('div', 'fm-note'); fl.textContent = flagged.length + ' flagged interview' + (flagged.length > 1 ? 's are' : ' is') + ' listed in "Flagged interviews" below (the table is now showing this interviewer only).'; box.appendChild(fl); }
      box.appendChild(h('div', 'fm-note', 'For supportive supervision within the study team. Do not share outside the team or use to rank individuals. The map and tables below now show this interviewer only.'));
      box.hidden = false;
    }
    function render() {
      const shown = P.filter(p => passes(p)), onMap = shown.filter(p => p.lat != null);
      features.forEach(f => f._n = 0);
      onMap.forEach(p => { if (p.dist && p.done) { const f = features.find(f => f.properties.name === p.dist); if (f) f._n++; } });
      if (!q('.fm-ramp').childElementCount) q('.fm-ramp').replaceChildren(...Object.entries(REGION_COL).map(([r, c]) => { const d = document.createElement('div'), i = document.createElement('i'); i.style.background = c; d.append(i, document.createTextNode(r)); return d; }));
      q('.fm-rampl').textContent = '';
      districts.attr('fill', f => { const c = REGION_COL[f._region] || '#eef1f5'; return !state.region || f._region === state.region ? c : d3.interpolateRgb(c, '#ffffff')(0.65); });
      gP.selectAll('path').data(onMap, p => p.i).join('path').attr('class', 'fm-pt')
        .attr('transform', p => { const [x, y] = proj([p.lon, p.lat]); const a = (p.jit || 0) * 2.4, r = p.jit ? 5 + 2.2 * Math.sqrt(p.jit) : 0; return `translate(${x + r * Math.cos(a)},${y + r * Math.sin(a)})`; })
        .attr('d', p => d3.symbol(SHAPES[p.g], 60 / (k * 0.85))()).style('fill', p => p.est ? '#fff' : COLORS[p.g]).attr('stroke-width', p => (p.i === state.sel ? 2.5 : p.est ? 1.8 : 1) / k).style('stroke', p => p.est ? COLORS[p.g] : null)
        .attr('fill-opacity', p => p.done ? 0.95 : 0.35)
        .on('mousemove', (e, p) => tip(e, [DATA.groups[p.g] + ' · ' + p.d, p.unit + (p.district ? ', ' + p.district : ''), 'Interviewer: ' + who(p), (p.dur != null ? Math.round(p.dur) + ' min · ' : '') + p.st.replace(/_/g, ' ')].concat(p.est ? ['Location estimated (' + p.est.basis + ')'] : []).concat(p.flags.length ? ['⚠ ' + p.flags.join('; ')] : [])))
        .on('mouseleave', hideTip).on('click', (e, p) => { state.sel = p.i; details(p); render(); });
      root.querySelectorAll('.fm-lg').forEach(l => { l.querySelector('b').textContent = P.filter(p => p.g === l.dataset.g && passes(p, true)).length; });
      const kpi = (kk, v) => { q('[data-k=' + kk + ']').textContent = v; };
      const flagged = shown.filter(p => p.flags.length);
      kpi('n', onMap.length); kpi('u', new Set(shown.filter(p => p.done).map(p => p.unit)).size + ' of ' + DATA.units.length);
      kpi('i', new Set(shown.map(who)).size); kpi('g', shown.filter(p => p.lat == null || p.est).length); q('[data-k=g]').nextElementSibling.textContent = 'Without GPS (' + shown.filter(p => p.est).length + ' placed by estimate)'; kpi('f', flagged.length);
      let rows = [...d3.group(shown, who)].map(([name, ps]) => {
        const done = ps.filter(p => p.done), durs = done.map(p => p.dur).filter(x => x != null);
        return {name, ras: [...new Set(ps.flatMap(p => p.ras.map(r => r.split(' (')[0])))].join(', '), units: [...new Set(ps.map(p => p.unit))].join('; '),
          n: done.length, pwtb: done.filter(p => p.g === 'pwtb').length, fam: done.filter(p => p.g === 'fam').length, com: done.filter(p => p.g === 'com').length, hw: done.filter(p => p.g === 'hw').length,
          med: durs.length ? Math.round(d3.median(durs)) : null, short: done.filter(p => p.dur != null && p.dur < SHORT).length, nogps: ps.filter(p => p.lat == null || p.est).length, last: d3.max(ps, p => p.d) || ''};
      });
      rows.sort((a, b) => { const x = a[sortKey], y = b[sortKey]; return (x == null) - (y == null) || (typeof x === 'number' ? (x - y) : String(x).localeCompare(String(y))) * sortDir; });
      const tb = q('.fm-int-t tbody'); tb.replaceChildren();
      if (!rows.length) { const td = tb.insertRow().insertCell(); td.colSpan = 12; td.textContent = 'No interviews match the filters.'; }
      const NUM = ['n', 'pwtb', 'fam', 'com', 'hw', 'med', 'short', 'nogps'];
      rows.forEach(r => { const tr = tb.insertRow(); ['name', 'ras', 'units', 'n', 'pwtb', 'fam', 'com', 'hw', 'med', 'short', 'nogps', 'last'].forEach(c => { const td = tr.insertCell(); if (c === 'name') td.appendChild(whoBtn(r.name)); else td.textContent = r[c] == null ? '—' : r[c]; if (NUM.includes(c)) td.className = 'num'; }); });
      const ft = q('.fm-flag-t tbody'); ft.replaceChildren();
      if (!flagged.length) { const td = ft.insertRow().insertCell(); td.colSpan = 6; td.textContent = 'Nothing flagged in this view.'; }
      flagged.sort((a, b) => String(b.d).localeCompare(String(a.d))).slice(0, 300).forEach(p => { const tr = ft.insertRow(); [p.d, DATA.groups[p.g], p.unit, who(p), p.flags.join('; '), p.id].forEach((v, j) => { const td = tr.insertCell(); if (j === 3) td.appendChild(whoBtn(v)); else td.textContent = v == null ? '' : v; }); });
    }
    root.querySelectorAll('.fm-int-t th').forEach(th => th.onclick = () => { const kk = th.dataset.k; sortDir = sortKey === kk ? -sortDir : (['name', 'ras', 'units', 'last'].includes(kk) ? 1 : -1); sortKey = kk; render(); });
    q('.fm-foot').textContent = 'Hollow markers are interviews without a GPS reading, placed at the median of matching GPS readings: same interviewer and TB unit on the same day first, then any day, then other interviews at the unit, then the location of the TB unit itself from OpenStreetMap. Stacked estimates are fanned out slightly so each can be clicked. Flags: no GPS; GPS outside Uganda; GPS accuracy worse than ' + LOWACC + ' m; completed in under ' + SHORT + ' minutes; form open more than ' + (LONG / 60) + ' hours before sending; unit with no assigned research assistant. Faded points are submissions not marked completed. Locations are rounded: about 1 km for people with TB and family members, 100 m for community households, 10 m for health workers. No respondent names, contacts or answers are included. Do not share screenshots outside the study team.' + (features.length ? ' Boundaries: geoBoundaries (gbOpen).' : '');
    render();
  }
})();
