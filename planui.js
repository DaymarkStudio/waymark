/* Stage 1: Plan. Legend on the left, the drawing everywhere else, details drawer on the right */
const artDone = s => s.st === 'Artworked' || s.st === 'Issued' || s.st === 'Complete';
const P = { vrev: {}, cmp: false, pv: null, sel: new Set(), mk: null, tool: 'select', armed: '', hover: null, onlyBad: false, zoneF: '', drag: null, glow: {}, settle: {}, ghost: null, draft: null, align: null, space: false, lastDel: null, viewFor: null };
const DRAW_TOOLS = ['zone', 'area', 'note', 'line'];
const MK_LABEL = { zone: 'Zone', area: 'Shading', note: 'Note', line: 'Line' };
/* Dec 21 (Vic): rectangles and circles. They are 'area' marks with shape set, so colour, fill, exports and undo all work as for shading */
const mkLabel = m => m.shape === 'rect' ? 'Rectangle' : m.shape === 'ellipse' ? 'Circle' : MK_LABEL[m.kind];
const ELL_N = 48;
const shapePts = (sh, a, b) => { const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]; if (sh === 'rect') return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2; return Array.from({ length: ELL_N }, (_, i) => [cx + rx * Math.cos(i / ELL_N * 2 * Math.PI), cy + ry * Math.sin(i / ELL_N * 2 * Math.PI)]); };
const sqEnd = (a, b, on) => { if (!on) return b; const s = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); return [a[0] + Math.sign(b[0] - a[0] || 1) * s, a[1] + Math.sign(b[1] - a[1] || 1) * s]; };
const bboxOf = pts => { const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

function renderPlanStage() {
  const main = $('#main');
  if (!main.querySelector('#stage')) {
    if (P.pv) { P.pv.destroy(); P.pv = null; }
    main.innerHTML = `<section class="stage" id="stage" data-tool="select">
        <div class="float" id="tb"></div>
        <div class="float" id="zoompill"><button id="zout" aria-label="Zoom out" title="Zoom out">[−]</button><span class="pct" id="zv">100%</span><button id="zin" aria-label="Zoom in" title="Zoom in">[+]</button><button id="zfit" title="Fit the plan (F)">Fit</button><button id="zrot" title="Turn the view a quarter turn (R). Shift-click turns it back." aria-label="Turn the view"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12.6 1.8v3.1H9.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><span class="div"></span><label id="zfade" title="Fade the drawing so signs stand out (D)"><span>Plan</span><input type="range" id="zfr" min="5" max="100" step="1" value="75" aria-label="Drawing opacity"><i id="zfv">75%</i></label><span class="div"></span><button id="mkon" class="on" title="Show or hide the sign markers. Zones and drawings stay (M)"><i></i>Markers</button><button id="fonly" title="Only show flagged signs"><i></i>Flagged</button><button id="aonly" title="Show which signs have artwork done: green = Artworked or Complete, white = not yet"><i></i>Artworked</button></div>
        <div class="float" id="plist"><div class="lh"><div class="ltabs" role="tablist"><button class="ltab on" data-lt="signs" role="tab">Signs<sup id="lcount"></sup></button><button class="ltab" data-lt="zones" role="tab" title="Zones, notes and drawings">Layers<sup id="lzcount"></sup></button></div><button class="lcoll" id="plcoll" hidden>Collapse all</button><button class="x" id="plx" title="Hide the list (I)">×</button></div><div class="chips" id="chips"></div><div class="tree" id="tree"></div><div class="rfoot" id="rfoot"></div></div>
        <div class="float" id="plbar"><div class="pltabs" id="pltabs"></div><button class="plbox" id="plbox" data-opener hidden><b id="plname">No plan yet</b></button><button class="vbox" id="vbox" data-opener title="Revisions of this drawing" hidden></button><button class="vback" id="vback" hidden>Back to latest</button></div>
        <div class="empty-plan" id="eplan" hidden></div>
        <div class="float" id="hint"></div><div class="float" id="vmode" hidden></div>
        <aside class="float" id="insp"></aside>
      </section>`;
    P.pv = new PlanView($('#stage'), pv => planOverlay(pv));
    bindPlanStage();
  }
  syncPlanLayers(); renderTree(); renderTb(); renderInsp(); setInsets(); P.pv.draw();
}
/* the plan fits in the space the floating panels leave free */
const reRender = () => (S.stage === 'plan' && !S.client) ? renderPlanStage() : render();
function setInsets() { if (!P.pv) return; const st = $('#stage'); const L = P.listOn !== false && !!curPlan(); st.classList.toggle('lon', L); const R = $('#insp') && $('#insp').classList.contains('open'); P.pv.inset = { l: L ? 452 : 16, r: R ? 452 : 16, t: 68, b: 68 }; }
P.listOn = localStorage.getItem('wm-list') !== '0';
function toggleList(on) { P.listOn = on == null ? !P.listOn : on; try { localStorage.setItem('wm-list', P.listOn ? '1' : '0'); } catch (e) { } setInsets(); renderTb(); }
/* turn the view: quarter turns, remembered per plan in this browser. Signs and labels stay upright */
const rotOf = id => { try { return +(localStorage.getItem('wm-rot-' + id) || 0) || 0; } catch (e) { return 0; } };
function turnView(d) { const pl = curPlan(); if (!pl || !P.pv) return; const r = (((P.pv.rot || 0) + d) % 4 + 4) % 4; try { localStorage.setItem('wm-rot-' + pl.id, r); } catch (e) { } P.pv.setRot(r); syncRotBtn(); }
function syncRotBtn() { const b = $('#zrot'); if (b) { b.classList.toggle('on', !!(P.pv && P.pv.rot)); b.style.setProperty('--rot', ((P.pv && P.pv.rot) || 0) * 90 + 'deg'); } }
/* markers: hide every sign, zone, note and line to see the bare drawing */
function setPP(ids, v) { ids.forEach(id => { const q = S.signs.get(id); if (q && (q.pp || 'top') !== v) patchSign(id, { pp: v === 'top' ? '' : v }); }); renderInsp(); P.pv.draw(); saved(); }
function toggleMarkers() { P.hideMk = !P.hideMk; const b = $('#mkon'); if (b) b.classList.toggle('on', !P.hideMk); if (P.hideMk) { P.sel = new Set(); renderInsp(); } P.pv.draw(); toast(P.hideMk ? 'Sign markers hidden. Zones and drawings stay. Press M to show them.' : 'Markers back on.'); }
function syncPlanLayers() {
  applyFade();
  const pl = curPlan(); if (pl && S.plan !== pl.id) S.plan = pl.id;
  if (pl && P.pv) { const r = rotOf(pl.id); if ((P.pv.rot || 0) !== r) { P.pv.rot = r; P.pv.sharpC = null; P.pv.paintedK = ''; } syncRotBtn(); }
  $('#plname').textContent = pl ? pl.name : 'No plan yet'; renderVbox(pl); renderPlanTabs(pl);
  const ep = $('#eplan');
  $('#stage').classList.toggle('noplan', !pl);
  if (!pl) { ep.hidden = false; ep.innerHTML = `<div class="dropz" id="dropz"><h3>Add your floor plan</h3><p>Start with the architect’s floor plan as a PDF. If it has several pages, choose which ones to use.</p><button class="btn red" id="addplan">Choose a plan PDF</button></div>`; $('#addplan').onclick = () => uploadPlanFlow(); snapDropz(); P.pv.setLayers([], null); return; }
  ep.hidden = true;
  const a = P.align;
  if (a && a.plan === pl.id && a.mode === 'piece') {
    const cur = lastRev(pl); const others = revLayers({ ...cur, pieces: (cur.pieces || []).filter(x => x.id !== a.rev.id) });
    if (a.step < 2) P.pv.setLayers(others, 'pa0' + pl.id, cur.wo);
    else if (a.step < 4) P.pv.setLayers([{ rev: { ...a.rev, T: I }, tint: NEW_TINT }], 'pa1' + pl.id);
    else P.pv.setLayers([...others.map(l => ({ ...l, tint: OLD_TINT })), { rev: { ...a.rev, T: a.T }, clip: a.rev.crop, tint: NEW_TINT }], 'pa2' + pl.id, cur.wo);
    return;
  }
  if (P.piece && P.piece.plan === pl.id) { P.pv.setLayers(pieceLayers(pl), 'pc' + pl.id, lastRev(pl).wo); return; }
  if (a && a.plan === pl.id) {
    const base = { rev: pl.revs[0], alpha: 1 };
    if (a.step < 2) P.pv.setLayers([{ rev: lastRev(pl) }], 'al0' + pl.id);
    else if (a.step < 4) P.pv.setLayers([{ rev: { ...a.rev, T: I }, tint: NEW_TINT }], 'al1' + pl.id);
    else P.pv.setLayers([...revLayers(lastRev(pl)).map(l => ({ ...l, tint: OLD_TINT })), { rev: { ...a.rev, T: a.T }, tint: NEW_TINT }], 'al2' + pl.id);
    return;
  }
  const vi = viewIdx(pl), cur = pl.revs[vi]; const prev = P.cmp && vi > 0 ? pl.revs[vi - 1] : null;
  P.pv.setLayers(prev ? [...revLayers(cur), ...revLayers(prev).map(l => ({ ...l, alpha: 1, tint: CMP_TINT }))] : revLayers(cur), pl.id + ':' + vi + (prev ? 'c' : ''), prev ? [] : cur.wo);
}

/* ---------- overlay ---------- */
function planOverlay(pv) { loadHidT();
  const pl = curPlan(); if (!pl) return '';
  if (P.align && P.align.plan === pl.id) return alignOverlay(pv);
  if (P.piece && P.piece.plan === pl.id) return marksSvg(pv, pl.id, {}) + liveSigns().filter(x => x.plan === pl.id).map(x => pinSvg(pv, x, { dim: true, bad: false })).join('') + pieceOverlay(pv);
  const now = performance.now();
  const dimMark = m => P.zoneF && m.kind !== 'zone' && !(m.pts || [m.pt] || []).some(p => p && inZone(p[0], p[1], S.marks.get(P.zoneF)));
  let s = marksSvg(pv, pl.id, { sel: P.mk, zoneOn: P.zoneF, dim: dimMark });
  const list = (P.hideMk ? [] : liveSigns().filter(x => x.plan === pl.id && !HIDT.has(x.t || '_spots'))).map(x => { const a = spanAt(x); return a ? { ...x, x: a[0], y: a[1] } : x; }); /* Markers off hides the sign pins only. Zones and drawings stay (Vic, Dec 21) */
  /* copies of the selected or hovered sign get a dashed ring and a faint line to it (Vic, Dec 22) */
  const REL = new Set(); { const src = [...P.sel, P.hover].filter(Boolean).map(id => S.signs.get(id)).filter(x => x && x.link); for (const a of src) for (const o of linkedOf(a)) if (!P.sel.has(o.id)) REL.add(o.id);
    for (const a of src) for (const o of linkedOf(a)) if (o.plan === pl.id && a.plan === pl.id) { const A = spanAt(a) || [a.x, a.y], B = spanAt(o) || [o.x, o.y]; s += `<line x1="${pv.sx(A[0])}" y1="${pv.sy(A[1])}" x2="${pv.sx(B[0])}" y2="${pv.sy(B[1])}" stroke="var(--red)" stroke-width="1" stroke-dasharray="4 4" opacity=".55" pointer-events="none"/>`; } }
  const one = (x, k) => { if (k == null && (x.more || []).length) return one(x, -1) + x.more.map((q, i) => one({ ...x, x: q[0], y: q[1] }, i)).join(''); let sc = 1; if (P.settle[x.id] > now) { const p = 1 - (P.settle[x.id] - now) / 260; sc = 1 + .55 * (1 - EASE(Math.max(0, p))); } const g = P.glow[x.id] > now ? Math.min(1, Math.max(0, (P.glow[x.id] - now) / 1200)) : null; const z = zoneOf(x); return pinSvg(pv, x, { k: k >= 0 ? k : null, sel: P.sel.has(x.id), hover: P.hover === x.id, rel: REL.has(x.id), sc, glow: g, art: P.onlyArt, dim: (P.onlyBad && !bad(x)) || (P.zoneF && (!z || z.id !== P.zoneF)) }); };
  s += list.filter(x => x.span).map(x => `<g data-id="${x.id}" style="cursor:pointer">${spanSvg(pv, x.span, signCol(x) || typeCol(typeOf(x.t)) || '#0B0B0B', P.sel.has(x.id), P.zoneF && !inZone(x.x, x.y, S.marks.get(P.zoneF)), P.tool === 'select')}</g>`).join('');
  s += movedSvg(pv, pl, list);
  /* knocked-back pins first, then the ones a filter is showing (flagged, artworked), then the selection on top */
  const lit = x => (P.onlyBad && bad(x)) || (P.onlyArt && !P.onlyBad && artDone(x));
  for (const x of list) if (!P.sel.has(x.id) && !lit(x)) s += one(x);
  for (const x of list) if (!P.sel.has(x.id) && lit(x)) s += one(x);
  for (const x of list) if (P.sel.has(x.id)) s += one(x);
  if (typeof pendingMoves === 'function') for (const m of pendingMoves()) if (m.s.plan === pl.id) s += moveGhost(pv, m.s, m.d.pos, 'Client: ' + code(m.s) + ' here');
  const d = P.drag;
  /* points of a run or area, for the selected sign or note: drag a point, drag a midpoint to add one, double-click a point to remove it */
  if (P.tool === 'select' && !(d && (d.kind === 'move' || d.kind === 'mmove') && d.moved)) { const one = P.sel.size === 1 ? S.signs.get([...P.sel][0]) : null, nm = P.mk && S.marks.get(P.mk); const tg = one && one.plan === pl.id && one.span ? { sid: one.id, sp: one.span } : nm && nm.level === pl.id && nm.span ? { mid: nm.id, sp: nm.span } : null;
    if (tg && tg.sp.pts.length > 1) { const Q = tg.sp.pts, cl = tg.sp.k === 'area', key = tg.sid ? 's:' + tg.sid : 'm:' + tg.mid; for (let i = 0; i < Q.length - (cl ? 0 : 1); i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; s += `<circle data-spm="${i}" data-spk="${key}" cx="${pv.sx((a[0] + b[0]) / 2)}" cy="${pv.sy((a[1] + b[1]) / 2)}" r="4" fill="#fff" stroke="var(--ink)" stroke-width="1" opacity=".75" style="cursor:copy"><title>Drag to add a point</title></circle>`; }
      Q.forEach((a, i) => { s += `<rect data-spv="${i}" data-spk="${key}" x="${pv.sx(a[0]) - 5}" y="${pv.sy(a[1]) - 5}" width="10" height="10" fill="#fff" stroke="var(--ink)" stroke-width="1.5" style="cursor:move"><title>Drag to move. Double-click to remove</title></rect>`; }); } }
  { const m = P.mk && S.marks.get(P.mk); if (m && m.level === pl.id && P.tool === 'select' && m.shape && m.pts && !(d && d.kind === 'mmove' && d.moved)) { const bb = bboxOf(m.pts); [[bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]].forEach((q, i) => { s += `<rect data-sc="${i}" x="${pv.sx(q[0]) - 5}" y="${pv.sy(q[1]) - 5}" width="10" height="10" fill="#fff" stroke="var(--red)" stroke-width="1.5" style="cursor:${i % 2 ? 'nesw' : 'nwse'}-resize"/>`; }); }
  else if (m && m.level === pl.id && P.tool === 'select' && (m.pts || m.rect) && !(d && d.kind === 'mmove' && d.moved)) { const pts = mkPts(m), closed = m.kind !== 'line';
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += `<circle data-vm="${i}" cx="${pv.sx((a[0] + b[0]) / 2)}" cy="${pv.sy((a[1] + b[1]) / 2)}" r="3.5" fill="#fff" stroke="var(--red)" stroke-width="1.2" style="cursor:copy"/>`; }
    pts.forEach((q, i) => { const vs = P.vsel && P.vsel.id === m.id && P.vsel.i === i; s += `<rect data-vx="${i}" x="${pv.sx(q[0]) - 5}" y="${pv.sy(q[1]) - 5}" width="10" height="10" fill="${vs ? 'var(--red)' : '#fff'}" stroke="var(--red)" stroke-width="1.5" style="cursor:move"/>`; }); } }
  if (d && d.kind === 'marquee' && d.moved) s += `<rect x="${Math.min(d.a[0], d.b[0])}" y="${Math.min(d.a[1], d.b[1])}" width="${Math.abs(d.b[0] - d.a[0])}" height="${Math.abs(d.b[1] - d.a[1])}" fill="color-mix(in srgb,var(--red) 5%,transparent)" stroke="var(--red)" stroke-dasharray="4 3"/>`;
  if (d && d.kind === 'shape' && d.moved) { const q = shapePts(d.sh, d.a, sqEnd(d.a, d.b, d.sq)); s += `<polygon points="${q.map(z => z[0] + ',' + z[1]).join(' ')}" fill="none" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="6 4"/>`; }
  if (d && d.kind === 'zone' && d.moved) s += `<rect x="${Math.min(d.a[0], d.b[0])}" y="${Math.min(d.a[1], d.b[1])}" width="${Math.abs(d.b[0] - d.a[0])}" height="${Math.abs(d.b[1] - d.a[1])}" fill="none" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  if (P.draft && P.draft.pts.length) { const pts = [...P.draft.pts, P.draft.cur].filter(Boolean).map(p => pv.sx(p[0]) + ',' + pv.sy(p[1])).join(' '); s += P.draft.kind !== 'line' ? `<polygon points="${pts}" fill="color-mix(in srgb,var(--red) 6%,transparent)" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="5 3"/>` : `<polyline points="${pts}" fill="none" stroke="var(--red)" stroke-width="2" stroke-dasharray="5 3"/>`; s += P.draft.pts.map(p => `<circle cx="${pv.sx(p[0])}" cy="${pv.sy(p[1])}" r="3.5" fill="var(--red)"/>`).join(''); }
  if (P.tool === 'mark' && !d && P.ghost) { const t = typeOf(P.armed); const c = t ? t.letter + nextNum(t.letter) : String(nextSpot()); const tw = Math.max(30, c.length * 7.3 + 14); s += `<g opacity=".6" pointer-events="none" transform="translate(${P.ghost[0]},${P.ghost[1]})"><line x1="0" y1="-1" x2="0" y2="-14" stroke="${PIN.ink}"/><circle r="2.5" fill="${PIN.ink}"/><rect x="${-tw / 2}" y="-36" width="${tw}" height="22" rx="11" fill="${PIN.off}" stroke="${PIN.ink}" stroke-dasharray="3 2"/><text y="-21" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${PIN.ink}">${c}</text></g>`; }
  $('#zv') && ($('#zv').textContent = Math.round(pv.V.z / pv.target().z * 100) + '%');
  { const st = $('#stage'); if (st) { let g = 24 * pv.V.z; while (g < 9) g *= 5; while (g > 60) g /= 5; st.style.setProperty('--gs', g + 'px'); st.style.setProperty('--gs5', g * 5 + 'px'); st.style.setProperty('--gx', pv.V.x + 'px'); st.style.setProperty('--gy', pv.V.y + 'px'); } }
  placeBulk();
  if (Object.values(P.glow).some(t => t > now) || Object.values(P.settle).some(t => t > now)) requestAnimationFrame(() => P.pv && P.pv.draw());
  return s;
}
function alignOverlay(pv) {
  const a = P.align; let s = '';
  const dot = (p, k, c) => `<g transform="translate(${pv.sx(p[0])},${pv.sy(p[1])})"><circle r="9" fill="none" stroke="${c}" stroke-width="2"/><path d="M-14 0H14M0 -14V14" stroke="${c}"/><text x="12" y="-10" font-family="${MONO}" font-size="12" font-weight="700" fill="${c}">${k}</text></g>`;
  const seg = (pts) => { const q = pts.slice(); if (q.length === 1 && a.cur) q.push(alSnap(q[0], a.cur, a.free)); if (q.length < 2) return ''; return `<line x1="${pv.sx(q[0][0])}" y1="${pv.sy(q[0][1])}" x2="${pv.sx(q[1][0])}" y2="${pv.sy(q[1][1])}" stroke="var(--red)" stroke-width="2"${pts.length < 2 ? ' stroke-dasharray="6 4"' : ''}/>`; };
  if (a.step < 2) { s += seg(a.old); a.old.forEach((p, k) => s += dot(p, k + 1, 'var(--red)')); }
  else if (a.step < 4) { s += seg(a.neu); a.neu.forEach((p, k) => s += dot(p, k + 1, 'var(--red)')); }
  else { const pl = curPlan(); for (const x of liveSigns()) if (x.plan === pl.id) s += pinSvg(pv, x, { bad: false });
    const q = alCorners().map(c => [pv.sx(c[0]), pv.sy(c[1])]);
    s += `<polygon points="${q.map(c => c.join(',')).join(' ')}" fill="none" stroke="${NEW_TINT}" stroke-width="1.5" stroke-dasharray="6 4" pointer-events="none"/>`;
    q.forEach((c, i) => s += `<rect data-ah="${i}" x="${c[0] - 6}" y="${c[1] - 6}" width="12" height="12" fill="#fff" stroke="${NEW_TINT}" stroke-width="2" style="cursor:${i % 2 ? 'nesw' : 'nwse'}-resize"/>`); }
  return s;
}
const NEW_TINT = '#2F5BFF', OLD_TINT = '#8A8A86';
/* the new drawing's four corners in plan units (its crop box for a piece) */
function alSize(a) { const c = a.rev.crop; if (c && c.length > 2) { const xs = c.map(p => p[0]), ys = c.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; } const k = P.pv.layers.length - 1, e = P.pv.ents[k]; return [0, 0, a.rev.w || (e && e.w) || 1000, a.rev.h || (e && e.h) || 700]; }
function alCorners() { const a = P.align; const [x0, y0, x1, y1] = alSize(a); return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => apply(a.T, p[0], p[1])); }
/* skip the two points: drop the new drawing over the current one at the same size, then move and resize it by hand */
function alignByHand() {
  const a = P.align; const pl = curPlan(); const cur = lastRev(pl); const T0 = cur.T || I;
  const e0 = P.pv.ents[0]; const ow = cur.w || (e0 && e0.w) || 1000, oh = cur.h || (e0 && e0.h) || 700;
  const p0 = apply(T0, 0, 0), p1 = apply(T0, ow, oh); const W = Math.abs(p1[0] - p0[0]), H = Math.abs(p1[1] - p0[1]);
  const [x0, y0, x1, y1] = alSize(a); const k = Math.min(W / (x1 - x0), H / (y1 - y0));
  a.T = [k, 0, 0, k, Math.min(p0[0], p1[0]) - k * x0, Math.min(p0[1], p1[1]) - k * y0]; a.step = 4; a.hand = 1;
  syncPlanLayers(); renderTb(); P.pv.draw();
}
function pulse(id, ms = 1200) { P.glow[id] = performance.now() + ms; P.pv && P.pv.draw(); }

