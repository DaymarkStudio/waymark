/* Plans overlay: every plan as a card, with its pieces; rename, reorder, new versions, pieces, delete; combine plans into one */
const PO = { open: false, drag: null };
const PO_X = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
const PO_DOTS = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="3" cy="8" r="1.4" fill="currentColor"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/><circle cx="13" cy="8" r="1.4" fill="currentColor"/></svg>';

function openPlans() { PO.open = true; closeMenus(); renderPlansOv(); }
function closePlans() { PO.open = false; const el = $('#plov'); if (el) el.remove(); }
function plansOvEl() { let el = $('#plov'); if (!el) { el = document.createElement('div'); el.id = 'plov'; document.body.appendChild(el); el.addEventListener('pointerdown', e => { if (e.target === el) closePlans(); }); } return el; }

function renderPlansOv() {
  if (!PO.open) return; const el = plansOvEl(); const pls = plansSorted(); const cur = curPlan();
  const nS = id => liveSigns().filter(s => s.plan === id).length;
  const GRAB = '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3" r="1.3"/><circle cx="7" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="7" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="7" cy="13" r="1.3"/></g></svg>';
  el.innerHTML = `<div class="pobox" role="dialog" aria-label="Plans">
    <header class="pohead"><h2>Plans<sup>${pls.length}</sup></h2><span class="sp"></span><button class="btn pri" id="po-add">+ Add plans</button><button class="mx" id="po-x" aria-label="Close">${PO_X}</button></header>
    <p class="pohelp">Each plan is one floor or area. When the architect sends a new version, click <b>Update drawing</b>. Your signs stay where they are.</p>
    ${pls.length ? `<div class="polist">${pls.map(pl => { const r = lastRev(pl) || {}; const n = nS(pl.id); const nr = pl.revs.length;
      return `<div class="porow ${cur && cur.id === pl.id ? 'cur' : ''}" data-pl="${pl.id}" draggable="true">
        <span class="pograb" title="Drag to reorder">${GRAB}</span>
        <div class="pothumb"><canvas data-th="${pl.id}"></canvas></div>
        <div class="pobody"><b class="ponm">${esc(pl.name)}</b><span class="pometa">${n} ${n === 1 ? 'sign' : 'signs'} · ${esc(revName(r, nr - 1))}${revDate(r) ? ', ' + esc(revDate(r)) : ''}</span></div>
        <div class="poacts"><button class="btn sm" data-prev="${pl.id}">Update drawing</button><button class="btn sm" data-ped="${pl.id}">Edit drawing</button><button class="pomore" data-pm="${pl.id}" data-opener aria-label="More for ${esc(pl.name)}">${PO_DOTS}</button></div>
      </div>`; }).join('')}</div>` : `<div class="podrop"><p>No plans yet.</p><button class="btn pri" id="po-add2">Choose a plan PDF</button><span>or drop a PDF here</span></div>`}
    <footer class="pofoot"><span>Click a plan to open it.${pls.length > 1 ? ' Drag to reorder.' : ''} You can also drop a PDF here.</span>${pls.length > 1 ? '<button class="tlink mid" id="po-comb">Join plans together</button>' : ''}</footer></div>`;
  $('#po-x').onclick = closePlans;
  const addF = f => { closePlans(); uploadPlanFlow(f); };
  $('#po-add').onclick = () => addF(); const a2 = $('#po-add2'); if (a2) a2.onclick = () => addF();
  const bx = el.querySelector('.pobox'); bx.ondragover = e => { if (PO.drag) return; e.preventDefault(); bx.classList.add('fdrop'); }; bx.ondragleave = e => { if (!bx.contains(e.relatedTarget)) bx.classList.remove('fdrop'); };
  bx.ondrop = e => { if (PO.drag) return; e.preventDefault(); bx.classList.remove('fdrop'); const f = [...(e.dataTransfer.files || [])].find(x => /pdf/i.test(x.type) || /\.pdf$/i.test(x.name)); if (f) addF(f); };
  const cb = $('#po-comb'); if (cb) cb.onclick = combineDialog;
  el.querySelectorAll('.porow').forEach(c => {
    c.onclick = e => { if (e.target.closest('button')) return; openPlanId(c.dataset.pl); };
    c.ondragstart = e => { PO.drag = c.dataset.pl; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', c.dataset.pl); } catch (x) { } };
    c.ondragend = () => { PO.drag = null; c.classList.remove('dragging'); el.querySelectorAll('.porow').forEach(x => x.classList.remove('dropb', 'dropa')); };
    c.ondragover = e => { if (!PO.drag || PO.drag === c.dataset.pl) return; e.preventDefault(); const r = c.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; c.classList.toggle('dropa', after); c.classList.toggle('dropb', !after); };
    c.ondragleave = () => c.classList.remove('dropb', 'dropa');
    c.ondrop = e => { if (!PO.drag) return; e.preventDefault(); e.stopPropagation(); const r = c.getBoundingClientRect(); reorderPlan(PO.drag, c.dataset.pl, e.clientY > r.top + r.height / 2); };
  });
  const goPlan = (id, fn) => { S.plan = id; closePlans(); if (S.stage !== 'plan') setStage('plan'); else { P.pv && (P.pv.fitted = null); renderPlanStage(); } setTimeout(() => fn(S.plans.get(id)), 60); };
  el.querySelectorAll('[data-prev]').forEach(b => b.onclick = e => { e.stopPropagation(); goPlan(b.dataset.prev, revisionFlow); });
  el.querySelectorAll('[data-ped]').forEach(b => b.onclick = e => { e.stopPropagation(); goPlan(b.dataset.ped, arrangePlan); });
  el.querySelectorAll('[data-pm]').forEach(b => b.onclick = e => { e.stopPropagation(); planCardMenu(b, S.plans.get(b.dataset.pm)); });
  pls.forEach(pl => drawThumb(pl, el.querySelector(`canvas[data-th="${pl.id}"]`)));
}
function openPlanId(id) { S.plan = id; P.sel = new Set(); P.mk = null; P.zoneF = ''; closePlans(); if (S.stage !== 'plan') setStage('plan'); else { P.pv && (P.pv.fitted = null); renderPlanStage(); } }
async function drawThumb(pl, cv) {
  if (!cv || !pl) return; const box = cv.parentElement; const W = Math.max(200, box.clientWidth || 300), H = Math.max(120, box.clientHeight || 180); const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  try { const [x, y, w, h] = await planBounds(pl); const k = Math.min((W - 24) / w, (H - 24) / h) * dpr; const M0 = [k, 0, 0, k, (W * dpr - w * k) / 2 - x * k, (H * dpr - h * k) / 2 - y * k];
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); await drawPlanPieces(ctx, pl, M0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#e62626'; for (const s of liveSigns().filter(s => s.plan === pl.id)) { const p = apply(M0, s.x, s.y); ctx.beginPath(); ctx.arc(p[0], p[1], 2.5 * dpr, 0, 7); ctx.fill(); }
  } catch (e) { }
}
function reorderPlan(id, target, after) {
  if (!id || id === target) return; const list = plansSorted().map(p => p.id).filter(x => x !== id); let i = list.indexOf(target); if (after) i++; list.splice(i, 0, id);
  list.forEach((pid, k) => { const p = S.plans.get(pid); if (p && p.order !== k) put('plans', { ...p, order: k }); }); renderPlansOv(); if (S.stage === 'plan') renderPlanStage();
}
function planCardMenu(btn, pl) {
  /* same menu as the plan tab, plus Open and Duplicate (Vic, Dec 14) */
  if (!pl) return; const go = fn => { S.plan = pl.id; closePlans(); if (S.stage !== 'plan') setStage('plan'); setTimeout(fn, 60); };
  const it = planItems(pl, go); const del = it.pop(); it.pop();
  menuAt(btn, [it[0], { html: '<span class="gl"></span>Rename', act: async () => { await renamePlan(S.plans.get(pl.id)); renderPlansOv(); } }, { html: '<span class="gl"></span>Duplicate<small>drawing only</small>', act: () => { const c = JSON.parse(JSON.stringify(pl)); c.id = uid('l'); c.name = pl.name + ' copy'; c.created = now(); c.order = (pl.order || 0) + .5; put('plans', c); plansSorted().forEach((p, k) => { if (p.order !== k) put('plans', { ...p, order: k }); }); renderPlansOv(); toast(pl.name + ' duplicated, without its signs.', () => undo()); } }, { sep: 1 }, { ...del, act: async () => { await deletePlan(S.plans.get(pl.id)); renderPlansOv(); } }], false);
}
function pieceAct(k, pl, pid) {
  if (!pl) return; const p = ((lastRev(pl) || {}).pieces || []).find(x => x.id === pid); if (!p) return;
  if (k === 'move' || k === 'crop') { S.plan = pl.id; closePlans(); if (S.stage !== 'plan') setStage('plan'); setTimeout(() => { startPiece(pl, p, false); if (k === 'crop' && P.piece) { P.piece.mode = 'crop'; P.piece.draft = []; syncPlanLayers(); renderTb(); P.pv.draw(); } }, 60); return; }
  if (k === 'hide') { savePieces(pl, r => { r.pieces = r.pieces.map(x => x.id === pid ? { ...x, hidden: !x.hidden } : x); }); }
  if (k === 'rm') { savePieces(pl, r => { r.pieces = r.pieces.filter(x => x.id !== pid); }); toast(p.name + ' removed from ' + pl.name + '.', () => undo()); }
  renderPlansOv(); if (S.stage === 'plan') { P.pv && (P.pv.fitted = null); renderPlanStage(); }
}

/* ---------- combine ---------- */
function combineDialog() {
  const pls = plansSorted(); const cur = curPlan(); let base = cur ? cur.id : pls[0].id; const add = new Set();
  const { el } = modal(`<h2>Combine plans</h2><p>Pick the plan to keep, then tick the drawings to join onto it. You line each one up in turn. Their signs, zones and notes move across with them.</p><div id="cbody"></div><div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri" id="cgo" disabled>Next: line up</button></div>`, { wide: true });
  const draw = () => {
    const n = id => liveSigns().filter(s => s.plan === id).length;
    el.querySelector('#cbody').innerHTML = `<div class="lab">Keep</div><div class="cbl">${pls.map(p => `<label class="cbr"><input type="radio" name="cbase" value="${p.id}" ${p.id === base ? 'checked' : ''}><span>${esc(p.name)}</span><small>${n(p.id)} signs</small></label>`).join('')}</div>
      <div class="lab">Join onto it</div><div class="cbl">${pls.filter(p => p.id !== base).map(p => `<label class="cbr"><input type="checkbox" value="${p.id}" ${add.has(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span><small>${n(p.id)} signs</small></label>`).join('')}</div>`;
    el.querySelectorAll('input[name=cbase]').forEach(i => i.onchange = () => { base = i.value; add.delete(base); draw(); });
    el.querySelectorAll('input[type=checkbox]').forEach(i => i.onchange = () => { if (i.checked) add.add(i.value); else add.delete(i.value); el.querySelector('#cgo').disabled = !add.size; });
    el.querySelector('#cgo').disabled = !add.size;
  };
  draw();
  el.querySelector('#cgo').onclick = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; P.combine = { base, queue: [...add].sort((a, b) => plansSorted().findIndex(p => p.id === a) - plansSorted().findIndex(p => p.id === b)) }; closePlans(); S.plan = base; if (S.stage !== 'plan') setStage('plan'); setTimeout(combineNext, 80); };
}
async function combineNext() {
  const c = P.combine; if (!c) return; const A = S.plans.get(c.base); const id = c.queue.shift(); const B = id && S.plans.get(id);
  if (!A || !B) { P.combine = null; if (A) toast('Plans combined into ' + A.name + '.'); P.pv && (P.pv.fitted = null); renderPlanStage(); return; }
  const r = lastRev(B); const ext = await planBounds(A); const bb = await planBounds(B);
  const T = mul(tr(ext[0] + ext[2] + 40 - bb[0], ext[1] - bb[1]), r.T || I);
  const piece = { id: uid('pc'), name: B.name, file: r.file || '', at: now(), asset: r.asset, page: r.page, kind: r.kind || 'pdf', w: r.w, h: r.h, crop: null, T, combine: B.id };
  startPiece(A, piece, true);
}
function finishCombine(A, B, p) {
  p = { ...p }; delete p.combine;
  const r = lastRev(B); const M = mul(p.T, invT(r.T || I)); const mp = (q) => apply(M, q[0], q[1]);
  const main = p;
  const extra = (r.pieces || []).map(q => ({ ...q, id: uid('pc'), T: mul(M, q.T), name: q.name }));
  const wo = (r.wo || []).map(w => ({ ...w, id: uid('w'), pts: w.pts.map(mp) }));
  savePieces(S.plans.get(A.id), x => { x.pieces = [...(x.pieces || []), main, ...extra]; x.wo = [...(x.wo || []), ...wo]; });
  let n = 0;
  liveSigns().filter(s => s.plan === B.id).forEach(s => { const q = mp([s.x, s.y]); put('signs', { ...s, plan: A.id, x: q[0], y: q[1], hist: hist(s, 'Moved with ' + B.name + ' into ' + A.name) }); n++; });
  [...S.signs.values()].filter(s => s.del && s.plan === B.id).forEach(s => { const q = mp([s.x, s.y]); put('signs', { ...s, plan: A.id, x: q[0], y: q[1] }); });
  [...S.marks.values()].filter(m => m.level === B.id).forEach(m => { const o = { ...m, level: A.id }; if (m.pts) o.pts = m.pts.map(mp); if (m.pt) o.pt = mp(m.pt); if (m.rect) { const [x, y, w, h] = m.rect; o.pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(mp); delete o.rect; } put('marks', o); });
  delDoc('plans', B.id);
  toast(B.name + ' joined onto ' + A.name + (n ? ', with ' + n + ' sign' + (n > 1 ? 's' : '') : '') + '. Cmd+Z undoes it.');
}
