/* ---------------- Views: Settings, Capture, Gate, Boot ---------------- */

/* ===== Settings ===== */
VIEWS.settings = () => {
  const me = member(S.user.id) || { display_name: 'Me' }; const st = syncState(); const c = cfg();
  const pd = setting('paint_defaults', DEFAULT_SETTINGS().paint_defaults); const sk = setting('skirting_defaults', DEFAULT_SETTINGS().skirting_defaults);
  const tokens = db.all('capture_tokens', t => !t.revoked_at && t.user_id === S.user.id);
  const errs = S.meta.syncErrors || []; const theme = localStorage.getItem('hp.theme') || 'system';
  const html = ph('Settings', { back: '#/house', backLabel: 'House' }) +
  sec('You', `<div class="grid2"><label class="f"><span>Your name</span><input class="in" data-ch="me-name" value="${attr(me.display_name)}"></label><label class="f"><span>Theme</span><select data-ch="theme">${[['system', 'Match phone'], ['day', 'Day'], ['evening', 'Evening']].map(([v, l]) => `<option value="${v}" ${theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${S.mode === 'cloud' ? `<p class="small muted">Signed in as ${esc(S.user.email)}</p><div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="signout">Sign out</button></div>` : ''}`) +
  sec('House', `<div class="grid2"><label class="f"><span>Name</span><input class="in" data-ch="hh" data-k="name" value="${attr(S.household.name || '')}"></label><label class="f"><span>Year built (for asbestos cautions)</span><input class="in mono" data-ch="hh" data-k="year_built" inputmode="numeric" value="${attr(S.household.year_built || '')}" placeholder="e.g. 1965"></label></div>
    <p class="lbl" style="margin:4px 0 8px">People</p><div class="list">${S.members.map((m, i) => `<div class="row" style="min-height:48px"><span class="who" style="background:${personColour(m, i)}">${esc(initial(m))}</span><div class="t"><b>${esc(m.display_name)}</b><small>${m.role === 'owner' ? 'Owner' : 'Member'}</small></div></div>`).join('')}</div>
    ${S.mode === 'cloud' ? `<form data-submit="invite" style="display:flex;gap:8px;margin-top:10px"><input class="in" type="email" name="email" placeholder="Partner's email" required><input class="in" name="name" placeholder="Their name" style="max-width:160px"><button class="btn sm" style="min-height:44px">Invite</button></form><p class="hint" style="margin-top:8px">Create their login in Supabase first (Authentication → Users → Add user). When they sign in here they join this house automatically.</p>` : ''}`) +
  sec('Sync', `<p><span class="sync ${st.cls}"><span class="dot"></span>${esc(st.text)}</span></p>
    ${S.mode === 'cloud' ? `<p class="small muted" style="margin-top:8px">Connected to ${esc(domainOf(c.url))}. ${S.syncError ? `<span class="warn">Last error: ${esc(S.syncError)}</span>` : ''}</p><div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="sync-now">Sync now</button></div>${errs.length ? `<details style="margin-top:10px"><summary class="small">Changes the server rejected (${errs.length})</summary>${errs.map(e => `<p class="tiny mono muted">${esc(e.at.slice(0, 16))} ${esc(e.table)}: ${esc(e.message)}</p>`).join('')}</details>` : ''}`
    : `<p class="small muted" style="margin-top:8px">Data is on this device only. Connect Supabase to share with your partner.</p><div class="acts" style="justify-content:flex-start"><button class="btn sm pri" data-act="go-connect">Connect Supabase</button></div>`}`) +
  (S.mode === 'cloud' ? sec('iPhone "Add to House" Shortcut', `<p class="small" style="margin-bottom:10px">Lets you share a link from Safari, Pinterest or Instagram straight into the Inbox. Setup steps are in the README.</p>
    ${tokens.map(t => `<div class="row" style="min-height:48px"><div class="t"><b>${esc(t.label)}</b><small>Created ${fmtDate(isoDay(t.created_at))}${t.last_used_at ? ' · last used ' + ago(t.last_used_at) : ''}</small></div><button class="btn sm danger" data-act="token-revoke" data-id="${t.id}">Revoke</button></div>`).join('')}
    <div id="newtoken"></div><div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="token-new">Create a capture code</button></div>
    <p class="hint" style="margin-top:8px">Capture endpoint: <span class="mono">${esc(c.url.replace(/\/$/, ''))}/functions/v1/capture</span></p>`) : '') +
  sec('Shopping', `<label class="f"><span>Stores (one per line)</span><textarea data-ch="stores">${esc(setting('stores', DEFAULT_SETTINGS().stores).join('\n'))}</textarea></label>`) +
  sec('Calculators', `<div class="grid2"><label class="f"><span>Paint coverage (m² per L)</span><input class="in mono" data-ch="pd" data-k="coverage_m2_per_l" value="${attr(pd.coverage_m2_per_l)}" inputmode="decimal"></label><label class="f"><span>Default coats</span><input class="in mono" data-ch="pd" data-k="coats" value="${attr(pd.coats)}" inputmode="numeric"></label>
    <label class="f"><span>Tin sizes (L, comma separated)</span><input class="in mono" data-ch="pd" data-k="tin_sizes_l" value="${attr((pd.tin_sizes_l || []).join(', '))}"></label><div></div>
    <label class="f"><span>Skirting stock length (m)</span><input class="in mono" data-ch="sk" data-k="stock_length_m" value="${attr(sk.stock_length_m)}" inputmode="decimal"></label><label class="f"><span>Skirting waste (%)</span><input class="in mono" data-ch="sk" data-k="waste_pct" value="${attr(sk.waste_pct)}" inputmode="numeric"></label>
    <label class="f"><span>Projects in progress at once (soft limit)</span><input class="in mono" data-ch="wip" value="${attr(setting('wip_limit', 3))}" inputmode="numeric"></label></div>`) +
  sec('Backup', `<p class="small" style="margin-bottom:10px">Export everything as a file. Import merges a file into this house (use it to move from "this device only" to Supabase).</p>
    <div class="segs"><button class="btn sm" data-act="export" data-photos="0">Export data</button><button class="btn sm" data-act="export" data-photos="1">Export with photos</button><label class="btn sm">Import file<input type="file" accept="application/json,.json" class="sr" data-ch="import"></label></div>`) +
  sec('About', `<p class="small muted">${esc(CONFIG.appName)} pilot v${APP_VERSION}. No AI features: everything automatic is plain rules and arithmetic.</p>
    <div class="acts" style="justify-content:flex-start"><button class="btn sm danger" data-act="wipe">Clear this device</button></div>`);
  return { html, section: 'settings', narrow: true };
};
CHANGE['me-name'] = async el => { const v = el.value.trim(); if (!v) return; const m = member(S.user.id); if (m) m.display_name = v; await saveMeta('members', S.members);
  if (S.mode === 'cloud') { const { error } = await S.sb.from('household_members').update({ display_name: v }).eq('household_id', S.household.id).eq('user_id', S.user.id); if (error) toast(error.message); } render(); };
CHANGE.theme = el => { localStorage.setItem('hp.theme', el.value); applyTheme(); };
CHANGE.hh = async el => { const k = el.dataset.k; let v = el.value.trim(); if (k === 'year_built') v = v ? Math.round(num(v)) || null : null; S.household[k] = v || null; await saveMeta('household', S.household);
  if (S.mode === 'cloud') { const { error } = await S.sb.from('households').update({ [k]: S.household[k] }).eq('id', S.household.id); if (error) toast(error.message); } render(); };
CHANGE.stores = el => setSetting('stores', el.value.split('\n').map(s => s.trim()).filter(Boolean));
CHANGE.pd = el => { const pd = { ...setting('paint_defaults', DEFAULT_SETTINGS().paint_defaults) }; const k = el.dataset.k; pd[k] = k === 'tin_sizes_l' ? el.value.split(',').map(num).filter(x => x > 0) : num(el.value); setSetting('paint_defaults', pd); };
CHANGE.sk = el => { const sk = { ...setting('skirting_defaults', DEFAULT_SETTINGS().skirting_defaults) }; sk[el.dataset.k] = num(el.value); setSetting('skirting_defaults', sk); };
CHANGE.wip = el => setSetting('wip_limit', Math.max(1, Math.round(num(el.value) || 3)));
SUBMIT.invite = async (f, fd) => { const email = fd.get('email').trim().toLowerCase(); const { error } = await S.sb.from('household_invites').insert({ household_id: S.household.id, email, display_name: (fd.get('name') || '').trim() || null }); if (error) toast(/duplicate/i.test(error.message) ? 'Already invited' : error.message); else { toast('Invite saved. They join when they sign in.'); f.reset(); } };
ACT['sync-now'] = () => { syncNow().then(() => toast(S.syncError ? 'Sync failed: ' + S.syncError : 'Synced')); };
ACT.signout = async () => { if (!confirm('Sign out on this device? Unsynced changes stay on the device until you sign in again.')) return; await S.sb.auth.signOut(); S.household = null; render(); };
ACT.wipe = async () => { if (!confirm('Remove all house data from this device? Anything synced to Supabase stays there.')) return; if (S.sb) await S.sb.auth.signOut(); await wipeLocal(); localStorage.removeItem('hp.mode'); location.reload(); };
ACT['go-connect'] = () => { S.household = null; S.gate = 'connect'; render(); };
ACT['token-new'] = async () => { const tok = randToken(); const h = await sha256hex(tok); db.insert('capture_tokens', { user_id: S.user.id, label: 'iPhone Shortcut', token_hash: h });
  const box = $('#newtoken'); if (box) box.innerHTML = `<div class="okbox"><p class="small" style="margin-bottom:6px"><b>Your capture code.</b> Copy it into the Shortcut now; it won't be shown again.</p><div class="code">${esc(tok)}</div><div class="acts" style="justify-content:flex-start"><button class="btn sm" data-act="copy" data-v="${attr(tok)}">Copy</button></div></div>`; };
ACT['token-revoke'] = el => { if (confirm('Revoke this code? The Shortcut using it will stop working.')) db.update('capture_tokens', el.dataset.id, { revoked_at: nowIso() }); };
ACT.copy = async el => { try { await navigator.clipboard.writeText(el.dataset.v); toast('Copied'); } catch { toast('Select and copy the code'); } };
ACT.export = async el => { const data = await exportData(el.dataset.photos === '1'); const blob = new Blob([JSON.stringify(data)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `house-projects-${today()}.json`; document.body.appendChild(a); a.click(); a.remove(); };
CHANGE.import = async el => { const f = el.files && el.files[0]; el.value = ''; if (!f) return; try { const data = JSON.parse(await f.text()); if (!confirm(`Import ${Object.values(data.tables || {}).reduce((s, l) => s + l.length, 0)} records into ${S.household.name || 'this house'}?`)) return; const n = await importData(data); toast(`Imported ${n} records`); } catch (e) { toast(e.message || 'Import failed'); } };
function applyTheme() { const t = localStorage.getItem('hp.theme') || 'system'; const dark = t === 'evening' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'evening' : ''; $('meta[name=theme-color]')?.setAttribute('content', dark ? '#1C1A16' : '#F3EEE5'); }
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

/* ===== Capture ===== */
const CAPTURE = { text: '', project: '', photos: [], hex: null };
ACT.capture = (el, ev, pre) => {
  CAPTURE.text = pre?.text || ''; CAPTURE.photos = []; CAPTURE.hex = null;
  CAPTURE.project = pre?.project ?? (ROUTE.name === 'project' ? ROUTE.params[0] : (localStorage.getItem('hp.lastproj') || ''));
  if (CAPTURE.project && !db.get('projects', CAPTURE.project)) CAPTURE.project = '';
  openSheet(() => {
    const p = parseCapture(CAPTURE.text);
    const chips = [p.type && lbl(TASK_TYPES, p.type), p.qty && 'Qty ' + p.qty, p.space && p.space.name, p.store, p.url && 'Link: ' + (retailerOf(p.url) || domainOf(p.url))].filter(Boolean);
    return sheetHead('Capture') + `<form data-submit="capture">
      <input class="cap-in" name="text" value="${attr(CAPTURE.text)}" placeholder="buy 3 hooks hallway bunnings" data-autofocus="always" autocomplete="off" enterkeyhint="done" data-cap>
      <div class="parsed">${chips.map(c => `<span>${esc(c)}</span>`).join('') || '<span style="background:none;padding:0" class="muted">Start with buy, call or book, and name a room or store to fill those in.</span>'}</div>
      <div class="capbar">${uploadBtn('cap', '', 'Photo', { multiple: true })}<button type="button" class="btn sm" data-act="cap-paste">${ico('link', 16)}Paste link</button><label class="btn sm">${ico('swatch', 16)}Colour<input type="color" class="sr" data-ch="cap-hex" value="${attr(CAPTURE.hex || '#a7b09a')}"></label></div>
      ${CAPTURE.photos.length || CAPTURE.hex ? `<div class="thumbs" style="margin-bottom:12px">${CAPTURE.photos.map(a => `<img data-asset="${a}" data-thumb="1" alt="">`).join('')}${CAPTURE.hex ? `<span style="width:88px;height:88px;background:${attr(CAPTURE.hex)};border-radius:2px"></span>` : ''}</div>` : ''}
      <label class="f"><span>Where to</span><select data-ch="cap-proj"><option value="">Inbox (sort later)</option>${projectOpts().map(([v, l]) => `<option value="${v}" ${CAPTURE.project === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      ${(CAPTURE.photos.length || CAPTURE.hex) && !CAPTURE.project ? '<p class="hint warn">Pick a project for photos and colours; they go on its mood board.</p>' : ''}
      <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Save</button></div></form>`;
  });
};
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.cap !== undefined) { CAPTURE.text = e.target.value; const p = parseCapture(CAPTURE.text); const box = $('.parsed', SHEET.el); if (box) { const chips = [p.type && lbl(TASK_TYPES, p.type), p.qty && 'Qty ' + p.qty, p.space && p.space.name, p.store, p.url && 'Link: ' + (retailerOf(p.url) || domainOf(p.url))].filter(Boolean); box.innerHTML = chips.map(c => `<span>${esc(c)}</span>`).join('') || '<span style="background:none;padding:0" class="muted">Start with buy, call or book, and name a room or store to fill those in.</span>'; } } });
CHANGE['cap-proj'] = el => { CAPTURE.project = el.value; refreshSheet(); };
CHANGE['cap-hex'] = el => { CAPTURE.hex = el.value; refreshSheet(); };
ACT['cap-paste'] = async () => { try { const t = await navigator.clipboard.readText(); if (t) { CAPTURE.text = (CAPTURE.text ? CAPTURE.text + ' ' : '') + t.trim(); refreshSheet(); } } catch { toast('Paste the link into the text box'); } };
SUBMIT.capture = () => {
  const p = parseCapture(CAPTURE.text); const pid = CAPTURE.project || null;
  if (!p.title && !CAPTURE.photos.length && !CAPTURE.hex) { closeSheet(); return; }
  if ((CAPTURE.photos.length || CAPTURE.hex) && !pid) { toast('Pick a project for photos and colours'); return; }
  if (pid) localStorage.setItem('hp.lastproj', pid);
  for (const a of CAPTURE.photos) db.insert('moodboard_elements', { project_id: pid, kind: 'image', asset_id: a, caption: p.title && !p.type ? p.title : null, sort: Date.now() % 1e9 });
  if (CAPTURE.hex) db.insert('moodboard_elements', { project_id: pid, kind: 'swatch', hex: CAPTURE.hex, sort: Date.now() % 1e9 });
  const onlyCaption = (CAPTURE.photos.length || CAPTURE.hex) && !p.type && !p.url;
  if (p.title && !onlyCaption) {
    const t = db.insert('tasks', { project_id: pid, in_inbox: !pid, title: p.title, type: p.type || 'diy', status: 'todo', space_id: p.space ? p.space.id : null, notes: p.url && !pid ? p.url : null });
    if (p.type === 'buy' || p.url) { const it = db.insert('items', { project_id: pid, task_id: t.id, name: p.itemName || p.title, qty: p.qty || 1, store: p.store || null, status: pid ? 'decided' : 'considering' }); if (p.url) db.insert('item_links', { item_id: it.id, url: p.url, retailer: retailerOf(p.url), is_primary: true, price_checked_on: today() }); }
  }
  closeSheet(); toast(pid ? 'Saved to ' + (db.get('projects', pid) || {}).title : 'Saved to the Inbox');
};

/* ===== Gate: setup, sign in, create household ===== */
function renderGate() {
  const g = S.gate || 'welcome';
  if (g === 'loading') return `<div class="welcome"><p class="lbl">Loading</p></div>`;
  if (g === 'welcome') return `<div class="welcome"><p class="lbl">House projects</p><h1>Every job on the house, in one place.</h1><p>Projects, tasks, shopping, paint, measurements and mood boards, shared between the two of you.</p>
    <div class="stack" style="margin-top:28px"><button class="btn pri" style="width:100%" data-act="gate" data-g="connect">Connect our Supabase</button><button class="btn" style="width:100%" data-act="gate-local">Try it on this device only</button></div>
    <p class="tiny muted" style="margin-top:16px">"This device only" keeps everything in this browser. You can export it and import into Supabase later.</p></div>`;
  if (g === 'connect') { const c = cfg(); return `<div class="welcome"><a class="back" href="#" data-act="gate" data-g="welcome">${ico('back', 16)}Back</a><h1 style="font-size:38px;line-height:42px">Connect Supabase</h1><p>From your Supabase project: Settings → API. Use the Project URL and the publishable (anon) key. Never the secret key.</p>
    <form data-submit="connect" style="margin-top:20px"><label class="f"><span>Project URL</span><input name="url" type="url" required value="${attr(c.url)}" placeholder="https://abcdefgh.supabase.co" inputmode="url" autocomplete="off"></label><label class="f"><span>Publishable (anon) key</span><input name="key" required value="${attr(c.key)}" placeholder="eyJ... or sb_publishable_..." autocomplete="off"></label>
    <button class="btn pri" style="width:100%">Continue</button></form><p class="tiny muted" style="margin-top:14px">To skip this on every phone, paste both values into CONFIG at the top of index.html.</p></div>`; }
  if (g === 'signin') return `<div class="welcome"><p class="lbl">${esc(CONFIG.appName)}</p><h1 style="font-size:40px;line-height:44px">Sign in</h1><p>Use the email and password set up in Supabase (Authentication → Users).</p>
    <form data-submit="signin" style="margin-top:20px"><label class="f"><span>Email</span><input name="email" type="email" required autocomplete="username" inputmode="email" value="${attr(S.gateEmail || '')}"></label><label class="f"><span>Password</span><input name="password" type="password" required autocomplete="current-password"></label>
    ${S.gateError ? `<div class="note-box">${esc(S.gateError)}</div>` : ''}<button class="btn pri" style="width:100%">Sign in</button></form>
    ${CONFIG.supabaseUrl ? '' : `<p class="tiny" style="margin-top:16px"><a href="#" data-act="gate" data-g="connect">Change Supabase project</a></p>`}${isIosSafari() ? iosInstallHint() : ''}</div>`;
  if (g === 'create') return `<div class="welcome"><p class="lbl">Signed in as ${esc(S.user?.email || '')}</p><h1 style="font-size:40px;line-height:44px">Set up your house</h1><p>No house found for this account. Create one, then invite your partner from Settings. If your partner already set it up, ask them to invite this email, then tap Check again.</p>
    <form data-submit="create" style="margin-top:20px"><label class="f"><span>House name</span><input name="name" required value="Our house"></label><label class="f"><span>Your name</span><input name="display" required placeholder="Alex"></label>
    ${S.gateError ? `<div class="note-box">${esc(S.gateError)}</div>` : ''}<button class="btn pri" style="width:100%">Create house</button></form>
    <div class="stack" style="margin-top:12px"><button class="btn" style="width:100%" data-act="gate-recheck">Check again for an invite</button><button class="btn ghost" style="width:100%" data-act="gate-signout">Sign out</button></div></div>`;
  return '';
}
const isIosSafari = () => /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone;
const iosInstallHint = () => `<div class="okbox" style="margin-top:20px"><b>Install on iPhone:</b> tap Share, then <b>Add to Home Screen</b>, then open it from the icon and sign in there. The installed app keeps its own sign-in, separate from Safari.</div>`;
ACT.gate = el => { S.gate = el.dataset.g; S.gateError = ''; render(); };
ACT['gate-local'] = async () => { localStorage.setItem('hp.mode', 'local'); await startLocal(); go('#/today'); render(); };
SUBMIT.connect = async (f, fd) => { const url = fd.get('url').trim().replace(/\/$/, ''), key = fd.get('key').trim(); if (!/^https:\/\//.test(url)) { toast('The URL should start with https://'); return; }
  localStorage.setItem('hp.config', JSON.stringify({ url, key })); localStorage.setItem('hp.mode', 'cloud'); S.gate = 'loading'; render();
  try { await initSupabase(); S.gate = 'signin'; } catch (e) { S.gate = 'connect'; toast(e.message); } render(); };
SUBMIT.signin = async (f, fd) => { S.gateError = ''; S.gateEmail = fd.get('email').trim(); const btn = $('button', f); btn.disabled = true; btn.textContent = 'Signing in...';
  try { const session = await signIn(fd.get('email').trim(), fd.get('password')); await afterSignIn(session); } catch (e) { S.gateError = e.message === 'Invalid login credentials' ? 'That email and password didn\'t match.' : (e.message || 'Could not sign in'); S.gate = 'signin'; render(); } };
SUBMIT.create = async (f, fd) => { S.gateError = ''; try { await createHousehold(fd.get('name').trim(), fd.get('display').trim()); const session = await currentSession(); await afterSignIn(session); } catch (e) { S.gateError = e.message; render(); } };
ACT['gate-recheck'] = async () => { const session = await currentSession(); await afterSignIn(session); };
ACT['gate-signout'] = async () => { await S.sb.auth.signOut(); S.gate = 'signin'; render(); };
async function afterSignIn(session) {
  S.user = { id: session.user.id, email: session.user.email };
  const h = await resolveHousehold();
  if (!h) { S.gate = 'create'; render(); return; }
  await startCloud(session, h); if (!location.hash || location.hash === '#') location.hash = '#/today'; render();
}

async function reconnect() { try { await initSupabase(); const session = await currentSession(); if (session) await afterSignIn(session); } catch (e) { S.syncError = e.message; notifySync(); } }

/* ===== Share target / deep links ===== */
function handleIncomingShare() {
  const q = new URLSearchParams(location.search); if (!q.has('url') && !q.has('text') && !q.has('title')) return;
  const text = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  history.replaceState(null, '', location.pathname + '#/today');
  setTimeout(() => ACT.capture(null, null, { text, project: '' }), 50);
}

/* ===== Boot ===== */
async function boot() {
  applyTheme();
  try { await loadCache(); } catch (e) { $('#app').innerHTML = `<div class="welcome"><h1>Storage unavailable</h1><p>This browser blocked local storage (private browsing?). ${esc(e.message || '')}</p></div>`; return; }
  const mode = localStorage.getItem('hp.mode') || (cfg().url ? 'cloud' : null);
  window.addEventListener('hashchange', render);
  if (mode === 'local') { await startLocal(); }
  else if (mode === 'cloud' || cfg().url) {
    // Show cached data straight away if we have it, then confirm the session.
    if (S.meta.household && !S.meta.household.local && S.meta.mode === 'cloud') { S.household = S.meta.household; S.mode = 'cloud'; S.user = { id: S.meta.lastUser || LOCAL_USER, email: '' }; }
    S.gate = 'loading'; render();
    try {
      await initSupabase(); const session = await currentSession();
      if (!session) { S.household = null; S.gate = 'signin'; }
      else { await saveMeta('lastUser', session.user.id); await afterSignIn(session); }
    } catch (e) {
      // Offline with cached data: keep working; sync resumes when back online.
      if (S.household) { S.syncError = e.message || 'Offline'; } else { S.gate = navigator.onLine ? 'connect' : 'signin'; S.gateError = navigator.onLine ? '' : 'You\'re offline. Connect once to sign in.'; }
    }
  } else { S.gate = 'welcome'; }
  if (S.household && (!location.hash || location.hash === '#')) location.hash = '#/today';
  render(); handleIncomingShare();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => { });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
}
document.addEventListener('DOMContentLoaded', boot);