/* ---------- legend ---------- */
/* the same green tick bubble as on the pins */
const ARTK = '<i class="artk" title="Artwork done"><svg viewBox="-8 -8 16 16" width="15" height="15" aria-hidden="true"><circle r="7.5" fill="#2e9e5b"/><path d="M-3.2 0.2 L-1 2.5 L3.3 -2.3" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
/* copies fold under the first one like a drop-down (Vic, Dec 21). Open ones are remembered */
let LKX = new Set(); try { LKX = new Set(JSON.parse(localStorage.getItem('wm-lkx') || '[]')); } catch (e) { }
function signRow(s) {
  const b = bad(s), is = issues(s); const z = zoneOf(s); const n = 1 + (s.more || []).length;
  /* copies of the same sign sit indented under the first one on this plan (Vic, Dec 21) */
  let lkTog = '', lkChild = false; { const g = linkGroup(s); const here = g ? g.filter(o => o.plan === s.plan) : []; if (here.length > 1 && here[0].id === s.id) { const op = LKX.has(s.link) || here.some(o => P.sel.has(o.id) && o.id !== s.id); lkTog = `<button class="lkt${op ? ' op' : ''}" data-lkt="${esc(s.link)}" aria-expanded="${op}" title="${op ? 'Hide' : 'Show'} the other ${here.length - 1} of this sign">×${here.length}<svg viewBox="0 0 10 10" width="9" height="9"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>`; } if (here.length > 1 && here[0].id !== s.id) { if (!LKX.has(s.link) && !here.some(o => P.sel.has(o.id) && o.id !== here[0].id)) return ''; lkChild = true; } }
  const dr = !s.st || s.st === 'Draft';
  const meta = [s.nc ? (s.gfx ? '' : 'No copy required') : s.copy ? '“' + esc(String(s.copy).replace(/\n+/g, ' / ')) + '”' : s.gfx ? '' : (s.t ? '<span class="fx">No copy yet</span>' : ''), s.gfx ? esc(s.gfx) : '', s.nc && s.gfx ? 'No copy required' : '', s.st && s.st !== 'Draft' ? (s.st === 'Artworked' ? '<i class="stk"></i>' : '') + esc(stLbl(s.st)) : '', n > 1 ? '×' + n : ''].filter(Boolean).join(' · ');
  const rel = !P.sel.has(s.id) && s.link && [...P.sel].some(id => (S.signs.get(id) || {}).link === s.link); return `<div class="lr${lkChild ? ' lk' : ''}${rel ? ' rel' : ''} ${P.sel.has(s.id) ? 'on' : ''} ${b ? 'fl' : ''} ${dr ? 'drg' : ''}" data-row="${s.id}" draggable="${dr ? 'true' : 'false'}"${dr ? ' title="Drag to renumber"' : ''}><span class="c">${esc(code(s))}${isOwn(s) ? OWNI : ''}${s.icon && ICONS[s.icon] ? `<i class="lic" title="${esc(ICONS[s.icon][0])}">${ico(s.icon, 13)}</i>` : ''}</span><span class="t ${s.what ? '' : 'none'}">${esc(s.what || (s.t ? 'No name yet' : 'Not described yet'))}</span><span class="rc">${lkTog}${s.dir ? `<span class="ar">${arr(s.dir, 11)}</span>` : ''}${P.onlyArt && artDone(s) ? ARTK : b ? '<i class="f"></i>' : ''}</span>${meta || b ? `<span class="m">${meta}${b && s.f ? `${meta ? ' · ' : ''}<span class="fx">${esc(s.note || 'Flagged')}</span>` : ''}</span>` : ''}</div>`;
}
const tpillOf = t => t ? `<span class="tp" style="${tpc(typeCol(t) || '#0B0B0B')}">${esc(t.letter)}</span>` : '';
// drag Draft signs in the list to renumber them (Vic: renumber while Draft; approved signs keep their numbers)
function bindRenumber() {
  let drag = null, sec = null; const clear = () => $$('#tree .lr.dropa, #tree .lr.dropb').forEach(r => r.classList.remove('dropa', 'dropb'));
  $$('#tree .lsec .lr[data-row]').forEach(r => {
    r.ondragstart = e => { drag = r.dataset.row; sec = r.closest('.lsec'); r.classList.add('dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } catch (x) { } };
    r.ondragend = () => { r.classList.remove('dragging'); clear(); drag = null; };
  });
  $$('#tree .lsec .lr[data-row]').forEach(r => {
    r.ondragover = e => { if (!drag || r.closest('.lsec') !== sec || r.dataset.row === drag) return; e.preventDefault(); const b = r.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2; clear(); r.classList.add(after ? 'dropa' : 'dropb'); };
    r.ondragleave = () => r.classList.remove('dropa', 'dropb');
    r.ondrop = e => { e.preventDefault(); if (!drag) return; const b = r.getBoundingClientRect(); const ids = $$('.lr[data-row]', sec).map(x => x.dataset.row); renumberSigns(ids, drag, r.dataset.row, e.clientY > b.top + b.height / 2); drag = null; clear(); };
  });
}
function renumberSigns(ids, id, target, after) {
  const order = ids.filter(x => x !== id); let k = order.indexOf(target); if (k < 0) return; order.splice(after ? k + 1 : k, 0, id);
  const sg = order.map(x => S.signs.get(x)).filter(Boolean); const isD = s => !s.st || s.st === 'Draft';
  const key = sg[0] && sg[0].t ? 'n' : 'sp'; const drafts = sg.filter(isD); const pool = drafts.map(s => s[key]).sort((a, b) => a - b);
  let n = 0; drafts.forEach((s, i) => { if (s[key] !== pool[i]) { const was = code(s); patchSign(s.id, { [key]: pool[i] }, 'Renumbered, was ' + was); n++; } });
  if (!n) { const m = S.signs.get(id); if (m && !isD(m)) toast(code(m) + ' is ' + stLbl(m.st).toLowerCase() + ', so its number is locked. Set it back to Draft to renumber it.'); else if (sg.some(x => !isD(x))) toast('Only Draft signs change number. The others are locked.'); return; }
  renderPlanStage(); toast(sg.some(s => !isD(s)) ? 'Renumbered. Signs past Draft keep their numbers.' : 'Renumbered.', () => undo());
}
function renderFirst() {
  const st = $('#stage'); if (!st) return; let el = $('#firstcta'); const pl = curPlan();
  const show = pl && !P.piece && !P.align && P.tool !== 'mark' && !liveSigns().some(s => s.plan === pl.id);
  if (!show) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'firstcta'; el.className = 'firstcta'; el.onpointerdown = e => e.stopPropagation(); st.appendChild(el); }
  const any = liveSigns().length;
  el.innerHTML = `<h3>${any ? 'No signs on this plan yet' : 'Mark where your signs go'}</h3><p>Click anywhere on the plan to mark where a sign goes. You don’t need to know the sign type yet. Mark the locations first and assign types later, once the system takes shape.</p><button class="btn pri" id="firstgo">Place a sign <kbd class="tk">S</kbd></button>`;
  $('#firstgo').onclick = () => setTool('mark');
}
/* collapsed sign-type groups in the plan list, remembered per browser */
/* sign types as layers: hidden types (and marked locations, '_spots') are left off the plan. Remembered per project in this browser */
const HIDT = new Set(); let HIDT_P = null;
function loadHidT() { const pid = S.pid || ''; if (HIDT_P === pid) return; HIDT_P = pid; HIDT.clear(); try { JSON.parse(localStorage.getItem('wm-hidt-' + pid) || '[]').forEach(k => HIDT.add(k)); } catch (e) { } }
function saveHidT() { try { localStorage.setItem('wm-hidt-' + (S.pid || ''), JSON.stringify([...HIDT])); } catch (e) { } }
function renderTree() {
  loadHidT();
  renderFirst();
  const pli = $('#plist'); if (pli) pli.classList.toggle('editing', !!P.piece);
  if (P.piece && $('#tree')) { $('#tree').innerHTML = editPanel(); $('#rfoot').innerHTML = ''; bindPieceHint(); return; }
  const pl = curPlan(); const zf = P.zoneF && S.marks.get(P.zoneF);
  { const zn = pl ? [...S.marks.values()].filter(m => m.level === pl.id).length : 0; const lz = $('#lzcount'); if (lz) lz.textContent = zn; $$('#plist .ltab').forEach(b => { b.classList.toggle('on', b.dataset.lt === (P.ltab || 'signs')); b.setAttribute('aria-selected', b.dataset.lt === (P.ltab || 'signs')); b.onclick = () => { P.ltab = b.dataset.lt; renderTree(); }; }); }
  if (P.ltab === 'zones') { renderZoneList(pl); { const n = liveSigns().filter(x => !pl || x.plan === pl.id).length; const lc = $('#lcount'); if (lc) lc.textContent = n; } return; }
  $('#plist').classList.remove('zmode');
  const q = s => (!pl || s.plan === pl.id) && (!zf || inZone(s.x, s.y, zf)) && (!P.onlyBad || bad(s));
  const all = liveSigns();
  const CHEV = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  const sec = (name, pill, list, arm, spot) => { const ck = spot ? '_spots' : pill; const shut = LCOLL.has(ck) && !list.some(s => P.sel.has(s.id)); return `<section class="lsec${shut ? ' coll' : ''}" data-drop="${spot ? '' : esc(pill || '')}"><div class="lg" data-coll="${esc(ck)}" title="${shut ? 'Show' : 'Hide'} these signs"><button class="lchev" data-coll="${esc(ck)}" aria-expanded="${!shut}" aria-label="${shut ? 'Show' : 'Hide'} ${esc(name)}">${CHEV}</button><button class="leye${HIDT.has(ck) ? ' off' : ''}" data-leye="${esc(ck)}" title="${HIDT.has(ck) ? 'Show these on the plan' : 'Hide these on the plan'}" aria-pressed="${!HIDT.has(ck)}">${EYE(!HIDT.has(ck))}</button>${spot ? '<span class="tp un">·</span>' : tpillOf(typeOf(pill))}<span>${esc(name)}</span><sup>${list.length}</sup>${spot && list.length > 1 ? '<button class="arm" id="selun" title="Select every marked location, then give them a sign type">Select all</button>' : ''}<button class="arm${spot && list.length > 1 ? ' a2' : ''}" data-arm="${arm}" title="Place ${spot ? 'marked locations' : esc(name.toLowerCase())}">+ Place</button></div>${(spot ? list.map(signRow).join('') : subList(typeOf(pill), list, signRow)) || `<div class="emp">${spot ? 'Everything has a type.' : 'Drag signs here to give them this type.'}</div>`}</section>`; };
  const spots = all.filter(s => !s.t && q(s)).sort((a, b) => a.sp - b.sp);
  let h = '';
  if (!pl) h = '';
  if (pl && spots.length) h += sec('Marked locations', '', spots, '', 1);
  for (const t of typesSorted()) { const l = all.filter(s => s.t === t.letter && q(s)).sort((a, b) => a.n - b.n || (a.created || 0) - (b.created || 0) || (a.id < b.id ? -1 : 1)); if (pl && (l.length || !(P.zoneF || P.onlyBad))) h += sec(pluralName(t.name), t.letter, l, t.letter); }
  if (pl && !S.types.size && !spots.length) h += `<div class="emp">Your signs will be listed here, grouped by sign type.</div>`;
  { const n = all.filter(x => !pl || x.plan === pl.id).length; const lc = $('#lcount'); if (lc) lc.textContent = n; }
  $('#tree').innerHTML = h; bindRenumber();
  $$('#tree [data-leye]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.leye; HIDT.has(k) ? HIDT.delete(k) : HIDT.add(k); saveHidT(); [...P.sel].forEach(id => { const x = S.signs.get(id); if (x && HIDT.has(x.t || '_spots')) P.sel.delete(id); }); renderTree(); P.pv && P.pv.draw(); renderInsp(); });
  { const hs = [...$$('#tree .lsec[data-drop] > .lg')].filter(g => typeOf(g.parentElement.dataset.drop)); if (hs.length > 1) dragReorder(hs, g => typeOf(g.parentElement.dataset.drop).id, ids => { const rest = typesSorted().map(t => t.id).filter(id => !ids.includes(id)); setTypeOrder([...ids, ...rest]); }); }
  $$('#tree [data-lkt]').forEach(b => { b.onclick = e => { e.stopPropagation(); const k = b.dataset.lkt; LKX.has(k) ? LKX.delete(k) : LKX.add(k); try { localStorage.setItem('wm-lkx', JSON.stringify([...LKX])); } catch (er) { } renderTree(); }; b.onpointerdown = e => e.stopPropagation(); b.draggable = false; });
  $$('#tree .lg[data-coll]').forEach(g => g.onclick = e => { if (e.target.closest('button:not(.lchev)')) return; const k = g.dataset.coll; LCOLL.has(k) ? LCOLL.delete(k) : LCOLL.add(k); saveColl(); renderTree(); });
  { const ca = $('#plcoll'); const keys = [...$$('#tree .lg[data-coll]')].map(g => g.dataset.coll); if (ca) { ca.hidden = keys.length < 2; const allShut = keys.length && keys.every(k => LCOLL.has(k)); ca.textContent = allShut ? 'Expand all' : 'Collapse all'; ca.onclick = () => { if (allShut) keys.forEach(k => LCOLL.delete(k)); else keys.forEach(k => LCOLL.add(k)); saveColl(); renderTree(); }; } }
  const su = $('#selun'); if (su) su.onclick = () => { P.sel = new Set(spots.map(s => s.id)); P.tool = 'select'; renderTree(); renderTb(); renderInsp(); P.pv.draw(); };
  const zs = pl ? zonesOn(pl.id) : [];
  $('#chips').innerHTML = zs.length ? `<button class="${P.zoneF ? '' : 'on'}" data-zf="">All zones</button>` + zs.map(z => `<button class="${P.zoneF === z.id ? 'on' : ''}" data-zf="${z.id}">${esc(z.name || 'Zone')}</button>`).join('') : '';
  { const fo = $('#fonly'); if (fo) fo.classList.toggle('on', !!P.onlyBad); const ao = $('#aonly'); if (ao) ao.classList.toggle('on', !!P.onlyArt); }
  $('#chips').hidden = !zs.length;
  $('#rfoot').innerHTML = '';
}
/* Zones tab (Vic, Dec 21): every zone on this plan, then the drawings, to find, rename and manage them */
function renderZoneList(pl) {
  const pli = $('#plist'); pli.classList.add('zmode'); $('#chips').hidden = true; $('#rfoot').innerHTML = ''; const ca = $('#plcoll'); if (ca) ca.hidden = true;
  if (!pl) { $('#tree').innerHTML = ''; return; }
  const zs = zonesOn(pl.id).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true }));
  const other = [...S.marks.values()].filter(m => m.level === pl.id && m.kind !== 'zone').sort((a, b) => (a.created || 0) - (b.created || 0));
  const dot = m => `<i class="zdot${m.kind === 'line' ? ' ln' : m.kind === 'note' ? ' nt' : ''}" style="--c:${esc(m.color || '#0B0B0B')}"></i>`;
  const row = (m, main, sub) => `<div class="zrow${P.mk === m.id ? ' on' : ''}" data-zrow="${m.id}">${dot(m)}<span class="zn">${main}</span><span class="zs">${sub}</span></div>`;
  loadHidM(); const eye = k => `<button class="leye${HIDM.has(k) ? ' off' : ''}" data-meye="${k}" title="${HIDM.has(k) ? 'Show' : 'Hide'} these on the plan" aria-label="${HIDM.has(k) ? 'Show' : 'Hide'} these on the plan">${EYE(!HIDM.has(k))}</button>`;
  const notes = other.filter(m => m.kind === 'note'), draws = other.filter(m => m.kind !== 'note');
  let h = `<section class="lsec${HIDM.has('zone') ? ' hid' : ''}"><div class="lg"><span class="lgn">Zones</span><span class="lgc">${zs.length}</span>${zs.length ? eye('zone') : ''}</div>`;
  h += zs.map(z => { const n = liveSigns().filter(s => s.plan === pl.id && inZone(s.x, s.y, z)).length; return row(z, z.name ? esc(z.name) : '<em>No name yet</em>', `${n} ${n === 1 ? 'sign' : 'signs'}<button class="tlink zsig" data-zsig="${z.id}" title="Show only this zone's signs">Signs</button>`); }).join('') || '<div class="emp">No zones on this plan yet.</div>';
  h += `<div class="zadd"><button class="tlink" id="zaddb">+ Draw a zone</button><span class="soft">Z</span></div></section>`;
  if (notes.length) h += `<section class="lsec${HIDM.has('note') ? ' hid' : ''}"><div class="lg"><span class="lgn">Notes</span><span class="lgc">${notes.length}</span>${eye('note')}</div>${notes.map(m => row(m, esc(m.text || 'Empty note'), '')).join('')}</section>`;
  if (draws.length) h += `<section class="lsec${HIDM.has('draw') ? ' hid' : ''}"><div class="lg"><span class="lgn">Drawings</span><span class="lgc">${draws.length}</span>${eye('draw')}</div>${draws.map(m => row(m, esc(m.name || mkLabel(m)), esc(m.name ? mkLabel(m) : ''))).join('')}</section>`;
  $('#tree').innerHTML = h;
  const go = m => { P.sel = new Set(); P.mk = m.id; P.tool = 'select'; if (m.kind === 'zone') zoneFit(m); else { const pts = m.pt ? [m.pt] : mkPts(m); if (pts.length) { const b = bboxOf(pts); keepVisible({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }); } } renderTb(); renderInsp(); renderTree(); P.pv.draw(); };
  $$('#tree [data-zrow]').forEach(r => { const m = S.marks.get(r.dataset.zrow); r.onclick = e => { if (e.target.closest('[data-zsig]')) return; if (m) go(m); }; r.oncontextmenu = e => { if (window.ctxMark) { e.preventDefault(); ctxMark(e, m.id); } }; });
  $$('#tree [data-zsig]').forEach(b => b.onclick = e => { e.stopPropagation(); const z = S.marks.get(b.dataset.zsig); P.ltab = 'signs'; P.zoneF = z.id; zoneFit(z); renderTree(); P.pv.draw(); });
  { const a = $('#zaddb'); if (a) a.onclick = () => setTool('zone'); }
  $$('#tree [data-meye]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleHidM(b.dataset.meye); });
}
function rowHover(id, fromPlan) {
  $$('#tree [data-row].hov').forEach(r => r.classList.remove('hov')); if (!id) return;
  const r = $(`#tree [data-row="${id}"]`); if (!r) return; r.classList.add('hov'); if (fromPlan) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ---------- toolbar ---------- */
function renderTb() {
  const t = typeOf(P.armed); const tool = P.tool;
  const B = (k, l, key, tip) => `<button data-tool="${k}" class="${tool === k ? 'on' : ''}" title="${tip}">${l}<kbd>${key}</kbd></button>`;
  if (P.piece && !P.align) { $('#tb').innerHTML = editToolbar(); $('#tb').classList.add('edit'); } else { $('#tb').classList.remove('edit'); $('#tb').innerHTML = `<button data-tool="mark" class="${tool === 'mark' ? 'on' : ''} prim" title="Click the plan to place a sign">Place sign${t ? `<span class="armed">${esc(t.letter)}</span>` : ''}<kbd>S</kbd></button><button class="car${tool === 'mark' ? ' on' : ''}" id="armbtn" data-opener aria-label="Choose what to place" title="Choose what to place"><svg class="chev" viewBox="0 0 10 10"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button>${B('zone', 'Zone', 'Z', 'Outline a named area, eg. Changing rooms')}${(() => { const D3 = { area: 'Shade', note: 'Note', line: 'Line' }; const on = D3[tool]; return `<button id="drawbtn" class="${on ? 'on' : ''}" data-opener title="Shade an area, pin a note or draw a line">${on || 'Draw'}<svg class="chev" viewBox="0 0 10 10"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button>`; })()}<span class="sep"></span>${B('select', 'Select', 'V', 'Select and move things')}${B('hand', 'Pan', 'H', 'Drag the plan around. Or hold Space')}<span class="sep"></span><button id="tblist" class="${P.listOn !== false ? 'on' : ''}" title="Show or hide the sign list">List<kbd>I</kbd></button><button class="ur" id="tbundo" title="Undo (⌘Z)" aria-label="Undo"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5 4L2 7l3 3M2.5 7H10a3.5 3.5 0 010 7H7" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button><button class="ur" id="tbredo" title="Redo (⇧⌘Z)" aria-label="Redo"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M11 4l3 3-3 3M13.5 7H6a3.5 3.5 0 000 7h3" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button>`; }
  chunkTb();
  if (!$('#tb').classList.contains('edit')) { const g = document.createElement('div'); g.className = 'tg'; g.innerHTML = `<button class="abt" data-about="plan" title="About this page" aria-label="About this page">${INFO_SVG}</button>`; $('#tb').appendChild(g); }
  autoAbout();
  /* Shade, Note and Line sit together under Draw (Vic, Dec 14). Their shortcuts still work */
  { const db = $('#drawbtn'); if (db) db.onclick = e => { e.stopPropagation(); menuAt(db, [{ h: 'Draw on the plan' }, ...[['area', 'Shade', 'A', 'Highlight part of the plan'], ['note', 'Note', 'N', 'Pin a note to the plan'], ['line', 'Line', 'L', 'Draw a route or line'], ['rect', 'Rectangle', 'B', 'Drag to draw. Shift for a square'], ['ellipse', 'Circle', 'O', 'Drag to draw. Shift for a perfect circle']].map(([k, l, key, d]) => ({ html: `<span class="gl">${P.tool === k ? '✓' : ''}</span>${l}<small>${d} · ${key}</small>`, act: () => { P.sel = new Set(); setTool(k); } }))]); }; }
  { const lb = $('#tblist'); if (lb) lb.onclick = e => { e.stopPropagation(); toggleList(); }; }
  { const u = $('#tbundo'), r = $('#tbredo'); if (u) u.onclick = e => { e.stopPropagation(); undo(); }; if (r) r.onclick = e => { e.stopPropagation(); redo(); }; }
  const a = P.align;
  const H = (b, t) => `<b class="mp">${b}</b>${t}`, FIN = 'Hold Shift for a straight line. Double-click or press Enter to finish.', FIN2 = 'double-click or press Enter to finish.', MORE = 'Double-click or Enter to finish. Backspace removes the last corner.';
  $('#hint').innerHTML = a ? alignHint() : P.piece ? pieceHint() : tool === 'wo' ? H('White out', P.draft ? MORE : 'Click around the part to hide. Double-click or Enter to finish.' + info('tool.wo'))
    : tool === 'mark' ? (t ? H(`Placing ${esc(t.letter)}${nextNum(t.letter)}`, 'Click each spot where one goes. Esc when you’re done.' + info('tool.mark')) : H('Placing sign locations', 'Click each spot where a sign goes. Esc when you’re done.' + info('tool.mark0')))
    : tool === 'zone' ? H('Zone', P.draft ? MORE : 'Click the corners of the area. Double-click or Enter to finish.' + info('tool.zone'))
    : tool === 'area' ? H('Shade', P.draft ? MORE : 'Click around the area. Double-click or Enter to finish.' + info('tool.area'))
    : tool === 'span' ? H(P.spanFor && P.spanFor.k === 'run' ? 'Run' : 'Area', P.draft ? 'Keep clicking. ' + FIN : P.spanFor && P.spanFor.k === 'run' ? 'Click along the line where it runs. Double-click or Enter to finish.' : 'Click around the area it covers. Double-click or Enter to finish.')
    : tool === 'line' ? H('Line', P.draft ? 'Keep clicking points. ' + FIN : 'Click to add points. Double-click or Enter to finish.' + info('tool.line'))
    : tool === 'rect' ? H('Rectangle', 'Drag on the plan. Hold Shift for a square. Esc to stop.')
    : tool === 'ellipse' ? H('Circle', 'Drag on the plan. Hold Shift for a perfect circle. Esc to stop.')
    : tool === 'note' ? H('Note', 'Click where the note goes.' + info('tool.note')) : '';
  if (!a && P.piece) bindPieceHint();
  if (a) { const k = $('#al-keep'), r = $('#al-redo'), c = $('#al-cancel'); if (k) k.onclick = acceptRevision; const hb = $('#al-hand'); if (hb) hb.onclick = alignByHand; if (r) r.onclick = () => { P.align = { ...a, step: 0, old: [], neu: [], T: null, auto: 0 }; syncPlanLayers(); renderTb(); P.pv.draw(); }; if (c) c.onclick = () => { P.align = null; syncPlanLayers(); renderTb(); P.pv.draw(); }; }
  $('#stage').dataset.tool = a ? 'align' : P.piece ? 'piece-' + P.piece.mode : tool;
}
/* Shift keeps a line straight: snaps to 0, 45 or 90 degrees from the last point (Vic, Dec 21) */
const snap45 = (a, b) => { if (!a) return b; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); return [a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L]; };
const lastPt = () => P.draft && P.draft.pts.length ? P.draft.pts[P.draft.pts.length - 1] : null;
/* where a sign or note sits on its run or area: halfway along a run, the middle of an area (Vic, Dec 21) */
function spanPatch(kk, id, v) { const a = spanAnchor(v); if (kk === 's') patchSign(id, { span: v, x: a[0], y: a[1] }); else patch('marks', id, { span: v, pt: a }); }
/* strength and fill of a run or area, under its links (Vic, Dec 21) */
const spanStyle = sp => `<span class="spst"><label class="rng" title="How strong it shows"><span>Opacity</span><input type="range" min="10" max="100" step="5" value="${sp.a ?? 100}" data-spa aria-label="Opacity"><i>${sp.a ?? 100}%</i></label>${sp.k === 'area' ? `<span class="spf">${[['solid', 'Tint'], ['hatch', 'Hatch'], ['dots', 'Dots'], ['none', 'Outline']].map(([k, l]) => `<button class="${(sp.fill || 'solid') === k ? 'on' : ''}" data-spf="${k}">${l}</button>`).join('')}</span>` : ''}</span>`;
function bindSpanStyle(el, own, save) { const r = el.querySelector('[data-spa]'); if (r) { const orig = own().span.a; r.oninput = () => { own().span.a = +r.value; r.nextElementSibling.textContent = r.value + '%'; P.pv.draw(); }; r.onchange = () => { const v = +r.value; const sp = own().span; if (orig == null) delete sp.a; else sp.a = orig; save({ ...sp, a: v }); }; }
  el.querySelectorAll('[data-spf]').forEach(b => b.onclick = () => save({ ...own().span, fill: b.dataset.spf })); }
