/* ---------------- Views: House, Space, Paint, Measure, Calendar, Timeline, Inbox, Search, Settings ---------------- */

/* ===== House ===== */
VIEWS.house = () => {
  const spaces = db.all('spaces').sort(by('sort')).sort(by('name'));
  const paints = db.all('finishes', f => f.kind === 'paint'); const toM = db.all('measurements', m => m.value == null).length; const inbox = db.all('tasks', t => t.in_inbox && t.status !== 'done').length;
  const tiles = [['#/paint', 'paint', 'Paint', `${paints.length} colours`], ['#/measure', 'ruler', 'Measurements', toM ? `${toM} to measure` : 'All measured'], ['#/inbox', 'inbox', 'Inbox', inbox ? `${inbox} to sort` : 'Empty'], ['#/calendar', 'cal', 'Calendar', ''], ['#/timeline', 'gantt', 'Timeline', ''], ['#/search', 'search', 'Search', ''], ['#/settings', 'gear', 'Settings', '']];
  const html = ph(esc(S.household.name || 'Our house'), { label: 'House', sync: true }) +
    `<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${tiles.map(([h, i, l, s]) => `<a class="card pad" href="${h}" style="text-decoration:none;display:flex;gap:12px;align-items:center">${ico(i, 22)}<div><b style="font-weight:600">${l}</b>${s ? `<p class="tiny muted">${esc(s)}</p>` : ''}</div></a>`).join('')}</div>` +
    sec('Rooms and areas', `<div class="cards">${spaces.map(s => { const jobs = db.all('paint_jobs', j => j.space_id === s.id); const sw = [...new Set(jobs.map(j => db.get('finishes', j.finish_id)?.hex).filter(Boolean))]; const np = db.all('project_spaces', l => l.space_id === s.id).filter(l => { const p = db.get('projects', l.project_id); return p && !['done', 'archived'].includes(p.status); }).length;
      return `<a class="pcard" href="#/space/${s.id}"><div class="cov" style="aspect-ratio:3/1">${s.cover_asset_id ? `<img data-asset="${s.cover_asset_id}" data-thumb="1" alt="">` : sw.length ? `<div class="strip">${sw.map(h => `<span style="background:${attr(h)}"></span>`).join('')}</div>` : ''}</div><div class="bd"><div class="meta"><span class="lbl" style="font-size:11px">${esc(s.level || 'Room')}</span></div><h3>${esc(s.name)}</h3><div class="meta">${s.length_m && s.width_m ? `<span class="mono">${fmtN(s.length_m, 2)} × ${fmtN(s.width_m, 2)} m</span>` : ''}${np ? `<span>${np} open project${np > 1 ? 's' : ''}</span>` : ''}${sw.length ? `<span>${sw.length} paint${sw.length > 1 ? 's' : ''}</span>` : ''}</div></div></a>`; }).join('')}</div>
    <form data-submit="space-add" style="display:flex;gap:8px;margin-top:14px;max-width:480px"><input class="in" name="name" placeholder="Add a room or area (Kitchen, Hallway, Backyard)" autocomplete="off"><button class="btn sm" style="min-height:44px">Add</button></form>
    ${!spaces.length ? '<p class="hint" style="margin-top:10px">Tip: add "Whole house" too, for jobs that aren\'t in one room.</p>' : ''}`);
  return { html };
};
SUBMIT['space-add'] = (f, fd) => { const name = (fd.get('name') || '').trim(); if (!name) return; db.insert('spaces', { name, sort: db.all('spaces').length }); f.reset(); };

/* ===== Space ===== */
VIEWS.space = id => {
  const s = db.get('spaces', id); if (!s) return VIEWS.notfound();
  const opens = db.all('space_openings', o => o.space_id === id); const wa = wallArea(s), ca = ceilingArea(s);
  const jobs = db.all('paint_jobs', j => j.space_id === id); const ms = db.all('measurements', m => m.space_id === id).sort(by(m => (m.group_name || '~') + String(m.sort).padStart(4, '0')));
  const projects = db.all('project_spaces', l => l.space_id === id).map(l => db.get('projects', l.project_id)).filter(p => p && !p.is_template);
  const cut = ms.filter(m => /skirting|cut list/i.test(m.group_name || ''));
  const html = `<a class="back" href="#/house">${ico('back', 16)}House</a>
  <input class="ie title" style="margin-top:8px" ${bind('spaces', s.id, 'name')} value="${attr(s.name)}" aria-label="Room name">
  <div class="grid2" style="margin-top:12px;max-width:520px">${fText('spaces', s, 'level', 'Level', { ph: 'Ground, Upstairs, Outside' })}<div></div></div>
  ${sec('Size', `<div class="grid3" style="max-width:520px">${fNum('spaces', s, 'length_m', 'Length (m)')}${fNum('spaces', s, 'width_m', 'Width (m)')}${fNum('spaces', s, 'height_m', 'Ceiling height (m)')}</div>
    <p class="lbl" style="margin:6px 0 8px">Doors and windows</p>
    ${opens.map(o => `<div class="mrow"><div class="t"><b>${esc(lbl([['door', 'Door'], ['window', 'Window'], ['other', 'Other']], o.kind))}</b><small class="mono">${fmtN(o.width_m, 2)} × ${fmtN(o.height_m, 2)} m${o.qty > 1 ? ' × ' + o.qty : ''}</small></div><button class="iconbtn" data-act="open-del" data-id="${o.id}" aria-label="Remove">${ico('close', 16)}</button></div>`).join('')}
    <form data-submit="open-add" data-s="${s.id}" style="display:grid;grid-template-columns:1.2fr 1fr 1fr .7fr auto;gap:8px;margin-top:8px;max-width:620px"><select class="in sel" name="kind"><option value="door">Door</option><option value="window">Window</option></select><input class="in mono" name="w" placeholder="W m" inputmode="decimal" value="0.82"><input class="in mono" name="h" placeholder="H m" inputmode="decimal" value="2.04"><input class="in mono" name="q" value="1" inputmode="numeric" aria-label="How many"><button class="btn sm" style="min-height:44px">Add</button></form>
    ${wa != null ? `<div class="kv" style="margin-top:16px"><div><small>Wall area</small><b class="mono">${fmtN(wa, 1)} m²</b></div><div><small>Ceiling</small><b class="mono">${fmtN(ca, 1)} m²</b></div><div><small>Perimeter</small><b class="mono">${fmtN(2 * (s.length_m + s.width_m), 2)} m</b></div></div>` : '<p class="hint" style="margin-top:12px">Add length, width and ceiling height to work out wall area for paint.</p>'}`)}
  ${sec('Paint schedule', `${jobs.length ? `<div class="list">${jobs.map(pjRow).join('')}</div>` : '<p class="empty">No paint recorded for this room.</p>'}`, `<button class="a" data-act="pj-new" data-s="${s.id}">+ Paint job</button>`)}
  ${sec('Measurements', `${ms.map(m => mRow(m)).join('') || '<p class="empty">None yet.</p>'}${cut.length ? cutListBox(cut) : ''}`, `<button class="a" data-act="m-new" data-s="${s.id}">+ Add</button>`)}
  ${sec('Projects', `<div class="cards">${projects.map(projectCard).join('') || '<p class="empty">No projects in this room.</p>'}</div>`)}
  ${sec('Photo', `${s.cover_asset_id ? `<div class="thumbs" style="margin-bottom:10px"><img data-asset="${s.cover_asset_id}" alt=""></div>` : ''}${uploadBtn('space-cover', s.id, s.cover_asset_id ? 'Change photo' : 'Add photo')}`)}
  ${fArea('spaces', s, 'notes', 'Notes')}
  <div class="acts sec" style="justify-content:flex-start"><button class="btn sm danger" data-act="del" data-t="spaces" data-id="${s.id}" data-back="#/house" data-l="Room deleted">${ico('trash', 16)}Delete room</button></div>`;
  return { html, section: 'house', narrow: true };
};
SUBMIT['open-add'] = (f, fd) => { const w = num(fd.get('w')), h = num(fd.get('h')); if (!w || !h) { toast('Enter width and height in metres'); return; } db.insert('space_openings', { space_id: f.dataset.s, kind: fd.get('kind'), width_m: w, height_m: h, qty: Math.max(1, Math.round(num(fd.get('q')) || 1)) }); };
ACT['open-del'] = el => db.remove('space_openings', el.dataset.id);

