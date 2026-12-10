/* ---------------- Domain logic ---------------- */
const PROJECT_STATUS = [['idea', 'Idea'], ['planning', 'Planning'], ['ready', 'Ready'], ['in_progress', 'In progress'], ['waiting', 'Waiting'], ['on_hold', 'On hold'], ['done', 'Done'], ['archived', 'Archived']];
const TASK_STATUS = [['todo', 'To do'], ['doing', 'Doing'], ['waiting', 'Waiting'], ['done', 'Done']];
const TASK_TYPES = [['buy', 'Buy'], ['diy', 'DIY'], ['trade', 'Trade'], ['admin', 'Admin']];
const PRIORITY = [['must', 'Must'], ['should', 'Should'], ['nice', 'Nice to have']];
const TIME_EST = [['15m', '15 min'], ['1h', '1 hr'], ['half_day', 'Half day'], ['full_day', 'Full day'], ['multi_day', 'Multi-day']];
const TIME_HOURS = { '15m': 0.25, '1h': 1, half_day: 4, full_day: 8, multi_day: 16 };
const ITEM_STATUS = [['considering', 'Considering'], ['decided', 'Decided, to buy'], ['ordered', 'Ordered'], ['delivered', 'Got it'], ['installed', 'Installed'], ['returned', 'Returned']];
const SHEENS = [['flat', 'Flat'], ['matt', 'Matt'], ['low_sheen', 'Low sheen'], ['satin', 'Satin'], ['semi_gloss', 'Semi-gloss'], ['gloss', 'Gloss'], ['other', 'Other']];
const PAINT_TYPES = ['Interior wall', 'Ceiling', 'Trim enamel', 'Primer / undercoat', 'Exterior', 'Floor', 'Other'];
const SURFACES = [['walls', 'Walls'], ['feature_wall', 'Feature wall'], ['ceiling', 'Ceiling'], ['skirting', 'Skirting'], ['architraves', 'Architraves'], ['doors', 'Doors'], ['door_frames', 'Door frames'], ['windows', 'Windows'], ['cabinetry', 'Cabinetry'], ['exterior', 'Exterior'], ['fence', 'Fence'], ['other', 'Other']];
const PJ_STATUS = [['planned', 'Planned'], ['bought', 'Bought'], ['in_progress', 'In progress'], ['done', 'Done']];
const M_KINDS = [['length', 'Length'], ['width', 'Width / opening'], ['height', 'Height'], ['depth', 'Depth'], ['area', 'Area'], ['perimeter', 'Perimeter'], ['diameter', 'Diameter'], ['count', 'Count'], ['other', 'Other']];
const M_UNITS = ['mm', 'cm', 'm', 'm2', 'ea'];
const CAT_COLOURS = ['#A7B09A', '#B48A5E', '#857B6D', '#2B2B2B', '#5E7A8A', '#6E8B74', '#9C6B5A', '#C2A36B', '#7A6E8F', '#8A9A5B', '#4F6D7A', '#A1665E', '#B5A48B', '#6B6257'];
const lbl = (list, v) => (list.find(x => x[0] === v) || [, v || ''])[1];

/* people */
function member(id) { return S.members.find(m => m.user_id === id) || null; }
function personColour(m, i) { const idx = i ?? S.members.indexOf(m); return idx === 1 ? 'var(--person-b)' : 'var(--person-a)'; }
function initial(m) { return m ? (m.display_name || '?').trim().charAt(0).toUpperCase() : '?'; }
function whoChip(userId, both) {
  if (both) return `<span class="who both" title="Both">${S.members.map(initial).join('')}</span>`;
  const m = member(userId); if (!m) return '';
  return `<span class="who" style="background:${personColour(m)}" title="${attr(m.display_name)}">${esc(initial(m))}</span>`;
}
const meName = () => (member(S.user.id) || {}).display_name || 'Me';

/* categories */
function catColour(catId) { const c = db.get('categories', catId); if (!c) return '#857B6D'; const cats = db.all('categories').sort(by('sort')); return c.colour_token && c.colour_token.startsWith('#') ? c.colour_token : CAT_COLOURS[cats.indexOf(c) % CAT_COLOURS.length]; }
const catName = id => (db.get('categories', id) || {}).name || '';