/* start drawing a run or area for a sign (sid) or note (mid) */
function startSpan(f) { P.tool = 'span'; P.spanFor = f; P.draft = null; renderTb(); P.pv.draw(); }
function photoBig(src, cap) { const d = document.createElement('div'); d.className = 'phbig'; d.innerHTML = `<figure><img src="${src}" alt=""><figcaption>${esc(cap || '')}</figcaption></figure><button class="x" aria-label="Close">×</button>`; const close = () => { d.remove(); document.removeEventListener('keydown', k, true); }; const k = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; d.onclick = e => { if (e.target.tagName !== 'IMG') close(); }; document.addEventListener('keydown', k, true); document.body.appendChild(d); }
function setTool(t) { P.tool = t; P.draft = null; P.ghost = null; if (t !== 'select') { P.mk = null; } if (t !== 'select' && t !== 'hand') P.sel = new Set(); renderTree(); renderTb(); renderInsp(); P.pv.draw(); }

/* ---------- bulk bar (several selected) ---------- */
let bulkEl = null;
function placeBulk() {
  const key = !P.drag && P.tool !== 'mark' && P.sel.size > 1 ? 'b' + P.sel.size : '';
  if (!key) { if (bulkEl) { bulkEl.remove(); bulkEl = null; } return; }
  if (bulkEl && bulkEl.dataset.key === key) return; if (bulkEl) bulkEl.remove();
  const el = document.createElement('div'); el.dataset.key = key; el.className = 'bulk'; el.onpointerdown = e => e.stopPropagation(); el.onclick = bulkClick;
  el.innerHTML = `<span class="cnt">${P.sel.size} selected</span><i class="sep"></i><button class="pri" data-b="make">Make sign type</button><button data-b="assign" data-opener>Assign to type <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><i class="sep"></i><button data-b="phase" data-opener>Phase <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button data-b="flag">Flag</button><button data-b="del">Delete</button>`;
  $('#stage').appendChild(el); bulkEl = el;
}
function bulkClick(e) {
  const b = e.target.closest('[data-b]'); if (!b) return; const ids = [...P.sel]; const k = b.dataset.b;
  if (k === 'assign') return menuAt(b, typeItems(null, (L, a) => applyType(ids, L, a)), true);
  if (k === 'make') return makeTypeFrom(ids);
  if (k === 'phase') return menuAt(b, phaseMenuFor(ids));
  if (k === 'flag') { ids.forEach(id => patchSign(id, { f: 1 }, 'Flagged to resolve')); toast(ids.length + ' marks flagged to resolve.'); }
  if (k === 'del') delSigns(ids);
}
/* sign types in menus look like the list everywhere else: colour pill, name, subtypes indented under it (Vic, Dec 22) */
const typeItems = (cur, act, curAlt) => [{ h: 'Sign type' }, ...typesSorted().flatMap(t => [{ html: `<span class="gl tyg">${tpillOf(t)}</span><span class="tyn">${esc(t.name)}</span><small>next ${esc(t.letter)}${nextNum(t.letter)}</small>`, on: cur === t.letter && (!hasSubs(t) || !curAlt), act: () => act(t.letter, hasSubs(t) ? '' : undefined) }, ...(hasSubs(t) ? t.alts.map(a => ({ html: `<span class="gl tyg sub"></span><span class="tyn">${esc(a ? a.name : 'Standard')}</span><small>next ${esc(t.letter + nextNum(t.letter, a ? a.id : '') + (a ? '·' + altCode(t, a) : ''))}</small>`, on: cur === t.letter && curAlt != null && (curAlt || '') === (a ? a.id : ''), act: () => act(t.letter, a ? a.id : '') })) : [])]), { sep: 1 }, { html: `<span class="gl tyg"><span class="tp un">·</span></span><span class="tyn">Marked location</span><small>no sign type yet</small>`, on: cur === '', act: () => act('') }, { html: `<span class="gl tyg"><span class="tp un">+</span></span><span class="tyn">New sign type…</span>`, act: () => makeTypeFrom(null, act) }];
function applyType(ids, L, alt) {
  const was = ids.map(id => (S.signs.get(id) || {}).t);
  const out = setType(ids, L, alt); out.forEach((s, k) => setTimeout(() => { P.settle[s.id] = performance.now() + 260; P.pv && P.pv.draw(); }, k * 70));
  if (out.length === 1 && was[0] === L && L) toast(`${code(out[0])} is now ${(altOf(out[0]) || {}).name || stdName(typeOf(L))}.`); else if (out.length === 1) toast(`${code(out[0])} is now ${L ? 'a ' + typeOf(L).name : 'a marked location'}. The old number stays in its history.`); else if (out.length) toast(out.length + ' marks are now ' + (L ? typeOf(L).name : 'marked locations') + ': ' + out.map(code).join(', '));
}
function freeLetter() { const used = new Set([...S.types.values()].map(t => t.letter)); return 'MBDRSWPTKEFGHJLNQVXYZACIOU'.split('').find(c => !used.has(c)) || 'X'; }
async function makeTypeFrom(ids, then) {
  /* name first; the letter follows the name (first free letter in it) until you type your own, eg. Manifestations → M */
  const pr = ask(ids ? `New sign type from ${ids.length} marks` : 'New sign type', [{ label: 'Name', ph: 'eg. Manifestations' }, { label: 'Letter', value: freeLetter(), mono: 1, max: 3 }], 'Make type');
  setTimeout(() => { const [n, l] = $$('#modal input'); if (!n || !l) return; let own = false; l.addEventListener('input', () => { own = true; }); n.addEventListener('input', () => { if (own) return; const used = new Set([...S.types.values()].map(t => t.letter)); l.value = (n.value.toUpperCase().match(/[A-Z]/g) || []).find(c => !used.has(c)) || freeLetter(); }); n.focus(); }, 40);
  const r = await pr; if (!r) return; const v = [r[1], r[0]];
  const L = v[0].toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!L) return toast('A sign type needs a letter.');
  if (typeOf(L)) return toast(L + ' is already a sign type. Pick another letter.');
  put('types', { id: uid('t'), letter: L, name: v[1] || 'New sign type', shape: 'circle', n: 0, desc: '', w: '', h: '', d: '', faces: 'Single', mount: '', illum: '', parts: [], alts: [], order: S.types.size, created: now() });
  if (ids) applyType(ids, L); else if (then) then(L); else toast(L + ' ' + (v[1] || 'New sign type') + ' added.');
}
function delSigns(ids, after) {
  const gone = ids.map(id => S.signs.get(id)).filter(Boolean); gone.forEach(s => put('signs', { ...s, del: now(), hist: hist(s, 'Deleted') }));
  P.sel = new Set(); if (after) after(); else renderPlanStage();
  toast((gone.length === 1 ? code(gone[0]) : gone.length + ' marks') + ' deleted. Numbers stay retired.', () => { gone.forEach(s => put('signs', { ...s, del: 0 })); if (after) after(); });
}

/* ---------- drawer ---------- */
const inspSign = () => P.sel.size === 1 && P.tool !== 'mark' ? S.signs.get([...P.sel][0]) : null;
/* elevation: a technical drawing of the sign on its wall. The sign is a keyline with 45° hatching; floor and
   ceiling are hatched section lines; dimensions use tick marks. sp: w, h, d, affl (sign size and height),
   ceil (ceiling height, default 2700 or just above the sign) and wall (wall or glazing width, optional). */
let ELEV_N = 0;
function elev(sp, w = 300, h = 150) {
  const W_ = +sp.w || 0, H_ = +sp.h || 0, A = affTop(+sp.affl || 0, H_, sp.ref), A0 = +sp.affl || 0; if (!W_ || !H_) return '';
  const setC = +sp.ceil > 0, TOP = Math.max(A, H_), CEIL = setC ? Math.max(+sp.ceil, TOP) : Math.max(2700, TOP + 300), WALL = +sp.wall > 0 ? Math.max(+sp.wall, W_) : 0;
  const id = 'eh' + (++ELEV_N), F = 'JetBrains Mono,monospace', fs = Math.max(8, Math.min(12, h / 26));
  const padT = fs * 2.2, padB = fs * 2.4, padL = fs * 6.5, padR = fs * 7;
  const spanW = Math.max(WALL || W_ * 2.2, W_ * 1.2), sc = Math.min((h - padT - padB) / CEIL, (w - padL - padR) / spanW);
  const cx = Math.max(padL + spanW * sc / 2, padL + fs * 6 + W_ * sc / 2), fy = h - padB, cy = fy - CEIL * sc;
  const sw = Math.max(W_ * sc, 3), sh = Math.max(H_ * sc, 3), x = cx - sw / 2, y = fy - TOP * sc;
  const wl = WALL ? cx - WALL * sc / 2 : padL - fs, wr = WALL ? cx + WALL * sc / 2 : w - padR + fs;
  const L = (x1, y1, x2, y2, o = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" ${o}/>`;
  const T = (tx, ty, t, o = '') => `<text x="${tx}" y="${ty}" font-family="${F}" font-size="${fs}" fill="currentColor" ${o}>${t}</text>`;
  const tick = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 4, l = fs * .35; return L(x1, y1, x2, y2, 'stroke-width=".6"') + [[x1, y1], [x2, y2]].map(([px, py]) => L(px - Math.cos(a) * l, py - Math.sin(a) * l, px + Math.cos(a) * l, py + Math.sin(a) * l, 'stroke-width=".9"')).join(''); };
  const band = (yy, up) => `<rect x="${wl}" y="${up ? yy - fs * .7 : yy}" width="${wr - wl}" height="${fs * .7}" fill="url(#${id}g)" stroke="none"/>`;
  let o = `<svg class="elev" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><defs>
    <pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="currentColor" stroke-width=".7"/></pattern>
    <pattern id="${id}g" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width=".5" stroke-opacity=".6"/></pattern></defs>`;
  // floor, ceiling, wall edges
  o += band(fy, false) + L(wl, fy, wr, fy, 'stroke-width="1.2"');
  o += setC ? band(cy, true) + L(wl, cy, wr, cy, 'stroke-width="1.2"') : L(wl, cy, wr, cy, 'stroke-width=".7" stroke-opacity=".45" stroke-dasharray="3 3"');
  if (WALL) o += L(wl, cy, wl, fy, 'stroke-width=".7" stroke-dasharray="6 2 1 2"') + L(wr, cy, wr, fy, 'stroke-width=".7" stroke-dasharray="6 2 1 2"');
  // the sign
  o += `<rect x="${x}" y="${y}" width="${sw}" height="${sh}" fill="url(#${id})" stroke="currentColor" stroke-width="1.3"/>`;
  // width above, height to the right
  const ty = y - fs * 1.1; o += tick(x, ty, x + sw, ty) + L(x, ty - fs * .5, x, y - 2, 'stroke-width=".4"') + L(x + sw, ty - fs * .5, x + sw, y - 2, 'stroke-width=".4"') + T(x + sw / 2, ty - fs * .45, W_, 'text-anchor="middle"');
  const rx = x + sw + fs * 1.1; o += tick(rx, y, rx, y + sh) + L(x + sw + 2, y, rx + fs * .5, y, 'stroke-width=".4"') + L(x + sw + 2, y + sh, rx + fs * .5, y + sh, 'stroke-width=".4"') + T(rx + fs * .6, y + sh / 2 + fs * .35, H_);
  // height above floor to the top of the sign (AFFL), further right
  if (A > 0) { const ry = sp.ref === 'centre' ? y + sh / 2 : sp.ref === 'bottom' ? y + sh : y; const ax = x - fs * 1.2; o += tick(ax, ry, ax, fy) + L(ax - fs * .5, ry, x - 2, ry, 'stroke-width=".4"') + T(ax - fs * .5, (ry + fy) / 2, A0, 'text-anchor="end"') + T(ax - fs * .5, (ry + fy) / 2 + fs * 1.1, 'AFFL', 'text-anchor="end" fill-opacity=".6"'); }
  else { const ax = x - fs * .8; o += T(ax, fy - fs * 1.7, 'AFFL', 'text-anchor="end" fill-opacity=".6"') + T(ax, fy - fs * .6, '(NOT SET)', 'text-anchor="end" fill-opacity=".5"'); }
  // ceiling height on the left
  const lx = Math.max(fs * 4.2, wl - fs * 1.4); o += tick(lx, cy, lx, fy) + L(lx - fs * .5, cy, wl, cy, 'stroke-width=".4"') + T(lx - fs * .5, (cy + fy) / 2 + fs * .35, CEIL, 'text-anchor="end"');
  o += T(wl, cy - fs * .55, setC ? 'CEILING' : 'CEILING (NOT SET)', `fill-opacity="${setC ? '.8' : '.5'}" font-size="${fs * .85}" letter-spacing=".06em"`);
  if (WALL) { const wy = fy + fs * .7 + fs * 1.1; o += T(cx, wy, 'WALL ' + WALL, `text-anchor="middle" fill-opacity=".7" font-size="${fs * .85}"`); }
  return o + '</svg>';
}
/* the drawing follows this sign's own size when it's overridden on the card, eg. "900 × 2100 × 30 mm" */
const signDims = s => { const t = typeOf(s.t); if (!t) return {}; const ov = (altOf(s) || {}).ov || {}; const g = k => ov[k] != null && ov[k] !== '' ? ov[k] : t[k]; const al = altOf(s);
  const so = sOv(s)['Overall size'] || (al && al.lov && al.lov['Overall size']); const n = so ? (String(so).match(/\d+(?:\.\d+)?/g) || []).map(Number) : []; const own = n.length >= 2 ? { w: n[0], h: n[1], d: n[2] != null ? n[2] : g('d') } : null;
  return { w: own ? own.w : g('w'), h: own ? own.h : g('h'), d: own ? own.d : g('d'), affl: s.h, ceil: sxVal(t, al, 'ceil'), wall: sxVal(t, al, 'wall'), ref: signRef(s) }; };