/* ===== Paint ===== */
VIEWS.paint = () => {
  const ps = db.all('finishes', f => f.kind === 'paint').sort(by('name'));
  const left = ps.filter(f => f.leftover_l || f.leftover);
  const html = ph('Paint', { label: 'House', back: '#/house', backLabel: 'House', right: `<button class="btn pri sm" data-act="paint-new">${ico('plus', 16)}Add paint</button>` }) +
    (ps.length ? `<div class="paints">${ps.map(f => paintChip(f)).join('')}</div>` : `<div class="card pad"><p class="h2s">No paints yet</p><p class="muted" style="margin:6px 0 14px">Record every colour you use: brand, colour, code, sheen and a photo of the tin label, so touch-ups match.</p><button class="btn pri" data-act="paint-new">${ico('plus', 18)}Add paint</button></div>`) +
    (left.length ? sec('Leftovers', `<div class="list">${left.map(f => `<a class="row" href="#/paint/${f.id}"><span class="swa" style="background:${attr(f.hex || '#ccc')}"></span><div class="t"><b>${esc(f.name)}</b><small>${esc(f.leftover || '')}</small></div><span class="mono small">${f.leftover_l ? fmtN(f.leftover_l, 1) + ' L' : ''}</span></a>`).join('')}</div>`) : '');
  return { html, section: 'house' };
};
ACT['paint-new'] = el => {
  openSheet(sheetHead('Add paint') + `<form data-submit="paint-new" data-then="${attr(el.dataset.then || '')}">
    <div class="grid2"><label class="f"><span>Brand</span><input name="brand" placeholder="Dulux" list="brands"></label><label class="f"><span>Range</span><input name="product_range" placeholder="Wash &amp; Wear"></label></div>
    <datalist id="brands">${['Dulux', 'Taubmans', 'Haymes', 'Wattyl', 'British Paints', 'Porter\'s Paints', 'Resene', 'Bristol'].map(b => `<option value="${b}">`).join('')}</datalist>
    <div class="grid2"><label class="f"><span>Colour name</span><input name="name" required placeholder="Lexicon Quarter" data-autofocus></label><label class="f"><span>Colour code</span><input name="code" placeholder="PW1H9" class="mono"></label></div>
    <div class="grid2"><label class="f"><span>Sheen</span><select name="sheen"><option value="">Choose</option>${SHEENS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label><label class="f"><span>Swatch colour</span><input type="color" name="hex" value="#eeefea"></label></div>
    <label class="f"><span>Type</span><select name="product_type"><option value="">Choose</option>${PAINT_TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
    <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Save paint</button></div></form>`);
};
SUBMIT['paint-new'] = (f, fd) => { const name = (fd.get('name') || '').trim(); if (!name) return; const row = { kind: 'paint' }; for (const k of ['brand', 'product_range', 'name', 'code', 'sheen', 'hex', 'product_type']) row[k] = (fd.get(k) || '').trim() || null; row.base = 'water'; const p = db.insert('finishes', row); closeSheet(); if (f.dataset.then === 'job') ACT['pj-new']({ dataset: { f: p.id } }); else go('#/paint/' + p.id); };
VIEWS.paintdetail = id => {
  const f = db.get('finishes', id); if (!f) return VIEWS.notfound(); const jobs = db.all('paint_jobs', j => j.finish_id === id);
  const html = `<a class="back" href="#/paint">${ico('back', 16)}Paint</a>
  <div style="display:flex;gap:16px;align-items:flex-end;margin:10px 0 18px"><div style="width:120px;height:120px;flex:none;background:${attr(f.hex || '#ddd')};border-radius:1px;box-shadow:inset 0 0 0 1px rgba(31,28,23,.12)"></div><div style="min-width:0;flex:1"><p class="lbl">${esc([f.brand, f.product_range].filter(Boolean).join(' · ') || 'Paint')}</p><input class="ie title" ${bind('finishes', f.id, 'name')} value="${attr(f.name)}" aria-label="Colour name"><p class="mono small muted">${esc([f.code, lbl(SHEENS, f.sheen)].filter(Boolean).join(' · '))}</p></div></div>
  <div class="grid2" style="gap:0 16px">${fText('finishes', f, 'brand', 'Brand')}${fText('finishes', f, 'product_range', 'Range')}${fText('finishes', f, 'code', 'Colour code')}
  <label class="f"><span>Swatch colour</span><input type="color" ${bind('finishes', f.id, 'hex')} value="${attr(f.hex || '#dddddd')}"></label>
  ${fSel('finishes', f, 'sheen', 'Sheen', SHEENS)}${fSel('finishes', f, 'product_type', 'Type', opts(PAINT_TYPES))}${fSel('finishes', f, 'base', 'Base', [['water', 'Water'], ['oil', 'Oil'], ['other', 'Other']])}${fText('finishes', f, 'supplier_text', 'Where bought', { ph: 'Bunnings Alexandria' })}
  ${fText('finishes', f, 'tint_formula', 'Tint formula (from label)')}${fText('finishes', f, 'batch_no', 'Batch number')}${fNum('finishes', f, 'leftover_l', 'Litres left over')}${fText('finishes', f, 'leftover', 'Where it\'s kept', { ph: 'Garage shelf 2' })}</div>
  ${fArea('finishes', f, 'notes', 'Notes')}
  ${sec('Tin label', `${f.label_asset_id ? `<div class="thumbs" style="margin-bottom:10px"><img data-asset="${f.label_asset_id}" alt="Tin label"></div>` : '<p class="hint">Snap the sticker on the lid: it has the exact tint formula for touch-ups.</p>'}${uploadBtn('label', f.id, f.label_asset_id ? 'Retake label photo' : 'Photo of the label', { capture: true })}`)}
  ${sec('Used on', `${jobs.length ? `<div class="list">${jobs.map(pjRow).join('')}</div>` : '<p class="empty">Not used on anything yet.</p>'}`, `<button class="a" data-act="pj-new" data-f="${f.id}">+ Paint job</button>`)}
  <div class="acts sec" style="justify-content:flex-start"><button class="btn sm danger" data-act="del" data-t="finishes" data-id="${f.id}" data-back="#/paint" data-l="Paint deleted">${ico('trash', 16)}Delete paint</button></div>`;
  return { html, section: 'house', narrow: true };
};
const paintList = VIEWS.paint; VIEWS.paint = id => id ? VIEWS.paintdetail(id) : paintList();

