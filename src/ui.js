/* ---------------- UI framework ---------------- */
const ICONS = {
  today: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  projects: '<rect x="4" y="4" width="7" height="9"/><rect x="13" y="4" width="7" height="5"/><rect x="13" y="11" width="7" height="9"/><rect x="4" y="15" width="7" height="5"/>',
  shop: '<path d="M5 8h14l-1.2 12H6.2L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  house: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  photo: '<rect x="3.5" y="5.5" width="17" height="13" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 2.5-2.5L20 17"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6.8"/><path d="M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  swatch: '<rect x="5" y="3.5" width="8" height="17" rx="1"/><path d="M13 8l5 2-4.5 10.5"/><circle cx="9" cy="16.5" r="1"/>',
  note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8 9h8M8 12.5h6"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  ruler: '<path d="M3.5 15.5l12-12 5 5-12 12z"/><path d="M7 12l2 2M9.5 9.5l1.5 1.5M12 7l2 2"/>',
  paint: '<rect x="4" y="4" width="13" height="6" rx="1"/><path d="M17 7h2.5v5H11v3"/><rect x="9.5" y="15" width="3" height="5.5" rx="1"/>',
  inbox: '<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2"/>',
  gantt: '<path d="M4 5v15h16"/><path d="M7 8h6M10 12h7M8 16h5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2"/>',
};
const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

let ROUTE = { name: 'today', params: [], q: {} };
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, ''); const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  return { name: parts[0] || 'today', params: parts.slice(1), q };
}
const go = h => { if (location.hash === h) render(); else location.hash = h; };

/* render with focus protection: never re-render while someone is typing */
let pendingRender = false;
function typing() { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'file' && a.type !== 'color'; }
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !typing()) { pendingRender = false; render(); } }, 0));
let FORCE = null; // set after a form submit so the list refreshes even though the input still has focus
listeners.add(() => {
  if (typing() && !FORCE) { pendingRender = true; return; }
  const f = FORCE; FORCE = null; render();
  if (f && !f.sheet) { const inp = document.querySelector(`form[data-submit="${f.sel}"] [name="${f.name}"]`); if (inp) inp.focus({ preventScroll: true }); }
});

const scrollMem = new Map();
let lastRouteKey = '';
function render() {
  const app = $('#app'); if (!app) return;
  const key = location.hash;
  if (key !== lastRouteKey) { scrollMem.set(lastRouteKey, window.scrollY); }
  ROUTE = parseRoute();
  if (!S.household) { app.innerHTML = renderGate(); afterRender(app); return; }
  const v = (VIEWS[ROUTE.name] || VIEWS.notfound)(...ROUTE.params);
  app.innerHTML = shell(v);
  afterRender(app);
  if (key !== lastRouteKey) { window.scrollTo(0, scrollMem.get(key) || 0); lastRouteKey = key; }
  if (SHEET.fn) refreshSheet();
}
function afterRender(root) { hydrateImages(root); $$('[data-autofocus]', root).forEach(el => el.focus()); if (VIEW_AFTER) { const f = VIEW_AFTER; VIEW_AFTER = null; f(root); } }
let VIEW_AFTER = null;

