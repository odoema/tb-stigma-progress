// Control room (study team only): pace to the deadline, Ministry comparison, costing by unit and the systems list.
// Reads data/control_room.enc.json (built hourly, encrypted with the study team email and password, the same key as the
// field map). Decryption happens in this browser (PBKDF2-SHA256 + AES-GCM); nothing is sent anywhere or stored.
(function () {
  const ENC_URL = 'https://odoema.github.io/tb-stigma-progress/data/control_room.enc.json';
  const root = document.getElementById('controlroom-root');
  if (!root) return;
  const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = n => Number(n).toLocaleString('en-GB');
  const css = `
  #controlroom-root{font-size:14px}
  #controlroom-root .cr-login{max-width:420px;border:1px solid var(--line,#dde3ea);border-radius:10px;padding:14px 16px;background:#f8fafc}
  #controlroom-root .cr-login label{display:block;font-size:13px;margin:8px 0 3px;font-weight:600}
  #controlroom-root .cr-login input{width:100%;padding:8px 10px;border:1px solid #c9d2dc;border-radius:7px;font:inherit;box-sizing:border-box}
  #controlroom-root button{background:#0b3d6b;color:#fff;border:0;border-radius:7px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;margin-top:10px}
  #controlroom-root button.sec{background:#fff;color:#0b3d6b;border:1px solid #0b3d6b;margin:0}
  #controlroom-root .cr-msg{color:#b3261e;font-size:13px;margin-top:8px}
  #controlroom-root .cr-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;color:var(--muted,#5d6977);font-size:13px}
  #controlroom-root .cr-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:16px}
  #controlroom-root .cr-kpi{border:1px solid var(--line,#dde3ea);border-radius:10px;padding:10px 12px;background:#fff}
  #controlroom-root .cr-kpi .v{font-size:24px;font-weight:700;color:#0f2a4a}#controlroom-root .cr-kpi .l{font-size:12px;color:var(--muted,#5d6977)}
  #controlroom-root .cr-kpi.warn{border-top:3px solid #d9822b}#controlroom-root .cr-kpi.bad{border-top:3px solid #c0392b}#controlroom-root .cr-kpi.good{border-top:3px solid #127a3e}
  #controlroom-root h3{font-size:15px;margin:20px 0 6px;color:#0f2a4a}
  #controlroom-root .cr-note{font-size:12.5px;color:var(--muted,#5d6977);margin:0 0 8px;line-height:1.45}
  #controlroom-root .cr-wrap{overflow-x:auto;border:1px solid var(--line,#dde3ea);border-radius:8px}
  #controlroom-root table{border-collapse:collapse;width:100%;font-size:13px}
  #controlroom-root th,#controlroom-root td{padding:6px 8px;border-bottom:1px solid #eef1f5;text-align:left;vertical-align:top}
  #controlroom-root th{background:#f3f6fa;font-weight:600;white-space:nowrap}
  #controlroom-root td.n,#controlroom-root th.n{text-align:right;white-space:nowrap}
  #controlroom-root .bars{display:grid;gap:5px;margin:8px 0}
  #controlroom-root .bar{display:grid;grid-template-columns:120px 1fr 92px;gap:8px;align-items:center;font-size:12.5px}
  #controlroom-root .bar .t{position:relative;height:16px;border-radius:4px;background:#eef1f5;overflow:hidden}
  #controlroom-root .bar .t i{position:absolute;left:0;top:0;bottom:0;background:#1f6fb2}
  #controlroom-root .bar .t b{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed #c0392b}
  #controlroom-root .lg{font-size:12px;color:var(--muted,#5d6977)}`;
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
    root.innerHTML = `<form class="cr-login" autocomplete="on"><strong>Study team sign-in</strong>
      <p class="cr-note" style="margin-top:4px">Signing in to the field map also opens this section.</p>
      <label for="cr-email">Email</label><input id="cr-email" type="email" autocomplete="username" required>
      <label for="cr-pass">Password</label><input id="cr-pass" type="password" autocomplete="current-password" required>
      <button type="submit">Open the control room</button><div class="cr-msg" role="alert"></div></form>`;
    const form = root.querySelector('form'), btn = form.querySelector('button'), msg = form.querySelector('.cr-msg');
    form.addEventListener('submit', async e => {
      e.preventDefault(); btn.disabled = true; btn.textContent = 'Checking…'; msg.textContent = '';
      try { const d = await decrypt(form.querySelector('#cr-email').value, form.querySelector('#cr-pass').value); form.querySelector('#cr-pass').value = ''; show(d); }
      catch (err) { msg.textContent = err.message === 'badpass' ? 'Email or password not recognised.' : err.message === 'nofile' ? 'Not published yet: it appears after the next hourly update.' : 'Could not open it. Please try again.';
        btn.disabled = false; btn.textContent = 'Open the control room'; }
    });
  }
  window.addEventListener('tb-team-unlock', async e => {
    if (!e.detail || root.dataset.open) return;
    try { show(await decrypt(e.detail.email, e.detail.pass)); } catch (_) {}
  });
  const table = (head, rows, num) => `<div class="cr-wrap"><table><thead><tr>${head.map((h, i) => `<th class="${num.includes(i) ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${num.includes(i) ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function show(D) {
    root.dataset.open = '1';
    const P = D.pace, kpi = (v, l, c) => `<div class="cr-kpi ${c}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    const dl = new Date(D.deadline + 'T00:00:00+03:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long'});
    const maxDay = Math.max(P.required, ...D.daily.map(d => d.total));
    const dailyBars = D.daily.map(d => `<div class="bar"><span>${esc(new Date(d.date + 'T12:00:00+03:00').toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short'}))}</span><div class="t"><i style="width:${(100 * d.total / maxDay).toFixed(1)}%"></i><b style="left:${(100 * P.required / maxDay).toFixed(1)}%"></b></div><span>${fmt(d.total)}</span></div>`).join('');
    const regBars = D.regions.map(r => `<div class="bar"><span>${esc(r.region)}</span><div class="t"><i style="width:${Math.min(100, r.pct)}%"></i></div><span>${fmt(r.completed)} / ${fmt(r.planned)} (${Math.round(r.pct)}%)</span></div>`).join('');
    const c = D.costing, ct = c.totals;
    root.innerHTML = `
      <div class="cr-top"><span>Updated ${esc(new Date(D.generated_at).toLocaleString('en-GB', {timeZone: 'Africa/Kampala', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}))} (Kampala)</span><button type="button" class="sec cr-out">Sign out</button></div>
      <div class="cr-kpis">
        ${kpi(Math.round(100 * P.completed / P.planned) + '%', fmt(P.completed) + ' of ' + fmt(P.planned) + ' interviews complete', 'good')}
        ${kpi(fmt(P.remaining), 'interviews still to do', 'warn')}
        ${kpi(fmt(P.required), 'needed per day to finish by ' + dl + ' (' + D.days_left + ' days)', 'bad')}
        ${kpi(fmt(P.best), 'best day so far (' + fmt(P.today) + ' today)', 'good')}
      </div>
      <h3>Interviews per day</h3><p class="cr-note">The dashed line is the daily rate needed to finish by ${esc(dl)}.</p><div class="bars">${dailyBars}</div>
      <h3>Progress by region</h3><div class="bars">${regBars}</div>
      <h3>Ministry email against our figures</h3>${table(['Point', 'Ministry', 'Ours'], D.moh.map(m => [esc(m.point), fmt(m.moh), fmt(m.ours)]), [1, 2])}
      <p class="cr-note" style="margin-top:6px">Unit with no research assistant: ${D.no_ra.length ? esc(D.no_ra.join('; ')) : 'none'}.</p>
      <h3>Costing tool submissions by TB unit</h3>
      <p class="cr-note">${ct.submitted} of ${ct.units} units have a costing file; ${ct.audio} have an audio recording. Snapshot as at ${esc(new Date(c.as_at).toLocaleString('en-GB', {timeZone: 'Africa/Kampala', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}))}; it is refreshed by hand from the audio register.</p>
      ${table(['Region', 'Units', 'Submitted', 'Audio'], c.regions.map(r => [esc(r.region), r.units, r.submitted, r.audio]), [1, 2, 3])}
      <div style="height:8px"></div>
      ${table(['Region', 'District', 'TB unit', 'RA', 'Files', 'Status'], c.units.map(u => [esc(u.region), esc(u.district), esc(u.unit), esc(u.ra), u.files, esc(u.status)]), [4])}
      <h3>Every system</h3>
      ${table(['System', 'What it holds', 'Updates', 'Open'], D.systems.map(s => [esc(s.system), esc(s.what), esc(s.updates), /^https:\/\//.test(s.link) ? `<a href="${esc(s.link)}" target="_blank" rel="noopener">Open</a>` : '']), [])}`;
    root.querySelector('.cr-out').onclick = () => { delete root.dataset.open; login(); };
  }
  login();
})();
