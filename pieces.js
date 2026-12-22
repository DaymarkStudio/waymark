/* Plans from pieces: add part of another drawing (PDF page or image) to a plan, place it, line it up, crop it.
   Whiteouts hide parts of a drawing. Both belong to the plan's latest version. */
const tr = (x, y) => [1, 0, 0, 1, x, y];
const baseScale = pl => { const T = (lastRev(pl) || {}).T || I; return Math.hypot(T[0], T[1]) || 1; };
const pieceScale = p => Math.hypot(p.T[0], p.T[1]);
function pieceCentre(p) { const pts = p.crop && p.crop.length > 2 ? p.crop : [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]]; const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
function savePieces(pl, fn) { const revs = pl.revs.slice(); const r = { ...revs[revs.length - 1] }; fn(r); revs[revs.length - 1] = r; put('plans', { ...pl, revs }); }

async function addPieceFlow(pl) {
  const f = await pickFile('application/pdf,.pdf,image/png,image/jpeg'); if (!f) return;
  const isPdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name); let piece;
  if (isPdf) {
    const r = await readPdf(f); if (!r) return; let page = 1;
    if (r.doc.numPages > 1) { const p = await pagePicker(r.doc, false, 'Which page has the part you need?'); if (!p) return; page = p[0].page; }
    const up = await uploadFile(f); if (!up) return; PDFC.docs.set(up.id, Promise.resolve(r.doc));
    const vp = (await r.doc.getPage(page)).getViewport({ scale: 1 }); piece = { asset: up.id, page, kind: 'pdf', w: vp.width, h: vp.height };
  } else {
    let bmp; try { bmp = await createImageBitmap(f); } catch (e) { toast('That image could not be read.'); return; }
    const up = await uploadFile(f); if (!up) return; IMGE.set(up.id, Promise.resolve({ page: null, img: true, w: bmp.width, h: bmp.height, bd: bmp, r: 1 })); piece = { asset: up.id, page: 0, kind: 'img', w: bmp.width, h: bmp.height };
  }
  const nm = await ask('Name this piece', [{ label: 'Piece name', value: f.name.replace(/\.(pdf|png|jpe?g)$/i, ''), ph: 'eg. East wing from the Level 1 drawing' }], 'Next: place it'); if (!nm) return;
  const ext = await planBounds(pl); const sc = isPdf ? baseScale(pl) : .5 * Math.max(ext[2], ext[3]) / Math.max(piece.w, piece.h);
  piece = { id: uid('pc'), name: nm[0] || 'Piece', file: f.name, at: now(), crop: null, ...piece, T: [sc, 0, 0, sc, ext[0] + ext[2] + 40, ext[1]] };
  startPiece(pl, piece, true);
  P.align = { mode: 'piece', plan: pl.id, rev: { ...P.piece.p, label: P.piece.p.name }, step: 0, old: [], neu: [] }; P.pv.fitted = null; renderPlanStage();
}
/* Arrange the drawing: every layer (the main drawing and each piece) can be selected on the plan.
   Pieces move, scale from a corner, rotate from the top handle, nudge with the arrow keys. Every layer has opacity and a place in the stack. */