function navItem(href, name, label, on) { return `<a href="${href}" class="${on ? 'on' : ''}">${ico(name)}<span>${label}</span></a>`; }
function shell(v) {
  const r = ROUTE.name; const sec = v.section || r;
  const st = syncState();
  const inboxN = db.all('tasks', t => t.in_inbox && t.status !== 'done').length;
  return `<div class="shell">
  <aside class="side" aria-label="Main">
    <p class="serif" style="font-size:22px;line-height:28px;padding:0 12px 4px">${esc(S.household.name || CONFIG.appName)}</p>
    <p class="lbl" style="padding:0 12px 16px">${S.members.map(m => esc(m.display_name)).join(' · ')}</p>
    ${navItem('#/today', 'today', 'Today', sec === 'today')}
    ${navItem('#/projects', 'projects', 'Projects', sec === 'projects')}
    ${navItem('#/shop', 'shop', 'Shop', sec === 'shop')}
    ${navItem('#/house', 'house', 'House', sec === 'house')}
    ${navItem('#/search', 'search', 'Search', sec === 'search')}
    <button class="capbtn" data-act="capture">${ico('plus', 18)}Capture</button>
    <div style="height:16px"></div>
    ${navItem('#/inbox', 'inbox', 'Inbox' + (inboxN ? ` <span class="mono muted">${inboxN}</span>` : ''), sec === 'inbox')}
    ${navItem('#/calendar', 'cal', 'Calendar', sec === 'calendar')}
    ${navItem('#/timeline', 'gantt', 'Timeline', sec === 'timeline')}
    <div class="foot">${navItem('#/settings', 'gear', 'Settings', sec === 'settings')}<p style="padding:8px 12px"><span class="sync ${st.cls}" data-sync><span class="dot"></span>${esc(st.text)}</span></p></div>
  </aside>
  <main class="main"><div class="${v.narrow ? 'narrow' : 'wrap'}">${v.html}</div></main>
  <nav class="bnav" aria-label="Main">
    ${navItem('#/today', 'today', 'Today', sec === 'today')}
    ${navItem('#/projects', 'projects', 'Projects', ['projects', 'timeline', 'calendar'].includes(sec))}
    <button class="cap" data-act="capture" aria-label="Capture">${ico('plus', 24)}</button>
    ${navItem('#/shop', 'shop', 'Shop', sec === 'shop')}
    ${navItem('#/house', 'house', 'House', ['house', 'settings', 'inbox', 'search'].includes(sec))}
  </nav></div>`;
}
syncListeners.add(() => { const st = syncState(); $$('[data-sync]').forEach(el => { el.className = 'sync ' + st.cls; el.innerHTML = `<span class="dot"></span>${esc(st.text)}`; }); });

/* ---------- page header ---------- */
function ph(title, { label = '', back = '', backLabel = '', right = '', sync = false } = {}) {
  const st = syncState();
  return `${back ? `<a class="back" href="${back}">${ico('back', 16)}${esc(backLabel || 'Back')}</a>` : ''}
  <div class="ph"><div style="min-width:0;flex:1">${label ? `<p class="lbl">${label}</p>` : ''}<h1>${title}</h1></div>
  <div class="segs">${sync ? `<span class="sync ${st.cls}" data-sync><span class="dot"></span>${esc(st.text)}</span>` : ''}${right}</div></div>`;
}
const sec = (title, body, action = '') => `<section class="sec"><div class="sh"><h2>${title}</h2>${action}</div>${body}</section>`;

