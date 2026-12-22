/* Drag to sort (Dec 13): drag a sign row (or every selected row) from the plan list or the Schedule onto a sign type
   heading to give them that type. Marked locations takes them back to having no type. Undo works as usual. */
(() => {
  let ids = null;
  const rowOf = el => el && el.closest && el.closest('#plist [data-row], .psheet .prw[data-id]');
  const idOf = r => r.dataset.row || r.dataset.id;
  document.addEventListener('pointerdown', e => { const r = rowOf(e.target); if (r && !e.target.closest('input,textarea,select,.cpy,.ck')) r.draggable = true; }, true);
  document.addEventListener('dragstart', e => {
    const r = rowOf(e.target); if (!r) return; const id = idOf(r); if (!S.signs.get(id)) return;
    const sel = typeof P !== 'undefined' && P.sel && P.sel.has(id) && P.sel.size > 1 ? [...P.sel] : typeof PG !== 'undefined' && PG.sel && PG.sel.has(id) && PG.sel.size > 1 ? [...PG.sel] : [id];
    ids = sel.filter(x => S.signs.get(x)); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ids.map(x => code(S.signs.get(x))).join(', '));
    document.body.classList.add('dragging');
  });
  const clear = () => document.querySelectorAll('.droptgt').forEach(x => x.classList.remove('droptgt'));
  document.addEventListener('dragend', () => { ids = null; document.body.classList.remove('dragging'); clear(); document.querySelectorAll('[draggable=true]').forEach(x => x.draggable = false); });
  const tgt = e => e.target.closest && e.target.closest('[data-drop]');
  document.addEventListener('dragover', e => { if (!ids) return; const t = tgt(e); if (!t || !t.classList.contains('droptgt')) clear(); if (!t) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; t.classList.add('droptgt'); });
  document.addEventListener('drop', e => {
    if (!ids) return; const t = tgt(e); if (!t) return; e.preventDefault(); clear();
    const L = t.dataset.drop || ''; if (L && !typeOf(L)) return;
    const list = ids.filter(id => { const s = S.signs.get(id); return s && (s.t || '') !== L; }); ids = null; if (!list.length) return;
    const out = setType(list, L, ''); const ty = typeOf(L);
    toast(`${out.length === 1 ? code(out[0]) + ' is' : out.length + ' signs are'} now ${L ? pluralName(ty.name).toLowerCase() : 'marked locations'}.`, () => undo());
  });
})();
/* Reorder by dragging (Dec 21, Vic): sign types in the Sign types list and the plan list headings.
   Pointer based so it never clashes with dragging signs onto a type. A press without a drag is still a click. */
function dragReorder(items, idOf, onDone, axis = 'y') {
  items.forEach(el => el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('input,textarea,.leye,.lchev,.arm,button.x')) return;
    const sx = e.clientX, sy = e.clientY; let on = false, line = null, at = -1;
    const order = items.map(idOf); const from = order.indexOf(idOf(el));
    const move = ev => {
      if (!on) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return; on = true; el.classList.add('rdrag'); document.body.classList.add('reordering'); line = document.createElement('div'); line.className = 'rline'; document.body.appendChild(line); }
      ev.preventDefault(); const rs = items.map(x => x.getBoundingClientRect()); at = items.length;
      for (let i = 0; i < rs.length; i++) { const r = rs[i]; if (ev.clientY < r.top + r.height / 2) { at = i; break; } }
      const r = rs[Math.min(at, rs.length - 1)]; const y = at < rs.length ? r.top - 1 : r.bottom - 1;
      Object.assign(line.style, { left: r.left + 'px', width: r.width + 'px', top: y + 'px' });
    };
    const up = () => {
      document.removeEventListener('pointermove', move, true); document.removeEventListener('pointerup', up, true);
      if (!on) return; el.classList.remove('rdrag'); document.body.classList.remove('reordering'); if (line) line.remove();
      const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', swallow, true), 50);
      let to = at > from ? at - 1 : at; if (to === from || at < 0) return;
      const nw = order.slice(); const [m] = nw.splice(from, 1); nw.splice(to, 0, m); onDone(nw);
    };
    document.addEventListener('pointermove', move, true); document.addEventListener('pointerup', up, true);
  }));
}
function setTypeOrder(ids) { ids.forEach((id, k) => { const t = S.types.get(id); if (t && t.order !== k) put('types', { ...t, order: k }); }); render(); toast('Sign types reordered. This order is used everywhere, exports too.', () => undo()); }