ACT['pj-new'] = el => {
  const d = el.dataset; const pd = setting('paint_defaults', DEFAULT_SETTINGS().paint_defaults);
  const f = d.f || (db.all('finishes', x => x.kind === 'paint')[0] || {}).id;
  if (!f) { toast('Add a paint first'); ACT['paint-new']({ dataset: { then: 'job' } }); return; }
  const p = d.p ? db.get('projects', d.p) : null; const sp = d.s || (p ? (projectSpaces(p.id)[0] || {}).id : null);
  const j = db.insert('paint_jobs', { finish_id: f, project_id: d.p || null, space_id: sp || null, surface: 'walls', coats: pd.coats || 2, coverage_m2_per_l: pd.coverage_m2_per_l || 14, status: 'planned' });
  const s = sp && db.get('spaces', sp); const wa = wallArea(s); if (wa) db.update('paint_jobs', j.id, { area_m2: wa });
  ACT['pj-open']({ dataset: { id: j.id } });
};
ACT['pj-open'] = el => {
  const id = el.dataset.id; const pd = setting('paint_defaults', DEFAULT_SETTINGS().paint_defaults);
  openSheet(() => { const j = db.get('paint_jobs', id); if (!j) return null; const f = db.get('finishes', j.finish_id); const s = j.space_id && db.get('spaces', j.space_id);
    const L = litresNeeded(j); const combo = tinCombo(L, pd.tin_sizes_l); const auto = s ? (j.surface === 'ceiling' ? ceilingArea(s) : ['walls'].includes(j.surface) ? wallArea(s) : null) : null;
    return sheetHead('Paint job', `<a class="btn sm" href="#/paint/${j.finish_id}" data-act="sheet-close-go" data-h="#/paint/${j.finish_id}">Paint</a>`) + `
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px"><span style="width:44px;height:44px;background:${attr(f?.hex || '#ccc')};border-radius:1px;flex:none"></span><div><b>${esc(f ? f.name : '')}</b><p class="tiny muted">${esc(f ? [f.brand, lbl(SHEENS, f.sheen)].filter(Boolean).join(' · ') : '')}</p></div></div>
    <div class="grid2">${fSel('paint_jobs', j, 'finish_id', 'Paint', paintOpts(), { blank: false })}${fSel('paint_jobs', j, 'primer_finish_id', 'Primer / undercoat', paintOpts())}
    ${fSel('paint_jobs', j, 'space_id', 'Room', spaceOpts())}${fSel('paint_jobs', j, 'surface', 'Surface', SURFACES, { blank: false })}
    ${fNum('paint_jobs', j, 'area_m2', 'Area (m²)')}<div class="f"><span>&nbsp;</span>${auto ? `<button class="btn sm" data-act="pj-area" data-id="${j.id}" data-v="${auto}" style="min-height:44px">Use room: ${fmtN(auto, 1)} m²</button>` : '<p class="tiny muted" style="padding-top:12px">Add room size to calculate</p>'}</div>
    ${fNum('paint_jobs', j, 'coats', 'Coats', { int: true })}${fNum('paint_jobs', j, 'coverage_m2_per_l', 'Coverage (m² per L)')}</div>
    <div class="calc" style="margin-bottom:14px"><p class="lbl">Litres needed</p><p class="big">${L ? fmtN(L, 1) + ' L' : '...'}</p>${combo.length ? `<p class="mono small" style="margin-top:4px">Buy ${tinText(combo)}</p>` : ''}<p class="tiny muted" style="margin-top:6px">Area × coats ÷ coverage. Check the tin for its coverage rate.</p></div>
    <div class="grid2">${fNum('paint_jobs', j, 'litres_bought', 'Litres bought')}${fText('paint_jobs', j, 'tins', 'Tins', { ph: combo.length ? tinText(combo) : '2 × 4 L' })}
    ${fSel('paint_jobs', j, 'status', 'Status', PJ_STATUS, { blank: false })}${fDate('paint_jobs', j, 'applied_on', 'Painted on')}
    ${fSel('paint_jobs', j, 'project_id', 'Project', projectOpts(), { blank: 'No project' })}</div>
    ${fArea('paint_jobs', j, 'notes', 'Notes')}
    <div class="acts">${combo.length ? `<button class="btn sm" data-act="pj-shop" data-id="${j.id}">Add tins to shopping list</button>` : ''}<button class="btn sm danger" data-act="del" data-t="paint_jobs" data-id="${j.id}" data-l="Paint job deleted">${ico('trash', 16)}Delete</button></div>`; });
};
ACT['sheet-close-go'] = el => { closeSheet(); go(el.dataset.h); };
ACT['pj-area'] = el => db.update('paint_jobs', el.dataset.id, { area_m2: Number(el.dataset.v) });
ACT['pj-shop'] = el => {
  const j = db.get('paint_jobs', el.dataset.id); const f = db.get('finishes', j.finish_id); const pd = setting('paint_defaults', DEFAULT_SETTINGS().paint_defaults);
  const combo = tinCombo(litresNeeded(j), pd.tin_sizes_l); const sp = j.space_id && db.get('spaces', j.space_id);
  for (const c of combo) db.insert('items', { project_id: j.project_id || null, name: `${[f.brand, f.product_range].filter(Boolean).join(' ')} ${f.name}${f.sheen ? ' ' + lbl(SHEENS, f.sheen) : ''} ${fmtN(c.size, 1)} L`.trim(), qty: c.n, unit: 'tin', status: 'decided', finish_id: f.id, store: f.supplier_text && setting('stores', []).find(s => f.supplier_text.toLowerCase().includes(s.toLowerCase())) || 'Bunnings', notes: sp ? `For ${sp.name} ${lbl(SURFACES, j.surface).toLowerCase()}` : null });
  db.update('paint_jobs', j.id, { tins: tinText(combo) }); toast('Tins added to the shopping list');
};

