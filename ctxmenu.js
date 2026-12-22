/* WAYMARK right-click menus (Dec 13). One menu style for the whole system, using the same actions as the buttons.
   Signs (plan pins, plan list, Schedule, Review, Production), the empty plan, zones/notes/lines, sign types, phases.
   Text fields keep the browser's own menu so copy and paste still work there. */
(() => {
  const at = (x, y) => ({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }) });
  const open = (e, items) => { e.preventDefault(); menuAt(at(e.clientX, e.clientY), items); };
  const rr = () => { if (S.stage === 'plan' && typeof renderPlanStage === 'function') renderPlanStage(); else render(); };
  const gl = (g, t) => `<span class="gl">${g || ''}</span>${t}`;
  const sub = (e, h, list) => setTimeout(() => menuAt(at(e.clientX, e.clientY), [{ h }, ...list]), 0);
  const selOf = id => { const set = S.stage === 'plan' ? P.sel : PG.sel; return set && set.has(id) && set.size > 1 ? [...set].filter(x => S.signs.get(x)) : [id]; };
  const nm = ids => ids.length === 1 ? code(S.signs.get(ids[0])) : ids.length + ' signs';
  const dup = id => dupSign(id);
  function signMenu(e, id) {
    const s = S.signs.get(id); if (!s) return; const ids = selOf(id); const many = ids.length > 1;
    const flagged = ids.every(x => S.signs.get(x).f);
    open(e, [{ h: nm(ids) },
      ...(many ? [] : [{ html: gl('', 'Open card'), act: () => { P.sel = new Set([id]); P.spk = null; rr(); } }]),
      ...(S.stage !== 'plan' && !many ? [{ html: gl('↗', 'Show on plan'), act: () => showSignOnPlan(id) }] : []),
      { sep: 1 },
      { html: gl('', 'Set sign type…'), act: () => sub(e, 'Sign type', [...typesSorted().map(t => ({ html: `${tpillOf(t)}${esc(t.name)}`, on: ids.every(x => S.signs.get(x).t === t.letter), act: () => { const out = setType(ids, t.letter, ''); toast(nm(out.map(o => o.id)) + (out.length === 1 ? ' is' : ' are') + ' now ' + pluralName(t.name).toLowerCase() + '.', () => undo()); rr(); } })), { sep: 1 }, { html: gl('', 'No type (marked location)'), act: () => { setType(ids, '', ''); toast(nm(ids) + ' back to marked locations.', () => undo()); rr(); } }]) },
      { html: gl('', 'Set status…'), act: () => sub(e, 'Status', STAT.map(st => ({ html: `${sdot(st)}${esc(stLbl(st))}`, on: ids.every(x => (S.signs.get(x).st || 'Draft') === st), act: () => { ids.forEach(x => { const q = S.signs.get(x); if ((q.st || 'Draft') !== st) patchSign(x, { st }, 'Status: ' + stLbl(q.st || 'Draft') + ' → ' + stLbl(st)); }); rr(); } }))) },
      { html: gl('', 'Move to phase…'), act: () => sub(e, 'Phase', phaseMenuFor(ids).slice(1)) },
      { html: gl('', 'Code sits…'), act: () => sub(e, 'Code sits', [['top', 'Above the point'], ['right', 'Right of the point'], ['bottom', 'Below the point'], ['left', 'Left of the point']].map(([k, l]) => ({ html: gl(ids.every(i => ((S.signs.get(i) || {}).pp || 'top') === k) ? '✓' : '', l), act: () => setPP(ids, k) }))) },
      { html: gl('⚑', flagged ? 'Unflag' : 'Flag to resolve'), act: () => { ids.forEach(x => patchSign(x, { f: flagged ? 0 : 1 }, flagged ? 'Resolved' : 'Flagged to resolve')); rr(); } },
      { sep: 1 },
      ...(many || plansSorted().length < 2 ? [] : [{ html: gl('+', 'Same sign, on another plan…'), act: () => sub(e, 'Same sign on', otherPlanItems(S.signs.get(id), sameOnPlan(id))) }]),
      ...(many ? [] : [{ html: gl('+', 'Same sign, another spot'), act: () => { const n = addLinked(id); if (n) { P.sel = new Set([n.id]); toast(code(n) + ' added, same sign as ' + code(S.signs.get(id)) + '.', () => undo()); } rr(); } }]),
      { html: gl('', many ? 'Copy as new signs' : 'Copy as a new sign'), act: () => { const out = ids.map(dup); P.sel = new Set(out.map(o => o.id)); toast(nm(out.map(o => o.id)) + ' added as ' + (out.length === 1 ? 'a new sign' : 'new signs') + '.', () => undo()); rr(); } },
      { html: gl('', many ? 'Copy codes' : 'Copy code'), act: () => { try { navigator.clipboard.writeText(ids.map(x => code(S.signs.get(x))).join(', ')); toast('Copied.'); } catch (x) { } } },
      { sep: 1 },
      { html: gl('×', many ? 'Delete ' + ids.length + ' signs' : 'Delete'), danger: 1, act: () => delSigns(ids, rr) }]);
  }
  function typeMenu(e, L) {
    const t = typeOf(L); if (!t) return; const save = f => put('types', { ...typeOf(L), ...f });
    open(e, [{ h: t.letter + ' ' + pluralName(t.name) },
      { html: gl('', 'Open sign type'), act: () => { SYS.sel = t.id; TEDIT.alt = null; setStage('types'); } },
      { html: gl('', 'Select all its signs'), act: () => { const l = signsOf(L).map(s => s.id); if (S.stage === 'plan') P.sel = new Set(l.filter(id => S.signs.get(id).plan === S.plan)); else { PG.sel.clear(); l.forEach(id => PG.sel.add(id)); } rr(); } },
      { sep: 1 },
      { html: gl('', 'Rename…'), act: async () => { const v = await ask('Rename sign type', [{ label: 'Name', value: t.name }]); if (v && v[0]) { save({ name: v[0] }); rr(); } } },
      { html: gl('', 'Change colour…'), act: () => sub(e, 'Type colour', SWATCHES.filter(([c]) => c).map(([c, n]) => ({ html: `<span class="tp" style="${tpc(c)}">${esc(t.letter)}</span>${esc(n)}`, on: t.color === c, act: () => { save({ color: c }); rr(); } }))) },
      { html: gl('+', 'Add subtype'), act: () => { const id = uid('a'); save({ alts: [...(t.alts || []), { id, name: 'Subtype ' + ((t.alts || []).length + 1), parts: {}, ov: {}, specs: [] }] }); SYS.sel = t.id; TEDIT.alt = id; setStage('types'); } },
      { sep: 1 },
      { html: gl('×', 'Delete sign type…'), danger: 1, act: () => { SYS.sel = t.id; TEDIT.alt = null; setStage('types'); setTimeout(() => { const b = $('#tdel'); if (b) b.click(); }, 120); } }]);
  }
  function phaseMenu(e, id) {
    const L = phases(); const i = L.findIndex(p => p.id === id); const p = L[i]; if (!p) return;
    const mv = d => { const a = L.slice(); [a[i], a[i + d]] = [a[i + d], a[i]]; savePhases(a); toast(p.name + ' moved.', () => undo()); };
    open(e, [{ h: p.name },
      { html: gl('', 'Rename…'), act: () => { const it = $(`.phi[data-phi="${id}"]`); if (it) it.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); } },
      ...(i > 0 ? [{ html: gl('↑', 'Move up'), act: () => mv(-1) }] : []), ...(i < L.length - 1 ? [{ html: gl('↓', 'Move down'), act: () => mv(1) }] : []),
      ...(L.length > 1 ? [{ sep: 1 }, { html: gl('×', 'Remove phase'), danger: 1, act: () => { const b = $(`[data-phrm="${id}"]`); if (b) b.click(); } }] : [])]);
  }
  function markMenu(e, id) {
    const m = S.marks.get(id); if (!m) return; const kind = m.shape ? mkLabel(m) : m.kind === 'zone' ? 'Zone' : m.kind === 'note' ? 'Note' : m.kind === 'line' ? 'Line' : 'Shape';
    open(e, [{ h: kind + (m.name ? ': ' + m.name : '') },
      { html: gl('', 'Edit'), act: () => { P.sel = new Set(); P.mk = id; renderPlanStage(); } },
      ...(m.kind === 'zone' ? [{ html: gl('', 'Move its signs to phase…'), act: () => { const ids = liveSigns().filter(s => s.plan === m.level && inZone(s.x, s.y, m)).map(s => s.id); if (!ids.length) return toast('There are no signs in this zone yet.'); sub(e, 'Phase', phaseMenuFor(ids).slice(1)); } }] : []),
      ...(m.kind === 'zone' ? [{ html: gl('', 'Rename…'), act: async () => { const v = await ask('Rename zone', [{ label: 'Name', value: m.name || '' }]); if (v) { put('marks', { ...S.marks.get(id), name: v[0] }); renderPlanStage(); } } }] : []),
      { sep: 1 },
      { html: gl('×', 'Delete'), danger: 1, act: () => { const m0 = S.marks.get(id); delDoc('marks', id); if (P.mk === id) P.mk = null; renderPlanStage(); toast('Deleted.', () => { put('marks', m0); renderPlanStage(); }); } }]);
  }
  function planMenu(e, bp) {
    const pl = typeof curPlan === 'function' && curPlan(); if (!pl) return;
    open(e, [{ h: 'Plan' },
      { html: gl('+', 'Mark a location here'), act: () => { const s = newSign({ plan: pl.id, x: bp[0], y: bp[1], t: '', sp: takeSpot() }); P.sel = new Set([s.id]); renderPlanStage(); } },
      { html: gl('+', 'Add a note here'), act: () => { const m = { id: uid('m'), kind: 'note', level: pl.id, pt: bp, text: '', created: now() }; put('marks', m); P.mk = m.id; P.sel = new Set(); renderPlanStage(); setTimeout(() => { const f = $('#insp textarea[data-k]'); if (f) f.focus(); }, 60); } },
      { html: gl('', 'Draw a zone'), act: () => setTool('zone') },
      { sep: 1 },
      { html: gl('', 'Select all signs on this plan'), act: () => { P.sel = new Set(liveSigns().filter(s => s.plan === pl.id).map(s => s.id)); renderPlanStage(); } },
      { html: gl('', 'Fit the plan'), act: () => { const b = $('#zfit'); if (b) b.click(); } }]);
  }
  window.ctxPlan = planMenu; window.ctxSign = signMenu; window.ctxMark = markMenu;
  document.addEventListener('contextmenu', e => {
    if (S.client) return; const el = e.target; if (!el.closest) return;
    if (el.closest('input,textarea,[contenteditable],.menu,#modal')) return;
    const phi = el.closest('.phi[data-phi]'); if (phi) return phaseMenu(e, phi.dataset.phi);
    if (el.closest('#plist.ckl [data-row]')) return; /* the review list has its own menu (check.js) */
    const row = el.closest('.prw[data-id], #plist [data-row]'); if (row) return signMenu(e, row.dataset.id || row.dataset.row);
    const ty = el.closest('.prw.tyr[data-ty], .pgh[data-drop], .tlist button[data-type], #plist .lsec[data-drop] .lg');
    if (ty) { const L = ty.dataset.ty || ty.dataset.drop || (ty.closest('[data-drop]') || {}).dataset?.drop || ((S.types.get(ty.dataset.type) || {}).letter); if (L) return typeMenu(e, L); }
    /* the plan itself is handled in planui.js, where the drawing's coordinates are known */
  });
})();