/* mounting height: this sign's own number, measured to its top, centre or bottom */
const heightHtml = s => hBySW(s) && !s.h ? `<div class="hset"><div class="lab">Height AFFL${info('card.h')}</div><p class="hsw">To be determined by the installer or sign writer.${(typeOf(s.t) || {}).hsw ? ' Set on the ' + esc(typeOf(s.t).name) + ' type.' : ''}</p>${(typeOf(s.t) || {}).hsw ? '' : '<button class="tlink" data-hsw="0">Set a height</button>'}</div>` : `<div class="hset${typeOf(s.t) && !s.h ? ' miss' : ''}"><div class="lab">Height AFFL${info('card.h')}${s.h ? '' : '<button class="tlink hswb" data-hsw="1" title="Leave the height to the installer or sign writer">To be determined on site</button>'}</div><div class="hrow2"><label class="v mmf"><input class="mono" data-e="h" inputmode="numeric" value="${s.h || ''}" placeholder="Not set"><span>mm</span></label><div class="hrefs" role="group" aria-label="Height is measured to the">${Object.entries({ top: 'Top', centre: 'Centre', bottom: 'Bottom' }).map(([k, l]) => `<button data-href="${k}" class="${signRef(s) === k ? 'on' : ''}" title="Height is measured to the ${l.toLowerCase()} of the sign">${l}</button>`).join('')}</div></div></div>`;
/* spec lines on the card: inherited from the type. Any line can be changed for this sign only, and a sign can have its own drawing */
function specHtml(s) {
  const t = typeOf(s.t); const a = altOf(s); const sp = specOf(t, a), ov = sOv(s);
  /* not specced (Vic, Dec 21): the sign writer measures on site, eg. a reskin. Set on the type, or on this sign only */
  const nsTog = t.nospec ? '' : `<button class="tog nstog${s.nospec ? ' on' : ''}" data-nospec><i></i>Not specced</button>`;
  if (noSpec(s)) return `<div class="sec"><div class="lab spech"><span><i class="csn" aria-hidden="true">S</i>Specification</span><button class="tlink" data-goto="system" data-type="${esc(t.letter)}">Edit sign type</button></div><p class="nsnote"><b>Not specced.</b> Specs not applicable.${t.nospec ? ' Set on the ' + esc(t.name) + ' type.' : ''}</p>${t.nospec && t.nsnote ? `<p class="nstype">${esc(t.nsnote)}</p>` : ''}${t.nospec ? '' : `<textarea class="nsin" data-nsnote rows="2" placeholder="Add a note if needed">${esc(s.nsnote || '')}</textarea>`}${nsTog}</div>`;
  const keys = [...Object.keys(sp).filter(k => sp[k] || ov[k] != null), ...Object.keys(ov).filter(k => !(k in sp))];
  const nCh = Object.keys(ov).length;
  const head = `<div class="lab spech"><span><i class="csn" aria-hidden="true">S</i>Specification${info('card.spec')}</span><button class="tlink" data-goto="system" data-type="${esc(t.letter)}">Edit sign type</button></div>`;
  const from = isOwn(s)
    ? `<div class="spown">${OWNI}<span>This sign has its own spec${nCh ? ': ' + nCh + (nCh === 1 ? ' change' : ' changes') : ''}${s.drawing ? (nCh ? ', own drawing' : ': own drawing') : ''}. The rest comes from the ${esc(a ? a.name + ' subtype' : t.name + ' type')}.</span><button class="tlink mid" data-resetall>Reset all</button></div>`
    : `<p class="spfrom">From the ${esc(a ? a.name + ' subtype' : t.name + ' type')}. Change any line for this sign only.</p>`;
  /* drawing: the sign's own, else the subtype's or type's, else drawn from the size */
  const td = (a && a.drawing) || t.drawing; const el = s.drawing || td ? '' : elev(signDims(s), 326, 140);
  const dsrc = s.drawing ? 'This sign’s drawing' : td ? 'From the ' + (a && a.drawing ? 'subtype' : 'sign type') : 'Drawn from the size';
  const draw = `<div class="sdraw${s.drawing ? ' own' : ''}" data-sdz>${s.drawing || td ? `<img src="${blobUrl(s.drawing || td)}" alt="Drawing for ${esc(code(s))}">` : el ? `<div class="celev">${el}</div>` : ''}
    <div class="sdbar"><span>${dsrc}</span>${s.drawing ? '<button class="tlink" data-sdadd>Replace</button><button class="tlink mid" data-sddel>Use the type’s</button>' : '<button class="tlink" data-sdadd>+ Drawing for this sign</button>'}</div></div>`;
  const line = k => { const own = ov[k] != null; const v = own ? ov[k] : sp[k]; const mono = /size|colour|mm/i.test(k);
    if (k === 'Sided') return `<div class="kv sprow${own ? ' own' : ''}"><span>${esc(k)}</span><span><button class="cellb" data-sided data-opener>${esc(v || '')}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button>${own && sp[k] ? `<small>Type: ${esc(sp[k])}</small>` : ''}</span>${own ? `<button class="tlink mid" data-reset="${esc(k)}" title="Back to the type’s spec">Reset</button>` : '<span></span>'}</div>`;
    if (P.spk === k) return `<div class="kv sped1"><span>${esc(k)}</span><div><input class="spi${mono ? ' mono' : ''}" data-ov="${esc(k)}" value="${esc(v || '')}"><div class="spb"><button class="tlink" data-spdone>Set for this sign</button><button class="tlink mid" data-spcan>Cancel</button></div>${sp[k] ? `<p class="help">Type: ${esc(sp[k])}</p>` : ''}</div></div>`;
    return `<div class="kv sprow${own ? ' own' : ''}" data-spk="${esc(k)}"><span>${esc(k)}</span><span class="${mono ? 'mono' : ''}">${esc(v || '')}${own && sp[k] ? `<small>Type: ${esc(sp[k])}</small>` : own ? '<small>Only on this sign</small>' : ''}</span>${own ? `<button class="tlink mid" data-reset="${esc(k)}" title="Back to the type’s spec">Reset</button>` : '<button class="tlink spchg" tabindex="-1">Change</button>'}</div>`; };
  const add = `<button class="tlink spadd" data-spnew>+ Add a spec line for this sign</button>`;
  if (!keys.length) return `<div class="sec">${head}${from}<div class="sptable"><div class="kv sprow sph"><span>Height AFFL</span><div>${heightHtml(s)}</div><span></span></div></div>${draw}<p class="help">No spec yet. Add it to the ${esc(t.name.toLowerCase())} type and every sign of this type picks it up.</p>${add}</div>`;
  /* a table: height first, then each spec line; the drawing after (Vic, Dec 22) */
  return `<div class="sec">${head}${from}<div class="sptable"><div class="kv sprow sph"><span>Height AFFL</span><div>${heightHtml(s)}</div><span></span></div>${keys.map(line).join('')}</div>${add}${draw}${nsTog}</div>`;
}
/* sign card drawers: each section folds to a one-line summary, so the whole sign reads at a glance.
   Content and Make and install start open; what you open or close is remembered in this browser */
/* sections start open, the specification and its drawing included; each one remembers if you close it (Vic, Dec 22) */
const DRW = (() => { const d = { notes: 1, content: 1, make: 1, spec: 1 }; try { return { ...d, ...(JSON.parse(localStorage.getItem('wm-drw2') || 'null') || {}) }; } catch (e) { return d; } })();
function cardDrawers(el, s) {
  const box = el.querySelector('.in') || el;
  const sp = box.querySelector('.sec > .lab.spech'); if (sp) { const sec = sp.parentElement; const h = document.createElement('h4'); h.className = 'csh'; const t0 = sp.querySelector('span'); h.innerHTML = t0 ? t0.innerHTML : 'Specification'; const ed = sp.querySelector(':scope > button'); sp.remove(); sec.before(h); if (ed) { const row = document.createElement('div'); row.className = 'spedit'; row.appendChild(ed); sec.prepend(row); } }
  const t = typeOf(s.t);
  const sum = { content: s.nc ? 'No copy' : (s.copy || '').split('\n').filter(Boolean).join(' / ') || 'No copy yet',
    make: s.h ? s.h + ' AFFL' : 'Not set',
    place: ['Anchor ' + ({ top: 'above', right: 'right', bottom: 'below', left: 'left' })[s.pp || 'top'], (s.more || []).length ? (1 + s.more.length) + ' spots' : '', s.span ? (s.span.k === 'run' ? 'along a line' : 'over an area') : ''].filter(Boolean).join(' · '),
    notes: s.photo ? 'Site photo' : 'None yet',
    spec: t ? [(signDims(s).w && signDims(s).h) ? signDims(s).w + ' × ' + signDims(s).h + ' mm' : '', s.h ? s.h + ' AFFL' : 'Height not set', isOwn(s) ? '◆ own spec' : ''].filter(Boolean).join(' · ') : '' };
  const keyOf = h => /^photo/i.test(h.textContent.trim()) ? 'notes' : /content/i.test(h.textContent) ? 'content' : /on the plan/i.test(h.textContent) ? 'place' : /make|height/i.test(h.textContent) ? 'make' : /notes/i.test(h.textContent) ? 'notes' : 'spec';
  [...box.children].filter(x => x.classList.contains('csh')).forEach(h => {
    const k = keyOf(h); const body = document.createElement('div'); body.className = 'cbody';
    let n = h.nextElementSibling; while (n && !n.classList.contains('csh') && !n.classList.contains('foot') && !n.classList.contains('hist')) { const nx = n.nextElementSibling; body.appendChild(n); n = nx; }
    h.after(body); h.classList.add('drw'); h.dataset.drw = k;
    const open = !!DRW[k]; h.classList.toggle('shut', !open); body.hidden = !open;
    const sm = document.createElement('span'); sm.className = 'csum'; sm.textContent = sum[k] || ''; h.appendChild(sm);
    const cv = document.createElement('span'); cv.className = 'cchev'; cv.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'; h.appendChild(cv);
    h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', open);
    const tog = e => { if (e.target.closest('button,a,input,.info')) return; DRW[k] = DRW[k] ? 0 : 1; try { localStorage.setItem('wm-drw2', JSON.stringify(DRW)); } catch (x) { } const o = !!DRW[k]; h.classList.toggle('shut', !o); body.hidden = !o; h.setAttribute('aria-expanded', o); };
    h.onclick = tog; h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(e); } };
  });
}
const insTools = s => { const pp = s.pp || 'top';
  /* the plan tools sit in a strip down the left of the card, like a tool palette (Vic, Dec 22) */
  const A = [['top', 'above', 'M8 13V3M4 7l4-4 4 4'], ['right', 'to the right of', 'M3 8h10M9 4l4 4-4 4'], ['bottom', 'below', 'M8 3v10M4 9l4 4 4-4'], ['left', 'to the left of', 'M13 8H3M7 4L3 8l4 4']];
  const I = d => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return `<div class="itools" role="toolbar" aria-label="Plan tools">${A.map(([k, l, d]) => `<button data-pp="${k}" class="${pp === k ? 'on' : ''}" data-tip="Show this sign’s code ${l} its marker on the plan" aria-label="Code ${l} the marker">${I(`<path d="${d}"/>`)}</button>`).join('')}<i class="itsep"></i>
    <button class="addan" id="addan" data-tip="Place this sign again on this plan. Edit one and they all update">${I('<circle cx="5" cy="8" r="2.2"/><circle cx="11.5" cy="8" r="2.2"/>')}</button>${plansSorted().length > 1 ? `<button class="addan" id="addpl" data-opener data-tip="Place this sign on another plan too. Edit one and they all update">${I('<rect x="2.5" y="4.5" width="8" height="8"/><path d="M5.5 2.5h8v8"/>')}</button>` : ''}
    <button id="dupnew" data-tip="Copy this sign as a new sign with its own code. Edits stay separate">${I('<rect x="5.5" y="5.5" width="8" height="8"/><path d="M10.5 3.5v-1h-8v8h1"/><path d="M9.5 7.5v4M7.5 9.5h4"/>')}</button>
    <button data-spr="run" class="${s.span && s.span.k === 'run' ? 'on' : ''}" data-tip="Draw a line that this sign or graphic will run along">${I('<path d="M2.5 12L13.5 4"/><circle cx="2.5" cy="12" r="1.2" fill="currentColor"/><circle cx="13.5" cy="4" r="1.2" fill="currentColor"/>')}</button>
    <button data-spr="area" class="${s.span && s.span.k === 'area' ? 'on' : ''}" data-tip="Draw an area that this sign or graphic will cover">${I('<path d="M3 4.5h10v7H3z" stroke-dasharray="2 1.5"/>')}</button></div>`; };