/* projects */
const projectTasks = pid => db.all('tasks', t => t.project_id === pid);
const projectSpaces = pid => db.all('project_spaces', l => l.project_id === pid).map(l => db.get('spaces', l.space_id)).filter(Boolean);
const projectTags = pid => db.all('project_tags', l => l.project_id === pid).map(l => db.get('tags', l.tag_id)).filter(Boolean);
function projectStats(p) {
  const tasks = projectTasks(p.id); const done = tasks.filter(t => t.status === 'done').length;
  const items = db.all('items', i => i.project_id === p.id);
  const itemSpend = items.filter(i => ['ordered', 'delivered', 'installed'].includes(i.status)).reduce((s, i) => s + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0);
  const taskSpend = tasks.filter(t => t.type !== 'buy').reduce((s, t) => s + (Number(t.cost_actual) || 0), 0);
  const paySpend = db.all('payments', x => x.project_id === p.id).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const planned = items.filter(i => !['returned'].includes(i.status)).reduce((s, i) => s + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0);
  const dates = tasks.flatMap(t => [t.start_date, t.end_date, t.due_date]).filter(Boolean).sort();
  return { tasks: tasks.length, done, spend: itemSpend + taskSpend + paySpend, planned, start: p.start_date || dates[0] || null, end: p.end_date || p.target_date || dates[dates.length - 1] || null };
}
function projectCover(p) {
  if (p.cover_asset_id) return { asset: p.cover_asset_id };
  const els = db.all('moodboard_elements', e => e.project_id === p.id).sort(by(e => (e.pinned ? 0 : 1) * 1e6 + (e.sort || 0)));
  const im = els.find(e => e.kind === 'image' && e.asset_id); if (im) return { asset: im.asset_id };
  const sw = paletteFor(p.id); if (sw.length) return { swatches: sw };
  return null;
}
function paletteFor(pid) {
  const els = db.all('moodboard_elements', e => e.project_id === pid);
  const pinned = els.filter(e => e.pinned); const src = pinned.length ? pinned : els;
  const out = [];
  for (const e of src) {
    if (e.kind === 'swatch' && e.hex) out.push(e.hex);
    else if (e.finish_id && db.get('finishes', e.finish_id)?.hex) out.push(db.get('finishes', e.finish_id).hex);
    else if (pinned.length && e.kind === 'image' && e.asset_id) { const a = db.getAny('assets', e.asset_id); if (a && a.dominant_hex) out.push(a.dominant_hex); }
  }
  for (const j of db.all('paint_jobs', j => j.project_id === pid)) { const f = db.get('finishes', j.finish_id); if (f && f.hex) out.push(f.hex); }
  return [...new Set(out)].slice(0, 8);
}

/* tasks */
function taskDeps(tid) { return db.all('task_dependencies', d => d.task_id === tid); }
function isBlocked(t) { return taskDeps(t.id).some(d => { const o = db.get('tasks', d.depends_on_task_id); return o && o.status !== 'done'; }); }
function setTaskStatus(t, status) {
  const patch = { status };
  if (status === 'done' && t.status !== 'done') { patch.completed_at = nowIso(); logActivity('completed', 'task', t.id, `Ticked off "${t.title}"`); }
  if (status !== 'done') patch.completed_at = null;
  db.update('tasks', t.id, patch);
  if (t.project_id) {
    const p = db.get('projects', t.project_id);
    if (p && status !== 'todo' && ['idea', 'planning', 'ready'].includes(p.status)) db.update('projects', p.id, { status: 'in_progress', started_at: p.started_at || nowIso() });
  }
}
function logActivity(verb, type, id, summary) { db.insert('activity', { verb, target_type: type, target_id: id, summary }); }