const layerZ = (rv, x) => x === 'base' ? (rv.z ?? 0) : (x.z ?? (1 + (rv.pieces || []).indexOf(x)));
function stackOf(rv) { return [{ id: 'base', L: rv }, ...(rv.pieces || []).map(p => ({ id: p.id, L: p }))].sort((a, b) => layerZ(rv, a.id === 'base' ? 'base' : a.L) - layerZ(rv, b.id === 'base' ? 'base' : b.L)); }
function startPiece(pl, p, isNew, opts = {}) {
  P.sel = new Set(); P.mk = null; P.tool = 'select'; delete P.vrev[pl.id]; P.cmp = false;
  const rv = JSON.parse(JSON.stringify(lastRev(pl) || {})); rv.pieces = rv.pieces || [];
  let sel = null;
  if (p) { const cp = JSON.parse(JSON.stringify(p)); const i = rv.pieces.findIndex(x => x.id === cp.id); if (i >= 0) rv.pieces[i] = cp; else { cp.z = Math.max(0, ...stackOf(rv).map(s => layerZ(rv, s.id === 'base' ? 'base' : s.L))) + 1; rv.pieces.push(cp); } sel = cp; }
  P.piece = { plan: pl.id, rv, p: sel, isNew, mode: 'move', draft: [], combine: p && p.combine };
  P.pv.fitted = null; renderPlanStage();
  if (opts.crop && sel) { P.piece.mode = 'crop'; syncPlanLayers(); renderTb(); P.pv.draw(); }
}
function arrangePlan(pl) { const r = lastRev(pl) || {}; const top = (r.pieces || []).slice(-1)[0]; startPiece(pl, top || null, false); }
const cropL = pc => pc.p || pc.rv;
function pieceLayers(pl) {
  const pc = P.piece, rv = pc.rv;
  if (pc.mode === 'crop') { const L = cropL(pc); return [...stackOf(rv).filter(s => s.L !== L && !s.L.hidden).map(s => ({ rev: s.L, clip: s.L.crop, alpha: .5, tint: OLD_TINT })), { rev: L }]; }
  if (pc.p) return [...stackOf(rv).filter(s => !s.L.hidden && s.L !== pc.p).map(s => ({ rev: s.L, clip: s.L.crop, tint: OLD_TINT })), { rev: pc.p, clip: pc.p.crop, tint: NEW_TINT }];
  return stackOf(rv).filter(s => !s.L.hidden || s.L === pc.p).map(s => ({ rev: s.L, clip: s.L.crop, alpha: (s.L.op ?? 1) * (s.L.hidden ? .25 : 1) }));
}
const pcBox = p => [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]];
function pieceOverlay(pv) {
  const pc = P.piece, p = pc.p; let s = ''; pc.hd = null; if (!p) { if (pc.mode === 'crop') { if (pc.mode === 'crop') { if (pc.draft.length) { const pts = [...pc.draft, pc.cur].filter(Boolean).map(q => apply(cropL(pc).T || I, q[0], q[1])); s += `<polygon points="${pts.map(q => pv.sx(q[0]) + ',' + pv.sy(q[1])).join(' ')}" fill="color-mix(in srgb,var(--red) 8%,transparent)" stroke="var(--red)" stroke-width="2"/>` + pts.map(q => `<circle cx="${pv.sx(q[0])}" cy="${pv.sy(q[1])}" r="3.5" fill="var(--red)"/>`).join(''); } return s; } } return s; }
  const box = pcBox(p).map(q => apply(p.T, q[0], q[1])).map(q => [pv.sx(q[0]), pv.sy(q[1])]);
  s += `<polygon points="${box.map(q => q.join(',')).join(' ')}" fill="none" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  if (p.crop && pc.mode !== 'crop') s += `<polygon points="${p.crop.map(q => apply(p.T, q[0], q[1])).map(q => pv.sx(q[0]) + ',' + pv.sy(q[1])).join(' ')}" fill="none" stroke="var(--red)" stroke-width="2"/>`;
  if (pc.mode === 'crop') { if (pc.draft.length) { const pts = [...pc.draft, pc.cur].filter(Boolean).map(q => apply(cropL(pc).T || I, q[0], q[1])); s += `<polygon points="${pts.map(q => pv.sx(q[0]) + ',' + pv.sy(q[1])).join(' ')}" fill="color-mix(in srgb,var(--red) 8%,transparent)" stroke="var(--red)" stroke-width="2"/>` + pts.map(q => `<circle cx="${pv.sx(q[0])}" cy="${pv.sy(q[1])}" r="3.5" fill="var(--red)"/>`).join(''); } return s; }
  const mid = [(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2], cen = [(box[0][0] + box[2][0]) / 2, (box[0][1] + box[2][1]) / 2];
  const ux = mid[0] - cen[0], uy = mid[1] - cen[1], ul = Math.hypot(ux, uy) || 1; const rot = [mid[0] + ux / ul * 28, mid[1] + uy / ul * 28];
  pc.hd = { corners: box, rot, cen };
  s += `<line x1="${mid[0]}" y1="${mid[1]}" x2="${rot[0]}" y2="${rot[1]}" stroke="var(--red)" stroke-width="1.5"/><circle class="hrot" cx="${rot[0]}" cy="${rot[1]}" r="6" fill="#fff" stroke="var(--red)" stroke-width="1.5"/>`;
  s += box.map((q, i) => `<rect class="hsc h${i}" x="${q[0] - 5}" y="${q[1] - 5}" width="10" height="10" fill="#fff" stroke="var(--red)" stroke-width="1.5"/>`).join('');
  const c = apply(p.T, ...pieceCentre(p)); s += `<text x="${pv.sx(c[0])}" y="${pv.sy(c[1])}" text-anchor="middle" font-family="${MONO}" font-size="12" font-weight="700" fill="var(--red)" style="pointer-events:none">${esc(p.name.toUpperCase())}</text>`;
  return s;
}
const EYE = on => on ? '<svg viewBox="0 0 16 16" width="15" height="15"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>' : '<svg viewBox="0 0 16 16" width="15" height="15"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".4"/><path d="M2.5 13.5l11-11" stroke="currentColor" stroke-width="1.4"/></svg>';
/* Edit drawing is a mode: the left panel shows the layers, the bottom toolbar swaps to drawing tools, Done saves */
function pieceHint() {
  const pc = P.piece, p = pc.p;
  if (pc.mode === 'crop') return `<div class="alhint pchint"><b>Crop ${p ? esc(p.name) : 'the drawing'}</b><span class="why">Keep only the part you need. Everything outside your outline is hidden.</span>
    <ol><li class="now"><span class="no">1</span><span>Click around the part to keep, corner by corner. Double-click or press Enter to finish.</span></li></ol>
    <span class="btns"><button id="pc-cropok" class="pri">Finish crop</button>${cropL(pc).crop ? '<button id="pc-cropclr">Remove crop</button>' : ''}<button id="pc-back">Back</button></span></div>`;
  return `<div class="edtip">${p ? 'Drag to move · drag a corner to resize · drag the round handle to turn (Shift snaps) · arrow keys nudge' : 'Click a piece on the plan, or pick a layer on the left'}</div>`;
}
function editToolbar() {
  const pc = P.piece, p = pc.p;
  const B = (id, l, on = true, cls = '') => `<button id="${id}" class="${cls}" ${on ? '' : 'disabled'}>${l}</button>`;
  return `<span class="edlab">${pc.combine ? 'Joining' : 'Editing drawing'}</span><i class="sep"></i>${pc.combine ? '' : B('pc-add', '<span class="plus">+</span>Add piece')}${B('pc-crop', cropL(pc).crop ? 'Crop again' : 'Crop', true)}${B('pc-rot', 'Turn 90°', !!p)}${B('pc-align', 'Line up', !!p)}${pc.combine ? '' : B('pc-wo', 'White out')}<i class="sep"></i>${B('pc-cancel', 'Cancel')}${B('pc-done', 'Done', true, 'done')}`;
}
function editPanel() {
  const pc = P.piece, p = pc.p, pl = S.plans.get(pc.plan), rv = pc.rv;
  const st = stackOf(rv).slice().reverse().filter(s => !(s.id === 'base' && rv.removed)); const selId = p ? p.id : 'base'; const L = p || rv; const op = Math.round((L.op ?? 1) * 100);
  const pct = p ? Math.round(pieceScale(p) / baseScale(pl) * 100) : 100; const wo = (lastRev(pl).wo || []).length;
  return `<div class="edp"><div class="edh"><span class="lab">${pc.combine ? 'Joining onto ' + esc(pl.name) : 'Editing'}</span><h2>${esc(pc.combine && p ? p.name : pl.name)}</h2>
    <p>${pc.combine ? 'Drag it into place, or use Line up to match two points both drawings share. Its signs, zones and notes come across when you press Done.' : 'Build the drawing from pieces, fade or reorder them, and white out what you do not need. Your signs stay put.'}</p></div>
    <div class="edsec"><div class="lab">Layers <span>top to bottom</span></div>${st.map(s => { const nm = s.id === 'base' ? 'Main drawing' : s.L.name; return `<div class="lyr ${s.id === selId ? 'on' : ''}" data-ly="${s.id}">${s.id === 'base' ? `<button class="eye" data-eye="base" title="${s.L.hidden ? 'Show' : 'Hide'}">${EYE(!s.L.hidden)}</button>` : `<button class="eye" data-eye="${s.id}" title="${s.L.hidden ? 'Show' : 'Hide'}">${EYE(!s.L.hidden)}</button>`}<span class="nm">${esc(nm)}</span><span class="op">${Math.round((s.L.op ?? 1) * 100)}%</span>${s.id === 'base' && !(rv.pieces || []).length ? '' : `<button class="lrm" data-lrm="${s.id}" title="Remove this piece" aria-label="Remove ${esc(nm)}">×</button>`}</div>`; }).join('')}</div>
    ${L.kind === 'img' ? '' : `<div class="edsec ocsec" id="ocsec"><div class="lab">Drawing layers <span id="ocn"></span></div><div id="oclist"><p class="sm">Reading the PDF…</p></div></div>`}
    <div class="edsec"><div class="lab">${p ? esc(p.name) : 'Main drawing'}</div>
      <div class="pcrow"><span>Opacity</span><input type="range" id="pc-op" min="10" max="100" step="5" value="${op}"><span class="mono" id="pc-opv">${op}%</span></div>
      ${stackOf(rv).length > 1 ? `<div class="pcrow ord"><span>Order</span><button id="pc-front" title="Bring to front">Front</button><button id="pc-fwd" title="Bring forward">Up</button><button id="pc-bwd" title="Send backward">Down</button><button id="pc-back2" title="Send to back">Back</button></div>` : ''}
      ${p ? `<div class="pcrow"><span>Size</span><button id="pc-sm" title="Smaller">−</button><input id="pc-pct" class="mono" value="${pct}"><span>%</span><button id="pc-lg" title="Larger">+</button></div>${pc.combine ? '' : '<div class="pcrow"><button id="pc-rm" class="warn">Remove this piece</button></div>'}` : '<p class="sm">The main drawing stays put so your signs do. Fade it or hide it here, or add pieces around it.</p>'}
    </div>
    ${pc.combine ? '' : `<div class="edsec"><div class="lab">Whiteouts <span>${wo}</span></div>${wo ? '<div class="pcrow"><button id="pc-wou">Undo last</button><button id="pc-woc" class="warn">Clear all</button></div>' : '<p class="sm">Use White out in the toolbar to hide parts of the drawing.</p>'}</div>`}
  </div>`;
}
/* the architect's own CAD layers inside the PDF: turn off furniture, dimensions, hatching… */
async function ocGroups(L) { try { const doc = await getDoc(L.asset); const c = await doc.getOptionalContentConfig(); const g = c && c.getGroups(); return g ? Object.entries(g).map(([id, x]) => ({ id, name: x.name || 'Unnamed layer', vis: L.oc && id in L.oc ? !!L.oc[id] : x.visible !== false })) : []; } catch (e) { return []; } }
async function fillOc() {
  const pc = P.piece; const box = $('#oclist'); if (!pc || !box) return; const L = pc.p || pc.rv; const gs = await ocGroups(L); if (!$('#oclist') || P.piece !== pc || (pc.p || pc.rv) !== L) return;
  const n = $('#ocn'); if (n) n.textContent = gs.length ? gs.filter(g => g.vis).length + ' of ' + gs.length + ' on' : '';
  if (!gs.length) { box.innerHTML = '<p class="sm">This drawing has no layers of its own. To hide part of it, use White out.</p>'; return; }
  const q = (pc.ocq || '').toLowerCase(); const list = q ? gs.filter(g => g.name.toLowerCase().includes(q)) : gs;
  box.innerHTML = `<p class="sm">The layers from the architect’s PDF. Turn off what you don’t need, eg. furniture, dimensions or hatching.</p>
    <div class="octop">${gs.length > 8 ? `<input id="ocq" class="ed" placeholder="Find a layer" value="${esc(pc.ocq || '')}">` : ''}<button data-ocall="1">All on</button><button data-ocall="0">All off</button></div>
    <div class="oclist">${list.map(g => `<button class="ocr ${g.vis ? '' : 'off'}" data-oc="${esc(g.id)}" title="${g.vis ? 'Turn off' : 'Turn on'}">${EYE(g.vis)}<span>${esc(g.name)}</span></button>`).join('') || '<p class="sm">No layers match.</p>'}</div>`;
  const set = (ids, v) => { L.oc = { ...(L.oc || {}) }; ids.forEach(id => { L.oc[id] = v; }); syncPlanLayers(); P.pv.draw(); fillOc(); };
  $$('#oclist [data-oc]').forEach(b => b.onclick = () => { const g = gs.find(x => x.id === b.dataset.oc); if (g) set([g.id], !g.vis); });
  $$('#oclist [data-ocall]').forEach(b => b.onclick = () => set(list.map(g => g.id), b.dataset.ocall === '1'));
  const qi = $('#ocq'); if (qi) { qi.onkeydown = e => e.stopPropagation(); qi.oninput = () => { pc.ocq = qi.value; const at = qi.selectionStart; fillOc().then(() => { const q2 = $('#ocq'); if (q2) { q2.focus(); q2.setSelectionRange(at, at); } }); }; }
}
function reorderLayer(how) {
  const pc = P.piece, rv = pc.rv; const st = stackOf(rv); const key = pc.p ? pc.p.id : 'base'; const i = st.findIndex(s => s.id === key); if (i < 0) return;
  const [it] = st.splice(i, 1); const j = how === 'front' ? st.length : how === 'back' ? 0 : how === 'fwd' ? Math.min(st.length, i + 1) : Math.max(0, i - 1); st.splice(j, 0, it);
  st.forEach((s, k) => { s.L.z = k; }); rv.z = st.findIndex(s => s.id === 'base');
}
function bindPieceHint() {
  const pc = P.piece; if (!pc) return; const p = pc.p, pl = S.plans.get(pc.plan), rv = pc.rv; const redraw = () => { syncPlanLayers(); renderTb(); renderTree(); P.pv.draw(); };
  const scaleBy = k => { const c = apply(p.T, ...pieceCentre(p)); p.T = mul(mul(tr(c[0], c[1]), [k, 0, 0, k, 0, 0]), mul(tr(-c[0], -c[1]), p.T)); redraw(); };
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  $$('#tree [data-ly]').forEach(r => r.onclick = e => { if (e.target.closest('[data-eye]')) return; const id = r.dataset.ly; pc.p = id === 'base' ? null : rv.pieces.find(x => x.id === id); redraw(); });
  $$('#tree [data-lrm]').forEach(b => b.onclick = e => { e.stopPropagation(); if (b.dataset.lrm === 'base') { rv.removed = 1; rv.hidden = 1; pc.p = rv.pieces[0] || null; redraw(); toast('Main drawing removed. Your signs stay put. Cancel to bring it back.'); return; } const x = rv.pieces.find(q => q.id === b.dataset.lrm); if (!x) return; if (rv.removed && rv.pieces.length < 2) { toast('A plan needs at least one drawing. To remove it all, delete the plan.'); return; } rv.pieces = rv.pieces.filter(q => q !== x); if (pc.p === x) pc.p = null; redraw(); toast(x.name + ' removed. Cancel to bring it back.'); });
  fillOc();
  $$('#tree [data-eye]').forEach(b => b.onclick = e => { e.stopPropagation(); const x = b.dataset.eye === 'base' ? rv : rv.pieces.find(q => q.id === b.dataset.eye); if (x) { x.hidden = !x.hidden; redraw(); } });
  const opi = $('#pc-op'); if (opi) { opi.oninput = () => { const L = pc.p || rv; L.op = +opi.value / 100; $('#pc-opv').textContent = opi.value + '%'; syncPlanLayers(); P.pv.draw(); const r = $(`#tree [data-ly="${pc.p ? pc.p.id : 'base'}"] .op`); if (r) r.textContent = opi.value + '%'; }; opi.onkeydown = e => e.stopPropagation(); }
  on('pc-front', () => { reorderLayer('front'); redraw(); }); on('pc-fwd', () => { reorderLayer('fwd'); redraw(); }); on('pc-bwd', () => { reorderLayer('bwd'); redraw(); }); on('pc-back2', () => { reorderLayer('back'); redraw(); });
  const keep = () => { const pl2 = S.plans.get(pc.plan); savePieces(pl2, r => { r.pieces = rv.pieces; if (rv.op != null) r.op = rv.op; if (rv.z != null) r.z = rv.z; if (rv.oc) r.oc = rv.oc; r.hidden = rv.hidden || 0; r.removed = rv.removed || 0; r.crop = rv.crop || null; }); P.piece = null; return S.plans.get(pc.plan); };
  on('pc-add', () => { const cur = keep(); addPieceFlow(cur); });
  on('pc-wo', () => { keep(); P.sel = new Set(); setTool('wo'); renderPlanStage(); });
  on('pc-wou', () => { const pl2 = S.plans.get(pc.plan); savePieces(pl2, x => { x.wo = (x.wo || []).slice(0, -1); }); redraw(); });
  on('pc-woc', () => { const pl2 = S.plans.get(pc.plan); savePieces(pl2, x => { x.wo = []; }); toast('Whiteouts cleared.', () => undo()); redraw(); });
  if (p) {
    on('pc-sm', () => scaleBy(1 / 1.05)); on('pc-lg', () => scaleBy(1.05));
    const pi = $('#pc-pct'); if (pi) { pi.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') pi.blur(); }; pi.onchange = () => { const v = parseFloat(pi.value); if (v > 0) scaleBy(v / 100 * baseScale(pl) / pieceScale(p)); }; }
    on('pc-rot', () => { const c = pieceCentre(p); p.T = mul(p.T, mul(tr(c[0], c[1]), mul([0, 1, -1, 0, 0, 0], tr(-c[0], -c[1])))); redraw(); });
    on('pc-align', () => { P.align = { mode: 'piece', plan: pl.id, rev: { ...p, label: p.name }, step: 0, old: [], neu: [] }; P.pv.fitted = null; renderPlanStage(); });
    on('pc-rm', () => { rv.pieces = rv.pieces.filter(x => x !== p); pc.p = null; redraw(); });
  }
  on('pc-crop', () => { pc.mode = 'crop'; pc.draft = []; redraw(); });
  on('pc-cropok', finishCrop); on('pc-back', () => { pc.mode = 'move'; pc.draft = []; redraw(); });
  on('pc-cropclr', () => { cropL(pc).crop = null; pc.mode = 'move'; pc.draft = []; redraw(); });
  on('pc-done', () => {
    const pl2 = S.plans.get(pc.plan);
    const cp = pc.combine && rv.pieces.find(x => x.combine); if (cp) { const p = cp; const B = S.plans.get(p.combine); P.piece = null; const main = { ...p }; delete main.combine; if (B) finishCombine(pl2, B, main, rv); P.pv.fitted = null; renderPlanStage(); setTimeout(combineNext, 60); return; }
    savePieces(pl2, r => { r.pieces = rv.pieces; if (rv.op != null) r.op = rv.op; if (rv.z != null) r.z = rv.z; if (rv.oc) r.oc = rv.oc; r.hidden = rv.hidden || 0; r.removed = rv.removed || 0; r.crop = rv.crop || null; }); P.piece = null; toast(pl2.name + ' updated. Cmd+Z undoes it.'); P.pv.fitted = null; renderPlanStage();
  });
  on('pc-cancel', () => { if (pc.combine) { P.combine = null; toast('Combining stopped. Nothing changed.'); } P.piece = null; P.pv.fitted = null; renderPlanStage(); });
}
function finishCrop() { const pc = P.piece; if (pc.draft.length >= 3) { cropL(pc).crop = pc.draft.slice(); } pc.mode = 'move'; pc.draft = []; pc.cur = null; syncPlanLayers(); renderTb(); P.pv.draw(); }
const invT = T => { const d = T[0] * T[3] - T[1] * T[2]; return [T[3] / d, -T[1] / d, -T[2] / d, T[0] / d, (T[2] * T[5] - T[3] * T[4]) / d, (T[1] * T[4] - T[0] * T[5]) / d]; };
function hitLayer(rv, bp) {
  const st = stackOf(rv).slice().reverse();
  for (const s of st) { if (s.id === 'base' || s.L.hidden || (P.piece.combine && !s.L.combine)) continue; const q = apply(invT(s.L.T), bp[0], bp[1]); const poly = s.L.crop && s.L.crop.length > 2 ? s.L.crop : pcBox(s.L); if (inPoly(q[0], q[1], poly)) return s.L; }
  return null;
}
/* pointer handling while arranging; returns true when it used the event */
function piecePointer(kind, e, p, pv, stage) {
  const pc = P.piece; if (!pc || P.align) return false; const bp = [pv.bx(p[0]), pv.by(p[1])];
  if (kind === 'down') {
    if (pc.mode === 'crop') { e.preventDefault(); pc.draft.push(apply(invT(cropL(pc).T || I), bp[0], bp[1])); pv.draw(); return true; }
    const hd = pc.hd;
    if (hd && pc.p) {
      if (Math.hypot(p[0] - hd.rot[0], p[1] - hd.rot[1]) < 10) { e.preventDefault(); const c = [pv.bx(hd.cen[0]), pv.by(hd.cen[1])]; P.drag = { kind: 'piece', op: 'rot', c, a0: Math.atan2(bp[1] - c[1], bp[0] - c[0]), T0: pc.p.T.slice() }; stage.setPointerCapture(e.pointerId); return true; }
      const ci = hd.corners.findIndex(q => Math.abs(p[0] - q[0]) < 9 && Math.abs(p[1] - q[1]) < 9);
      if (ci >= 0) { e.preventDefault(); const o = hd.corners[(ci + 2) % 4]; const A = [pv.bx(o[0]), pv.by(o[1])]; P.drag = { kind: 'piece', op: 'sc', A, d0: Math.hypot(bp[0] - A[0], bp[1] - A[1]) || 1, T0: pc.p.T.slice() }; stage.setPointerCapture(e.pointerId); return true; }
    }
    const hit = hitLayer(pc.rv, bp);
    if (hit && hit !== pc.p) { pc.p = hit; syncPlanLayers(); renderTb(); pv.draw(); }
    if (!hit) { if (pc.combine) return false; if (pc.p) { pc.p = null; syncPlanLayers(); renderTb(); pv.draw(); } return false; }
    e.preventDefault(); P.drag = { kind: 'piece', op: 'mv', s: p, T0: pc.p.T.slice(), moved: false }; stage.setPointerCapture(e.pointerId); return true;
  }
  if (kind === 'move') {
    if (pc.mode === 'crop') { pc.cur = apply(invT(cropL(pc).T || I), bp[0], bp[1]); pv.draw(); return true; }
    const d = P.drag; if (!d || d.kind !== 'piece' || !pc.p) return false;
    if (d.op === 'rot') { let a = Math.atan2(bp[1] - d.c[1], bp[0] - d.c[0]) - d.a0; if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); const co = Math.cos(a), si = Math.sin(a); pc.p.T = mul(mul(tr(d.c[0], d.c[1]), [co, si, -si, co, 0, 0]), mul(tr(-d.c[0], -d.c[1]), d.T0)); }
    else if (d.op === 'sc') { const k = Math.max(.02, Math.hypot(bp[0] - d.A[0], bp[1] - d.A[1]) / d.d0); pc.p.T = mul(mul(tr(d.A[0], d.A[1]), [k, 0, 0, k, 0, 0]), mul(tr(-d.A[0], -d.A[1]), d.T0)); }
    else { const dx = (p[0] - d.s[0]) / pv.V.z, dy = (p[1] - d.s[1]) / pv.V.z; pc.p.T = mul(tr(dx, dy), d.T0); }
    pv.draw(); return true;
  }
  return false;
}
function pieceNudge(e) { const pc = P.piece; if (!pc || !pc.p || pc.mode !== 'move') return false; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return false; e.preventDefault(); const k = (e.shiftKey ? 10 : 1) / P.pv.V.z; pc.p.T = mul(tr(m[0] * k, m[1] * k), pc.p.T); P.pv.draw(); return true; }

