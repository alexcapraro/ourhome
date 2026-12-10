'use strict';
/* =====================================================================
   CONFIG: paste your Supabase project URL and publishable (anon) key.
   Both are safe in client code because every table is protected by
   row-level security. Never put the service_role / secret key here.
   Leave blank to be asked on first launch (stored on this device only).
   ===================================================================== */
const CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  appName: 'Our House',
};

const APP_VERSION = '0.1.0';
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';

/* Writable columns per table, generated from supabase/schema.sql.
   created_by / created_at / updated_at are set by the server. */
const COLS = /*COLS_JSON*/{};

/* Sync order respects foreign keys (parents first). */
const SYNC_TABLES = ['assets','spaces','space_openings','categories','tags','contacts','projects','project_spaces','project_tags',
  'tasks','task_dependencies','checklist_items','finishes','finish_usages','items','item_links','item_alternatives','paint_jobs',
  'measurements','documents','moodboard_elements','reactions','quotes','payments','decisions','decision_options','decision_votes',
  'recurring_tasks','comments','activity','capture_tokens','settings'];

/* ---------------- utils ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const esc = s => s == null ? '' : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const attr = esc;
const nowIso = () => new Date().toISOString();
const pad2 = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const today = () => dstr(new Date());
const isoDay = iso => iso ? dstr(new Date(iso)) : null;
const pdate = s => { if (!s) return null; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = pdate(s); d.setDate(d.getDate() + n); return dstr(d); };
const diffDays = (a, b) => Math.round((pdate(b) - pdate(a)) / 86400000);
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtDate = (s, opt = {}) => { if (!s) return ''; const d = pdate(s); const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''; return (opt.dow ? DOW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MON[d.getMonth()] + y; };
const fmtRange = (a, b) => !a && !b ? '' : (a && b && a !== b ? fmtDate(a) + ' – ' + fmtDate(b) : fmtDate(a || b)).replace(' – ', ' to ');
const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; const hh = h % 12 || 12; return m ? `${hh}:${pad2(m)}${ap}` : `${hh}${ap}`; };
const money = (n, dp) => n == null || n === '' || isNaN(n) ? '' : '$' + Number(n).toLocaleString('en-AU', { minimumFractionDigits: dp ?? (Number(n) % 1 ? 2 : 0), maximumFractionDigits: 2 });
const num = v => v === '' || v == null ? null : (isNaN(Number(v)) ? null : Number(v));
const fmtN = (n, dp = 0) => n == null ? '' : Number(n).toLocaleString('en-AU', { maximumFractionDigits: dp });
const ago = iso => { if (!iso) return ''; const s = (Date.now() - new Date(iso)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : d + ' days ago'; };
const domainOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const RETAILERS = { 'bunnings.com.au': 'Bunnings', 'ikea.com': 'IKEA', 'officeworks.com.au': 'Officeworks', 'beaconlighting.com.au': 'Beacon Lighting', 'templeandwebster.com.au': 'Temple & Webster', 'amazon.com.au': 'Amazon', 'kmart.com.au': 'Kmart', 'pinterest.com': 'Pinterest', 'pinterest.com.au': 'Pinterest', 'pin.it': 'Pinterest', 'instagram.com': 'Instagram', 'dulux.com.au': 'Dulux', 'taubmans.com.au': 'Taubmans', 'harveynorman.com.au': 'Harvey Norman', 'thegoodguys.com.au': 'The Good Guys', 'mitre10.com.au': 'Mitre 10', 'reece.com.au': 'Reece', 'beaumont-tiles.com.au': 'Beaumont Tiles', 'adairs.com.au': 'Adairs', 'freedom.com.au': 'Freedom', 'castlery.com': 'Castlery', 'etsy.com': 'Etsy', 'ebay.com.au': 'eBay' };
const retailerOf = u => { const d = domainOf(u); if (!d) return ''; for (const k in RETAILERS) if (d === k || d.endsWith('.' + k)) return RETAILERS[k]; const p = d.split('.'); return p[0].charAt(0).toUpperCase() + p[0].slice(1); };
function nameFromUrl(u) {
  try { const p = new URL(u).pathname.split('/').filter(Boolean); let seg = p.reverse().find(s => /[a-z]{3,}/i.test(s) && !/^(p|product|products|en|au|en-au|pin|item|dp)$/i.test(s)) || '';
    seg = decodeURIComponent(seg).replace(/\.[a-z]{2,5}$/i, '').replace(/[_-]p\d+.*$/i, '').replace(/[-_]\d{5,}.*$/, '').replace(/[-_+]+/g, ' ').replace(/\b\d{5,}\b/g, '').replace(/\b[a-z]{2,}\d{3,}\b/gi, '').replace(/\s+/g, ' ').trim();
    if (seg.length < 3 || seg.split(' ').length > 14) return '';
    return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase(); } catch { return ''; }
}
const isUrl = s => /^https?:\/\/\S+$/i.test((s || '').trim());
const firstUrl = s => ((s || '').match(/https?:\/\/[^\s]+/i) || [])[0] || '';
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const by = (k, dir = 1) => (a, b) => { const x = typeof k === 'function' ? k(a) : a[k], y = typeof k === 'function' ? k(b) : b[k]; return (x == null) - (y == null) || (x < y ? -dir : x > y ? dir : 0); };
const sha256hex = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
const randToken = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

/* ---------------- IndexedDB ---------------- */
const IDB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('house-projects', 1);
      r.onupgradeneeded = () => { const db = r.result; for (const s of ['rows', 'meta', 'outbox', 'blobs']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const s = t.objectStore(store); let out;
      Promise.resolve(fn(s)).then(v => out = v);
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  get(store, key) { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  put(store, key, val) { return this.tx(store, 'readwrite', s => { s.put(val, key); }); },
  del(store, key) { return this.tx(store, 'readwrite', s => { s.delete(key); }); },
  all(store) { return new Promise((res, rej) => { const out = []; const r = this.db.transaction(store).objectStore(store).openCursor(); r.onsuccess = () => { const c = r.result; if (c) { out.push([c.key, c.value]); c.continue(); } else res(out); }; r.onerror = () => rej(r.error); }); },
  clear(store) { return this.tx(store, 'readwrite', s => { s.clear(); }); },
};

/* ---------------- Store ----------------
   Everything lives in memory (a household is small), is persisted to
   IndexedDB, and is synced to Supabase through an ordered outbox. */
const S = {
  rows: {},            // table -> Map(id -> row)
  outbox: [],          // [{seq, kind:'upsert'|'update'|'upload', table, id, data}]
  seq: 0,
  meta: {},            // cursors, mode, household, user
  members: [],
  online: navigator.onLine,
  syncing: false,
  syncError: '',
  sb: null,            // supabase client
  user: null,          // {id, email}
  household: null,     // {id, name, year_built}
  mode: null,          // 'cloud' | 'local'
};
for (const t of SYNC_TABLES) S.rows[t] = new Map();
const LOCAL_USER = '00000000-0000-4000-8000-00000000000a';

const persistRow = debounce(async () => {
  const batch = persistQueue.splice(0);
  if (!batch.length) return;
  await IDB.tx('rows', 'readwrite', s => { for (const [t, r] of batch) s.put(r, t + '/' + r.id); });
}, 60);
const persistQueue = [];
const persistOutbox = debounce(() => IDB.put('meta', 'outbox', S.outbox), 60);
const saveMeta = (k, v) => { S.meta[k] = v; return IDB.put('meta', k, v); };

const listeners = new Set();
let notifyQueued = false;
function notify() { if (notifyQueued) return; notifyQueued = true; requestAnimationFrame(() => { notifyQueued = false; listeners.forEach(f => f()); }); }

const db = {
  table(t) { return S.rows[t]; },
  get(t, id) { if (!id) return null; const r = S.rows[t].get(id); return r && !r.deleted_at ? r : null; },
  getAny(t, id) { return S.rows[t].get(id) || null; },
  all(t, pred) { const out = []; for (const r of S.rows[t].values()) if (!r.deleted_at && (!pred || pred(r))) out.push(r); return out; },
  find(t, pred) { for (const r of S.rows[t].values()) if (!r.deleted_at && pred(r)) return r; return null; },
  findAny(t, pred) { for (const r of S.rows[t].values()) if (pred(r)) return r; return null; },
  _put(t, row) { S.rows[t].set(row.id, row); persistQueue.push([t, row]); persistRow(); },
  insert(t, data) {
    const row = { id: uid(), household_id: S.household.id, created_by: S.user.id, created_at: nowIso(), updated_at: nowIso(), deleted_at: null, ...(ROW_DEFAULTS[t] || {}), ...data };
    this._put(t, row); enqueue({ kind: 'upsert', table: t, id: row.id, data: pick(t, row) }); notify(); return row;
  },
  update(t, id, patch) {
    const cur = S.rows[t].get(id); if (!cur) return null;
    const changed = {}; for (const k in patch) if (cur[k] !== patch[k]) changed[k] = patch[k];
    if (!Object.keys(changed).length) return cur;
    const row = { ...cur, ...changed, updated_at: nowIso() };
    this._put(t, row); enqueue({ kind: 'update', table: t, id, data: pick(t, changed) }); notify(); return row;
  },
  remove(t, id) { return this.update(t, id, { deleted_at: nowIso() }); },
  /* For tables with unique keys: reuse a soft-deleted row instead of inserting a duplicate. */
  upsertBy(t, pred, data) {
    const ex = this.findAny(t, pred);
    if (ex) return this.update(t, ex.id, { ...data, deleted_at: null });
    return this.insert(t, data);
  },
};
const ROW_DEFAULTS = {
  projects: { status: 'idea', priority: 'should', contingency_pct: 15, is_template: false, sort: 0 },
  tasks: { type: 'diy', status: 'todo', in_inbox: false, assignee_both: false, is_milestone: false, sort: 0 },
  items: { qty: 1, status: 'considering', in_cart: false, sort: 0 },
  item_links: { is_primary: false, sort: 0 }, checklist_items: { done: false, sort: 0 }, task_dependencies: { lag_days: 0 },
  paint_jobs: { coats: 2, coverage_m2_per_l: 14, status: 'planned' }, measurements: { kind: 'length', unit: 'mm', qty: 1, sort: 0 },
  moodboard_elements: { pinned: false, sort: 0 }, space_openings: { qty: 1 }, spaces: { sort: 0 }, categories: { sort: 0 },
};
function pick(t, row) { const cols = COLS[t]; if (!cols) return { ...row }; const o = {}; for (const c of cols) if (c in row) o[c] = row[c] === undefined ? null : row[c]; return o; }

function enqueue(op) {
  if (S.mode !== 'cloud') return;
  // Merge into a pending op for the same row so we send fewer, smaller requests.
  if (op.kind !== 'upload') {
    const ex = S.outbox.find(o => o.table === op.table && o.id === op.id && o.kind !== 'upload');
    if (ex) { Object.assign(ex.data, op.data); persistOutbox(); scheduleFlush(); return; }
  }
  op.seq = ++S.seq; S.outbox.push(op); persistOutbox(); scheduleFlush();
}

/* settings helper (table: settings, key/value jsonb) */
function setting(key, dflt) { const r = db.find('settings', s => s.key === key); return r ? r.value : dflt; }
function setSetting(key, value) { return db.upsertBy('settings', s => s.key === key && s.household_id === S.household.id, { key, value }); }

/* ---------------- Boot / local cache ---------------- */
async function loadCache() {
  await IDB.open();
  for (const [k, v] of await IDB.all('meta')) S.meta[k] = v;
  S.outbox = S.meta.outbox || []; S.seq = S.outbox.reduce((m, o) => Math.max(m, o.seq || 0), 0);
  for (const [k, r] of await IDB.all('rows')) { const t = k.split('/')[0]; if (S.rows[t]) S.rows[t].set(r.id, r); }
  S.members = S.meta.members || [];
}

function seedLocal() {
  // Same defaults the server seeds in create_household().
  const cats = ['Painting and finishes','Carpentry and joinery','Flooring','Electrical and lighting','Plumbing and gas','Kitchen','Bathroom and laundry','Storage and furniture','Decor and styling','Garden and outdoor','Structural and exterior','Heating and cooling','Cleaning and decluttering','Admin and approvals'];
  cats.forEach((name, i) => db.insert('categories', { name, sort: i + 1 }));
  const defaults = DEFAULT_SETTINGS();
  for (const k in defaults) db.insert('settings', { key: k, value: defaults[k] });
}
const DEFAULT_SETTINGS = () => ({
  stores: ['Bunnings', 'IKEA', 'Officeworks', 'Beacon Lighting', 'Temple & Webster', 'Amazon', 'Kmart'],
  nsw_rules: { licence_threshold_inc_gst: 5000, written_contract_threshold_inc_gst: 5000, hbc_insurance_threshold: 20000, max_deposit_pct: 10, specialist_work: ['electrical', 'plumbing', 'draining', 'gasfitting', 'air_conditioning', 'refrigeration'], checked_on: '2026-12-10' },
  paint_defaults: { coverage_m2_per_l: 14, coats: 2, tin_sizes_l: [1, 2, 4, 10, 15] },
  skirting_defaults: { stock_length_m: 5.4, waste_pct: 10 },
  wip_limit: 3,
});

async function startLocal() {
  S.mode = 'local';
  S.user = { id: LOCAL_USER, email: '' };
  if (!S.meta.household || S.meta.household.local !== true) {
    await saveMeta('household', { id: uid(), name: 'Our house', local: true });
  }
  S.household = S.meta.household;
  if (!S.members.length) { S.members = [{ user_id: LOCAL_USER, display_name: 'Me', colour: 'person-a', role: 'owner' }]; await saveMeta('members', S.members); }
  if (!db.all('categories').length) seedLocal();
}

/* ---------------- Supabase ---------------- */
function cfg() {
  const ls = JSON.parse(localStorage.getItem('hp.config') || '{}');
  return { url: CONFIG.supabaseUrl || ls.url || '', key: CONFIG.supabaseKey || ls.key || '' };
}
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); }); }

