/* ---------------- Views: Today, Projects, Project, Task, Item, Shop ---------------- */
const VIEWS = {};
VIEWS.notfound = () => ({ html: ph('Not found') + '<p class="empty">That page doesn\'t exist. <a href="#/today">Go to Today</a></p>' });

/* ===== Today ===== */
function weekendDays() {
  const d = new Date(); const dow = d.getDay(); const t = today();
  if (dow === 6) return [t, addDays(t, 1)];
  if (dow === 0) return [addDays(t, -1), t];
  return [addDays(t, 6 - dow), addDays(t, 7 - dow)];
}
VIEWS.today = () => {
  const t0 = today(); const dow = new Date().getDay(); const wk = dow === 0 || dow === 5 || dow === 6;
  const open = db.all('tasks', t => !t.in_inbox && t.status !== 'done');
  const activeP = new Set(db.all('projects', p => !['done', 'archived', 'on_hold', 'idea'].includes(p.status)).map(p => p.id));
  const upNext = open.filter(t => t.status === 'doing' || (t.start_date && t.start_date <= t0) || (t.due_date && t.due_date <= addDays(t0, 3))).sort(by(t => (t.status === 'doing' ? '0' : '1') + (t.start_date || t.due_date || '9'))).slice(0, 8);
  const [sat, sun] = weekendDays();
  const dayTasks = d => db.all('tasks', t => !t.in_inbox && t.start_date && t.start_date <= d && (t.end_date || t.start_date) >= d);
  const hrs = list => list.filter(t => t.status !== 'done').reduce((s, t) => s + (TIME_HOURS[t.time_estimate] || 0), 0);
  const quick = open.filter(t => ['15m', '1h'].includes(t.time_estimate) && t.status === 'todo' && !t.start_date && (!t.project_id || activeP.has(t.project_id)) && !isBlocked(t) && !upNext.includes(t)).slice(0, 6);
  const waitingT = open.filter(t => t.status === 'waiting');
  const waitingP = db.all('projects', p => p.status === 'waiting');
  const toMeasure = db.all('measurements', m => m.value == null);
  const inbox = db.all('tasks', t => t.in_inbox && t.status !== 'done');
  const ents = calendarEntries(t0, addDays(t0, 6));
  const acts = db.all('activity').sort(by('created_at', -1)).slice(0, 6);
  const dayCol = (d, name) => { const l = dayTasks(d); const h = hrs(l); return `<div class="card pad" style="min-width:0"><div style="display:flex;justify-content:space-between;align-items:baseline"><p class="serif" style="font-size:24px;line-height:28px">${name}</p><span class="mono tiny muted">${fmtDate(d)}${h ? ` · ${fmtN(h, 1)} h` : ''}</span></div>
    <div style="margin-top:8px">${l.length ? l.map(t => taskRow(t)).join('') : '<p class="empty" style="padding:8px 0">Nothing planned</p>'}</div></div>`; };
  const html = `${ph(wk ? 'This weekend' : 'Today', { label: fmtDate(t0, { dow: true }), sync: true })}
  ${inbox.length ? `<a class="note-box" style="display:block;text-decoration:none;background:var(--chip);border-left-color:var(--ink)" href="#/inbox"><b>${inbox.length} in the Inbox</b> waiting to be sorted</a>` : ''}
  ${sec('Up next', upNext.length ? `<div class="list">${upNext.map(t => taskRow(t)).join('')}</div>` : '<p class="empty">Nothing urgent. Pick a quick win or plan the weekend.</p>')}
  ${sec('This week', `<div class="strip7">${Array.from({ length: 7 }, (_, i) => { const d = addDays(t0, i); const n = entriesOn(ents, d).length; const dd = pdate(d); return `<a href="#/calendar?mode=agenda&d=${d}" class="${i === 0 ? 'today' : ''}"><small>${DOW[dd.getDay()].toUpperCase()}</small><b>${dd.getDate()}</b>${Array.from({ length: Math.min(n, 4) }, () => '<i></i>').join('')}</a>`; }).join('')}</div>`, '<a class="a" href="#/calendar">Calendar</a>')}
  ${sec('Weekend planner', `<div class="plan2">${dayCol(sat, 'Saturday')}${dayCol(sun, 'Sunday')}</div>`, '<button class="a" data-act="plan">+ Plan tasks</button>')}
  ${quick.length ? sec('Quick wins', `<div class="list">${quick.map(t => taskRow(t)).join('')}</div>`) : ''}
  ${waitingT.length || waitingP.length ? sec('Waiting on', `<div class="list">${waitingP.map(p => `<a class="row" href="#/project/${p.id}"><span class="swa" style="background:${catColour(p.category_id)}"></span><div class="t"><b>${esc(p.title)}</b><small class="warn">${esc(p.waiting_on || 'Waiting')} · ${ago(p.updated_at)}</small></div>${statusPill(p.status)}</a>`).join('')}${waitingT.map(t => taskRow(t)).join('')}</div>`) : ''}
  ${toMeasure.length ? sec('To measure', `${toMeasure.slice(0, 5).map(m => mRow(m, { showSpace: true, showProject: true })).join('')}`, toMeasure.length > 5 ? `<a class="a" href="#/measure">All ${toMeasure.length}</a>` : '') : ''}
  ${acts.length ? sec('Activity', `<div class="list">${acts.map(a => `<div class="row" style="min-height:48px">${whoChip(a.created_by)}<div class="t"><b style="font-size:14px">${esc(a.summary)}</b><small>${ago(a.created_at)}</small></div></div>`).join('')}</div>`) : ''}
  ${!db.all('projects').length ? `<div class="card pad sec"><p class="h2s">Start with a project</p><p class="muted" style="margin:6px 0 14px">Add the first job on the house: something to buy, paint or get a trade in for.</p><button class="btn pri" data-act="new-project">${ico('plus', 18)}New project</button></div>` : ''}`;
  return { html };
};
ACT.plan = () => {
  const [sat, sun] = weekendDays();
  openSheet(() => {
    const open = db.all('tasks', t => !t.in_inbox && t.status !== 'done').sort(by(t => (t.start_date || '9') + t.title));
    return sheetHead('Plan the weekend') + `<p class="hint">Tap a day to schedule the task. Tap it again to unschedule.</p>
    <div class="list">${open.map(t => { const p = db.get('projects', t.project_id); return `<div class="row"><div class="t"><b>${esc(t.title)}</b><small>${esc([p && p.title, lbl(TIME_EST, t.time_estimate)].filter(Boolean).join(' · '))}</small></div>
      <div class="r"><button class="chip ${t.start_date === sat ? 'on' : ''}" data-act="plan-day" data-id="${t.id}" data-d="${sat}">Sat</button><button class="chip ${t.start_date === sun ? 'on' : ''}" data-act="plan-day" data-id="${t.id}" data-d="${sun}">Sun</button></div></div>`; }).join('') || '<p class="empty">No open tasks.</p>'}</div>`;
  });
};
ACT['plan-day'] = el => { const t = db.get('tasks', el.dataset.id); const d = el.dataset.d; if (t.start_date === d) db.update('tasks', t.id, { start_date: null, end_date: null }); else db.update('tasks', t.id, { start_date: d, end_date: d }); };

