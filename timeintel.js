// Interview time intelligence (study team only).
// Reads data/time_intel.enc.json (built hourly from KoboToolbox start/end times and encrypted with the study
// team email and password, the same key as the field map). Signing in to the field map opens this too.
// Decryption happens in this browser (PBKDF2-SHA256 + AES-GCM); nothing is sent anywhere or stored.
(function () {
  const ENC_URL = 'https://odoema.github.io/tb-stigma-progress/data/time_intel.enc.json';
  const root = document.getElementById('timeintel-root');
  if (!root) return;
  const G = {hw: 'Health workers', pwtb: 'People with TB', fam: 'Family members', com: 'Community members'};
  const GS = {hw: 'HW', pwtb: 'PwTB', fam: 'Family', com: 'Community'};
  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const short = u => String(u || '').replace(/ Health Centre /, ' HC ').replace(/ Regional Referral Hospital/, ' RRH').replace(/ General Hospital/, ' GH');

  const css = `
  #timeintel-root{font-size:14px}
  #timeintel-root .ti-login{max-width:420px;border:1px solid var(--line,#dde3ea);border-radius:10px;padding:14px 16px;background:#f8fafc}
  #timeintel-root .ti-login label{display:block;font-size:13px;margin:8px 0 3px;font-weight:600}
  #timeintel-root .ti-login input{width:100%;padding:8px 10px;border:1px solid #c9d2dc;border-radius:7px;font:inherit;box-sizing:border-box}
  #timeintel-root button{background:#0b3d6b;color:#fff;border:0;border-radius:7px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;margin-top:10px}
  #timeintel-root button.sec{background:#fff;color:#0b3d6b;border:1px solid #0b3d6b;margin:0}
  #timeintel-root .ti-msg{color:#b3261e;font-size:13px;margin-top:8px}
  #timeintel-root .ti-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;color:var(--muted,#5d6977);font-size:13px}
  #timeintel-root .ti-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:16px}
  #timeintel-root .ti-kpi{border:1px solid var(--line,#dde3ea);border-radius:10px;padding:10px 12px;background:#fff}
  #timeintel-root .ti-kpi .v{font-size:24px;font-weight:700;color:#0f2a4a}#timeintel-root .ti-kpi .l{font-size:12px;color:var(--muted,#5d6977)}
  #timeintel-root .ti-kpi.warn{border-top:3px solid #d9822b}#timeintel-root .ti-kpi.bad{border-top:3px solid #c0392b}#timeintel-root .ti-kpi.good{border-top:3px solid #127a3e}
  #timeintel-root h3{font-size:15px;margin:20px 0 6px;color:#0f2a4a}
  #timeintel-root .ti-note{font-size:12.5px;color:var(--muted,#5d6977);margin:0 0 8px;line-height:1.45}
  #timeintel-root .ti-wrap{overflow-x:auto;border:1px solid var(--line,#dde3ea);border-radius:8px}
  #timeintel-root table{border-collapse:collapse;width:100%;font-size:13px}
  #timeintel-root th,#timeintel-root td{padding:6px 8px;border-bottom:1px solid #eef1f5;text-align:left;vertical-align:top}
  #timeintel-root th{background:#f3f6fa;font-weight:600;white-space:nowrap;position:sticky;top:0}
  #timeintel-root th.s{cursor:pointer}#timeintel-root th.s:hover{text-decoration:underline}
  #timeintel-root td.n,#timeintel-root th.n{text-align:right;white-space:nowrap}
  #timeintel-root td.c{text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}
  #timeintel-root td.c.open{background:repeating-linear-gradient(45deg,#f6e3e3,#f6e3e3 4px,#fff 4px,#fff 8px);color:#8a2a2a}
  #timeintel-root .chip{display:inline-block;background:#fff4e5;color:#8a4b06;border-radius:10px;padding:1px 8px;margin:1px 3px 1px 0;font-size:12px;white-space:nowrap}
  #timeintel-root .chip.r{background:#fde2e1;color:#8a1c14}
  #timeintel-root .bars{display:grid;gap:6px;margin:8px 0}
  #timeintel-root .bar{display:grid;grid-template-columns:130px 1fr 40px;gap:8px;align-items:center;font-size:12.5px}
  #timeintel-root .bar .t{display:flex;height:16px;border-radius:4px;overflow:hidden;background:#eef1f5}
  #timeintel-root .bar .t i{display:block;height:100%}
  #timeintel-root .lg{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--muted,#5d6977)}
  #timeintel-root .lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}
  #timeintel-root .tools{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 8px;align-items:center}
  #timeintel-root .tools input,#timeintel-root .tools select{padding:6px 8px;border:1px solid #c9d2dc;border-radius:7px;font:inherit;font-size:13px}
  #timeintel-root .tools label{font-size:13px;display:flex;gap:5px;align-items:center}
  #timeintel-root .muted{color:var(--muted,#5d6977)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function decrypt(email, pass) {
    const r = await fetch(ENC_URL + '?t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw new Error('nofile');
    const doc = await r.json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(email.trim().toLowerCase() + '\n' + pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: b64(doc.salt), iterations: doc.iter}, base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    let plain;
    try { plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64(doc.iv)}, key, b64(doc.ct)); } catch (_) { throw new Error('badpass'); }
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }

  function login() {
    root.innerHTML = `<form class="ti-login" autocomplete="on">
      <strong>Study team sign-in</strong>
      <p class="ti-note" style="margin-top:4px">Signing in to the field map also opens this section.</p>
      <label for="ti-email">Email</label><input id="ti-email" type="email" autocomplete="username" required>
      <label for="ti-pass">Password</label><input id="ti-pass" type="password" autocomplete="current-password" required>
      <button type="submit">Open interview time intelligence</button><div class="ti-msg" role="alert"></div></form>`;
    const form = root.querySelector('form'), btn = form.querySelector('button'), msg = form.querySelector('.ti-msg');
    form.addEventListener('submit', async e => {
      e.preventDefault(); btn.disabled = true; btn.textContent = 'Checking…'; msg.textContent = '';
      try { const d = await decrypt(form.querySelector('#ti-email').value, form.querySelector('#ti-pass').value); form.querySelector('#ti-pass').value = ''; show(d); }
      catch (err) { msg.textContent = err.message === 'badpass' ? 'Email or password not recognised.' : err.message === 'nofile' ? 'Not published yet: it appears after the next hourly update.' : 'Could not open it. Please try again.';
        btn.disabled = false; btn.textContent = 'Open interview time intelligence'; }
    });
  }
  window.addEventListener('tb-team-unlock', async e => {
    if (!e.detail || root.dataset.open) return;
    try { show(await decrypt(e.detail.email, e.detail.pass)); } catch (_) {}
  });

  function heat(cell, gmed) {
    if (!cell) return '<td class="c muted">·</td>';
    if (cell.allOpen) return `<td class="c open" title="Every form open over 3 hours">– (${cell.n})</td>`;
    const r = cell.ratio;
    let bg = '';
    if (r) { const t = Math.max(-1, Math.min(1, Math.log2(r) / 1.6)); bg = t < 0 ? `rgba(27,79,138,${(-t * 0.55).toFixed(2)})` : `rgba(192,57,43,${(t * 0.55).toFixed(2)})`; }
    const fg = r && Math.abs(Math.log2(r)) > 1.1 ? '#fff' : 'inherit';
    return `<td class="c" style="background:${bg};color:${fg}" title="${cell.median} min vs ${gmed} min for the group">${cell.median == null ? '–' : Math.round(cell.median)} <span style="opacity:.75">(${cell.n})</span></td>`;
  }

  function show(D) {
    root.dataset.open = '1';
    const T = D.totals, F = D.flags, regions = [...new Set(D.dtus.map(d => d.region).filter(Boolean))].sort();
    const kpi = (v, l, cls) => `<div class="ti-kpi ${cls || ''}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    const gl = Object.keys(G).filter(k => D.groups[k]);
    root.innerHTML = `
      <div class="ti-top"><span>Updated ${esc(new Date(D.generated_at).toLocaleString('en-GB', {timeZone: 'Africa/Kampala', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}))} (Kampala) · fieldwork from ${esc(D.from || 'start')} · every flag is a question to check with the team, not proof of a problem</span>
        <button type="button" class="sec ti-out">Sign out</button></div>
      <div class="ti-kpis">
        ${kpi(T.completed, 'Completed interviews at ' + T.dtus + ' DTUs', 'good')}
        ${kpi(pct(T.open, T.completed), T.open + ' forms open over 3 h', T.open / T.completed > 0.15 ? 'bad' : 'warn')}
        ${kpi(pct(T.short, T.completed), T.short + ' too short to be complete', T.short / T.completed > 0.08 ? 'bad' : 'warn')}
        ${kpi(F.overlaps.n, 'overlapping on one tablet · ' + F.b2b.n + ' back-to-back', F.overlaps.n ? 'bad' : 'good')}
        ${kpi(F.dupIds.n, 'participant IDs used twice or more', F.dupIds.n ? 'warn' : 'good')}
        ${kpi(F.heavy.length, 'RA-days with ' + D.rules.HEAVY_DAY + '+ interviews', F.heavy.length ? 'warn' : 'good')}
      </div>

      <h3>Where to start</h3>
      <p class="ti-note">DTUs ranked by how many different checks they appear under. Call or visit those at the top first.</p>
      <div class="ti-wrap" style="max-height:300px"><table><thead><tr><th>DTU</th><th>Checks</th><th>RA assigned</th></tr></thead><tbody>
        ${D.priority.map(p => { const d = D.dtus.find(x => x.unit === p.unit) || {}; return `<tr><td>${esc(short(p.unit))}</td><td>${p.checks.map(c => `<span class="chip${p.checks.length > 1 ? ' r' : ''}">${esc(c)}</span>`).join('')}</td><td class="muted">${esc((d.ras || []).join(', '))}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">No DTU flagged.</td></tr>'}
      </tbody></table></div>

      <h3>Interview time by respondent group</h3>
      <p class="ti-note">Median and mean of completed interviews lasting ${D.rules.TIMED_MIN} to ${D.rules.OPEN_MIN} minutes. Too short = under half the group median; long = over ${D.rules.LONG_RATIO} times the median but under 3 hours.</p>
      <div class="ti-wrap"><table><thead><tr><th>Group</th><th class="n">Completed</th><th class="n">Timed</th><th class="n">Median</th><th class="n">Mean</th><th class="n">Too short</th><th class="n">Long</th><th class="n">Open &gt;3 h</th></tr></thead><tbody>
        ${gl.map(k => { const g = D.groups[k]; return `<tr><td>${G[k]}</td><td class="n">${g.completed}</td><td class="n">${g.timed}</td><td class="n">${g.median ?? '–'} min</td><td class="n">${g.mean ?? '–'} min</td><td class="n">${g.short} (${pct(g.short, g.completed)})<div class="muted">under ${g.short_cut ?? '–'} min</div></td><td class="n">${g.long}</td><td class="n">${g.open} (${pct(g.open, g.completed)})</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="bars">${gl.map(k => { const g = D.groups[k], n = g.completed || 1, ok = n - g.short - g.long - g.open - (g.nodur || 0);
        const seg = (v, c) => v > 0 ? `<i style="width:${v / n * 100}%;background:${c}" title="${v}"></i>` : '';
        return `<div class="bar"><span>${G[k]}</span><span class="t">${seg(ok, '#2e8b57')}${seg(g.short, '#d9822b')}${seg(g.long, '#8e6bbf')}${seg(g.open, '#c0392b')}</span><span class="muted">${pct(ok, g.completed)}</span></div>`; }).join('')}</div>
      <div class="lg"><span><i style="background:#2e8b57"></i>Plausible</span><span><i style="background:#d9822b"></i>Too short</span><span><i style="background:#8e6bbf"></i>Long</span><span><i style="background:#c0392b"></i>Open over 3 h</span></div>

      <h3>Interview time by DTU</h3>
      <p class="ti-note">Median minutes (completed interviews). Blue = faster than the group norm, red = slower; hatched = every form open over 3 hours. Cells with one or two interviews should be read with caution.</p>
      <div class="tools"><input type="search" class="ti-q" placeholder="Search DTU, district or initials"><select class="ti-reg"><option value="">All regions</option>${regions.map(r => `<option>${esc(r)}</option>`).join('')}</select>
        <label><input type="checkbox" class="ti-flag"> Flagged only</label><span class="muted ti-count"></span></div>
      <div class="ti-wrap" style="max-height:520px"><table><thead><tr>
        <th class="s" data-s="unit">DTU</th><th class="s" data-s="district">District</th><th class="s n" data-s="completed">Completed</th><th class="s n" data-s="median">Median</th>
        ${gl.map(k => `<th class="n">${GS[k]}<div class="muted" style="font-weight:400">${D.groups[k].median ?? '–'} min</div></th>`).join('')}
        <th class="s" data-s="flags">Flags</th><th>Initials in forms</th><th>RA assigned</th></tr></thead><tbody class="ti-rows"></tbody></table></div>

      <h3>Timestamp red flags</h3>
      <div class="ti-wrap"><table><thead><tr><th>Check</th><th class="n">Count</th><th>Where (most first)</th></tr></thead><tbody>
        ${[['Interviews overlapping on the same tablet (next started ' + D.rules.OVERLAP_MIN + '+ min before the last ended)', F.overlaps.n, F.overlaps.top],
           ['Next interview started under ' + D.rules.B2B_MIN + ' minute after the last ended', F.b2b.n, F.b2b.top],
           ['Interviews started at night (8 pm to 7 am)', F.night.n, F.night.top]].map(([l, n, top]) =>
          `<tr><td>${l}</td><td class="n">${n}</td><td>${top.map(t => `${esc(short(t.k))} ${t.n}${t.iniCount > 3 ? ' <span class="muted">(' + t.iniCount + ' different initials: check RAs type their own)</span>' : t.ini && t.ini.length ? ' <span class="muted">(' + esc(t.ini.join(', ')) + ')</span>' : ''}`).join('; ') || '<span class="muted">None</span>'}</td></tr>`).join('')}
        <tr><td>${D.rules.HEAVY_DAY} or more interviews of one form by one RA in a day</td><td class="n">${F.heavy.length}</td><td>${F.heavy.map(h => `${esc(short(h.unit))} (${esc(h.ini)}) ${h.n} ${esc(GS[h.g])} on ${esc(h.day)}${h.hours ? ' ≈ ' + h.hours + ' h' : ''}`).join('; ') || '<span class="muted">None</span>'}</td></tr>
        <tr><td>Participant ID used twice or more in the same form</td><td class="n">${F.dupIds.n}</td><td>${F.dupIds.list.slice(0, 12).map(x => `${esc(x.uid)} ×${x.n} (${esc(GS[x.g])}, ${esc(x.units.map(short).join(', '))})`).join('; ') || '<span class="muted">None</span>'}${F.dupIds.n > 12 ? ' …' : ''}</td></tr>
        <tr><td>Submissions dated before fieldwork (${esc(D.from || '–')})</td><td class="n">${F.pre.n}</td><td>${F.pre.top.map(t => esc(t.k) + ': ' + t.n).join('; ') || '<span class="muted">None</span>'}</td></tr>
        <tr><td>One tablet used at more than one DTU</td><td class="n">${F.tablets.n}</td><td>${F.tablets.examples.map(u => esc(u.map(short).join(' + '))).join('; ') || '<span class="muted">None</span>'}</td></tr>
        <tr><td>Same initials at 3 or more DTUs (probably different RAs)</td><td class="n">${F.sharedIni.length}</td><td>${F.sharedIni.slice(0, 8).map(x => esc(x.ini) + ' at ' + x.units).join('; ') || '<span class="muted">None</span>'}</td></tr>
      </tbody></table></div>

      <h3>Family interviews behind people with TB</h3>
      <p class="ti-note">Completed interviews per DTU. ${D.famGap.length} DTUs have fewer family members than people with TB.</p>
      <div class="ti-wrap" style="max-height:260px"><table><thead><tr><th>DTU</th><th class="n">People with TB</th><th class="n">Family</th><th class="n">Gap</th></tr></thead><tbody>
        ${D.famGap.map(f => `<tr><td>${esc(short(f.unit))}</td><td class="n">${f.pwtb}</td><td class="n">${f.fam || '<b>0</b>'}</td><td class="n">${f.pwtb - f.fam}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">None</td></tr>'}
      </tbody></table></div>

      <h3>Daily check: flagged interviews, ${esc((D.recentDays || []).join(' and '))}</h3>
      <p class="ti-note">Completed interviews from the last two fieldwork days that were too short, unusually long or open over 3 hours: follow up while the RA still remembers.</p>
      <div class="ti-wrap" style="max-height:320px"><table><thead><tr><th>Day</th><th>Start</th><th>DTU</th><th>Group</th><th>Initials</th><th class="n">Minutes</th><th>Flag</th></tr></thead><tbody>
        ${D.recent.map(x => `<tr><td>${esc(x.day)}</td><td>${esc(x.at)}</td><td>${esc(short(x.unit))}</td><td>${esc(GS[x.g])}</td><td>${esc(x.ini)}</td><td class="n">${x.dur ?? '–'}</td><td><span class="chip${x.flag === 'short' || x.flag === 'open' ? ' r' : ''}">${{short: 'Too short', long: 'Long', open: 'Open >3 h', nodur: 'No time'}[x.flag] || x.flag}</span></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Nothing flagged.</td></tr>'}
      </tbody></table></div>
      <p class="ti-note" style="margin-top:12px">Interview time = Kobo end minus start, i.e. how long the form was open on the tablet, not only the conversation. RAs are identified by the initials typed in the form; the "RA assigned" column comes from the RA roster.</p>`;
    root.querySelector('.ti-out').onclick = () => { delete root.dataset.open; login(); };

    let sortKey = 'unit', dir = 1;
    const val = (d, k) => k === 'flags' ? d.flags.length : d[k] == null ? -1 : d[k];
    const draw = () => {
      const q = root.querySelector('.ti-q').value.trim().toLowerCase(), reg = root.querySelector('.ti-reg').value, fo = root.querySelector('.ti-flag').checked;
      const list = D.dtus.filter(d => d.code && (!reg || d.region === reg) && (!fo || d.flags.length) &&
        (!q || (d.unit + ' ' + d.district + ' ' + d.code + ' ' + d.ini.join(' ') + ' ' + d.ras.join(' ')).toLowerCase().includes(q)))
        .sort((a, b) => { const x = val(a, sortKey), y = val(b, sortKey); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
      root.querySelector('.ti-count').textContent = list.length + ' of ' + D.dtus.filter(d => d.code).length + ' DTUs';
      root.querySelector('.ti-rows').innerHTML = list.map(d => `<tr${d.flags.length ? ' style="background:#fffaf2"' : ''}><td>${esc(short(d.unit))} <span class="muted">(${esc(d.code)})</span></td><td>${esc(d.district)}</td>
        <td class="n">${d.completed}</td><td class="n">${d.median == null ? '–' : Math.round(d.median)}</td>${gl.map(k => heat(d.g[k], D.groups[k].median)).join('')}
        <td>${d.flags.map(f => `<span class="chip r">${esc(f)}</span>`).join('')}</td><td class="muted">${esc(d.ini.join(', '))}</td><td class="muted">${esc(d.ras.join(', '))}</td></tr>`).join('');
    };
    root.querySelectorAll('th.s').forEach(th => th.onclick = () => { const k = th.dataset.s; dir = sortKey === k ? -dir : (k === 'unit' || k === 'district' ? 1 : -1); sortKey = k; draw(); });
    ['.ti-q', '.ti-reg', '.ti-flag'].forEach(s => root.querySelector(s).addEventListener('input', draw));
    draw();
  }

  login();
})();