async function initSupabase() {
  const { url, key } = cfg(); if (!url || !key) return false;
  if (!window.supabase) await loadScript(SUPABASE_JS);
  S.sb = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'hp.auth' }, realtime: { params: { eventsPerSecond: 5 } } });
  return true;
}
async function currentSession() { const { data } = await S.sb.auth.getSession(); return data.session; }
async function signIn(email, password) { const { data, error } = await S.sb.auth.signInWithPassword({ email, password }); if (error) throw error; return data.session; }

/* Find (or join) the household for the signed-in user. */
async function resolveHousehold() {
  let { data: mem, error } = await S.sb.from('household_members').select('household_id, user_id, display_name, colour, role').eq('user_id', S.user.id);
  if (error) throw error;
  if (!mem.length) { const r = await S.sb.rpc('accept_invites', {}); if (r.error) throw r.error; ({ data: mem } = await S.sb.from('household_members').select('household_id, user_id, display_name, colour, role').eq('user_id', S.user.id)); }
  if (!mem.length) return null;
  const hid = (S.meta.household && mem.find(m => m.household_id === S.meta.household.id)) ? S.meta.household.id : mem[0].household_id;
  const { data: h, error: e2 } = await S.sb.from('households').select('id, name, suburb, year_built').eq('id', hid).single();
  if (e2) throw e2;
  return h;
}
async function createHousehold(name, displayName) {
  const { data, error } = await S.sb.rpc('create_household', { p_name: name, p_display_name: displayName });
  if (error) throw error; return data;
}
async function loadMembers() {
  const { data, error } = await S.sb.from('household_members').select('household_id, user_id, display_name, colour, role').eq('household_id', S.household.id);
  if (!error && data) { const order = { owner: 0, member: 1 }; S.members = data.sort((a, b) => order[a.role] - order[b.role]); await saveMeta('members', S.members); }
}