/* NSW prompts and safety */
const SPECIALIST_RE = /\b(electric\w*|sparky|wiring|power ?point|gpo|downlight\w*|light switch|plumb\w*|drain\w*|gas\w*|hot water|air ?con\w*|aircon|split system|refrigerat\w*)\b/i;
const ASBESTOS_RE = /\b(remov\w*|rip\w*|demo\w*|cut\w*|sand\w*|drill\w*)\b.*\b(skirting|wall|walls|eave\w*|ceiling|floor\w*|tile\w*|lino|vinyl|fibro|sheet\w*)\b|\b(fibro)\b/i;
function nswPrompts(t) {
  const rules = setting('nsw_rules', DEFAULT_SETTINGS().nsw_rules); const out = [];
  const val = Number(t.cost_estimate || t.cost_actual || 0);
  if (t.type === 'trade' || SPECIALIST_RE.test(t.title)) {
    if (SPECIALIST_RE.test(t.title)) out.push('Licensed trade only: electrical, plumbing, gas and air conditioning work needs a NSW licence at any value. When it\'s done, ask for the compliance certificate.');
    if (val > rules.licence_threshold_inc_gst) out.push(`Over ${money(rules.licence_threshold_inc_gst)}: the contractor must be licensed and you need a written contract.`);
    if (val > rules.hbc_insurance_threshold) out.push(`Over ${money(rules.hbc_insurance_threshold)}: ask for the Home Building Compensation (HBC) insurance certificate before paying a deposit.`);
    if (t.type === 'trade') out.push(`Deposit cap: no more than ${rules.max_deposit_pct}% for home building work. <a href="https://www.service.nsw.gov.au/transaction/check-a-builder-or-tradesperson-licence" target="_blank" rel="noopener">Check their licence</a>.`);
  }
  if (S.household && S.household.year_built && S.household.year_built < 1990 && ASBESTOS_RE.test(t.title)) out.push('This house was built before 1990. Get it tested for asbestos before removing or cutting into walls, skirting, eaves, ceilings or old floor coverings.');
  return out;
}

/* calendar entries (mirror of the calendar_entries view) */
function calendarEntries(from, to) {
  const out = []; const inR = (a, b) => (b || a) >= from && a <= to;
  for (const p of db.all('projects', p => !p.is_template && p.status !== 'archived')) { const s = p.start_date, e = p.end_date || p.target_date; if (s || e) { const a = s || e, b = e || s; if (inR(a, b)) out.push({ src: 'project', id: p.id, title: p.title, start: a, end: b, project_id: p.id, status: p.status }); } }
  for (const t of db.all('tasks', t => !t.in_inbox)) { const a = t.start_date || t.due_date; if (!a) continue; const b = t.end_date || t.start_date || t.due_date; if (inR(a, b)) out.push({ src: 'task', id: t.id, title: t.title, start: a, end: b, time: t.start_time, project_id: t.project_id, status: t.status, ms: t.is_milestone, due: !t.start_date, person: t.assignee_user_id, both: t.assignee_both }); }
  for (const i of db.all('items', i => i.expected_delivery && i.status === 'ordered')) if (inR(i.expected_delivery, i.expected_delivery)) out.push({ src: 'delivery', id: i.id, title: 'Delivery: ' + i.name, start: i.expected_delivery, end: i.expected_delivery, project_id: i.project_id });
  for (const r of db.all('recurring_tasks', r => r.next_due)) if (inR(r.next_due, r.next_due)) out.push({ src: 'home_care', id: r.id, title: r.title, start: r.next_due, end: r.next_due });
  for (const q of db.all('quotes', q => q.valid_until && ['requested', 'received'].includes(q.status))) if (inR(q.valid_until, q.valid_until)) out.push({ src: 'quote_expiry', id: q.id, title: 'Quote expires', start: q.valid_until, end: q.valid_until, project_id: q.project_id });
  return out;
}
function entriesOn(list, day) { return list.filter(e => e.start <= day && (e.end || e.start) >= day && (e.src !== 'project' || e.start === day || e.end === day)); }
function entryHref(e) { return e.src === 'project' ? `#/project/${e.id}` : e.src === 'task' ? `#/task/${e.id}` : e.src === 'delivery' ? `#/item/${e.id}` : e.project_id ? `#/project/${e.project_id}` : '#/calendar'; }