/* whiteouts */
function addWhiteout(pts) { const pl = curPlan(); if (!pl || pts.length < 3) return; savePieces(pl, r => { r.wo = [...(r.wo || []), { id: uid('w'), pts, at: now() }]; }); toast('Whited out.', () => undo()); }
function piecesMenuItems(pl) {
  const r = lastRev(pl) || {}; const ps = r.pieces || [], wo = r.wo || [];
  return [
    { html: '<span class="gl"></span>Arrange the drawing<small>move, size, opacity, order</small>', act: () => arrangePlan(pl) },
    { html: '<span class="gl">+</span>Add a piece to ' + esc(pl.name) + '<small>PDF or image</small>', act: () => addPieceFlow(pl) },
    ...ps.map(p => ({ html: `<span class="gl"></span>${esc(p.name)}${p.hidden ? ' (hidden)' : ''}<small>piece ▸</small>`, act: () => setTimeout(() => pieceMenu(pl, p), 0) })),
    { html: '<span class="gl"></span>White out part of ' + esc(pl.name), act: () => { P.sel = new Set(); setTool('wo'); } },
    ...(wo.length ? [{ html: '<span class="gl"></span>Undo last whiteout<small>' + wo.length + '</small>', act: () => { savePieces(pl, x => { x.wo = (x.wo || []).slice(0, -1); }); renderPlanStage(); } }, { html: '<span class="gl"></span>Remove all whiteouts', danger: 1, act: () => { savePieces(pl, x => { x.wo = []; }); renderPlanStage(); } }] : [])
  ];
}
function pieceMenu(pl, p) {
  menuAt($('#plbox'), [{ h: p.name }, { html: '<span class="gl"></span>Move, size or crop', act: () => startPiece(pl, p, false) }, { html: '<span class="gl"></span>' + (p.hidden ? 'Show' : 'Hide'), act: () => { savePieces(pl, r => { r.pieces = r.pieces.map(x => x.id === p.id ? { ...x, hidden: !x.hidden } : x); }); renderPlanStage(); } }, { html: '<span class="gl"></span>Remove this piece', danger: 1, act: () => { savePieces(pl, r => { r.pieces = r.pieces.filter(x => x.id !== p.id); }); toast(p.name + ' removed.'); renderPlanStage(); } }], false, $('#stage'));
}