async function startCloud(session, household) {
  S.mode = 'cloud';
  S.user = { id: session.user.id, email: session.user.email };
  if (S.meta.household && S.meta.household.id !== household.id) { await wipeLocal(); }
  S.household = household; await saveMeta('household', household); await saveMeta('mode', 'cloud');
  await loadMembers();
  subscribeRealtime();
  syncNow();
}

async function wipeLocal() {
  for (const t of SYNC_TABLES) S.rows[t].clear();
  S.outbox = []; await IDB.clear('rows'); await IDB.clear('outbox'); await IDB.clear('blobs');
  const keep = { mode: S.meta.mode }; await IDB.clear('meta'); S.meta = keep; for (const k in keep) await IDB.put('meta', k, keep[k]);
}

/* ---- pull ---- */
function mergeRemote(t, row) {
  if (!S.rows[t] || row.household_id !== S.household.id) return;
  let merged = row;
  const pending = S.outbox.find(o => o.table === t && o.id === row.id && o.kind !== 'upload');
  if (pending) merged = { ...row, ...pending.data };
  S.rows[t].set(row.id, merged); persistQueue.push([t, merged]); persistRow();
}
async function pullAll() {
  const cur = S.meta.cursors || {};
  for (const t of SYNC_TABLES) {
    let since = cur[t] || '1970-01-01T00:00:00Z';
    const sinceQ = new Date(new Date(since).getTime() - 5000).toISOString();
    let from = 0; const page = 1000; let maxSeen = since;
    for (;;) {
      const { data, error } = await S.sb.from(t).select('*').eq('household_id', S.household.id).gt('updated_at', sinceQ).order('updated_at', { ascending: true }).range(from, from + page - 1);
      if (error) throw error;
      for (const r of data) { mergeRemote(t, r); if (r.updated_at > maxSeen) maxSeen = r.updated_at; }
      if (data.length < page) break; from += page;
    }
    cur[t] = maxSeen;
  }
  await saveMeta('cursors', cur);
}