/* calculators */
const toMm = (v, u) => v == null ? null : u === 'm' ? v * 1000 : u === 'cm' ? v * 10 : v;
function wallArea(space) {
  if (!space || !space.length_m || !space.width_m || !space.height_m) return null;
  const gross = 2 * (Number(space.length_m) + Number(space.width_m)) * Number(space.height_m);
  const open = db.all('space_openings', o => o.space_id === space.id).reduce((s, o) => s + Number(o.width_m) * Number(o.height_m) * (o.qty || 1), 0);
  return Math.max(0, Math.round((gross - open) * 100) / 100);
}
const ceilingArea = sp => sp && sp.length_m && sp.width_m ? Math.round(sp.length_m * sp.width_m * 100) / 100 : null;
const litresNeeded = j => j.area_m2 && j.coverage_m2_per_l ? Math.round(j.area_m2 * (j.coats || 1) / j.coverage_m2_per_l * 100) / 100 : null;
function tinCombo(litres, sizes) {
  if (!litres) return []; sizes = [...(sizes || [1, 2, 4, 10, 15])].sort((a, b) => a - b);
  const target = Math.ceil(litres - 1e-9), max = target + Math.max(...sizes);
  const dp = Array(max + 1).fill(Infinity), choice = Array(max + 1).fill(0); dp[0] = 0;
  for (let v = 1; v <= max; v++) for (const s of sizes) if (s <= v && dp[v - s] + 1 < dp[v]) { dp[v] = dp[v - s] + 1; choice[v] = s; }
  let v = target; while (v <= max && dp[v] === Infinity) v++;
  const out = {}; while (v > 0 && choice[v]) { out[choice[v]] = (out[choice[v]] || 0) + 1; v -= choice[v]; }
  return Object.entries(out).map(([s, n]) => ({ size: Number(s), n })).sort((a, b) => b.size - a.size);
}
const tinText = c => c.map(x => `${x.n} × ${fmtN(x.size, 1)} L`).join(' + ');
function skirtingCalc(ms) {
  const d = setting('skirting_defaults', DEFAULT_SETTINGS().skirting_defaults);
  const stock = Math.round(d.stock_length_m * 1000); const waste = d.waste_pct || 0;
  const walls = [], gaps = [];
  for (const m of ms) { if (m.value == null) continue; const mm = toMm(Number(m.value), m.unit); for (let i = 0; i < (m.qty || 1); i++) (m.kind === 'width' ? gaps : walls).push({ label: m.label, mm }); }
  const total = walls.reduce((s, w) => s + w.mm, 0), open = gaps.reduce((s, g) => s + g.mm, 0);
  const net = Math.max(0, total - open), need = Math.ceil(net * (1 + waste / 100));
  // pieces: walls longer than a stock length are split (a join is needed)
  const pieces = []; for (const w of walls) { let r = w.mm, part = 1; const n = Math.ceil(w.mm / stock); while (r > 0) { const p = Math.min(stock, r); pieces.push({ label: n > 1 ? `${w.label} (${part++}/${n})` : w.label, mm: p }); r -= p; } }
  pieces.sort((a, b) => b.mm - a.mm); const bins = [];
  for (const p of pieces) { const kerf = 5; let b = bins.find(b => b.left >= p.mm + kerf); if (!b) { b = { cuts: [], left: stock }; bins.push(b); } b.cuts.push(p); b.left -= p.mm + kerf; }
  const byWaste = Math.ceil(need / stock);
  return { stock, waste, total, open, net, need, lengths: Math.max(bins.length, byWaste), bins, walls: walls.length, missing: ms.filter(m => m.value == null).length };
}