/* ===== Projects ===== */
const viewPref = (k, d) => localStorage.getItem('hp.' + k) || d;
const setPref = (k, v) => localStorage.setItem('hp.' + k, v);
function projectsHeader(active) {
  return ph('Projects', { label: esc(S.household.name || ''), right: `<div class="seg" role="group" aria-label="View">${[['board', 'Board'], ['list', 'List'], ['timeline', 'Timeline'], ['calendar', 'Calendar']].map(([k, l]) => `<button class="${active === k ? 'on' : ''}" data-act="pview" data-v="${k}">${l}</button>`).join('')}</div><button class="btn pri sm" data-act="new-project">${ico('plus', 16)}New</button>` });
}
ACT.pview = el => { const v = el.dataset.v; if (v === 'timeline' || v === 'calendar') go('#/' + v); else { setPref('pview', v); go('#/projects'); } };
VIEWS.projects = () => {
  const view = viewPref('pview', 'board'); const f = JSON.parse(viewPref('pfilter', '{}'));
  let ps = db.all('projects', p => !p.is_template);
  if (!f.archived) ps = ps.filter(p => p.status !== 'archived');
  if (f.cat) ps = ps.filter(p => p.category_id === f.cat);
  if (f.space) ps = ps.filter(p => db.find('project_spaces', l => l.project_id === p.id && l.space_id === f.space));
  const prio = { must: 0, should: 1, nice: 2 };
  ps.sort(by(p => (prio[p.priority] ?? 1) + (p.sort || 0) / 1e6));
  const wip = Number(setting('wip_limit', 3)); const inProg = ps.filter(p => p.status === 'in_progress').length;
  const filters = `<div class="chips" style="margin-bottom:16px">
    <select class="in sel" style="width:auto;min-height:34px;padding:4px 32px 4px 12px;font-size:13px;border-radius:17px" data-ch="pfilter" data-k="cat"><option value="">All types of work</option>${catOpts().map(([v, l]) => `<option value="${v}" ${f.cat === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <select class="in sel" style="width:auto;min-height:34px;padding:4px 32px 4px 12px;font-size:13px;border-radius:17px" data-ch="pfilter" data-k="space"><option value="">All rooms</option>${spaceOpts().map(([v, l]) => `<option value="${v}" ${f.space === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <button class="chip ${f.archived ? 'on' : ''}" data-act="pfilter-arch">Show archived</button></div>`;
  let body = '';
  if (!ps.length) body = `<div class="card pad"><p class="h2s">No projects yet</p><p class="muted" style="margin:6px 0 14px">Start blank or from a template (paint a room, replace skirting, get a trade in, buy an item).</p><button class="btn pri" data-act="new-project">${ico('plus', 18)}New project</button></div>`;
  else if (view === 'list') body = `<div class="tblw"><table class="tbl"><thead><tr><th>Project</th><th>Status</th><th>Rooms</th><th>Dates</th><th>Tasks</th><th style="text-align:right">Spent</th><th>Lead</th></tr></thead><tbody>${ps.map(p => { const st = projectStats(p); return `<tr data-go="#/project/${p.id}"><td><span class="sw" style="background:${catColour(p.category_id)};height:16px;vertical-align:middle;margin-right:8px"></span><b style="font-weight:600">${esc(p.title)}</b></td><td>${statusPill(p.status)}</td><td class="small">${projectSpaces(p.id).map(s => esc(s.name)).join(', ')}</td><td class="small">${esc(fmtRange(st.start, st.end))}</td><td class="mono small">${st.done}/${st.tasks}</td><td class="mono small" style="text-align:right">${money(st.spend)}</td><td>${whoChip(p.lead_user_id)}</td></tr>`; }).join('')}</tbody></table></div>`;
  else {
    const cols = PROJECT_STATUS.filter(([k]) => k !== 'archived' || f.archived).filter(([k]) => ps.some(p => p.status === k) || ['idea', 'planning', 'in_progress', 'done'].includes(k));
    body = `<div class="board">${cols.map(([k, l]) => { const list = ps.filter(p => p.status === k); return `<div class="col"><div class="sh"><h2>${l} <span class="mono">${list.length}</span></h2>${k === 'in_progress' && inProg > wip ? `<span class="tiny warn">Over limit of ${wip}</span>` : ''}</div>${list.map(projectCard).join('') || '<p class="empty" style="font-size:13px">None</p>'}</div>`; }).join('')}</div>`;
  }
  const loose = db.all('tasks', t => !t.project_id && !t.in_inbox && t.status !== 'done');
  return { html: projectsHeader(view) + filters + body + sec('Loose jobs', `<form data-submit="loose-add" style="display:flex;gap:8px;margin-bottom:8px"><input class="in" name="title" placeholder="Add a one-off job" autocomplete="off"><button class="btn sm">Add</button></form><div class="list">${loose.map(t => taskRow(t)).join('')}</div>`) };
};
CHANGE.pfilter = el => { const f = JSON.parse(viewPref('pfilter', '{}')); f[el.dataset.k] = el.value || undefined; setPref('pfilter', JSON.stringify(f)); render(); };
ACT['pfilter-arch'] = () => { const f = JSON.parse(viewPref('pfilter', '{}')); f.archived = !f.archived; setPref('pfilter', JSON.stringify(f)); render(); };
SUBMIT['loose-add'] = (f, fd) => { const title = (fd.get('title') || '').trim(); if (!title) return; db.insert('tasks', { title, type: 'diy', status: 'todo' }); f.reset(); };

ACT['new-project'] = () => {
  const st = { tpl: '', spaces: new Set() };
  openSheet(() => sheetHead('New project') + `<form data-submit="new-project">
    <label class="f"><span>What's the job?</span><input name="title" required placeholder="Paint the hallway" data-autofocus autocomplete="off"></label>
    <label class="f"><span>Type of work</span><select name="category_id"><option value="">Choose later</option>${catOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
    <div class="f"><span>Rooms</span><div class="chips" id="np-sp">${db.all('spaces').sort(by('name')).map(s => `<button type="button" class="chip" data-act="np-space" data-id="${s.id}">${esc(s.name)}</button>`).join('')}<button type="button" class="chip dash" data-act="np-newspace">+ Room</button></div></div>
    <div class="f"><span>Start from</span><div class="chips" id="np-tpl"><button type="button" class="chip on" data-act="np-tpl" data-k="">Blank</button>${Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" class="chip" data-act="np-tpl" data-k="${k}">${esc(t.name)}</button>`).join('')}</div></div>
    <input type="hidden" name="tpl" value=""><input type="hidden" name="spaces" value="">
    <div class="grid2">${['start_date', 'end_date'].map((k, i) => `<label class="f"><span>${i ? 'Finish' : 'Start'} (optional)</span><input type="date" name="${k}"></label>`).join('')}</div>
    <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Create project</button></div></form>`);
  SHEET.state = st;
};
ACT['np-space'] = el => { el.classList.toggle('on'); const ids = $$('#np-sp .chip.on', SHEET.el).map(b => b.dataset.id); $('input[name=spaces]', SHEET.el).value = ids.join(','); };
ACT['np-tpl'] = el => { $$('#np-tpl .chip', SHEET.el).forEach(b => b.classList.toggle('on', b === el)); $('input[name=tpl]', SHEET.el).value = el.dataset.k; const t = TEMPLATES[el.dataset.k]; if (t && t.cat) { const c = db.find('categories', c => c.name === t.cat); if (c) $('select[name=category_id]', SHEET.el).value = c.id; } const ti = $('input[name=title]', SHEET.el); if (t && !ti.value) ti.value = t.name; };
ACT['np-newspace'] = el => { const name = prompt('Room or area name'); if (!name || !name.trim()) return; const s = db.insert('spaces', { name: name.trim() }); const b = document.createElement('button'); b.type = 'button'; b.className = 'chip on'; b.dataset.act = 'np-space'; b.dataset.id = s.id; b.textContent = s.name; el.before(b); ACT['np-space'](b); b.classList.add('on'); const ids = $$('#np-sp .chip.on', SHEET.el).map(b => b.dataset.id); $('input[name=spaces]', SHEET.el).value = ids.join(','); };
SUBMIT['new-project'] = (f, fd) => {
  const title = fd.get('title').trim(); if (!title) return;
  const p = db.insert('projects', { title, category_id: fd.get('category_id') || null, status: 'planning', priority: 'should', start_date: fd.get('start_date') || null, end_date: fd.get('end_date') || null, lead_user_id: S.user.id });
  const spaces = (fd.get('spaces') || '').split(',').filter(Boolean);
  spaces.forEach(sid => db.insert('project_spaces', { project_id: p.id, space_id: sid }));
  if (fd.get('tpl')) applyTemplate(fd.get('tpl'), p, spaces[0]);
  logActivity('created', 'project', p.id, `Started "${title}"`);
  closeSheet(); go('#/project/' + p.id + '/' + (fd.get('tpl') ? 'tasks' : 'overview'));
};

/* ===== Project detail ===== */
const PTABS = [['overview', 'Overview'], ['tasks', 'Tasks'], ['board', 'Mood board'], ['shopping', 'Shopping'], ['paint', 'Paint'], ['measure', 'Measure']];
VIEWS.project = (id, tab = 'overview') => {
  const p = db.get('projects', id); if (!p) return VIEWS.notfound();
  const st = projectStats(p);
  const head = `<a class="back" href="#/projects">${ico('back', 16)}Projects</a>
  <div style="margin:4px 0 6px" class="meta"><span class="lbl">${esc(catName(p.category_id) || 'Project')}</span>${statusPill(p.status)}${p.lead_user_id ? whoChip(p.lead_user_id) : ''}</div>
  <input class="ie title" ${bind('projects', p.id, 'title')} value="${attr(p.title)}" aria-label="Project name">
  <div class="meta" style="margin:8px 0 14px">${projectSpaces(p.id).map(s => `<a href="#/space/${s.id}" class="chip" style="text-decoration:none">${esc(s.name)}</a>`).join('')}${projectTags(p.id).map(t => `<span class="chip dash">${esc(t.name)}</span>`).join('')}${st.start || st.end ? `<span>${esc(fmtRange(st.start, st.end))}</span>` : ''}<span class="mono">${st.done}/${st.tasks} tasks</span></div>
  ${p.budget_estimate || st.spend ? `<div style="max-width:420px;margin-bottom:16px">${budgetBar(p, st)}</div>` : ''}
  <nav class="tabs">${PTABS.map(([k, l]) => `<a href="#/project/${p.id}/${k}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  const body = (PTAB[tab] || PTAB.overview)(p, st);
  return { html: head + body, section: 'projects' };
};
const PTAB = {};
PTAB.overview = (p, st) => {
  const sps = new Set(projectSpaces(p.id).map(s => s.id));
  return `<div class="grid2" style="gap:0 16px">
    ${fSel('projects', p, 'status', 'Status', PROJECT_STATUS, { blank: false })}
    ${fSel('projects', p, 'priority', 'Priority', PRIORITY, { blank: false })}
    ${fSel('projects', p, 'category_id', 'Type of work', catOpts())}
    ${fSel('projects', p, 'lead_user_id', 'Lead', memberOpts())}
    ${fDate('projects', p, 'start_date', 'Planned start')}${fDate('projects', p, 'end_date', 'Planned finish')}
    ${fDate('projects', p, 'target_date', 'Deadline')}${fText('projects', p, 'target_label', 'Soft deadline', { ph: 'Before Christmas' })}
    ${fNum('projects', p, 'budget_estimate', 'Budget ($)')}${fNum('projects', p, 'contingency_pct', 'Contingency (%)')}
    ${fSel('projects', p, 'impact', 'Impact', [[1, 'Low'], [2, 'Medium'], [3, 'High']], { type: 'int' })}${fSel('projects', p, 'effort', 'Effort', [[1, 'Small'], [2, 'Medium'], [3, 'Big']], { type: 'int' })}
  </div>
  ${p.status === 'waiting' ? fText('projects', p, 'waiting_on', 'Waiting on', { ph: 'Electrician to confirm date' }) : ''}
  ${fArea('projects', p, 'description', 'What "done" looks like', { ph: 'Walls in Lexicon Quarter, skirting refreshed, new hooks by the door' })}
  <div class="f"><span>Rooms</span><div class="chips">${db.all('spaces').sort(by('name')).map(s => `<button class="chip ${sps.has(s.id) ? 'on' : ''}" data-act="p-space" data-p="${p.id}" data-s="${s.id}">${esc(s.name)}</button>`).join('')}<a class="chip dash" href="#/house" style="text-decoration:none">+ Room</a></div></div>
  <div class="f"><span>Tags</span><div class="chips">${projectTags(p.id).map(t => `<button class="chip on" data-act="p-untag" data-p="${p.id}" data-t="${t.id}">${esc(t.name)} ×</button>`).join('')}
    <form data-submit="p-tag" data-p="${p.id}" style="display:inline-flex"><input class="in" name="tag" list="taglist" placeholder="Add tag" style="min-height:34px;padding:4px 12px;font-size:14px;border-radius:17px;width:140px"></form><datalist id="taglist">${db.all('tags').map(t => `<option value="${attr(t.name)}">`).join('')}</datalist></div></div>
  <div class="kv sec"><div><small>Spent</small><b class="mono">${money(st.spend) || '$0'}</b></div><div><small>Planned items</small><b class="mono">${money(st.planned) || '$0'}</b></div><div><small>Tasks</small><b class="mono">${st.done} of ${st.tasks}</b></div><div><small>Started</small><b>${p.started_at ? fmtDate(isoDay(p.started_at)) : 'Not yet'}</b></div></div>
  <div class="segs sec">${uploadBtn('cover', p.id, p.cover_asset_id ? 'Change cover photo' : 'Add cover photo')}${p.status !== 'archived' ? `<button class="btn sm" data-act="p-archive" data-id="${p.id}">Archive</button>` : `<button class="btn sm" data-act="p-unarchive" data-id="${p.id}">Restore</button>`}<button class="btn sm danger" data-act="del" data-t="projects" data-id="${p.id}" data-back="#/projects" data-l="Project deleted">${ico('trash', 16)}Delete</button></div>`;
};
ACT['p-space'] = el => { const { p, s } = el.dataset; const ex = db.find('project_spaces', l => l.project_id === p && l.space_id === s); if (ex) db.remove('project_spaces', ex.id); else db.upsertBy('project_spaces', l => l.project_id === p && l.space_id === s, { project_id: p, space_id: s }); };
SUBMIT['p-tag'] = (f, fd) => { const name = (fd.get('tag') || '').trim().toLowerCase(); if (!name) return; const tag = db.find('tags', t => t.name === name) || db.upsertBy('tags', t => t.name === name, { name }); const p = f.dataset.p; db.upsertBy('project_tags', l => l.project_id === p && l.tag_id === tag.id, { project_id: p, tag_id: tag.id }); };
ACT['p-untag'] = el => { const l = db.find('project_tags', l => l.project_id === el.dataset.p && l.tag_id === el.dataset.t); if (l) db.remove('project_tags', l.id); };
ACT['p-archive'] = el => { db.update('projects', el.dataset.id, { status: 'archived' }); toast('Archived', () => db.update('projects', el.dataset.id, { status: 'done' })); };
ACT['p-unarchive'] = el => db.update('projects', el.dataset.id, { status: 'done' });
ACT.del = el => { if (!confirm('Delete this? You can undo straight after.')) return; const { t, id, back, l } = el.dataset; softDelete(t, id, l); if (SHEET.el) closeSheet(); if (back) go(back); };

PTAB.tasks = p => {
  const tasks = projectTasks(p.id).sort(by(t => (t.sort ?? 0)));
  const groups = [['doing', 'Doing'], ['todo', 'To do'], ['waiting', 'Waiting']];
  const done = tasks.filter(t => t.status === 'done');
  return `<form data-submit="task-add" data-p="${p.id}" class="card pad" style="margin-bottom:8px">
    <div style="display:flex;gap:8px"><input class="in" name="title" placeholder="Add a task" autocomplete="off"><button class="btn pri sm" style="min-height:44px">Add</button></div>
    <div class="chips" style="margin-top:10px">${TASK_TYPES.map(([k, l], i) => `<label><input type="radio" name="type" value="${k}" class="sr" ${i === 1 ? 'checked' : ''}><span class="ty" style="cursor:pointer;height:30px;line-height:28px;min-width:60px">${l}</span></label>`).join('')}</div></form>
  ${groups.map(([k, l]) => { const list = tasks.filter(t => t.status === k); return list.length ? sec(l, `<div class="list">${list.map(t => taskRow(t, { showProject: false })).join('')}</div>`) : ''; }).join('')}
  ${!tasks.length ? '<p class="empty">No tasks yet. Add the steps above, or start a new project from a template.</p>' : ''}
  ${done.length ? sec(`Done <span class="mono">${done.length}</span>`, `<div class="list">${done.map(t => taskRow(t, { showProject: false })).join('')}</div>`) : ''}`;
};
SUBMIT['task-add'] = (f, fd) => { const title = (fd.get('title') || '').trim(); if (!title) return; const pid = f.dataset.p; const max = Math.max(0, ...projectTasks(pid).map(t => t.sort || 0)); const p = db.get('projects', pid); const sp = projectSpaces(pid)[0]; db.insert('tasks', { project_id: pid, title, type: fd.get('type') || 'diy', status: 'todo', sort: max + 1, space_id: sp ? sp.id : null }); };

PTAB.board = p => moodBoard({ project_id: p.id }, 'mb', p.id);
function moodBoard(scope, kind, id) {
  const els = db.all('moodboard_elements', e => scope.project_id ? e.project_id === scope.project_id : e.space_id === scope.space_id).sort(by(e => -(e.sort || 0)));
  const pal = scope.project_id ? paletteFor(scope.project_id) : [];
  VIEW_AFTER = root => setupDrop(root, kind, id);
  return `${pal.length ? `<div class="palette" title="Palette from pinned swatches, paints and photos">${pal.map(h => `<span style="background:${attr(h)}"></span>`).join('')}</div>` : ''}
  <div class="segs" style="margin-bottom:14px">${uploadBtn(kind, id, 'Photos', { multiple: true })}<button class="btn sm" data-act="mb-add" data-k="link" data-scope="${kind}" data-id="${id}">${ico('link', 16)}Link</button><button class="btn sm" data-act="mb-add" data-k="swatch" data-scope="${kind}" data-id="${id}">${ico('swatch', 16)}Colour</button><button class="btn sm" data-act="mb-add" data-k="note" data-scope="${kind}" data-id="${id}">${ico('note', 16)}Note</button></div>
  <div class="drop" data-drop>Drop or paste images and links here${'ontouchstart' in window ? '' : ' (Ctrl/Cmd+V)'}</div>
  ${els.length ? `<div class="mason">${els.map(mbTile).join('')}</div>` : '<p class="empty">Nothing here yet. Add photos from your camera roll, paste a Pinterest or store link, or add paint colours.</p>'}`;
}
function myReaction(type, id) { return db.find('reactions', r => r.target_type === type && r.target_id === id && r.user_id === S.user.id); }
function reactionsBar(type, id) {
  const rs = db.all('reactions', r => r.target_type === type && r.target_id === id);
  return S.members.map((m, i) => { const r = rs.find(x => x.user_id === m.user_id); const mine = m.user_id === S.user.id; const v = r ? r.value : null;
    return `<button class="rx ${v ? v : 'none'}" ${mine ? `data-act="react" data-type="${type}" data-id="${id}"` : 'disabled'} aria-label="${attr(m.display_name)}: ${v || 'no reaction'}"><span class="who" style="background:${personColour(m, i)}">${esc(initial(m))}</span>${v ? { love: 'Love', like: 'Like', no: 'No' }[v] : (mine ? 'React' : '·')}</button>`; }).join('');
}
ACT.react = el => { const { type, id } = el.dataset; const r = myReaction(type, id); const next = { null: 'love', love: 'like', like: 'no', no: null }[r ? r.value : 'null'];
  const any = db.findAny('reactions', x => x.target_type === type && x.target_id === id && x.user_id === S.user.id);
  if (!next) { if (any) db.remove('reactions', any.id); return; }
  db.upsertBy('reactions', x => x.target_type === type && x.target_id === id && x.user_id === S.user.id, { target_type: type, target_id: id, user_id: S.user.id, value: next }); };
function mbTile(e) {
  let inner = '';
  if (e.kind === 'image') inner = `<div class="im"><img data-asset="${e.asset_id}" data-thumb="1" alt="${attr(e.caption || '')}" loading="lazy"></div>`;
  else if (e.kind === 'swatch') { const f = e.finish_id ? db.get('finishes', e.finish_id) : null; inner = `<div class="sw-big" style="background:${attr(e.hex || f?.hex || '#ccc')}"></div><div class="bd" style="padding-bottom:0"><p class="serif" style="font-size:17px">${esc(f ? f.name : (e.body || e.hex || ''))}</p><p class="mono tiny muted">${esc(f ? [f.brand, lbl(SHEENS, f.sheen)].filter(Boolean).join(' · ') : (e.hex || ''))}</p></div>`; }
  else if (e.kind === 'note') inner = `<div class="note">${esc(e.body || '')}</div>`;
  else if (e.kind === 'link' || e.kind === 'product') inner = `<a class="lnk" href="${attr(e.url || '#')}" target="_blank" rel="noopener"><span class="lbl">${esc(retailerOf(e.url) || 'Link')}</span><b>${esc(e.link_title || domainOf(e.url))}</b><span class="tiny muted" style="display:flex;gap:4px;align-items:center;margin-top:6px">${ico('open', 14)}Open</span></a>`;
  const item = e.item_id ? db.get('items', e.item_id) : null;
  return `<div class="tile ${e.pinned ? 'pinned' : ''}">${inner}
    <button class="pin ${e.pinned ? 'on' : ''}" data-act="mb-pin" data-id="${e.id}" aria-label="${e.pinned ? 'Unpin' : 'Pin as chosen'}">${ico('pin', 16)}</button>
    <div class="bd">${e.caption ? `<p class="cap">${esc(e.caption)}</p>` : ''}${item ? `<a class="tiny" href="#/item/${item.id}">${esc(item.name)}</a>` : ''}
    <div class="rxs">${reactionsBar('moodboard_element', e.id)}<button class="iconbtn" style="width:30px;height:30px;margin-left:auto" data-act="mb-edit" data-id="${e.id}" aria-label="Edit">${ico('right', 16)}</button></div></div></div>`;
}
ACT['mb-pin'] = el => { const e = db.get('moodboard_elements', el.dataset.id); db.update('moodboard_elements', e.id, { pinned: !e.pinned }); };
ACT['mb-add'] = el => {
  const { k, scope, id } = el.dataset; const target = scope === 'mb' ? { project_id: id } : { space_id: id };
  const titles = { link: 'Add a link', swatch: 'Add a colour', note: 'Add a note' };
  openSheet(sheetHead(titles[k]) + `<form data-submit="mb-add" data-k="${k}" data-target='${attr(JSON.stringify(target))}'>
    ${k === 'link' ? `<label class="f"><span>Link (Pinterest, Instagram, a store, a blog)</span><input name="url" type="url" required placeholder="https://" data-autofocus="always" inputmode="url"></label><label class="f"><span>Title (optional)</span><input name="title" placeholder="Green tiles, herringbone"></label><p class="hint">Saved as a link card. To keep the picture itself, save it to your photos and add it with Photos.</p>` : ''}
    ${k === 'swatch' ? `${paintOpts().length ? `<label class="f"><span>From our paints</span><select name="finish_id"><option value="">Pick a colour below instead</option>${paintOpts().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>` : ''}<div class="grid2"><label class="f"><span>Colour</span><input type="color" name="hex" value="#a7b09a"></label><label class="f"><span>Name</span><input name="body" placeholder="Sage green"></label></div>` : ''}
    ${k === 'note' ? `<label class="f"><span>Note</span><textarea name="body" required data-autofocus="always" placeholder="Brass hardware, warm white light"></textarea></label>` : ''}
    <label class="f"><span>Caption (optional)</span><input name="caption"></label>
    <div class="acts"><button type="button" class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn pri">Add</button></div></form>`);
};
SUBMIT['mb-add'] = (f, fd) => {
  const k = f.dataset.k; const target = JSON.parse(f.dataset.target); const row = { ...target, kind: k, caption: fd.get('caption') || null, sort: Date.now() % 1e9 };
  if (k === 'link') { const u = (fd.get('url') || '').trim(); if (!isUrl(u)) { toast('That doesn\'t look like a link'); return; } row.url = u; row.link_title = fd.get('title') || null; }
  if (k === 'swatch') { row.finish_id = fd.get('finish_id') || null; const fin = row.finish_id && db.get('finishes', row.finish_id); row.hex = fin ? fin.hex : fd.get('hex'); row.body = fin ? null : fd.get('body') || null; }
  if (k === 'note') row.body = fd.get('body');
  db.insert('moodboard_elements', row); closeSheet();
};
ACT['mb-edit'] = el => {
  const id = el.dataset.id;
  openSheet(() => { const e = db.get('moodboard_elements', id); if (!e) return null;
    const items = e.project_id ? db.all('items', i => i.project_id === e.project_id).map(i => [i.id, i.name]) : [];
    return sheetHead('Mood board item') + `${e.kind === 'image' ? `<div class="im" style="margin-bottom:14px"><img data-asset="${e.asset_id}" alt="" style="max-height:40vh;margin:0 auto"></div>` : ''}
    ${fText('moodboard_elements', e, 'caption', 'Caption')}
    ${e.kind === 'link' ? fText('moodboard_elements', e, 'url', 'Link') + fText('moodboard_elements', e, 'link_title', 'Title') : ''}
    ${e.kind === 'note' ? fArea('moodboard_elements', e, 'body', 'Note') : ''}
    ${e.kind === 'swatch' ? `<div class="grid2"><label class="f"><span>Colour</span><input type="color" ${bind('moodboard_elements', e.id, 'hex')} value="${attr(e.hex || '#cccccc')}"></label>${fText('moodboard_elements', e, 'body', 'Name')}</div>` : ''}
    ${items.length ? fSel('moodboard_elements', e, 'item_id', 'This exact item', items) : ''}
    ${fSel('moodboard_elements', e, 'finish_id', 'This paint', paintOpts())}
    ${e.url ? `<p style="margin-bottom:12px"><a href="${attr(e.url)}" target="_blank" rel="noopener">Open source ${esc(domainOf(e.url))}</a></p>` : ''}
    <div class="segs">${fChk('moodboard_elements', e, 'pinned', 'Pinned as the chosen one')}</div>
    <div class="acts">${e.project_id && e.kind === 'image' ? `<button class="btn sm" data-act="mb-cover" data-id="${e.id}">Use as cover</button>` : ''}<button class="btn sm danger" data-act="del" data-t="moodboard_elements" data-id="${e.id}" data-l="Removed from board">${ico('trash', 16)}Remove</button></div>`; });
};
ACT['mb-cover'] = el => { const e = db.get('moodboard_elements', el.dataset.id); db.update('projects', e.project_id, { cover_asset_id: e.asset_id }); toast('Cover updated'); };
function setupDrop(root, kind, id) {
  const z = $('[data-drop]', root); if (!z) return;
  ['dragenter', 'dragover'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, () => z.classList.remove('over')));
  z.addEventListener('drop', e => { e.preventDefault(); ingest(e.dataTransfer, kind, id); });
}
async function ingest(dt, kind, id) {
  const files = Array.from(dt.files || []).filter(f => /^image\//.test(f.type));
  const target = kind === 'mb' ? { project_id: id } : { space_id: id };
  for (const f of files) { try { const a = await addImage(f); db.insert('moodboard_elements', { ...target, kind: 'image', asset_id: a.id, sort: Date.now() % 1e9 }); } catch (e) { toast(e.message); } }
  if (!files.length) { const txt = (dt.getData && (dt.getData('text/uri-list') || dt.getData('text/plain'))) || ''; const u = firstUrl(txt); if (u) db.insert('moodboard_elements', { ...target, kind: 'link', url: u, sort: Date.now() % 1e9 }); }
}
document.addEventListener('paste', e => {
  if (typing()) return; if (ROUTE.name === 'project' && ROUTE.params[1] === 'board') { e.preventDefault(); ingest(e.clipboardData, 'mb', ROUTE.params[0]); }
});

PTAB.shopping = p => {
  const items = db.all('items', i => i.project_id === p.id).sort(by('sort'));
  const groups = ITEM_STATUS.map(([k, l]) => [k, l, items.filter(i => i.status === k)]).filter(g => g[2].length);
  const planned = items.filter(i => i.status !== 'returned').reduce((s, i) => s + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0);
  return `<form data-submit="item-add" data-p="${p.id}" class="card pad" style="margin-bottom:8px"><div style="display:flex;gap:8px"><input class="in" name="name" placeholder="Add an item, or paste a product link" autocomplete="off"><button class="btn pri sm" style="min-height:44px">Add</button></div></form>
  ${planned ? `<p class="mono small muted" style="margin:8px 0">${items.length} items · ${money(planned)} planned</p>` : ''}
  ${groups.map(([k, l, list]) => sec(l, `<div class="list">${list.map(i => itemRow(i)).join('')}</div>`)).join('') || '<p class="empty">Nothing to buy yet.</p>'}`;
};
SUBMIT['item-add'] = (f, fd) => { const v = (fd.get('name') || '').trim(); if (!v) return; const pid = f.dataset.p; const u = firstUrl(v); const name = v.replace(u, '').trim() || (u ? (nameFromUrl(u) || retailerOf(u) + ' item') : v);
  const it = db.insert('items', { project_id: pid, name, qty: 1, status: 'considering', store: u ? retailerOf(u) : null, sort: Date.now() % 1e9 });
  if (u) db.insert('item_links', { item_id: it.id, url: u, retailer: retailerOf(u), is_primary: true, price_checked_on: today() });
  $('input', f).value = ''; if (u) go('#/item/' + it.id); };

PTAB.paint = p => {
  const jobs = db.all('paint_jobs', j => j.project_id === p.id);
  return `<div class="segs" style="margin-bottom:12px"><button class="btn pri sm" data-act="pj-new" data-p="${p.id}">${ico('plus', 16)}Paint job</button><a class="btn sm" href="#/paint">Paint chart</a></div>
  ${jobs.length ? `<div class="list">${jobs.map(pjRow).join('')}</div>` : '<p class="empty">No paint planned for this project. A paint job puts one paint on one surface (walls, ceiling, trim) and works out the litres.</p>'}`;
};
function pjRow(j) {
  const f = db.get('finishes', j.finish_id); const sp = j.space_id && db.get('spaces', j.space_id); const L = litresNeeded(j);
  return `<div class="row" data-act="pj-open" data-id="${j.id}" style="cursor:pointer"><span class="swa" style="background:${attr(f?.hex || '#ccc')};width:28px"></span>
  <div class="t"><b>${esc([sp && sp.name, lbl(SURFACES, j.surface)].filter(Boolean).join(' · '))}</b><small>${esc([f && [f.brand, f.name].filter(Boolean).join(' '), f && lbl(SHEENS, f.sheen), j.coats + ' coats'].filter(Boolean).join(' · '))}</small></div>
  <div class="r"><span class="mono small">${L ? fmtN(L, 1) + ' L' : ''}</span>${statusPill(j.status, PJ_STATUS)}</div></div>`;
}

PTAB.measure = p => {
  const ms = db.all('measurements', m => m.project_id === p.id).sort(by(m => (m.group_name || '~') + String(m.sort).padStart(4, '0')));
  const groups = [...new Set(ms.map(m => m.group_name || ''))];
  return `<div class="segs" style="margin-bottom:12px"><button class="btn pri sm" data-act="m-new" data-p="${p.id}">${ico('plus', 16)}Measurement</button><button class="btn sm" data-act="m-cutlist" data-p="${p.id}">${ico('ruler', 16)}Skirting cut list</button></div>
  ${groups.map(g => { const list = ms.filter(m => (m.group_name || '') === g); return sec(esc(g || 'Measurements'), list.map(m => mRow(m, { showSpace: true })).join('') + (/skirting|architrave|cut list/i.test(g) ? cutListBox(list) : '')); }).join('') || '<p class="empty">No measurements yet. Add the ones you need; leave the value blank and it goes on the To measure list.</p>'}`;
};
ACT['m-cutlist'] = el => { const pid = el.dataset.p; const sp = projectSpaces(pid)[0]; ['Wall 1', 'Wall 2', 'Wall 3', 'Wall 4'].forEach((l, i) => db.insert('measurements', { project_id: pid, space_id: sp ? sp.id : null, group_name: 'Skirting cut list', label: l, kind: 'length', unit: 'mm', qty: 1, sort: i })); db.insert('measurements', { project_id: pid, space_id: sp ? sp.id : null, group_name: 'Skirting cut list', label: 'Door opening 1', kind: 'width', unit: 'mm', qty: 1, sort: 9 }); };
function cutListBox(list) {
  const c = skirtingCalc(list); if (!c.walls) return `<p class="hint" style="margin-top:10px">Enter wall lengths (kind: Length) and door openings (kind: Width / opening) in millimetres.</p>`;
  return `<div class="calc" style="margin-top:12px"><p class="lbl">Skirting needed</p><p class="big">${c.lengths} × ${fmtN(c.stock / 1000, 1)} m</p>
  <table><tr><td>Walls</td><td>${fmtN(c.total)} mm</td></tr><tr><td>Less door openings</td><td>−${fmtN(c.open)} mm</td></tr><tr><td>Net run</td><td>${fmtN(c.net)} mm</td></tr><tr><td>Plus ${c.waste}% waste</td><td>${fmtN(c.need)} mm</td></tr></table>
  <p class="lbl" style="margin-top:12px">Cut list</p><table>${c.bins.map((b, i) => `<tr><td>Length ${i + 1}</td><td>${b.cuts.map(x => fmtN(x.mm)).join(' + ')} <span class="muted">(offcut ${fmtN(Math.max(0, b.left))})</span></td></tr>`).join('')}</table>
  <p class="tiny muted" style="margin-top:8px">Each wall is cut as one run; door openings reduce the total, so expect some spare. ${c.missing ? `<span class="warn">${c.missing} still to measure.</span>` : ''}</p>
  <div class="acts"><button class="btn sm" data-act="cut-shop" data-n="${c.lengths}" data-stock="${c.stock}" data-p="${list[0].project_id || ''}">Add ${c.lengths} lengths to shopping</button></div></div>`;
}
ACT['cut-shop'] = el => { const pid = el.dataset.p || null; const n = Number(el.dataset.n); const name = `Skirting board ${fmtN(Number(el.dataset.stock) / 1000, 1)} m`; const ex = db.find('items', i => i.project_id === pid && /^skirting board/i.test(i.name)); if (ex) db.update('items', ex.id, { name, qty: n, status: ex.status === 'considering' ? 'decided' : ex.status }); else db.insert('items', { project_id: pid, name, qty: n, unit: 'lengths', status: 'decided', store: 'Bunnings' }); toast(`${n} lengths on the shopping list`); };

/* ===== Task ===== */
VIEWS.task = id => {
  const t = db.get('tasks', id); if (!t) return VIEWS.notfound();
  const p = t.project_id && db.get('projects', t.project_id);
  const chk = db.all('checklist_items', c => c.task_id === id).sort(by('sort'));
  const deps = taskDeps(id); const prompts = nswPrompts(t);
  const items = db.all('items', i => i.task_id === id);
  const sibs = p ? projectTasks(p.id).filter(x => x.id !== id && !deps.some(d => d.depends_on_task_id === x.id)) : [];
  const html = `<a class="back" href="${p ? `#/project/${p.id}/tasks` : '#/projects'}">${ico('back', 16)}${esc(p ? p.title : 'Projects')}</a>
  <div style="display:flex;gap:12px;align-items:flex-start;margin-top:8px"><button class="chk ${t.status === 'done' ? 'on' : ''}" style="margin-top:12px" data-act="task-toggle" data-id="${t.id}" aria-label="Done">${t.status === 'done' ? ico('check', 16) : ''}</button><input class="ie title" ${bind('tasks', t.id, 'title')} value="${attr(t.title)}" aria-label="Task"></div>
  <div class="chips" style="margin:12px 0 16px">${TASK_TYPES.map(([k, l]) => `<button class="ty ${t.type === k ? 'on' : ''}" data-act="t-type" data-id="${t.id}" data-v="${k}">${l}</button>`).join('')}</div>
  ${prompts.map(x => `<div class="note-box">${x}</div>`).join('')}
  <div class="grid2" style="gap:0 16px">
    ${fSel('tasks', t, 'status', 'Status', TASK_STATUS, { blank: false })}
    <label class="f"><span>Who</span><select data-ch="t-who" data-id="${t.id}"><option value="">Anyone</option>${S.members.map(m => `<option value="${m.user_id}" ${t.assignee_user_id === m.user_id && !t.assignee_both ? 'selected' : ''}>${esc(m.display_name)}</option>`).join('')}${S.members.length > 1 ? `<option value="both" ${t.assignee_both ? 'selected' : ''}>Both</option>` : ''}</select></label>
    ${fDate('tasks', t, 'start_date', t.type === 'trade' ? 'Booked for' : 'Scheduled')}${fDate('tasks', t, 'end_date', 'Until')}
    ${t.type === 'trade' || t.start_time ? fTime('tasks', t, 'start_time', 'From') + fTime('tasks', t, 'end_time', 'To') : ''}
    ${fDate('tasks', t, 'due_date', 'Deadline')}${fSel('tasks', t, 'time_estimate', 'Time it takes', TIME_EST)}
    ${fNum('tasks', t, 'cost_estimate', 'Cost estimate ($)')}${fNum('tasks', t, 'cost_actual', 'Actual cost ($)')}
    ${fSel('tasks', t, 'space_id', 'Room', spaceOpts())}${fSel('tasks', t, 'project_id', 'Project', projectOpts(), { blank: 'Loose job' })}
  </div>
  ${t.status === 'waiting' ? fText('tasks', t, 'waiting_on', 'Waiting on', { ph: 'Tiles to arrive' }) : ''}
  ${fChk('tasks', t, 'is_milestone', 'Milestone (shows as a diamond on the timeline)')}
  ${t.type === 'admin' ? fText('tasks', t, 'reference_no', 'Reference number') : ''}
  ${fArea('tasks', t, 'notes', 'Notes')}
  ${sec('Checklist', `${chk.map(c => `<div class="row" style="min-height:48px"><button class="chk sq ${c.done ? 'on' : ''}" data-act="chk" data-id="${c.id}" aria-label="Tick">${c.done ? ico('check', 14) : ''}</button><input class="ie" ${bind('checklist_items', c.id, 'body')} value="${attr(c.body)}" style="${c.done ? 'text-decoration:line-through;color:var(--ink-3)' : ''}"><button class="iconbtn" data-act="chk-del" data-id="${c.id}" aria-label="Remove">${ico('close', 16)}</button></div>`).join('')}
    <form data-submit="chk-add" data-t="${t.id}" style="display:flex;gap:8px;margin-top:8px"><input class="in" name="body" placeholder="Add a step" autocomplete="off"><button class="btn sm">Add</button></form>`)}
  ${t.type === 'buy' || items.length ? sec('Things to buy', `<div class="list">${items.map(i => itemRow(i, { showStatus: true })).join('')}</div><form data-submit="titem-add" data-t="${t.id}" style="display:flex;gap:8px;margin-top:8px"><input class="in" name="name" placeholder="Item name or product link" autocomplete="off"><button class="btn sm">Add</button></form>`) : ''}
  ${p ? sec('Depends on', `${deps.map(d => { const o = db.get('tasks', d.depends_on_task_id); return o ? `<div class="row" style="min-height:48px"><div class="t"><b>${esc(o.title)}</b><small>${o.status === 'done' ? 'Done' : 'Not done yet'}</small></div><div class="r"><label class="tiny muted">wait <input class="mval" style="width:60px;min-height:34px" ${bind('task_dependencies', d.id, 'lag_days', 'int')} value="${d.lag_days || 0}" inputmode="numeric"> days</label><button class="iconbtn" data-act="dep-del" data-id="${d.id}" aria-label="Remove">${ico('close', 16)}</button></div></div>` : ''; }).join('')}
    ${sibs.length ? `<form data-submit="dep-add" data-t="${t.id}" style="display:flex;gap:8px;margin-top:8px"><select class="in sel" name="dep"><option value="">Choose a task that has to happen first</option>${sibs.map(x => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select><button class="btn sm">Add</button></form>` : ''}`) : ''}
  <div class="acts sec" style="justify-content:flex-start"><button class="btn sm danger" data-act="del" data-t="tasks" data-id="${t.id}" data-back="${p ? `#/project/${p.id}/tasks` : '#/projects'}" data-l="Task deleted">${ico('trash', 16)}Delete task</button></div>`;
  return { html, section: 'projects', narrow: true };
};
ACT['t-type'] = el => db.update('tasks', el.dataset.id, { type: el.dataset.v });
CHANGE['t-who'] = el => { const v = el.value; db.update('tasks', el.dataset.id, v === 'both' ? { assignee_both: true, assignee_user_id: null } : { assignee_both: false, assignee_user_id: v || null }); };
ACT.chk = el => { const c = db.get('checklist_items', el.dataset.id); db.update('checklist_items', c.id, { done: !c.done }); };
ACT['chk-del'] = el => db.remove('checklist_items', el.dataset.id);
SUBMIT['chk-add'] = (f, fd) => { const b = (fd.get('body') || '').trim(); if (!b) return; const n = db.all('checklist_items', c => c.task_id === f.dataset.t).length; db.insert('checklist_items', { task_id: f.dataset.t, body: b, sort: n }); };
SUBMIT['dep-add'] = (f, fd) => { const d = fd.get('dep'); if (!d) return; const t = f.dataset.t; db.upsertBy('task_dependencies', x => x.task_id === t && x.depends_on_task_id === d, { task_id: t, depends_on_task_id: d, lag_days: 0 }); };
ACT['dep-del'] = el => db.remove('task_dependencies', el.dataset.id);
SUBMIT['titem-add'] = (f, fd) => { const v = (fd.get('name') || '').trim(); if (!v) return; const t = db.get('tasks', f.dataset.t); const u = firstUrl(v); const it = db.insert('items', { project_id: t.project_id, task_id: t.id, name: v.replace(u, '').trim() || nameFromUrl(u) || retailerOf(u) + ' item', qty: 1, status: 'considering', store: u ? retailerOf(u) : null }); if (u) db.insert('item_links', { item_id: it.id, url: u, retailer: retailerOf(u), is_primary: true, price_checked_on: today() }); };

/* ===== Item ===== */
VIEWS.item = id => {
  const i = db.get('items', id); if (!i) return VIEWS.notfound();
  const p = i.project_id && db.get('projects', i.project_id); const links = db.all('item_links', l => l.item_id === id).sort(by(l => (l.is_primary ? 0 : 1) * 1000 + (l.sort || 0)));
  const stores = setting('stores', DEFAULT_SETTINGS().stores); const storeList = [...new Set([...stores, ...(i.store ? [i.store] : [])])];
  const fits = p ? db.all('measurements', m => m.project_id === p.id && m.group_name === 'Will it fit' && m.value != null) : [];
  const dim = { width: i.w_mm, depth: i.d_mm, height: i.h_mm };
  const html = `<a class="back" href="${p ? `#/project/${p.id}/shopping` : '#/shop'}">${ico('back', 16)}${esc(p ? p.title : 'Shop')}</a>
  <input class="ie title" style="margin-top:8px" ${bind('items', i.id, 'name')} value="${attr(i.name)}" aria-label="Item name">
  <div class="meta" style="margin:8px 0 16px">${statusPill(i.status === 'delivered' || i.status === 'installed' ? 'done' : i.status === 'ordered' ? 'in_progress' : 'planning', [[i.status === 'delivered' || i.status === 'installed' ? 'done' : i.status === 'ordered' ? 'in_progress' : 'planning', lbl(ITEM_STATUS, i.status)]])}${i.unit_price ? `<span class="mono">${money((Number(i.unit_price) || 0) * (Number(i.qty) || 1))}</span>` : ''}</div>
  ${links.length ? `<a class="btn pri" href="${attr(links[0].url)}" target="_blank" rel="noopener" style="margin-bottom:16px">${ico('open', 18)}Open in ${esc(links[0].retailer || retailerOf(links[0].url) || 'store')}</a>` : ''}
  ${sec('Where to buy it', `${links.map(l => `<div class="linkrow"><span class="fav">${esc((l.retailer || retailerOf(l.url) || '?').charAt(0))}</span><div class="t"><b>${esc(l.retailer || retailerOf(l.url))}${l.title ? ' · ' + esc(l.title) : ''}</b><small>${esc(domainOf(l.url))}${l.price_checked_on ? ' · checked ' + fmtDate(l.price_checked_on) : ''}</small></div>
    <input class="mval" style="width:96px;min-height:36px" ${bind('item_links', l.id, 'price', 'num')} value="${attr(l.price ?? '')}" placeholder="$" inputmode="decimal" aria-label="Price">
    <button class="iconbtn" data-act="link-primary" data-id="${l.id}" aria-label="Make main link" style="${l.is_primary ? 'color:var(--warn)' : ''}">${ico('star', 18)}</button><a class="iconbtn" href="${attr(l.url)}" target="_blank" rel="noopener" aria-label="Open">${ico('open', 18)}</a><button class="iconbtn" data-act="link-del" data-id="${l.id}" aria-label="Remove">${ico('close', 16)}</button></div>`).join('')}
    <form data-submit="link-add" data-i="${i.id}" class="grid2" style="margin-top:10px;grid-template-columns:1fr 110px auto;gap:8px"><input class="in" name="url" type="url" placeholder="Product link" inputmode="url"><input class="in mono" name="price" placeholder="Price" inputmode="decimal"><button class="btn sm" style="min-height:44px">Add</button></form>
    <p class="hint" style="margin-top:8px">The cheapest price becomes the item price unless you set it yourself. Star a link to make it the main one.</p>`)}
  ${sec('Details', `<div class="grid2" style="gap:0 16px">
    ${fSel('items', i, 'status', 'Status', ITEM_STATUS, { blank: false })}
    <label class="f"><span>Store</span><select ${bind('items', i.id, 'store')}><option value="">None</option>${storeList.map(s => `<option ${i.store === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
    ${fNum('items', i, 'unit_price', 'Price each ($)')}${fText('items', i, 'sku', 'Product code', { ph: 'Bunnings I/N' })}
    ${fNum('items', i, 'qty', 'Quantity')}${fText('items', i, 'unit', 'Unit', { ph: 'ea, m, L, box' })}
  </div><div class="grid3">${fNum('items', i, 'w_mm', 'Width mm', { int: true })}${fNum('items', i, 'd_mm', 'Depth mm', { int: true })}${fNum('items', i, 'h_mm', 'Height mm', { int: true })}</div>
  <div class="grid2" style="gap:0 16px">${fText('items', i, 'colour', 'Colour / finish')}${fSel('items', i, 'finish_id', 'Paint', paintOpts())}
    ${fDate('items', i, 'ordered_on', 'Ordered')}${fDate('items', i, 'expected_delivery', 'Expected delivery')}${fDate('items', i, 'delivered_on', 'Delivered / bought')}${fDate('items', i, 'warranty_until', 'Warranty until')}
    ${fSel('items', i, 'project_id', 'Project', projectOpts(), { blank: 'No project' })}</div>
  ${fArea('items', i, 'notes', 'Notes')}`)}
  ${fits.length && (i.w_mm || i.d_mm || i.h_mm) ? sec('Will it fit?', fits.map(m => { const d = dim[m.kind]; if (!d) return ''; const space = toMm(Number(m.value), m.unit); const gap = space - d; return `<div class="mrow"><div class="t"><b>${esc(m.label)}</b><small>Space ${fmtN(space)} mm · item ${fmtN(d)} mm</small></div><b class="mono ${gap < 10 ? 'warn' : ''}">${gap >= 0 ? fmtN(gap) + ' mm spare' : fmtN(-gap) + ' mm too big'}</b></div>`; }).join('')) : ''}
  ${sec('Photo', `${i.image_asset_id ? `<div class="thumbs" style="margin-bottom:10px"><img data-asset="${i.image_asset_id}" alt=""></div>` : ''}${uploadBtn('item-img', i.id, i.image_asset_id ? 'Change photo' : 'Add photo')}`)}
  <div class="acts sec" style="justify-content:flex-start"><button class="btn sm danger" data-act="del" data-t="items" data-id="${i.id}" data-back="${p ? `#/project/${p.id}/shopping` : '#/shop'}" data-l="Item deleted">${ico('trash', 16)}Delete item</button></div>`;
  return { html, section: 'shop', narrow: true };
};
SUBMIT['link-add'] = (f, fd) => { const u = (fd.get('url') || '').trim(); if (!isUrl(u)) { toast('Paste a full link starting with https://'); return; } const iid = f.dataset.i; const price = num(String(fd.get('price') || '').replace(/[$,]/g, ''));
  const first = !db.all('item_links', l => l.item_id === iid).length;
  db.insert('item_links', { item_id: iid, url: u, retailer: retailerOf(u), price, is_primary: first, price_checked_on: today(), sort: Date.now() % 1e6 });
  const it = db.get('items', iid); const patch = {}; if (!it.store) patch.store = retailerOf(u); if (price != null && (it.unit_price == null || price < it.unit_price)) patch.unit_price = price; if (Object.keys(patch).length) db.update('items', iid, patch); f.reset(); };
ACT['link-primary'] = el => { const l = db.get('item_links', el.dataset.id); db.all('item_links', x => x.item_id === l.item_id && x.is_primary && x.id !== l.id).forEach(x => db.update('item_links', x.id, { is_primary: false })); db.update('item_links', l.id, { is_primary: true }); const patch = { store: l.retailer || retailerOf(l.url) }; if (l.price != null) patch.unit_price = l.price; db.update('items', l.item_id, patch); };
ACT['link-del'] = el => softDelete('item_links', el.dataset.id, 'Link removed');

/* ===== Shop ===== */
VIEWS.shop = () => {
  const mode = viewPref('shopmode', 'all'); const inclConsider = viewPref('shopconsider', '0') === '1';
  const [sat, sun] = weekendDays();
  let items = db.all('items', i => i.status === 'decided' || (inclConsider && i.status === 'considering'));
  items = items.filter(i => { const p = i.project_id && db.get('projects', i.project_id); return !p || !['archived', 'done'].includes(p.status); });
  if (mode === 'week') { const soon = new Set(db.all('tasks', t => t.start_date && t.start_date <= sun && t.status !== 'done').map(t => t.project_id)); items = items.filter(i => soon.has(i.project_id)); }
  const stores = [...new Set(items.map(i => i.store || 'Anywhere'))].sort((a, b) => a === 'Anywhere' ? 1 : b === 'Anywhere' ? -1 : a.localeCompare(b));
  const total = items.reduce((s, i) => s + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0);
  const got = db.all('items', i => i.status === 'delivered' && i.delivered_on && i.delivered_on >= addDays(today(), -7));
  const html = ph('Shop', { label: `${items.length} to buy${total ? ' · ' + money(total) : ''}`, right: `<div class="seg"><button class="${mode === 'all' ? 'on' : ''}" data-act="shopmode" data-v="all">Everything</button><button class="${mode === 'week' ? 'on' : ''}" data-act="shopmode" data-v="week">This weekend</button></div>` }) +
    `<div class="chips" style="margin-bottom:8px"><button class="chip ${inclConsider ? 'on' : ''}" data-act="shopconsider">Include items still being considered</button></div>` +
    (stores.map(s => { const list = items.filter(i => (i.store || 'Anywhere') === s); const st = list.reduce((a, i) => a + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0); return sec(`${esc(s)} <span class="mono">${list.length}</span>`, `<div class="list">${list.map(i => itemRow(i, { cart: true, got: true, showStore: false, showProject: true })).join('')}</div>`, st ? `<span class="mono small muted">${money(st)}</span>` : ''); }).join('') || `<div class="card pad sec"><p class="h2s">Nothing to buy</p><p class="muted" style="margin-top:6px">Items marked <b>Decided, to buy</b> in any project show up here, grouped by store.</p></div>`) +
    (got.length ? sec('Got this week', `<div class="list">${got.map(i => itemRow(i, { showProject: true })).join('')}</div>`) : '');
  return { html };
};
ACT.shopmode = el => { setPref('shopmode', el.dataset.v); render(); };
ACT.shopconsider = () => { setPref('shopconsider', viewPref('shopconsider', '0') === '1' ? '0' : '1'); render(); };