/* ---- push ---- */
let flushTimer = null;
function scheduleFlush(ms = 400) { if (S.mode !== 'cloud') return; clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms); }
let flushing = false, backoff = 2000;
async function flush() {
  if (flushing || S.mode !== 'cloud' || !S.online || !S.sb) return;
  flushing = true; S.syncing = true; notifySync();
  try {
    while (S.outbox.length) {
      const op = S.outbox[0];
      if (op.kind === 'upsert') {
        // batch consecutive upserts of the same table
        const batch = [op]; for (let i = 1; i < S.outbox.length && batch.length < 200; i++) { const o = S.outbox[i]; if (o.kind === 'upsert' && o.table === op.table) batch.push(o); else break; }
        const { error } = await S.sb.from(op.table).upsert(batch.map(o => o.data), { onConflict: 'id' });
        if (error) { if (isFatal(error)) { logSyncError(op, error); S.outbox.shift(); } else throw error; } else S.outbox.splice(0, batch.length);
      } else if (op.kind === 'update') {
        const { error } = await S.sb.from(op.table).update(op.data).eq('id', op.id);
        if (error) { if (isFatal(error)) { logSyncError(op, error); S.outbox.shift(); } else throw error; } else S.outbox.shift();
      } else if (op.kind === 'upload') {
        const blob = await IDB.get('blobs', op.key);
        if (blob) { const { error } = await S.sb.storage.from('house').upload(op.path, blob, { upsert: true, contentType: blob.type }); if (error && !/exists/i.test(error.message)) { if (isFatal(error)) { logSyncError(op, error); } else throw error; } }
        S.outbox.shift();
      }
      persistOutbox(); notifySync();
    }
    backoff = 2000; S.syncError = '';
  } catch (e) {
    S.syncError = e.message || String(e); setTimeout(flush, backoff); backoff = Math.min(backoff * 2, 60000);
  } finally { flushing = false; S.syncing = false; notifySync(); }
}
function isFatal(err) { const c = String(err.code || err.statusCode || ''); return /^(22|23|42)/.test(c) || ['400', '403', '404', '409', '413', '415', 'PGRST'].some(x => c.startsWith(x)); }
function logSyncError(op, err) { const l = S.meta.syncErrors || []; l.unshift({ at: nowIso(), table: op.table, kind: op.kind, message: err.message || String(err) }); saveMeta('syncErrors', l.slice(0, 20)); console.warn('Sync dropped op', op, err); }
async function syncNow() {
  if (S.mode !== 'cloud' || !S.online) return;
  try { await flush(); await pullAll(); S.syncError = ''; notify(); } catch (e) { S.syncError = e.message || String(e); }
  notifySync();
}
let rtChannel = null;
function subscribeRealtime() {
  if (rtChannel) S.sb.removeChannel(rtChannel);
  rtChannel = S.sb.channel('house-' + S.household.id)
    .on('postgres_changes', { event: '*', schema: 'public' }, p => {
      if (p.table === 'household_members') { loadMembers().then(notify); return; }
      if (!S.rows[p.table]) return;
      if (p.eventType === 'DELETE') { if (p.old && p.old.id) { S.rows[p.table].delete(p.old.id); IDB.del('rows', p.table + '/' + p.old.id); } }
      else if (p.new) { mergeRemote(p.table, p.new); const c = S.meta.cursors || {}; if (!c[p.table] || p.new.updated_at > c[p.table]) { c[p.table] = p.new.updated_at; saveMeta('cursors', c); } }
      notify();
    })
    .subscribe();
}
const syncListeners = new Set();
function notifySync() { syncListeners.forEach(f => f()); }
function syncState() {
  if (S.mode !== 'cloud') return { cls: 'off', text: 'This device only' };
  if (!S.online) return { cls: 'off', text: S.outbox.length ? `Offline · ${S.outbox.length} waiting` : 'Offline' };
  if (S.outbox.length) return { cls: 'wait', text: `${S.outbox.length} to sync` };
  if (S.syncError) return { cls: 'wait', text: 'Sync retrying' };
  return { cls: 'ok', text: 'Synced' };
}
window.addEventListener('online', () => { S.online = true; notifySync(); if (S.mode === 'cloud' && (!S.sb || !rtChannel) && typeof reconnect === 'function') reconnect(); else syncNow(); });
window.addEventListener('offline', () => { S.online = false; notifySync(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });

/* ---------------- Images ---------------- */
const blobUrls = new Map();
function canvasBlob(canvas, type, q) { return new Promise(r => canvas.toBlob(r, type, q)); }
async function loadImage(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall through */ } }
  return new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { res(i); }; i.onerror = () => rej(new Error('Could not read that image')); i.src = u; });
}
async function resize(img, max, q) {
  const w0 = img.width, h0 = img.height; const sc = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.round(w0 * sc); c.height = Math.round(h0 * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let b = await canvasBlob(c, 'image/webp', q);
  if (!b || b.type !== 'image/webp') b = await canvasBlob(c, 'image/jpeg', q); // Safari may not encode WebP
  return { blob: b, w: c.width, h: c.height, canvas: c };
}
function dominantHex(canvas) {
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data; const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const wgt = (mx - mn > 24 ? 2 : 1) * (mx > 245 || mx < 18 ? 0.25 : 1);
    const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4); const e = bins.get(k) || [0, 0, 0, 0]; e[0] += r * wgt; e[1] += g * wgt; e[2] += b * wgt; e[3] += wgt; bins.set(k, e);
  }
  let best = null; for (const e of bins.values()) if (!best || e[3] > best[3]) best = e;
  if (!best) return null; const h = v => Math.round(v / best[3]).toString(16).padStart(2, '0');
  return '#' + h(best[0]) + h(best[1]) + h(best[2]);
}
/* Compress, store locally, queue uploads, create the assets row. */
async function addImage(file) {
  if (!/^image\//.test(file.type) && !/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(file.name || '')) throw new Error('That file is not an image');
  const img = await loadImage(file);
  const full = await resize(img, 1600, 0.82), thumb = await resize(img, 400, 0.75);
  const id = uid(); const ext = full.blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${S.household.id}/${id}.${ext}`, tpath = `${S.household.id}/${id}_thumb.${ext}`;
  await IDB.put('blobs', path, full.blob); await IDB.put('blobs', tpath, thumb.blob);
  enqueue({ kind: 'upload', key: path, path, table: 'assets', id });
  enqueue({ kind: 'upload', key: tpath, path: tpath, table: 'assets', id });
  const row = { id, storage_path: path, thumb_path: tpath, mime: full.blob.type, width: full.w, height: full.h, bytes: full.blob.size, dominant_hex: dominantHex(full.canvas) };
  return db.insert('assets', row);
}
async function assetUrl(assetId, thumb) {
  const a = db.getAny('assets', assetId); if (!a) return null;
  const path = thumb && a.thumb_path ? a.thumb_path : a.storage_path;
  if (blobUrls.has(path)) return blobUrls.get(path);
  let blob = await IDB.get('blobs', path);
  if (!blob && S.mode === 'cloud' && S.online) {
    const { data, error } = await S.sb.storage.from('house').createSignedUrl(path, 3600 * 24 * 7);
    if (!error && data) { try { const r = await fetch(data.signedUrl); if (r.ok) { blob = await r.blob(); await IDB.put('blobs', path, blob); } } catch { /* offline */ } }
  }
  if (!blob) return null;
  const u = URL.createObjectURL(blob); blobUrls.set(path, u); return u;
}
function hydrateImages(root = document) {
  $$('img[data-asset]', root).forEach(async im => {
    if (im.dataset.done) return; im.dataset.done = '1';
    const u = await assetUrl(im.dataset.asset, im.dataset.thumb === '1'); if (u) im.src = u; else im.closest('.im,.cov')?.classList.add('noimg');
  });
}
async function blobToDataUrl(b) { return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
async function dataUrlToBlob(u) { return (await fetch(u)).blob(); }