/* ---------- bound inputs ---------- */
const bind = (t, id, f, type = 'text') => `data-bind="${t}|${id}|${f}" data-type="${type}"`;
function fText(t, r, f, label, o = {}) { return `<label class="f"><span>${label}</span><input ${bind(t, r.id, f)} value="${attr(r[f] ?? '')}" placeholder="${attr(o.ph || '')}" ${o.inputmode ? `inputmode="${o.inputmode}"` : ''} autocomplete="off"></label>`; }
function fNum(t, r, f, label, o = {}) { return `<label class="f"><span>${label}</span><input ${bind(t, r.id, f, o.int ? 'int' : 'num')} value="${attr(r[f] ?? '')}" inputmode="decimal" placeholder="${attr(o.ph || '')}" class="mono"></label>`; }
function fDate(t, r, f, label) { return `<label class="f"><span>${label}</span><input type="date" ${bind(t, r.id, f, 'date')} value="${attr(r[f] || '')}"></label>`; }
function fTime(t, r, f, label) { return `<label class="f"><span>${label}</span><input type="time" ${bind(t, r.id, f, 'time')} value="${attr((r[f] || '').slice(0, 5))}"></label>`; }
function fArea(t, r, f, label, o = {}) { return `<label class="f"><span>${label}</span><textarea ${bind(t, r.id, f)} placeholder="${attr(o.ph || '')}">${esc(r[f] || '')}</textarea></label>`; }
function fSel(t, r, f, label, opts, o = {}) { return `<label class="f"><span>${label}</span><select ${bind(t, r.id, f, o.type || 'text')}>${o.blank !== false ? `<option value="">${esc(o.blank || 'None')}</option>` : ''}${opts.map(([v, l]) => `<option value="${attr(v)}" ${String(r[f] ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`; }
function fChk(t, r, f, label) { return `<label class="chk-row"><input type="checkbox" ${bind(t, r.id, f, 'bool')} ${r[f] ? 'checked' : ''}>${label}</label>`; }
const memberOpts = () => S.members.map(m => [m.user_id, m.display_name]);
const spaceOpts = () => db.all('spaces').sort(by('sort')).sort(by('name')).map(s => [s.id, s.name]);
const projectOpts = () => db.all('projects', p => !p.is_template && p.status !== 'archived').sort(by('title')).map(p => [p.id, p.title]);
const catOpts = () => db.all('categories').sort(by('sort')).map(c => [c.id, c.name]);
const paintOpts = () => db.all('finishes', f => f.kind === 'paint').sort(by('name')).map(f => [f.id, [f.brand, f.name].filter(Boolean).join(' ') + (f.sheen ? ' · ' + lbl(SHEENS, f.sheen) : '')]);
const opts = list => list.map(x => Array.isArray(x) ? x : [x, x]);

function parseVal(v, type, el) {
  if (type === 'bool') return el.checked;
  if (v === '' || v == null) return null;
  if (type === 'num') return num(v.replace(/[$,\s]/g, ''));
  if (type === 'int') { const n = num(v.replace(/[,\s]/g, '')); return n == null ? null : Math.round(n); }
  if (type === 'time') return v.length === 5 ? v + ':00' : v;
  return v;
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.bind) {
    const [t, id, f] = el.dataset.bind.split('|');
    let v = parseVal(el.value, el.dataset.type, el);
    if (f === 'title' || f === 'name' || f === 'label' || f === 'question') { if (!v) { el.value = db.get(t, id)?.[f] || ''; return; } }
    const patch = { [f]: v };
    if (t === 'tasks' && f === 'status') { setTaskStatus(db.get('tasks', id), v); return; }
    if (t === 'tasks' && f === 'start_date' && v) { const r = db.get('tasks', id); if (r && (!r.end_date || r.end_date < v)) patch.end_date = v; }
    if (t === 'projects' && f === 'start_date' && v) { const r = db.get('projects', id); if (r && r.end_date && r.end_date < v) patch.end_date = v; }
    if (t === 'projects' && f === 'status' && v === 'done') patch.completed_at = nowIso();
    if (t === 'projects' && f === 'status' && v === 'in_progress') { const r = db.get('projects', id); if (r && !r.started_at) patch.started_at = nowIso(); }
    if (t === 'items' && f === 'status' && v === 'delivered') { const r = db.get('items', id); if (r && !r.delivered_on) patch.delivered_on = today(); }
    if (t === 'measurements' && f === 'value' && v != null) { patch.measured_on = today(); patch.measured_by = S.user.id; }
    db.update(t, id, patch);
    return;
  }
  if (el.dataset.upload) { handleUpload(el); return; }
  if (el.dataset.ch) { const fn = CHANGE[el.dataset.ch]; if (fn) fn(el, e); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('ie') && e.target.tagName === 'INPUT') e.target.blur(); if (e.key === 'Escape' && SHEET.el) closeSheet(); });
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (a) { const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); fn(a, e); } return; }
  const g = e.target.closest('[data-go]'); if (g && !e.target.closest('a,button,input,select,textarea,label')) { go(g.dataset.go); }
});
document.addEventListener('submit', e => { const f = e.target; if (f.dataset.submit) { e.preventDefault(); const fn = SUBMIT[f.dataset.submit]; const a = document.activeElement;
  FORCE = { sel: f.dataset.submit, name: a && a.form === f ? a.name : '', sheet: !!f.closest('.sheet') }; if (fn) fn(f, new FormData(f)); notify(); } });
const ACT = {}, SUBMIT = {}, CHANGE = {};

/* ---------- sheets ---------- */
const SHEET = { el: null, scrim: null, fn: null };
function openSheet(fn) {
  closeSheet(true);
  SHEET.fn = typeof fn === 'function' ? fn : () => fn;
  const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.dataset.act = 'sheet-close';
  const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = '<div class="grab"></div><div class="shb"></div>';
  document.body.append(scrim, el); SHEET.el = el; SHEET.scrim = scrim;
  refreshSheet();
  requestAnimationFrame(() => { scrim.classList.add('on'); el.classList.add('on'); const af = $('[data-autofocus]', el); if (af && window.innerWidth > 700) af.focus(); else if (af && af.dataset.autofocus === 'always') af.focus(); });
  document.body.style.overflow = 'hidden';
}
function refreshSheet() {
  if (!SHEET.el || !SHEET.fn) return;
  if (typing() && SHEET.el.contains(document.activeElement)) return;
  const html = SHEET.fn(); if (html == null) { closeSheet(); return; }
  $('.shb', SHEET.el).innerHTML = html; hydrateImages(SHEET.el);
}
function closeSheet(instant) {
  if (!SHEET.el) return; const { el, scrim } = SHEET; SHEET.el = SHEET.scrim = SHEET.fn = null;
  document.body.style.overflow = '';
  if (instant) { el.remove(); scrim.remove(); return; }
  el.classList.remove('on'); scrim.classList.remove('on'); setTimeout(() => { el.remove(); scrim.remove(); }, 280);
}
ACT['sheet-close'] = () => closeSheet();
const sheetHead = (title, extra = '') => `<div class="sht"><h2>${title}</h2><div class="segs">${extra}<button class="iconbtn" data-act="sheet-close" aria-label="Close">${ico('close')}</button></div></div>`;

/* ---------- toast ---------- */
let toastT;
function toast(msg, undo) {
  $('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; document.body.appendChild(t);
  if (undo) t.querySelector('button').onclick = () => { undo(); t.remove(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), undo ? 6000 : 2600);
}
function softDelete(t, id, label) { db.remove(t, id); toast(`${label || 'Deleted'}`, () => db.update(t, id, { deleted_at: null })); }

/* ---------- shared components ---------- */
function statusPill(s, list = PROJECT_STATUS) { return `<span class="pill ${s}">${esc(lbl(list, s))}</span>`; }
function typeTag(t) { return `<span class="ty ${t}">${esc(lbl(TASK_TYPES, t))}</span>`; }
function budgetBar(p, st) {
  const est = Number(p.budget_estimate) || 0; if (!est && !st.spend) return '';
  const cont = Number(p.contingency_pct ?? 15); const cap = est * (1 + cont / 100) || st.spend || 1;
  const w = Math.min(100, st.spend / cap * 100); const tick = est ? est / cap * 100 : null;
  return `<div><div class="mono tiny" style="display:flex;justify-content:space-between"><span>${money(st.spend)}</span><span class="muted">${est ? `of ${money(est)} + ${fmtN(cont)}%` : 'no budget set'}</span></div>
  <div class="bar4" style="margin-top:6px"><i class="${st.spend > cap ? 'over' : ''}" style="width:${w}%"></i>${tick ? `<em style="left:${tick}%"></em>` : ''}</div></div>`;
}
function projectCard(p) {
  const st = projectStats(p); const cov = projectCover(p); const sps = projectSpaces(p.id);
  const covHtml = cov && cov.asset ? `<img data-asset="${cov.asset}" data-thumb="1" alt="">` : cov && cov.swatches ? `<div class="strip">${cov.swatches.map(h => `<span style="background:${attr(h)}"></span>`).join('')}</div>` : `<div class="strip"><span style="background:${catColour(p.category_id)};opacity:.35"></span></div>`;
  return `<a class="pcard" href="#/project/${p.id}"><div class="cov">${covHtml}</div><div class="bd">
    <div class="meta"><span class="lbl" style="font-size:11px">${esc(catName(p.category_id) || 'Project')}</span>${statusPill(p.status)}</div>
    <h3>${esc(p.title)}</h3>
    <div class="meta">${sps.map(s => `<span>${esc(s.name)}</span>`).join('')}${st.tasks ? `<span class="mono">${st.done}/${st.tasks}</span>` : ''}${st.start || st.end ? `<span>${esc(fmtRange(st.start, st.end))}</span>` : ''}${p.lead_user_id ? whoChip(p.lead_user_id) : ''}</div>
    ${budgetBar(p, st)}</div></a>`;
}
function taskRow(t, o = {}) {
  const p = t.project_id ? db.get('projects', t.project_id) : null; const blocked = t.status !== 'done' && isBlocked(t);
  const bits = [];
  if (o.showProject !== false && p) bits.push(esc(p.title));
  if (t.start_date) bits.push((t.start_date === today() ? 'Today' : fmtDate(t.start_date, { dow: true })) + (t.start_time ? ' ' + fmtTime(t.start_time) : ''));
  if (t.due_date && t.status !== 'done') bits.push(`<span class="${t.due_date < today() ? 'warn' : ''}">Due ${fmtDate(t.due_date)}</span>`);
  if (t.time_estimate) bits.push(lbl(TIME_EST, t.time_estimate));
  if (blocked) bits.push('<span class="warn">Waiting on another task</span>');
  if (t.status === 'waiting' && t.waiting_on) bits.push(`<span class="warn">${esc(t.waiting_on)}</span>`);
  const nChk = db.all('checklist_items', c => c.task_id === t.id); if (nChk.length) bits.push(`<span class="mono">${nChk.filter(c => c.done).length}/${nChk.length}</span>`);
  return `<div class="row ${t.status === 'done' ? 'done' : ''} ${o.boxed ? 'boxed' : ''}" data-go="#/task/${t.id}">
    <button class="chk ${t.status === 'done' ? 'on' : ''} ${blocked ? 'blocked' : ''}" data-act="task-toggle" data-id="${t.id}" aria-label="${t.status === 'done' ? 'Mark not done' : 'Mark done'}">${t.status === 'done' ? ico('check', 16) : ''}</button>
    <span class="swa" style="background:${p ? catColour(p.category_id) : 'var(--rule)'}"></span>
    <div class="t"><b>${esc(t.title)}</b><small>${bits.join(' · ')}</small></div>
    <div class="r">${t.type !== 'diy' ? typeTag(t.type) : ''}${whoChip(t.assignee_user_id, t.assignee_both)}</div></div>`;
}
ACT['task-toggle'] = el => { const t = db.get('tasks', el.dataset.id); if (!t) return; setTaskStatus(t, t.status === 'done' ? 'todo' : 'done'); el.closest('.row')?.classList.add('ticked'); };
function itemRow(i, o = {}) {
  const link = primaryLink(i.id); const total = (Number(i.unit_price) || 0) * (Number(i.qty) || 1);
  const p = o.showProject && i.project_id ? db.get('projects', i.project_id) : null;
  return `<div class="row" data-go="#/item/${i.id}">
    ${o.cart ? `<button class="chk sq ${i.in_cart ? 'on' : ''}" data-act="cart" data-id="${i.id}" aria-label="In trolley">${i.in_cart ? ico('check', 14) : ''}</button>` : ''}
    ${i.image_asset_id ? `<img data-asset="${i.image_asset_id}" data-thumb="1" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:2px;flex:none;background:var(--chip)">` : ''}
    <div class="t"><b>${esc(i.name)}</b><small>${[i.qty && Number(i.qty) !== 1 ? `<span class="mono">× ${fmtN(i.qty, 2)}${i.unit ? ' ' + esc(i.unit) : ''}</span>` : '', o.showStore !== false && i.store ? esc(i.store) : '', i.sku ? `<span class="mono">${esc(i.sku)}</span>` : '', p ? esc(p.title) : '', o.showStatus ? esc(lbl(ITEM_STATUS, i.status)) : ''].filter(Boolean).join(' · ')}</small></div>
    <div class="r">${total ? `<span class="mono small">${money(total)}</span>` : ''}${link ? `<a class="iconbtn" href="${attr(link.url)}" target="_blank" rel="noopener" aria-label="Open in store">${ico('open', 18)}</a>` : ''}${o.got ? `<button class="btn sm" data-act="item-got" data-id="${i.id}">Got it</button>` : ''}</div></div>`;
}
const primaryLink = iid => db.all('item_links', l => l.item_id === iid).sort(by(l => (l.is_primary ? 0 : 1) * 1000 + (l.sort || 0)))[0] || null;
ACT.cart = el => { const i = db.get('items', el.dataset.id); db.update('items', i.id, { in_cart: !i.in_cart }); };
ACT['item-got'] = el => { const i = db.get('items', el.dataset.id); db.update('items', i.id, { status: 'delivered', in_cart: false, delivered_on: today() }); logActivity('bought', 'item', i.id, `Got ${i.name}`); toast('Marked as got', () => db.update('items', i.id, { status: 'decided', delivered_on: null })); };
function mRow(m, o = {}) {
  const ctx = [m.group_name, o.showSpace && m.space_id ? (db.get('spaces', m.space_id) || {}).name : '', o.showProject && m.project_id ? (db.get('projects', m.project_id) || {}).title : '', m.qty > 1 ? `× ${m.qty}` : '', lbl(M_KINDS, m.kind)].filter(Boolean).map(esc).join(' · ');
  return `<div class="mrow ${m.value == null ? 'todo' : ''}"><div class="t"><b>${esc(m.label)}</b><small>${ctx}</small></div>
  <input class="mval" ${bind('measurements', m.id, 'value', 'num')} value="${attr(m.value ?? '')}" inputmode="decimal" placeholder="____" aria-label="${attr(m.label)} value"><span class="unit">${esc(m.unit === 'm2' ? 'm²' : m.unit)}</span>
  <button class="iconbtn" data-act="m-edit" data-id="${m.id}" aria-label="Edit">${ico('right', 18)}</button></div>`;
}
function paintChip(f, href) { return `<a class="pchip" href="${href || '#/paint/' + f.id}"><span style="background:${attr(f.hex || '#ddd')}"></span><p>${esc(f.name)}</p><small>${esc([f.brand, lbl(SHEENS, f.sheen)].filter(Boolean).join(' · '))}</small></a>`; }

/* ---------- uploads ---------- */
async function handleUpload(el) {
  const files = Array.from(el.files || []); el.value = ''; if (!files.length) return;
  const kind = el.dataset.upload; const id = el.dataset.id;
  try {
    let n = 0;
    for (const f of files) {
      const a = await addImage(f); n++;
      if (kind === 'mb') { db.insert('moodboard_elements', { project_id: id, kind: 'image', asset_id: a.id, sort: Date.now() % 1e9 }); }
      else if (kind === 'mbspace') { db.insert('moodboard_elements', { space_id: id, kind: 'image', asset_id: a.id, sort: Date.now() % 1e9 }); }
      else if (kind === 'cover') db.update('projects', id, { cover_asset_id: a.id });
      else if (kind === 'space-cover') db.update('spaces', id, { cover_asset_id: a.id });
      else if (kind === 'item-img') db.update('items', id, { image_asset_id: a.id });
      else if (kind === 'label') db.update('finishes', id, { label_asset_id: a.id });
      else if (kind === 'swatch-photo') db.update('finishes', id, { swatch_asset_id: a.id });
      else if (kind === 'm-photo') db.update('measurements', id, { photo_asset_id: a.id });
      else if (kind === 'cap') { CAPTURE.photos.push(a.id); refreshSheet(); }
    }
    if (kind === 'mb' && n) logActivity('uploaded', 'project', id, `Added ${n} image${n > 1 ? 's' : ''} to ${db.get('projects', id)?.title || 'a mood board'}`);
  } catch (e) { toast(e.message || 'Upload failed'); }
}
const uploadBtn = (kind, id, label, o = {}) => `<label class="btn ${o.cls || 'sm'}">${ico('photo', 16)}${label}<input type="file" accept="image/*" ${o.multiple ? 'multiple' : ''} ${o.capture ? 'capture="environment"' : ''} data-upload="${kind}" data-id="${id || ''}" class="sr"></label>`;