function renderInsp() {
  const el = $('#insp'); if (!el) return; const s = inspSign(); const m = !s && P.mk && S.marks.get(P.mk); const open = !!(s || m) && !P.align;
  const was = el.classList.contains('open'); el.classList.toggle('open', open); { const st = $('#stage'); if (st) st.classList.toggle('io', open); } if (was !== open) { setInsets(); if (S.stage !== 'plan') pageNarrow(open); }
  if (!open) { if (el.contains(document.activeElement)) document.activeElement.blur(); P.spk = null; return; }
  /* the tool strip is for drawing on the plan, so it only shows on the Plan page (Vic, Dec 22) */
  const onPlan = S.stage === 'plan'; el.classList.toggle('tooled', !m && onPlan); if (m) return renderMarkInsp(el, m);
  if (P.spkId !== s.id) { P.spk = null; P.spkId = s.id; }
  const t = typeOf(s.t); const z = zoneOf(s); const alt = altOf(s); const dbl = t && /double/i.test(facesOf(s)); const n = 1 + (s.more || []).length;
  const needCopy = !s.nc && !String(s.copy || '').trim() && !String(s.gfx || '').trim();
  const dc = dShown(s); const ic = dc.has('icon'), ar = dc.has('dir');
  el.innerHTML = `<div class="perf"></div>${onPlan ? insTools(s) : ''}<div class="in">
  <div class="hdr ih2"><div class="ihl"><div class="code">${s.icon && ICONS[s.icon] ? `<button class="hic" id="icpick" data-opener data-tip="Reference icon: ${esc(ICONS[s.icon][0])}. Helps you spot signs at a glance. It doesn’t go on the sign. Click to change" aria-label="Change the reference icon">${ico(s.icon, 28)}</button>` : `<button class="hic add" id="icpick" data-opener data-tip="Add a reference icon. It helps you spot signs at a glance on the plan and in lists. It doesn’t go on the sign" aria-label="Add a reference icon">+</button>`}${(() => { const c = s.t && typeOf(s.t) ? (signCol(s) || typeCol(typeOf(s.t)) || '#0B0B0B') : ''; return `<span class="icpill${c ? '' : ' none'}" style="${c ? `--pc:${c};--pt:${lightCol(c) ? '#0B0B0B' : '#FFFFFF'}` : ''}">${esc(code(s))}</span>`; })()}</div>
    <textarea class="ihn${s.what ? '' : ' miss'}" data-e="what" rows="1" placeholder="Name this sign, eg. Pool entry" title="The sign’s name, for our reference. Not what it says">${esc(s.what || '')}</textarea>
    <div class="zn">${z ? esc(z.name) + ' · ' : ''}${esc(planName(s.plan))}${linkedOf(s).length ? `<span class="lkline">Same sign as ${linkedOf(s).sort(byCode).map(o => esc(code(o))).join(', ')} · <button class="tlink" data-unlink>Unlink</button></span>` : ''}</div></div><button class="x" id="ix" aria-label="Close" title="Close (Esc)">×</button></div>
  <div class="iprops">
    <div class="ipr"><div class="lab">Type</div><button class="v" data-m="type" data-opener>${t ? tpillOf(t) + '<span class="tnm">' + esc(t.name) + (alt ? ' · ' + esc(alt.name) : '') + '</span>' : '<span class="na">Assign a type</span>'}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button></div>
    <div class="ipr"><div class="lab">Status</div><button class="v" data-m="status" data-opener>${sdotN(s.st)}${esc(stLbl(s.st || 'Draft'))}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button></div>
    <div class="ipr"><div class="lab">Flag</div><button class="v${s.f ? ' flagon' : ''}" data-m="flag" title="${esc(HINT['card.flag'])}">${FLAG_ICO}${s.f ? 'Flagged' : 'Not flagged'}</button></div>
    <div class="ipr"><div class="lab">Phase</div><button class="v" data-m="phase" data-opener title="Which production phase this sign is made in">${typeof phName === 'function' ? esc(phName(phOf(s))) : '1st phase'}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button></div>
  </div>
  ${typeof moveOf === 'function' && moveOf(s.id) ? `<div class="sec fsec"><div class="fnote ro">The client marked a new position in ${esc(moveOf(s.id).r.name)}. The dashed red circle on the plan shows where.</div><div class="fres"><button class="tlink r" id="mvyes">Move here</button><button class="tlink" id="mvno">Keep where it is</button></div></div>` : ''}
  ${s.f ? `<div class="sec fsec"><textarea class="fnote" rows="2" placeholder="What needs resolving? eg. Check height with architect">${esc(s.note || '')}</textarea><div class="fres"><button class="tlink" id="fresb">Mark resolved</button>${s.note ? `<button class="tog ncl${s.noteC === 0 ? '' : ' on'}" id="ncl" title="Client-facing notes show in exports and on the client’s review"><i></i>${s.noteC === 0 ? 'Team only note' : 'Client can see note'}</button>` : ''}</div></div>` : ''}
  ${linkedOf(s).length ? `<div class="sec lnkb"><p><b>Same sign in ${linkedOf(s).length + 1} places.</b> Change the content, spec, drawing, height or arrows here and every place updates. Each place keeps its own status, phase, note and photo.</p><div class="lnkl">${[s, ...linkedOf(s)].sort((a, b) => planName(a.plan).localeCompare(planName(b.plan)) || (a.created || 0) - (b.created || 0)).map(o => `<button class="lnkp${o.id === s.id ? ' on' : ''}" data-lnk="${o.id}"${o.id === s.id ? ' disabled' : ''}><span class="mono">${esc(code(o))}</span>${esc(planName(o.plan) || 'Plan')}${zoneOf(o) ? ' · ' + esc(zoneOf(o).name) : ''}${o.id === s.id ? ' <small class="lnksel">Selected</small>' : ''}</button>`).join('')}</div><button class="tlink" id="unlnk">Make selected separate</button></div>` : ''}
  ${!s.f ? `<div class="sec inote"><div class="lab"><span>Note</span></div><textarea class="note" data-e="note" rows="1" placeholder="Add a note">${esc(s.note || '')}</textarea>${s.note ? `<button class="tog ncl${s.noteC === 0 ? '' : ' on'}" id="ncl" title="Client-facing notes show in exports and on the client’s review"><i></i>${s.noteC === 0 ? 'Team only note' : 'Client can see note'}</button>` : ''}</div>` : ''}
  ${s.span ? `<div class="ispanb"><div class="lab">${s.span.k === 'run' ? 'Runs along a line' : 'Covers an area'}</div><div class="ispr"><button class="tlink" data-spr="${s.span.k}">Redraw</button><button class="tlink" id="spx">Remove</button></div>${spanStyle(s.span)}</div>` : ''}
  <div class="sec phsec iph"><div class="lab"><span>Photo${info('card.photo')}</span>${s.photo ? '<button class="rmx" data-rm="photo" title="Remove">×</button>' : ''}</div>${s.photo ? `<div class="photo has"><img src="${blobUrl(s.photo)}" id="phimg" style="object-position:${esc(s.phpos || '50% 50%')}" title="Click to open. Drag to choose which part shows" alt="Site photo for ${esc(code(s))}" onerror="this.replaceWith(Object.assign(document.createElement('p'),{className:'phbad',textContent:'This photo can’t be shown here. Replace it with a JPG or PNG.'}))"><span><button class="tlink" id="phrep">Replace</button><button class="tlink mid" id="phdel">Remove</button></span></div>` : `<button class="photo sm" id="phadd">Drop a photo here or click to add</button>`}</div>
  <h4 class="csh"><i class="csn">1</i>Content</h4>
  <div class="sec${needCopy && s.t ? ' miss' : ''}"><div class="lab"><span>${dbl ? 'Copy, side A' : 'Copy'}${info('card.copy')}</span><label class="nc"><input type="checkbox" id="dnc" ${s.nc ? 'checked' : ''}>No copy required</label></div>${s.nc ? '' : `<textarea class="fld copytx" data-e="copy" rows="3" placeholder="What the sign says, line by line">${esc(s.copy || '')}</textarea>`}</div>
  ${dbl && !s.nc ? `<div class="sec"><div class="lab"><span>Copy, side B</span></div><textarea class="fld copytx" data-e="copyB" rows="2" placeholder="Same as side A">${esc(s.copyB || '')}</textarea></div>` : ''}
  ${s.tr || s.trLang || (P.trOpen && P.trOpen === s.id) ? `<div class="sec trsec"><div class="lab"><span>Translation${info('card.tr')}</span><button class="rmx" data-rmtr title="Remove the translation">×</button></div><input class="fld trl" data-e="trLang" value="${esc(s.trLang || '')}" placeholder="Language, eg. Te reo Māori"><textarea class="fld copytx trt" data-e="tr" rows="3" placeholder="The translated copy, line by line as it reads on the sign">${esc(s.tr || '')}</textarea></div>` : (s.nc ? '' : `<div class="sec addm addtr"><button class="tlink mid" id="addtr">+ Add a translation</button></div>`)}
  <div class="sec"><div class="lab"><span>Graphics${info('card.gfx')}</span></div><textarea class="fld" data-e="gfx" rows="1" placeholder="eg. Baywave logo, shower icon, wave pattern">${esc(s.gfx || '')}</textarea></div>
  ${n > 1 ? `<div class="sec"><p class="help">${n} copies of ${esc(code(s))} are placed on the plan, each with its own position. Drag any of them to move it.</p></div>` : ''}
  <div class="sec iarr"><div class="lab"><span>Arrows on the sign</span>${s.dir ? '<button class="tlink mid" data-dir="">Clear</button>' : ''}</div><div class="iarrw"><div class="compass2" role="group" aria-label="Arrows on the sign">${['nw', 'n', 'ne', 'w', '', 'e', 'sw', 's', 'se'].map(d => d ? `<button data-dir="${d}" class="${dirsOf(s.dir).includes(d) ? 'on' : ''}" aria-pressed="${dirsOf(s.dir).includes(d)}" aria-label="Arrow ${({ n: 'up', ne: 'up and right', e: 'right', se: 'down and right', s: 'down', sw: 'down and left', w: 'left', nw: 'up and left' })[d]}">${arr(d, 14)}</button>` : '<span class="cmid" aria-hidden="true"></span>').join('')}</div><p class="help">${s.dir ? dirsOf(s.dir).map(d => ({ n: 'Up', ne: 'Up and right', e: 'Right', se: 'Down and right', s: 'Down', sw: 'Down and left', w: 'Left', nw: 'Up and left' })[d]).join(', ') + '.' : 'Which way the arrows on this sign point. Pick one or more.'}</p></div></div>
  ${t ? '' : '<h4 class="csh"><i class="csn">3</i>Height</h4>'}
  ${t ? '' : `<div class="cells c2"><div class="cell">${heightHtml(s)}</div><div class="cell"></div></div>`}
  ${t ? specHtml(s) : ''}
  ${P.dhist ? `<div class="sec hist"><div class="lab"><span>History</span></div>${(s.hist || []).slice().reverse().slice(0, 14).map(x => `<div><span class="mono">${fmtDate(x.t)}</span><span>${esc(x.v)}</span></div>`).join('') || '<div><span></span><span>No changes yet</span></div>'}</div>` : ''}
  <div class="foot"><button class="tlink mid" id="dhist">${P.dhist ? 'Hide history' : 'History'}</button>${S.stage === 'plan' ? '<button class="tlink" data-goto="schedule" id="dsched">Index →</button>' : `<button class="tlink" data-showplan="${s.id}">Show on plan →</button>`}<button class="del" data-m="del">Delete</button></div>
  </div>`;
  cardDrawers(el, s);
  el.querySelector('#ix').onclick = () => { P.sel = new Set(); reRender(); };
  const my = el.querySelector('#mvyes'); if (my) { const mv = moveOf(s.id); my.onclick = () => { settleMove(mv.r.id, s.id, true); reRender(); }; el.querySelector('#mvno').onclick = () => { settleMove(mv.r.id, s.id, false); reRender(); }; }
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = e => { e.stopPropagation(); drawerAct(e, s); });
  const fn = el.querySelector('textarea.fnote'); if (fn) { fn.onkeydown = e => { e.stopPropagation(); if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); fn.blur(); } }; fn.onchange = () => { patchSign(s.id, { note: fn.value.trim() }); saved(); }; }
  if (fn && P.focusFlag) { P.focusFlag = false; setTimeout(() => fn.focus(), 0); }
  const ncl = el.querySelector('#ncl'); if (ncl) ncl.onclick = () => { patchSign(s.id, { noteC: s.noteC === 0 ? 1 : 0 }, s.noteC === 0 ? 'Note set to client can see' : 'Note set to team only'); };
  const fr = el.querySelector('#fresb'); if (fr) fr.onclick = () => { patchSign(s.id, { f: 0 }, 'Resolved' + (s.note ? ': ' + s.note : '')); resolvedMoment(s.id); };
  const nc = el.querySelector('#dnc'); if (nc) nc.onchange = () => { patchSign(s.id, { nc: nc.checked ? 1 : 0 }, nc.checked ? 'No copy required' : 'Copy required'); if (!nc.checked) setTimeout(() => { const c = $('#insp [data-e=copy]'); if (c) c.focus(); }, 40); };
  if (false) el.querySelector('#qp').onclick = () => { const cur = S.signs.get(s.id); const more = [...(cur.more || [])]; const last = more.length ? more[more.length - 1] : [cur.x, cur.y]; more.push([last[0] + 48 / (P.pv ? P.pv.V.z : 1), last[1]]); patchSign(s.id, { more }, 'Copy ' + (more.length + 1) + ' placed'); setTimeout(() => pulse(s.id, 1200), 40); toast(`${code(cur)}: copy ${more.length + 1} placed beside it. Drag it into position.`, () => undo()); };
  $$('[data-spr]', el).forEach(b => b.onclick = () => startSpan({ sid: s.id, k: b.dataset.spr }));
  { const dn = el.querySelector('#dupnew'); if (dn) dn.onclick = () => { const n = dupSign(s.id); if (!n) return; P.sel = new Set([n.id]); toast(code(n) + ' added as a new sign.', () => undo()); reRender(); if (typeof pulse === 'function') setTimeout(() => pulse(n.id, 1400), 120); }; }
  bindSpanStyle(el.querySelector('.acts') || el, () => S.signs.get(s.id), v => patchSign(s.id, { span: v }));
  { const x = el.querySelector('#spx'); if (x) x.onclick = () => { patchSign(s.id, { span: null }); renderInsp(); P.pv.draw(); toast('Run removed.', () => undo()); }; }
  /* site photo: click opens it full size, drag picks the part that shows in the thumbnail (Vic, Dec 21) */
  { const im = el.querySelector('#phimg'); if (im) { im.ondragstart = e => e.preventDefault(); im.onpointerdown = e => { e.preventDefault(); const r = im.getBoundingClientRect(); const [px, py] = (s.phpos || '50% 50%').split(' ').map(parseFloat); const sx = e.clientX, sy = e.clientY; let moved = false, cur = [px, py];
    const nw = im.naturalWidth || 1, nh = im.naturalHeight || 1, sc = Math.max(r.width / nw, r.height / nh), ox = nw * sc - r.width, oy = nh * sc - r.height;
    const mv = ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (!moved && Math.hypot(dx, dy) < 4) return; moved = true; im.classList.add('drag'); cur = [ox > 1 ? Math.max(0, Math.min(100, px - dx / ox * 100)) : 50, oy > 1 ? Math.max(0, Math.min(100, py - dy / oy * 100)) : 50]; im.style.objectPosition = cur[0].toFixed(1) + '% ' + cur[1].toFixed(1) + '%'; };
    const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); im.classList.remove('drag'); if (moved) patchSign(s.id, { phpos: cur[0].toFixed(1) + '% ' + cur[1].toFixed(1) + '%' }); else photoBig(blobUrl(s.photo), code(s) + (s.what ? ' · ' + s.what : '')); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }; } }
  $$('[data-hsw]', el).forEach(b => b.onclick = () => { patchSign(s.id, { hsw: b.dataset.hsw === '1' }); renderInsp(); });
  $$('[data-nospec]', el).forEach(b => b.onclick = () => { patchSign(s.id, { nospec: !s.nospec }); renderInsp(); });
  { const n = el.querySelector('[data-nsnote]'); if (n) { const fit = () => { n.style.height = 'auto'; n.style.height = n.scrollHeight + 2 + 'px'; }; fit(); n.oninput = fit; n.onblur = () => { const v = n.value.trim(); if (v !== (s.nsnote || '')) patchSign(s.id, { nsnote: v }); }; } }
  $$('[data-pp]', el).forEach(b => b.onclick = () => { setPP([s.id], b.dataset.pp); });
  $$('[data-lnk]', el).forEach(b => b.onclick = () => { const o = S.signs.get(b.dataset.lnk); if (!o) return; if (o.plan !== s.plan) openPlanId(o.plan); setTimeout(() => { P.sel = new Set([o.id]); render(); pulse(o.id, 1200); }, o.plan !== s.plan ? 120 : 0); });
  { const ul = el.querySelector('#unlnk'); if (ul) ul.onclick = () => { const was = code(s); const n = unlinkSign(s.id); if (!n) return; render(); toast(code(n) + ' is now its own sign. It was ' + was + '.', () => undo()); }; }
  { const ap = el.querySelector('#addpl'); if (ap) ap.onclick = () => menuAt(ap, [{ h: 'Same sign on' }, ...otherPlanItems(s, sameOnPlan(s.id))]); }
  { const ad = el.querySelector('#addan'); if (ad) ad.onclick = () => { const ns = addLinked(s.id, 48 / (P.pv ? P.pv.V.z : 1)); if (!ns) return; P.sel = new Set([ns.id]); render(); setTimeout(() => pulse(ns.id, 1200), 60); toast(`${code(ns)} added, the same sign as ${code(S.signs.get(s.id))}. Drag it into place.`, () => undo()); };
    const ul = el.querySelector('[data-unlink]'); if (ul) ul.onclick = () => { const cur = S.signs.get(s.id); const rest = linkedOf(cur); { const g = linkGroup(cur); const own = g && cur.t && g.some(o => o.id !== cur.id && o.n === cur.n) ? { n: takeNum(cur.t, cur.alt || '') } : {}; patchSign(cur.id, { link: '', ...own }, 'Unlinked'); } if (rest.length === 1) put('signs', { ...rest[0], link: '' }); toast(code(cur) + ' is now its own sign.', () => undo()); }; }
  if (false) el.querySelector('#qm').onclick = () => { const cur = S.signs.get(s.id); const more = [...(cur.more || [])]; if (!more.length) return; more.pop(); patchSign(s.id, { more }, 'Copy ' + (more.length + 2) + ' removed'); toast(`${code(cur)}: ${more.length + 1} placed`, () => undo()); };
  el.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { const d = b.dataset.dir; let v = ''; if (d) { const l = dirsOf(s.dir); const i = l.indexOf(d); if (i < 0) l.push(d); else l.splice(i, 1); v = l.join(' '); } patchSign(s.id, { dir: v }); });
  const icp = el.querySelector('#icpick'); if (icp) icp.onclick = () => iconPicker(s);
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.rm; const cur = S.signs.get(s.id); if (P.dadd && P.dadd.set) P.dadd.set.delete(k);
    const f = { icon: { icon: '' }, dir: { dir: '' }, photo: { photo: '' } }[k];
    if (cur[k]) { patchSign(s.id, f, { icon: 'Icon removed', dir: 'Arrows removed', photo: 'Photo removed' }[k]); toast('Removed.', () => undo()); } else renderInsp(); });
  const dh = el.querySelector('#dhist'); if (dh) dh.onclick = () => { P.dhist = !P.dhist; renderInsp(); };
  el.querySelectorAll('[data-spk]').forEach(r => r.onclick = () => { P.spk = r.dataset.spk; renderInsp(); const f = $('#insp [data-ov]'); if (f) { f.focus(); f.select(); } });
  { const f = el.querySelector('[data-ov]'); if (f) { const k = f.dataset.ov; const sp = specOf(t, alt);
      const save = () => { const v = f.value.trim(); f.blur(); setTimeout(renderInsp, 30); const ov = { ...(S.signs.get(s.id).ov || {}) }; for (const [o, n] of Object.entries(OLDLBL)) if (n === k) delete ov[o]; if (!v || v === sp[k]) delete ov[k]; else ov[k] = v; P.spk = null; patchSign(s.id, { ov }, k + (ov[k] != null ? ' set for this sign' : ' back to type spec')); };
      f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { P.spk = null; renderInsp(); } };
      el.querySelector('[data-spdone]').onclick = save; el.querySelector('[data-spcan]').onclick = () => { P.spk = null; renderInsp(); }; } }
  el.querySelectorAll('[data-href]').forEach(b => b.onclick = () => { const k = b.dataset.href; const t0 = typeOf(s.t); const def = (t0 && sxVal(t0, altOf(s), 'affref')) || 'top'; patchSign(s.id, { href: k === def ? '' : k }, 'Height measured to the ' + k + ' of the sign'); });
  el.querySelectorAll('[data-reset]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.reset; const ov = { ...(s.ov || {}) }; for (const [o, n] of Object.entries(OLDLBL)) if (n === k) delete ov[o]; delete ov[k]; P.spk = null; patchSign(s.id, { ov }, k + ' back to type spec'); });
  { const ra = el.querySelector('[data-resetall]'); if (ra) ra.onclick = () => { patchSign(s.id, { ov: {}, drawing: '' }, 'Spec back to the sign type'); toast('Back to the sign type’s spec.', () => undo()); }; }
  { const sd = el.querySelector('[data-sided]'); if (sd) sd.onclick = e => { e.stopPropagation(); const sp0 = specOf(typeOf(s.t), altOf(s))['Sided'] || ''; menuAt(sd, [{ h: 'This sign is' }, ...['Single', 'Double'].map(o => ({ html: `<span class="gl"></span>${o} sided${sp0 && new RegExp(o, 'i').test(sp0) ? '<small>same as type</small>' : ''}`, on: facesOf(S.signs.get(s.id)) === o, act: () => { const ov = { ...(S.signs.get(s.id).ov || {}) }; if (sp0 && new RegExp(o, 'i').test(sp0)) delete ov['Sided']; else ov['Sided'] = o + ' sided'; patchSign(s.id, { ov }, o + ' sided for this sign'); } }))]); }; }
  { const nw = el.querySelector('[data-spnew]'); if (nw) nw.onclick = async () => { const v = await ask('Add a spec line for ' + code(s), [{ label: 'Line', value: '', ph: 'eg. Fixings' }, { label: 'Value', value: '', ph: 'eg. Concealed, tamper-proof' }], 'Add'); if (!v || !v[0].trim() || !v[1].trim()) return; patchSign(s.id, { ov: { ...(S.signs.get(s.id).ov || {}), [v[0].trim()]: v[1].trim() } }, v[0].trim() + ' added for this sign'); }; }
  { const setD = async f => { if (!f) return; f = typeof drawingFile === 'function' ? await drawingFile(f) : f; if (!f) return; const up = await uploadFile(f, { image: true }); if (up) patchSign(s.id, { drawing: up.id }, 'Drawing added for this sign'); };
    const ad = el.querySelector('[data-sdadd]'); if (ad) ad.onclick = async () => setD(await pickFile('image/*,application/pdf'));
    const dd = el.querySelector('[data-sddel]'); if (dd) dd.onclick = () => { patchSign(s.id, { drawing: '' }, 'Drawing back to the type'); toast('Using the type’s drawing again.', () => undo()); };
    const z = el.querySelector('[data-sdz]'); if (z) { z.ondragover = e => { e.preventDefault(); z.classList.add('drop'); }; z.ondragleave = () => z.classList.remove('drop'); z.ondrop = e => { e.preventDefault(); z.classList.remove('drop'); setD(e.dataTransfer.files[0]); }; } }
  { const at = el.querySelector('#addtr'); if (at) at.onclick = () => { P.trOpen = s.id; renderInsp(); setTimeout(() => { const i = document.querySelector('#insp [data-e=trLang]'); if (i) i.focus(); }, 30); }; const rt = el.querySelector('[data-rmtr]'); if (rt) rt.onclick = () => { P.trOpen = null; const c = S.signs.get(s.id); if (c.tr || c.trLang) { patchSign(s.id, { tr: '', trLang: '' }, 'Translation removed'); toast('Translation removed.', () => undo()); } else renderInsp(); }; }
  el.querySelectorAll('[data-e]').forEach(f => {
    f.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Tab' && (f.dataset.e === 'copy' || (f.dataset.e === 'what' && S.signs.get(s.id).nc)) && !e.shiftKey) { e.preventDefault(); f.blur(); const pl = curPlan(); const l = liveSigns().filter(q => q.t && q.plan === (pl && pl.id)).sort(byCode); const nx = l[(l.findIndex(q => q.id === s.id) + 1) % l.length]; if (!nx) return; P.sel = new Set([nx.id]); glideTo(nx); reRender(); setTimeout(() => focusCopy(), 60); return; }
      if (e.key === 'Enter' && !e.shiftKey && f.dataset.e !== 'copy' && f.dataset.e !== 'copyB') { e.preventDefault(); f.blur(); if (f.dataset.e === 'what') setTimeout(() => { const c = $('#insp textarea[data-e=copy]'); if (c) c.focus(); }, 30); }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.blur(); }
      if (e.key === 'Escape') f.blur();
    };
    if (f.tagName === 'TEXTAREA') { const fit = () => { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; }; f.oninput = fit; requestAnimationFrame(fit); }
    f.onchange = () => { const k = f.dataset.e; const cur = S.signs.get(s.id); const wasBad = bad(cur); let v = f.value.trim(); if (k === 'h') v = parseInt(v, 10) || null; const lbl = { what: 'Name', copy: 'Copy', copyB: 'Side B copy', gfx: 'Graphics', tr: 'Translation', trLang: 'Translation language', note: 'Note', h: 'Height' }[k]; patchSign(s.id, { [k]: v }, k === 'note' ? null : lbl + ': ' + (v || 'cleared')); saved(); if (wasBad && !bad({ ...cur, [k]: v })) resolvedMoment(s.id); };
  });
  const add = el.querySelector('#phadd'), rp = el.querySelector('#phrep'), dl = el.querySelector('#phdel');
  const pickPhoto = async () => { const f = await pickFile('image/*'); if (f) addPhoto(s.id, f); };
  if (add) { add.onclick = pickPhoto; add.ondragover = e => { e.preventDefault(); e.stopPropagation(); add.classList.add('over'); }; add.ondragleave = () => add.classList.remove('over'); add.ondrop = e => { e.preventDefault(); e.stopPropagation(); add.classList.remove('over'); const f = [...(e.dataTransfer.files || [])].find(x => /^image\//.test(x.type)); if (f) addPhoto(s.id, f); else toast('Drop an image file (JPG or PNG).'); }; } if (rp) rp.onclick = pickPhoto; if (dl) dl.onclick = () => patchSign(s.id, { photo: '' }, 'Photo removed');
}
const sdotN = st => `<i class="sdot ${esc(st || 'Draft')}"></i>`;
/* type colours. No red: red is kept for things that need action */
const SWATCHES = [['', 'Default'], ['#231f20', 'Black'], ['#868b8e', 'Grey'], ['#0019a8', 'Navy'], ['#0072ce', 'Blue'], ['#00a3e0', 'Sky'], ['#00a19a', 'Teal'], ['#00573f', 'Forest'], ['#00933c', 'Green'], ['#6cbe45', 'Lime'], ['#fccc0a', 'Yellow'], ['#ff6319', 'Orange'], ['#996633', 'Brown'], ['#f4a9be', 'Pink'], ['#e0007a', 'Magenta'], ['#6950a1', 'Purple'], ['#9b0056', 'Maroon'], ['#a7a5a6', 'Black tint'], ['#cfd1d2', 'Grey tint'], ['#99a3dc', 'Navy tint'], ['#99c7eb', 'Blue tint'], ['#99daf3', 'Sky tint'], ['#99d9d7', 'Teal tint'], ['#99bcb2', 'Forest tint'], ['#99d4b1', 'Green tint'], ['#c4e5b5', 'Lime tint'], ['#feeb9d', 'Yellow tint'], ['#ffc1a3', 'Orange tint'], ['#d6c2ad', 'Brown tint'], ['#fbdde5', 'Pink tint'], ['#f399ca', 'Magenta tint'], ['#c3b9d9', 'Purple tint'], ['#d799bb', 'Maroon tint']];
function swatchRow(m) { const cur = m.color || ''; const custom = cur && !SWATCHES.some(s => s[0] === cur); return `<div class="swatches">${SWATCHES.map(([c, n]) => `<button data-col="${c}" class="${cur === c ? 'on' : ''}" title="${n}" aria-label="${n}" style="${c ? `--c:${c}` : ''}">${c ? '' : '<span>/</span>'}</button>`).join('')}<label class="cust ${custom ? 'on' : ''}" title="Custom colour" style="${custom ? `--c:${cur}` : ''}"><input type="color" id="ccol" value="${custom ? cur : '#e62626'}">Custom</label></div>`; }
function fillRow(m) { const cur = markFill(m).pat; return `<div class="fills"><span>Fill</span>${FILLS.map(([k, n]) => `<button data-fill="${k}" class="${cur === k ? 'on' : ''}" title="${n}" aria-label="${n}"><svg viewBox="0 0 22 22" width="22" height="22">${k === 'solid' ? '<rect width="22" height="22" fill="currentColor" fill-opacity=".35"/>' : `<defs>${patDef('fp-' + k, k, 'currentColor', 1)}</defs><rect width="22" height="22" fill="url(#fp-${k})"/>`}</svg></button>`).join('')}</div>`; }
function renderMarkInsp(el, m) {
  const label = mkLabel(m);
  const inside = m.kind === 'zone' ? liveSigns().filter(s => s.plan === m.level && inZone(s.x, s.y, m)) : [];
  el.innerHTML = `<header><b class="mk">${label}</b><button class="x" id="ix" aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button></header>
  <div class="iact"><button data-k="del">Delete ${label.toLowerCase()}</button></div>
  ${m.kind === 'note' ? `<div class="sec"><div class="lab">Note</div><textarea class="ed nnote big" data-k="text" rows="2" placeholder="Write the note">${esc(m.text || '')}</textarea></div>`
      : `<div class="sec"><div class="lab">Name</div><textarea class="ed nnote big" data-k="name" rows="1" placeholder="${m.kind === 'zone' ? 'eg. Foyer' : 'Optional'}">${esc(m.name || '')}</textarea></div>`}
  ${m.pts || m.rect ? `<div class="sec"><p class="soft sm vhelp">Drag a corner to reshape. Drag a small dot on an edge to add a corner. Click a corner and press Delete (or double-click it) to remove it. Drag the line itself to move the whole ${label.toLowerCase()}.</p></div>` : ''}
  ${m.kind === 'line' ? `<div class="sec"><button class="toggle ${m.dash ? 'on' : ''}" id="dash"><i></i>Dashed line</button></div>` : ''}${m.kind === 'zone' ? `<div class="sec"><button class="toggle ${m.shade ? 'on' : ''}" id="zshade"><i></i>Shade this zone</button>${m.shade ? swatchRow(m) + fillRow(m) + `<div class="oprow"><span>Opacity</span><input type="range" id="mop" min="1" max="100" step="1" value="${m.alpha ?? 30}"><span class="mono" id="mopv">${m.alpha ?? 30}%</span></div>` : ''}</div>` : ''}${m.kind === 'area' || m.kind === 'note' ? `<div class="sec"><div class="lab">Colour</div>${swatchRow(m)}${m.kind === 'area' ? fillRow(m) + `<div class="oprow"><span>Opacity</span><input type="range" id="mop" min="1" max="100" step="1" value="${m.alpha ?? 30}"><span class="mono" id="mopv">${m.alpha ?? 30}%</span></div>` : ''}</div>` : ''}
  ${m.kind === 'zone' && inside.length ? `<div class="sec zphase"><div class="lab">Phase</div><button class="v" data-zph data-opener title="Move every sign in this zone to a phase">${esc(commonPhase(inside.map(s => s.id)) ? phName(commonPhase(inside.map(s => s.id))) : 'Mixed phases')}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button><p class="help">Moves all ${inside.length} signs in this zone.</p></div>` : ''}
  ${m.kind === 'zone' ? `<div class="sec"><div class="lab">Signs in this zone · ${inside.length}</div>${inside.sort(byCode).map(s => `<div class="mini" data-go="${s.id}"><span class="mono">${esc(code(s))}</span>${esc(s.what || s.copy || s.note || '')}</div>`).join('') || '<p class="soft">None yet.</p>'}</div>` : ''}`;
  const mop = el.querySelector('#mop'); if (mop) { let orig = null; mop.onkeydown = e => e.stopPropagation(); mop.oninput = () => { const cur = S.marks.get(m.id); if (!orig) orig = JSON.parse(JSON.stringify(cur)); cur.alpha = +mop.value; el.querySelector('#mopv').textContent = mop.value + '%'; P.pv.draw(); }; mop.onchange = () => { const cur = S.marks.get(m.id); const nw = { ...cur }; if (orig) S.marks.set(m.id, orig); orig = null; put('marks', nw); saved(); }; }
  el.querySelector('#ix').onclick = () => { P.mk = null; reRender(); };
  el.querySelector('[data-k=del]').onclick = () => { delDoc('marks', m.id); P.mk = null; if (P.zoneF === m.id) P.zoneF = ''; reRender(); toast(label + ' deleted.', () => put('marks', m)); };
  const f = el.querySelector('textarea[data-k]'); f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.blur(); } }; f.onchange = () => { patch('marks', m.id, { [f.dataset.k]: f.value.trim() }); saved(); };
  const d = el.querySelector('#dash'); if (d) d.onclick = () => patch('marks', m.id, { dash: !m.dash });
  { const zp = el.querySelector('[data-zph]'); if (zp) zp.onclick = () => menuAt(zp, phaseMenuFor(inside.map(s => s.id))); }
  el.querySelectorAll('[data-col]').forEach(b => b.onclick = () => patch('marks', m.id, { color: b.dataset.col }));
  el.querySelectorAll('[data-fill]').forEach(b => b.onclick = () => patch('marks', m.id, { fill: b.dataset.fill }));
  const cc = el.querySelector('#ccol'); if (cc) cc.oninput = cc.onchange = () => patch('marks', m.id, { color: cc.value });
  const zs = el.querySelector('#zshade'); if (zs) zs.onclick = () => patch('marks', m.id, { shade: !m.shade });
  el.querySelectorAll('[data-go]').forEach(r => r.onclick = () => { const s = S.signs.get(r.dataset.go); P.mk = null; P.sel = new Set([s.id]); glideTo(s); reRender(); });
}
/* the drawer shows what matters; the rest appears once it has a value, or when added from "+ Add" */
function dShown(s) {
  if (!P.dadd || P.dadd.id !== s.id) P.dadd = { id: s.id, set: new Set() }; const on = new Set(P.dadd.set);
  if (s.icon) on.add('icon'); if (s.dir) on.add('dir'); if (s.photo) on.add('photo');
  return on;
}
const D_ADD = [['dir', 'Arrows']]; const D_ADDL = { dir: 'reference arrows' }; /* the icon lives next to the code, like a page icon (Vic, Dec 13) */
const dMore = (s, dc) => D_ADD.filter(([k]) => !dc.has(k));
function drawerAct(e, s) {
  const b = e.target.closest('[data-m]'); if (!b) return; const k = b.dataset.m; s = S.signs.get(s.id);
  if (k === 'type') { const t = typeOf(s.t); return menuAt(b, typeItems(s.t, (L, a) => applyType([s.id], L, a), hasSubs(t) ? (s.alt || '') : null)); }
  if (k === 'phase') return menuAt(b, phaseItems(id => { patchSign(s.id, { ph: id }, 'Phase: ' + phName(id)); setTimeout(renderInsp, 60); }, phOf(s)));
  if (k === 'status') return menuAt(b, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, on: s.st === st, act: () => { patchSign(s.id, { st }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(st)); saved(); } }))]);
  if (k === 'flag') { if (s.f) { patchSign(s.id, { f: 0 }, 'Resolved'); resolvedMoment(s.id); } else { P.focusFlag = true; patchSign(s.id, { f: 1 }, 'Flagged to resolve'); } return; }
  if (k === 'del') delSigns([s.id]);
  if (k === 'add') return menuAt(b, [{ h: 'Add to this sign' }, ...dMore(s, dShown(s)).map(([key, l]) => ({ html: esc(l), act: () => { if (key === 'icon') return iconPicker(s); P.dadd.set.add(key); renderInsp(); setTimeout(() => { if (key === 'icon') { const ib = $('#icpick'); if (ib) ib.click(); } if (key === 'photo') { const pb = $('#phadd'); if (pb) pb.click(); } }, 30); } }))]);
}
function resolvedMoment(id) { setTimeout(() => { const s = S.signs.get(id); if (!s || bad(s)) return; pulse(id, 900); const n = liveSigns().filter(bad).length; toast(n ? code(s) + ' is clear. ' + n + ' left to resolve.' : 'Nothing left to resolve. Ready for review.'); }, 30); }
function focusCopy() { const ta = $('#insp textarea[data-e=what]') || $('#insp textarea[data-e=copy]'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
async function addPhoto(id, file) { const up = await uploadFile(file, { image: true }); if (up) { patchSign(id, { photo: up.id }, 'Site photo added'); toast('Photo added to ' + code(S.signs.get(id)) + '.'); } }
function iconPicker(s) {
  closeMenus(); const m = document.createElement('div'); m.className = 'pop icons';
  m.innerHTML = `<div class="ph">Icon for ${esc(code(s))}<button data-ic="" class="inone">No icon</button></div><p class="inote">Pick an icon to help you spot this sign quickly on the plan and in lists. It’s for reference only, not the icon on the sign.</p><input class="isearch" placeholder="Search icons" aria-label="Search icons"><div class="ibody">${ICON_GROUPS.map(([g, ks]) => `<div class="ig"><div class="igh">${esc(g)}</div><div class="igrid">${ks.map(k => `<button data-ic="${k}" data-n="${esc(ICONS[k][0].toLowerCase())}" class="${s.icon === k ? 'on' : ''}" title="${esc(ICONS[k][0])}">${ico(k, 24)}<span>${ICONS[k][0]}</span></button>`).join('')}</div></div>`).join('')}</div>`;
  document.body.appendChild(m); m.style.position = 'fixed'; m.style.right = '460px'; m.style.top = '112px'; m.style.zIndex = 40; m.onpointerdown = ev => ev.stopPropagation();
  const q = m.querySelector('.isearch'); q.focus(); q.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') closeMenus(); if (ev.key === 'Enter') { const f = m.querySelector('.ibody button:not([hidden])'); if (f) f.click(); } };
  q.oninput = () => { const v = q.value.trim().toLowerCase(); m.querySelectorAll('.ibody button').forEach(b => b.hidden = !!v && !b.dataset.n.includes(v) && !b.dataset.ic.includes(v)); m.querySelectorAll('.ig').forEach(g => g.hidden = !g.querySelector('button:not([hidden])')); };
  m.onclick = ev => { const b = ev.target.closest('[data-ic]'); if (!b) return; patchSign(s.id, { icon: b.dataset.ic }); closeMenus(); saved(); };
}

/* ---------- navigation helpers ---------- */
function freeArea() { const pv = P.pv, I = pv.inset || { l: 0, r: 0, t: 0, b: 0 }; return { cx: I.l + (pv.W - I.l - I.r) / 2, cy: I.t + (pv.H - I.t - I.b) / 2, l: I.l, r: pv.W - I.r, t: I.t, b: pv.H - I.b }; }
function glideTo(s) { const pv = P.pv; if (!pv) return; setInsets(); const A = freeArea(), z = pv.V.z; pv.glide({ z, x: A.cx - s.x * z, y: A.cy - s.y * z }); pulse(s.id); }
function keepVisible(s) { const pv = P.pv; if (!pv) return; setInsets(); const A = freeArea(), X = pv.sx(s.x), Y = pv.sy(s.y); let dx = 0, dy = 0; if (X > A.r - 60) dx = A.r - 60 - X; if (X < A.l + 60) dx = A.l + 60 - X; if (Y < A.t + 60) dy = A.t + 60 - Y; if (Y > A.b - 30) dy = A.b - 30 - Y; if (dx || dy) pv.glide({ z: pv.V.z, x: pv.V.x + dx, y: pv.V.y + dy }); }
function showSignOnPlan(id) { const s = S.signs.get(id); if (!s) return; S.plan = s.plan; P.zoneF = ''; P.mk = null; P.sel = new Set([id]); P.tool = 'select'; setStage('plan'); setTimeout(() => { if (P.pv) { P.pv.fitted = s.plan; P.pv.fit(false); glideTo(s); } }, 120); }
function zoneFit(z) { const pv = P.pv; const [x, y, w, h] = zoneBox(z); pv.fit(true, [x - w * .08, y - h * .08, w * 1.16, h * 1.16]); }

/* ---------- plan management ---------- */
function planMenu(btn) {
  /* the plan switcher: pick a plan, or manage them all in one place */
  const pl = curPlan();
  menuAt(btn, [{ h: 'Plans' }, ...plansSorted().map(p => ({ html: `<span class="gl"></span>${esc(p.name)}<small>${liveSigns().filter(s => s.plan === p.id).length}</small>`, on: pl && p.id === pl.id, act: () => { S.plan = p.id; P.sel = new Set(); P.mk = null; P.zoneF = ''; renderPlanStage(); } })), { sep: 1 },
    { html: '<span class="gl"></span>All plans<small>add, update, reorder</small>', act: () => openPlans() },
    ...(pl ? [{ html: '<span class="gl"></span>Edit drawing of ' + esc(pl.name) + '<small>pieces, whiteout</small>', act: () => arrangePlan(pl) }] : []),
    ...(pl ? [{ html: '<span class="gl">+</span>Add a drawing to ' + esc(pl.name) + '<small>piece</small>', act: () => addPieceFlow(pl) }] : []),
    { html: '<span class="gl">+</span>Add as a new plan<small>from a PDF</small>', act: () => uploadPlanFlow() }], false, $('#stage'));
}
/* ---------- versions of a drawing ---------- */
const viewIdx = pl => { const n = pl.revs.length; const v = P.vrev[pl.id]; return v != null && v < n ? v : n - 1; };
const revDate = r => r && r.at ? new Date(r.at).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const CMP_TINT = '#2F5BFF';
/* comparing: signs that moved since the newer drawing came in show where they were, in blue, with a dashed line to where they are now */
function movedList(pl) { const vi = viewIdx(pl); if (!P.cmp || vi < 1) return []; const T = pl.revs[vi].at || 0; return liveSigns().filter(x => x.plan === pl.id && !(x.created && x.created > T)).map(x => ({ x, o: posAt(x, T) })).filter(m => Math.hypot(m.o[0] - m.x.x, m.o[1] - m.x.y) > .5); }
function movedSvg(pv, pl, list) {
  let s = ''; for (const { x, o } of movedList(pl)) { const ax = pv.sx(o[0]), ay = pv.sy(o[1]), bx = pv.sx(x.x), by = pv.sy(x.y); const c = code(x); const tw = Math.max(30, c.length * 7.3 + 14);
    s += `<g pointer-events="none"><line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${CMP_TINT}" stroke-width="1.5" stroke-dasharray="5 4"/><g transform="translate(${ax.toFixed(1)},${ay.toFixed(1)})"><line y1="0" y2="-11" stroke="${CMP_TINT}" stroke-width="1.5"/><circle r="2.5" fill="${CMP_TINT}"/><rect x="${-tw / 2}" y="-37" width="${tw}" height="24" rx="12" fill="#fff" stroke="${CMP_TINT}" stroke-width="1.5" stroke-dasharray="3 2"/><text y="-21" text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="700" fill="${CMP_TINT}">${esc(c)}</text></g></g>`; }
  return s;
}
/* a banner that says which mode the plan is in, with the way out */
function renderVmode(pl) {
  const el = $('#vmode'), st = $('#stage'); if (!el) return;
  const on = pl && !(P.align && P.align.plan === pl.id); const vi = on ? viewIdx(pl) : 0; const latest = !on || vi === pl.revs.length - 1; const cmp = on && P.cmp && vi > 0;
  if (!on || (latest && !cmp)) { el.hidden = true; el.innerHTML = ''; st && st.classList.remove('vmode'); return; }
  const nm = revName(pl.revs[vi], vi);
  el.hidden = false; st && st.classList.add('vmode');
  el.innerHTML = `<span class="vm-k">${cmp ? 'Comparing' : 'Older revision'}</span>`
    + (cmp ? `<span class="vm-l"><i class="sw ink"></i>${esc(nm)}</span><span class="vm-l"><i class="sw cmp"></i>${esc(revName(pl.revs[vi - 1], vi - 1))}${(n => n ? ` · ${n} moved ${n === 1 ? 'sign' : 'signs'}` : '')(movedList(pl).length)}</span>` : `<span class="vm-l">${esc(nm)} · signs and edits still save to the latest</span>`)
    + (cmp ? '<button id="vm-stop">Stop comparing</button>' : '')
    + (!latest ? '<button id="vm-latest">Back to latest</button>' : '');
  const sb = $('#vm-stop'); if (sb) sb.onclick = () => { P.cmp = false; renderPlanStage(); };
  const lb = $('#vm-latest'); if (lb) lb.onclick = () => { delete P.vrev[pl.id]; P.cmp = false; P.pv.fitted = null; renderPlanStage(); };
}
function renderVbox(pl) {
  renderVmode(pl);
  const vb = $('#vbox'), bk = $('#vback'); if (!vb) return;
  if (!pl || P.align && P.align.plan === pl.id || pl.revs.length < 2) { vb.hidden = true; bk.hidden = true; return; }
  const vi = viewIdx(pl), latest = vi === pl.revs.length - 1, r = pl.revs[vi];
  vb.hidden = false; vb.classList.toggle('old', !latest); vb.innerHTML = `<b>${esc(revName(r, vi))}${latest ? '' : ' · older'}${P.cmp && vi > 0 ? ' · comparing' : ''}</b><span><svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></span>`;
  bk.hidden = true; /* the mode banner carries Back to latest */
}
function versionMenu(btn) {
  const pl = curPlan(); if (!pl) return; const vi = viewIdx(pl); const n = pl.revs.length;
  const items = [{ h: 'Revisions of ' + pl.name }];
  for (let i = n - 1; i >= 0; i--) { const r = pl.revs[i]; items.push({ html: `<span class="gl">${i === n - 1 ? '●' : ''}</span>${esc(revName(r, i))}${i === n - 1 ? ' (latest)' : ''}<small>${esc(revDate(r))}</small>`, on: i === vi, act: () => { if (i === n - 1) delete P.vrev[pl.id]; else P.vrev[pl.id] = i; if (i === 0) P.cmp = false; P.pv.fitted = null; renderPlanStage(); } }); }
  items.push({ sep: 1 });
  if (vi > 0) items.push({ html: `<span class="gl">${P.cmp ? '✓' : ''}</span>Compare with ${esc(revName(pl.revs[vi - 1], vi - 1))}<small>shows it in blue on top</small>`, act: () => { P.cmp = !P.cmp; renderPlanStage(); } });
  items.push({ html: '<span class="gl">+</span>Update drawing<small>new version from the architect</small>', act: () => revisionFlow(pl) });
  items.push({ html: '<span class="gl"></span>Rename this revision', act: async () => { const v = await ask('Rename revision', [{ label: 'Revision name', value: revName(pl.revs[vi], vi), ph: 'eg. Developed design' }]); if (v && v[0]) { const revs = pl.revs.map((r, i) => i === vi ? { ...r, label: v[0] } : r); put('plans', { ...S.plans.get(pl.id), revs }); renderPlanStage(); } } });
  if (n > 1) items.push({ html: '<span class="gl"></span>Delete this revision', danger: 1, act: async () => { const r = pl.revs[vi]; if (!await confirmBox('Delete ' + revName(r, vi) + '?', 'The drawing is removed from ' + pl.name + '. Signs and marks stay where they are. This cannot be undone.', 'Delete revision')) return; const revs = pl.revs.filter((x, i) => i !== vi); put('plans', { ...S.plans.get(pl.id), revs }); delete P.vrev[pl.id]; P.cmp = false; P.pv.fitted = null; renderPlanStage(); } });
  menuAt(btn, items, false, $('#stage'));
}
async function deletePlan(pl) {
  const n = liveSigns().filter(s => s.plan === pl.id).length;
  if (!await confirmBox('Delete ' + pl.name + '?', `This removes the plan${n ? ` and its ${n} marks` : ''}. Sign numbers stay retired. This cannot be undone.`, 'Delete plan')) return;
  liveSigns().filter(s => s.plan === pl.id).forEach(s => put('signs', { ...s, del: now(), hist: hist(s, 'Plan deleted') }));
  [...S.marks.values()].filter(m => m.level === pl.id).forEach(m => delDoc('marks', m.id)); delDoc('plans', pl.id); S.plan = null; renderPlanStage();
}
async function readPdf(file) { const lib = pdfLib(); if (!lib) { toast('The PDF library did not load. Check your connection and reload.'); return null; } try { const buf = await file.arrayBuffer(); const doc = await lib.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise; return { buf, doc }; } catch (e) { toast('That PDF could not be read.'); return null; } }
async function pagePicker(doc, multi, title, fileBase) {
  /* every page is listed; thumbnails draw as they scroll into view, so big drawing sets stay quick (Vic, Dec 22) */
  const n = doc.numPages; let labels = null; try { labels = await doc.getPageLabels(); } catch (e) { }
  if (doc.numPages === 1 && multi) return [{ page: 1, name: labels && labels[0] && !/^\d+$/.test(labels[0]) ? labels[0] : fileBase }];
  return new Promise(res => {
    const { el } = modal(`<h2>${esc(title)}</h2><p>${multi ? 'Click the pages you want as plans and name each one. Leave the cover and other pages unticked.' : 'Click the page you want.'}</p>${n > 12 ? `<div class="pgjump"><label>Go to page <input type="number" min="1" max="${n}" id="pgj" placeholder="1–${n}"></label><span class="soft">${n} pages</span></div>` : ''}<div class="pages">${Array.from({ length: n }, (_, k) => `<label data-pg="${k + 1}"><span class="pgn">${k + 1}</span><canvas></canvas><div class="prow"><input type="${multi ? 'checkbox' : 'radio'}" name="pg" value="${k + 1}">${multi ? `<input type="text" value="${esc(labels && labels[k] && !/^\d+$/.test(labels[k]) ? labels[k] : '')}" placeholder="Name, eg. Ground floor" data-nm="${k + 1}">` : `<span class="mono">Page ${k + 1}</span>`}</div></label>`).join('')}</div><div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri" id="mok">${multi ? 'Add plans' : 'Use this page'}</button></div>`, { wide: true, onClose: () => res(null) });
    const sync = () => { $$('.pages label', el).forEach(l => l.classList.toggle('on', l.querySelector('input[name=pg]').checked)); const c = $$('input[name=pg]:checked', el).length; const ok = el.querySelector('#mok'); ok.disabled = !c; ok.textContent = multi ? (c ? `Add ${c} plan${c > 1 ? 's' : ''}` : 'Pick a page') : (c ? 'Use this page' : 'Pick a page'); };
    el.onchange = sync; el.oninput = e => { const nm = e.target.closest('[data-nm]'); if (nm && nm.value.trim()) { const cb = el.querySelector(`input[name=pg][value="${nm.dataset.nm}"]`); if (cb && !cb.checked) { cb.checked = true; sync(); } } };
    sync();
    { const j = el.querySelector('#pgj'); if (j) j.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); const k = Math.max(1, Math.min(n, +j.value || 1)); const t = el.querySelector(`[data-pg="${k}"]`); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1200); } }; }
    const drawn = new Set(); const draw = async k => { if (drawn.has(k) || !el.isConnected) return; drawn.add(k); try { const pg = await doc.getPage(k); const vp1 = pg.getViewport({ scale: 1 }); const vp = pg.getViewport({ scale: 260 / vp1.width }); const c = el.querySelector(`[data-pg="${k}"] canvas`); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } catch (e) { } };
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(+e.target.dataset.pg); } }), { root: el.querySelector('.pages'), rootMargin: '600px' }); $$('.pages label', el).forEach(l => io.observe(l)); }
    else (async () => { for (let k = 1; k <= n; k++) await draw(k); })();
    if (false) (async () => { for (let k = 1; k <= n; k++) { if (!el.isConnected) return; try { const pg = await doc.getPage(k); const vp1 = pg.getViewport({ scale: 1 }); const vp = pg.getViewport({ scale: 260 / vp1.width }); const c = el.querySelector(`[data-pg="${k}"] canvas`); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } catch (e) { } } })();
    el.querySelector('#mok').onclick = () => { const picked = $$('input[name=pg]:checked', el).map(x => ({ page: +x.value, name: ((el.querySelector(`[data-nm="${x.value}"]`) || {}).value || '').trim() || (fileBase + (doc.numPages > 1 ? ' p' + x.value : '')) })); if (!picked.length) return; $('#modal').hidden = true; $('#modal').innerHTML = ''; res(picked); };
  });
}
async function uploadPlanFlow(file) {
  const f = file || await pickFile('application/pdf,.pdf'); if (!f) return;
  const r = await readPdf(f); if (!r) return;
  const picked = await pagePicker(r.doc, true, 'Add plans from ' + f.name, f.name.replace(/\.pdf$/i, '')); if (!picked) return;
  const up = await uploadFile(f); if (!up) return; PDFC.docs.set(up.id, Promise.resolve(r.doc));
  let order = S.plans.size, first = null;
  for (const p of picked) { const pg = await r.doc.getPage(p.page); const vp = pg.getViewport({ scale: 1 }); const pl = { id: uid('l'), name: p.name, order: order++, created: now(), revs: [{ asset: up.id, page: p.page, label: 'Revision 1', at: now(), T: I, w: vp.width, h: vp.height, file: f.name }] }; put('plans', pl); first = first || pl.id; }
  S.plan = first; P.sel = new Set(); P.zoneF = ''; toast(picked.length + (picked.length > 1 ? ' plans' : ' plan') + ' added.'); if (S.stage !== 'plan') setStage('plan'); else renderPlanStage();
}
async function revisionFlow(pl) {
  const f = await pickFile('application/pdf,.pdf'); if (!f) return; const r = await readPdf(f); if (!r) return;
  let page = 1; if (r.doc.numPages > 1) { const p = await pagePicker(r.doc, false, 'Updated drawing for ' + pl.name); if (!p) return; page = p[0].page; }
  const up = await uploadFile(f); if (!up) return; PDFC.docs.set(up.id, Promise.resolve(r.doc));
  const pg = await r.doc.getPage(page); const vp = pg.getViewport({ scale: 1 });
  /* same sheet size as the current drawing: drop it in the same place and just ask if it sits right */
  const cur = lastRev(pl) || {}; const same = cur.w && cur.h && Math.abs(vp.width / cur.w - 1) < .02 && Math.abs(vp.height / cur.h - 1) < .02;
  P.sel = new Set(); P.mk = null; P.tool = 'select'; delete P.vrev[pl.id]; P.cmp = false; P.align = { plan: pl.id, rev: { asset: up.id, page, label: 'Revision ' + (pl.revs.length + 1), at: now(), w: vp.width, h: vp.height, file: f.name }, step: same ? 4 : 0, old: [], neu: [], ...(same ? { T: (cur.T || I).slice(), auto: 1 } : {}) }; if (same && cur.crop) P.align.rev.crop = cur.crop.map(q => q.slice());
  renderPlanStage();
}
function alignHint() {
  const a = P.align;
  if (a.auto) return `<div class="alhint"><b>Does the new drawing sit on the old one?</b><span class="why">The new drawing is <b class="tnew">blue</b>. The old one is <b class="told">grey</b>. Walls should line up.</span>
    <span class="btns"><button id="al-keep" class="pri">Yes, use it</button><button id="al-redo">No, line it up</button><button id="al-cancel">Cancel</button></span></div>`; const st = a.step < 2 ? 1 : a.step < 4 ? 2 : 3; const pc = a.mode === 'piece';
  const pts = (n, done) => [1, 2].map(k => `<i class="${k <= done ? 'ok' : ''}">${k <= done ? '✓' : k}</i>`).join('');
  const step = (k, html, tip) => `<li class="${k === st ? 'now' : k < st ? 'done' : ''}"><span class="no">${k < st ? '✓' : k}</span><span>${html}${tip && k === st ? `<em class="tip">Tip: ${tip}</em>` : ''}</span></li>`;
  const ends = n => st === n ? ` <span class="pts">${pts(2, n === 1 ? a.step : a.step - 2)}</span>` : '';
  return `<div class="alhint"><b>${pc ? 'Line up the piece' : 'Line up the new drawing'}</b><span class="why">${pc ? 'So it joins the drawing in the right place.' : 'So your signs stay in the right place.'}</span>
    <ol>${step(1, (pc ? 'Draw a line along a wall that is on both the drawing and the piece. Click one end, then the other.' : 'Draw a line along a wall on the <b>current</b> drawing. Click one end, then the other.') + ends(1), pc ? 'a long wall works best.' : 'pick a long wall that won’t change between drawings, like an outside wall.')}
    ${step(2, (pc ? 'Draw the <b>same line</b> on the piece.' : 'Draw the <b>same line</b> on the new drawing.') + ends(2), 'start from the same end.')}
    ${step(3, `Check they match. ${pc ? 'The piece' : 'New'} is <b class="tnew">blue</b>, ${pc ? 'the drawing' : 'current'} is <b class="told">grey</b>. Drag or resize to adjust.`, 'arrow keys nudge it.')}</ol>
    <span class="btns">${st === 3 ? '<button id="al-keep" class="pri">Keep it</button><button id="al-redo">Start again</button>' : ''}<button id="al-cancel">Cancel</button>${st < 3 ? '<button id="al-hand" class="lk">or place it by hand</button>' : ''}</span></div>`;
}
/* the line-up is one straight line: the second end snaps level or upright to the first (Alt for free), and the match never turns the drawing */
function alSnap(a0, p, free) { if (!a0 || free) return p; const dx = p[0] - a0[0], dy = p[1] - a0[1]; const ang = Math.abs(Math.atan2(dy, dx)) * 180 / Math.PI; if (ang < 12 || ang > 168) return [p[0], a0[1]]; if (Math.abs(ang - 90) < 12) return [a0[0], p[1]]; return p; }
function lineMatch(n0, n1, o0, o1) { const ln = Math.hypot(n1[0] - n0[0], n1[1] - n0[1]), lo = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]); const k = ln ? lo / ln : 1; const mn = [(n0[0] + n1[0]) / 2, (n0[1] + n1[1]) / 2], mo = [(o0[0] + o1[0]) / 2, (o0[1] + o1[1]) / 2]; return [k, 0, 0, k, mo[0] - k * mn[0], mo[1] - k * mn[1]]; }
function alignClick(p, free) {
  const a = P.align;
  if (a.step < 2) { const T = (lastRev(curPlan()).T || I); a.old.push(a.step === 1 ? alSnap(a.old[0], p, free) : p); a.step++; if (a.step === 2) { a.oldT = T; syncPlanLayers(); } }
  else if (a.step < 4) { a.neu.push(a.step === 3 ? alSnap(a.neu[0], p, free) : p); a.step++; if (a.step === 4) { a.T = lineMatch(a.neu[0], a.neu[1], a.old[0], a.old[1]); P.pv.fitted = null; syncPlanLayers(); } }
  a.cur = null; renderTb(); P.pv.draw();
}
function acceptRevision() {
  const a = P.align;
  if (a.mode === 'piece') { P.align = null; if (P.piece) P.piece.p.T = a.T; P.pv.fitted = null; renderPlanStage(); return; } const pl = S.plans.get(a.plan); P.align = null;
  put('plans', { ...pl, revs: [...pl.revs, { ...a.rev, T: a.T }] });
  /* lined up by hand: the signs may have shifted, so flag them to check. Dropped straight in: nothing to check */
  let n = 0; if (!a.auto) for (const s of liveSigns()) if (s.plan === pl.id) { patchSign(s.id, { f: 1, note: s.note || 'Check position on updated drawing (' + a.rev.label + ')' }, 'Plan updated to ' + a.rev.label + ', position to check'); n++; }
  toast(pl.name + ' updated to ' + a.rev.label + '.' + (n ? ' ' + n + ' signs flagged: check each is still in the right spot.' : ' Your signs stayed put.')); P.pv.fitted = null; renderPlanStage();
}