/* templates */
const TEMPLATES = {
  paint: {
    name: 'Paint a room', cat: 'Painting and finishes',
    tasks: [
      ['Clear and cover the room', 'diy', '1h'], ['Patch and fill holes', 'diy', '1h'], ['Sand filler and walls', 'diy', 'half_day', 1, 'Filler needs to dry'], ['Wash walls (sugar soap)', 'diy', '1h'],
      ['Tape edges', 'diy', '1h'], ['Prime patched areas (if needed)', 'diy', '1h'], ['Cut in and first coat', 'diy', 'half_day'], ['Second coat', 'diy', 'half_day', 0], ['Remove tape and touch up', 'diy', '1h'],
      ['Record the paint in the house passport', 'admin', '15m'],
    ],
    buy: ['Buy paint and supplies', ['Paint', 'Roller, tray and covers', 'Brushes (cutting in)', 'Drop sheets', "Painter's tape", 'Filler', 'Sandpaper / sanding block', 'Sugar soap']],
    measure: [['Ceiling height', 'height', 'Room']],
  },
  skirting: {
    name: 'Replace skirting', cat: 'Carpentry and joinery',
    tasks: [
      ['Measure every wall and door opening', 'diy', '15m'], ['Work out lengths and cut list', 'admin', '15m'], ['Remove old skirting', 'diy', 'half_day'], ['Check walls and floor, fix gaps', 'diy', '1h'],
      ['Cut and fit new skirting', 'diy', 'full_day'], ['Nail, glue and fill', 'diy', '1h'], ['Caulk top edge', 'diy', '1h', 0], ['Paint skirting', 'diy', 'half_day', 1, 'Caulk and filler to cure'],
    ],
    buy: ['Buy skirting and supplies', ['Skirting boards', 'Construction adhesive', 'Brad nails', 'Gap filler / caulk', 'Wood filler', 'Primer undercoat']],
    measure: [['Wall 1', 'length', 'Skirting cut list'], ['Wall 2', 'length', 'Skirting cut list'], ['Wall 3', 'length', 'Skirting cut list'], ['Wall 4', 'length', 'Skirting cut list'], ['Door opening 1', 'width', 'Skirting cut list']],
  },
  trade: {
    name: 'Get a trade in', cat: null,
    tasks: [
      ['Write down the scope of work', 'admin', '1h'], ['Shortlist 3 trades', 'admin', '1h'], ['Request quotes', 'trade', '1h', 0, null, ['Quote 1', 'Quote 2', 'Quote 3']], ['Check licences on Service NSW', 'admin', '15m'],
      ['Compare quotes and decide', 'admin', '1h'], ['Sign a written contract (over $5,000)', 'admin', '15m'], ['Pay deposit (10% max)', 'admin', '15m'], ['Book the job', 'trade', '15m'],
      ['Inspect the finished work', 'admin', '1h'], ['Pay the final invoice', 'admin', '15m'], ['File the compliance certificate', 'admin', '15m'],
    ],
  },
  buyitem: {
    name: 'Buy an item', cat: 'Storage and furniture',
    tasks: [['Measure the space', 'diy', '15m'], ['Shortlist options', 'buy', '1h'], ['Decide together', 'admin', '15m'], ['Order', 'buy', '15m'], ['Delivery', 'admin', '15m'], ['Install / assemble', 'diy', '1h']],
    measure: [['Space width', 'width', 'Will it fit'], ['Space depth', 'depth', 'Will it fit'], ['Space height', 'height', 'Will it fit']],
  },
};
function applyTemplate(key, p, spaceId) {
  const tpl = TEMPLATES[key]; if (!tpl) return;
  let prev = null, sort = 0;
  for (const [title, type, est, lag, lagNote, checklist] of tpl.tasks) {
    const t = db.insert('tasks', { project_id: p.id, space_id: spaceId || null, title, type, status: 'todo', time_estimate: est, sort: sort++ });
    if (prev && lag !== undefined && lag !== null) db.insert('task_dependencies', { task_id: t.id, depends_on_task_id: prev.id, lag_days: lag || 0 });
    else if (prev && key !== 'trade') db.insert('task_dependencies', { task_id: t.id, depends_on_task_id: prev.id, lag_days: 0 });
    else if (prev && key === 'trade') db.insert('task_dependencies', { task_id: t.id, depends_on_task_id: prev.id, lag_days: 0 });
    (checklist || []).forEach((b, i) => db.insert('checklist_items', { task_id: t.id, body: b, sort: i }));
    if (lagNote) db.update('tasks', t.id, { notes: lagNote + '.' });
    prev = t;
  }
  if (tpl.buy) {
    const [title, items] = tpl.buy;
    const bt = db.insert('tasks', { project_id: p.id, space_id: spaceId || null, title, type: 'buy', status: 'todo', time_estimate: '1h', sort: -1 });
    items.forEach((name, i) => db.insert('items', { project_id: p.id, task_id: bt.id, name, qty: 1, status: 'considering', sort: i, store: 'Bunnings' }));
  }
  (tpl.measure || []).forEach(([label, kind, group], i) => db.insert('measurements', { project_id: p.id, space_id: spaceId || null, label, kind, group_name: group, unit: 'mm', qty: 1, sort: i }));
}

