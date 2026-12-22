/* Review, rebuilt (Vic, Dec 13). One page, three jobs:
   1. Check it ourselves: a Checked flag per sign. Any change to the sign clears it.
   2. Track the client's decisions and feedback, wherever it came from (the link, email, a meeting, a marked-up PDF).
      Every piece of client feedback is a job: To action, then Done with a short reply the client can see.
   3. The client link: they approve, request changes, then submit.
   Feedback lives in comments: { round, sign?, text, client, src?, note?, done?, reply? }. A note is for the team only. */
const RVO = { open: new Set() };
const TICK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const FB_SRC = [['general', 'General'], ['email', 'Email'], ['meeting', 'Meeting'], ['phone', 'Phone call'], ['pdf', 'Marked-up PDF'], ['note', 'Team note']];
const srcLbl = c => c.note ? 'Team note' : c.src ? (FB_SRC.find(x => x[0] === c.src) || [0, c.src])[1] : c.client ? 'Client link' : 'Daymark';
const isFb = c => !c.note && (c.client || c.src);
const fbOf = sid => [...S.comments.values()].filter(c => c.sign === sid).sort((a, b) => a.at - b.at);
const openFb = sid => fbOf(sid).filter(c => isFb(c) && !c.done).length;
const openFbRound = r => [...S.comments.values()].filter(c => c.round === r.id && !c.sign && isFb(c) && !c.done).length;

/* Checked clears when the sign itself changes. Status, snags and pin moves don't count */
const CHK_KEEP = new Set(['st', 'chk', 'chkBy', 'snag', 'fsnag', 'f', 'snagLog', 'x', 'y', 'hist', 'ph', 'note']);
{ const _ps = patchSign; patchSign = function (id, f, note) { if (!('chk' in f) && Object.keys(f).some(k => !CHK_KEEP.has(k))) { const s = S.signs.get(id); if (s && s.chk) f = { ...f, chk: 0 }; } return _ps(id, f, note); }; }

const roundNo = r => roundsSorted().slice().reverse().findIndex(x => x.id === r.id) + 1;
function rState(r) {
  const c = roundCounts(r);
  if (c.n && c.a === c.n) return 'Approved';
  if (r.submittedAt) return 'Client submitted ' + nzDate(r.submittedAt);
  if (r.sentAt) return 'With the client since ' + nzDate(r.sentAt);
  return 'Not shared yet';
}
async function newRound() {
  /* the next round carries only what still needs the client: not approved yet, or with feedback still to action */
  const last = roundsSorted()[0]; const ids = liveSigns().filter(s => s.t && s.st !== 'Complete').filter(s => { const d = last && decOf(last, s.id); return !d || d.d !== 'approve' || openFb(s.id); }).map(s => s.id);
  const r = { id: uid('r'), name: 'Round ' + (S.rounds.size + 1), created: now(), signs: ids, decisions: {} }; put('rounds', r); RV.sel = r.id; render();
  toast(nOf(ids.length, 'sign') + ' carried over. Approved signs stay approved.', () => undo());
}