/* ---------- input ---------- */
function bindPlanStage() {
  const stage = $('#stage'), pv = P.pv;
  const pt = e => { const r = stage.getBoundingClientRect(); return pv.toView(e.clientX - r.left, e.clientY - r.top); };
  const UI = '.float,.bulk,.menu,.pop,.empty-plan,.firstcta';
  /* right-click on the plan: a pin, a zone/note/line, or the empty plan (menus live in ctxmenu.js) */
  stage.addEventListener('contextmenu', e => {
    if (e.target.closest(UI) || !window.ctxPlan) return; e.preventDefault(); if (P.draft || P.align) return;
    const p = pt(e); const bp = [pv.bx(p[0]), pv.by(p[1])]; const g = e.target.closest('g[data-id]'), mk = e.target.closest('g[data-mk]');
    if (g) { const id = g.dataset.id; if (!P.sel.has(id)) { P.sel = new Set([id]); P.mk = null; renderTree(); renderInsp(); pv.draw(); } return ctxSign(e, id); }
    if (mk) return ctxMark(e, mk.dataset.mk);
    ctxPlan(e, bp);
  });
  stage.addEventListener('pointerdown', e => {
    if (e.button === 2) return;
    if (e.target.closest(UI)) return; if (e.altKey) e.preventDefault(); closeMenus(); const p = pt(e); const pl = curPlan(); if (!pl) return;
    if (P.align && !(e.button === 1 || P.tool === 'hand' || P.space)) {
      if (P.align.step >= 4) { const h = e.target.closest('[data-ah]'); const T0 = P.align.T.slice(); if (h) { const i = +h.dataset.ah; const cs = alCorners(); P.drag = { kind: 'ascale', o: cs[(i + 2) % 4], c: cs[i], T0 }; } else P.drag = { kind: 'amove', s: p, T0 }; stage.setPointerCapture(e.pointerId); return; }
      alignClick([pv.bx(p[0]), pv.by(p[1])], e.altKey); return; }
    if (P.piece && e.button !== 1 && !P.space && piecePointer('down', e, p, pv, stage)) return;
    if (e.button === 1 || P.tool === 'hand' || P.space) { e.preventDefault(); P.drag = { kind: 'pan', s: p, v: { ...pv.V } }; stage.classList.add('panning'); stage.setPointerCapture(e.pointerId); return; }
    const g = e.target.closest('g[data-id]'), mk = e.target.closest('g[data-mk]');
    const bp = [pv.bx(p[0]), pv.by(p[1])];
    if (P.tool === 'mark') { const t = typeOf(P.armed); const f = { plan: pl.id, x: bp[0], y: bp[1], t: t ? t.letter : '' }; if (t) { f.n = takeNum(t.letter); f.sp = 0; } else f.sp = takeSpot(); const s = newSign(f); P.sel = new Set([s.id]); P.ghost = null; P.settle[s.id] = performance.now() + 260; renderTree(); renderTb(); pv.draw(); return; }
    if (P.tool === 'note') { const m = { id: uid('m'), kind: 'note', level: pl.id, pt: bp, text: '', created: now() }; put('marks', m); P.mk = m.id; P.tool = 'select'; renderPlanStage(); setTimeout(() => { const f = $('#insp textarea[data-k]'); if (f) f.focus(); }, 60); return; }
    if (P.inst) { const s0 = S.signs.get(P.inst); P.inst = null; stage.classList.remove('placing'); $('#hint').innerHTML = ''; if (s0) { const more = [...(s0.more || []), bp]; patchSign(s0.id, { more, qty: 1 + more.length }, 'Placed copy ' + (more.length + 1)); toast(code(s0) + ' now placed ' + (more.length + 1) + ' times.', () => undo()); } renderPlanStage(); return; }
    if (P.tool === 'rect' || P.tool === 'ellipse') { P.drag = { kind: 'shape', sh: P.tool, a: p, b: p, sq: e.shiftKey }; stage.setPointerCapture(e.pointerId); return; }
    if (P.tool === 'span') { if (!P.draft) P.draft = { kind: P.spanFor.k === 'run' ? 'line' : 'area', span: P.spanFor, pts: [] }; P.draft.pts.push(e.shiftKey ? snap45(lastPt(), bp) : bp); renderTb(); pv.draw(); return; }
    if (P.tool === 'area' || P.tool === 'line' || P.tool === 'zone' || P.tool === 'wo') { if (!P.draft) P.draft = { kind: P.tool, pts: [] }; P.draft.pts.push(e.shiftKey ? snap45(lastPt(), bp) : bp); renderTb(); pv.draw(); return; }
    { const sv = e.target.closest('[data-spv],[data-spm]'); if (sv) { e.preventDefault(); const [kk, id] = sv.dataset.spk.split(':'); const own = kk === 's' ? S.signs.get(id) : S.marks.get(id); if (own && own.span) { const orig = JSON.parse(JSON.stringify(own.span)); let i = +(sv.dataset.spv ?? sv.dataset.spm); if (sv.dataset.spm != null) { own.span = { ...own.span, pts: [...own.span.pts.slice(0, i + 1), [pv.bx(p[0]), pv.by(p[1])], ...own.span.pts.slice(i + 1)] }; i++; } P.drag = { kind: 'spv', kk, id, i, orig, moved: sv.dataset.spm != null }; stage.setPointerCapture(e.pointerId); pv.draw(); return; } } }
    { const nr = e.target.closest('[data-nrs]'); const m = nr && S.marks.get(nr.dataset.nrs); if (m) { e.preventDefault(); P.drag = { kind: 'nres', id: m.id, K: +nr.dataset.k, fx: +nr.dataset.fx, fy: +nr.dataset.fy, c: nr.dataset.c === '1', orig: JSON.parse(JSON.stringify(m)), moved: false }; stage.setPointerCapture(e.pointerId); return; } }
    { const sc = e.target.closest('[data-sc]'); const m = sc && P.mk && S.marks.get(P.mk); if (m && m.pts) { e.preventDefault(); const bb = bboxOf(m.pts), i = +sc.dataset.sc; const o = [[bb[2], bb[3]], [bb[0], bb[3]], [bb[0], bb[1]], [bb[2], bb[1]]][i]; P.drag = { kind: 'mscale', id: m.id, o, bb, orig: JSON.parse(JSON.stringify(m)), moved: false }; stage.setPointerCapture(e.pointerId); return; } }
    const vx = e.target.closest('[data-vx]'), vm = e.target.closest('[data-vm]');
    if (vx && P.mk) { const i = +vx.dataset.vx, t = performance.now(), L = P.lastVx; P.lastVx = { i, t, id: P.mk }; P.vsel = { id: P.mk, i }; if (L && L.i === i && L.id === P.mk && t - L.t < 380) { P.lastVx = null; removeVertex(S.marks.get(P.mk), i); return; } }
    if ((vx || vm) && P.mk) { const m = S.marks.get(P.mk); if (m) { const orig = JSON.parse(JSON.stringify(m)); const pts = mkPts(m).map(q => q.slice()); let i = +(vx || vm).dataset[vx ? 'vx' : 'vm']; if (vm) { i = i + 1; pts.splice(i, 0, bp); } const live = { ...m, pts }; delete live.rect; S.marks.set(m.id, live); P.drag = { kind: 'vtx', id: m.id, i, orig, moved: !!vm }; stage.setPointerCapture(e.pointerId); pv.draw(); return; } }
    if (g && g.dataset.k != null && !e.shiftKey) { const id = g.dataset.id, k = +g.dataset.k; const s0 = S.signs.get(id); if (s0 && s0.more && s0.more[k]) { P.mk = null; P.sel = new Set([id]); P.drag = { kind: 'inst', id, k, s: p, orig: s0.more[k].slice(), o0: JSON.parse(JSON.stringify(s0)), moved: false }; stage.setPointerCapture(e.pointerId); renderTree(); renderInsp(); pv.draw(); return; } }
    if (g) { const id = g.dataset.id; P.mk = null; if (e.shiftKey) { P.sel.has(id) ? P.sel.delete(id) : P.sel.add(id); } else if (!P.sel.has(id)) P.sel = new Set([id]); P.drag = { kind: 'move', alt: e.altKey, s: p, ids: [...P.sel], osp: [...P.sel].map(id => { const q = S.signs.get(id); return q && q.span ? JSON.parse(JSON.stringify(q.span)) : null; }), orig: [...P.sel].map(i => { const q = S.signs.get(i); return [q.x, q.y]; }), moved: false }; stage.setPointerCapture(e.pointerId); renderTree(); renderInsp(); pv.draw(); return; }
    if (mk) { const m = S.marks.get(mk.dataset.mk); if (m) { P.sel = new Set(); P.mk = m.id; P.drag = { kind: 'mmove', alt: e.altKey, s: p, m: JSON.parse(JSON.stringify(m)), moved: false }; stage.setPointerCapture(e.pointerId); renderTree(); renderInsp(); pv.draw(); return; } }
    P.mk = null; P.drag = { kind: 'marquee', a: p, b: p, moved: false, add: e.shiftKey ? new Set(P.sel) : new Set() }; stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    const p = pt(e); const d = P.drag;
    if (P.piece && (!d || d.kind === 'piece') && piecePointer('move', e, p, pv, stage)) return;
    if (!d) {
      if (P.align && (P.align.step === 1 || P.align.step === 3)) { P.align.cur = [pv.bx(p[0]), pv.by(p[1])]; P.align.free = e.altKey; pv.draw(); }
      if (P.tool === 'mark') { P.ghost = e.target.closest('g[data-id],' + UI) ? null : p; pv.draw(); }
      if (P.draft) { const c = [pv.bx(p[0]), pv.by(p[1])]; P.draft.cur = e.shiftKey ? snap45(lastPt(), c) : c; pv.draw(); }
      const g = e.target.closest('g[data-id]'); const h = g ? g.dataset.id : null; if (h !== P.hover) { P.hover = h; pv.draw(); rowHover(h, true); } return;
    }
    if (d.kind === 'amove') { const T = d.T0.slice(); T[4] += (p[0] - d.s[0]) / pv.V.z; T[5] += (p[1] - d.s[1]) / pv.V.z; P.align.T = T; syncPlanLayers(); return; }
    if (d.kind === 'ascale') { const b = [pv.bx(p[0]), pv.by(p[1])]; const k0 = Math.hypot(d.c[0] - d.o[0], d.c[1] - d.o[1]) || 1; const k = Math.max(.02, Math.hypot(b[0] - d.o[0], b[1] - d.o[1]) / k0); P.align.T = mul([k, 0, 0, k, d.o[0] - k * d.o[0], d.o[1] - k * d.o[1]], d.T0); syncPlanLayers(); return; }
    if (d.kind === 'pan') { pv.V.x = d.v.x + p[0] - d.s[0]; pv.V.y = d.v.y + p[1] - d.s[1]; pv.draw(); return; }
    if (d.kind === 'spv') { const own = d.kk === 's' ? S.signs.get(d.id) : S.marks.get(d.id); if (!own || !own.span) return; const pts = own.span.pts.slice(); { const c = [pv.bx(p[0]), pv.by(p[1])]; pts[d.i] = e.shiftKey && (pts[d.i - 1] || pts[d.i + 1]) ? snap45(pts[d.i - 1] || pts[d.i + 1], c) : c; } own.span = { ...own.span, pts }; d.moved = true; pv.draw(); return; }
    if (d.kind === 'nres') { const m = S.marks.get(d.id); if (!m) return; const f = d.c ? 2 : 1; m.nw = Math.max(60, Math.abs(p[0] - d.fx) * f / d.K); m.nh = Math.max(26, Math.abs(p[1] - d.fy) * f / d.K); d.moved = true; pv.draw(); return; }
    if (d.kind === 'mscale') { const m = S.marks.get(d.id); if (!m) return; const b = [pv.bx(p[0]), pv.by(p[1])]; const [ox, oy] = d.o, W = d.bb[2] - d.bb[0] || 1, H = d.bb[3] - d.bb[1] || 1; let sx = (b[0] - ox) / ((ox === d.bb[0] ? d.bb[2] : d.bb[0]) - ox || 1), sy = (b[1] - oy) / ((oy === d.bb[1] ? d.bb[3] : d.bb[1]) - oy || 1); if (e.shiftKey) { const k = Math.max(Math.abs(sx), Math.abs(sy)); sx = Math.sign(sx || 1) * k; sy = Math.sign(sy || 1) * k; } if (Math.abs(sx * W) < 4 || Math.abs(sy * H) < 4) return; m.pts = d.orig.pts.map(q => [ox + (q[0] - ox) * sx, oy + (q[1] - oy) * sy]); d.moved = true; pv.draw(); return; }
    if (d.kind === 'vtx') { const m = S.marks.get(d.id); if (m) { const c = [pv.bx(p[0]), pv.by(p[1])], nb = m.pts[d.i - 1] || m.pts[d.i + 1]; m.pts[d.i] = e.shiftKey && nb ? snap45(nb, c) : c; d.moved = true; pv.draw(); } return; }
    const o = d.s || d.a; if (Math.hypot(p[0] - o[0], p[1] - o[1]) > 4) d.moved = true; if (!d.moved) return;
    if (d.kind === 'move' || d.kind === 'mmove') { d.alt = e.altKey; stage.classList.toggle('copying', d.alt); }
    if (d.kind === 'inst') { const q = S.signs.get(d.id); if (q && q.more) { const dx = (p[0] - d.s[0]) / pv.V.z, dy = (p[1] - d.s[1]) / pv.V.z; if (Math.abs(dx) + Math.abs(dy) > 0) d.moved = true; q.more = q.more.slice(); q.more[d.k] = [d.orig[0] + dx, d.orig[1] + dy]; } pv.draw(); return; }
    if (d.kind === 'move') { const dx = (p[0] - d.s[0]) / pv.V.z, dy = (p[1] - d.s[1]) / pv.V.z; d.ids.forEach((id, k) => { const q = S.signs.get(id); if (q) { q.x = d.orig[k][0] + dx; q.y = d.orig[k][1] + dy; const o = d.osp && d.osp[k]; if (o) q.span = { ...o, pts: o.pts.map(a => [a[0] + dx, a[1] + dy]) }; } }); pv.draw(); return; }
    if (d.kind === 'mmove') { const dx = (p[0] - d.s[0]) / pv.V.z, dy = (p[1] - d.s[1]) / pv.V.z; const m = S.marks.get(d.m.id); if (d.m.rect) m.rect = [d.m.rect[0] + dx, d.m.rect[1] + dy, d.m.rect[2], d.m.rect[3]]; if (d.m.pts) m.pts = d.m.pts.map(q => [q[0] + dx, q[1] + dy]); if (d.m.pt) m.pt = [d.m.pt[0] + dx, d.m.pt[1] + dy]; if (d.m.span) m.span = { ...d.m.span, pts: d.m.span.pts.map(a => [a[0] + dx, a[1] + dy]) }; pv.draw(); return; }
    if (d.kind === 'zone') { d.b = p; pv.draw(); return; }
    if (d.kind === 'shape') { d.b = p; d.sq = e.shiftKey; pv.draw(); return; }
    if (d.kind === 'marquee') { d.b = p; const [x0, x1] = [Math.min(d.a[0], p[0]), Math.max(d.a[0], p[0])], [y0, y1] = [Math.min(d.a[1], p[1]), Math.max(d.a[1], p[1])]; P.sel = new Set(d.add); const pl = curPlan(); liveSigns().forEach(s => { if (s.plan === pl.id && pv.sx(s.x) >= x0 && pv.sx(s.x) <= x1 && pv.sy(s.y) >= y0 && pv.sy(s.y) <= y1) P.sel.add(s.id); }); pv.draw(); }
  });
  const up = async () => {
    const d = P.drag; if (!d) return; P.drag = null; stage.classList.remove('panning'); if (d.kind === 'piece' || d.kind === 'amove' || d.kind === 'ascale') return;
    if (d.kind === 'marquee' && !d.moved) P.sel = new Set();
    if (d.kind === 'inst') { if (d.moved) { const cur = S.signs.get(d.id); const nw = { ...cur }; S.signs.set(d.id, d.o0); patchSign(d.id, { more: nw.more }, 'Moved copy ' + (d.k + 2)); } P.drag = null; return; }
    stage.classList.remove('copying'); if (d.alt) { try { getSelection().removeAllRanges(); } catch (er) { } }
    /* Option-drag (Dec 21, Vic): leave the original where it was and drop a separate copy here. One undo step */
    if (d.kind === 'move' && d.moved && d.alt) { const made = []; d.ids.forEach((id, k) => { const s0 = S.signs.get(id); if (!s0) return; const at = [s0.x, s0.y], msp = s0.span; S.signs.set(id, { ...s0, x: d.orig[k][0], y: d.orig[k][1], span: d.osp && d.osp[k] || s0.span }); const n = dupSign(id, at); if (n) { if (msp) patchSign(n.id, { span: msp }); made.push(n); } }); P.sel = new Set(made.map(n => n.id)); renderPlanStage(); toast(made.length === 1 ? code(made[0]) + ' added, a copy of ' + code(S.signs.get(d.ids[0])) + '.' : made.length + ' copies added.', () => undo()); return; }
    if (d.kind === 'mmove' && d.moved && d.alt) { const cur = S.marks.get(d.m.id); const nw = { ...JSON.parse(JSON.stringify(cur)), id: uid('m'), created: now() }; S.marks.set(d.m.id, d.m); put('marks', nw); P.mk = nw.id; renderPlanStage(); toast(mkLabel(nw) + ' copied.', () => undo()); return; }
    if (d.kind === 'move' && d.moved) { d.ids.forEach((id, k) => { const s0 = S.signs.get(id); if (s0) { const nx = s0.x, ny = s0.y; S.signs.set(id, { ...s0, x: d.orig[k][0], y: d.orig[k][1] }); const s = { ...s0, x: nx, y: ny }; recW('signs', id); S.signs.set(id, s); const z0 = zonesOn(s.plan).find(z => inZone(d.orig[k][0], d.orig[k][1], z)); const z1 = zoneOf(s); put('signs', { ...s, hist: hist(s, 'Moved' + (z1 && z1 !== z0 ? ' to ' + z1.name : ''), { from: d.orig[k].slice() }) }); if (d.ids.length === 1 && z1 && z1 !== z0) toast(code(s) + ' is now in ' + z1.name + '.'); } }); }
    if (d.kind === 'move' && !d.moved && P.sel.size === 1) keepVisible(S.signs.get([...P.sel][0]));
    if (d.kind === 'mmove' && d.moved) { const m = S.marks.get(d.m.id); const nw = JSON.parse(JSON.stringify(m)); S.marks.set(d.m.id, d.m); put('marks', nw); }
    if (d.kind === 'spv') { const own = d.kk === 's' ? S.signs.get(d.id) : S.marks.get(d.id); if (own) { const v = own.span; own.span = d.orig; if (d.moved) spanPatch(d.kk, d.id, v); else pv.draw(); } }
    if (d.kind === 'nres') { const m = S.marks.get(d.id); const nw = JSON.parse(JSON.stringify(m)); S.marks.set(d.id, d.orig); if (d.moved) put('marks', nw); }
    if (d.kind === 'mscale') { const m = S.marks.get(d.id); const nw = JSON.parse(JSON.stringify(m)); S.marks.set(d.id, d.orig); if (d.moved) put('marks', nw); }
    if (d.kind === 'shape' && d.moved) { const pl = curPlan(); const q = shapePts(d.sh, d.a, sqEnd(d.a, d.b, d.sq)).map(z => [pv.bx(z[0]), pv.by(z[1])]); const m = { id: uid('m'), kind: 'area', shape: d.sh, level: pl.id, pts: q, name: '', fill: 'none', line: 1, color: '#0B0B0B', alpha: 30, created: now() }; put('marks', m); P.mk = m.id; renderPlanStage(); toast((d.sh === 'rect' ? 'Rectangle' : 'Circle') + ' added. Drag again for another, or Esc.', () => undo()); return; }
    if (d.kind === 'vtx') { const m = S.marks.get(d.id); const nw = JSON.parse(JSON.stringify(m)); S.marks.set(d.id, d.orig); if (d.moved) put('marks', nw); }
    if (d.kind === 'zone' && d.moved) { const pl = curPlan(); const a = [pv.bx(Math.min(d.a[0], d.b[0])), pv.by(Math.min(d.a[1], d.b[1]))], b = [pv.bx(Math.max(d.a[0], d.b[0])), pv.by(Math.max(d.a[1], d.b[1]))]; const m = { id: uid('m'), kind: 'zone', level: pl.id, rect: [a[0], a[1], b[0] - a[0], b[1] - a[1]], name: '', created: now() }; put('marks', m); P.tool = 'select'; P.mk = m.id; renderPlanStage(); setTimeout(() => { const f = $('#insp textarea[data-k]'); if (f) f.focus(); }, 60); return; }
    renderTree(); renderInsp(); pv.draw();
  };
  stage.addEventListener('dragstart', e => { if (!e.target.closest || !e.target.closest('#plist')) e.preventDefault(); });
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => { if (P.ghost) { P.ghost = null; pv.draw(); } });
  stage.addEventListener('dblclick', e => { { const sv = e.target.closest('[data-spv]'); if (sv) { const [kk, id] = sv.dataset.spk.split(':'); const own = kk === 's' ? S.signs.get(id) : S.marks.get(id); if (own && own.span && own.span.pts.length > (own.span.k === 'area' ? 3 : 2)) { const pts = own.span.pts.filter((_, i) => i !== +sv.dataset.spv); spanPatch(kk, id, { ...own.span, pts }); } return; } } if (e.target.closest('[data-vx]')) return; if (P.piece && P.piece.mode === 'crop') { P.piece.draft.pop(); finishCrop(); return; } if (P.draft) { finishDraft(); return; } const g = e.target.closest('g[data-id]'); if (g) { P.sel = new Set([g.dataset.id]); renderPlanStage(); focusCopy(); } });
  stage.addEventListener('wheel', e => { if (e.target.closest('.pop,.menu,#insp,#plist')) return; pv.wheel(e); }, { passive: false });
  stage.addEventListener('dragover', e => { if (document.body.classList.contains('dragging')) return; e.preventDefault(); stage.classList.add('drop'); });
  stage.addEventListener('dragleave', () => stage.classList.remove('drop'));
  stage.addEventListener('drop', e => {
    e.preventDefault(); stage.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (!f) return;
    if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) return uploadPlanFlow(f);
    if (/^image\//.test(f.type)) { const g = document.elementFromPoint(e.clientX, e.clientY); const pin = g && g.closest('g[data-id]'); const id = pin ? pin.dataset.id : inspSign() && inspSign().id; if (id) addPhoto(id, f); else toast('Drop a photo onto a location, or open one first.'); }
  });
  applyFade(); { const r = $('#zfr'); r.onpointerdown = e => e.stopPropagation(); r.onkeydown = e => e.stopPropagation(); r.oninput = () => { const v = +r.value; const cv = document.querySelector('#stage .pcv'); if (cv) cv.style.opacity = v / 100; $('#zfv').textContent = v + '%'; $('#zfade').classList.toggle('on', v !== 75); }; r.onchange = () => { setFade(+r.value); r.blur(); }; }
  $('#zrot').onclick = e => turnView(e.shiftKey ? -1 : 1); $('#mkon').onclick = toggleMarkers;
  $('#zin').onclick = () => pv.zoomBy(1.4); $('#zout').onclick = () => pv.zoomBy(1 / 1.4); $('#zfit').onclick = () => { P.zoneF = ''; pv.fit(true); renderTree(); };
  $('#plx').onclick = () => toggleList(false);
  $('#fonly').onclick = () => { P.onlyBad = !P.onlyBad; renderTree(); pv.draw(); };
  $('#aonly').onclick = () => { P.onlyArt = !P.onlyArt; renderTree(); pv.draw(); };
  $('#plbox').onclick = () => planMenu($('#plbox')); $('#vbox').onclick = e => { e.stopPropagation(); versionMenu($('#vbox')); }; $('#vback').onclick = () => { const pl = curPlan(); if (pl) { delete P.vrev[pl.id]; P.cmp = false; renderPlanStage(); } };
  $('#tb').onclick = e => {
    if (e.target.closest('#armbtn')) return menuAt($('#armbtn'), [{ h: 'Place locations as' }, { html: `<span class="gl tyg"><span class="tp un">·</span></span><span class="tyn">Marked locations</span><small>next ${nextSpot()}</small>`, on: !P.armed, act: () => { P.armed = ''; setTool('mark'); } }, ...typesSorted().map(t => ({ html: `<span class="gl tyg">${tpillOf(t)}</span><span class="tyn">${esc(t.name)}</span><small>next ${esc(t.letter)}${nextNum(t.letter)}</small>`, on: P.armed === t.letter, act: () => { P.armed = t.letter; setTool('mark'); } }))], true, stage);
    const b = e.target.closest('[data-tool]'); if (b) { if (b.dataset.tool === 'mark' || DRAW_TOOLS.includes(b.dataset.tool)) P.sel = new Set(); setTool(b.dataset.tool); }
  };
  $('#main').onclick = e => { const g = e.target.closest('[data-goto]'); if (g) { if (g.dataset.type) SYS.sel = (typeOf(g.dataset.type) || {}).id; setStage(g.dataset.goto); } };
  $('#tree').onclick = e => { const a = e.target.closest('[data-arm]'); if (a) { e.stopPropagation(); P.armed = a.dataset.arm; P.sel = new Set(); setTool('mark'); return; } const r = e.target.closest('[data-row]'); if (!r) return; const s = S.signs.get(r.dataset.row); P.mk = null; if (P.tool !== 'select') P.tool = 'select'; const tr = $('#tree'); const ids = e.shiftKey && P.anchor ? $$('[data-row]', tr).map(x => x.dataset.row) : null; const i = ids ? ids.indexOf(P.anchor) : -1, j = ids ? ids.indexOf(s.id) : -1; if (i >= 0 && j >= 0) { const rg = ids.slice(Math.min(i, j), Math.max(i, j) + 1); P.sel = new Set([...(e.metaKey || e.ctrlKey ? P.sel : []), ...rg]); } else if (e.shiftKey || e.metaKey || e.ctrlKey) { P.sel.has(s.id) ? P.sel.delete(s.id) : P.sel.add(s.id); P.anchor = s.id; } else { P.sel = new Set([s.id]); P.anchor = s.id; } if (P.sel.size === 1 || !e.shiftKey) glideTo(s); renderTree(); renderTb(); renderInsp(); };
  $('#tree').onmouseover = e => { const r = e.target.closest('[data-row]'); const h = r ? r.dataset.row : null; if (h !== P.hover) { P.hover = h; if (h) pulse(h, 700); pv.draw(); } };
  $('#tree').onmouseleave = () => { P.hover = null; pv.draw(); };
  stage.addEventListener('pointerleave', () => { if (P.hover) { P.hover = null; pv.draw(); rowHover(null); } });
  $('#chips').onclick = e => { const b = e.target.closest('[data-zf]'); if (!b) return; P.zoneF = b.dataset.zf; const z = S.marks.get(P.zoneF); if (z) zoneFit(z); else pv.fit(true); renderTree(); pv.draw(); };
  $('#rfoot').onclick = e => { if (e.target.closest('#onlybad')) { P.onlyBad = !P.onlyBad; renderTree(); pv.draw(); } };
}
function finishDraft() {
  const d = P.draft; P.draft = null; const pl = curPlan();
  if (d && d.span) { d.pts = d.pts.filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > .5); const f = d.span; P.tool = 'select'; P.spanFor = null; if (d.pts.length >= (f.k === 'run' ? 2 : 3)) { const v = { k: f.k, pts: d.pts }; if (f.sid) { spanPatch('s', f.sid, v); P.sel = new Set([f.sid]); } else { spanPatch('m', f.mid, v); P.mk = f.mid; } toast(f.k === 'run' ? 'Run added.' : 'Area added.', () => undo()); } else { if (f.sid) P.sel = new Set([f.sid]); else P.mk = f.mid; } renderPlanStage(); return; }
  if (d && d.kind === 'wo') { if (d.pts.length >= 3) addWhiteout(d.pts); P.tool = 'select'; if (pl) arrangePlan(S.plans.get(pl.id)); else renderPlanStage(); return; }
  if (d && pl && d.pts.length >= (d.kind === 'line' ? 2 : 3)) { const m = { id: uid('m'), kind: d.kind, level: pl.id, pts: d.pts, name: '', created: now() }; put('marks', m); P.mk = m.id; P.tool = 'select'; toast(d.kind === 'zone' ? 'Zone added. Give it a name.' : MK_LABEL[d.kind] + ' added.'); renderPlanStage(); if (d.kind === 'zone') setTimeout(() => { const f = $('#insp textarea[data-k]'); if (f) f.focus(); }, 60); return; }
  renderPlanStage();
}
function planKey(e) {
  const k = e.key.toLowerCase();
  if (e.key === ' ') { e.preventDefault(); if (e.repeat && P.space) return; P.space = true; const ae = document.activeElement; if (ae && ae.tagName === 'BUTTON') ae.blur(); const st = $('#stage'); if (st) st.classList.add('spacepan'); return; }
  if (P.align) { if (e.key === 'Escape') { P.align = null; renderPlanStage(); return; }
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (mv && P.align.step >= 4) { e.preventDefault(); const f = (e.shiftKey ? 10 : 1) / P.pv.V.z; const T = P.align.T.slice(); T[4] += mv[0] * f; T[5] += mv[1] * f; P.align.T = T; syncPlanLayers(); } return; }
  if (P.piece && !P.align && pieceNudge(e)) return;
  if (P.inst && e.key === 'Escape') { P.inst = null; $('#stage').classList.remove('placing'); $('#hint').innerHTML = ''; return; }
  if (P.piece && !P.align) { if (e.key === 'Enter' && P.piece.mode === 'crop') { finishCrop(); return; } if (e.key === 'Escape') { if (P.piece.mode === 'crop') { P.piece.mode = 'move'; P.piece.draft = []; syncPlanLayers(); renderTb(); P.pv.draw(); } else { P.piece = null; P.pv.fitted = null; renderPlanStage(); } return; } }
  if (e.key === 'Enter' && P.draft) { finishDraft(); return; }
  if (e.key === 'Escape') { closeMenus(); if (P.draft) { P.draft = null; renderTb(); P.pv.draw(); return; } if (P.tool !== 'select') setTool('select'); else { P.sel = new Set(); P.mk = null; renderPlanStage(); } return; }
  if (k === 's') { P.sel = new Set(); setTool('mark'); }
  else if (k === 'd') { const v = planFade(); let last = 50; try { last = +(localStorage.getItem('wm-fadel-' + S.pid) || 50); } catch (e) { } if (v < 100) { try { localStorage.setItem('wm-fadel-' + S.pid, String(v)); } catch (e) { } } setFade(v < 100 ? 100 : last); }
  else if (k === 'v') setTool('select'); else if (k === 'h') setTool('hand');
  else if (k === 'z') setTool('zone'); else if (k === 'a') setTool('area'); else if (k === 'n') setTool('note'); else if (k === 'l') setTool('line'); else if (k === 'b') setTool('rect'); else if (k === 'o') setTool('ellipse');
  else if (k === 'r') turnView(e.shiftKey ? -1 : 1);
  else if (k === 'm') toggleMarkers();
  else if (k === 'f') { P.zoneF = ''; P.pv.fit(true); renderTree(); }
  else if (e.key === 'Enter' && P.sel.size === 1) { e.preventDefault(); focusCopy(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && P.draft && P.draft.pts.length) { e.preventDefault(); P.draft.pts.pop(); if (!P.draft.pts.length) P.draft = null; renderTb(); P.pv.draw(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && P.mk && P.vsel && P.vsel.id === P.mk) { e.preventDefault(); const i = P.vsel.i; P.vsel = null; removeVertex(S.marks.get(P.mk), i); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && P.sel.size) delSigns([...P.sel]);
  else if ((e.key === 'Delete' || e.key === 'Backspace') && P.mk) { const m = S.marks.get(P.mk); delDoc('marks', P.mk); P.mk = null; renderPlanStage(); toast('Deleted.', () => put('marks', m)); }
}
function showSignsOnPlan(ids) { const l = ids.map(id => S.signs.get(id)).filter(Boolean); if (!l.length) return; if (l.length === 1) return showSignOnPlan(l[0].id); const pl = l[0].plan; S.plan = pl; P.zoneF = ''; P.mk = null; P.sel = new Set(l.filter(s => s.plan === pl).map(s => s.id)); P.tool = 'select'; setStage('plan'); setTimeout(() => { if (P.pv) { P.pv.fitted = pl; P.pv.fit(false); } }, 120); }

/* fade the drawing on screen only (never in exports), remembered per project on this device */
const planFade = () => { try { return +(localStorage.getItem('wm-fade-' + S.pid) || 75); } catch (e) { return 75; } };
function setFade(v) { try { localStorage.setItem('wm-fade-' + S.pid, String(v)); } catch (e) { } applyFade(); }
function applyFade() { const v = planFade(); const cv = document.querySelector('#stage .pcv'); if (cv) cv.style.opacity = (P.align || P.piece) ? 1 : v / 100; const b = $('#zfade'); if (b) { const r = $('#zfr'); if (r && document.activeElement !== r) r.value = v; $('#zfv').textContent = v + '%'; b.classList.toggle('on', v !== 75); } }

const mkPts = m => m.pts ? m.pts : m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : [];
function removeVertex(m, i) { if (!m) return; const pts = mkPts(m); const min = m.kind === 'line' ? 2 : 3; if (pts.length > min) { const nw = { ...m, pts: pts.filter((q, k) => k !== i) }; delete nw.rect; put('marks', nw); P.pv.draw(); } else toast('A ' + (m.kind === 'line' ? 'line needs 2' : MK_LABEL[m.kind].toLowerCase() + ' needs 3') + ' corners at least.'); }

/* plan tabs: one click to switch, ··· for the rest, drag to reorder */
function renderPlanTabs(cur) {
  const el = $('#pltabs'); if (!el) return; const pls = plansSorted(); const lock = !!(P.piece || P.align);
  el.classList.toggle('lock', lock); el.onpointerdown = e => e.stopPropagation(); el.ondblclick = e => e.stopPropagation();
  el.innerHTML = pls.map(p => `<div class="ptab ${cur && p.id === cur.id ? 'on' : ''}" data-pt="${p.id}" draggable="${lock ? 'false' : 'true'}"><button class="ptn" data-ptn="${p.id}" title="${esc(p.name)}">${esc(p.name)}</button>${cur && p.id === cur.id && !lock ? `<button class="ptm" data-ptm="${p.id}" data-opener aria-label="More for ${esc(p.name)}" title="Rename, update drawing, edit drawing, delete">···</button>` : ''}</div>`).join('')
    + (lock ? '' : `<button class="ptall" id="ptall" title="Add, update and arrange your plans"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="9" y="2" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2" y="9" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M11.5 9v5M9 11.5h5" stroke="currentColor" stroke-width="1.4"/></svg>Plans</button>`);
  if (lock) return;
  el.querySelectorAll('[data-ptn]').forEach(b => { b.onclick = () => { if (S.plan === b.dataset.ptn) return; S.plan = b.dataset.ptn; P.sel = new Set(); P.mk = null; P.zoneF = ''; P.pv.fitted = null; renderPlanStage(); }; b.ondblclick = () => renamePlan(S.plans.get(b.dataset.ptn)); });
  el.querySelectorAll('[data-ptm]').forEach(b => b.onclick = e => { e.stopPropagation(); planTabMenu(b, S.plans.get(b.dataset.ptm)); });
  const add = $('#ptadd'); if (add) add.onclick = e => { e.stopPropagation(); uploadPlanFlow(); }; const all = $('#ptall'); if (all) all.onclick = () => openPlans();
  let drag = null;
  el.querySelectorAll('.ptab').forEach(t => {
    t.ondragstart = e => { drag = t.dataset.pt; t.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', drag); } catch (x) { } };
    t.ondragend = () => { drag = null; el.querySelectorAll('.ptab').forEach(x => x.classList.remove('dragging', 'dropa', 'dropb')); };
    t.ondragover = e => { if (!drag || drag === t.dataset.pt) return; e.preventDefault(); const r = t.getBoundingClientRect(); const after = e.clientX > r.left + r.width / 2; t.classList.toggle('dropa', after); t.classList.toggle('dropb', !after); };
    t.ondragleave = () => t.classList.remove('dropa', 'dropb');
    t.ondrop = e => { e.preventDefault(); const r = t.getBoundingClientRect(); reorderPlan(drag, t.dataset.pt, e.clientX > r.left + r.width / 2); renderPlanStage(); };
  });
}
async function renamePlan(pl) { if (!pl) return; const v = await ask('Rename plan', [{ label: 'Name', value: pl.name }]); if (v && v[0]) { patch('plans', pl.id, { name: v[0] }); renderPlanStage(); } }
function planItems(pl, go = fn => fn()) {
  const n = (pl.revs || []).length;
  return [{ h: pl.name },
    { html: '<span class="gl"></span>Rename', act: () => go(() => renamePlan(S.plans.get(pl.id))) },
    { html: '<span class="gl">↑</span>Update drawing<small>new version from the architect</small>', act: () => go(() => revisionFlow(S.plans.get(pl.id))) },
    { html: '<span class="gl"></span>Crop drawing<small>keep only the part you need</small>', act: () => go(() => { arrangePlan(S.plans.get(pl.id)); if (P.piece) { P.piece.p = null; P.piece.mode = 'crop'; P.piece.draft = []; syncPlanLayers(); renderTb(); renderTree(); P.pv.draw(); } }) },
    { html: '<span class="gl"></span>Edit drawing<small>crop, hide layers, white out, add sheets</small>', act: () => go(() => arrangePlan(S.plans.get(pl.id))) },
    { sep: 1 },
    { html: '<span class="gl"></span>Delete plan', danger: 1, act: () => deletePlan(S.plans.get(pl.id)) }];
}
function planTabMenu(btn, pl) { if (!pl) return; menuAt(btn, planItems(pl), false, $('#stage')); }

function snapDropz(){const st=$('#stage'),d=$('#dropz');if(!st||!d)return;const cs=getComputedStyle(st),G=parseFloat(cs.getPropertyValue('--gs5'))||120,gx=parseFloat(cs.getPropertyValue('--gx'))||0,gy=parseFloat(cs.getPropertyValue('--gy'))||0;const W=st.clientWidth,H=st.clientHeight;d.style.height='';const h=Math.max(2,Math.ceil(d.offsetHeight/G))*G;d.style.height=h+'px';/* card height rounds up to whole grid cells so its edges sit on the grid */const l=gx+Math.round((W/2-240-gx)/G)*G,t=gy+Math.round((H/2-h/2-gy)/G)*G;d.style.left=l+'px';d.style.top=t+'px';}
addEventListener('resize',()=>{if($('#stage.noplan'))snapDropz();});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if($('#stage.noplan'))snapDropz();});

function chunkTb(){const tb=$('#tb');if(!tb)return;const kids=[...tb.childNodes];tb.innerHTML='';let g=null;const ng=()=>{g=document.createElement('div');g.className='tg';tb.appendChild(g);};ng();for(const k of kids){if(k.nodeType===1&&k.matches('.sep')){if(g.childNodes.length)ng();continue;}g.appendChild(k);}if(!g.childNodes.length)g.remove();}
