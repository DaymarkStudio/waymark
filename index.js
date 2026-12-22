/* Stage 3: Index. Every sign in one list, with the counts, and what still needs resolving */
const IX = { f: 'all', q: '', plan: '', status: '', type: '', sel: new Set() };

const planOpts = () => plansSorted().flatMap(p => [[p.id, p.name], ...((p.revs || []).length > 1 ? p.revs.map((r, i) => [p.id + '@' + i, p.name + ' · ' + revName(r, i) + (i === p.revs.length - 1 ? ' (latest)' : '')]) : [])]);
/* a version filter shows the signs that were on that plan while that version was current */
function onPlanVer(s) { if (!IX.plan) return true; const [pid, vi] = IX.plan.split('@'); if (s.plan !== pid) return false; if (vi == null) return true; const pl = S.plans.get(pid); const nx = pl && pl.revs[+vi + 1]; return !nx || (s.created || 0) < nx.at; }
function renderIndex() {
  const main = $('#main'); const all = liveSigns();
  const n = { all: all.length, typed: all.filter(s => s.t).length, un: all.filter(s => !s.t).length, bad: all.filter(bad).length, qty: all.filter(s => s.t).reduce((a, s) => a + (s.qty || 1), 0) };
  const st = STAT.map(x => [x, all.filter(s => s.t && s.st === x).length]);
  const q = IX.q.toLowerCase();
  const keep = s => (IX.f === 'all' || (IX.f === 'bad' && bad(s)) || (IX.f === 'un' && !s.t)) && onPlanVer(s) && (!IX.status || s.st === IX.status) && (!IX.type || s.t === IX.type) && (!q || [code(s), s.what, s.copy, s.copyB, s.note, (typeOf(s.t) || {}).name, planName(s.plan), (zoneOf(s) || {}).name].join(' ').toLowerCase().includes(q));
  const groups = [['', 'Unassigned', ''], ...typesSorted().map(t => [t.letter, pluralName(t.name), t.letter])];
  const head = `<div class="irow ihead"><span></span><span>Sign</span><span>Copy</span><span></span><span>Plan · zone</span><span class="r">Height AFFL</span><span class="r">Qty</span><span>Status</span></div>`;
  let body = '';
  for (const [L, name, pill] of groups) {
    const list = all.filter(s => (s.t || '') === L && keep(s)).sort(byCode); if (!list.length) continue;
    const t = typeOf(L);
    const nb = list.filter(bad).length; const ck = 'ix:' + (L || '_'); body += `<section class="isec prsec${LCOLL.has(ck) ? ' coll' : ''}"><div class="grp" data-gk="${ck}">${GCHEV}<span>${esc(name)}</span><small class="cl">${list.length} ${L ? (list.length === 1 ? 'sign' : 'signs') : (list.length === 1 ? 'location' : 'locations')}${nb ? ' · ' + flagMark(nb + ' to resolve') : ''}</small><span class="tacts">${t ? `<button data-sys="${t.id}">Spec in System</button>` : ''}</span></div>${list.map(irow).join('')}</section>`;
  }
  const chip = (k, l, c) => `<button class="${IX.f === k ? 'on' : ''}" data-f="${k}">${l} <span class="n">${c}</span></button>`;
  const sel = (k, label, opts) => { const cur = opts.find(o => o[0] === IX[k]); return `<button class="fsel ${IX[k] ? 'on' : ''}" data-sel="${k}" data-opener>${esc(cur ? cur[1] : label)}<span class="cv"><svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></span></button>`; };
  const shownIds = []; for (const [L] of groups) all.filter(s => (s.t || '') === L && keep(s)).sort(byCode).forEach(s => shownIds.push(s.id)); for (const id of [...IX.sel]) if (!shownIds.includes(id)) IX.sel.delete(id); IX.order = shownIds;
  main.innerHTML = `<div class="page"><div class="pwrap ixwrap ${IX.sel.size ? 'picking' : ''}">
    ${bigHead('Index', 'Every location and sign as a line item: what it says, where it goes, and what is left to resolve.')}
    <div class="xtop ixtop"><label class="isearch"><input id="iq" placeholder="Search names, copy, codes, notes" value="${esc(IX.q)}"></label></div>
    <div class="phbar">${chip('all', 'Everything', n.all)}${chip('bad', 'To resolve', n.bad)}${chip('un', 'Unassigned', n.un)}
      <span class="sels">${sel('type', 'All types', typesSorted().map(t => [t.letter, t.letter + ' ' + t.name]))}${sel('plan', 'All plans', planOpts())}${sel('status', 'All statuses', STAT.map(s => [s, stLbl(s)]))}</span></div>
    <div id="ilist">${body || `<div class="sheet-empty"><h3>${all.length ? 'Nothing matches' : 'No signs yet'}</h3><p>${all.length ? 'Try clearing a filter.' : 'Mark locations on the plan and they show up here.'}</p></div>`}</div>
    <div class="pbulk" ${IX.sel.size ? '' : 'hidden'}><span>${IX.sel.size} selected</span><button id="ibty" data-opener>Assign a type <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button id="ibst" data-opener>Set status <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button id="ibph" data-opener>Move to phase <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button id="ibplan">Show on plan</button><button id="ibdel" class="del">Delete</button><button id="ibclr" class="bx" aria-label="Clear selection" title="Clear selection"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button></div>
  </div></div>`;
  bindIndex();
}
function irow(s) {
  const t = typeOf(s.t), z = zoneOf(s), is = issues(s), alt = altOf(s);
  return `<div class="irow row ${bad(s) ? 'bad' : ''} ${IX.sel.has(s.id) ? 'sel' : ''}" data-row="${s.id}"><span class="ic"><button class="ck ${IX.sel.has(s.id) ? 'on' : ''}" aria-label="Select ${esc(code(s))}"></button>${ico(s.icon)}</span><span class="cd">${esc(code(s))}</span>
    <span class="cp"><input class="icopy iwhat" data-what="${s.id}" value="${esc(s.what || '')}" placeholder="What it is"><input class="icopy icp" data-copy="${s.id}" value="${esc(s.what || '') + ' ' + (s.copy || '')}" placeholder="${s.nc ? 'No copy required' : 'Copy'}" ${s.nc ? 'disabled' : ''}>${is.length ? flagMark(is.join(' · ')) : alt ? `<em class="soft">${esc(alt.name)}</em>` : ''}</span>
    <span class="ar">${arr(s.dir)}</span><span class="pz"><span>${esc(planName(s.plan))}${z ? ' · ' + esc(z.name) : ''}</span>${toPlan(s.id)}</span><span class="r mono" title="Height above finished floor level (AFFL)">${s.h ? hTxt(s) : '—'}</span><span class="r mono" title="Quantity">×${s.qty || 1}</span>
    <span><button class="stb" data-st="${s.id}" data-opener>${sdot(s.st)}${esc(stLbl(s.st))}</button></span></div>`;
}
function bindIndex() {
  const m = $('#main');
  $$('[data-f]', m).forEach(b => b.onclick = () => { IX.f = b.dataset.f; renderIndex(); });
  $$('[data-sel]', m).forEach(b => b.onclick = () => { const k = b.dataset.sel; const opts = k === 'type' ? typesSorted().map(t => [t.letter, t.letter + ' ' + t.name]) : k === 'plan' ? planOpts() : STAT.map(s => [s, stLbl(s)]); menuAt(b, [{ html: '<span class="gl"></span>' + { type: 'All types', plan: 'All plans', status: 'All statuses' }[k], on: !IX[k], act: () => { IX[k] = ''; renderIndex(); } }, { sep: 1 }, ...opts.map(([v, l]) => ({ html: v.includes('@') ? `<span class="gl"></span><span class="subv">${esc(l.split(' · ').slice(1).join(' · '))}</span>` : `<span class="gl"></span>${esc(l)}`, on: IX[k] === v, act: () => { IX[k] = v; renderIndex(); } }))]); });
  const iq = $('#iq'); iq.oninput = () => { IX.q = iq.value; const pos = iq.selectionStart; renderIndex(); const n = $('#iq'); n.focus(); n.setSelectionRange(pos, pos); };
  iq.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { IX.q = ''; renderIndex(); } };
  $$('[data-what]', m).forEach(i => { i.onclick = e => e.stopPropagation(); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { i.blur(); const rows = $$('[data-what]'); const n = rows[rows.indexOf(i) + 1]; if (n) n.focus(); } if (e.key === 'Escape') { i.value = S.signs.get(i.dataset.what).what || ''; i.blur(); } }; i.onchange = () => { const s = S.signs.get(i.dataset.what); patchSign(s.id, { what: i.value.trim() }, 'What it is: ' + (i.value.trim() || 'cleared')); saved(); }; });
  $$('[data-copy]', m).forEach(i => { i.onclick = e => e.stopPropagation(); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { i.blur(); const rows = $$('[data-copy]'); const n = rows[rows.indexOf(i) + 1]; if (n) n.focus(); } if (e.key === 'Escape') { i.value = S.signs.get(i.dataset.copy).copy || ''; i.blur(); } }; i.onchange = () => { const s = S.signs.get(i.dataset.copy); patchSign(s.id, { copy: i.value.trim() }, 'Copy: ' + (i.value.trim() || 'cleared')); saved(); }; });
  $$('[data-st]', m).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.st); menuAt(b, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, on: s.st === st, act: () => { patchSign(s.id, { st }, 'Status: ' + s.st + ' → ' + st); } }))]); });
  $$('[data-sys]', m).forEach(b => b.onclick = e => { e.stopPropagation(); SYS.sel = b.dataset.sys; setStage('system'); });
  bindRowSelect(m, IX.sel, IX.order || [], renderIndex, showSignOnPlan);
  if (IX.sel.size) { const ids = () => [...IX.sel];
    $('#ibst').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, act: () => { ids().forEach(id => { const s = S.signs.get(id); if (s && s.t && s.st !== st) patchSign(id, { st }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(st)); }); IX.sel.clear(); renderIndex(); } }))], true); };
    $('#ibph').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, phaseItems(ph => { movePhase(ids(), ph); IX.sel.clear(); renderIndex(); }, null), true); };
    $('#ibty').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, typeItems(null, (L, a) => { applyType(ids(), L, a); IX.sel.clear(); renderIndex(); }), true); };
    $('#ibplan').onclick = () => showSignsOnPlan(ids());
    $('#ibdel').onclick = () => { const d = ids(); IX.sel.clear(); delSigns(d, renderIndex); };
    $('#ibclr').onclick = () => { IX.sel.clear(); renderIndex(); }; }
}