function renderReview() {
  const { B, R, E } = pageFrame(); R.style.display = 'none'; R.innerHTML = '';
  let rs = roundsSorted();
  if (!rs.length && liveSigns().some(s => s.t)) { const r0 = { id: uid('r'), name: 'Round 1', created: now(), live: 1, signs: [], out: [], decisions: {} }; put('rounds', r0); rs = [r0]; }
  if (!RV.sel || !S.rounds.has(RV.sel)) RV.sel = rs[0] ? rs[0].id : null; const r = S.rounds.get(RV.sel);
  if (!r) { E.innerHTML = phead('Review', null, esc(helpLine('review'))) + `<div class="pempty"><b>Nothing to review yet</b><small>Signs join a round once they have a sign type.</small></div>`; pageEnd('review'); return; }
  const list = rSigns(r); const R_ = () => S.rounds.get(r.id);
  const dk = s => { const d = decOf(r, s.id); return d ? (d.d === 'approve' ? 'ok' : 'chg') : 'wait'; };
  const ccOf = s => (r.ccopy || {})[s.id] || null; const ccPend = s => { const c = ccOf(s); return !!(c && c.text && c.text.trim() !== String(s.copy || '').trim() && !c.done); };
  const todo = s => openFb(s.id) + (ccPend(s) ? 1 : 0) + ((decOf(r, s.id) || {}).pos && !(decOf(r, s.id) || {}).posDone ? 1 : 0);
  const n = { chk: list.filter(s => !s.chk).length, wait: list.filter(s => dk(s) === 'wait').length, todo: list.filter(s => todo(s)).length, ok: list.filter(s => dk(s) === 'ok').length };
  const f = ['chk', 'wait', 'todo', 'ok'].includes(RVF.f) ? RVF.f : '';
  const pass = s => !f || (f === 'chk' ? !s.chk : f === 'todo' ? todo(s) : dk(s) === f);
  const sf = (k, l, red) => `<button class="sf${red && n[k] ? ' c' : ''}${f === k ? ' on' : ''}" data-rf="${k}"><b>${n[k]}</b> ${l}</button>`;
  const stats = `<div class="pstat"><button class="sf${!f ? ' on' : ''}" data-rf=""><b>${list.length}</b> in this round</button>${sf('chk', 'to check')}${sf('wait', 'waiting on client')}${sf('todo', 'to action', 1)}${sf('ok', 'approved')}${info('rv.nums')}</div>`;

  /* cells */
  const chkCell = s => `<button class="rchk${s.chk ? ' on' : ''}" data-chk="${s.id}" title="${s.chk ? 'Checked ' + esc(nzDate(s.chk)) + (s.chkBy ? ' by ' + esc(s.chkBy) : '') + '. Click to clear' : 'Copy, spec and location look right? Click to mark checked'}"><i>${s.chk ? TICK : ''}</i>${s.chk ? 'Checked' : 'Check'}</button>`;
  const decCell = s => { const k = dk(s);
    return k === 'ok' ? `<span class="rdec ok">${ARTK}Approved<button class="tlink mid" data-clr="${s.id}">Undo</button></span>`
      : k === 'chg' ? `<span class="rdec chg">Change requested<button class="tlink mid" data-clr="${s.id}">Undo</button></span>`
      : `<span class="rdec"><button class="btn sm" data-ok="${s.id}" title="Record the client's approval">Approve</button><button class="btn sm" data-chg="${s.id}" title="Record a change the client asked for">Change</button></span>`; };
  const fbCell = s => { const t = todo(s), all = fbOf(s.id).filter(c => c.round === r.id || !c.done).length, op = RVO.open.has(s.id);
    return `<button class="tlink rfb${t ? ' fx' : ' mid'}" data-fbo="${s.id}" aria-expanded="${op}">${t ? t + ' to action' : all ? nOf(all, 'note') : 'Add feedback'}${CHEV}</button>`; };
  const copyCell = s => `<span class="rcopy">${String(s.copy || '').split(/\n+/).filter(Boolean).map(l => `<span class="ln">${esc(l)}</span>`).join('') || (s.nc ? '<span class="na">No copy</span>' : '<span class="fx">No copy yet</span>')}</span>`;
  const item = c => `<div class="rfi${c.done ? ' done' : ''}${c.note ? ' note' : ''}"><button class="rtick" data-fdone="${c.id}" title="${c.done ? 'Reopen' : 'Mark done'}" ${c.note ? 'hidden' : ''}><i>${c.done ? TICK : ''}</i></button>
      <div class="rft"><div class="rfm">${c.client || c.src ? 'Client' : 'Daymark'} · ${esc(srcLbl(c))} · ${esc(nzDate(c.at))}</div><div class="rfx">${esc(c.text)}</div>${c.done ? `<div class="rfr">Done ${esc(nzDate(c.done))}${c.reply ? ': ' + esc(c.reply) : ''}</div>` : ''}</div>
      <button class="x" data-fx="${c.id}" title="Remove" aria-label="Remove">×</button></div>`;
  const panel = s => { const d = decOf(r, s.id) || {}; const cc = ccOf(s); const items = fbOf(s.id).filter(c => c.round === r.id || !c.done);
    return `<div class="rpan"><span></span><div class="rpl">
      ${d.pos && !d.posDone ? `<div class="rfi sys"><span class="rtick"><i></i></span><div class="rft"><div class="rfm">Client · Client link</div><div class="rfx">Marked a new position on the plan.</div></div><span class="rfa"><button class="btn sm" data-mv="${s.id}">Move it there</button><button class="tlink mid" data-keep="${s.id}">Keep it here</button></span></div>` : ''}
      ${cc && cc.text && ccPend(s) ? `<div class="rfi sys"><span class="rtick"><i></i></span><div class="rft"><div class="rfm">Client · Client link · suggested copy</div><div class="rfx">${esc(cc.text)}</div></div><span class="rfa"><button class="btn sm" data-use="${s.id}">Use this copy</button><button class="tlink mid" data-ccx="${s.id}">Keep ours</button></span></div>` : ''}
      ${items.map(item).join('')}
      <div class="radd"><input class="rin" data-fin="${s.id}" placeholder="Log what the client said, then press Enter"><select class="rsrc" data-fsrc="${s.id}" aria-label="Where it came from">${FB_SRC.map(([k, l]) => `<option value="${k}"${(RVO.src || 'general') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div></div>`; };
  const row = s => `<div class="${rowCls(s)} rv2${todo(s) ? ' has' : ''}" data-id="${s.id}">${chk(s)}<span class="cd">${esc(code(s))}</span>${nameCell(s)}${chkCell(s)}${decCell(s)}${fbCell(s)}</div>${RVO.open.has(s.id) ? panel(s) : ''}`;

  const ss = list.filter(pass);
  const body = revGroups(ss).map(({ t, g }) => grpHead(t, g, `${g.filter(s => dk(s) === 'ok').length} of ${g.length} approved`) + subList(t, g, row)).join('') || `<div class="pempty sm">${list.length ? 'Nothing here matches.' : 'No signs in this round yet.'}</div>`;
  const inR = new Set(list.map(s => s.id)); const others = (r.live && !r.sentAt ? (r.out || []).map(id => S.signs.get(id)).filter(s => s && !s.del) : liveSigns().filter(s => s.t && !inR.has(s.id))).sort(byCode);
  const gen = [...S.comments.values()].filter(x => x.round === r.id && !x.sign).sort((a, b) => a.at - b.at);
  const shared = !!r.sentAt;
  const nav = `<nav class="phnav rnav">${rs.slice().reverse().map((x, i) => { const c = roundCounts(x); return `<div class="phi${x.id === r.id ? ' on' : ''}" data-rsel="${x.id}" title="${esc(rState(x))}"><span class="gr"></span><span class="pn">${String(i + 1).padStart(2, '0')}</span><span class="nm">${esc(x.name)}<sup>${c.a}/${c.n}</sup><small>${esc(rState(x))}</small></span></div>`; }).join('')}<button class="tlink" id="newR">+ Start the next round</button></nav>`;
  const head = `<div class="phh1"><h2><input class="ce rname" id="rname" value="${esc(r.name)}" size="${Math.max(r.name.length, 6)}" aria-label="Round name"></h2>
    <span class="phw"><span class="na">${esc(rState(r))}</span><span class="dot">·</span><span class="na">${n.ok} of ${list.length} approved</span>${n.chk ? `<span class="dot">·</span><button class="tlink fx" data-rf="chk">${n.chk} not checked</button>` : ''}</span>
    <span class="phact">${shared ? `<button class="btn" id="copyLink">Copy client link</button>` : `<button class="btn pri" id="shareR" title="${n.chk ? n.chk + ' not checked yet. You can still share.' : 'Every sign is checked'}">Share with client</button>`}<button class="tlink mid" id="prevC">Preview as client</button>${shared && n.wait ? `<button class="tlink mid" id="apAll">Approve the rest (${n.wait})</button>` : ''}</span></div>`;
  const hdr = `<div class="pch rv2"><span></span><span>Code</span><span>Name</span><span>Copy</span><span>Internal</span><span>Client</span><span>Feedback</span></div>`;
  keepScroll(E, () => { E.innerHTML = phead('Review', null, esc(helpLine('review')), stats) + `<div class="prgrid">${nav}<div class="prmain"><section class="phb">${head}${hdr}${f ? pfoot(ss.length, list.length, 'rclr') : ''}${body}
    ${others.length ? `<div class="addalt pad"><button class="tlink" id="addSigns" data-opener>${shared ? `+ Add to this round <span class="mid">${nOf(others.length, 'sign')} not in it</span>` : `+ Add back to this round <span class="mid">${others.length} taken out</span>`}${CHEV}</button></div>` : ''}
    <div class="psec"><h3>Round notes<sup>${gen.length}</sup></h3>${gen.map(item).join('')}<div class="radd"><input class="rin" id="gadd" placeholder="Feedback about the whole round, then press Enter"><select class="rsrc" id="gsrc" aria-label="Where it came from">${FB_SRC.map(([k, l]) => `<option value="${k}"${(RVO.src || 'general') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="tdel pad"><button class="tlink r" id="rdel">Delete this round</button></div></section></div></div>`; });

  /* bindings */
  bindRows(E, render);
  $$('[data-rf]', E).forEach(b => b.onclick = e => { e.stopPropagation(); RVF.f = f === b.dataset.rf ? 'all' : (b.dataset.rf || 'all'); render(); });
  const rcl = $('#rclr', E); if (rcl) rcl.onclick = () => { RVF.f = 'all'; render(); };
  $$('[data-rsel]', E).forEach(x => x.onclick = () => { RV.sel = x.dataset.rsel; render(); });
  $('#newR', E).onclick = newRound;
  const rn = $('#rname'); rn.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') rn.blur(); }; rn.oninput = () => { rn.size = Math.max(rn.value.length, 6); }; rn.onchange = () => { const v = rn.value.trim(); if (!v) { rn.value = r.name; return; } patch('rounds', r.id, { name: v }); };
  const shr = $('#shareR'); if (shr) shr.onclick = () => { patch('rounds', r.id, { sentAt: now(), signs: rSigns(r).map(s => s.id) }); copyText(clientLink()); toast('Shared. Client link copied.' + (n.chk ? ' ' + n.chk + ' weren’t checked.' : ''), () => undo()); };
  const cl = $('#copyLink'); if (cl) cl.onclick = () => { copyText(clientLink()); toast('Client link copied.' + linkNote()); };
  $('#prevC').onclick = () => { location.hash = 'review-' + S.pid; };
  $$('[data-chk]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.chk); const on = !s.chk; patchSign(s.id, { chk: on ? now() : 0, chkBy: on ? (S.me || '') : '' }, on ? 'Checked' : 'Check cleared'); toast(code(s) + (on ? ' checked.' : ' not checked.'), () => undo()); });
  const setD = (s, d) => { const cur = { ...(R_().decisions || {}) }; const prev = cur[s.id]; cur[s.id] = { ...(prev || {}), d: d === 'ok' ? 'approve' : 'change', at: now(), by: S.me || '', prevSt: prev && prev.prevSt != null ? prev.prevSt : s.st }; put('rounds', { ...R_(), decisions: cur }); if (d === 'ok' && s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + r.name); if (d === 'chg' && s.st === 'Approved') patchSign(s.id, { st: 'Draft' }, 'Change requested in ' + r.name); };
  $$('[data-ok]', E).forEach(b => b.onclick = e => { e.stopPropagation(); setD(S.signs.get(b.dataset.ok), 'ok'); toast(code(S.signs.get(b.dataset.ok)) + ' approved.', () => undo()); });
  $$('[data-chg]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.chg; setD(S.signs.get(id), 'chg'); RVO.open.add(id); render(); setTimeout(() => { const i = $(`[data-fin="${id}"]`); if (i) i.focus(); }, 60); });
  $$('[data-clr]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.clr); const cur = { ...(R_().decisions || {}) }; const d = cur[s.id]; delete cur[s.id]; put('rounds', { ...R_(), decisions: cur }); if (d && d.prevSt && d.prevSt !== s.st) patchSign(s.id, { st: d.prevSt }, 'Decision undone in ' + r.name); });
  $$('[data-fbo]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.fbo; RVO.open.has(id) ? RVO.open.delete(id) : RVO.open.add(id); render(); if (RVO.open.has(id)) setTimeout(() => { const i = $(`[data-fin="${id}"]`); if (i) i.focus(); }, 60); });
  const log = (inp, sel, sign) => { const v = inp.value.trim(); if (!v) return; const k = sel.value; RVO.src = k; addComment({ round: r.id, sign, text: v, client: false, ...(k === 'note' ? { note: 1 } : { src: k }) }); inp.value = ''; render(); setTimeout(() => { const i = sign ? $(`[data-fin="${sign}"]`) : $('#gadd'); if (i) i.focus(); }, 30); toast(k === 'note' ? 'Team note added.' : 'Feedback logged. It’s on the to do list.', () => undo()); };
  $$('[data-fin]', E).forEach(i => i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') log(i, $(`[data-fsrc="${i.dataset.fin}"]`), i.dataset.fin); if (e.key === 'Escape') i.blur(); });
  $$('.rsrc', E).forEach(x => x.onchange = () => { RVO.src = x.value; });
  const ga = $('#gadd'); ga.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') log(ga, $('#gsrc'), undefined); if (e.key === 'Escape') ga.blur(); };
  $$('[data-fdone]', E).forEach(b => b.onclick = async e => { e.stopPropagation(); const c = S.comments.get(b.dataset.fdone); if (c.done) { const { done, reply, ...rest } = c; put('comments', rest); return; }
    const v = await ask('Mark done', [{ label: 'Reply to the client (optional). They see it on their link.', value: '', ph: 'eg. Moved to Level 2' }], 'Mark done'); if (!v) return; put('comments', { ...S.comments.get(c.id), done: now(), reply: v[0] || '' }); toast('Done.', () => undo()); });
  $$('[data-fx]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const c = S.comments.get(b.dataset.fx); delDoc('comments', c.id); toast('Removed.', () => put('comments', c)); });
  $$('[data-mv]', E).forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.mv, true); });
  $$('[data-keep]', E).forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.keep, false); });
  $$('[data-use]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.use); const c = ccOf(s); patchSign(s.id, { copy: c.text, nc: 0 }, 'Copy from client in ' + r.name); toast(code(s) + ' now uses the client’s copy.', () => undo()); });
  $$('[data-ccx]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.ccx; const cc = { ...(R_().ccopy || {}) }; cc[id] = { ...cc[id], done: now() }; put('rounds', { ...R_(), ccopy: cc }); toast('Kept our copy.', () => undo()); });
  const aa = $('#apAll'); if (aa) aa.onclick = () => { const w = list.filter(s => dk(s) === 'wait'); w.forEach(s => setD(s, 'ok')); toast(nOf(w.length, 'sign') + ' approved.', () => undo()); };
  const addIn = ids => { const o = R_(); if (o.live && !o.sentAt) patch('rounds', r.id, { out: (o.out || []).filter(x => !ids.includes(x)) }); else patch('rounds', r.id, { signs: [...(o.signs || []), ...ids] }); };
  const ad = $('#addSigns'); if (ad) ad.onclick = e => { e.stopPropagation(); menuAt(ad, [{ html: '<span class="gl">+</span>Add all ' + others.length, act: () => addIn(others.map(s => s.id)) }, { sep: 1 }, ...others.slice(0, 60).map(s => ({ html: `<span class="gl">${esc(code(s))}</span>${esc(sTitle(s))}`, act: () => addIn([s.id]) }))]); };
  $('#rdel').onclick = async () => { if (!await confirmBox('Delete ' + r.name + '?', 'Its decisions and feedback go too. Signs keep their status.', 'Delete round')) return; [...S.comments.values()].filter(c => c.round === r.id).forEach(c => delDoc('comments', c.id)); delDoc('rounds', r.id); RV.sel = null; toast(r.name + ' deleted.', () => undo()); };
  pageEnd('review');
}