/* ===== Measurements ===== */
VIEWS.measure = () => {
  const ms = db.all('measurements'); const todo = ms.filter(m => m.value == null);
  const bySpace = [...new Set(ms.filter(m => m.value != null).map(m => m.space_id || ''))];
  const html = ph('Measurements', { label: 'House', back: '#/house', backLabel: 'House', right: `<button class="btn pri sm" data-act="m-new">${ico('plus', 16)}Add</button>` }) +
    (todo.length ? sec(`To measure <span class="mono">${todo.length}</span>`, todo.map(m => mRow(m, { showSpace: true, showProject: true })).join('')) : '') +
    bySpace.map(sid => sec(esc(sid ? (db.get('spaces', sid) || {}).name || 'Room' : 'No room'), ms.filter(m => m.value != null && (m.space_id || '') === sid).sort(by(m => (m.group_name || '') + m.label)).map(m => mRow(m, { showProject: true })).join(''))).join('') +
    (!ms.length ? '<p class="empty">No measurements yet. Add one without a value and it goes on the To measure list for whoever is home with a tape.</p>' : '');
  return { html, section: 'house', narrow: true };
};
ACT['m-new'] = el => {
  const d = el.dataset || {};
  openSheet(sheetHead('Add measurement') + `<form data-submit="m-new">
    <label class="f"><span>What</span><input name="label" required placeholder="North wall, Alcove width, Door 2 opening" data-autofocus></label>
    <div class="grid2"><label class="f"><span>Kind</span><select name="kind">${M_KINDS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label><label class="f"><span>Group (optional)</span><input name="group_name" list="mgroups" placeholder="Skirting cut list"></label></div>
    <datalist id="mgroups">${[...new Set(['Skirting cut list', 'Will it fit', ...db.all('measurements').map(m => m.group_name).filter(Boolean)])].map(g => `<option value="${attr(g)}">`).join('')}</datalist>
    <div class="grid3"><label class="f"><span>Value</span><input name="value" class="mono" inputmode="decimal" placeholder="Blank = to measure"></label><label class="f"><span>Unit</span><select name="unit">${M_UNITS.map(u => `<option value="${u}">${u === 'm2' ? 'm²' : u}</option>`).join('')}</select></label><label class="f"><span>How many</span><input name="qty" value="1" inputmode="numeric" class="mono"></label></div>
    <div class="grid2"><label class="f"><span>Room</span><select name="space_id"><option value="">None</option>${spaceOpts().map(([v, l]) => `<option value="${v}" ${d.s === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label class="f"><span>Project</span><select name="project_id"><option value="">None</option>${projectOpts().map(([v, l]) => `<option value="${v}" ${d.p === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
    <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Save</button></div></form>`);
};
SUBMIT['m-new'] = (f, fd) => { const label = (fd.get('label') || '').trim(); if (!label) return; const v = num(String(fd.get('value') || '').replace(/,/g, '')); const sid = fd.get('space_id') || null, pid = fd.get('project_id') || null;
  if (!sid && !pid) { toast('Choose a room or a project'); return; }
  db.insert('measurements', { label, kind: fd.get('kind'), group_name: (fd.get('group_name') || '').trim() || null, value: v, unit: fd.get('unit'), qty: Math.max(1, Math.round(num(fd.get('qty')) || 1)), space_id: sid, project_id: pid, measured_on: v != null ? today() : null, measured_by: v != null ? S.user.id : null, sort: Date.now() % 1e6 }); closeSheet(); };
ACT['m-edit'] = el => { const id = el.dataset.id; openSheet(() => { const m = db.get('measurements', id); if (!m) return null; return sheetHead('Measurement') + `${fText('measurements', m, 'label', 'What')}
  <div class="grid2">${fSel('measurements', m, 'kind', 'Kind', M_KINDS, { blank: false })}${fText('measurements', m, 'group_name', 'Group')}</div>
  <div class="grid3">${fNum('measurements', m, 'value', 'Value')}${fSel('measurements', m, 'unit', 'Unit', M_UNITS.map(u => [u, u === 'm2' ? 'm²' : u]), { blank: false })}${fNum('measurements', m, 'qty', 'How many', { int: true })}</div>
  <div class="grid2">${fSel('measurements', m, 'space_id', 'Room', spaceOpts())}${fSel('measurements', m, 'project_id', 'Project', projectOpts())}</div>
  ${m.project_id ? fSel('measurements', m, 'item_id', 'For item (will it fit)', db.all('items', i => i.project_id === m.project_id).map(i => [i.id, i.name])) : ''}
  ${fArea('measurements', m, 'notes', 'Notes')}
  ${m.measured_on ? `<p class="tiny muted" style="margin-bottom:12px">Measured ${fmtDate(m.measured_on)}${m.measured_by && member(m.measured_by) ? ' by ' + esc(member(m.measured_by).display_name) : ''}</p>` : ''}
  ${m.photo_asset_id ? `<div class="thumbs" style="margin-bottom:10px"><img data-asset="${m.photo_asset_id}" alt=""></div>` : ''}
  <div class="acts">${uploadBtn('m-photo', m.id, 'Photo of the tape', { capture: true })}<button class="btn sm danger" data-act="del" data-t="measurements" data-id="${m.id}" data-l="Measurement deleted">${ico('trash', 16)}Delete</button></div>`; }); };

/* ===== Calendar ===== */
VIEWS.calendar = () => {
  const mode = ROUTE.q.mode || viewPref('calmode', window.innerWidth < 700 ? 'agenda' : 'month');
  const who = viewPref('calwho', '');
  const anchor = ROUTE.q.d || today();
  const filt = list => list.filter(e => !who || (who === 'both' ? e.both : e.person === who || (e.src === 'task' && e.both)));
  let body = '', title = '';
  if (mode === 'month') {
    const a = pdate(anchor); const first = new Date(a.getFullYear(), a.getMonth(), 1); const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return dstr(d); });
    const ents = filt(calendarEntries(days[0], days[41])); title = MON[a.getMonth()] + ' ' + a.getFullYear();
    body = `<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dh">${d}</div>`).join('')}${days.map(d => { const es = entriesOn(ents, d); const out = pdate(d).getMonth() !== a.getMonth();
      return `<div class="d ${out ? 'out' : ''} ${d === today() ? 'today' : ''}" data-act="cal-day" data-d="${d}"><span class="n">${pdate(d).getDate()}</span>${es.slice(0, 3).map(evChip).join('')}${es.length > 3 ? `<span class="tiny muted">+${es.length - 3}</span>` : ''}</div>`; }).join('')}</div>`;
  } else if (mode === 'week') {
    const a = pdate(anchor); const mon = new Date(a); mon.setDate(a.getDate() - ((a.getDay() + 6) % 7)); const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return dstr(d); });
    const ents = filt(calendarEntries(days[0], days[6])); title = 'Week of ' + fmtDate(days[0]);
    body = `<div class="week">${days.map(d => `<div class="wd ${d === today() ? 'today' : ''}"><div style="display:flex;justify-content:space-between;align-items:baseline"><b class="serif" style="font-size:20px">${DOW[pdate(d).getDay()]} ${pdate(d).getDate()}</b><button class="iconbtn" style="width:32px;height:32px" data-act="cal-day" data-d="${d}" aria-label="Add">${ico('plus', 16)}</button></div>${entriesOn(ents, d).sort(by(e => e.time || '99')).map(evChip).join('') || '<p class="tiny muted">Free</p>'}</div>`).join('')}</div>`;
  } else {
    const from = anchor < today() ? anchor : today(); const to = addDays(from, 60); const ents = filt(calendarEntries(from, to)); title = 'Next 60 days';
    const days = []; for (let d = from; d <= to; d = addDays(d, 1)) { const es = entriesOn(ents, d); if (es.length) days.push([d, es]); }
    body = `<div class="agenda">${days.map(([d, es]) => `<div class="day ${d === today() ? 'today' : ''}"><div class="dt">${DOW[pdate(d).getDay()]}<b>${pdate(d).getDate()}</b>${MON[pdate(d).getMonth()]}</div><div>${es.sort(by(e => e.time || '99')).map(evChip).join('')}</div></div>`).join('') || '<p class="empty">Nothing scheduled in the next 60 days. Set dates on tasks and projects, or tap + to add something.</p>'}</div>`;
  }
  const nav = mode === 'agenda' ? '' : `<div class="segs"><button class="btn sm" data-act="cal-nav" data-n="-1" aria-label="Previous">${ico('back', 16)}</button><button class="btn sm" data-act="cal-nav" data-n="0">Today</button><button class="btn sm" data-act="cal-nav" data-n="1" aria-label="Next">${ico('right', 16)}</button></div>`;
  const html = projectsHeader('calendar') + `<div class="segs" style="justify-content:space-between;margin-bottom:14px"><div class="segs"><h2 class="serif" style="font-size:28px;line-height:32px">${esc(title)}</h2>${nav}</div>
    <div class="segs"><div class="seg">${[['month', 'Month'], ['week', 'Week'], ['agenda', 'Agenda']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-act="cal-mode" data-v="${k}">${l}</button>`).join('')}</div>
    ${S.members.length > 1 ? `<select class="in sel" style="width:auto;min-height:36px;padding:4px 32px 4px 12px;font-size:13px;border-radius:18px" data-ch="calwho"><option value="">Everyone</option>${S.members.map(m => `<option value="${m.user_id}" ${who === m.user_id ? 'selected' : ''}>${esc(m.display_name)}</option>`).join('')}<option value="both" ${who === 'both' ? 'selected' : ''}>Both</option></select>` : ''}</div></div>` + body +
    `<div class="segs" style="margin-top:14px"><span class="lg"><span class="ev" style="width:22px;height:10px;margin:0"></span>Task</span><span class="lg"><span class="ev delivery" style="width:22px;height:10px;margin:0"></span>Delivery</span><span class="lg"><span class="ev home_care" style="width:22px;height:10px;margin:0"></span>Home care</span><span class="lg"><span class="ev quote_expiry" style="width:22px;height:10px;margin:0"></span>Quote expiry</span></div>`;
  return { html, section: 'calendar' };
};
function evChip(e) { const p = e.project_id && db.get('projects', e.project_id); const col = e.src === 'project' || e.src === 'task' ? (p ? catColour(p.category_id) : 'var(--line-ui)') : '';
  return `<a class="ev ${e.src} ${e.ms ? 'ms' : ''} ${e.status === 'done' ? 'done' : ''}" href="${entryHref(e)}" style="${col ? `border-left-color:${col}` : ''}">${e.ms ? '◆ ' : ''}${e.time ? fmtTime(e.time) + ' ' : ''}${esc(e.title)}${e.due ? ' (due)' : ''}</a>`; }
ACT['cal-mode'] = el => { setPref('calmode', el.dataset.v); go('#/calendar' + (ROUTE.q.d ? '?d=' + ROUTE.q.d : '')); };
CHANGE.calwho = el => { setPref('calwho', el.value); render(); };
ACT['cal-nav'] = el => { const n = Number(el.dataset.n); const mode = ROUTE.q.mode || viewPref('calmode', 'month'); let d = ROUTE.q.d || today(); if (n === 0) d = today(); else if (mode === 'month') { const x = pdate(d); x.setDate(1); x.setMonth(x.getMonth() + n); d = dstr(x); } else d = addDays(d, 7 * n); go(`#/calendar?mode=${mode}&d=${d}`); };
ACT['cal-day'] = (el, ev) => { if (ev.target.closest('a.ev')) { go(ev.target.closest('a.ev').getAttribute('href')); return; } const d = el.dataset.d;
  const es = entriesOn(calendarEntries(d, d), d); openSheet(sheetHead(fmtDate(d, { dow: true })) + (es.length ? `<div style="margin-bottom:16px">${es.sort(by(e => e.time || '99')).map(evChip).join('')}</div>` : '') + `<form data-submit="cal-add" data-d="${d}"><label class="f"><span>Add a task on this day</span><input name="title" required data-autofocus autocomplete="off" placeholder="Sparky to fit downlights"></label>
  <div class="grid2"><label class="f"><span>Project</span><select name="project_id"><option value="">Loose job</option>${projectOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label><label class="f"><span>Time (optional)</span><input type="time" name="time"></label></div>
  <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Add</button></div></form>`); };
SUBMIT['cal-add'] = (f, fd) => { const title = fd.get('title').trim(); if (!title) return; const d = f.dataset.d; const time = fd.get('time'); db.insert('tasks', { title, project_id: fd.get('project_id') || null, type: /sparky|electric|plumb|tiler|painter|builder|trade/i.test(title) ? 'trade' : 'diy', status: 'todo', start_date: d, end_date: d, start_time: time ? time + ':00' : null }); closeSheet(); };

/* ===== Timeline (Gantt) ===== */
const TL = { expanded: new Set(JSON.parse(localStorage.getItem('hp.tlexp') || '[]')) };
VIEWS.timeline = () => {
  const zoom = viewPref('tlzoom', 'month'); const colourBy = viewPref('tlcol', 'project');
  const ppd = { week: 44, month: 18, quarter: 7 }[zoom];
  const ps = db.all('projects', p => !p.is_template && !['archived'].includes(p.status)).map(p => ({ p, st: projectStats(p) })).filter(x => x.st.start || x.st.end).sort(by(x => x.st.start || x.st.end));
  const t0 = today();
  let min = addDays(t0, -7), max = addDays(t0, zoom === 'quarter' ? 120 : zoom === 'month' ? 63 : 20);
  for (const { st } of ps) { if (st.start && st.start < min) min = st.start; if (st.end && st.end > max) max = st.end; }
  min = addDays(min, -((pdate(min).getDay() + 6) % 7)); max = addDays(max, 7);
  const days = diffDays(min, max) + 1; const W = days * ppd; const x = d => diffDays(min, d) * ppd; const NMW = window.innerWidth < 600 ? 124 : 230;
  // header ticks
  let ticks = ''; for (let d = min; d <= max; d = addDays(d, 1)) { const dd = pdate(d); const isMon = dd.getDay() === 1; const isFirst = dd.getDate() === 1;
    if (zoom === 'week' || (zoom === 'month' && isMon) || (zoom === 'quarter' && isFirst)) ticks += `<span class="gtick" style="left:${x(d)}px">${zoom === 'week' ? DOW[dd.getDay()].slice(0, 2).toUpperCase() + ' ' + dd.getDate() : zoom === 'quarter' ? MON[dd.getMonth()].toUpperCase() : (dd.getDate() <= 7 || d === min ? MON[dd.getMonth()].toUpperCase() + ' ' : '') + dd.getDate()}</span>`; }
  const gridBg = `background-image:linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:${ppd * (zoom === 'quarter' ? 30 : 7)}px 100%;background-position:${x(addDays(min, (8 - pdate(min).getDay()) % 7))}px 0`;
  const colour = (p, t) => colourBy === 'person' ? (t && t.assignee_both ? 'var(--line-ui)' : (member((t && t.assignee_user_id) || p.lead_user_id) ? personColour(member((t && t.assignee_user_id) || p.lead_user_id)) : 'var(--line-ui)')) : (t ? (t.status === 'done' ? 'var(--line-ui)' : 'var(--ink)') : catColour(p.category_id));
  const rows = ps.map(({ p, st }) => {
    const exp = TL.expanded.has(p.id); const s = st.start || st.end, e = st.end || st.start;
    const tasks = exp ? projectTasks(p.id).filter(t => t.start_date || t.due_date).sort(by(t => t.start_date || t.due_date)) : [];
    const late = p.target_date && st.end && st.end > p.target_date ? diffDays(p.target_date, st.end) : 0;
    let r = `<div class="gr pr"><div class="nm"><button class="iconbtn" style="width:28px;height:28px" data-act="tl-exp" data-id="${p.id}" aria-label="${exp ? 'Collapse' : 'Expand'}">${ico(exp ? 'down' : 'right', 16)}</button><span class="sw" style="background:${catColour(p.category_id)}"></span><b><a href="#/project/${p.id}" style="text-decoration:none">${esc(p.title)}</a></b><span class="mono" style="margin-left:auto;font-size:12px;color:${late ? 'var(--warn)' : 'var(--ink-2)'}">${late ? '+' + late + ' d' : `${st.done}/${st.tasks}`}</span></div>
      <div class="tr" style="${gridBg}"><div class="gbar ${p.status === 'done' ? 'done' : ''}" data-drag="projects" data-id="${p.id}" data-s="${s}" data-e="${e}" style="left:${x(s)}px;width:${Math.max(ppd, (diffDays(s, e) + 1) * ppd)}px;background:${colour(p)}" title="${attr(p.title + ' · ' + fmtRange(s, e))}"></div>${p.target_date ? `<span class="gdia" style="left:${x(p.target_date) + ppd / 2}px;background:var(--warn);width:10px;height:10px" title="Deadline"></span>` : ''}</div></div>`;
    for (const t of tasks) { const ts = t.start_date || t.due_date, te = t.end_date || ts; const dep = taskDeps(t.id).find(d => d.lag_days);
      r += `<div class="gr tk"><div class="nm"><span class="t"><a href="#/task/${t.id}" style="text-decoration:none">${esc(t.title)}</a></span></div><div class="tr" style="${gridBg}">${t.is_milestone ? `<span class="gdia" style="left:${x(ts) + ppd / 2}px"></span>` : `<div class="gbar ${t.status === 'done' ? 'done' : ''}" data-drag="tasks" data-id="${t.id}" data-s="${ts}" data-e="${te}" style="left:${x(ts)}px;width:${Math.max(ppd, (diffDays(ts, te) + 1) * ppd)}px;background:${colour(p, t)}" title="${attr(t.title)}"></div>`}${dep ? `<span class="glag" style="left:${x(ts) - 4}px;transform:translateX(-100%)">+${dep.lag_days} d</span>` : ''}</div></div>`; }
    return r;
  }).join('');
  const unsched = db.all('tasks', t => !t.start_date && !t.due_date && t.status !== 'done' && !t.in_inbox).slice(0, 30);
  const html = projectsHeader('timeline') + `<div class="segs" style="margin-bottom:14px"><div class="seg">${[['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter']].map(([k, l]) => `<button class="${zoom === k ? 'on' : ''}" data-act="tl-zoom" data-v="${k}">${l}</button>`).join('')}</div><div class="seg">${[['project', 'By project'], ['person', 'By person']].map(([k, l]) => `<button class="${colourBy === k ? 'on' : ''}" data-act="tl-col" data-v="${k}">${l}</button>`).join('')}</div></div>
  ${ps.length ? `<div class="gw" id="gw"><div class="g" style="width:${W + NMW}px;--nmw:${NMW}px" data-ppd="${ppd}">
    <div class="gr hd"><div class="nm"><span class="lbl">${esc(fmtDate(min))} to ${esc(fmtDate(max))}</span></div><div class="tr">${ticks}</div></div>
    ${rows}
    <div class="gtoday" style="left:${NMW + x(t0) + ppd / 2}px"><span>TODAY</span></div></div></div>
  <div class="segs" style="margin-top:12px;gap:20px"><span class="lg"><span style="width:10px;height:10px;background:var(--ink);transform:rotate(45deg)"></span>Milestone</span><span class="lg"><span style="width:10px;height:10px;background:var(--warn);transform:rotate(45deg)"></span>Deadline</span><span class="lg"><span style="width:0;height:14px;border-left:1.5px solid var(--warn)"></span>Today</span><span class="lg">Drag a bar to move it; drag its right end to change the length.</span></div>`
    : '<div class="card pad"><p class="h2s">Nothing on the timeline yet</p><p class="muted" style="margin-top:6px">Give a project start and finish dates, or schedule some of its tasks.</p></div>'}
  ${unsched.length ? sec('Unscheduled', `<div class="tray">${unsched.map(t => `<button data-act="tl-sched" data-id="${t.id}">${esc(t.title)}</button>`).join('')}</div>`, '<span class="tiny muted">Tap to schedule</span>') : ''}`;
  VIEW_AFTER = root => { const gw = $('#gw', root); if (gw && !TL.scrolled) { gw.scrollLeft = Math.max(0, x(t0) - (NMW < 200 ? 16 : 120)); } setupGanttDrag(root); };
  return { html, section: 'timeline' };
};
ACT['tl-zoom'] = el => { setPref('tlzoom', el.dataset.v); render(); };
ACT['tl-col'] = el => { setPref('tlcol', el.dataset.v); render(); };
ACT['tl-exp'] = el => { const id = el.dataset.id; TL.expanded.has(id) ? TL.expanded.delete(id) : TL.expanded.add(id); localStorage.setItem('hp.tlexp', JSON.stringify([...TL.expanded])); render(); };
ACT['tl-sched'] = el => { const id = el.dataset.id; openSheet(() => { const t = db.get('tasks', id); if (!t) return null; return sheetHead('Schedule') + `<p style="margin-bottom:14px"><b>${esc(t.title)}</b></p><div class="grid2">${fDate('tasks', t, 'start_date', 'Start')}${fDate('tasks', t, 'end_date', 'Finish')}</div>${fSel('tasks', t, 'time_estimate', 'Time it takes', TIME_EST)}<div class="acts"><button class="btn pri" data-act="sheet-close">Done</button></div>`; }); };
function setupGanttDrag(root) {
  const g = $('.g', root); if (!g) return; const ppd = Number(g.dataset.ppd);
  $$('.gbar[data-drag]', root).forEach(bar => {
    bar.addEventListener('pointerdown', e => {
      e.preventDefault(); const rect = bar.getBoundingClientRect(); const resize = e.clientX > rect.right - 12; const x0 = e.clientX; const left0 = bar.offsetLeft, w0 = bar.offsetWidth; let moved = 0;
      bar.setPointerCapture(e.pointerId); bar.style.cursor = resize ? 'ew-resize' : 'grabbing';
      const mv = ev => { const dx = ev.clientX - x0; moved = Math.round(dx / ppd); if (resize) bar.style.width = Math.max(ppd, w0 + moved * ppd) + 'px'; else bar.style.left = left0 + moved * ppd + 'px'; };
      const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); bar.style.cursor = '';
        if (!moved) { go(bar.dataset.drag === 'projects' ? '#/project/' + bar.dataset.id : '#/task/' + bar.dataset.id); return; }
        const s = bar.dataset.s, en = bar.dataset.e; const patch = resize ? { start_date: s, end_date: addDays(en, moved) < s ? s : addDays(en, moved) } : { start_date: addDays(s, moved), end_date: addDays(en, moved) };
        const t = bar.dataset.drag; const r = db.get(t, bar.dataset.id); if (t === 'tasks' && !r.start_date && r.due_date) { patch.due_date = r.due_date; }
        db.update(t, bar.dataset.id, patch); toast(`Moved to ${fmtRange(patch.start_date, patch.end_date)}`, () => db.update(t, r.id, { start_date: r.start_date, end_date: r.end_date })); };
      bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
  });
}

/* ===== Inbox ===== */
VIEWS.inbox = () => {
  const list = db.all('tasks', t => t.in_inbox && t.status !== 'done').sort(by('created_at', -1));
  const html = ph('Inbox', { label: 'To sort', back: '#/house', backLabel: 'House' }) + (list.length ? list.map(t => { const u = firstUrl(t.notes || '') || firstUrl(t.title); return `<div class="card pad" style="margin-bottom:12px">
    <div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1;min-width:0"><b style="font-weight:600;overflow-wrap:anywhere">${esc(t.title)}</b>${u ? `<p class="tiny"><a href="${attr(u)}" target="_blank" rel="noopener">${esc(domainOf(u))}</a></p>` : ''}${t.notes && t.notes.replace(u, '').trim() ? `<p class="small muted" style="margin-top:4px">${esc(t.notes.replace(u, '').trim())}</p>` : ''}<p class="tiny muted" style="margin-top:4px">${ago(t.created_at)}${member(t.created_by) ? ' · ' + esc(member(t.created_by).display_name) : ''}</p></div>${typeTag(t.type)}</div>
    <div class="grid2" style="margin-top:12px;grid-template-columns:1fr auto;gap:8px"><select class="in sel" data-ch="inbox-proj" data-id="${t.id}"><option value="">Move to project...</option>${projectOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select><button class="btn sm" data-act="inbox-loose" data-id="${t.id}" style="min-height:44px">Keep as loose job</button></div>
    ${u ? `<div class="segs" style="margin-top:8px"><select class="in sel" style="flex:1" data-ch="inbox-mb" data-id="${t.id}"><option value="">Add link to a mood board...</option>${projectOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select><select class="in sel" style="flex:1" data-ch="inbox-item" data-id="${t.id}"><option value="">Make it a shopping item in...</option>${projectOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></div>` : ''}
    <div class="acts"><a class="btn sm ghost" href="#/task/${t.id}">Edit</a><button class="btn sm ghost danger" data-act="del" data-t="tasks" data-id="${t.id}" data-l="Removed from inbox">Delete</button></div></div>`; }).join('') : '<p class="empty">Inbox is empty. Things captured without a project, and links shared from the iPhone Shortcut, land here.</p>');
  return { html, section: 'inbox', narrow: true };
};
CHANGE['inbox-proj'] = el => { if (!el.value) return; db.update('tasks', el.dataset.id, { project_id: el.value, in_inbox: false }); toast('Moved'); };
ACT['inbox-loose'] = el => db.update('tasks', el.dataset.id, { in_inbox: false });
CHANGE['inbox-mb'] = el => { if (!el.value) return; const t = db.get('tasks', el.dataset.id); const u = firstUrl(t.notes || '') || firstUrl(t.title); db.insert('moodboard_elements', { project_id: el.value, kind: 'link', url: u, link_title: t.title !== u ? t.title : null, sort: Date.now() % 1e9 }); db.update('tasks', t.id, { status: 'done', in_inbox: false, deleted_at: nowIso() }); toast('Added to the mood board'); };
CHANGE['inbox-item'] = el => { if (!el.value) return; const t = db.get('tasks', el.dataset.id); const u = firstUrl(t.notes || '') || firstUrl(t.title); const name = t.title === u || /link$/.test(t.title) ? (nameFromUrl(u) || retailerOf(u) + ' item') : t.title; const it = db.insert('items', { project_id: el.value, name, qty: 1, status: 'considering', store: retailerOf(u) }); db.insert('item_links', { item_id: it.id, url: u, retailer: retailerOf(u), is_primary: true, price_checked_on: today() }); db.update('tasks', t.id, { deleted_at: nowIso() }); go('#/item/' + it.id); };

/* ===== Search ===== */
VIEWS.search = () => {
  const q = (ROUTE.q.q || '').trim().toLowerCase();
  const hit = (...xs) => xs.some(x => x && String(x).toLowerCase().includes(q));
  let res = '';
  if (q) {
    const groups = [
      ['Projects', db.all('projects', p => hit(p.title, p.description)).map(p => `<a class="row" href="#/project/${p.id}"><span class="swa" style="background:${catColour(p.category_id)}"></span><div class="t"><b>${esc(p.title)}</b><small>${esc(catName(p.category_id))}</small></div>${statusPill(p.status)}</a>`)],
      ['Tasks', db.all('tasks', t => hit(t.title, t.notes)).map(t => taskRow(t))],
      ['Items', db.all('items', i => hit(i.name, i.sku, i.store, i.notes)).map(i => itemRow(i, { showProject: true, showStatus: true }))],
      ['Paint', db.all('finishes', f => hit(f.name, f.brand, f.code, f.product_range)).map(f => `<a class="row" href="#/paint/${f.id}"><span class="swa" style="background:${attr(f.hex || '#ccc')}"></span><div class="t"><b>${esc(f.name)}</b><small>${esc([f.brand, f.code, lbl(SHEENS, f.sheen)].filter(Boolean).join(' · '))}</small></div></a>`)],
      ['Rooms', db.all('spaces', s => hit(s.name, s.notes)).map(s => `<a class="row" href="#/space/${s.id}"><div class="t"><b>${esc(s.name)}</b><small>${esc(s.level || '')}</small></div></a>`)],
      ['Measurements', db.all('measurements', m => hit(m.label, m.group_name, m.notes)).map(m => mRow(m, { showSpace: true, showProject: true }))],
    ].filter(g => g[1].length);
    res = groups.map(([l, rows]) => sec(`${l} <span class="mono">${rows.length}</span>`, `<div class="list">${rows.slice(0, 20).join('')}</div>`)).join('') || '<p class="empty">No matches.</p>';
  }
  return { html: ph('Search') + `<form data-submit="search"><input class="in" name="q" type="search" value="${attr(ROUTE.q.q || '')}" placeholder="Projects, tasks, items, paint, rooms" data-autofocus autocomplete="off" enterkeyhint="search"></form>` + res, narrow: true };
};
SUBMIT.search = (f, fd) => go('#/search?q=' + encodeURIComponent(fd.get('q') || ''));
CHANGE.search = () => {};
document.addEventListener('input', debounce(e => { if (e.target.closest && e.target.closest('form[data-submit=search]')) { const q = e.target.value; history.replaceState(null, '', '#/search?q=' + encodeURIComponent(q)); ROUTE = parseRoute(); const el = e.target; const pos = el.selectionStart; const app = $('#app'); const v = VIEWS.search(); app.innerHTML = shell(v); const ni = $('form[data-submit=search] input', app); ni.focus(); try { ni.setSelectionRange(pos, pos); } catch { } hydrateImages(app); } }, 200));