/* capture keyword shortcuts (rules, not AI) */
const VERB_TYPES = [[/^(buy|get|order|grab|pick up|purchase)\b/i, 'buy'], [/^(call|book|hire|quote|get a quote|ring)\b/i, 'trade'], [/^(email|apply|lodge|check|find out|research|register|cancel|pay)\b/i, 'admin']];
function parseCapture(text) {
  const out = { raw: text, url: firstUrl(text), type: null, qty: null, space: null, store: null, title: '' };
  let s = text.replace(out.url, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, ty] of VERB_TYPES) if (re.test(s)) { out.type = ty; break; }
  const spaces = db.all('spaces').sort((a, b) => b.name.length - a.name.length);
  for (const sp of spaces) { const re = new RegExp('\\b(for |in |the )?(the )?' + sp.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'); if (re.test(s)) { out.space = sp; s = s.replace(re, ' '); break; } }
  const stores = setting('stores', DEFAULT_SETTINGS().stores);
  for (const st of [...stores].sort((a, b) => b.length - a.length)) { const re = new RegExp('\\b(at |from )?' + st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'); if (re.test(s)) { out.store = st; s = s.replace(re, ' '); break; } }
  if (!out.store && out.url) out.store = retailerOf(out.url) || null;
  if (out.url && !out.type) out.type = 'buy';
  const q = s.match(/\b(\d{1,3})\b(?!\s?(mm|cm|m|l|litres?|kg)\b)/i);
  if (q && out.type === 'buy') { out.qty = Number(q[1]); }
  s = s.replace(/\s+/g, ' ').trim();
  out.title = s ? s.charAt(0).toUpperCase() + s.slice(1) : (out.url ? (nameFromUrl(out.url) || (out.store ? out.store + ' link' : domainOf(out.url))) : '');
  if (out.type === 'buy') { let nm = s.replace(VERB_TYPES[0][0], '').trim(); if (out.qty) nm = nm.replace(new RegExp('\\b' + out.qty + '\\b'), '').trim(); out.itemName = nm ? nm.charAt(0).toUpperCase() + nm.slice(1) : (out.url ? (nameFromUrl(out.url) || (out.store || domainOf(out.url)) + ' item') : ''); }
  return out;
}

/* export / import */
async function exportData(withPhotos) {
  const tables = {}; for (const t of SYNC_TABLES) tables[t] = db.all(t);
  const out = { app: 'house-projects', version: 1, exported_at: nowIso(), household: S.household, members: S.members, tables };
  if (withPhotos) { out.blobs = {}; for (const [k, b] of await IDB.all('blobs')) out.blobs[k] = await blobToDataUrl(b); }
  return out;
}
async function importData(data) {
  if (!data || data.app !== 'house-projects') throw new Error('That file is not a House Projects export');
  const hid = S.household.id; const oldHid = data.household && data.household.id; const idMap = new Map();
  // map rows whose unique key already exists here (categories, tags, settings)
  const uniq = { categories: r => db.find('categories', c => c.name === r.name), tags: r => db.find('tags', c => c.name === r.name), settings: r => db.find('settings', c => c.key === r.key) };
  const fkCols = c => c.endsWith('_id') && c !== 'household_id' && c !== 'user_id' && c !== 'assignee_user_id' && c !== 'lead_user_id' && c !== 'paid_by_user_id' && c !== 'measured_by' && c !== 'target_id';
  for (const t of SYNC_TABLES) for (const r of (data.tables[t] || [])) { const ex = uniq[t] && uniq[t](r); if (ex) idMap.set(r.id, ex.id); }
  const remapPath = p => p && oldHid ? p.replace(oldHid, hid) : p;
  let n = 0;
  for (const t of SYNC_TABLES) {
    for (const r0 of (data.tables[t] || [])) {
      if (idMap.has(r0.id) && idMap.get(r0.id) !== r0.id) continue; // merged into existing
      const r = { ...r0, household_id: hid };
      for (const c in r) if ((fkCols(c) || c === 'target_id') && idMap.has(r[c])) r[c] = idMap.get(r[c]);
      if (t === 'assets') { r.storage_path = remapPath(r.storage_path); r.thumb_path = remapPath(r.thumb_path); }
      if (['created_by', 'assignee_user_id', 'lead_user_id', 'paid_by_user_id', 'measured_by', 'user_id'].some(c => r[c] === LOCAL_USER)) for (const c of ['created_by', 'assignee_user_id', 'lead_user_id', 'paid_by_user_id', 'measured_by', 'user_id']) if (r[c] === LOCAL_USER) r[c] = S.user.id;
      if (t === 'capture_tokens') continue;
      db._put(t, r); enqueue({ kind: 'upsert', table: t, id: r.id, data: pick(t, r) }); n++;
    }
  }
  if (data.blobs) for (const k in data.blobs) { const nk = remapPath(k); const b = await dataUrlToBlob(data.blobs[k]); await IDB.put('blobs', nk, b); enqueue({ kind: 'upload', key: nk, path: nk, table: 'assets', id: nk }); }
  notify(); return n;
}
