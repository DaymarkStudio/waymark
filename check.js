/* Review as a checklist (Vic, Dec 14). Review is about two things per sign: is it in the right place, does it say the right thing.
   Plus: is the plan right, is anything missing. Spec stays out of it.
   One checklist, used three ways:
   - Our check: the team walks the plan before it goes out. Ticks don't change any status.
   - Client review, recorded by us: we tick as the client agrees in a meeting or on a call.
   - Client review, handed over: the client ticks on their link, types copy straight in, moves pins, adds signs, then sends it back.
   Decision per sign per round: { loc: 'ok'|'chg', copy: 'ok'|'chg', d (approve|change, derived), pos, posDone, by, client }.
   Client copy goes straight into the sign (the old wording stays in its history). Client-added signs carry cadd: round id. */
const CHIP_T = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const isTeamRound = r => r && r.kind === 'team';
const ckOf = (r, s) => { if (!S.client && r && !isTeamRound(r)) return ckDm(r, s); /* a client only ever counts their own answers, never Daymark's internal review (Vic, Dec 24) */ const d = (r && (S.client ? myDec(r, s.id) : decOf(r, s.id))) || {}; const old = d.d === 'approve' && !d.loc && !d.copy; return { ...d, loc: d.loc || (old ? 'ok' : ''), copy: s.nc ? 'ok' : d.copy || (old ? 'ok' : '') }; };
const ckState = (r, s) => { const k = ckOf(r, s); return k.loc === 'chg' || k.copy === 'chg' || k.other === 'chg' ? 'chg' : k.loc === 'ok' && k.copy === 'ok' ? 'ok' : 'wait'; };
function setCk(r, s, field, val) {
  const before = decOf(r, s.id) || {}; const mine = myDec(r, s.id);
  decPatch(r, s.id, { [field]: val || undefined, ...(mine.prevSt == null ? { prevSt: (S.client ? before.prevSt : '') || s.st || 'Draft' } : {}) });
  /* client answers wait for Daymark to accept them; only Daymark's answers move the sign's status (Vic, Dec 22) */
  if (isTeamRound(r) || S.client) return;
  /* a client round moves the sign's status, so Index and Production agree with what was signed off. With several
     reviewers it follows the combined answer (Vic, Dec 22) */
  /* status follows Daymark's own answer. Taking it back puts the sign back where it was before this round (Vic, Dec 22) */
  const rr = S.rounds.get(r.id) || r; const own = dmOwn(rr, s.id); const st = (S.signs.get(s.id) || s).st || 'Draft'; const prev = own.prevSt || 'Draft';
  /* only the client's say-so approves a sign: their answers locked in, or answers recorded from a meeting, call or email.
     Daymark's own internal check doesn't (Vic, Dec 22) */
  const sg = S.signs.get(s.id) || s; const backed = (own.via && own.via !== 'check') || (C.walk === 'rec') || ['loc', 'copy'].every(f => (f === 'copy' && sg.nc) || cliHas(rr, sg, f));
  if (own.d === 'approve' && st === 'Draft' && backed) patchSign(s.id, { st: 'Approved' }, 'Approved by the client in ' + r.name);
  else if (own.d !== 'approve' && st === 'Approved' && prev !== 'Approved') patchSign(s.id, { st: prev === 'Approved' ? 'Draft' : prev }, (own.d === 'change' ? 'Change asked' : 'Approval taken back') + ' in ' + r.name);
}
/* the person's own answers, for their questions on the sign card */
/* on the team side, once clients have answered separately, Daymark's buttons show Daymark's own answer, so it can always be
   cleared. The clients' answers sit in the table above (Vic, Dec 22) */
const ckTeam = (r, s) => ckOf(r, s);
/* everything that happened in a round, newest first: Daymark's edits and answers, each client reviewer's answers,
   comments, and when it was shared and sent back (Vic, Dec 22). Built from what's already stored, so nothing extra is saved */
function roundHistory(r) {
  const H = [], ids = new Set(rSigns(r).map(s => s.id)), T0 = r.created || 0; const W = { ok: 'Yes', chg: 'No', tbc: 'TBC', skip: 'Skipped' }; const F = { loc: 'Location', copy: 'Content', other: 'Other', spec: 'Spec' };
  const cd = id => { const s = S.signs.get(id); return s ? code(s) : ''; };
  const ans = (x, sid, who, side) => { const bits = ['loc', 'copy', 'other', 'spec'].filter(f => x[f]).map(f => F[f] + ': ' + (W[x[f]] || x[f])); if (x.pos) bits.push('marked a new position'); if (x.nn) bits.push('says it isn’t needed'); if (bits.length) H.push({ t: x.at || 0, side, who, sid, code: cd(sid), v: bits.join(' · ') }); };
  if (r.created) H.push({ t: r.created, side: 'dm', who: 'Daymark', v: 'Round started' });
  if (r.sentAt) H.push({ t: r.sentAt, side: 'dm', who: 'Daymark', v: 'Shared with the client' });
  for (const a of answersOf(r)) { for (const [sid, x] of Object.entries(a.a || {})) ans(x, sid, a.name || 'Client', 'cl'); if (a.sentAt) H.push({ t: a.sentAt, side: 'cl', who: a.name || 'Client', v: 'Sent their answers to Daymark' }); }
  for (const [sid, b] of Object.entries(r.decisions || {})) ans(b, sid, b.client ? 'Client' : 'Daymark' + (b.via && b.via !== 'check' ? ' (' + ((TKVIA.find(x => x[0] === b.via) || [])[1] || b.via).toLowerCase() + ')' : ''), b.client ? 'cl' : 'dm');
  if (r.submittedAt && !answersOf(r).some(a => a.sentAt)) H.push({ t: r.submittedAt, side: 'cl', who: 'Client', v: 'Sent their answers to Daymark' });
  for (const c of S.comments.values()) if (c.round === r.id && c.text) { const cl = c.client || (c.src && c.src !== 'note'); H.push({ t: c.at || 0, side: cl ? 'cl' : 'dm', who: c.who || (cl ? 'Client' : 'Daymark'), sid: c.sign, code: c.sign ? cd(c.sign) : '', v: (c.note ? 'Team note: ' : cl && c.src && !c.client ? 'Logged from ' + ((FB_SRC.find(x => x[0] === c.src) || [])[1] || c.src).toLowerCase() + ': ' : 'Commented: ') + '“' + String(c.text).slice(0, 90) + (String(c.text).length > 90 ? '…' : '') + '”' }); }
  for (const x of removedIn(r)) ids.add(x.id);
  for (const id of ids) { const s = S.signs.get(id); for (const h of (s && s.hist) || []) if (h.t >= T0 && h.v) H.push({ t: h.t, side: 'dm', who: 'Daymark', sid: id, code: code(s), v: h.v }); }
  return H.filter(h => h.t).sort((a, b) => b.t - a.t);
}
/* Daymark's own answer on a client round. Client answers are suggestions until accepted (Vic, Dec 22) */
const dmOwn = (r, id) => { const b = ((r && r.decisions) || {})[id]; return b && !b.client ? b : {}; };
function ckDm(r, s) { const d = (r && decOf(r, s.id)) || {}; const o = dmOwn(r, s.id); const old = o.d === 'approve' && !o.loc && !o.copy; return { ...d, loc: o.loc || (old ? 'ok' : ''), copy: s.nc ? 'ok' : o.copy || (old ? 'ok' : ''), other: o.other || '', spec: o.spec || '' }; }
/* what the clients said about one sign that Daymark hasn't settled yet */
function sortItem(r, s) {
  const d = decOf(r, s.id) || {}; const o = dmOwn(r, s.id); const dis = ((r.decisions || {})[s.id] || {}).dis || 0; const cv = (d.voices || []).filter(v => !v.team && (v.at || 0) > dis);
  const lead = r.lead && cv.find(v => v.pk === r.lead); const sug = {}, split = {};
  for (const f of ['loc', 'copy']) { if (f === 'copy' && s.nc) continue; const vals = [...new Set(cv.filter(v => (v.at || 0) > (o.at || 0) || !o[f]).map(v => v[f]).filter(x => x === 'ok' || x === 'chg' || x === 'tbc'))];
    if (!vals.length) continue; const pick = lead && lead[f] && lead[f] !== 'skip' ? lead[f] : vals.length === 1 ? vals[0] : ''; if (pick && pick !== o[f]) sug[f] = pick; else if (!pick) split[f] = vals; }
  const coms = typeof openFb === 'function' ? openFb(s.id) : 0; const pos = d.pos && !d.posDone && cv.some(v => v.pos) ? 1 : 0; const add = s.cadd && !s.t ? 1 : 0; const nnq = cv.filter(v => v.nn).map(v => v.name);
  const ans = Object.keys(sug).length || Object.keys(split).length;
  return ans || coms || pos || add || nnq.length ? { s, cv, sug, split, coms, pos, add, nnq, ans: !!ans, easy: Object.keys(sug).length && !Object.keys(split).length } : null;
}
const byOldClient = (r, s) => !isTeamRound(r) && s.st === 'Approved' && (s.hist || []).some(h => h.v === 'Approved by client in ' + r.name);
function clearSign(r, s) { const rr = S.rounds.get(r.id) || r; ['loc', 'copy', 'other', 'spec'].forEach(f => { if (dmOwn(S.rounds.get(r.id) || rr, s.id)[f]) setCk(S.rounds.get(r.id) || rr, S.signs.get(s.id), f, ''); });
  /* signs approved straight from client answers, before Daymark had to accept them, go back too */
  const s2 = S.signs.get(s.id); if (s2 && byOldClient(rr, s2) && dmOwn(S.rounds.get(r.id) || rr, s.id).d !== 'approve') patchSign(s.id, { st: 'Draft' }, 'Approval taken back in ' + r.name); }
/* set a client's input aside without acting on it. Anything they answer later shows again */
function dismissItem(r, sid) { const rr = S.rounds.get(r.id) || r; const all = { ...(rr.decisions || {}) }; all[sid] = { ...(all[sid] || {}), dis: now() }; put('rounds', { ...rr, decisions: all }); ansVer++; }
/* everything a client did in a round goes: answers, comments and suggestions, signs they added, and their changes to
   wording, graphics, arrows and translations, which go back to what they were (Vic, Dec 24) */
function clearAsk(r) { return new Promise(res => { let done = false; const fin = v => { if (done) return; done = true; res(v); };
  const cm = [...S.comments.values()].filter(x => x.round === r.id && x.client).length, ad = [...S.signs.values()].filter(s => s.cadd === r.id).length, ch = [...S.signs.values()].filter(s => (s.corig || {})[r.id] || s.ccr === r.id).length;
  const { el } = modal(`<h2>Clear the client’s input?</h2><p>For ${esc(r.name)}. Daymark’s own answers and notes stay either way.</p>
    <div class="clrq"><label><input type="radio" name="clrh" value="ans" checked><span><b>Answers only</b><small>Every reviewer’s answers go. Their comments and changes stay.</small></span></label>
    <label><input type="radio" name="clrh" value="all"><span><b>Everything from the client</b><small>${[ 'Answers', cm ? nOf(cm, 'comment') : 'comments', ad ? nOf(ad, 'sign') + ' they added' : 'signs they added', ch ? 'changes to ' + nOf(ch, 'sign') : 'changes to signs'].join(', ')}. Changed signs go back to how they were.</small></span></label></div>
    <div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri danger" id="mok">Clear</button></div>`, { onClose: () => fin(null) });
  el.querySelector('#mok').onclick = () => { const v = (el.querySelector('input[name=clrh]:checked') || {}).value || 'ans'; $('#modal').hidden = true; $('#modal').innerHTML = ''; fin(v); }; }); }
function clearClientAll(r) {
  clearClient(r); const out = { com: 0, add: 0, back: 0, left: [] };
  const cl = [...S.comments.values()].filter(x => x.round === r.id && x.client); const ids = new Set(cl.map(x => x.id));
  for (const x of [...S.comments.values()]) if (ids.has(x.id) || (x.parent && ids.has(x.parent))) { delDoc('comments', x.id); out.com++; }
  for (const s of [...S.signs.values()]) if (s.cadd === r.id) { delDoc('signs', s.id); out.add++; }
  for (const s of [...S.signs.values()]) {
    const o = (s.corig || {})[r.id];
    if (o) { const f = {}; for (const k of CORIG_KEYS) f[k] = o[k] === null ? undefined : o[k]; const rest = { ...(s.corig || {}) }; delete rest[r.id]; f.corig = Object.keys(rest).length ? rest : undefined; patchSign(s.id, f, 'Client changes from ' + r.name + ' undone'); out.back++; continue; }
    if (s.ccr === r.id) { /* changed before Daymark kept the original: the wording can still come back from the history */
      const h = [...(s.hist || [])].reverse().find(e => typeof e.v === 'string' && e.v.includes(' in ' + r.name) && /^Copy entered by/.test(e.v));
      const first = (s.hist || []).find(e => typeof e.v === 'string' && e.v.includes(' in ' + r.name) && /^Copy entered by/.test(e.v));
      if (first) { const m = first.v.match(/\. Was: (.*)$/); patchSign(s.id, { copy: m ? m[1].replace(/ \/ /g, '\n') : '', cby: undefined, cwho: undefined, ccr: undefined, ccAt: undefined }, 'Client wording from ' + r.name + ' undone'); out.back++; }
      else out.left.push(code(s)); } }
  return out;
}
function clearClient(r) { answersOf(r).forEach(a => delDoc('answers', a.id)); const rr = S.rounds.get(r.id) || r; const all = {}; for (const [k, v] of Object.entries(rr.decisions || {})) if (!v.client) all[k] = v; put('rounds', { ...rr, decisions: all, submittedAt: undefined }); ansVer++; }
/* a sign that isn't needed comes off the plan but stays in the round's history, where it can be restored (Vic, Dec 22) */
function notNeeded(r, s) { put('signs', { ...s, del: now(), nn: r.id, hist: hist(s, 'Not needed (' + r.name + ')') }); }
function restoreSign(s) { const { nn, ...rest } = s; put('signs', { ...rest, del: 0, hist: hist(s, 'Restored') }); }
const removedIn = r => [...S.signs.values()].filter(s => s.del && (s.nn === r.id || (r.signs || []).includes(s.id))).sort((a, b) => b.del - a.del);
/* take back every client answer on one sign, from every reviewer (Vic, Dec 22) */
function clearClientSign(r, sid) { for (const a of answersOf(r)) { if (!(a.a || {})[sid]) continue; const m = { ...(a.a || {}) }; delete m[sid]; put('answers', { ...a, a: m, at: now() }); } const rr = S.rounds.get(r.id) || r; const b = (rr.decisions || {})[sid]; if (b && b.client) { const all = { ...(rr.decisions || {}) }; delete all[sid]; put('rounds', { ...rr, decisions: all }); } ansVer++; }
function clearReviewer(r, pk) { const a = answersOf(r).find(x => x.pk === pk); if (a) delDoc('answers', a.id); ansVer++; }
/* a Daymark answer counts as locking in the client's only when the client answered that question; otherwise it's Daymark's own check (black) */
const cliHas = (r, s, f) => !isTeamRound(r) && ((decOf(r, s.id) || {}).voices || []).some(v => !v.team && v[f]);
const sortList = r => r && !isTeamRound(r) ? rSigns(r).map(s => sortItem(r, s)).filter(Boolean) : [];
function acceptItem(r, it) { for (const [f, v] of Object.entries(it.sug)) setCk(S.rounds.get(r.id) || r, S.signs.get(it.s.id), f, v); }
/* the panel beside the sign list: client feedback to sort, and the round's history (Vic, Dec 22) */
function ckBox(r, SL) {
  const bx = $('#ckbox'); if (!bx) return; const tab = isTeamRound(r) && C.box === 'sort' ? 'hist' : C.box; bx.hidden = !tab; $('#stage').classList.toggle('boxon', !!tab); if (!tab) { bx.innerHTML = ''; return; }
  const W = { ok: 'Yes', chg: 'No', tbc: 'TBC', skip: 'Skipped' }; const FL = { loc: 'Place', copy: 'Content' };
  const when = t => { const d = new Date(t); return d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase(); };
  const tabs = `<div class="cbxh"><div class="cbxt">${isTeamRound(r) ? '' : `<button class="${tab === 'sort' ? 'on' : ''}" data-box2="sort">Incoming${SL.length ? `<b>${SL.length}</b>` : ''}</button>`}<button class="${tab === 'hist' ? 'on' : ''}" data-box2="hist">History</button></div><button class="cbxx" id="cbxx" aria-label="Close" data-tip="Close">×</button></div>`;
  let body = '';
  if (tab === 'sort') {
    const easy = SL.filter(it => it.easy);
    const val = v => `<span class="cv ${v}">${W[v] || '—'}</span>`;
    /* laid out like the sign list: one row per reviewer, with Location, Content and Other dots (Vic, Dec 22) */
    const LB = { loc: 'location', copy: 'content', other: 'other' }; const SAY = { ok: 'yes', chg: 'no', tbc: 'TBC' };
    const dot = (v, f, nm) => v === 'skip' || !v ? `<span class="ckd na" data-tip="${esc(nm)} hasn’t answered">${v === 'skip' ? '–' : ''}</span>` : `<span class="ckd ${v}" data-tip="${esc(nm)}: ${LB[f]} ${SAY[v] || v}">${v === 'ok' ? CHIP_T : v === 'chg' ? '!' : v === 'tbc' ? '?' : ''}</span>`;
    const item = it => { const s = it.s; const t = typeOf(s.t); const zn = (zoneOf(s) || {}).name || '';
      const rows = it.cv.filter(v => v.loc || v.copy || v.other || v.fb || v.pos).map(v => `<div class="cbr"><span class="nm" data-tip="${v.at ? 'Answered ' + when(v.at) : ''}">${esc(v.name)}${v.role ? `<small>${esc(v.role)}</small>` : ''}</span>${dot(v.loc, 'loc', v.name)}${s.nc ? '<span class="ckd na" data-tip="Nothing written on this sign">–</span>' : dot(v.copy, 'copy', v.name)}${v.other ? dot(v.other, 'other', v.name) : v.fb === 'yes' ? `<span class="ckd chg" data-tip="${esc(v.name)} left feedback">!</span>` : dot('', 'other', v.name)}</div>`).join('');
      const extra = [it.nnq && it.nnq.length ? `${esc(it.nnq.join(' and '))} ${it.nnq.length > 1 ? 'say' : 'says'} it isn’t needed` : '', it.pos ? 'New position marked on the plan' : '', it.coms ? nOf(it.coms, 'comment') + ' to read' : '', it.add ? 'Added by the client, needs a sign type' : ''].filter(Boolean);
      /* one plain line: what the client says, or where they disagree */
      const by = {}; for (const [f, v] of Object.entries(it.sug)) (by[v] = by[v] || []).push(LB[f]);
      const who = it.cv.length > 1 ? 'All reviewers' : esc((it.cv[0] || {}).name || 'The client');
      const says = Object.entries(by).map(([v, fs]) => `<b class="cv ${v}">${SAY[v]}</b> to ${fs.join(' and ')}`).join(', ');
      const verdict = it.easy ? `${who} ${it.cv.length > 1 ? 'say' : 'says'} ${says}` : it.ans ? `<span class="fx">Reviewers disagree on ${Object.keys(it.split).map(f => LB[f]).join(' and ')}</span>` : extra.length ? 'Needs a look' : '';
      const act = it.easy ? `<button class="btn sm pri" data-acc="${s.id}" data-tip="Lock in the client’s answer. ${it.sug.loc === 'ok' && (s.nc || it.sug.copy === 'ok') ? 'The sign moves to Approved' : 'The sign stays as it is until the change is made'}">Lock in</button>` : `<button class="btn sm" data-bsel="${s.id}" data-tip="${it.ans ? 'Open the sign and pick the answer yourself' : 'Open the sign to read it and act on it'}">${it.ans ? 'Decide' : 'Open'}</button>`;
      return `<div class="cbi"><button class="cbih" data-bsel="${s.id}" data-tip="Show this sign"><span class="cpill"${t ? ` style="${tpc(typeCol(t) || '#0B0B0B')}"` : ''}>${esc(code(s) || 'New')}</span><b>${esc(sTitle(s))}</b>${zn ? `<small>${esc(zn)}</small>` : ''}</button>
        ${rows}${extra.length ? `<p class="cbix">${extra.join(' · ')}</p>` : ''}
        <div class="cbif"><span class="vd">${verdict}</span><span class="ac">${it.ans ? `<button class="tlink" data-dis="${s.id}" data-tip="Leave the sign as it is. If they answer again, it shows here again">Set aside</button>` : ''}${act}</span></div></div>`; };
    body = `<div class="cbxs"><p class="cbxp">Client answers only count once you’ve reviewed and locked them in.</p>${SL.length ? '<div class="cbhd"><span></span><span>Location</span><span>Content</span><span>Other</span></div>' : ''}${easy.length > 1 ? `<button class="btn sm" id="accAll" data-tip="Lock in every sign where the reviewers agree. Disagreements, comments and new positions stay here">Lock in all that agree (${easy.length})</button>` : ''}</div>${SL.length ? SL.map(item).join('') : '<p class="cbxe">Nothing incoming. Client answers show here as they arrive.</p>'}`;
  } else {
    const H = roundHistory(r); const hf = C.hf || ''; const L = H.filter(h => !hf || h.side === hf);
    const fb = (k, l) => `<button class="${hf === k ? 'on' : ''}" data-hf="${k}">${l}</button>`;
    const RM = removedIn(r);
    const rmBox = RM.length ? `<section class="cbrm"><h5>Removed from this round<span>${RM.length}</span></h5>${RM.map(x => `<div class="cbrmr"><span class="cpill">${esc(code(x) || 'New')}</span><span class="nm"><s>${esc(sTitle(x))}</s><small>${x.nn ? 'Not needed' : 'Deleted'} · ${esc(nzDate(x.del))}</small></span><button class="tlink" data-restore="${x.id}" data-tip="Put it back on the plan and in this round">Restore</button></div>`).join('')}</section>` : '';
    body = `<div class="cbxs"><span class="ckhf">${fb('', 'All')}${fb('dm', 'Daymark')}${fb('cl', 'Client')}</span></div>${rmBox}<ol class="ckhist">${L.map(h => `<li class="${h.side}"${h.sid ? ` data-bsel="${h.sid}" data-tip="Show this sign"` : ''}><span class="hw">${esc(h.who)}<time>${when(h.t)}</time></span><span class="hv">${h.code ? `<b class="mono">${esc(h.code)}</b> ` : ''}${esc(h.v)}</span></li>`).join('') || '<li class="na">Nothing yet.</li>'}</ol>`;
  }
  const y = (bx.querySelector('.cbxb') || {}).scrollTop || 0;
  bx.innerHTML = tabs + `<div class="cbxb">${body}</div>`; bx.querySelector('.cbxb').scrollTop = y;
  $$('[data-box2]', bx).forEach(x => x.onclick = () => { C.box = x.dataset.box2; render(); });
  $('#cbxx', bx).onclick = () => { C.box = null; render(); };
  $$('[data-hf]', bx).forEach(x => x.onclick = () => { C.hf = x.dataset.hf; render(); });
  $$('[data-bsel]', bx).forEach(x => x.onclick = () => { const s = S.signs.get(x.dataset.bsel); if (!s) return; if (s.plan !== C.plan) C.plan = s.plan; C.sel = s.id; render(); });
  $$('[data-acc]', bx).forEach(x => x.onclick = () => { const it = SL.find(i => i.s.id === x.dataset.acc); if (!it) return; acceptItem(r, it); toast(code(it.s) + ' locked in.', () => undo()); render(); });
  $$('[data-restore]', bx).forEach(x => x.onclick = () => { const sg = S.signs.get(x.dataset.restore); if (!sg) return; restoreSign(sg); toast(code(sg) + ' restored.', () => undo()); render(); });
  $$('[data-dis]', bx).forEach(x => x.onclick = () => { dismissItem(r, x.dataset.dis); toast('Set aside.', () => undo()); render(); });
  { const a = $('#accAll', bx); if (a) a.onclick = () => { const l = SL.filter(i => i.easy); l.forEach(i => acceptItem(S.rounds.get(r.id) || r, i)); toast(nOf(l.length, 'sign') + ' locked in.', () => undo()); render(); }; }
}
const ckMine = (r, s) => { if (!usesAnswers(r)) return ckOf(r, s); const d = myDec(r, s.id); return { ...d, loc: d.loc || '', copy: s.nc ? 'ok' : d.copy || '' }; };
const ckRound = () => S.client ? clientRound() : S.rounds.get(RV.sel);
/* checked means every question has an answer, TBC included. Ticked off (Yes) is a different thing (Vic, Dec 24) */
const ckSeen = (r, s) => { const k = ckOf(r, s); return !!k.nn || (!!k.loc && (s.nc || !!k.copy)); }; /* 'this sign isn't needed' counts as checked */
function ckCounts(r) { const l = rSigns(r); const st = l.map(s => ckState(r, s)); const seen = l.filter(s => ckSeen(r, s)).length; return { seen, unseen: l.length - seen, n: l.length, ok: st.filter(x => x === 'ok').length, chg: st.filter(x => x === 'chg').length, wait: st.filter(x => x === 'wait').length }; }
/* things the client sent back that Daymark still has to sort */
const ckTodo = (r, s) => { const d = decOf(r, s.id) || {}; return (d.pos && !d.posDone ? 1 : 0) + (s.cadd && !s.t ? 1 : 0) + (typeof openFb === 'function' ? openFb(s.id) : 0); };

/* what the client sent back in a round. Daymark sees it as a summary at the top of Review, a count on the Review tab,
   and tags on each sign. Each kind filters the checklist (Vic, Dec 14) */
const BACKTIP = { split: 'Reviewers gave different answers. You decide', ok: 'The client approved these', chg: 'The client wants the location or copy changed', copy: 'The client typed in the wording', move: 'The client marked a new position on the plan', add: 'Signs the client says are missing', note: 'Notes and feedback from the client to read' };
const BACK = [['split', 'disagreements'], ['ok', 'approved'], ['chg', 'changes'], ['copy', 'copy entered'], ['move', 'new positions'], ['add', 'new signs'], ['note', 'notes']];
function backOf(r, s) { const d = decOf(r, s.id) || {}; const k = []; if (d.split) k.push('split'); if (d.client && d.d === 'approve') k.push('ok'); if (d.client && d.d === 'change') k.push('chg'); if (s.ccr === r.id) k.push('copy'); if (d.pos && !d.posDone && d.client) k.push('move'); if (s.cadd === r.id && s.cby === 'client') k.push('add'); if ([...S.comments.values()].some(c => c.sign === s.id && c.round === r.id && c.client && !c.done)) k.push('note'); return k; }
function backFromClient() { let n = 0; for (const r of roundsSorted()) { if (r.kind === 'team' || !r.sentAt) continue; for (const s of rSigns(r)) { const d = decOf(r, s.id) || {}; n += (d.pos && !d.posDone ? 1 : 0) + (s.cadd === r.id && s.cby === 'client' && !s.t ? 1 : 0) + [...S.comments.values()].filter(c => c.sign === s.id && c.round === r.id && c.client && !c.done).length; } } return n; }
const flagOf = s => s.f ? (s.note || 'Flagged') : '';
function ckOrder(r) { const l = rSigns(r); const out = []; for (const pl of plansSorted()) { const here = l.filter(s => s.plan === pl.id); for (const z of zonesOn(pl.id)) out.push(...here.filter(s => (zoneOf(s) || {}).id === z.id).sort(byCode)); out.push(...here.filter(s => !zoneOf(s)).sort(byCode)); } return out; }
function ckGo(s) { if (!s) { C.sel = null; render(); return; } C.sel = s.id; if (s.plan !== C.plan) { C.plan = s.plan; C.pv.fitted = null; } render(); /* close in on the sign, as the client's review does; if you've zoomed in further yourself, it stays (Vic, Dec 24) */ let z = C.pv.V.z; try { z = Math.max(z, Math.min(40, C.pv.target().z * 3.5)); } catch (e) { } const I = C.pv.inset; C.pv.glide({ z, x: I.l + (C.pv.W - I.l - I.r) / 2 - s.x * z, y: I.t + (C.pv.H - I.t - I.b) / 2 - s.y * z }); }
/* next sign still to check after this one, wrapping round */
function ckNext(r, from) { const o = ckOrder(r); const i = o.findIndex(s => s.id === from); for (let k = 1; k <= o.length; k++) { const s = o[(i + k + o.length) % o.length]; if (ckState(r, s) === 'wait') return s; } return null; }
function ensureRound() {
  let rs = roundsSorted();
  if (!rs.length && liveSigns().length) { const r0 = { id: uid('r'), name: 'Round 1', kind: 'client', created: now(), live: 1, signs: [], out: [], decisions: {} }; put('rounds', r0); rs = [r0]; }
  if (!RV.sel || !S.rounds.has(RV.sel)) RV.sel = rs[0] ? rs[0].id : null;
}
async function newCheckRound(anchor) {
  const go = kind => { const last = roundsSorted().find(x => x.kind !== 'team'); const ids = liveSigns().filter(s => s.st !== 'Complete').filter(s => kind === 'team' || !last || ckState(last, s) !== 'ok' || ckTodo(last, s)).map(s => s.id);
    const nClient = roundsSorted().filter(x => x.kind !== 'team').length;
    /* carry each sign's answers into the new round so nobody starts from scratch (Vic, Dec 24). Yes and TBC carry over,
       No starts blank so the change gets checked again, and what was said last round shows beside each question.
       The old round is never touched: changes in the new round stay in the new round */
    const rid = uid('r'), dec = {}, asks = [];
    if (last && kind !== 'team') for (const id of ids) { const sg = S.signs.get(id); if (!sg) continue; const o = dmOwn(last, id), d = decOf(last, id) || {}; const cv = (d.voices || []).filter(v => !v.team); const cl = f => { const v = [...cv].reverse().find(v => v[f]); return v ? v[f] : ''; };
      const was = { loc: o.loc || '', copy: o.copy || '', cloc: cl('loc'), ccopy: cl('copy') }; if (!Object.values(was).some(Boolean)) continue;
      const keep = f => (o[f] === 'tbc' || o[f] === 'ok') && was['c' + f] !== 'chg' ? o[f] : '';
      dec[id] = { from: last.id, was, ...(keep('loc') ? { loc: keep('loc') } : {}), ...(keep('copy') && !sg.nc ? { copy: keep('copy') } : {}) };
      for (const f of ['loc', 'copy']) if (o[f] === 'tbc') { const q = askOf(last, sg, f); if (q) asks.push({ ...q, id: uid('c'), round: rid, at: now() }); } }
    asks.forEach(q => put('comments', q));
    const r = { id: rid, name: kind === 'team' ? 'Internal review' : 'Round ' + (nClient + 1), kind, created: now(), signs: ids, decisions: dec }; put('rounds', r); RV.sel = r.id; C.sel = null; render();
    toast(kind === 'team' ? 'Walk the plan and tick each sign. Nothing changes status.' : nOf(ids.length, 'sign') + ' carried over. Approved signs stay approved.', () => undo()); };
  /* one kind of round (Vic, Dec 14): you tick it, or share the link and the client ticks it */
  go('client');
}

/* the sign as a simple rectangle with its width and height, for anyone, not a technical drawing */
function ckSize(dm) { const w = +(dm && (dm.w || dm[0])) || 0, h = +(dm && (dm.h || dm[1])) || 0; if (!w || !h) return ''; const W = 300, H = 96, k = Math.min((W - 110) / w, (H - 40) / h), rw = w * k, rh = h * k, x = (W - 50 - rw) / 2, y = 22 + (H - 40 - rh) / 2;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" aria-label="${w} by ${h} mm"><rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="${x}" y1="${y - 10}" x2="${x + rw}" y2="${y - 10}" stroke="currentColor" stroke-width=".8"/><text x="${W / 2}" y="${y - 14}" text-anchor="middle" font-size="11" fill="currentColor">${w} mm</text><line x1="${x + rw + 10}" y1="${y}" x2="${x + rw + 10}" y2="${y + rh}" stroke="currentColor" stroke-width=".8"/><text x="${x + rw + 16}" y="${y + rh / 2 + 4}" font-size="11" fill="currentColor">${h} mm</text></svg>`; }
function renderCheck() {
  const team = !S.client; if (team) ensureRound();
  const main = $('#main'); const r = ckRound();
  if (!r) { if (C.pv) { C.pv.destroy(); C.pv = null; } main.innerHTML = team ? `<section class="view wk on"><div class="float psheet"><div class="psh">${aboutBtn('review')}<div><h1>Review</h1><p>${esc(helpLine('review'))}</p></div></div><div class="pempty">No signs to review yet.<small>Mark sign locations on the plan and they show up here.</small><button class="tlink" id="ckgo">Go to the plan</button></div></div></section>` : `<section class="view wk on"><div class="float psheet"><div class="psh"><div><h1>Nothing to review yet</h1><p>Daymark hasn’t shared the sign plan yet. You’ll get a link when it’s ready.</p></div></div></div></section>`; const g = $('#ckgo'); if (g) g.onclick = () => setStage('plan'); return; }
  const list = rSigns(r); const plans = [...new Set(list.map(s => s.plan))].map(id => S.plans.get(id)).filter(Boolean);
  if (!C.plan || !plans.some(p => p.id === C.plan)) C.plan = (plans[0] || {}).id;
  if (C.sel && !list.some(s => s.id === C.sel)) C.sel = null;
  if (!main.querySelector('#stage.cview')) {
    main.innerHTML = `<section class="stage cview lon" id="stage">
      <div class="float" id="zoompill"><button id="czout" aria-label="Zoom out" title="Zoom out">[−]</button><span class="pct" id="czv">100%</span><button id="czin" aria-label="Zoom in" title="Zoom in">[+]</button><button id="czfit" title="Fit the plan">Fit</button></div>
      <button class="float pltuck" id="pltuck" aria-label="Hide the review panel" title="Hide the review panel"><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button><div class="float ckl" id="plist"><div class="cintro" id="cintro"></div><div class="tree" id="ctree"></div><div class="rfoot" id="cfoot"></div></div>
      <div class="float ckbox" id="ckbox" hidden></div>
      <div class="float" id="plbar"><div class="pltabs" id="cpltabs"></div></div>
      <div class="float" id="hint"></div><div class="float rvband" id="rvband" hidden></div><div class="rvtick" aria-hidden="true"><div><span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i></div><div><span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i> <span>Review mode</span><i>●</i></div></div>
      <aside class="float" id="insp"></aside></section>`;
    if (C.pv) C.pv.destroy();
    C.pv = new PlanView($('#stage'), pv => { const rr = ckRound(); if (!rr) return ''; const PSC = pinScale(pv); let s = marksSvg(pv, C.plan, { all: true }); /* everything drawn on the plan shows here too (Vic, Dec 23) */
      /* signs that cover a run or an area show it here too, under their pins (Vic, Dec 23) */
      s += rSigns(rr).filter(x => x.plan === C.plan && x.span).map(x => spanSvg(pv, x.span, wkSpanCol(x), C.sel === x.id, !S.client && C.zf && (zoneOf(x) || {}).id !== C.zf)).join('');
      let topSel = '';
      for (const x of rSigns(rr)) if (x.plan === C.plan) { const k = ckState(rr, x), d = decOf(rr, x.id) || {}; const one = (q, i) => pinSvg(pv, q, { k: i, hl: C.sel === x.id, sc: (C.sel === x.id ? 1.2 : 1) * PSC, hover: C.hover === x.id, bad: k === 'chg', ok: k === 'ok' && (cliHas(rr, x, 'loc') || cliHas(rr, x, 'copy')), okDm: k === 'ok' && !(cliHas(rr, x, 'loc') || cliHas(rr, x, 'copy')), dim: !S.client && C.zf && (zoneOf(x) || {}).id !== C.zf }); { const g = one(x, (x.more || []).length ? -1 : null) + (x.more || []).map((m, i) => one({ ...x, x: m[0], y: m[1] }, i)).join(''); if (C.sel === x.id) topSel = g; else s += g; } if (d.pos && !d.posDone) { const gp = C.gdrag && C.gdrag.id === x.id ? C.gdrag.pos : d.pos; s += moveGhost(pv, x, gp, S.client ? 'New position' : 'Client: ' + code(x)) + `<circle data-ghost="${x.id}" cx="${pv.sx(gp[0])}" cy="${pv.sy(gp[1])}" r="16" fill="transparent" style="cursor:move"><title>Drag to adjust the new position</title></circle>`; } }
      s += topSel;
      $('#czv') && ($('#czv').textContent = Math.round(pv.V.z / pv.target().z * 100) + '%'); return s; });
    C.pv.inset = { l: C.plTuck ? 64 : (innerWidth <= 1536 ? 392 : 452), r: 16, t: 68, b: 68 };
    const st = $('#stage');
    st.addEventListener('wheel', e => { if (e.target.closest('#insp,#plist,.menu')) return; C.pv.wheel(e); }, { passive: false });
    let drag = null;
    st.addEventListener('pointerdown', e => { if (e.target.closest('.float,.menu')) return; const rc = st.getBoundingClientRect(); const bx = C.pv.bx(e.clientX - rc.left), by = C.pv.by(e.clientY - rc.top); const rr = ckRound();
      if (C.pick) { const sid = C.pick; const sg = S.signs.get(sid); decPatch(rr, sid, { pos: [bx, by], posDone: undefined }); if ((S.client ? ckMine : ckOf)(S.rounds.get(rr.id), sg).loc !== 'tbc') setCk(S.rounds.get(rr.id), sg, 'loc', 'chg'); C.pick = null; toast('New position marked.' + (S.client ? ' Daymark will move it.' : ''), () => undo()); render(); return; }
      if (C.add) { const s = newSign({ plan: C.plan, x: bx, y: by, sp: takeSpot(), cadd: rr.id, what: '', by: S.me || '', cby: S.client ? 'client' : 'team' }); const cur = S.rounds.get(rr.id); if (!(cur.live && !cur.sentAt)) put('rounds', { ...cur, signs: [...(cur.signs || []), s.id] }); C.add = null; C.sel = s.id; toast('Sign added. Say what it should be and what it says.', () => undo()); render(); setTimeout(() => { const f = $('#ckw'); if (f) f.focus(); }, 80); return; }
      const gh = e.target.closest('[data-ghost]'); if (gh) { const d0 = decOf(rr, gh.dataset.ghost) || {}; C.gdrag = { id: gh.dataset.ghost, pos: [...d0.pos] }; C.sel = gh.dataset.ghost; st.setPointerCapture(e.pointerId); return; }
      const g = e.target.closest('g[data-id]'); if (g) { C.sel = g.dataset.id; render(); return; } drag = { s: [e.clientX, e.clientY], v: { ...C.pv.V } }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (C.gdrag) { const rc = st.getBoundingClientRect(); C.gdrag.pos = [C.pv.bx(e.clientX - rc.left), C.pv.by(e.clientY - rc.top)]; C.pv.draw(); return; } if (!drag) { const g = e.target.closest('g[data-id]'); const h = g && !e.target.closest('.float') ? g.dataset.id : null; if (h !== C.hover) { C.hover = h; C.pv.draw(); } return; } C.pv.V.x = drag.v.x + e.clientX - drag.s[0]; C.pv.V.y = drag.v.y + e.clientY - drag.s[1]; C.pv.draw(); });
    st.addEventListener('pointerup', e => { if (C.gdrag) { const g = C.gdrag; C.gdrag = null; const rr = ckRound(); decPatch(rr, g.id, { pos: g.pos, posDone: undefined }); toast('New position updated.', () => undo()); render(); return; } if (drag && Math.hypot(e.clientX - drag.s[0], e.clientY - drag.s[1]) < 4) { C.sel = null; render(); } drag = null; });
    $('#czin').onclick = () => C.pv.zoomBy(1.4); $('#czout').onclick = () => C.pv.zoomBy(1 / 1.4); $('#czfit').onclick = () => C.pv.fit(true); { const b = $('#pltuck'); if (b) b.onclick = () => { C.plTuck = !C.plTuck; try { localStorage.setItem('wm-pltuck', C.plTuck ? '1' : ''); } catch (e) { } render(); const sl = C.sel && S.signs.get(C.sel); if (sl) ckGo(sl); }; }
    setTimeout(() => C.pv && C.pv.fit(false), 30);
  }
  const st = $('#stage'); st.classList.toggle('picking', !!(C.pick || C.add)); st.classList.toggle('rvmode', team);
  /* the review mode ticker runs for a few seconds when you arrive, then settles to a thin red line (Vic, Dec 22) */
  if (team && !st.dataset.rvAt) { st.dataset.rvAt = Date.now(); st.classList.add('rvlive'); clearTimeout(C.rvT); C.rvT = setTimeout(() => st.classList.remove('rvlive'), 3500); }
  else if (!team && st.dataset.rvAt) { delete st.dataset.rvAt; st.classList.remove('rvlive'); }
  /* a band across the plan so it's obvious you're in Review, not editing the plan (Vic, Dec 14) */
  { const bd = $('#rvband'); bd.hidden = true; }
  $('#hint').innerHTML = C.pick ? `<b class="mp">Mark the new position</b>Click the plan where ${esc(code(S.signs.get(C.pick)))} should go. Esc to cancel.` : C.add ? `<b class="mp">Add a sign</b>Click the plan where the new sign goes. Esc to cancel.` : ''; $('#hint').classList.toggle('on', !!(C.pick || C.add));
  /* client, nothing open yet: point them at the start button */
  if (!team && !C.pick && !C.add && !C.sel && ckCounts(r).wait) { $('#hint').innerHTML = `<b class="mp">← Start with the red button</b>It takes you through each sign. Or click any sign on the plan.`; $('#hint').classList.add('on', 'ckpoint'); } else $('#hint').classList.remove('ckpoint');
  const pl = S.plans.get(C.plan);
  $('#cpltabs').innerHTML = plans.map(p => { const l = list.filter(s => s.plan === p.id); const ok = l.filter(s => ckState(r, s) === 'ok').length; return `<div class="ptab ${p.id === C.plan ? 'on' : ''}"><button class="ptn" data-cpl="${p.id}">${esc(p.name)} <span class="mono">${ok}/${l.length}</span></button></div>`; }).join('');
  $$('[data-cpl]').forEach(b => b.onclick = () => { C.plan = b.dataset.cpl; C.sel = null; C.zf = null; C.pv.fitted = null; render(); setTimeout(() => C.pv.fit(true), 20); });
  if (pl) C.pv.setLayers(revLayers(lastRev(pl)), 'c' + pl.id, lastRev(pl).wo);
  const c = ckCounts(r); const shared = !!r.sentAt; const tr = isTeamRound(r);
  const todoN = team ? list.filter(s => ckTodo(r, s)).length : 0; const SL = team ? sortList(r) : []; const sortN = SL.length;

  /* head: which round, how far through it */
  /* team head, tidied (Vic, Dec 22): the round and its dates, the two actions, then Progress, Client answers and Reviewers as their own sections */
  const sec = (h, aside, body) => `<section class="cks"><div class="cksh"><h4>${h}</h4>${aside ? `<span>${aside}</span>` : ''}</div>${body}</section>`;
  $('#cintro').innerHTML = team
    ? `<div class="ckt"><span class="ckey">${tr ? 'Internal review' : 'Review round'}</span>${aboutBtn('review')}</div>
       <button class="ckr" id="ckr" data-opener data-tip="Switch to another round, rename this one, or start a new one"><b>${esc(r.name)}</b>${CHEV}</button>
       ${tr ? `<div class="ckbt"><button class="${C.box === 'hist' ? 'on' : ''}" data-box="hist" data-tip="Everything that’s happened in this round">History</button></div>` : ckFlow(r, c, SL, shared)}`
    : (() => { const c1 = ckCounts(r); const done = !c1.wait; return `${aboutBtn('client')}<h2>Check your signs</h2><ol class="cksteps"><li class="${done ? 'dn' : 'on'}"><b>1</b>Check each sign’s location and copy</li><li class="${done && !r.submittedAt ? 'on' : r.submittedAt ? 'dn' : ''}"><b>2</b>Send your review to Daymark</li></ol>${done ? '' : `${c1.ok || c1.chg ? '' : '<p class="ckhint">Start here. We’ll take you through each sign, one at a time.</p>'}<button class="btn red ckstart${C.sel ? '' : ' go'}" id="ckstart">${c1.ok || c1.chg ? 'Keep going' : 'Start checking'} →<span class="mono">${c1.n - c1.wait + 1} of ${c1.n}</span></button>`}`; })();
  if (!team) $('#cintro').innerHTML += `<div class="rstat"><span><b>${c.seen}</b> checked</span><span class="${c.chg ? 'c' : ''}"><b>${c.chg}</b> ${c.chg === 1 ? 'change' : 'changes'}</span><span><b>${c.wait}</b> to check</span></div><div class="rprog"><i class="ok" style="flex:${c.ok}"></i><i class="ch" style="flex:${c.chg}"></i><i class="wt" style="flex:${c.wait}"></i></div>`;
  if (team && tr) { const pct = c.n ? Math.round((c.seen) / c.n * 100) : 0;
    $('#cintro').innerHTML += sec('Progress', `<span data-tip="Signs checked or marked for a change, out of every sign in this round">${pct}%</span>`, `<div class="rprog"><i class="ok" style="flex:${c.ok}"></i><i class="ch" style="flex:${c.chg}"></i><i class="wt" style="flex:${c.wait}"></i></div><div class="rstat"><span><b>${c.ok}</b> checked</span><span class="${c.chg ? 'c' : ''}"><b>${c.chg}</b> ${c.chg === 1 ? 'change' : 'changes'}</span><span><b>${c.wait}</b> to check</span></div>`); }
  if (team && !tr) { const tally = {}; BACK.forEach(([k]) => tally[k] = 0); list.forEach(s => backOf(r, s).forEach(k => tally[k]++)); const any = BACK.some(([k]) => tally[k]);
     }
  /* who's reviewing from the client's side, how far each has got, and who has the final say. Final say only matters with two or more (Vic, Dec 22) */
  
  /* the checklist: this plan, zone by zone, the way you'd walk the building */
  if (!team) { C.cf = null; C.zf = null; } const here = list.filter(s => s.plan === C.plan && (!C.cf || backOf(r, s).includes(C.cf)));
  const zs = zonesOn(C.plan); const groups = zs.map(z => ({ z, l: here.filter(s => (zoneOf(s) || {}).id === z.id) })); groups.push({ z: null, l: here.filter(s => !zoneOf(s)) });
  const chip = (s, f, k) => { const v = ckOf(r, s)[f]; const lbl = f === 'loc' ? 'Location' : 'Copy'; if (f === 'copy' && s.nc) return `<span class="ckc na" title="No copy on this sign">No copy</span>`; return `<button class="ckc${v === 'ok' ? ' ok' : v === 'chg' ? ' chg' : ''}" data-ckc="${s.id}|${f}" title="${v === 'ok' ? lbl + ' checked. Click to untick' : v === 'chg' ? lbl + ' needs a change. Open the sign to see it' : 'Tick if the ' + lbl.toLowerCase() + ' is right'}"><i>${v === 'ok' ? CHIP_T : v === 'chg' ? '!' : ''}</i>${lbl}</button>`; };
  const tag = s => { const d = decOf(r, s.id) || {}; const t = []; if (s.f) t.push(`<span class="fx">${FLAGF}${esc(team ? flagOf(s) : 'Daymark asks: ' + (clientNote(s) || 'please check'))}</span>`); if (s.cadd) t.push('<span class="fx">Added' + (team ? ' by the client' : '') + '</span>'); if (d.pos && !d.posDone) t.push('<span class="fx">New position marked</span>'); if (team && (d.loc === 'tbc' || d.copy === 'tbc')) t.push(`<span class="fx">Client: ${d.loc === 'tbc' && d.copy === 'tbc' ? 'place and wording' : d.loc === 'tbc' ? 'place' : 'wording'} TBC</span>`); if (team && s.ccr === r.id) t.push('Copy from the client'); if (team && typeof openFb === 'function' && openFb(s.id)) t.push(`<span class="fx">${nOf(openFb(s.id), 'note')} to action</span>`); return t.join(' · '); };
  const badge = s => { const q = ckState(r, s); return q === 'ok' ? '<i class="wbd ok" title="Checked">' + CHIP_T + '</i>' : q === 'chg' ? '<i class="wbd chg" title="Needs a change">!</i>' : (typeof wkUnsure === 'function' && wkUnsure(r, s)) ? '<i class="wbd tbc" title="TBC">?</i>' : '<i class="wbd wt" title="To check"></i>'; };
  /* three circles: location, copy, other (notes and feedback to action) (Vic, Dec 22) */
  /* the list's dots: solid = Daymark's locked-in answer; outlined = what the client said, not locked in yet (Vic, Dec 22) */
  const LBL = { loc: 'Location', copy: 'Content' }; const SAYW = { ok: 'yes', chg: 'no', tbc: 'TBC' };
  const cliOf = (s, f) => { if (!team || tr) return ''; const vals = [...new Set(((decOf(r, s.id) || {}).voices || []).filter(v => !v.team && (v.at || 0) > (((r.decisions || {})[s.id] || {}).dis || 0)).map(v => v[f]).filter(x => x === 'ok' || x === 'chg' || x === 'tbc'))]; return vals.length === 1 ? vals[0] : vals.length > 1 ? 'split' : ''; };
  const dot1 = (s, f) => { const v = ckOf(r, s)[f]; const lbl = LBL[f]; if (f === 'copy' && s.nc) return `<span class="ckd na" data-tip="Nothing written on this sign">–</span>`;
    if (!v) { const c = cliOf(s, f); if (c) return `<button class="ckd sug ${c}" data-ckc="${s.id}|${f}" data-tip="${c === 'split' ? 'Client reviewers disagree on the ' + lbl.toLowerCase() + '. Not locked in yet' : 'Client said ' + SAYW[c] + ' to the ' + lbl.toLowerCase() + '. Not locked in yet. Click to tick it yourself'}">${c === 'ok' ? CHIP_T : c === 'chg' ? '!' : c === 'tbc' ? '?' : '≠'}</button>`; }
    const own = (r.decisions || {})[s.id] || {}; const inn = !cliHas(r, s, f); const W2 = { ok: 'yes', chg: 'needs a change', tbc: 'TBC' };
    return `<button class="ckd ${v || ''}${v && inn ? ' dm' : ''}" data-ckc="${s.id}|${f}" data-tip="${v ? lbl + ': ' + W2[v] + (inn ? ', checked by Daymark' : ', locked in') + '. Click to ' + (v === 'ok' ? 'untick' : 'change') : 'Tick if the ' + lbl.toLowerCase() + ' is right'}">${v === 'ok' ? CHIP_T : v === 'chg' ? '!' : v === 'tbc' ? '?' : ''}</button>`; };
  const dots = s => { const d = decOf(r, s.id) || {}; const nfb = typeof openFb === 'function' ? openFb(s.id) : 0; const oth = d.other === 'chg' || nfb ? 'chg' : (d.fb === 'none' || (d.fb && !nfb)) ? 'ok' : ''; return dot1(s, 'loc') + dot1(s, 'copy') + `<span class="ckd ${oth}${oth === 'ok' ? ' sug' : ''}" data-tip="${nfb ? nOf(nfb, 'comment') + ' from the client to action' : oth === 'ok' ? 'Client: no other feedback' : 'Other feedback from the client'}">${oth === 'ok' ? CHIP_T : oth === 'chg' ? (nfb || '!') : ''}</span>`; };
  const row = s => `<div class="lr ck${C.sel === s.id ? ' on' : ''} k-${ckState(r, s)}${(decOf(r, s.id) || {}).split ? ' split' : ''}" data-row="${s.id}"><span class="c"><span class="wpill xs" style="--pc:${wkCol(s).c};--pt:${wkCol(s).t}">${esc(code(s))}</span></span><span class="tm"><span class="t">${esc(s.what || (s.cadd ? 'New sign' : s.t ? 'No name yet' : 'Not described yet'))}</span><span class="m">${s.nc ? (s.gfx ? 'Graphics: ' + esc(s.gfx) : '<span class="na">No copy</span>') : s.copy ? '“' + esc(String(s.copy).replace(/\n+/g, ' / ')) + '”' : '<span class="fx">No copy yet</span>'}${tag(s) ? ' · ' + tag(s) : ''}</span></span><span class="cks">${team ? dots(s) : chip(s, 'loc') + chip(s, 'copy')}</span></div>`;
  $('#ctree').innerHTML = groups.filter(g => g.l.length || g.z).map(({ z, l }) => { const ok = l.filter(s => ckState(r, s) === 'ok').length; return `<section class="lsec ckz"><div class="ckzr"><button class="lg ckzh${C.zf && z && C.zf === z.id ? ' on' : ''}"${team ? ` data-zf="${z ? z.id : ''}" title="${z ? 'Fade the other zones on the plan' : ''}"` : ''}><span>${z ? esc(z.name) : 'Not in a zone'}</span><sup>${ok}/${l.length}</sup></button><button class="tlink mid ckadd" data-addz="${z ? z.id : ''}" ${S.client ? `title="Anything missing${z ? ' in ' + esc(z.name) : ''}? Add a sign">+ Add a sign` : `data-tip="Signs are added on the plan. This opens the Plan page${z ? ' at ' + esc(z.name) : ''}">+ Add on plan`}</button></div>${l.sort(byCode).map(row).join('')}</section>`; }).join('') || `<p class="na pad">${C.cf ? 'Nothing like that on this plan.' : 'No signs on this plan in this round.'}</p>`;
  if (team) $('#ctree').innerHTML = `<div class="ckhd"><span class="ckkey" tabindex="0">Key<div class="ckkp"><div><i class="ckd ok dm">${CHIP_T}</i>Checked by Daymark</div>${tr ? '' : `<div><i class="ckd sug ok">${CHIP_T}</i>Client answer, waiting for you</div><div><i class="ckd ok">${CHIP_T}</i>Locked in</div>`}<p>Red means a change, amber means TBC.</p></div></span><span data-tip="Is the sign in the right place?">Location</span><span data-tip="Is the wording and content right? What the sign says and what goes on it">Content</span><span data-tip="Any other notes or feedback">Other</span></div>` + $('#ctree').innerHTML;
  if (C.cf) $('#ctree').innerHTML = `<div class="ckf">Showing ${esc((BACK.find(x => x[0] === C.cf) || [])[1] || '')} from the client<button class="tlink" id="ckfx">Show all</button></div>` + $('#ctree').innerHTML;

  /* foot */
  if (team) $('#cfoot').innerHTML = c.unseen ? `<button class="tlink" id="apAll" data-tip="Answers Yes to location and content on every sign that hasn’t been answered yet. You can undo it">Tick yes on the rest (${c.unseen})</button>` : `<div class="cdone">${c.chg ? nOf(c.chg, 'change') + ' to make, then start the next round.' : tr ? 'Every sign checked. Ready to share.' : 'Every sign approved.'}</div>`;
  else $('#cfoot').innerHTML = (c.n && c.seen === c.n) ? '<div class="cdone">Every sign is checked. Thank you.</div>' : r.submittedAt ? `<div class="cdone">Sent to Daymark ${esc(nzDate(r.submittedAt))}. You can still make changes.</div>` : `<button class="btn${c.wait ? '' : ' red'}" id="csub">Send my review to Daymark</button>${c.wait && (c.ok || c.chg) ? `<button class="tlink" id="apAll" title="Ticks location and copy on every sign you haven’t checked yet">Everything else is right (${c.wait})</button>` : ''}`;

  /* bindings */
  /* right-click a sign in the list: take back Daymark's or the client's answers, or mark it not needed */
  if (team) $$('#ctree [data-row]').forEach(x => x.oncontextmenu = e => { e.preventDefault(); const sg = S.signs.get(x.dataset.row); if (!sg) return; const at = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) };
    const own = dmOwn(r, sg.id); const hasDm = !!(own.loc || own.copy || own.other); const hasCl = ((decOf(r, sg.id) || {}).voices || []).some(v => !v.team);
    const I = [{ h: code(sg) + (sg.what ? ' · ' + sg.what : '') }, { html: '<span class="gl"></span>Open sign', act: () => ckGo(sg) }, { sep: 1 }];
    if (hasDm) I.push({ html: '<span class="gl">↺</span>Clear Daymark’s answers', act: () => { clearSign(r, sg); toast(code(sg) + ': Daymark’s answers cleared.', () => undo()); render(); } });
    if (!tr && hasCl) I.push({ html: '<span class="gl">↺</span>Clear the client’s answers', act: () => { clearClientSign(r, sg.id); toast(code(sg) + ': client answers cleared.', () => undo()); render(); } }, { html: '<span class="gl"></span><span class="lb">Set client answers aside<span class="d">Leaves them in place but off your list</span></span>', act: () => { dismissItem(r, sg.id); toast('Set aside.', () => undo()); render(); } });
    if (!hasDm && !(hasCl && !tr)) I.push({ html: '<span class="gl"></span><span class="lb">No answers to clear<span class="d">Nothing has been answered on this sign yet</span></span>', act: () => { } });
    I.push({ sep: 1 }, { html: '<span class="gl">×</span>Mark as not needed', danger: 1, act: () => { notNeeded(r, sg); if (C.sel === sg.id) C.sel = null; toast(code(sg) + ' marked not needed. Restore it from History.', () => undo()); render(); } });
    menuAt(at, I); });
  $$('#ctree [data-row]').forEach(x => { x.onmouseenter = () => { C.hover = x.dataset.row; C.pv.draw(); }; x.onmouseleave = () => { C.hover = null; C.pv.draw(); };
    x.onclick = e => { if (e.target.closest('[data-ckc]')) return; C.sel = x.dataset.row; const s = S.signs.get(C.sel); render(); const z = C.pv.V.z; const I = C.pv.inset; C.pv.glide({ z, x: I.l + (C.pv.W - I.l - I.r) / 2 - s.x * z, y: I.t + (C.pv.H - I.t - I.b) / 2 - s.y * z }); }; });
  $$('[data-ckc]').forEach(b => b.onclick = e => { e.stopPropagation(); const [id, f] = b.dataset.ckc.split('|'); const s = S.signs.get(id); const v = ckOf(ckRound(), s)[f]; setCk(ckRound(), s, f, v === 'ok' ? '' : 'ok'); });
  $$('[data-cf]').forEach(b => b.onclick = () => { C.cf = C.cf === b.dataset.cf ? null : b.dataset.cf; render(); });
  $$('[data-lead]').forEach(b => b.onclick = () => { const rr = ckRound(); const pk = b.dataset.lead; put('rounds', { ...rr, lead: rr.lead === pk ? undefined : pk }); toast(rr.lead === pk ? 'No one has the final say. Disagreements stay with you.' : 'Their answer counts when reviewers disagree.'); render(); });
  const cfx = $('#ckfx'); if (cfx) cfx.onclick = () => { C.cf = null; render(); };
  $$('[data-zf]').forEach(b => b.onclick = () => { const z = b.dataset.zf || null; C.zf = C.zf === z ? null : z; render(); });
  $$('[data-addz]').forEach(b => b.onclick = () => { if (!S.client) { S.plan = C.plan; P.sel = new Set(); P.mk = null; P.zoneF = b.dataset.addz || ''; P.tool = 'select'; setStage('plan'); return; } C.add = { zone: b.dataset.addz }; C.pick = null; render(); });
  const cs0 = $('#ckstart'); if (cs0) cs0.onclick = () => { const o = ckOrder(r); ckGo(ckNext(r, C.sel || (o[o.length - 1] || {}).id) || o[0]); };
  if (team) ckBox(r, SL); else { const bx = $('#ckbox'); if (bx) bx.hidden = true; }
  $$('[data-rvx]').forEach(x => x.onclick = async () => { const p = reviewers(r).find(q => q.pk === x.dataset.rvx); if (!p || !await confirmBox('Remove ' + p.name + '’s answers?', 'Everything ' + p.name + ' answered in this round is removed. Their comments stay.', 'Remove answers')) return; clearReviewer(r, p.pk); toast(p.name + '’s answers removed.', () => undo()); render(); });
  /* one step open at a time: opening one closes the others; clicking the open one closes it */
  $$('[data-flow]').forEach(x => x.onclick = () => { const n = +x.dataset.flow; C.flow = C.flowOpen === n ? -1 : n; render(); });
  { const b = $('#flChk'); if (b) b.onclick = () => { C.walk = 'int'; const w = ckOrder(r).find(x => ckState(r, x) === 'wait') || ckOrder(r)[0]; ckGo(w); }; }
  $$('[data-flrec]').forEach(b => b.onclick = () => { C.flRecOpen = !C.flRecOpen; render(); });
  { const b = $('#flRec'); if (b) b.onclick = () => { C.via = $('#flvia').value; C.walk = 'rec'; ckGo(ckOrder(r)[0]); }; }
  { const b = $('#flFb'); if (b) b.onclick = () => { C.walk = 'fb'; const L = sortList(r); ckGo(L.length ? L[0].s : null); }; }
  { const b = $('#flAll'); if (b) b.onclick = () => { const l = sortList(r).filter(i => i.easy); l.forEach(i => acceptItem(S.rounds.get(r.id) || r, i)); toast(nOf(l.length, 'sign') + ' locked in.', () => undo()); render(); }; }
  { const b = $('#flNext'); if (b) b.onclick = () => newCheckRound(b); }
  $$('[data-box]').forEach(x => x.onclick = () => { C.box = C.box === x.dataset.box ? null : x.dataset.box; render(); });
  $$('[data-hf]').forEach(x => x.onclick = () => { C.hf = x.dataset.hf; render(); });
  { const m = $('#ckhmore'); if (m) m.onclick = () => { C.histAll = !C.histAll; render(); }; }
  const ckr = $('#ckr'); if (ckr) ckr.onclick = e => { e.stopPropagation(); menuAt(ckr, [{ h: 'Rounds' }, ...roundsSorted().map(x => { const k = ckCounts(x); return { html: `<span class="gl"></span>${esc(x.name)}<small>${x.kind === 'team' ? 'Internal' : 'Client'} · ${k.ok + k.chg}/${k.n}</small>`, on: x.id === r.id, act: () => { RV.sel = x.id; C.sel = null; render(); } }; }), { sep: 1 }, { html: '<span class="gl">+</span><span class="lb">Start a new round<span class="d">Carries over every sign not approved yet</span></span>', act: () => newCheckRound() }, { html: '<span class="gl"></span>Rename this round', act: async () => { const v = await ask('Rename round', [{ label: 'Name', value: r.name }]); if (v && v[0]) patch('rounds', r.id, { name: v[0] }); } }, { html: '<span class="gl">↺</span><span class="lb">Clear Daymark’s answers<span class="d">Every sign goes back to how it was before this round. Client answers stay</span></span>', act: async () => { if (!await confirmBox('Clear Daymark’s answers?', 'Every tick, No and TBC you’ve made in ' + r.name + ' is taken back, and signs this round approved go back to their earlier status.', 'Clear answers')) return; rSigns(r).forEach(x => clearSign(r, x)); toast('Answers cleared.', () => undo()); render(); } }, { html: '<span class="gl">↺</span><span class="lb">Clear the client’s input<span class="d">Just their answers, or everything they did in this round</span></span>', act: async () => { const how = await clearAsk(r); if (!how) return; if (how === 'all') { const o = clearClientAll(r); toast(['Everything from the client is cleared', o.com ? nOf(o.com, 'comment') + ' removed' : '', o.add ? nOf(o.add, 'added sign') + ' removed' : '', o.back ? nOf(o.back, 'sign') + ' put back' : ''].filter(Boolean).join(' · ') + '.' + (o.left.length ? ' Check ' + o.left.join(', ') + ' by hand.' : ''), () => undo()); render(); return; } clearClient(r); toast('Client answers cleared.', () => undo()); render(); } }, { sep: 1 }, { html: '<span class="gl">×</span>Delete this round', danger: 1, act: async () => { if (!await confirmBox('Delete ' + r.name + '?', 'Its answers and comments go too. Signs keep their status.', 'Delete round')) return; [...S.comments.values()].filter(x => x.round === r.id).forEach(x => delDoc('comments', x.id)); delDoc('rounds', r.id); RV.sel = null; toast(r.name + ' deleted.', () => undo()); } }]); };
  
  /* sharing copies the link and keeps this step open with the link showing, so nothing has to be reopened (Vic, Dec 23) */
  const shr = $('#shareR'); if (shr) shr.onclick = () => { patch('rounds', r.id, { sentAt: now(), signs: rSigns(r).map(s => s.id) }); copyText(clientLink()); C.flow = 2; C.copiedAt = Date.now(); toast('Shared. The client link is copied, ready to paste into an email.', () => undo()); render(); setTimeout(() => { if (C.copiedAt && Date.now() - C.copiedAt >= 4000) render(); }, 4100); };
  $$('[data-copylink]').forEach(b => b.onclick = () => { copyText(clientLink()); C.copiedAt = Date.now(); toast('Client link copied.' + linkNote()); render(); setTimeout(() => render(), 4100); });
  $$('.fllt').forEach(i => i.onclick = () => i.select());
  $$('[data-prevc]').forEach(b => b.onclick = () => { location.hash = 'review-' + S.pid; });
  const aa = $('#apAll'); if (aa) aa.onclick = () => { /* only fills questions with no answer; a TBC or No stays as it is (Vic, Dec 24) */ const w = rSigns(r).filter(s => !ckSeen(ckRound(), s)); w.forEach(s => { const k = ckOf(ckRound(), s); if (!k.loc) setCk(ckRound(), s, 'loc', 'ok'); if (!s.nc && !ckOf(ckRound(), s).copy) setCk(ckRound(), S.signs.get(s.id), 'copy', 'ok'); }); toast(nOf(w.length, 'sign') + ' ticked.', () => undo()); };
  const csb = $('#csub'); if (csb) csb.onclick = async () => { if (c.unseen && !await confirmBox('Send your review?', nOf(c.unseen, 'sign') + ' still ' + (c.unseen === 1 ? 'isn’t' : 'aren’t') + ' checked. You can come back and finish later.', 'Send review')) return; if (S.client) sendMyAnswers(); else put('rounds', { ...ckRound(), submittedAt: now() }); toast('Sent to Daymark. Thank you.'); };
  C.pv.inset = { l: C.plTuck ? 64 : (innerWidth <= 1536 ? 392 : 452), r: C.sel ? (innerWidth <= 1536 ? 392 : 452) : 16, t: 16, b: C.sel && C.walk && innerWidth > 760 ? Math.min((C.tkDockH || 280) + 40, Math.max(68, innerHeight - 320)) : 68 }; /* keep the sign clear of the questions (Vic, Dec 24) */ st.classList.toggle('io', !!C.sel); if (C.plTuck === undefined) { try { C.plTuck = !!localStorage.getItem('wm-pltuck'); } catch (e) { C.plTuck = false; } } st.classList.toggle('tuck', !!C.plTuck); { const b = $('#pltuck'); if (b) { b.setAttribute('aria-label', C.plTuck ? 'Show the review panel' : 'Hide the review panel'); b.title = C.plTuck ? 'Show the review panel' : 'Hide the review panel'; } }
  ckCard(r); C.pv.draw(); autoAbout();
}

/* the sign card: location, then everything the sign says, then its size. No spec */
function ckCard(r) {
  const el = $('#insp'); const s = C.sel && S.signs.get(C.sel); el.classList.toggle('open', !!s); if (!s) { el.dataset.sid = ''; el.innerHTML = ''; return; } /* empty it, or a leftover card stays on screen (Vic, Dec 24) */
  const team = !S.client; const t = typeOf(s.t), a = altOf(s), z = zoneOf(s), k = team ? ckTeam(r, s) : ckOf(r, s), d = decOf(r, s.id) || {};
  const coms = [...S.comments.values()].filter(x => x.sign === s.id && (x.round === r.id || !x.done) && (team || !x.note)).sort((x, y) => x.at - y.at);
  const ev = ckSize(signDims(s)); const sp = effSpec(s); const size = Object.keys(sp).find(x => /size/i.test(x));
  const two = (f, okL, chgL) => `<div class="ckb"><button class="pill${k[f] === 'ok' ? ' apon' : ''}" data-ck="${f}|ok">${k[f] === 'ok' ? '✓ ' : ''}${okL}</button><button class="pill${k[f] === 'chg' ? ' flagon' : ''}" data-ck="${f}|chg">${chgL}</button></div>`;
  const fld = (id, lab, v, ph) => `<div class="lab ccl">${lab}</div><textarea class="fld ckt" id="${id}" rows="${Math.max(2, String(v || '').split('\n').length)}" placeholder="${ph}">${esc(v || '')}</textarea>`;
  if (team) { const same = el.dataset.sid === s.id; const sc0 = el.querySelector('.wscroll'); const y = same && sc0 ? sc0.scrollTop : 0; el.classList.toggle('still', same); el.dataset.sid = s.id; el.innerHTML = tkCard(r, s, { t, a, z, k, d, coms, ev, sp, size, fld }); { const sc1 = el.querySelector('.wscroll'); if (sc1 && y) sc1.scrollTop = y; } tkBind(r, s); $$('[data-tkdir]', el).forEach(b => b.onclick = () => { const d = b.dataset.tkdir; let v = ''; if (d) { const l = dirsOf(s.dir); const i = l.indexOf(d); if (i < 0) l.push(d); else l.splice(i, 1); v = l.join(' '); } patchSign(s.id, { dir: v }, 'Arrows changed in review'); render(); }); { $$('.tked', el).forEach(e1 => e1.onclick = () => { C.tked = s.id; render(); }); const e2 = $('#tkedx', el); if (e2) e2.onclick = () => { C.tked = null; render(); }; } { const n2 = $('#tknn2', el); if (n2) n2.onclick = () => $('#tknn', el).click(); } { const nb = $('#tknn', el); if (nb) nb.onclick = () => { const o2 = ckOrder(r); const i = o2.findIndex(x => x.id === s.id); const nx = o2[i + 1] || o2[i - 1] || null; notNeeded(r, s); toast(code(s) + ' marked not needed. Restore it from History.', () => undo()); ckGo(nx && nx.id !== s.id ? nx : null); }; } { const b = $('#tkspec', el); if (b) b.onclick = () => { C.tkSpec = !C.tkSpec; try { localStorage.setItem('wm-tkspec', C.tkSpec ? '1' : ''); } catch (e) { } render(); }; const e2 = $('#tkspe', el); if (e2) e2.onclick = () => showSignOnPlan(s.id); } bindTrAdd(el, s); { const gp = $('[data-gophase]', el); if (gp) { gp.dataset.tip = 'See this phase on the Production page'; gp.removeAttribute('title'); gp.onclick = () => { setStage('production'); setTimeout(() => { const b = document.querySelector(`.phb[data-phase="${gp.dataset.gophase}"]`); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 300); }; } } { const ph = $('#tkph', el); if (ph) ph.onclick = () => typeof photoBig === 'function' ? photoBig(blobUrl(s.photo), code(s) + ' · reference') : null; } { const v = $('#tkvia', el); if (v) v.onchange = () => { decPatch(r, s.id, { via: v.value || undefined }); { const rr = S.rounds.get(r.id) || r; const sg = S.signs.get(s.id); if (v.value && v.value !== 'check' && !isTeamRound(rr) && dmOwn(rr, s.id).d === 'approve' && (sg.st || 'Draft') === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by the client in ' + r.name); } toast(v.value ? 'Source saved.' : 'Source removed.'); }; } { const c = $('#tkclr', el); if (c) c.onclick = () => { clearSign(r, s); toast(code(s) + ' answers cleared.', () => undo()); render(); }; } } else el.innerHTML = `<div class="perf"></div><div class="in">
    <div class="hdr"><div><div class="code">${esc(code(s))}${a ? `<sup>${esc(a.name)}</sup>` : ''}</div>${s.what && !s.cadd ? `<div class="ckname">${esc(s.what)}</div>` : ''}<div class="zn">${t ? esc(t.name) : s.cadd ? 'New sign' : 'Sign'} · ${z ? esc(z.name) : esc(planName(s.plan))}</div></div><button class="x" id="cix" aria-label="Close" title="Close">×</button></div>
    ${s.cadd ? `<div class="sec ckn">${team ? `<p><b>Added ${s.cby === 'client' ? 'by the client' : 'in review'}.</b> ${s.t ? 'It has a sign type now.' : 'Give it a sign type on the plan.'}</p>${s.t ? '' : `<button class="tlink" id="ckty">Open it on the plan</button>`}` : `<p><b>You added this sign.</b> Say what it is and what it should say.</p><button class="tlink mid" id="ckrm">Remove this sign</button>`}</div>` : ''}
    ${s.f ? `<div class="sec ckn ckflag"><div class="lab">${FLAGF}${team ? 'Flagged' : 'Daymark asks'}</div><p>${esc((team ? s.note : clientNote(s)) || (team ? 'No note yet' : 'Please check this sign.'))}</p>${team ? `<button class="tlink mid" id="ckunf">Clear the flag</button>` : `<p class="help">Reply in the notes below.</p>`}</div>` : ''}
    <div class="sec"><div class="lab">Location</div><p class="ro">${z ? esc(z.name) + ', ' : ''}${esc(planName(s.plan))}</p>${team ? two('loc', 'Right place', 'Needs moving') : `<p class="ckq">Is it in the right place?</p>${two('loc', 'Yes', 'No, it needs to move')}`}
      ${k.loc === 'chg' ? (d.pos && !d.posDone ? (team ? `<p class="help">${d.client ? 'The client marked' : 'Marked'} a new position on the plan.</p><div class="fres"><button class="btn sm" id="ckmv">Move it there</button><button class="tlink mid" id="ckkeep">Keep it here</button></div>` : `<p class="help">New position marked on the plan. Drag the red marker to adjust it.</p><div class="fres"><button class="tlink" id="cmv">Mark again</button><button class="tlink mid" id="cmvx">Remove the mark</button></div>`) : `<p class="help">Mark where it should go, or say why in a note.</p><button class="tlink" id="cmv">Mark the new position</button>`) : ''}</div>
    <div class="sec"><div class="lab">Copy${info('c.word')}</div>
      ${s.cadd ? fld('ckw', 'What is this sign?', s.what, 'eg. Pool entry') : ''}
      ${s.nc ? `<p class="wsays2 wnc" aria-label="No text">–</p><p class="wncap">No text required on this sign</p>` : fld('ckcp', s.copyB ? 'Side A' : '', s.copy, 'Type the copy line by line, as it reads on the sign')}
      ${s.copyB ? fld('ckcb', 'Side B', s.copyB, '') : ''}
      ${s.tr || C.tro === s.id ? fld('cktr', esc(s.trLang ? 'Translation, ' + s.trLang : 'Translation'), s.tr, 'The translation, line by line') : ''}
      ${s.gfx || C.gxo === s.id ? fld('ckgx', 'Graphics', s.gfx, 'eg. Pool pictogram, logo') : ''}
      ${!s.tr && C.tro !== s.id || !s.gfx && C.gxo !== s.id ? `<div class="ckopt">${!s.tr && C.tro !== s.id ? '<button class="tlink mid" id="cktro">+ Add a translation</button>' : ''}${!s.gfx && C.gxo !== s.id ? '<button class="tlink mid" id="ckgxo">+ Graphics</button>' : ''}</div>` : ''}
      ${s.nc ? '' : team ? two('copy', 'Copy is right', 'Needs a change') : `<p class="ckq">Does it say the right thing?</p>${two('copy', 'Yes', 'No, I’ll fix it')}`}</div>
    ${ev || size ? `<div class="sec"><div class="lab">Size</div>${ev ? `<div class="cksz">${ev}</div>` : size ? `<p class="ro mono">${esc(sp[size])}</p>` : ''}</div>` : ''}
    <div class="sec"><div class="lab">Notes</div>${coms.map(x => `<div class="cmt ro${x.done ? ' done' : ''}"><b>${x.note ? 'Team note' : x.client || x.src ? (team ? esc(x.who || 'Client') : 'You') : 'Daymark'}</b>${team && (x.src || x.client) ? `<span class="mid"> · ${esc(srcLbl(x))} · ${esc(nzDate(x.at))}</span>` : ''} ${esc(x.text)}${x.done ? `<div class="rep"><b>Daymark</b> ${esc(x.reply || 'Done')}</div>` : ''}${team && isFb(x) ? `<div class="fres"><button class="tlink mid" data-fdone="${x.id}">${x.done ? 'Reopen' : 'Mark done'}</button></div>` : ''}</div>`).join('')}
      <textarea class="fld" id="cct" rows="2" placeholder="${team ? 'What the client said, or a note for the team' : k.loc === 'chg' || k.copy === 'chg' ? 'Describe the change' : 'Add a note for Daymark'}"></textarea>
      <div class="fres">${team ? `<select class="rsrc" id="ccsrc" aria-label="Where it came from">${FB_SRC.map(([v, l]) => `<option value="${v}"${(RVO.src || 'general') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}<button class="btn sm" id="ccs">Post</button></div></div>
    ${team ? '' : (() => { const o = ckOrder(r); const i = o.findIndex(x => x.id === s.id); const st0 = ckState(r, s); return `<div class="cknav"><button class="tlink mid" id="ckprev"${i <= 0 ? ' disabled' : ''}>← Previous</button><span class="mono mid">${i + 1} of ${o.length}</span><button class="btn sm${st0 !== 'wait' ? ' red' : ''}" id="cknext">${ckNext(r, s.id) ? 'Next sign →' : 'Done, send it →'}</button><span class="ckpos">Sign ${i + 1} of ${o.length}</span></div>`; })()}
  </div>`;
  const R_ = () => ckRound();
  $('#cix').onclick = () => { C.sel = null; render(); };
  { const pv = $('#ckprev'), nx = $('#cknext'); const o = ckOrder(r); const i = o.findIndex(x => x.id === s.id);
    if (pv) pv.onclick = () => ckGo(o[i - 1]); if (nx) nx.onclick = () => { const n = ckNext(R_(), s.id); if (n) ckGo(n); else { C.sel = null; render(); setTimeout(() => { const b = $('#csub'); if (b) { b.focus(); b.classList.add('pulse'); } }, 80); } }; }
  $$('[data-ck]', el).forEach(b => b.onclick = () => { const [f, v] = b.dataset.ck.split('|'); if (team) C.tq = [s.id, f]; /* stay on the question you just answered; Next moves on (Vic, Dec 24) */ const cur = (team ? ckTeam : ckOf)(R_(), s)[f]; setCk(R_(), s, f, cur === v ? '' : v); if (team && cur !== v && C.walk === 'rec' && C.via) decPatch(R_(), s.id, { via: C.via }); if (!team && v === 'ok' && ckState(R_(), S.signs.get(s.id)) === 'ok') { setTimeout(() => { const n = ckNext(R_(), s.id); if (n) ckGo(n); else { C.sel = null; render(); } }, 450); toast(code(s) + ' checked.'); } if (v === 'chg' && cur !== v) { if (f === 'loc') { render(); } else setTimeout(() => { const x = $('#ckcp'); if (x) x.focus(); }, 60); } });
  /* copy edits go straight into the sign; the old wording stays in its history */
  const bindT = (id, key, lbl) => { const x = $('#' + id); if (!x) return; x.onkeydown = e => e.stopPropagation(); x.onchange = () => { const v = x.value.replace(/\s+$/, ''); if (v === (s[key] || '')) return; patchSign(s.id, { [key]: v, ...(key === 'copy' ? { nc: 0 } : {}), ...(S.client ? { cby: 'client', ccr: r.id, ccAt: now() } : {}) }, lbl + (S.client ? ' entered by the client' : ' changed in review') + ' in ' + r.name + (s[key] ? '. Was: ' + String(s[key]).replace(/\n+/g, ' / ') : '')); toast(lbl + ' saved.' + (S.client ? ' Daymark can see it now.' : ''), () => undo()); }; };
  bindT('ckw', 'what', 'Name'); bindT('ckcp', 'copy', 'Copy'); bindT('ckcb', 'copyB', 'Side B copy'); bindT('cktr', 'tr', 'Translation'); bindT('ckgx', 'gfx', 'Graphics');
  const mv = $('#cmv'); if (mv) mv.onclick = () => { C.pick = s.id; render(); };
  const mx = $('#cmvx'); if (mx) mx.onclick = () => { const rr = R_(); const d0 = decOf(rr, s.id) || {}; if (d0.voices && d0.voices.some(x => !String(x.pk).startsWith('_') && x.pos)) decPatch(rr, s.id, { posDone: 'kept' }); else decPatch(rr, s.id, { pos: undefined, posDone: undefined }); };
  const km = $('#ckmv'); if (km) km.onclick = () => { settleMove(r.id, s.id, true); setCk(R_(), S.signs.get(s.id), 'loc', 'ok'); toast(code(s) + ' moved.', () => undo()); };
  const kk = $('#ckkeep'); if (kk) kk.onclick = () => { settleMove(r.id, s.id, false); };
  const uf = $('#ckunf'); if (uf) uf.onclick = () => { patchSign(s.id, { f: 0, fsnag: 0 }, 'Flag cleared in review'); toast('Flag cleared.', () => undo()); };
  { const a1 = $('#cktro'); if (a1) a1.onclick = () => { C.tro = s.id; render(); setTimeout(() => { const x = $('#cktr'); if (x) x.focus(); }, 40); }; const a2 = $('#ckgxo'); if (a2) a2.onclick = () => { C.gxo = s.id; render(); setTimeout(() => { const x = $('#ckgx'); if (x) x.focus(); }, 40); }; }
  const ty = $('#ckty'); if (ty) ty.onclick = () => showSignOnPlan(s.id);
  const rm = $('#ckrm'); if (rm) rm.onclick = () => { patchSign(s.id, { del: 1 }, 'Removed by the client'); C.sel = null; toast('Sign removed.', () => undo()); };
  $$('[data-fdone]', el).forEach(b => b.onclick = async () => { const x = S.comments.get(b.dataset.fdone); if (x.done) { const { done, reply, ...rest } = x; put('comments', rest); return; } const v = await ask('Mark done', [{ label: 'Reply to the client (optional). They see it on their link.', value: '', ph: 'eg. Moved to the other door' }], 'Mark done'); if (!v) return; put('comments', { ...S.comments.get(x.id), done: now(), reply: v[0] || '' }); toast('Done.', () => undo()); });
  bindConvo(r, s);
  /* reference photo straight from the review, so the card can be finished here (Vic, Dec 23) */
  { const f = $('#tkphf'), z = $('#tkphz'); if (f && z) { const pick = () => f.click(); const go = file => { if (file) addPhoto(s.id, file); };
    ['tkpha', 'tkphr'].forEach(id => { const b = $('#' + id); if (b) b.onclick = pick; }); f.onchange = () => { go(f.files[0]); f.value = ''; };
    const d = $('#tkphd'); if (d) d.onclick = () => { patchSign(s.id, { photo: '' }, 'Photo removed in review'); toast('Photo removed.', () => undo()); };
    z.ondragover = e => { e.preventDefault(); z.classList.add('drop'); }; z.ondragleave = () => z.classList.remove('drop'); z.ondrop = e => { e.preventDefault(); z.classList.remove('drop'); const file = [...(e.dataTransfer.files || [])].find(x => /^image\//.test(x.type) || /\.hei[cf]$/i.test(x.name)); if (file) go(file); else toast('Drop an image file (JPG or PNG).'); }; } }
}

renderReview = renderCheck;
renderClient = renderCheck;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (C.pick || C.add) && (S.client || S.stage === 'review')) { e.stopPropagation(); C.pick = null; C.add = null; render(); } });

/* ---------- the client's review, as a walk through the building (Vic, Dec 22) ----------
   Built for someone who isn't a designer. One sign at a time, in walking order: what it looks like, what it says,
   where it goes. One click when it's right. When it isn't, we ask what's wrong and show only what that needs.
   Same data as the checklist above (loc / copy / other, pos, comments), so the team side is unchanged.
   Screens: start → each sign → finish. "See all signs on the plan" opens the plan checklist for those who prefer it. */
const WK_PIN = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 11s4-3.6 4-6.4A4 4 0 0 0 2 4.6C2 7.4 6 11 6 11z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="6" cy="4.7" r="1.4" fill="currentColor"/></svg>';
const wkName = s => s.what || (s.cadd ? 'New sign' : (typeOf(s.t) || {}).name || 'Sign');
const wkPlace = s => { const z = zoneOf(s); return (z && z.name ? z.name + ' · ' : '') + planName(s.plan); };
/* client markers say where they're up to (Vic, Dec 22): the sign you're on is solid red; done is grey with a tick; a change is red outline; to check is white */
/* same colours as the Plan: a sign type with no colour of its own is black; a sign with no type stays pale (Vic, Dec 22) */
const wkCol = s => { const c = s.t ? (signCol(s) || typeCol(typeOf(s.t)) || '#0B0B0B') : '#FAF9F6'; return { c, t: lightCol(c) ? '#0B0B0B' : '#FFFFFF' }; };
const wkUnsure = (r, s) => { const k = ckOf(r, s); return k.loc === 'tbc' || k.copy === 'tbc'; };
function wkGo(s) {
  if (!s) { C.sel = null; C.wmode = 'end'; C.wrong = null; C.pick = null; render(); return; }
  /* every sign opens on its first question, answered or not (Vic, Dec 22) */
  C.sel = s.id; C.wmode = 'sign'; C.wrong = null; C.pick = null; C.wl = false; C.wq = [s.id, 'loc']; render();
}
function wkZoomTo(s) { if (!s || !C.pv || s.plan !== C.plan) return; const t = C.pv.target(); const I = C.pv.inset || { l: 0, r: 0, t: 0, b: 0 }; const z = Math.min(40, t.z * 3.5); C.pv.glide({ z, x: I.l + (C.pv.W - I.l - I.r) / 2 - s.x * z, y: I.t + (C.pv.H - I.t - I.b) / 2 - s.y * z }); }
function wkFocus() { const s = C.sel && S.signs.get(C.sel); if (!s || !C.pv || s.plan !== C.plan) return; const t = C.pv.target(); /* close in on each sign (Vic, Dec 22): near enough to see it and its closest few neighbours, between 2x and 6x the whole-plan view */
  const I0 = C.pv.inset || { l: 0, r: 0, t: 0, b: 0 }, vw = Math.max(200, C.pv.W - I0.l - I0.r), vh = Math.max(160, C.pv.H - I0.t - I0.b);
  const ds = rSigns(clientRound()).filter(o => o.plan === s.plan && o.id !== s.id).map(o => Math.hypot(o.x - s.x, o.y - s.y)).sort((a, b) => a - b); const dn = ds[Math.min(1, ds.length - 1)];
  /* closer in on arrival (Vic, Dec 23): the sign and its nearest neighbour or two, between 3x and 10x the whole-plan view */
  let z = Math.min(40, Math.max(t.z * 3, Math.min(t.z * 6, dn ? Math.min(vw, vh) / (2 * dn) : t.z * 5))); /* capped so the room around the sign stays in view (Vic, Dec 24) */
  /* the zoom holds while you move between questions on the same sign; only the position follows the card (Vic, Dec 24) */ if (C.focusZ && C.focusZ.id === s.id) z = C.focusZ.z; else C.focusZ = { id: s.id, z }; const I = C.pv.inset; C.pv.glide({ z, x: I.l + (C.pv.W - I.l - I.r) / 2 - s.x * z, y: I.t + (C.pv.H - I.t - I.b) / 2 - s.y * z }); }
function renderWalk() {
  const main = $('#main'); const r = clientRound();
  if (!r) return renderCheck();
  const list = ckOrder(r); const c = ckCounts(r); const n = list.length;
  if (!C.wmode) C.wmode = 'start';
  /* nobody answers without a name: they meet the start screen first (Vic, Dec 22) */
  if (!whoAmI() && (C.wmode === 'sign' || C.wadd)) { C.wmode = 'start'; C.wadd = false; C.needName = 1; } /* back to the top, name box ready (Vic, Dec 24) */
  if (C.wmode === 'sign' && !(C.sel && list.some(s => s.id === C.sel))) C.wmode = 'start';
  if (!$('#walk')) {
    if (C.pv) C.pv.destroy(); C.pv = null; C.wkPl = null;
    main.innerHTML = `<div class="walk" id="walk"><section class="stage" id="stage"></section>
      <div class="float wzoom" id="wzoom"><button id="wzo" aria-label="Zoom out">[−]</button><span class="pct" id="wzv">100%</span><button id="wzi" aria-label="Zoom in">[+]</button><button id="wzf">Fit</button><span class="wzh" aria-hidden="true"><b>Drag</b> to move<i>·</i><b>Scroll</b><span class="wzp">&nbsp;or <b>pinch</b></span>&nbsp;to zoom</span></div>
      <div class="float whint" id="whint"></div><div class="float wtip" id="wtip"></div><div class="wmasc" id="wmasc"></div><div class="float wkey" id="wkey"><span><i class="k cur"></i>Selected</span><span><i class="wbd ok">${CHIP_T}</i>Done</span><span><i class="wbd chg">!</i>Change asked</span><span><i class="wbd tbc">?</i>TBC</span></div><div class="float wtabs" id="wtabs"></div><aside class="float wcard" id="wcard"></aside><div class="wscrim" id="wscrim"></div></div>`;
    C.pv = new PlanView($('#stage'), pv => { const rr = clientRound(); if (!rr) return ''; const PSC = pinScale(pv); let out = marksSvg(pv, C.plan, { all: true, clientNotes: true }); const focus = C.wmode === 'sign' ? C.sel : null;
      const mine = rSigns(rr).filter(x => x.plan === C.plan); let top = '';
      out += mine.filter(x => x.span).map(x => spanSvg(pv, x.span, wkSpanCol(x), x.id === focus, (C.wmode === 'plan' && C.wall === 'ph' && C.phx && phOf(x) !== C.phx) || (C.wmode === 'sign' && focus && x.id !== focus))).join('');
      for (const x of mine) { const d = decOf(rr, x.id), st = ckState(rr, x); const po = { bad: false, soft: C.wmode === 'sign' && x.id !== focus, dim: C.wmode === 'plan' && C.wall === 'ph' && C.phx && phOf(x) !== C.phx, hl: x.id === focus || (C.wall === 'ph' && C.wmode === 'plan' && x.id === C.hover), sc: (x.id === focus ? 1.2 : 1) * PSC, okInk: st === 'ok', chg: st === 'chg', tbc: st === 'wait' && wkUnsure(rr, x) }; /* a sign placed in more than one spot shows at each (Vic, Dec 23) */ const g = (x.more || []).length ? pinSvg(pv, x, { ...po, k: -1 }) + x.more.map((q, i) => pinSvg(pv, { ...x, x: q[0], y: q[1] }, { ...po, k: i })).join('') : pinSvg(pv, x, po); if (x.id === focus) top = g; else out += g; if (d && d.pos && !d.posDone) { const pos = C.npd && C.npd.id === x.id ? C.npd.pos : d.pos; out += moveGhost(pv, x, pos, 'New position') + `<circle data-npos="${x.id}" cx="${pv.sx(pos[0])}" cy="${pv.sy(pos[1])}" r="16" fill="transparent" style="cursor:grab;pointer-events:all"><title>Drag to move the new position</title></circle>`; } }
      /* in Phases and dates, the open phase's signs that aren't in this review show too, so every sign can be found (Vic, Dec 22) */
      if (C.wmode === 'plan' && C.wall === 'ph' && C.phx) { const inR = new Set(mine.map(x => x.id)); for (const x of S.signs.values()) if (x.plan === C.plan && x.t && !x.cadd && !inR.has(x.id) && phOf(x) === C.phx) out += pinSvg(pv, x, { bad: false, hl: x.id === C.hover, sc: PSC }); }
      out += top;
      $('#wzv') && ($('#wzv').textContent = Math.round(pv.V.z / pv.target().z * 100) + '%');
      return out; });
    const st = $('#stage'); let drag = null;
    st.addEventListener('wheel', e => { if (e.target.closest('.float')) return; C.pv.wheel(e); }, { passive: false });
    st.addEventListener('pointerdown', e => {
      if (C.wadd) { const rc = st.getBoundingClientRect(); const rr = clientRound(); const x0 = C.pv.bx(e.clientX - rc.left), y0 = C.pv.by(e.clientY - rc.top); const ns = newSign({ plan: C.plan, x: x0, y: y0, sp: typeof takeSpot === 'function' ? takeSpot() : undefined, cadd: rr.id, what: '', by: S.me || '', cby: 'client', cwho: (whoAmI() || {}).name || '' }); const cur = S.rounds.get(rr.id); if (!(cur.live && !cur.sentAt)) put('rounds', { ...cur, signs: [...(cur.signs || []), ns.id] }); C.wadd = false; C.masc = 'thanks'; toast('New sign added. Tell us what it’s for.', () => undo()); wkGo(S.signs.get(ns.id)); return; }
      if (C.pick && (S.signs.get(C.pick) || {}).cadd) { const rc = st.getBoundingClientRect(); patchSign(C.pick, { x: C.pv.bx(e.clientX - rc.left), y: C.pv.by(e.clientY - rc.top) }, 'Moved by the client'); C.pick = null; render(); return; }
      if (C.pick) { const rc = st.getBoundingClientRect(); const rr = clientRound(); const s = S.signs.get(C.pick); const wasTbc = ckMine(rr, s).loc === 'tbc'; decPatch(rr, s.id, { pos: [C.pv.bx(e.clientX - rc.left), C.pv.by(e.clientY - rc.top)] }); if (!wasTbc) setCk(clientRound(), s, 'loc', 'chg'); C.pick = null; toast('New position marked.'); render(); return; }
      /* the client can drag the new spot to adjust it (Vic, Dec 22) */
      const np = e.target.closest('[data-npos]'); if (np) { const d0 = decOf(clientRound(), np.dataset.npos); C.npd = { id: np.dataset.npos, pos: [...d0.pos], s: [e.clientX, e.clientY], moved: 0 }; st.setPointerCapture(e.pointerId); st.style.cursor = 'grabbing'; return; }
      const g = e.target.closest('g[data-id]'); if (g) { const s = S.signs.get(g.dataset.id); if (s) wkGo(s); return; }
      drag = { s: [e.clientX, e.clientY], v: { ...C.pv.V } }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (C.npd) { const rc = st.getBoundingClientRect(); C.npd.pos = [C.pv.bx(e.clientX - rc.left), C.pv.by(e.clientY - rc.top)]; C.npd.moved = 1; C.pv.draw(); return; } if (!drag) return; C.pv.V.x = drag.v.x + e.clientX - drag.s[0]; C.pv.V.y = drag.v.y + e.clientY - drag.s[1]; C.pv.draw(); });
    st.addEventListener('pointerup', () => { drag = null; if (C.npd) { const m = C.npd; C.npd = null; st.style.cursor = ''; if (m.moved) { const rr = clientRound(); decPatch(rr, m.id, { pos: m.pos }); toast('New position moved.'); } render(); } });
    $('#wzi').onclick = () => C.pv.zoomBy(1.4); $('#wzo').onclick = () => C.pv.zoomBy(1 / 1.4); $('#wzf').onclick = () => C.pv.fit(true);
  }
  const walk = $('#walk'); walk.dataset.mode = C.wmode; walk.classList.toggle('picking', !!(C.pick || C.wadd));
  C.pv.inset = C.wmode === 'sign' ? (innerWidth <= 760 ? { l: 8, r: 8, t: 56, b: Math.round(innerHeight * .6) } : { l: 24, r: (innerWidth <= 1536 ? 360 : 420) + 32, t: 70, b: Math.min((C.dockH || 360) + 40, Math.max(68, innerHeight - 70 - 260)) }) : C.wmode === 'plan' ? (innerWidth <= 760 ? { l: 8, r: 8, t: 56, b: Math.round(innerHeight * .6) } : { l: 24, r: (innerWidth <= 1536 ? 360 : 420) + 32, t: 70, b: 84 }) : { l: 24, r: 24, t: 24, b: 24 };
  /* the plan: the current sign's, or the first */
  const cur = C.wmode === 'sign' && S.signs.get(C.sel); const want = cur ? cur.plan : (C.wkTab || (C.plan && list.some(s => s.plan === C.plan) ? C.plan : (list[0] || {}).plan)); C.wkTab = null;
  if (C.wmode !== C.wkMode) { if (C.wmode !== 'sign' && C.wkMode) setTimeout(() => C.pv && C.pv.fit(true), 0); C.wkMode = C.wmode; if (C.wmode !== 'sign') C.wkSel = null; }
  if (want && want !== C.wkPl) { C.wkPl = want; C.plan = want; const pl = S.plans.get(want); C.pv.fitted = null; C.wkSel = null; if (pl) C.pv.setLayers(revLayers(lastRev(pl)), 'w' + pl.id, lastRev(pl).wo).then(() => { if (C.wmode === 'sign') wkFocus(); }); }
  else if (cur && C.wkSel !== C.sel) wkFocus();
  C.wkSel = C.wmode === 'sign' ? C.sel : null; if (cur) $('#wkey').style.setProperty('--pc', wkCol(cur).c);
  $('#whint').innerHTML = C.wadd ? `<b>Click the plan where the new sign should go.</b> Drag to move around, scroll to zoom. <button class="tlink" id="wpx">Cancel</button>` : C.pick ? `<b>Click the plan where it should go.</b> Drag to move around, scroll to zoom. <button class="tlink" id="wpx">Cancel</button>` : ''; $('#whint').classList.toggle('on', !!(C.pick || C.wadd));
  const px = $('#wpx'); if (px) px.onclick = () => { C.pick = null; C.wadd = false; C.masc = null; render(); };
  wkMascot();
  /* the overview: the whole plan, every sign. Click one to check it */
  const tip = $('#wtip'); tip.classList.toggle('on', C.wmode === 'plan'); tip.innerHTML = C.wmode === 'plan' ? `<span><b>Click any sign to check it.</b></span><button class="wbtn pri sm" id="wtgo">${c.seen ? 'Carry on' : 'Start with the first'} →</button><button class="tlink mid" id="wtend">Finish</button>` : '';
  if (C.wmode === 'plan') { $('#wtgo').onclick = () => wkGo(list.find(s => ckState(r, s) === 'wait') || list[0]); $('#wtend').onclick = () => { C.wmode = 'end'; render(); }; }
  const pls = plansSorted().filter(pl => list.some(s => s.plan === pl.id)); const tabs = $('#wtabs'); const hasPh = wkHasPh() && phases().length > 0;
  tabs.classList.toggle('on', (pls.length > 1 || hasPh) && (C.wmode === 'plan' || C.wmode === 'sign'));
  /* Phases and dates sits beside the floors, always in reach (Vic, Dec 23). It's in the beacon too */
  const phOn = C.wmode === 'plan' && C.wall === 'ph';
  tabs.innerHTML = (pls.length > 1 ? `<span class="wfl">${pls.map(pl => { const l = list.filter(s => s.plan === pl.id); const dn = l.filter(s => ckSeen(r, s)).length; return `<button class="${pl.id === C.plan ? 'on' : ''}" data-wpl="${pl.id}">${esc(pl.name)} <small>${dn}/${l.length}</small></button>`; }).join('')}</span>` : '')
    + (hasPh ? `<button class="wphb${phOn ? ' on' : ''}" id="wphb" aria-pressed="${phOn}" data-tip="${phOn ? 'Back to every sign' : 'What’s in each phase, and when it’s installed'}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2.5 4.5h5M5.5 8h5M9 11.5h4.5"/></svg>Phases and dates</button>` : '');
  { const b = $('#wphb', tabs); if (b) b.onclick = () => { if (phOn) { C.wall = null; } else { C.wmode = 'plan'; C.wall = 'ph'; C.sel = null; } C.phPin = C.hover = null; render(); }; }
  $$('[data-wpl]', tabs).forEach(b => b.onclick = () => { if (b.dataset.wpl === C.plan) return; C.wmode = 'plan'; C.sel = null; C.wkTab = b.dataset.wpl; render(); });
  const card = $('#wcard'), scrim = $('#wscrim');
  if (C.wmode === 'start' || C.wmode === 'end') { card.classList.remove('open'); scrim.classList.add('on'); scrim.classList.toggle('land', C.wmode === 'start'); scrim.innerHTML = C.wmode === 'start' ? wkStart(r, c, n) : wkEnd(r, c, list); wkBindPanel(r, list); }
  else if (C.wmode === 'plan') { scrim.classList.remove('on', 'land'); scrim.innerHTML = ''; card.classList.add('open'); card.classList.remove('dk'); card.innerHTML = C.wall === 'ph' ? wkPhases(r, list) : wkAll(r, list); wkBindAll(r, list); }
  else { scrim.classList.remove('on', 'land'); scrim.innerHTML = ''; card.classList.add('open');
    /* stay put while answering the same sign; a new sign starts at the top (Vic, Dec 22) */
    const sc0 = card.querySelector('.wscroll'); const keep = sc0 && card.dataset.sid === (cur && cur.id) ? sc0.scrollTop : 0;
    const wqk = JSON.stringify(C.wq || null); card.classList.toggle('still', card.dataset.sid === ((cur && cur.id) || '') && card.dataset.wq === wqk); card.dataset.wq = wqk; card.innerHTML = wkCard(r, cur, list); card.classList.toggle('dk', !!card.querySelector('.wdock'));
    /* slide the question in when it changes: from the right going forward, from the left going back (Vic, Dec 23) */
    { const qs = [...card.querySelectorAll('.wdock .wst')], qi = qs.findIndex(e => e.classList.contains('on')), key = (cur && cur.id) + '|' + qi;
      if (C.qKey && C.qKey !== key && qi >= 0) { const [ps, pq] = C.qKey.split('|'); const fw = ps !== String(cur && cur.id) ? true : qi > +pq; qs[qi].classList.add(fw ? 'qin-r' : 'qin-l'); }
      C.qKey = key;
      /* the red pill slides from the last question to this one (Vic, Dec 23) */
      const ln = card.querySelector('.wqline'), pill = ln && ln.querySelector('.wqpill'), onb = ln && ln.querySelector('button.on');
      if (pill && onb) { const to = { l: onb.offsetLeft, w: onb.offsetWidth }; pill.style.top = onb.offsetTop + 'px'; pill.style.height = onb.offsetHeight + 'px'; const from = C.qPill || to; pill.style.transition = 'none'; pill.style.left = from.l + 'px'; pill.style.width = from.w + 'px'; void pill.offsetWidth; pill.style.transition = ''; pill.style.left = to.l + 'px'; pill.style.width = to.w + 'px'; C.qPill = to; } } card.dataset.sid = (cur && cur.id) || '';
    /* the questions sit beside the card; keep the plan's signs clear of them (Vic, Dec 23) */
    { const dk = card.querySelector('.wdock'); if (dk && innerWidth > 760) { const h = dk.offsetHeight; if (Math.abs(h - (C.dockH || 0)) > 8) { C.dockH = h; C.pv.inset = { ...C.pv.inset, b: Math.min(h + 40, Math.max(68, (C.pv.H || innerHeight) - (C.pv.inset.t || 0) - 260)) }; } } } const sc1 = card.querySelector('.wscroll'); if (sc1 && keep) sc1.scrollTop = keep; wkBindCard(r, cur, list); }
  C.pv.draw();
  if (C.wmode === 'sign' && !C.tourOn && !$('#wtour')) { let seen = 0; try { seen = localStorage.getItem('wm-tour-' + S.pid); } catch (e) { } if (!seen) setTimeout(() => wkTour(0), 700); }
}
/* several reviewers (Vic, Dec 22): what everyone else said about this sign, one line each */
const wkIsMe = pk => { const w = whoAmI(); return !!(w && pk === w.pk); };
const ANSW = { loc: { ok: 'Location correct', chg: 'Needs moving', tbc: 'Location TBC', skip: '' }, copy: { ok: 'Content correct', chg: 'Needs changes', tbc: 'Content TBC', skip: '' } };
function voiceBits(v, s) { return [['loc', v.loc], ...(s.nc ? [] : [['copy', v.copy]])].filter(([, x]) => x && ANSW[f0(x)]).map(([f, x]) => `<span class="wvb ${x}">${x === 'ok' ? CHIP_T : x === 'chg' ? '!' : x === 'tbc' ? '?' : ''}${ANSW[f][x]}</span>`).join('') + (v.fb === 'yes' || v.other === 'chg' ? '<span class="wvb">Left a note</span>' : ''); }
const f0 = x => x === 'skip' ? null : 'loc';
/* the conversation on a sign (Vic, Dec 23): the sign's note first, then every comment on it across rounds, as bubbles.
   Daymark on the left, the client on the right. Anyone can reply to a bubble or add another note. Team-only notes never reach the client */
const CV_SRC = [['', 'Daymark note'], ['note', 'Team only'], ['meeting', 'Client, in a meeting'], ['email', 'Client, by email'], ['phone', 'Client, on the phone'], ['pdf', 'Client, on a marked-up PDF']];
/* the sign's Note (Vic, Dec 24): what Daymark sets on the plan, a description of the sign. It sits at the top of the card.
   Comments, the conversation, sit lower down, below the reference photo */
function signNote(r, s, team) {
  const tOnly = s.noteC === 0, cTxt = s.note && !tOnly ? s.note : s.f ? 'Please check this sign.' : '';
  const ed = C.cvEd === 'nt:' + s.id;
  const edBox = v => `<div class="cved"><textarea class="fld" id="cvE" rows="3" data-cved="nt:${s.id}" placeholder="${s.f ? 'What needs resolving? eg. Check height with architect' : 'What this sign is for, or anything to know about it'}">${esc(v)}</textarea><div class="cvf"><span></span><span class="cvbt"><button class="tlink mid" id="cvEX">Cancel</button><button class="wnx" id="cvES">Save</button></span></div></div>`;
  if (team) {
    if (!s.note && !ed) return `<div class="wbx wnote empty"><button class="tlink cvadd" data-cvedit="nt:${s.id}">+ Add a note</button></div>`;
    return `<div class="wbx wnote${s.f ? ' ask' : ''}"><div class="wnoteh"><span class="wl2">${s.f ? 'Flag note' : 'Note'}</span><span class="wnotet">${ed ? '' : `<span class="cva"><button class="tlink mid" data-cvedit="nt:${s.id}">Edit</button><button class="tlink mid" data-cvdel="nt:${s.id}">Delete</button></span>`}${tOnly ? 'Team only' : 'The client sees this'}</span></div>${ed ? edBox(s.note || '') : `<p>${esc(s.note)}</p>`}</div>`;
  }
  return cTxt ? `<div class="wbx wnote${s.f ? ' ask' : ''}"><div class="wnoteh"><span class="wl2">${s.f ? 'Daymark asks' : 'Note'}</span></div><p>${esc(cTxt)}</p></div>` : '';
}
function convo(r, s, team) {
  const all = [...S.comments.values()].filter(x => x.sign === s.id && x.text && !x.ask && (team || !x.note)).sort((a, b) => (a.at || 0) - (b.at || 0));
  const tops = all.filter(x => !x.parent || !all.some(y => y.id === x.parent)), kids = id => all.filter(x => x.parent === id);
  const fromClient = x => !!(x.client || x.src);
  const nm = x => fromClient(x) ? (S.client ? (x.who && !wkIsMe(x.pk) ? x.who : x.client ? 'You' : (x.who || 'Client')) : (x.who || 'Client')) : (x.who || 'Daymark');
  const meta = x => [x.round && x.round !== r.id && S.rounds.get(x.round) ? S.rounds.get(x.round).name : '', team && x.src ? (CV_SRC.find(c => c[0] === x.src) || [0, x.src])[1] : '', x.note ? 'Team only' : '', x.at ? nzDate(x.at) : '', x.edited ? 'edited' : '', x.res || x.done ? 'Resolved' : ''].filter(Boolean).join(' · ');
  /* anyone can edit what they wrote (Vic, Dec 23): the team any Daymark note or anything they logged, a client only their own comments */
  const mine = x => team ? !x.client : (x.client && wkIsMe(x.pk));
  const edBox = (id, v) => `<div class="cved"><textarea class="fld" id="cvE" rows="3" data-cved="${id}">${esc(v)}</textarea><div class="cvf"><span></span><span class="cvbt"><button class="tlink mid" id="cvEX">Cancel</button><button class="wnx" id="cvES">Save</button></span></div></div>`;
  const bub = (x, reply) => `<div class="cvb ${fromClient(x) ? 'cl' : 'dm'}${x.note ? ' tm' : ''}${reply ? ' rp' : ''}${x.done ? ' dn' : ''}${x.res ? ' rs' : ''}"><div class="cvh"><b>${esc(nm(x))}</b><span>${esc(meta(x))}</span></div>${C.cvEd === x.id ? edBox(x.id, x.text) : `<p>${esc(x.text)}</p>
    ${x.done && x.reply ? `<div class="cvold"><b>Daymark</b> ${esc(x.reply)}</div>` : ''}<div class="cva">${reply ? '' : `<button class="tlink" data-cvrep="${x.id}">Reply</button>`}${mine(x) ? `<button class="tlink mid" data-cvedit="${x.id}">Edit</button><button class="tlink mid" data-cvdel="${x.id}">Delete</button>` : ''}${!reply && !(team && isFb(x)) && (team || mine(x)) ? `<button class="tlink mid" data-cvres="${x.id}">${x.res ? 'Reopen' : 'Resolve'}</button>` : ''}${team && isFb(x) ? `<button class="tlink mid" data-fdone="${x.id}">${x.done ? 'Reopen' : 'Mark done'}</button>` : ''}</div>`}</div>`;
  const tOnly = s.noteC === 0, cTxt = s.note && !tOnly ? s.note : s.f ? 'Please check this sign.' : '';
  const nt = team && (s.note || C.cvEd === 'nt:' + s.id) ? `<div class="cvb dm nt${s.f ? ' ask' : ''}${tOnly ? ' tm' : ''}"><div class="cvh"><b>${s.f ? 'Flag note' : 'Sign note'}</b><span>${tOnly ? 'Team only' : 'The client sees this'}</span></div>${C.cvEd === 'nt:' + s.id ? edBox('nt:' + s.id, s.note) : `<p>${esc(s.note)}</p><div class="cva"><button class="tlink mid" data-cvedit="nt:${s.id}">Edit</button><button class="tlink mid" data-cvdel="nt:${s.id}">Delete</button></div>`}</div>` : !team && cTxt ? `<div class="cvb dm nt${s.f ? ' ask' : ''}"><div class="cvh"><b>${s.f ? 'Daymark asks' : 'Daymark'}</b><span>Note on this sign</span></div><p>${esc(cTxt)}</p></div>` : '';
  if (team === 'note') return null;
  const re = C.cvRe && all.find(x => x.id === C.cvRe); C.cvOpen = C.cvOpen || new Set();
  const fold = (() => { try { return localStorage.getItem('wm-cvfold') === '1'; } catch (e) { return false; } })();
  const writing = re || C.cvAdd === s.id;
  const thread = x => { const ks = kids(x.id), op = C.cvOpen.has(x.id); return bub(x) + (ks.length ? (op ? ks.map(k => bub(k, 1)).join('') + `<button class="cvmore" data-cvkid="${x.id}">Hide replies</button>` : `<button class="cvmore" data-cvkid="${x.id}">${nOf(ks.length, 'reply').replace('replys', 'replies')} · latest from ${esc(nm(ks[ks.length - 1]))}</button>`) : ''); };
  /* resolved notes tuck away; Show resolved brings them back (Vic, Dec 24) */
  const isRes = x => !!(x.res || x.done); const open2 = tops.filter(x => !isRes(x)), resd = tops.filter(isRes);
  const n = open2.length;
  /* the notes say what a sign is and what's going on, so they sit at the top of the card. Replies stay folded until opened (Vic, Dec 23) */
  return `<div class="cvw${fold ? ' fold' : ''}"><button class="cvhd" id="cvFold" aria-expanded="${!fold}"><span class="wl2">Comments${n > 1 ? `<sup>${n}</sup>` : ''}</span>${n ? CHEV : ''}</button>
    ${fold ? (open2.length ? `<p class="cvpeek">${esc((open2[open2.length - 1]).text || '')}</p>` : '') : `<div class="cvl">${open2.map(thread).join('')}${!open2.length ? (resd.length ? `<p class="cvnone">No open comments.</p>` : '') : ''}${resd.length ? `<button class="cvmore cvsr" id="cvShowRes">${C.cvShowRes ? 'Hide resolved' : 'Show ' + nOf(resd.length, 'resolved comment')}</button>${C.cvShowRes ? resd.map(thread).join('') : ''}` : ''}${!tops.length ? `<p class="cvnone">No comments yet.</p>` : ''}</div>
    ${writing ? `<div class="cvc">${re ? `<div class="cvto">Replying to ${esc(nm(re))}<button class="tlink mid" id="cvReX">Cancel</button></div>` : ''}
      <textarea class="fld" id="cvT" rows="2" placeholder="${re ? 'Write a reply' : team ? 'Add a comment, or log what the client said' : 'Add a comment for Daymark'}"></textarea>
      <div class="cvf">${team ? `<select class="rsrc" id="cvS" aria-label="What kind of comment">${CV_SRC.map(([v, l]) => `<option value="${v}"${(C.cvSrc || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : '<span></span>'}<span class="cvbt">${re ? '' : '<button class="tlink mid" id="cvX">Cancel</button>'}<button class="wnx" id="cvA">${re ? 'Reply' : 'Add'}</button></span></div></div>` : `<button class="tlink cvadd" id="cvNew">+ Add a comment</button>`}`}</div>`;
}
function bindConvo(r, s) {
  $$('[data-cvres]').forEach(b => b.onclick = () => { const x = S.comments.get(b.dataset.cvres); if (!x) return; if (x.res || x.done) { const { res, done, reply, ...rest } = x; put('comments', rest); render(); return; } patch('comments', x.id, { res: now() }); render(); toast('Comment resolved.', () => { const y = S.comments.get(x.id); if (y) { const { res, ...rest } = y; put('comments', rest); render(); } }); });
  { const b = $('#cvShowRes'); if (b) b.onclick = () => { C.cvShowRes = !C.cvShowRes; render(); }; }
  { const f = $('#cvFold'); if (f) f.onclick = () => { try { localStorage.setItem('wm-cvfold', localStorage.getItem('wm-cvfold') === '1' ? '0' : '1'); } catch (e) { } render(); }; }
  $$('[data-cvkid]').forEach(b => b.onclick = () => { const k = b.dataset.cvkid; C.cvOpen = C.cvOpen || new Set(); C.cvOpen.has(k) ? C.cvOpen.delete(k) : C.cvOpen.add(k); render(); });
  { const b = $('#cvNew'); if (b) b.onclick = () => { C.cvAdd = s.id; C.cvRe = null; render(); setTimeout(() => { const x = $('#cvT'); if (x) x.focus(); }, 40); }; }
  { const b = $('#cvX'); if (b) b.onclick = () => { C.cvAdd = null; render(); }; }
  $$('[data-cvrep]').forEach(b => b.onclick = () => { C.cvRe = b.dataset.cvrep; C.cvOpen = C.cvOpen || new Set(); C.cvOpen.add(b.dataset.cvrep); render(); setTimeout(() => { const x = $('#cvT'); if (x) x.focus(); }, 40); });
  $$('[data-cvdel]').forEach(b => b.onclick = () => { const id = b.dataset.cvdel;
    if (id.startsWith('nt:')) { const sg = S.signs.get(id.slice(3)); if (!sg) return; const old = sg.note; patchSign(sg.id, { note: '' }, 'Sign note deleted'); render(); toast('Note deleted.', () => { patchSign(sg.id, { note: old }, 'Sign note restored'); render(); }); return; }
    const c = S.comments.get(id); if (!c) return; const kids = [...S.comments.values()].filter(y => y.parent === id); const keep = [c, ...kids].map(y => ({ ...y }));
    [c, ...kids].forEach(y => delDoc('comments', y.id)); render(); toast(kids.length ? 'Comment and its replies deleted.' : 'Comment deleted.', () => { keep.forEach(y => put('comments', y)); render(); }); });
  $$('[data-cvedit]').forEach(b => b.onclick = () => { C.cvEd = b.dataset.cvedit; render(); setTimeout(() => { const x = $('#cvE'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 40); });
  { const e = $('#cvE'); if (e) {
    const save = () => { const v = e.value.trim(), id = e.dataset.cved; if (id.startsWith('nt:')) { patch('signs', s.id, { note: v }); } else { if (!v) return e.focus(); const x = S.comments.get(id); if (x && x.text !== v) patch('comments', id, { text: v, edited: now() }); } C.cvEd = null; render(); toast('Note updated.', () => undo()); };
    e.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) save(); if (ev.key === 'Escape') { C.cvEd = null; render(); } };
    $('#cvES').onclick = save; $('#cvEX').onclick = () => { C.cvEd = null; render(); }; } }
  const t = $('#cvT'); if (!t) return; const team = !S.client;
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('#cvA').click(); };
  const sl = $('#cvS'); if (sl) sl.onchange = () => { C.cvSrc = sl.value; };
  { const x = $('#cvReX'); if (x) x.onclick = () => { C.cvRe = null; render(); }; }
  $('#cvA').onclick = () => { const v = t.value.trim(); if (!v) return t.focus(); const k = team && sl ? sl.value : ''; const par = C.cvRe && S.comments.get(C.cvRe);
    addComment({ round: r.id, sign: s.id, text: v, ...(par ? { parent: par.id } : {}), ...(team ? { who: S.meName || '', ...(k === 'note' ? { note: 1 } : k ? { src: k } : {}) } : {}) });
    C.cvRe = null; C.cvAdd = null; render(); toast(team ? (k === 'note' ? 'Team note added.' : k ? 'Logged as client feedback.' : par ? 'Reply added. The client can see it.' : 'Note added. The client can see it.') : 'Comment added. Daymark can see it now.', () => undo()); };
}
function wkOthers(r, s) {
  if (!S.client) return '';
  const d = decOf(r, s.id) || {}; const vs = (d.voices || []).filter(v => !v.team && !String(v.pk).startsWith('_') && !wkIsMe(v.pk) && (v.loc || v.copy || v.fb || v.other)); /* other client reviewers only, never Daymark's internal answers (Vic, Dec 24) */
  if (!vs.length) return '';
  const split = ['loc', 'copy'].some(f => new Set(vs.map(v => v[f]).filter(x => x === 'ok' || x === 'chg' || x === 'tbc')).size > 1);
  return `<div class="wothers"><div class="wl2">${split ? 'Others answered differently' : 'Others said'}</div>${vs.map(v => `<div class="wvo"><b>${esc(v.name)}</b>${v.role ? `<small>${esc(v.role)}</small>` : ''}<span class="wvbs">${voiceBits(v, s)}</span></div>`).join('')}</div>`;
}
function wkAlsoRev(r) { const w = whoAmI(); const rv = reviewers(r).filter(x => !w || x.pk !== w.pk); return rv.length ? `<div class="w2o w2o2"><div class="w2l">Also reviewing</div>${rv.map(x => `<div class="w2or2"><span class="w2nm"><b>${esc(x.name)}</b>${x.role ? `<small>${esc(x.role)}</small>` : ''}</span><span class="w2os${x.sentAt ? ' sent' : ''}">${x.sentAt ? 'Sent' : x.n + ' of ' + x.of + ' checked'}</span></div>`).join('')}<p class="w2s">You’ll see their answers on each sign.</p></div>` : ''; }
function wkWhoOnly(w) {
  /* tidier (Vic, Dec 24): the name can run to two lines, Not you? sits quietly under it */
  if (w && !C.whoEdit) return `<div class="w2who"><div class="w2l">You’re reviewing as</div><div class="w2me w2me2"><i class="w2av">${esc((w.name.trim()[0] || '?').toUpperCase())}</i><span class="w2nm"><b>${esc(w.name)}</b>${w.role ? `<small>${esc(w.role)}</small>` : ''}<button class="tlink" id="wwhoe">Not you?</button></span></div></div>`;
  return `<div class="w2who"><div class="w2l">${w ? 'Change who’s reviewing' : 'First, who’s reviewing?'}</div><div class="w2f"><label><span>Your name</span><input class="fld" id="wwn" autocomplete="name" placeholder="eg. Jane Doe" value="${esc(w ? w.name : '')}"></label><label><span>Your role <i>optional</i></span><input class="fld" id="wwr" placeholder="eg. Facilities manager" value="${esc(w ? w.role || '' : '')}"></label></div><p class="w2s">So Daymark knows whose answers are whose. Colleagues can use the same link and add their own name.</p></div>`;
}
function wkStart(r, c, n) {
  /* the client's landing (Vic, Dec 23, take 3): a designed page, not a form. The project and one clear action up top,
     how it works in three columns, then the phases and their dates. Everything sits on one centred column with room around it */
  const done = c.seen; const p = proj(); const me = whoAmI();
  const floors = new Set(rSigns(r).map(x => x.plan)).size;
  const L = wkHasPh() ? phases().map(ph => ({ ph, n: [...S.signs.values()].filter(x => x.t && !x.del && !x.cadd && phOf(x) === ph.id).length })) : []; /* every phase shows, even one with no signs yet (Vic, Dec 24) */
  const fact = (v, l) => `<div class="w3f"><b>${v}</b><span>${l}</span></div>`;
  return `<div class="wpanel wstart w3">${C.mobOk ? '' : `<div class="w3mob" role="dialog" aria-label="Best on a bigger screen"><div class="w3mobb"><span class="w3ey">Sign review</span><h2>Best on a laptop or desktop</h2><p>The review uses a large floor plan, so it’s much easier on a bigger screen. Open this same link on your computer to work through it.</p><button class="wbtn" id="wmobok">Look around anyway</button></div></div>`}<div class="w3in">
    <section class="w3hero">
      <div class="w3intro"><span class="w3ey">Sign review${r.name ? ' · ' + esc(r.name) : ''}</span>
        <h1>${esc(p.name || 'Your project')}</h1>
        <p class="w3lead">Welcome to our signage review portal. Please work through this round to verify placement, sign types, and messaging, adding feedback directly on any item that needs amendment.</p>
        <div class="w3facts">${fact(n, n === 1 ? 'sign to review' : 'signs to review')}${floors > 1 ? fact(floors, 'floors') : ''}</div>
      </div>
      <div class="w3card w2card">${wkWhoOnly(me)}
        ${done ? `<div class="wprog2"><div class="wpr2h"><span><b>${done} of ${n}</b> checked</span><span class="mono">${Math.round(done / n * 100)}%</span></div><div class="wbar2"><i style="width:${Math.max(1, done / n * 100)}%"></i></div></div>` : ''}
        <div class="wgoes">${me && !C.whoEdit ? '' : '<p class="wneed" id="wneed">Add your name to start.</p>'}<button class="wbtn pri" id="wgo"${me && !C.whoEdit ? '' : ' disabled'}>${done ? 'Carry on where you left off' : 'Start reviewing'} →</button>
        <button class="tlink mid wall" id="wplan">Or see every sign on the plan</button></div>${wkAlsoRev(r)}</div>
    </section>
    <section class="w3sec"><h2 class="w3h">How it works</h2>
      <ol class="w3how">
        <li><span class="w3n">1</span><b>Look at each sign</b><p>The tool shows you each sign in turn, marked where it goes on the plan.</p></li>
        <li><span class="w3n">2</span><b>Answer three questions</b><p>Is this sign in the right place? Is the content on it correct? Anything else?</p></li>
        <li><span class="w3n">3</span><b>Submit it to Daymark</b><p>Submit your review when you’re done. You can still change an answer afterwards.</p></li>
        <li class="w3bk"><span class="w3n w3bcn" aria-hidden="true"><svg viewBox="0 0 20 22" width="16" height="18"><path d="M6 1h8l5 20H1z" fill="currentColor"/></svg></span><b>Lost? Find the beacon</b><p>It sits in the top left the whole way through. Click it for help, or to pick up where you left off.</p></li>
      </ol>
    </section>
    ${L.length ? `<section class="w3sec w3phs"><div class="w3phl"><h2 class="w3h">Phases and dates overview</h2><p>This project will be carried out in ${L.length === 1 ? 'one phase' : 'the following phases'}.</p></div>
      <div><ol class="w3phr">${L.map(({ ph, n: k }, i) => `<li><span class="w3n w3pnum">${i + 1}</span><span class="w3pn"><b>${esc(wkPhLabel(ph))}</b>${wkPhDesc(ph) ? `<small>${esc(wkPhDesc(ph))}</small>` : ''}</span><span class="w3pc">${k ? nOf(k, 'sign') : 'No signs yet'}</span><span class="w3pd">${ph.due ? `<small>Installed by</small>${esc(nzDate(ph.due))}` : '<small>Installed by</small>To come'}${ph.open ? `<small class="w3po">Opens ${esc(nzDate(ph.open))}</small>` : ''}</span></li>`).join('')}</ol><p class="w3phn">You’ll find a full breakdown of each phase and its dates in the review, under Phases and dates at the top left of the plan.</p></div></section>` : ''}
    <footer class="w3foot"><span>Saves as you go, so you can stop and come back. Best on a laptop or desktop.</span><span>Questions? Get in touch with your Daymark designer.</span></footer>
  </div></div>`;
}
function wkEnd(r, c, list) {
  const chg = list.filter(s => ckState(r, s) === 'chg'), wait = list.filter(s => !ckSeen(r, s)); /* still to check = no answer yet; TBC counts as checked (Vic, Dec 24) */ const ok = list.filter(s => ckState(r, s) === 'ok').length, tbc = list.filter(s => ckSeen(r, s) && ckState(r, s) === 'wait').length;
  const why = s => { const k = ckOf(r, s), d = decOf(r, s.id) || {}; return [k.loc === 'chg' ? (d.pos ? 'New position marked' : 'Wrong place') : '', k.copy === 'chg' ? 'Content changes' : '', k.other === 'chg' ? 'See note' : ''].filter(Boolean).join(' · '); };
  const gen = [...S.comments.values()].filter(x => x.round === r.id && !x.sign && x.client).sort((a, b) => a.at - b.at);
  return `<div class="wpanel wend"><div class="wey">Sign review${r.name ? ' · ' + esc(r.name) : ''} · Finish</div>
    <h1>${wait.length ? `${nOf(wait.length, 'sign')} still to check` : 'That’s every sign'}</h1>
    <p class="wlead">${ok || chg.length || tbc ? [ok ? `${ok} ${ok === 1 ? 'looks' : 'look'} right` : '', chg.length ? `<b class="red">${chg.length} need${chg.length === 1 ? 's' : ''} a change</b>` : '', tbc ? `${tbc} TBC` : ''].filter(Boolean).join(' · ') : 'Nothing answered yet.'}</p>
    ${wait.length ? `<button class="wbtn" id="wwait">Check ${wait.length === 1 ? 'it' : 'them'} now →</button>` : ''}
    ${chg.length ? `<div class="wlab">Your changes</div><div class="wchg">${chg.map(s => `<button class="wrow" data-wgo="${s.id}"><span class="wrn"><span class="wpill xs">${esc(code(s))}</span> ${esc(wkName(s))}</span><span class="wrp">${esc(wkPlace(s))}</span><span class="wrw">${esc(why(s))}</span></button>`).join('')}</div>` : ''}
    <div class="wlab">Anything else?</div>${gen.map(x => `<p class="wgen">${esc(x.text)}</p>`).join('')}
    <textarea class="fld" id="wgen" rows="2" placeholder="eg. a sign we’ve missed, or a question for Daymark"></textarea>
    ${r.submittedAt ? `<div class="wsent">✓ Sent to Daymark ${esc(nzDate(r.submittedAt))}. Thank you. You can still change your answers; Daymark sees them straight away.</div><button class="wbtn" id="wsend">Send again</button>` : `<button class="wbtn pri" id="wsend">Send to Daymark →</button>`}
    <button class="tlink mid wall" id="wbacks">← Back to the signs</button></div>`;
}
function wkCard(r, s, list) {
  if (s.cadd) return wkNewCard(r, s, list);
  /* Vic, Dec 22: say it plainly. Sign X. This sign says. This sign will have graphics. Then the questions, one at a time:
     is it in the right place, is it the right wording, any other feedback. Flag, notes and sign type always shown. */
  const i = list.findIndex(x => x.id === s.id), n = list.length; const c = ckCounts(r); const t = typeOf(s.t), a = altOf(s);
  const k = ckOf(r, s), d = decOf(r, s.id) || {}; const note = clientNote(s);
  const coms = [...S.comments.values()].filter(x => x.sign === s.id && !x.note && !x.ask && (x.round === r.id || !x.done)).sort((x, y) => x.at - y.at);
  const groups = []; for (const x of list) { const key = wkPlace(x); let g = groups.find(q => q.k === key); if (!g) groups.push(g = { k: key, l: [] }); g.l.push(x); }
  const dot = x => `<i class="wd ${ckState(r, x)}"></i>`; const next = ckNext(r, s.id);
  const DW = { n: 'up', ne: 'up and right', e: 'right', se: 'down and right', s: 'down', sw: 'down and left', w: 'left', nw: 'up and left' };
  /* the marker's symbol is a plan reference, not sign content, so it stays on the code pill only (Vic, Dec 22) */ const gfx = [...dirsOf(s.dir).map(x => `<span class="wg"><i>${arr(x, 20)}</i><span>Arrow pointing ${DW[x]}</span></span>`), ...(s.gfx ? String(s.gfx).split(/\n|,\s*/).filter(Boolean).map(g => `<span class="wg"><i></i><span>${esc(g.trim())}</span></span>`) : [])];
  const dims = signDims(s), size = +dims.w && +dims.h ? `${dims.w} × ${dims.h} mm` : '';
  const img = (a && (a.mockup || a.art)) || (t && (t.mockup || t.art));
  /* the questions: answered ones fold to one line, the current one is open, later ones wait */
  const steps = [['loc', 'Is the location correct?'], ...(s.nc ? [] : [['copy', 'Is the content correct?']]), ['fb', 'Any other feedback?']];
  const cur = !k.loc ? 'loc' : !s.nc && !k.copy ? 'copy' : 'fb'; const open = C.wq && C.wq[0] === s.id ? C.wq[1] : cur;
  const ans = f => f === 'fb' ? (coms.some(x => x.client) || k.other === 'chg' ? 'Added' : d.fb === 'none' ? 'No' : '') : k[f] === 'tbc' ? 'TBC' : k[f] === 'skip' ? 'Skipped' : k[f] === 'ok' ? 'Yes' : k[f] === 'chg' ? (f === 'loc' ? (d.pos && !d.posDone ? 'New position marked' : 'Needs to move') : 'Needs changes') : '';
  /* one pattern for every question (Vic, Dec 22): a row of equal answers, a white follow-up panel only when needed, a footer with Skip and Next */
  const seg = (f, opts, attr = 'data-wa', cur = k[f]) => `<div class="wseg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" ${attr}="${attr === 'data-wa' ? f + '|' : ''}${v}">${cur === v ? '✓ ' : ''}${l}</button>`).join('')}</div>`;
  const fol = html => `<div class="wfol">${html}</div>`;
  const tbcP = f => k[f] === 'tbc' ? fol(`<p><b>Marked TBC.</b> Still being worked out? Daymark will follow up. Add a comment if it helps, eg. waiting on the fit-out plan.</p><textarea class="fld" id="wct" rows="2" placeholder="Optional"></textarea><div class="wfr"><button class="tlink" id="wcs">Add comment</button></div>`) : '';
  const has = f => f === 'fb' ? !!d.fb : !!k[f] && !(f === 'copy' && s.nc);
  /* one quiet link: Skip before answering, Clear after (Vic, Dec 22) */
  /* each question ends with Previous question (left) and Next question (right); clearing an answer is a small link
     at the top right of the question (Vic, Dec 23). Next on an unanswered question skips it */
  /* one pair of buttons for the whole review (Vic, Dec 23): Next works through the questions and on to the next sign,
     Previous goes back, into the last sign's final question if you're on the first one. Next never marks anything skipped */
  const foot = (f, nextL) => { const qi = steps.findIndex(([x]) => x === f), pq = steps[qi - 1], nq = steps[qi + 1];
    const prev = pq ? `<button class="tlink wqprev" data-wq="${pq[0]}">← Previous</button>` : i > 0 ? `<button class="tlink wqprev" id="wprevq">← Previous</button>` : '<span></span>';
    const nx = nq ? `<button class="wnx${has(f) ? '' : ' wnx-q'}" data-wq="${nq[0]}">Next →</button>` : `<button class="wnx${has(f) ? '' : ' wnx-q'}" id="wnext2">${nextL} →</button>`;
    return `<div class="wqf">${prev}${nx}</div>`; };
  const clr = f => has(f) ? `<button class="tlink wclr2" data-wclr="${f}">Clear answer</button>` : '';
  const body = f => f === 'loc' ? `<p class="wqhelp">${s.span && s.span.pts && s.span.pts.length > 1 ? (s.span.k === 'area' ? 'This sign covers the shaded area on the plan.' : 'This sign runs along the marked line on the plan.') : 'The sign sits at the small dot under its code on the plan.'}</p>` + wkAskLine(r, s, 'loc') + seg('loc', [['ok', 'Yes'], ['chg', 'No'], ['tbc', 'TBC']])
      + (k.loc === 'chg' ? (d.pos && !d.posDone
          ? `<div class="wfo2 done"><span class="wfo2t"><i class="wbd ok">${CHIP_T}</i>New position marked. Drag it on the plan to adjust.</span><span class="wfo2a"><button class="tlink" id="wmv">Move</button><button class="tlink" id="wmvx">Remove</button></span></div>`
          : C.pick ? `<div class="wfo2 live"><span class="wfo2t"><i class="wdotp"></i>Click the plan where it should go.</span><span class="wfo2a"><button class="tlink" id="wpx2">Cancel</button></span></div>`
          : `<div class="wfo2"><span class="wfo2t">Know where it should go?<small>Optional</small></span><span class="wfo2a"><button class="tlink strong" id="wmv">Mark a new position</button></span></div>`) : '') + (k.loc === 'tbc' ? (d.pos && !d.posDone ? `<div class="wfo2 done"><span class="wfo2t"><i class="wbd ok">${CHIP_T}</i>Possible spot marked. Drag it on the plan to adjust.</span><span class="wfo2a"><button class="tlink" id="wmv">Move</button><button class="tlink" id="wmvx">Remove</button></span></div>` : C.pick ? `<div class="wfo2 live"><span class="wfo2t"><i class="wdotp"></i>Click the plan where it might go.</span><span class="wfo2a"><button class="tlink" id="wpx2">Cancel</button></span></div>` : `<div class="wfo2"><span class="wfo2t">Know where it should go?<small>Optional</small></span><span class="wfo2a"><button class="tlink strong" id="wmv">Mark a possible position</button></span></div>`) : '') + tbcP('loc')
      + `<button class="tlink wnnl${myDec(r, s.id).nn ? ' on' : ''}" id="wnnq" aria-pressed="${!!myDec(r, s.id).nn}">${myDec(r, s.id).nn ? `<i>${CHIP_T}</i>You’ve said this sign isn’t needed <u>Undo</u>` : 'This sign isn’t needed'}</button>`
      + foot('loc', 'Next question')
    : f === 'copy' ? '<p class="wqhelp">The text, graphics and arrows on the sign.</p>' + wkAskLine(r, s, 'copy') + seg('copy', [['ok', 'Yes'], ['chg', 'No'], ['tbc', 'TBC']])
      + (k.copy === 'chg' ? `<div class="wedit"><p class="wedh">Make it right. Changes save as you go.</p>${s.nc ? '' : `<div class="wl2 tkncl"><span>This sign says</span><label class="nc"><input type="checkbox" id="wnc">No copy required</label></div><textarea class="fld" id="wcp" rows="${Math.max(2, String(s.copy || '').split('\n').length)}" placeholder="Line by line, exactly as on the sign">${esc(s.copy || '')}</textarea>`}<div class="wl2">Graphics</div><textarea class="fld" id="wcg" rows="2" placeholder="eg. Pool pictogram, logo">${esc(s.gfx || '')}</textarea><div class="wl2">Arrows${s.dir ? ' <button class="tlink mid" data-wdir="">Clear</button>' : ''}</div><div class="tkarrp"><div class="compass2" role="group" aria-label="Arrows on the sign">${['nw', 'n', 'ne', 'w', '', 'e', 'sw', 's', 'se'].map(d => d ? `<button data-wdir="${d}" class="${dirsOf(s.dir).includes(d) ? 'on' : ''}" aria-pressed="${dirsOf(s.dir).includes(d)}">${arr(d, 14)}</button>` : '<span class="cmid" aria-hidden="true"></span>').join('')}</div><p class="help">${s.dir ? dirsOf(s.dir).map(d => ({ n: 'Up', ne: 'Up and right', e: 'Right', se: 'Down and right', s: 'Down', sw: 'Down and left', w: 'Left', nw: 'Up and left' })[d]).join(', ') + '.' : 'Pick any arrows that go on this sign.'}</p></div></div>` : '') + tbcP('copy')
      + foot('copy', 'Next question')
    : seg('fb', [['none', 'No'], ['yes', 'Yes']], 'data-wfb', d.fb)
      + (d.fb === 'yes' ? (() => { /* once added, show what they said so they know it went in (Vic, Dec 24) */ const mine = coms.filter(x => x.client && wkIsMe(x.pk) && x.round === r.id && !x.parent && !x.ask);
          const box = `<textarea class="fld" id="wct" rows="2" placeholder="${s.f ? 'Your answer to Daymark’s question, or anything else' : 'eg. Can this be bigger?'}"></textarea><div class="wfr"><button class="tlink" id="wcs">Add feedback</button></div>`;
          return fol(mine.length ? `<p><b>Your feedback</b></p>${mine.map(x => `<p class="wfbm">${esc(x.text)}</p>`).join('')}${C.fbMore === s.id ? box : `<div class="wfr"><button class="tlink" id="wfbmore">+ Add more</button></div>`}` : `<p><b>What would you like to tell us?</b></p>${box}`); })() : '')
      + foot('fb', next ? 'Next sign' : 'Finish');
  return `<div class="wtop"><button class="wprog" id="wlist" aria-expanded="${!!C.wl}"><b>Sign</b><sup>${i + 1}/${n}</sup> <svg viewBox="0 0 12 12" width="10" height="10"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><span class="wcount mono">${c.seen} done</span><button class="x" id="wx" aria-label="Close" title="Back to the start">×</button></div>
    <div class="wbar"><i class="ok" style="flex:${c.ok}"></i><i class="ch" style="flex:${c.chg}"></i><i style="flex:${c.wait}"></i></div>
    ${C.wl ? `<div class="wlist">${groups.map(g => `<div class="wlg">${esc(g.k)}</div>${g.l.map(x => `<button class="wli${x.id === s.id ? ' on' : ''}" data-wgo="${x.id}">${dot(x)}<span class="wpill xs${x.id === s.id ? ' cur' : ''}" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span>${ckState(r, x) === 'ok' ? '<i class="wbd ok">' + CHIP_T + '</i>' : ckState(r, x) === 'chg' ? '<i class="wbd chg">!</i>' : wkUnsure(r, x) ? '<i class="wbd tbc">?</i>' : ''}<span>${esc(wkName(x))}</span></button>`).join('')}`).join('')}</div>` : ''}
    <div class="wscroll"><div class="wbody">
    <div class="whd"><span class="wpill" title="Its marker on the plan" style="--pc:${wkCol(s).c};--pt:${wkCol(s).t}">${s.icon && ICONS[s.icon] ? ico(s.icon, 20) : ''}${esc(code(s))}</span><div class="whdt"><h2 class="wname">${s.what ? esc(s.what) : t ? esc(t.name) : 'Sign'}${s.what && t ? `<small>${esc(t.name)}${a ? ' · ' + esc(a.name) : ''}</small>` : a ? `<small>${esc(a.name)}</small>` : ''}</h2><p class="wmeta">${esc(wkPlace(s))}</p><div class="wchips">${wkPhaseChip(s)}${s.f ? '<span class="wchip flag">⚑ Flagged by Daymark</span>' : ''}</div></div></div>
    ${signNote(r, s, false)}
    ${wkOthers(r, s)}
    ${wkSaysGfx(s, gfx)}
    <dl class="wdl2">${size ? `<dt>Size</dt><dd>${size}</dd>` : ''}${s.t && typeOf(s.t) ? `<dt>Faces</dt><dd>${esc((facesOf(s) || 'Single') + ' sided')}</dd>` : ''}${s.h ? `<dt>Height</dt><dd>${esc(s.h)} mm to the top</dd>` : hBySW(s) ? '<dt>Height</dt><dd>Set on site</dd>' : ''}</dl>
    ${wkPhaseBox(s)}
    ${s.photo ? `<div class="wbx wbx-photo"><div class="wl2">Reference</div><img src="${blobUrl(s.photo)}" alt="Reference" id="wph" title="Click to see it bigger"></div>` : ''}
    ${img ? `<div class="wpic"><img src="${blobUrl(img)}" alt=""></div>` : ''}
    <div class="wbx wbx-note wcv">${convo(r, s, false)}</div>
    </div></div>
    <div class="wdock" role="region" aria-label="Questions for this sign"><div class="wans wsteps2">${steps.map(([f, q], j) => { const on = f === open, a0 = ans(f); return `<div class="wst${on ? ' on' : ''}${a0 ? ' done' : ''}"><button class="wsth" data-wq="${f}"${!on && a0 ? ' data-tip="Click to change or clear this answer"' : ''}><b>${j + 1}/${steps.length}</b><span>${q}</span>${!on && a0 ? `<em class="${/move|New|Needs/.test(a0) ? 'red' : ''}">${a0}</em>` : ''}</button>${on ? `<div class="wstb">${clr(f)}${body(f)}</div>` : ''}</div>`; }).join('')}
      </div>
    ${(() => { const qi = Math.max(0, steps.findIndex(([f]) => f === open));
      /* one question at a time; a rail on the dock's edge flips between them, each tab coloured by its answer (Vic, Dec 23) */
      const QI = { loc: '<path d="M8 14.5s4.5-4.2 4.5-7.8a4.5 4.5 0 1 0-9 0c0 3.6 4.5 7.8 4.5 7.8z"/><circle cx="8" cy="6.7" r="1.6"/>', copy: '<text x="8" y="11.6" text-anchor="middle" font-size="9.5" font-weight="600" fill="currentColor" stroke="none" font-family="Suisse Intl, sans-serif">Aa</text>', fb: '<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/>' };
      const QL = { loc: 'Location', copy: 'Content', fb: 'Feedback' };
      const tone = f => f === 'fb' ? (ans(f) === 'Added' ? 'note' : ans(f) === 'No' ? 'ok' : '') : (k[f] === 'ok' || k[f] === 'chg' || k[f] === 'tbc') ? k[f] : '';
      return `<nav class="wqline" aria-label="Questions for this sign"><span class="wqpill" aria-hidden="true"></span>${steps.map(([f], j) => `<button class="${j === qi ? 'on' : ''}${ans(f) ? ' did' : ''}" data-wq="${f}" aria-current="${j === qi}">${QL[f]}</button>`).join('')}</nav>`; })()}
    <div class="wnav"><button class="tlink mid" id="wprev"${i <= 0 ? ' disabled' : ''}>← Back</button><button class="tlink mid" id="wskip">${i < n - 1 ? 'Skip this sign →' : 'Go to the end →'}</button></div></div>`;
}
function wkBindCard(r, s, list) {
  if (s.cadd) return wkBindNew(r, s, list);
  const R_ = () => clientRound(); const i = list.findIndex(x => x.id === s.id); const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  bindTrAdd($('#wcard'), s);
  /* moving on: a clear beat. The finished sign shows a tick and what's next, then the next sign slides in (Vic, Dec 22) */
  const after = () => { if (C.wtr) return; const nx = ckNext(R_(), s.id); const w = $('#wcard'); C.wq = null;
    if (!w) return wkGo(nx); C.wtr = 1;
    const ov = document.createElement('div'); ov.className = 'wdn'; ov.innerHTML = `<div class="wdni"><i>${CHIP_T}</i><b>${esc(code(s))} done</b><span>${nx ? 'Next: ' + esc(code(nx)) + (nx.what ? ' · ' + esc(nx.what) : '') : 'That’s every sign'}</span></div>`; w.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    setTimeout(() => { C.wtr = 0; w.classList.remove('wenter'); wkGo(nx); const w2 = $('#wcard'); if (w2) { void w2.offsetWidth; w2.classList.add('wenter'); setTimeout(() => w2.classList.remove('wenter'), 450); } }, 900); };
  { const gp = $('[data-gophase]', $('#wcard')); if (gp) gp.onclick = () => { C.phx = gp.dataset.gophase; C.phty = new Set([gp.dataset.gophase + '|' + (s.t && typeOf(s.t) ? s.t : '_')]); C.wall = 'ph'; C.wmode = 'plan'; C.phPin = C.hover = s.id; render(); }; }
  on('wlist', () => { C.wl = !C.wl; render(); }); on('wx', () => { C.wmode = 'start'; C.pick = null; render(); });
  $$('[data-wgo]', $('#wcard')).forEach(b => b.onclick = () => { C.wq = null; wkGo(S.signs.get(b.dataset.wgo)); });
  bindConvo(R_(), s);
  $$('[data-wq]', $('#wcard')).forEach(b => b.onclick = () => { C.wq = b.dataset.wq === 'next' ? null : [s.id, b.dataset.wq]; render(); });
  /* answer a question; a Yes moves on to the next question by itself */
  /* clear an answer: click the picked one again, or Clear answer (Vic, Dec 22) */
  const clearA = f => { const rr = R_(); if (f === 'fb') decPatch(rr, s.id, { fb: undefined }); else { setCk(rr, S.signs.get(s.id), f, ''); if (f === 'loc') { decPatch(R_(), s.id, { pos: undefined }); C.pick = null; } } C.wq = [s.id, f]; render(); };
  $$('[data-wclr]', $('#wcard')).forEach(b => b.onclick = () => clearA(b.dataset.wclr));
  $$('[data-wa]', $('#wcard')).forEach(b => b.onclick = () => { const [f, v] = b.dataset.wa.split('|'); const cur = ckMine(R_(), S.signs.get(s.id))[f]; if (cur === v && v !== 'skip') return clearA(f);
    setCk(R_(), S.signs.get(s.id), f, v);
    if (f === 'loc' && v === 'ok') { C.pick = null; const rr = R_(); if (myDec(rr, s.id).pos) decPatch(rr, s.id, { pos: undefined }); } else if (f === 'loc') C.pick = null;
    if (v === 'ok' || v === 'skip') C.wq = null; else C.wq = [s.id, f];
    render(); if (f === 'copy' && v === 'chg') setTimeout(() => { const x = $('#wcp'); if (x) x.focus(); }, 40); });
  on('wmv', () => { C.pick = s.id; render(); });
  on('wpx2', () => { C.pick = null; render(); });
  { const ph = $('#wph'); if (ph) ph.onclick = () => typeof photoBig === 'function' ? photoBig(blobUrl(s.photo), code(s) + ' · site photo') : ph.classList.toggle('big'); }
  on('wmvx', () => { const rr = R_(); decPatch(rr, s.id, { pos: undefined }); toast('New position removed.'); render(); });
  on('wnnq', () => { const rr = R_(); const d0 = myDec(rr, s.id); decPatch(rr, s.id, { nn: d0.nn ? undefined : 'yes' }); if (!d0.nn) toast('Thanks. Daymark can see it now.'); render(); });
  on('wnext', after); on('wnext2', after);
  on('wprevq', () => { const p = list[i - 1]; if (!p) return; wkGo(p); C.wq = [p.id, 'fb']; render(); });
  $$('[data-wfb]', $('#wcard')).forEach(b => b.onclick = () => { const rr = R_(); const d0 = myDec(rr, s.id); if (d0.fb === b.dataset.wfb) return clearA('fb'); decPatch(rr, s.id, { fb: b.dataset.wfb });
    if (b.dataset.wfb === 'none') { C.wq = null; setTimeout(after, 250); } else { C.wq = [s.id, 'fb']; render(); setTimeout(() => { const x = $('#wct'); if (x) x.focus(); }, 40); } });
  on('wprev', () => { C.wq = null; wkGo(list[i - 1]); }); on('wskip', () => { C.wq = null; wkGo(list[i + 1] || null); });
  { const g = $('#wcg'); if (g) { g.onkeydown = e => e.stopPropagation(); g.onchange = () => { const v = g.value.trim(); if (v === (s.gfx || '')) return; patchSign(s.id, { gfx: v }, 'Graphics changed by ' + ((whoAmI() || {}).name || 'the client') + ' in ' + r.name); }; } }
  $$('[data-wdir]', $('#wcard')).forEach(b => b.onclick = () => { const d = b.dataset.wdir; let v = ''; if (d) { const l = dirsOf(s.dir); const i = l.indexOf(d); if (i < 0) l.push(d); else l.splice(i, 1); v = l.join(' '); } patchSign(s.id, { dir: v }, 'Arrows changed by ' + ((whoAmI() || {}).name || 'the client') + ' in ' + r.name); render(); });
  { const b = $('#wnc'); if (b) b.onchange = () => { if (!b.checked) return; patchSign(s.id, { nc: 1, cby: 'client', cwho: (whoAmI() || {}).name || '', ccr: r.id, ccAt: now() }, 'Marked no copy required by ' + ((whoAmI() || {}).name || 'the client') + ' in ' + r.name); C.wq = [s.id, 'fb']; toast('Saved. This sign has no text.'); render(); }; }
  const cp = $('#wcp'); if (cp) { cp.onkeydown = e => e.stopPropagation(); cp.onchange = () => { const v = cp.value.replace(/\s+$/, ''); if (v === (s.copy || '')) return; patchSign(s.id, { copy: v, nc: 0, cby: 'client', cwho: (whoAmI() || {}).name || '', ccr: r.id, ccAt: now() }, 'Copy entered by ' + ((whoAmI() || {}).name || 'the client') + ' in ' + r.name + (s.copy ? '. Was: ' + String(s.copy).replace(/\n+/g, ' / ') : '')); toast('New wording saved. Daymark can see it now.', () => undo()); }; }
  const ct = $('#wct'); if (ct) ct.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('#wcs').click(); };
  on('wfbmore', () => { C.fbMore = s.id; render(); setTimeout(() => { const t = $('#wct'); if (t) t.focus(); }, 40); });
  on('wcs', () => { C.fbMore = null; const v = ct && ct.value.trim(); if (!v) return ct && ct.focus(); addComment({ round: r.id, sign: s.id, text: v }); C.wq = [s.id, 'fb']; toast('Feedback added. Daymark can see it now.', () => undo()); render(); });
}
function wkBindPanel(r, list) {
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  { const b = $('#wmobok'); if (b) b.onclick = () => { C.mobOk = 1; render(); }; }
  const wn = $('#wwn'), wr = $('#wwr'), go = $('#wgo');
  if (C.needName && wn) { C.needName = 0; const sc = wn.closest('.w3, .wpanel'); if (sc) sc.scrollTop = 0; try { window.scrollTo(0, 0); } catch (e) { } setTimeout(() => { wn.focus(); const nd = $('#wneed'); if (nd) { nd.textContent = 'Add your name first, then you can open any sign.'; nd.classList.add('on'); } }, 60); }
  if (wn) { const upd = () => { if (go) go.disabled = !wn.value.trim(); const nd = $('#wneed'); if (nd) nd.hidden = !!wn.value.trim(); }; wn.oninput = upd; upd(); [wn, wr].forEach(x => x && (x.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && wn.value.trim()) go && go.click(); })); setTimeout(() => wn.focus(), 60); }
  on('wwhoe', () => { C.whoEdit = true; render(); });
  on('wgo', () => { if (wn) { if (!wn.value.trim()) return wn.focus(); setWho(wn.value, wr ? wr.value : ''); C.whoEdit = false; }
    /* start with signs nobody has answered yet */
    const nx = list.find(s => ckState(r, s) === 'wait') || list[0]; wkGo(nx); });
  on('wplan', () => { C.wmode = 'plan'; C.wall = null; render(); });
  on('wphl', () => { C.wmode = 'plan'; C.wall = 'ph'; C.sel = null; render(); });
  on('wwait', () => wkGo(list.find(s => ckState(r, s) === 'wait')));
  on('wbacks', () => wkGo(list[list.length - 1]));
  $$('[data-wgo]', $('#wscrim')).forEach(b => b.onclick = () => wkGo(S.signs.get(b.dataset.wgo)));
  const g = $('#wgen'); if (g) g.onkeydown = e => e.stopPropagation();
  on('wsend', () => { const v = g && g.value.trim(); if (v) addComment({ round: r.id, text: v }); sendMyAnswers(); toast('Sent to Daymark. Thank you.'); render(); });
}
renderClient = renderWalk;

/* ---------- the beacon: the WAYMARK mark, always there so a client never gets lost (Vic, Dec 22) ---------- */
/* the mascot is the WAYMARK beacon, sending out light. Click it and it wakes up:
   the band and eyes appear, it blinks, and its eyes follow the cursor (Vic, Dec 22) */
const MASCOT = (mood = '', awake = false) => {
  /* the beacon's pulse: rings that start just around the beacon and grow out from its centre (the trapezoid's
     visual centre, 32, 36.6), evenly spaced in time, fading as they go (Vic, Dec 22) */
  const rays = [0, 1, 2].map(n => `<circle class="wmpulse p${n}" cx="32" cy="36.6" r="22" vector-effect="non-scaling-stroke"/>`).join('');
  return `<svg viewBox="0 0 64 64" width="60" height="60" aria-hidden="true" class="wmsv ${mood}${awake ? ' awake' : ''}">
  <g class="wmglow" fill="none" stroke="#E62626" stroke-width="1.5">${rays}</g><g transform="translate(5.47 4.05) scale(.829)"><g class="wmbody"><path class="wmlamp" transform="translate(10 12) scale(.386)" d="M114 125.06L82.096 0H31.904L0 125.06H114Z" fill="#E62626"/>
  ${awake ? `<g class="wmface"><path d="M17.72 30H46.28L48.96 40.5H15.04z" fill="#FAF9F6"/>
  <g class="wmlook"><g class="wmeyes"><rect x="25" y="32.4" width="4.6" height="5.4" fill="#0B0B0B"/><rect x="34.4" y="32.4" width="4.6" height="5.4" fill="#0B0B0B"/></g></g>
  ${mood === 'thanks' ? '<path d="M27.5 49h9" stroke="#FAF9F6" stroke-width="2"/>' : ''}</g>` : ''}</g></g></svg>`; };
/* eyes follow the cursor while the beacon is awake */
document.addEventListener('pointermove', e => {
  const g = document.querySelector('#wmasc .wmsv.awake .wmlook'); if (!g) return;
  const r = g.closest('svg').getBoundingClientRect(); const cx = r.left + r.width * .5, cy = r.top + r.height * .55;
  const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
  g.setAttribute('transform', `translate(${(dx / d * 2.2 * k).toFixed(2)} ${(dy / d * 1.4 * k).toFixed(2)})`);
}, { passive: true });
/* the beacon gets people back on track: after a pause in a place where people tend to drift, it offers the next
   step. Clicking the beacon or Not now puts a suggestion away; it can come back after 3 minutes. It also goes when it no longer fits (Vic, Dec 22) */
function wkNudge(r, todo) {
  clearTimeout(C.tipT);
  const c = ckCounts(r); const left = c.unseen;
  let n = null;
  if (C.wadd) n = null;
  else if (!left && !r.submittedAt && C.wmode !== 'end') n = { key: 'send', wait: 1500, text: 'That’s every sign checked. Send your answers to Daymark.', btn: 'Finish and send', act: () => { C.wmode = 'end'; render(); } };
  else if (C.wmode === 'plan' && C.wall === 'ph' && todo) n = { key: 'ph', wait: 9000, text: `Seen what’s coming? ${left === 1 ? 'One sign is' : left + ' signs are'} still waiting for you.`, btn: 'Carry on checking', act: () => wkGo(todo) };
  else if (C.wmode === 'plan' && C.wall !== 'ph' && todo) n = { key: 'plan', wait: 12000, text: 'Click any sign to check it, or I’ll take you to the next one.', btn: 'Next sign →', act: () => wkGo(todo) };
  else if (C.wmode === 'sign' && C.sel && ckState(r, S.signs.get(C.sel) || {}) === 'wait' && !C.tourOn) n = { key: 'sign:' + C.sel, wait: 45000, text: 'Not sure about this one? Pick TBC, or skip it and come back later.', btn: todo && todo.id !== C.sel ? 'Skip for now' : '', act: () => { const nx = ckNext(r, C.sel); nx && wkGo(nx); } };
  C.tipsSeen = C.tipsSeen instanceof Map ? C.tipsSeen : new Map(); /* key -> when it last showed; it can come back 3 minutes later */
  /* a suggestion that no longer fits goes away */
  if (C.masc === 'tip' && (!n || !C.tip || C.tip.key !== n.key)) { C.masc = null; C.tip = null; }
  if (!n || C.masc || Date.now() - (C.tipsSeen.get(n.key) || 0) < 180000) return;
  C.tipT = setTimeout(() => { if (C.masc || $('#wtour')) return; C.tipsSeen.set(n.key, Date.now()); C.tip = n; C.masc = 'tip'; wkMascot(); }, n.wait);
}
function wkMascot() {
  const el = $('#wmasc'); if (!el) return; const r = clientRound(); if (!r) return;
  const open = C.masc === 'open', look = !!C.wadd;
  el.className = 'wmasc' + (open ? ' open' : '') + (look ? ' look' : '');
  const r0 = clientRound(); const todo = r0 ? ckOrder(r0).find(x => ckState(r0, x) === 'wait') : null; wkNudge(r0, todo);
  /* the beacon's menu, in order of use: add a missing sign, the next sign, the list, the phases, send. The tour and help
     are quieter, underneath (Vic, Dec 22) */
  const IC = (d) => `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const MI = {
    add: IC('<path d="M8 3v10M3 8h10"/>'),
    next: IC('<path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5"/>'),
    plan: IC('<path d="M6 4.5h7M6 8h7M6 11.5h7"/><circle cx="3.2" cy="4.5" r=".6" fill="currentColor"/><circle cx="3.2" cy="8" r=".6" fill="currentColor"/><circle cx="3.2" cy="11.5" r=".6" fill="currentColor"/>'),
    /* phases: bars staggered along a timeline, like a programme */
    phases: IC('<path d="M2.5 4.5h5M5.5 8h5M9 11.5h4.5"/>'),
    end: CHIP_T,
    home: IC('<path d="M2.5 7.5L8 3l5.5 4.5M4 6.5V13h8V6.5"/>') };
  /* the next sign comes first and in red, so a lost client is one click from carrying on (Vic, Dec 23) */
  const items = [...(todo ? [['next', MI.next, 'Next sign to check', esc(code(todo)) + ' · ' + esc(wkName(todo))]] : []), ['add', MI.add, 'Add a sign we’ve missed', ''], ['plan', MI.plan, 'List of all signs', ''], ['phases', MI.phases, 'Phases and dates', ''], ['end', MI.end, 'Finish and send', ''], ['home', MI.home, 'Home', 'Your name and how it works']];
  const quiet = [['tour', 'Show me around'], ['help', 'How this works']];
  el.innerHTML = `<button class="wmbtn" id="wmbtn"${open ? '' : ' title="The beacon"'} aria-label="Open the beacon" aria-expanded="${open}">${MASCOT(look ? 'look' : C.masc === 'thanks' ? 'thanks' : open ? 'look' : '', !!(open || look || C.masc))}</button>
    ${open ? `<div class="wmfan" role="menu">${items.map(([k, ic, l, sub], n) => `<button role="menuitem" data-wm="${k}" style="--d:${n * 45}ms;--n:${n};--r:${-n * 3}deg"><i>${ic}</i><span>${l}${sub ? `<small>${sub}</small>` : ''}</span></button>`).join('')}<div class="wmq" style="--n:${items.length}">${quiet.map(([k, l]) => `<button role="menuitem" data-wm="${k}">${l}</button>`).join('<span aria-hidden="true">·</span>')}</div></div>`
      : C.masc === 'thanks' ? `<div class="wmbub sm"><div class="wmbh">Got it</div><p>Now tell us what it’s for.</p></div>`
      : C.masc === 'help' ? `<div class="wmbub"><div class="wmbh">How this works</div><p>Go sign by sign. For each one, tell us if the location is correct and if the content is correct: the text, graphics and arrows. If something’s not right, you can fix it there and then.</p><p>Lost? Look for the beacon. It’s here to guide you: add a sign we’ve missed, see every sign, check the phases and dates, take the tour again, or finish and send.</p><button class="tlink" id="wmno">Close</button></div>`
      : C.masc === 'tip' && C.tip ? `<div class="wmbub wmtipb"><div class="wmbh">Beacon</div><p>${C.tip.text}</p><div class="wmtipa">${C.tip.btn ? `<button class="wbtn pri sm" id="wmtgo">${C.tip.btn}</button>` : ''}<button class="tlink" id="wmtx">Not now</button></div></div>`
      : look ? `<div class="wmbub sm"><div class="wmbh">Adding a sign</div><p>Click the plan where it goes.</p><button class="tlink" id="wmcx">Cancel</button></div>` : ''}`;
  $('#wmbtn').onclick = () => { if (C.masc === 'tip') { C.tipsSeen && C.tip && C.tipsSeen.set(C.tip.key, Date.now()); C.masc = null; C.tip = null; wkMascot(); return; } if (C.wadd) { C.wadd = false; C.masc = null; render(); return; } C.masc = open ? null : 'open'; wkMascot(); };
  $$('[data-wm]', el).forEach(b => b.onclick = () => { const k = b.dataset.wm; C.masc = null;
    if (k === 'add') { C.wadd = true; C.pick = null; if (C.wmode !== 'sign' && C.wmode !== 'plan') C.wmode = 'plan'; render(); }
    else if (k === 'plan') { C.wmode = 'plan'; C.wall = null; C.sel = null; render(); }
    else if (k === 'phases') { C.wmode = 'plan'; C.wall = 'ph'; C.sel = null; render(); }
    else if (k === 'home') { C.wmode = 'start'; C.sel = null; render(); }
    else if (k === 'next') wkGo(todo);
    else if (k === 'end') { C.wmode = 'end'; render(); }
    else if (k === 'tour') { if (C.wmode !== 'sign') wkGo(todo || ckOrder(clientRound())[0]); setTimeout(() => wkTour(0), 600); }
    else if (k === 'help') { C.masc = 'help'; wkMascot(); } });
  const cx = $('#wmcx'); if (cx) cx.onclick = () => { C.wadd = false; render(); };
  const no = $('#wmno'); if (no) no.onclick = () => { C.masc = null; wkMascot(); };
  const tg = $('#wmtgo'); if (tg) tg.onclick = () => { const t = C.tip; C.masc = null; C.tip = null; t && t.act && t.act(); };
  const tx = $('#wmtx'); if (tx) tx.onclick = () => { C.tipsSeen && C.tip && C.tipsSeen.set(C.tip.key, Date.now()); C.masc = null; C.tip = null; wkMascot(); };
  /* click anywhere else closes the menu */
  if (open && !C.wmOut) { C.wmOut = e => { if (!e.target.closest('#wmasc')) { document.removeEventListener('pointerdown', C.wmOut, true); C.wmOut = null; if (C.masc === 'open') { C.masc = null; wkMascot(); } } }; document.addEventListener('pointerdown', C.wmOut, true); }
  if (C.masc === 'thanks') { clearTimeout(C.mascT); C.mascT = setTimeout(() => { if (C.masc === 'thanks') { C.masc = null; wkMascot(); } }, 3200); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.client && (C.wadd || C.masc)) { e.stopPropagation(); /* Escape closes the menu, nothing more (Vic, Dec 24) */ C.wadd = false; C.masc = null; render(); } });
/* the card for a sign the client suggested */
function wkNewCard(r, s, list) {
  const i = list.findIndex(x => x.id === s.id), n = list.length;
  return `<div class="wtop"><button class="wprog" id="wlist"><b>Your suggestion</b></button><span class="wcount mono">New sign</span><button class="x" id="wx" aria-label="Close">×</button></div>
    <div class="wscroll"><div class="wbody">
    <div class="whd"><span class="wpill wpnew">+</span><div class="whdt"><h2 class="wname${String(s.what || '').length > 32 ? ' long' : ''}">${esc(s.what || 'New sign')}</h2><p class="wmeta">${esc(wkPlace(s))}${wkPhaseLine(s)}</p><p class="wflg"><span>Suggested by you. Daymark will review it.</span></p></div></div>
    <div class="wbx wbx-says"><div class="wl2">What is this sign for?</div><textarea class="fld" id="wnw" rows="1" placeholder="eg. Pool entry, toilets, way out">${esc(s.what || '')}</textarea>
      <div class="wl2 wl2b">What should it say?</div><textarea class="fld" id="wncp" rows="2" placeholder="Optional. Line by line, as on the sign">${esc(s.copy || '')}</textarea></div>
    <div class="wbx wbx-gfx"><div class="wl2">Anything else?</div><textarea class="fld" id="wnn" rows="2" placeholder="Optional. eg. needs to be seen from the car park">${esc(s.note || '')}</textarea></div>
    </div></div>
    <div class="wans wsteps2 wnewa"><div class="wqf"><span class="wqfl"><button class="tlink wsk" id="wnrm">Remove this suggestion</button><button class="tlink wsk" id="wnmv">Move it</button></span><button class="wnx" id="wndone">Done →</button></div></div>
    <div class="wnav"><button class="tlink mid" id="wprev"${i <= 0 ? ' disabled' : ''}>← Back</button><button class="tlink mid" id="wskip">${i < n - 1 ? 'Skip this sign →' : 'Go to the end →'}</button></div>`;
}
function wkBindNew(r, s, list) {
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; }; const i = list.findIndex(x => x.id === s.id);
  const save = (id, key, lbl) => { const x = $('#' + id); if (!x) return; x.onkeydown = e => e.stopPropagation(); x.onchange = () => { const v = x.value.replace(/\s+$/, ''); if (v === (s[key] || '')) return; patchSign(s.id, { [key]: v, ...(key === 'copy' ? { nc: 0, cby: 'client', ccr: r.id, ccAt: now() } : {}) }, lbl + ' added by the client'); }; };
  save('wnw', 'what', 'Name'); save('wncp', 'copy', 'Copy'); save('wnn', 'note', 'Note');
  on('wx', () => { C.wmode = 'start'; render(); });
  on('wnrm', () => { patchSign(s.id, { del: 1 }, 'Suggestion removed by the client'); toast('Suggestion removed.', () => undo()); C.sel = null; C.wmode = 'plan'; render(); });
  on('wnmv', () => { C.pick = s.id; toast('Click the plan where it should go.'); render(); });
  on('wndone', () => { const v = ($('#wnw') || {}).value; if (v != null && v.trim() !== (s.what || '')) patchSign(s.id, { what: v.trim() }, 'Name added by the client'); const rr = clientRound(); setCk(rr, S.signs.get(s.id), 'loc', 'ok'); setCk(clientRound(), S.signs.get(s.id), 'copy', 'ok'); toast('Thanks. Daymark will review your suggestion.'); wkGo(ckNext(clientRound(), s.id)); });
  on('wprev', () => wkGo(list[i - 1])); on('wskip', () => wkGo(list[i + 1] || null));
}

/* a client round as a process, step by step: check, share (or record a meeting), client reviews, go through their feedback,
   wrap up. The step you're on is open with its one main action (Vic, Dec 22) */
const wkSpanCol = x => (typeof signCol === 'function' && signCol(x)) || typeCol(typeOf(x.t)) || '#0B0B0B';
function ckFlow(r, c, SL, shared) {
  /* a client round as five numbered steps (Vic, Dec 23): closed, each is just its number and name.
     Open, one step at a time: where it's at, one line on what to do, the main action, then anything else in small links */
  const rv = reviewers(r); const clientIn = rSigns(r).some(s => ((decOf(r, s.id) || {}).voices || []).some(v => !v.team)); const rec = Object.values(r.decisions || {}).some(b => b.via && b.via !== 'portal' && b.via !== 'check');
  const sentN = rv.filter(p => p.sentAt).length; const nIn = SL.length; const easy = SL.filter(i => i.easy).length; const chg = c.chg;
  const cur = !shared && !clientIn && !rec ? 2 : !clientIn && !rec ? 3 : nIn ? 4 : 5; const open = C.flow || cur; C.flowOpen = open;
  const st = n => n === 1 ? (c.unseen === 0 ? 'done' : '') : n === 2 ? (shared || rec ? 'done' : '') : n === 3 ? (r.submittedAt || (rv.length && sentN === rv.length) ? 'done' : '') : n === 4 ? (clientIn && !nIn ? 'done' : '') : '';
  const T = { 1: 'Internal review', 2: 'Share with client', 3: 'Client review', 4: 'Review client feedback', 5: 'Wrap up' };
  const link = shared ? clientLink() : ''; const copied = C.copiedAt && Date.now() - C.copiedAt < 4000;
  const stat = t => `<p class="flst">${t}</p>`, tx = t => `<p class="fltx">${t}</p>`, act = t => `<div class="flac">${t}</div>`, more = (...l) => { l = l.filter(Boolean); return l.length ? `<div class="flmore">${l.join('')}</div>` : ''; };
  const recLink = `<button class="tlink" data-flrec>Record answers from a meeting</button>`;
  const recRow = C.flRecOpen ? `<div class="flrec2"><select class="rsrc" id="flvia" aria-label="Where the answers came from">${TKVIA.filter(x => x[0] !== 'portal' && x[0] !== 'check').map(([v, l]) => `<option value="${v}"${(C.via || 'meeting') === v ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm" id="flRec">Record answers</button></div>` : '';
  const body = n => n === 1 ? stat(`${c.seen} of ${c.n} checked · optional`) + tx('Check each sign yourselves before it goes to the client. Your answers stay internal.') + act(`<button class="btn sm" id="flChk">${c.seen ? 'Keep checking' : 'Start checking'}</button>`)
    : n === 2 ? (shared
      ? stat('Shared ' + esc(nzDate(r.sentAt))) + `<div class="fllk"><input class="fllt" readonly value="${esc(link)}" aria-label="Client link"><button class="btn sm ${copied ? 'okc' : 'pri'}" data-copylink>${copied ? '✓ Copied' : 'Copy link'}</button></div>` + tx('Send this link to the client. Anyone with it can review, and you get an email when someone sends their review.') + more('<button class="tlink" data-prevc>Preview as client</button>', recLink) + recRow
      : stat(rec ? 'Recorded by Daymark' : 'Not shared yet') + tx(`Locks in the ${nOf(rSigns(r).length, 'sign')} in this round and copies a link to send to the client.`) + act('<button class="btn sm pri" id="shareR">Share and copy link</button>') + more('<button class="tlink" data-prevc>Preview as client</button>', recLink) + recRow)
    : n === 3 ? (rv.length ? stat(`${nOf(rv.length, 'reviewer')} · ${sentN} sent`) + `<div class="flrv">${rv.map(p => `<div class="ckpp"><span class="nm"><b>${esc(p.name)}</b>${p.role ? `<small>${esc(p.role)}</small>` : ''}</span><span class="st" data-tip="${p.sentAt ? esc(p.name) + ' sent their answers on ' + esc(nzDate(p.sentAt)) : esc(p.name) + ' has checked ' + p.n + ' of ' + p.of + ' signs and hasn’t sent yet'}">${p.sentAt ? '<i class="okt"></i>Sent ' + esc(nzDate(p.sentAt)) : `<span class="mono">${p.n}/${p.of}</span> checked`}</span><button class="rvx" data-rvx="${p.pk}" data-tip="Remove ${esc(p.name)}’s answers from this round" aria-label="Remove ${esc(p.name)}’s answers">×</button>${rv.length > 1 ? `<button class="ldr${r.lead === p.pk ? ' on' : ''}" data-lead="${p.pk}" data-tip="${r.lead === p.pk ? esc(p.name) + ' has the final say. Click to take it off' : 'Give ' + esc(p.name) + ' the final say. When reviewers disagree, their answer counts'}">${r.lead === p.pk ? 'Final say' : 'Give final say'}</button>` : ''}</div>`).join('')}</div>` + (rv.length > 1 ? tx('When reviewers disagree, the person with final say wins.') : '')
      : stat(shared ? 'Waiting on the client' : 'Not shared yet') + tx(shared ? 'No one has started yet. Each reviewer adds their name when they open the link.' : 'Share the round first, in step 2.'))
    : n === 4 ? (nIn ? stat(`${nIn} to review`) + tx('Client answers only count once you’ve reviewed and locked them in. Go through each sign with feedback, one at a time.') + act(`<button class="btn sm pri" id="flFb">${C.walk === 'fb' ? 'Continue review' : 'Start review'} →</button>${easy > 1 ? `<button class="btn sm" id="flAll">Lock in all that agree (${easy})</button>` : ''}`) + more('<button class="tlink" data-box="sort">View all as a list</button>')
      : stat(clientIn ? 'All settled' : 'Nothing yet') + tx(clientIn ? 'All client feedback has been reviewed.' : 'Client feedback shows up here once reviewers start answering.'))
    : stat(chg ? nOf(chg, 'sign') + ' to change' : c.unseen ? c.unseen + ' not checked' : 'Everything checked') + tx(chg ? `Make the changes on the plan, then start the next round to check them again.` : c.unseen ? `${c.unseen} sign${c.unseen === 1 ? ' hasn’t' : 's haven’t'} been checked yet.` : 'Everything is checked.') + act(`${chg ? `<button class="btn sm" data-cf="chg">Show the ${chg === 1 ? 'sign' : 'signs'} to change</button>` : ''}<button class="btn sm${chg || c.wait ? '' : ' pri'}" id="flNext">Start the next round</button>`);
  return `<ol class="ckflow fl2">${[1, 2, 3, 4, 5].map(n => { const sv = st(n); return `<li class="${n === open ? 'open' : ''} ${sv}${n === cur ? ' now' : ''}"><button class="flh" data-flow="${n}" aria-expanded="${n === open}"><i>${sv === 'done' ? CHIP_T : n}</i><span class="t">${T[n]}</span><svg class="flcv" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>${n === open ? `<div class="flb">${body(n)}</div>` : ''}</li>`; }).join('')}</ol>
    <div class="flhist"><button class="tlink${C.box === 'hist' ? ' on' : ''}" data-box="hist">History of this round</button></div>`;
}
const TKVIA = [['portal', 'Client portal'], ['email', 'Email'], ['meeting', 'Meeting'], ['phone', 'Phone call'], ['pdf', 'Marked-up PDF'], ['check', 'Our own check']];
/* a question for the client on one question of one sign (Vic, Dec 24): only when Daymark asks one while marking TBC.
   An internal TBC on its own stays internal */
const askOf = (r, s, f) => [...S.comments.values()].find(x => x.ask === f && x.sign === s.id && x.round === r.id && !x.client && x.text);
/* the only thing from Daymark's internal review a client sees: a quiet heads-up where Daymark marked TBC. It doesn't answer for them (Vic, Dec 24) */
const wkAskLine = (r, s, f) => { const a = askOf(r, s, f); if (a) return `<p class="wtbc"><i></i><span><b>Daymark asks:</b> ${esc(a.text)}</span></p>`;
  return dmOwn(r, s.id)[f] === 'tbc' ? `<p class="wtbc"><i></i><span><b>Not confirmed yet.</b> ${f === 'loc' ? 'The position shown is indicative for now.' : 'The content shown is indicative for now.'}</span></p>` : ''; };
function tkAsk(r, s, f, k) {
  const a = askOf(r, s, f); const key = s.id + '|' + f;
  if (a && C.askEd !== key) return `<div class="tkask"><span class="tkaskt"><b>Asked the client:</b> ${esc(a.text)}</span><span class="tkaska"><button class="tlink" data-askedit="${f}">Edit</button><button class="tlink" data-askx="${f}">Remove</button></span></div>`;
  if (C.askEd === key) return `<div class="tkask open"><textarea class="fld" id="tkaskq" rows="2" placeholder="eg. Is the door to Changing staying where it is?">${esc(a ? a.text : '')}</textarea><div class="tkaskf"><button class="tlink" data-askno>Cancel</button><button class="btn sm pri" data-askgo="${f}">${a ? 'Save' : 'Ask'}</button></div></div>`;
  return k[f] === 'tbc' ? `<button class="tlink tkaskl" data-askedit="${f}">Ask the client about this</button>` : '';
}
function tkCard(r, s, o) {
  /* the spec check only starts once the client has approved the sign (Vic, Dec 22) */
  const spQ = !!o.t && STAT.indexOf(s.st || 'Draft') >= 1;
  if (C.tkSpec === undefined) { try { C.tkSpec = !!localStorage.getItem('wm-tkspec'); } catch (e) { C.tkSpec = false; } }
  const { t, a, k, d, coms, ev, sp, size, fld } = o; const o2 = ckOrder(r); const i = o2.findIndex(x => x.id === s.id), n = o2.length;
  const DW = { n: 'up', ne: 'up and right', e: 'right', se: 'down and right', s: 'down', sw: 'down and left', w: 'left', nw: 'up and left' };
  const gfx = [...dirsOf(s.dir).map(x => `<span class="wg"><i>${arr(x, 20)}</i><span>Arrow pointing ${DW[x]}</span></span>`), ...(s.gfx ? String(s.gfx).split(/\n|,\s*/).filter(Boolean).map(g => `<span class="wg"><i></i><span>${esc(g.trim())}</span></span>`) : [])];
  const cl = d.client; const ansT = f => k[f] === 'ok' ? 'Yes' : k[f] === 'chg' ? (f === 'loc' ? (d.pos && !d.posDone ? 'New position marked' : 'Needs to move') : 'Needs changes') : k[f] === 'tbc' ? 'TBC' : k[f] === 'skip' ? 'Skipped' : '—';
  const ccoms = coms.filter(x => x.client || x.src);
  /* each question shows what each client reviewer said, then Daymark's own answer underneath. Daymark answers whether it came
     through the portal or from a conversation (Vic, Dec 22) */
  const W = { ok: 'Yes', chg: 'No', tbc: 'TBC', skip: 'Skipped' }; const cv = (d.voices || []).filter(v => !v.team);
  /* one question at a time in the internal review (Vic, Dec 24): pills along the top, Previous and Next along the bottom */
  const TQS = [['loc', 'Location'], ...(s.nc ? [] : [['copy', 'Content']]), ...(spQ ? [['spec', 'Spec']] : [])];
  const TQ = C.tq && C.tq[0] === s.id && TQS.some(q => q[0] === C.tq[1]) ? C.tq[1] : (TQS.find(([q]) => !k[q]) || TQS[0])[0]; const TQi = TQS.findIndex(q => q[0] === TQ);
  /* what was said about this question last round (Vic, Dec 24) */
  const was = f => { const o = dmOwn(r, s.id); if (!o.was || !o.from) return ''; const rn = (S.rounds.get(o.from) || {}).name || 'Last round'; const dmW = o.was[f], clW = o.was['c' + f]; if (!dmW && !clW) return ''; const L = { ok: 'Yes', chg: 'No', tbc: 'TBC' };
    return `<p class="tkwas">${esc(rn)}: ${[dmW ? 'Daymark ' + (L[dmW] || dmW) : '', clW ? 'client ' + (L[clW] || clW) : ''].filter(Boolean).join(' · ')}</p>`; };
  const said = f => { const l = cv.filter(v => v[f]); return l.length ? `<ul class="tkcl">${l.map(v => `<li><span class="nm">${esc(v.name)}${v.role ? `<small>${esc(v.role)}</small>` : ''}</span><b class="cv ${v[f]}">${W[v[f]] || v[f]}</b><time>${v.at ? esc(nzDate(v.at)) : ''}</time></li>`).join('')}</ul>` : ''; };
  const sugOf = f => { const vals = [...new Set(cv.map(v => v[f]).filter(x => x === 'ok' || x === 'chg' || x === 'tbc'))]; return vals.length === 1 ? vals[0] : ''; };
  const seg = (f, opts) => { const sg = !k[f] && sugOf(f); const l = cv.filter(v => v[f]); return `<div class="tkyou">${C.walk === 'rec' ? 'Recording' + (C.via ? ' · ' + esc(((TKVIA.find(x => x[0] === C.via) || [])[1] || '').toLowerCase()) : '') : l.length ? 'Locking in' : f === 'spec' ? 'Internal only' : 'Internal review'}</div><div class="wseg${l.length ? '' : ' dmseg'}">${opts.map(([v, lb]) => `<button class="${k[f] === v ? 'on' : ''}${sg === v ? ' sug' : ''}" data-ck="${f}|${v}"${sg === v ? ` data-tip="${l.length > 1 ? 'Everyone' : esc(l[0].name)} said ${lb}. Click to lock it in"` : ''}>${k[f] === v ? '✓ ' : ''}${lb}</button>`).join('')}</div>`; };
  const moveP = k.loc === 'chg' ? (d.pos && !d.posDone ? `<div class="wfol"><p><b>${d.client ? 'The client marked' : 'Marked'} a new position.</b> It shows dashed on the plan.</p><div class="wfr wfr2"><button class="tlink" id="ckkeep">Keep it here</button><button class="wnx" id="ckmv">Move it there</button></div></div>` : `<div class="wfol"><p><b>Know where it should go?</b> Optional.</p><button class="wbtn2" id="cmv">Mark the new position on the plan</button></div>`) : '';
  const SLn = C.walk === 'fb' ? sortList(r) : []; const wpos = C.walk === 'fb' ? Math.max(0, SLn.findIndex(x => x.s.id === s.id)) + 1 : i + 1;
  const strip = C.walk ? `<div class="tkwalk"><span><b>${C.walk === 'fb' ? 'Reviewing client feedback' : C.walk === 'int' ? 'Internal review' : 'Recording ' + esc(((TKVIA.find(x => x[0] === C.via) || [])[1] || 'a conversation').toLowerCase())}</b>${C.walk === 'fb' ? (SLn.length ? ` · ${nOf(SLn.length, 'sign')} left` : ' · all done') : ` · ${i + 1} of ${n}`}</span><button class="tlink" id="tkwstop">Stop</button></div>` : '';
  return `<div class="in tcard">${strip}
    <div class="wtop"><span class="wprog"><b>Sign</b><sup>${i + 1}/${n}</sup></span><span class="wcount mono">${{ ok: 'Checked', chg: 'Needs a change', wait: 'To check' }[ckState(r, s)] || ''}</span><button class="x" id="cix" aria-label="Close" title="Close">×</button></div>
    <div class="wscroll"><div class="wbody">
    <div class="whd"><span class="wpill" style="--pc:${wkCol(s).c};--pt:${wkCol(s).t}">${s.icon && ICONS[s.icon] ? ico(s.icon, 20) : ''}${esc(code(s))}</span><div class="whdt"><h2 class="wname${String(s.what || '').length > 32 ? ' long' : ''}">${esc(s.what || (s.cadd ? 'New sign' : t ? t.name : 'Sign'))}${s.what && t ? `<small>${esc(t.name)}${a ? ' · ' + esc(a.name) : ''}</small>` : a ? `<small>${esc(a.name)}</small>` : ''}</h2><p class="wmeta">${esc(wkPlace(s))}</p><div class="wchips">${wkPhaseChip(s)}${s.f ? `<span class="wchip flag">⚑ Flagged<button class="wchx" id="ckunf" data-tip="Clear the flag on this sign" aria-label="Clear the flag">×</button></span>` : `<button class="wchip flagadd" id="ckflag" data-tip="Flag this sign and say what needs resolving">⚑ Flag</button>`}</div></div></div>
    ${signNote(r, s, true)}
    ${(() => { const q = ((d.voices || []).filter(v => !v.team && v.nn)).map(v => esc(v.name)); return q.length ? `<div class="wbx wbx-ask tknnq"><div class="wl2">From the client</div><p>${q.join(' and ')} ${q.length > 1 ? 'say' : 'says'} this sign isn’t needed.</p><div class="wfr"><button class="tlink" id="tknn2">Mark as not needed</button></div></div>` : ''; })()}
    ${s.cadd ? `<div class="wbx wbx-ask"><div class="wl2">Added ${s.cby === 'client' ? 'by the client' : 'in review'}</div><p>${s.t ? 'It has a sign type now.' : 'Give it a sign type on the plan.'}</p>${s.t ? '' : '<div class="wfr"><button class="tlink" id="ckty">Open it on the plan</button></div>'}</div>` : ''}

    ${C.tked === s.id || s.cadd ? `<div class="wbx ${s.nc ? 'wbx-gfx wfade' : 'wbx-says'}"><div class="wl2 tkncl"><span>This sign says</span><label class="nc"><input type="checkbox" id="tknc"${s.nc ? ' checked' : ''}>No copy required</label></div>${s.cadd ? fld('ckw', 'What is this sign?', s.what, 'eg. Pool entry') : ''}${s.nc ? '<p class="wnone">No wording required</p>' : fld('ckcp', s.copyB ? 'Side A' : '', s.copy, 'Type the copy line by line')}${s.copyB ? fld('ckcb', 'Side B', s.copyB, '') : ''}${s.tr || C.tro === s.id ? fld('cktr', esc(s.trLang ? 'Translation, ' + s.trLang : 'Translation'), s.tr, 'The translation, line by line') : ''}<div class="lab ccl">Graphics</div>${fld('ckgx', '', s.gfx, 'eg. Pool pictogram, logo')}<div class="lab ccl">Arrows${s.dir ? ' <button class="tlink mid" data-tkdir="">Clear</button>' : ''}</div><div class="tkarrp"><div class="compass2" role="group" aria-label="Arrows on the sign">${['nw', 'n', 'ne', 'w', '', 'e', 'sw', 's', 'se'].map(d => d ? `<button data-tkdir="${d}" class="${dirsOf(s.dir).includes(d) ? 'on' : ''}" aria-pressed="${dirsOf(s.dir).includes(d)}" aria-label="Arrow ${DW[d]}">${arr(d, 14)}</button>` : '<span class="cmid" aria-hidden="true"></span>').join('')}</div><p class="help">${s.dir ? dirsOf(s.dir).map(d => 'Arrow pointing ' + DW[d]).join(', ') + '.' : 'Pick any arrows that go on this sign.'}</p></div>
      ${!s.tr && C.tro !== s.id ? `<div class="ckopt">${!s.tr && C.tro !== s.id ? '<button class="tlink mid" id="cktro">+ Add a translation</button>' : ''}</div>` : ''}</div><div class="tkedx"><button class="tlink mid" id="tkedx">Done</button></div>` : wkSaysGfx(s, gfx).replace('<div class="wl2">This sign says</div>', '<div class="wl2 wl2e"><span>This sign says</span><button class="tlink mid tked" data-tip="Edit the wording and translation">Edit</button></div>').replace('<div class="wl2">Graphics</div>', '<div class="wl2 wl2e"><span>Graphics</span><button class="tlink mid tked" data-tip="Edit the graphics">Edit</button></div>')}
    <dl class="wdl2 tkq">${t ? '' : '<dt>Sign type</dt><dd><span class="fx">No sign type yet</span></dd>'}${s.h ? `<dt>Height</dt><dd>${esc(s.h)} mm AFFL</dd>` : hBySW(s) ? '<dt>Height</dt><dd>Set on site</dd>' : ''}${t ? `<dt>Faces</dt><dd>${esc((facesOf(s) || 'Single') + ' sided')}</dd>` : ''}${(s.qty || 1) > 1 ? `<dt>Quantity</dt><dd>${s.qty}</dd>` : ''}</dl>
    <div class="wbx wbx-photo" id="tkphz"><div class="wl2">Reference photo${s.photo ? '<span class="tkphx"><button class="tlink mid" id="tkphr">Replace</button><button class="tlink mid" id="tkphd">Remove</button></span>' : ''}</div>${s.photo ? `<img src="${blobUrl(s.photo)}" alt="Reference" id="tkph" data-tip="Click to see it bigger">` : `<button class="tkphadd" id="tkpha">Drop a photo here, or click to add one<small>For the team, the client and the sign writer</small></button>`}<input type="file" accept="image/*,.heic,.heif" id="tkphf" hidden></div>
    ${(() => { const img = (a && (a.mockup || a.art)) || (t && (t.mockup || t.art)); return img ? `<div class="wpic"><img src="${blobUrl(img)}" alt=""></div>` : ''; })()}
    <div class="wbx wbx-note wcv">${convo(r, s, true)}</div>
    <div class="wbx wbx-gfx"><div class="wl2">Size</div>${ev ? `<div class="cksz">${ev}</div>` : size ? `<p class="ro mono">${esc(sp[size])}</p>` : ''}</div>
    ${(() => { const rows = Object.entries(sp || {}).filter(([k2, v]) => v != null && String(v).trim() !== ''); const ov = typeof sOv === 'function' ? sOv(s) : {}; const op = C.tkSpec !== false && C.tkSpec;
      return t ? `<div class="wbx tkspec${op ? ' open' : ''}"><button class="tkspech" id="tkspec" aria-expanded="${!!op}"><span class="wl2">Specification</span><span class="n">${rows.length ? nOf(rows.length, 'item') : 'Not set yet'}</span>${CHEV}</button>${op ? (rows.length ? `<table class="tkst">${rows.map(([k2, v]) => `<tr${ov[k2] != null ? ' class="own"' : ''}><th>${esc(k2)}</th><td>${esc(v)}${ov[k2] != null ? '<i data-tip="Set on this sign, not the sign type">This sign</i>' : ''}</td></tr>`).join('')}</table>` : '<p class="na">No spec on this sign type yet.</p>') + `<div class="tkspf"><button class="tlink mid" id="tkspe" data-tip="Open this sign on the Plan page to edit its spec">Edit spec in Plan</button></div>` : ''}</div>` : ''; })()}
    <div class="tknn"><span>Sign no longer needed?</span><button class="tlink" id="tknn" data-tip="Takes it off the plan. It stays in this round’s history, where you can restore it">Mark as not needed</button></div>
    </div></div>
    ${C.walk ? `<div class="wdock tkdock">
<div class="wqline tkql">${TQS.map(([q, l]) => `<button class="${TQ === q ? 'on' : ''}${k[q] ? ' ans' : ''}" data-tq="${q}">${l}</button>`).join('')}</div><div class="wans wsteps2 tsteps">
      <div class="wst on${TQ === 'loc' ? ' qon' : ''}" data-tqs="loc"><div class="wsth"><b>1/${(s.nc ? 1 : 2) + (spQ ? 1 : 0)}</b><span>Location correct?</span></div><div class="wstb">${was('loc')}${said('loc')}${seg('loc', [['ok', 'Yes'], ['chg', 'No'], ['tbc', 'TBC']])}${tkAsk(r, s, 'loc', k)}${moveP}</div></div>
      ${s.nc ? '' : `<div class="wst on${TQ === 'copy' ? ' qon' : ''}" data-tqs="copy"><div class="wsth"><b>2/${spQ ? 3 : 2}</b><span>Content correct?</span></div><div class="wstb">${was('copy')}${said('copy')}${seg('copy', [['ok', 'Yes'], ['chg', 'No'], ['tbc', 'TBC']])}${tkAsk(r, s, 'copy', k)}</div></div>`}${spQ ? `<div class="wst on tkspq${TQ === 'spec' ? ' qon' : ''}" data-tqs="spec"><div class="wsth"><b>${s.nc ? 2 : 3}/${s.nc ? 2 : 3}</b><span>Spec correct?</span></div><div class="wstb">${seg('spec', [['ok', 'Yes'], ['chg', 'No'], ['tbc', 'TBC']])}</div></div>` : ''}${k.loc || (!s.nc && k.copy) || k.spec || byOldClient(r, s) ? `<div class="tkclr">${k.loc || (!s.nc && k.copy) || k.spec ? `<label class="tkvia" data-tip="Optional. Where this answer came from, eg. a meeting. It shows in the round’s history"><span>Source</span><select id="tkvia"><option value="">Not noted</option>${TKVIA.map(([v, l]) => `<option value="${v}"${dmOwn(r, s.id).via === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : '<span></span>'}<button class="tlink" id="tkclr" data-tip="Take back Daymark’s answers on this sign. Its status goes back to what it was before this round">Clear answers</button></div>` : ''}
    </div>
    <div class="wnav tkqnav">${TQi > 0 ? `<button class="tlink mid" data-tq="${TQS[TQi - 1][0]}">← Previous</button>` : `<button class="tlink mid" id="tkprev"${i <= 0 ? ' disabled' : ''}>← Previous</button>`}${TQi < TQS.length - 1 ? `<button class="wnext" data-tq="${TQS[TQi + 1][0]}">Next →</button>` : `<button class="wnext" id="tknext">${C.walk === 'fb' ? 'Next with feedback →' : i < n - 1 ? 'Next sign →' : 'Finish'}</button>`}</div></div>` : ''}</div>`;
}
function tkBind(r, s) { setTimeout(() => {
  { const b = $('#insp #cix'); if (b) b.onclick = () => { C.sel = null; C.walk = null; render(); }; } /* the X closes the card (Vic, Dec 24) */
  $$('[data-tq]').forEach(b => b.onclick = () => { C.tq = [s.id, b.dataset.tq]; render(); });
  { const b = $('#ckflag'); if (b) b.onclick = () => { patchSign(s.id, { f: 1 }, 'Flagged'); C.cvEd = 'nt:' + s.id; try { localStorage.removeItem('wm-cvfold'); } catch (e) { } render(); setTimeout(() => { const x = $('#cvE'); if (x) { x.placeholder = 'What needs resolving? eg. Check height with architect'; x.focus(); } }, 60); }; }
  { const b = $('#tknc'); if (b) b.onchange = () => { patchSign(s.id, { nc: b.checked ? 1 : 0 }, b.checked ? 'No copy required' : 'Copy required'); render(); }; }
  { const dk = $('#insp .tkdock'); if (dk) { const h = dk.offsetHeight; if (Math.abs(h - (C.tkDockH || 0)) > 8) { C.tkDockH = h; C.pv.inset = { ...C.pv.inset, b: Math.min(h + 40, Math.max(68, (C.pv.H || innerHeight) - (C.pv.inset.t || 0) - 260)) }; } } }
  $$('[data-askedit]').forEach(b => b.onclick = () => { C.askEd = s.id + '|' + b.dataset.askedit; render(); setTimeout(() => { const t = $('#tkaskq'); if (t) { t.focus(); t.onkeydown = e => e.stopPropagation(); } }, 30); });
  $$('[data-askno]').forEach(b => b.onclick = () => { C.askEd = null; render(); });
  $$('[data-askx]').forEach(b => b.onclick = () => { const a = askOf(r, s, b.dataset.askx); if (a) delDoc('comments', a.id); render(); toast('Question removed.'); });
  $$('[data-askgo]').forEach(b => b.onclick = () => { const f = b.dataset.askgo, t = ($('#tkaskq') || {}).value || ''; if (!t.trim()) { $('#tkaskq').focus(); return; } const a = askOf(r, s, f); if (a) patch('comments', a.id, { text: t.trim(), edited: now() }); else addComment({ round: r.id, sign: s.id, ask: f, text: t.trim() }); C.askEd = null; render(); toast('The client will see this on the ' + (f === 'loc' ? 'location' : 'content') + ' question.'); }); const o2 = ckOrder(r); const i = o2.findIndex(x => x.id === s.id); const p = $('#tkprev'), n = $('#tknext');
  if (p) p.onclick = () => ckGo(o2[i - 1]);
  /* going through feedback: Next goes to the next sign with client input still to settle (Vic, Dec 22) */
  if (n) n.onclick = () => { if (C.walk === 'fb') { const L = sortList(S.rounds.get(r.id) || r).map(x => x.s); const j = o2.findIndex(x => x.id === s.id); const nx = L.find(x => o2.findIndex(y => y.id === x.id) > j) || L.find(x => x.id !== s.id); if (!nx) { C.walk = null; toast('All client feedback reviewed.'); } ckGo(nx || null); return; } if (!o2[i + 1]) C.walk = null; ckGo(o2[i + 1] || null); };
  const ws = $('#tkwstop'); if (ws) ws.onclick = () => { C.walk = null; render(); }; }, 0); }

/* the wording and graphics cards. No wording required? Then the graphics lead and the wording card fades back (Vic, Dec 22) */
function wkSaysGfx(s, gfx) {
  const br = t => esc(t).replace(/\n/g, '<br>');
  const gl = cls => gfx.length ? `<div class="wgfx3 ${cls}">${gfx.join('')}</div>` : '';
  /* both cards the same size and weight, whatever's in them (Vic, Dec 22) */
  return `<div class="wbx wbx-says"><div class="wl2">This sign says</div>${s.nc ? '<p class="wsays2 wnc" aria-label="No text">–</p><p class="wncap">No text required on this sign</p>' : `<p class="wsays2">${s.copy ? br(s.copy) : 'Text to come'}</p>`}${!s.nc && s.copyB ? `<div class="wl2 wl2b">Other side</div><p class="wsays2">${br(s.copyB)}</p>` : ''}${!s.nc && s.tr ? `<div class="wl2 wl2b">${esc(s.trLang || 'Translation')}</div><p class="wsays2">${br(s.tr)}</p>` : ''}${s.nc || s.tr ? '' : C.trAdd === s.id ? `<div class="wtrf"><input class="fld" id="wtrl" placeholder="Language, eg. Te reo Māori"><textarea class="fld" id="wtrt" rows="2" placeholder="The translation, line by line"></textarea><div class="wfr wfr2"><button class="tlink" id="wtrx">Cancel</button><button class="wnx" id="wtrs">Add translation</button></div></div>` : '<button class="tlink wtra" id="wtra">+ Add a translation</button>'}</div>
    <div class="wbx wbx-says wgfxb"><div class="wl2">Graphics</div>${gl('big') || `<p class="wsays2">${s.nc ? 'Graphics to come' : 'No graphics'}</p>`}</div>`;
}

/* + Translation on the wording card, for Daymark and the client. Not on signs with no wording (Vic, Dec 22) */
function bindTrAdd(el, s) {
  const a = el.querySelector('#wtra'); if (a) a.onclick = () => { C.trAdd = s.id; render(); setTimeout(() => { const i = document.querySelector('#wtrl'); if (i) i.focus(); }, 40); };
  const x = el.querySelector('#wtrx'); if (x) x.onclick = () => { C.trAdd = null; render(); };
  const v = el.querySelector('#wtrs'); if (v) v.onclick = () => { const t = el.querySelector('#wtrt').value.trim(), l = el.querySelector('#wtrl').value.trim(); if (!t) return el.querySelector('#wtrt').focus(); patchSign(s.id, { tr: t, trLang: l }, 'Translation added' + (S.client ? ' by the client' : '') + (l ? ' (' + l + ')' : '')); C.trAdd = null; toast('Translation added.', S.client ? null : () => undo()); render(); };
}
/* every sign as a list, beside the plan (Vic, Dec 22) */
function wkAll(r, list) {
  const c = ckCounts(r); const groups = []; for (const x of list) { const key = wkPlace(x); let g = groups.find(q => q.k === key); if (!g) groups.push(g = { k: key, l: [] }); g.l.push(x); }
  const bd = x => { const q = ckState(r, x); return q === 'ok' ? '<i class="wbd ok">' + CHIP_T + '</i>' : q === 'chg' ? '<i class="wbd chg">!</i>' : wkUnsure(r, x) ? '<i class="wbd tbc">?</i>' : '<i class="wbd wt"></i>'; };
  return `<div class="wtop"><span class="wprog"><b>All signs</b><sup>${list.length}</sup></span><span class="wcount mono">${c.seen} done</span><button class="x" id="wx" aria-label="Close" title="Back to the start">×</button></div>${wkViewTabs()}
    <div class="wbar"><i class="ok" style="flex:${c.ok}"></i><i class="ch" style="flex:${c.chg}"></i><i style="flex:${c.wait}"></i></div>
    <div class="wscroll"><div class="wall2">${groups.map(g => `<div class="wlg">${esc(g.k)}<span>${g.l.filter(x => ckSeen(r, x)).length}/${g.l.length}</span></div>${g.l.map(x => `<button class="wli2" data-wgo="${x.id}"><span class="wpill xs" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span><span class="wln"><b>${esc(wkName(x))}</b><small>${x.nc ? 'No wording required' : x.copy ? esc(String(x.copy).replace(/\n+/g, ' / ')) : 'Text to come'}</small></span>${bd(x)}</button>`).join('')}`).join('')}</div></div>
    <div class="wnav"><button class="wnx" id="wtgo2">${c.seen ? 'Carry on' : 'Start with the first'} →</button><button class="tlink mid" id="wtend2">Finish</button></div>`;
}
/* phases for the client: which phase a sign is in, and a timeline of every phase (Vic, Dec 22) */
const wkHasPh = () => typeof phases === 'function';
function wkPhaseLine(s) {
  if (!wkHasPh() || s.cadd) return '';
  const p = phases().find(x => x.id === phOf(s)); if (!p) return '';
  return `<span class="wmph"> · ${esc(p.name)}${p.due ? ', install by ' + esc(nzDate(p.due)) : ''}</span>`;
}
/* the sign card's phase, as its own chip: click it to see that phase (Vic, Dec 22) */
function wkPhaseChip(s) {
  if (!wkHasPh() || s.cadd) return '';
  const p = phases().find(x => x.id === phOf(s)); if (!p) return '';
  /* the client gets the same quiet pill, back at the top of the card (Vic, Dec 23); it opens "when is this sign needed?" */
  if (S.client) return `<button class="wchip ph" data-phask="${p.id}" data-phsign="${s.id}" title="When this sign goes in"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2.5 4.5h5M5.5 8h5M9 11.5h4.5"/></svg>${esc(wkPhLabel(p))}<span>${p.due ? 'Installed by ' + esc(nzDate(p.due)) : 'Date to come'}</span></button><button class="wphsl" data-phask="${p.id}" data-phsign="${s.id}">Needed sooner or later?</button>`;
  return `<button class="wchip ph" data-gophase="${p.id}" title="See this phase"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2.5 4.5h5M5.5 8h5M9 11.5h4.5"/></svg>${esc(phNum(p.id))}<span>${p.due ? 'Install by ' + esc(nzDate(p.due)) : 'Date to come'}</span></button>`;
}
/* the client's view of a sign's phase (Vic, Dec 23): its own box on the card, saying which phase, what that phase is,
   when it's installed and opens, with one clear button to ask for it sooner or later */
function wkPhDesc(p) {
  if (p.desc && p.desc.trim()) return p.desc.trim();
  const inIt = [...new Set([...S.signs.values()].filter(x => x.t && !x.del && !x.cadd && phOf(x) === p.id).map(x => x.t))].map(typeOf).filter(Boolean).map(t => pluralName(t.name));
  return inIt.length ? 'Includes ' + (inIt.length > 1 ? inIt.slice(0, -1).join(', ') + ' and ' + inIt[inIt.length - 1] : inIt[0]) + ' signs.' : '';
}
function wkPhLabel(p) {
  const L = phases(), k = L.findIndex(x => x.id === p.id), ord = ordPh(k + 1); if (p.name && p.name.trim().toLowerCase() !== ord.toLowerCase()) return ord + ': ' + p.name;
  const inIt = [...new Set([...S.signs.values()].filter(x => x.t && !x.del && !x.cadd && phOf(x) === p.id).map(x => x.t))].map(typeOf).filter(Boolean).map(t => pluralName(t.name));
  return inIt.length ? ord + ': ' + inIt.slice(0, 2).join(', ') + (inIt.length > 2 ? ' and more' : '') : ord;
}
function wkPhaseBox(s) {
  return ''; /* replaced by the pill at the top of the card (Vic, Dec 23) */
  if (!wkHasPh() || s.cadd) return '';
  const p = phases().find(x => x.id === phOf(s)); if (!p) return '';
  const dates = [p.due ? 'Installed by ' + nzDate(p.due) : 'Install date to come', p.open ? 'Opens ' + nzDate(p.open) : ''].filter(Boolean).join(' · ');
  /* order, then name, then a small description, so "1st phase" always comes with what it is (Vic, Dec 23).
     If the phase has no name of its own, what's in it says what it is */
  const L = phases(), k = L.findIndex(x => x.id === p.id), ord = ordPh(k + 1); const own = p.name && p.name.trim().toLowerCase() !== ord.toLowerCase();
  const inIt = [...new Set([...S.signs.values()].filter(x => x.t && !x.del && !x.cadd && phOf(x) === p.id).map(x => x.t))].map(typeOf).filter(Boolean).map(t => pluralName(t.name));
  const name = own ? p.name : inIt.length ? inIt.slice(0, 3).join(', ') + (inIt.length > 3 ? ' and more' : '') : 'Name to come';
  return `<div class="wbx wphbox"><div class="wl2">${esc(ord)}</div><p class="wphn">${esc(name)}</p>${p.desc ? `<p class="wphd">${esc(p.desc)}</p>` : ''}<p class="wphdt">${esc(dates)}</p>
    <button class="wbtn sm wphb2" data-phask="${p.id}" data-phsign="${s.id}">Needed sooner or later?</button></div>`;
}
const wkViewTabs = () => wkHasPh() ? `<div class="wvtabs" role="tablist"><button role="tab" data-wall="" aria-selected="${C.wall !== 'ph'}">All signs</button><button role="tab" data-wall="ph" aria-selected="${C.wall === 'ph'}">Phases and dates</button></div>` : '';
function wkPhStage(p, l) {
  if (l.length && l.every(x => x.st === 'Complete')) return ['done', 'Installed'];
  if (p.issued || l.some(x => x.st === 'Issued' || x.st === 'Complete')) return ['make', 'Being made'];
  return ['plan', 'Being planned'];
}
/* Phases for the client (Vic, Dec 22, take 2): one phase open at a time. It says what's in it in words (sign types and
   how many), where it's up to in production with dates, and the plan dims every sign that isn't in it. */
function wkPhases(r, list) {
  const pj = proj();
  const all = [...new Map([...list.filter(x => !x.cadd && !x.del), ...[...S.signs.values()].filter(x => x.t && !x.cadd && !x.del)].map(x => [x.id, x])).values()]; /* deleted signs don't count (Vic, Dec 24) */
  const L = phases().map(p => ({ p, l: all.filter(x => phOf(x) === p.id) })); /* every phase, even one with no signs yet (Vic, Dec 24) */
  /* opens the first unfinished phase the first time; after that every phase can be closed, the first included */
  /* every phase starts closed; the client opens the one they want (Vic, Dec 23) */
  if (C.phx === undefined || (C.phx && !L.some(g => g.p.id === C.phx))) C.phx = null;
  const st = pj.statusOn !== false && pj.status ? `<div class="wbx wbx-note wphnote"><div class="wl2">Where we’re up to${pj.statusAt ? ` <span>${esc(fmtDateY(pj.statusAt))}</span>` : ''}</div><p>${esc(pj.status)}</p></div>` : '';
  const rank = x => Math.max(0, STAT.indexOf(x.st || 'Draft'));
  const body = (p, l) => {
    const n = l.length, ap = l.filter(x => rank(x) >= 1).length, aw = l.filter(x => rank(x) >= 2).length, inst = l.filter(x => rank(x) >= 4).length;
    const tys = [...new Set(l.map(x => x.t).filter(Boolean))];
    const iss = typeof tprod === 'function' ? tys.map(t => tprod(typeOf(t), p.id).issued).filter(v => typeof v === 'number') : [];
    const issued = p.issued || (iss.length ? Math.min(...iss) : 0), allIss = tys.length && iss.length === tys.length;
    const step = (done, part, label, sub) => `<li class="${done ? 'ok' : part ? 'part' : ''}"><i>${done ? CHIP_T : ''}</i><b>${label}</b><span>${sub}</span></li>`;
    const cnt = k => k === n ? 'All signs' : k ? `${k} of ${n}` : 'Not yet';
    const d4 = inst === n, d3 = d4 || !!allIss || !!p.issued, d2 = d3 || aw === n, d1 = d2 || ap === n; /* a later step done means the earlier ones are too */
    const steps = `<ol class="wpst">${step(d1, ap, 'Signed off', d1 ? 'All signs' : cnt(ap))}${step(d2, aw, 'Artwork ready', d2 ? 'All signs' : cnt(aw))}${step(d3, issued, 'With the sign writer', issued ? 'From ' + esc(nzDate(issued)) : d3 ? 'Done' : 'Not yet')}${step(d4, inst, 'Installed', d4 ? 'All signs' : inst ? cnt(inst) : p.due ? 'By ' + esc(nzDate(p.due)) : 'Date to come')}</ol>`;
    const groups = tys.map(t => ({ t: typeOf(t), l: l.filter(x => x.t === t) })).filter(g => g.t).sort((a, b) => b.l.length - a.l.length || a.t.letter.localeCompare(b.t.letter));
    const other = l.filter(x => !x.t || !typeOf(x.t)).length;
    /* each type opens to list its signs: code, what it is, where, and how far along (Vic, Dec 22) */
    const inR = new Set(list.map(x => x.id));
    const stOf = x => { const k = rank(x); return k >= 4 ? ['ok', 'Installed'] : k >= 3 ? ['mk', 'Being made'] : k >= 2 ? ['aw', 'Artwork ready'] : k >= 1 ? ['so', 'Signed off'] : ['', 'In design']; };
    const sRow = x => { const c = wkCol(x), [k, lab] = stOf(x); return `<li class="wpsr${C.hover === x.id ? ' on' : ''}" data-phs="${x.id}" title="Show it on the plan"><span class="wpill xs" style="--pc:${c.c};--pt:${c.t}">${esc(code(x))}</span><span class="wpsn"><b>${x.what ? esc(x.what) : x.nc ? 'No wording' : x.copy ? esc(String(x.copy).replace(/\n+/g, ' / ')) : 'Text to come'}</b><small>${esc(wkPlace(x))}</small></span><span class="wpss ${k}">${lab}</span></li>`; };
    const grp = (key, pill, name, l) => { const op = C.phty && C.phty.has(p.id + '|' + key); return `<li class="wptg${op ? ' open' : ''}"><button class="wptr" data-phty="${p.id}|${key}" aria-expanded="${op}">${pill}<span class="wptn">${name}</span><span class="wptc mono">${l.length}</span><svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>${op ? `<ul class="wpsl">${l.slice().sort(byCode).map(sRow).join('')}</ul>` : ''}</li>`; };
    const rows = groups.map(g => { const c = wkCol(g.l[0]); return grp(g.t.letter, `<span class="wpill xs" style="--pc:${c.c};--pt:${c.t}">${esc(g.t.letter)}</span>`, esc(g.t.name || 'Sign'), g.l); }).join('') + (other ? grp('_', '<span class="wpill xs">–</span>', 'Other signs', l.filter(x => !x.t || !typeOf(x.t))) : '');
    return `${steps}<div class="wl2 wpwh">What’s in it</div><ul class="wpty">${rows}</ul><p class="wphint">Signs in other phases are faded on the plan. Click a sign to find it.</p>${S.client ? `<div class="wphask"><div><b>Something in the wrong phase?</b><span>See every area and drag signs into the phase they should be in.</span></div><button class="wbtn sm" data-phask="${p.id}">Arrange the phases</button></div>` : ''}`;
  };
  return `<div class="wtop"><span class="wprog"><b>Phases</b><sup>${L.length}</sup></span><span class="wcount mono">${all.length} signs</span><button class="x" id="wx" aria-label="Close" title="Back to the start">×</button></div>${wkViewTabs()}
    <div class="wscroll"><div class="wph">${st}
      ${L.map(({ p, l }, i) => { const [k, lab] = wkPhStage(p, l); const op = p.id === C.phx; return `<section class="wpc${op ? ' open' : ''}">
        <button class="wpch" data-phx="${p.id}" aria-expanded="${op}" title="${op ? 'Close' : 'Open'} this phase"><span class="wpnm"><b>${esc(wkPhLabel(p))}</b><small>${l.length} sign${l.length === 1 ? '' : 's'} · ${p.due ? 'install by ' + esc(nzDate(p.due)) : 'date to come'}</small>${wkPhDesc(p) ? `<em class="wpdesc">${esc(wkPhDesc(p))}</em>` : ''}</span><span class="wpr"><span class="wtlb ${k}">${lab}</span><svg class="wpcv" viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></span></button>
        ${op ? `<div class="wpcb">${body(p, l)}</div>` : ''}</section>`; }).join('')}
    </div></div>
    <div class="wnav"><button class="wnx" id="wtgo2">${ckCounts(r).ok + ckCounts(r).chg ? 'Carry on' : 'Start with the first'} →</button><button class="tlink mid" id="wtend2">Finish</button></div>`;
}
function wkBindAll(r, list) {
  $$('[data-wgo]', $('#wcard')).forEach(b => { b.onclick = () => wkGo(S.signs.get(b.dataset.wgo)); b.onmouseenter = () => { C.hover = b.dataset.wgo; const s = S.signs.get(b.dataset.wgo); if (s && s.plan !== C.plan) { C.wkTab = s.plan; } C.pv && C.pv.draw(); }; });
  $$('[data-wall]', $('#wcard')).forEach(b => b.onclick = () => { C.wall = b.dataset.wall || null; C.phPin = C.hover = null; render(); });
  $$('[data-phty]', $('#wcard')).forEach(b => b.onclick = () => { C.phty = C.phty || new Set(); const k = b.dataset.phty; C.phty.has(k) ? C.phty.delete(k) : C.phty.add(k); const y = ($('#wcard .wscroll') || {}).scrollTop || 0; render(); const sc = $('#wcard .wscroll'); if (sc) sc.scrollTop = y; });
  /* click a sign in a phase to see it on the plan; hover outlines it (Vic, Dec 22) */
  $$('[data-phs]', $('#wcard')).forEach(li => { li.onmouseenter = () => { if (!C.phPin) { C.hover = li.dataset.phs; C.pv && C.pv.draw(); } }; li.onmouseleave = () => { if (!C.phPin) { C.hover = null; C.pv && C.pv.draw(); } };
    li.onclick = () => { const x = S.signs.get(li.dataset.phs); if (!x) return; C.phPin = C.hover = x.id; const go = () => wkZoomTo(x);
      if (x.plan !== C.plan) { C.wkTab = x.plan; const y = ($('#wcard .wscroll') || {}).scrollTop || 0; render(); const sc = $('#wcard .wscroll'); if (sc) sc.scrollTop = y; setTimeout(go, 80); } else { $$('.wpsr.on', $('#wcard')).forEach(e => e.classList.remove('on')); li.classList.add('on'); C.pv && C.pv.draw(); go(); } }; });
  $$('[data-phx]', $('#wcard')).forEach(b => b.onclick = () => { const id = b.dataset.phx; C.phx = C.phx === id ? null : id; C.phPin = C.hover = null;
    /* show a floor that has signs in this phase */
    if (C.phx) { const here = [...S.signs.values()].some(x => x.plan === C.plan && phOf(x) === C.phx); if (!here) { const s1 = [...S.signs.values()].find(x => x.t && phOf(x) === C.phx && x.plan); if (s1) C.wkTab = s1.plan; } }
    render(); });
  const x = $('#wx'); if (x) x.onclick = () => { C.wmode = 'start'; render(); };
  const g = $('#wtgo2'); if (g) g.onclick = () => wkGo(list.find(s => ckState(r, s) === 'wait') || list[0]);
  const e = $('#wtend2'); if (e) e.onclick = () => { C.wmode = 'end'; render(); };
}

/* ---------- first-time tour: four short steps, shown once per project (Vic, Dec 22) ---------- */
function wkTour(i) {
  const done = () => { C.tourOn = false; try { localStorage.setItem('wm-tour-' + S.pid, '1'); } catch (e) { } const t = $('#wtour'); if (t) t.remove(); };
  if (C.wmode !== 'sign') return done();
  const s = S.signs.get(C.sel); const st = $('#stage');
  const pinRect = () => { if (!s || !C.pv || !st) return null; const b = st.getBoundingClientRect(); const x = b.left + C.pv.sx(s.x), y = b.top + C.pv.sy(s.y); return { left: x - 46, top: y - 74, width: 92, height: 92 }; };
  const steps = [
    [pinRect, 'This is where the sign goes', 'The sign sits at the small dot the marker points to, not where the code label is. Drag the plan to look around, scroll to zoom.'],
    [() => { const e = $('.wcard .wbody'); return e && e.getBoundingClientRect(); }, 'This is the sign', 'What it says, and any graphics. If it’s flagged, Daymark’s question is at the top.'],
    [() => { const e = $('.wsteps2'); return e && e.getBoundingClientRect(); }, 'Answer three questions', 'Is the location correct? Is the content correct? Anything else? Not sure yet? Pick TBC. You can skip any question, or come back later.'],
    [() => { const e = $('#wmbtn'); return e && e.getBoundingClientRect(); }, 'Lost? Look for the beacon', 'It’s here to guide you, wherever you are. Add a sign we’ve missed, see every sign, check the phases and dates, take this tour again, or finish and send.']];
  const [rf, h, t] = steps[i]; const r = rf(); if (!r) return i < steps.length - 1 ? wkTour(i + 1) : done();
  C.tourOn = true; let el = $('#wtour'); if (!el) { el = document.createElement('div'); el.id = 'wtour'; document.body.appendChild(el); }
  const pad = 6, R = { l: r.left - pad, t: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
  const right = R.l + R.w / 2 > innerWidth / 2; const bw = 300;
  const bx = right ? Math.max(12, R.l - bw - 18) : Math.min(innerWidth - bw - 12, R.l + R.w + 18); const by = Math.max(60, Math.min(innerHeight - 220, R.t));
  el.innerHTML = `<div class="wtring" style="left:${R.l}px;top:${R.t}px;width:${R.w}px;height:${R.h}px"></div>
    <div class="wtbub" style="left:${bx}px;top:${by}px;width:${bw}px"><div class="wmbh">Step ${i + 1} of ${steps.length}</div><p><b>${h}</b><br>${t}</p>
    <div class="wfr wfr2"><button class="tlink" id="wtskip">${i < steps.length - 1 ? 'Skip the tour' : ''}</button><button class="wnx" id="wtnext">${i < steps.length - 1 ? 'Next →' : 'Got it'}</button></div></div>`;
  $('#wtnext').onclick = () => i < steps.length - 1 ? wkTour(i + 1) : done();
  const sk = $('#wtskip'); if (sk) sk.onclick = done;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#wtour')) { C.tourOn = false; try { localStorage.setItem('wm-tour-' + S.pid, '1'); } catch (x) { } $('#wtour').remove(); } });




/* ---------- clients suggest phase changes (Vic, Dec 23) ----------
   Not part of the review: from any phase, or "Needed sooner or later?" on a sign card, the client picks signs and the
   phase they should be in, or a date it's needed by, with a note. It comes to Daymark as a suggestion; nothing moves
   until the team says so */
function wkPhaseAsk(phId, signId) {
  const r = clientRound(); const L = phases(); const from = L.find(p => p.id === phId); if (!r || !from) return;
  const all = [...S.signs.values()].filter(x => x.t && !x.del && !x.cadd && phOf(x) === phId).sort(byCode);
  const st = { sel: new Set(signId ? [signId] : []), to: (L.find(p => p.id !== phId) || {}).id || '', need: '', note: '' };
  const { el, close } = modal('', { wide: true }); el.classList.add('wphm');
  const draw = () => {
    const grp = [...new Set(all.map(x => x.t))].map(t => ({ t: typeOf(t), l: all.filter(x => x.t === t) }));
    el.innerHTML = `<button class="mx" data-close aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button>
      <h2>Suggest a change to ${esc(phNum(phId))}</h2><p class="wphml">Tick any signs that should be in a different phase and choose where they should go. Or just tell us when this needs to be done by. Daymark will look at it and come back to you.</p>
      <div class="wphmg"><div class="wphmc"><div class="w2l">Signs in this phase</div><div class="wphms">${grp.map(g => `<div class="wphmt">${g.t ? tpillOf(g.t) : ''}<b>${esc(g.t ? pluralName(g.t.name) : 'Other signs')}</b><button class="tlink mid" data-phall="${g.t ? g.t.letter : ''}">${g.l.every(x => st.sel.has(x.id)) ? 'Untick all' : 'Tick all'}</button></div>${g.l.map(x => `<label class="wphmr${st.sel.has(x.id) ? ' on' : ''}"><input type="checkbox" data-phs="${x.id}"${st.sel.has(x.id) ? ' checked' : ''}><span class="wpill xs" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span><span class="nm">${esc(x.what || (x.copy ? String(x.copy).split('\n')[0] : 'Sign'))}</span><small>${esc(wkPlace(x))}</small></label>`).join('')}`).join('') || '<p class="mid">No signs in this phase.</p>'}</div></div>
      <div class="wphmc wphmf"><label><span class="w2l">${st.sel.size ? `Move ${st.sel.size === 1 ? 'it' : 'them'} to` : 'Move ticked signs to'}</span><select class="fld" id="phto">${L.filter(p => p.id !== phId).map(p => `<option value="${p.id}"${p.id === st.to ? ' selected' : ''}>${esc(phNum(p.id))}</option>`).join('')}<option value=""${!st.to ? ' selected' : ''}>Leave them where they are</option></select></label>
        <label><span class="w2l">Needed by <i>optional</i></span><input class="fld" type="date" id="phneed" value="${esc(st.need)}"></label>
        <label><span class="w2l">Anything else <i>optional</i></span><textarea class="fld" id="phnote" rows="3" placeholder="eg. The changing village signs need to be up before the soft opening">${esc(st.note)}</textarea></label>
        <p class="wpherr" id="pherr" aria-live="polite"></p>
        <div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri" id="phgo">Send to Daymark</button></div></div></div>`;
    $$('[data-phs]', el).forEach(i => i.onchange = () => { i.checked ? st.sel.add(i.dataset.phs) : st.sel.delete(i.dataset.phs); keep(); draw(); });
    $$('[data-phall]', el).forEach(b => b.onclick = e => { e.preventDefault(); const l = all.filter(x => (x.t || '') === b.dataset.phall); const on = !l.every(x => st.sel.has(x.id)); l.forEach(x => on ? st.sel.add(x.id) : st.sel.delete(x.id)); keep(); draw(); });
    const keep = () => { const a = $('#phto', el), b = $('#phneed', el), c = $('#phnote', el); if (a) st.to = a.value; if (b) st.need = b.value; if (c) st.note = c.value; };
    ['#phto', '#phneed', '#phnote'].forEach(q => { const x = $(q, el); if (x) { x.oninput = keep; x.onchange = keep; x.onkeydown = e => e.stopPropagation(); } });
    $('#phgo', el).onclick = () => { keep(); const moving = st.sel.size && st.to;
      if (!moving && !st.need && !st.note.trim()) { $('#pherr', el).textContent = 'Tick a sign and choose a phase, add a date, or write a note first.'; return; }
      const ids = moving ? [...st.sel] : []; const codes = ids.map(id => code(S.signs.get(id))).join(', ');
      const text = [moving ? `Move ${codes} from ${phNum(phId)} to ${phNum(st.to)}.` : '', st.need ? `Needed by ${nzDate(st.need)}.` : '', st.note.trim()].filter(Boolean).join(' ');
      addComment({ round: r.id, kind: 'ph', ph: phId, to: moving ? st.to : '', ids, need: st.need || '', text });
      close(); toast('Sent to Daymark. They’ll look at it and come back to you.'); render(); };
  };
  draw();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-phask]'); if (!b || !S.client) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.phsign) wkPhaseSign(b.dataset.phsign); else wkPhaseArrange(b.dataset.phask); }, true);

const wkX = '<button class="mx" data-close aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button>';
const wkPhTitle = p => { const L = phases(), k = L.findIndex(x => x.id === p.id), ord = ordPh(k + 1); return { ord, name: p.name && p.name.trim().toLowerCase() !== ord.toLowerCase() ? p.name : '' }; };
const wkSignName = x => x.what || (typeOf(x.t) || {}).name || (x.copy ? String(x.copy).split('\n')[0] : 'Sign'); /* the sign type before its wording, so it doesn't repeat the place (Vic, Dec 24) */
const wkSendPh = (ids, from, to, need, note) => { const r = clientRound(); if (!r) return; const codes = ids.map(id => code(S.signs.get(id))).join(', ');
  const text = [to ? `Move ${codes} from ${phNum(from)} to ${phNum(to)}.` : ids.length ? `${codes}:` : '', need ? `Needed by ${nzDate(need)}.` : '', (note || '').trim()].filter(Boolean).join(' ');
  addComment({ round: r.id, kind: 'ph', ph: from, to: to || '', ids, need: need || '', text }); };

/* one sign, from "Needed sooner or later?" (Vic, Dec 23): which phase should it be in, or when is it needed by, or a note.
   It reaches Daymark as phasing feedback for that sign */
function wkPhaseSign(sid) {
  const x = S.signs.get(sid); if (!x) return; const cur = phOf(x); const L = phases(); const st = { to: '', need: '', note: '' };
  const { el, close } = modal('', {}); el.classList.add('wphs');
  const draw = () => {
    el.innerHTML = `${wkX}<div class="wphs-h"><span class="wpill" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span><div><h2>When is this sign needed?</h2><p>${esc(wkSignName(x))} · ${esc(wkPlace(x))}</p></div></div>
      <div class="w2l">Which phase should it be in?</div>
      <div class="wphs-l">${L.map(p => { const t = wkPhTitle(p), now = p.id === cur, on = st.to === p.id || (!st.to && now);
        return `<button class="wphs-o${on ? ' on' : ''}" data-phto="${p.id}"><i></i><span><b>${esc(wkPhLabel(p))}</b>${wkPhDesc(p) ? `<small>${esc(wkPhDesc(p))}</small>` : ''}<em>${p.due ? 'Installed by ' + esc(nzDate(p.due)) : 'Install date to come'}${p.open ? ' · Opens ' + esc(nzDate(p.open)) : ''}</em></span>${now ? '<u>Now</u>' : ''}</button>`; }).join('')}</div>
      <div class="wphs-f"><label><span class="w2l">Or, needed by <i>optional</i></span><input class="fld" type="date" id="phneed" value="${esc(st.need)}"></label>
      <label><span class="w2l">Anything about its timing <i>optional</i></span><textarea class="fld" id="phnote" rows="2" placeholder="eg. Needs to be up before the soft opening">${esc(st.note)}</textarea></label></div>
      <p class="wpherr" id="pherr" aria-live="polite"></p>
      <div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri" id="phgo">Send to Daymark</button></div>`;
    $$('[data-phto]', el).forEach(b => b.onclick = () => { keep(); st.to = b.dataset.phto === cur ? '' : b.dataset.phto; draw(); });
    const keep = () => { st.need = ($('#phneed', el) || {}).value || st.need; st.note = ($('#phnote', el) || {}).value ?? st.note; };
    ['#phneed', '#phnote'].forEach(q => { const i = $(q, el); if (i) i.onkeydown = e => e.stopPropagation(); });
    $('#phgo', el).onclick = () => { keep(); if (!st.to && !st.need && !st.note.trim()) { $('#pherr', el).textContent = 'Choose a phase, add a date, or write a note first.'; return; }
      wkSendPh([sid], cur, st.to, st.need, st.note); close(); toast('Sent to Daymark as phasing feedback for ' + code(x) + '.'); render(); };
  };
  draw();
}

/* the whole picture (Vic, Dec 23): zones on the left, each opening to its signs; phases as buckets on the right.
   Drag a zone or a sign into a phase, or tick and use Move to. Nothing changes until Send, and then it's a suggestion */
function wkPhaseArrange(focusPh) {
  const L = phases(); const all = [...S.signs.values()].filter(x => x.t && !x.del && !x.cadd);
  const draft = new Map(); const ph = x => draft.get(x.id) || phOf(x); const sel = new Set(); const open = new Set(); let note = '';
  const zones = []; plansSorted().forEach(pl => { zonesOn(pl.id).forEach(z => { const l = all.filter(x => x.plan === pl.id && inZone(x.x, x.y, z)).sort(byCode); if (l.length) zones.push({ k: z.id, name: z.name || 'Zone', sub: plansSorted().length > 1 ? pl.name : '', l }); }); });
  const loose = all.filter(x => !zones.some(z => z.l.includes(x))).sort(byCode); if (loose.length) zones.push({ k: '-', name: 'Not in a zone', sub: '', l: loose });
  const { el, close } = modal('', { wide: true }); el.classList.add('wpha');
  let drag = null;
  const draw = () => {
    const moved = [...draft.entries()].filter(([id, p]) => p !== phOf(S.signs.get(id)));
    el.innerHTML = `${wkX}<h2>Arrange the phases</h2><p class="wphml">Drag a whole area, or single signs, into the phase they should be in. Open an area to see its signs. Nothing changes until you send it, and Daymark will confirm.</p>
      <div class="wpha-g"><div class="wpha-z"><div class="w2l">Areas</div>${zones.map(z => { const op = open.has(z.k); const phs = [...new Set(z.l.map(ph))];
        return `<div class="wpha-zone${op ? ' open' : ''}"><div class="wpha-zh" draggable="true" data-dz="${z.k}"><button class="wpha-zt" data-zo="${z.k}" aria-expanded="${op}">${CHEV}<b>${esc(z.name)}</b>${z.sub ? `<small>${esc(z.sub)}</small>` : ''}</button><span class="wpha-zc">${nOf(z.l.length, 'sign')} · ${phs.length === 1 ? esc(wkPhTitle(L.find(p => p.id === phs[0]) || {}).ord || '') : 'mixed phases'}</span><span class="wpha-grip" aria-hidden="true">⠿</span></div>
          ${op ? `<div class="wpha-sl">${z.l.map(x => `<div class="wpha-s${sel.has(x.id) ? ' on' : ''}${draft.has(x.id) && draft.get(x.id) !== phOf(x) ? ' mv' : ''}" draggable="true" data-ds="${x.id}"><input type="checkbox" data-sk="${x.id}"${sel.has(x.id) ? ' checked' : ''} aria-label="Select ${esc(code(x))}"><span class="wpill xs" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span><span class="nm">${esc(wkSignName(x))}</span><span class="wpha-sp">${esc(wkPhTitle(L.find(p => p.id === ph(x)) || {}).ord || '')}</span></div>`).join('')}</div>` : ''}</div>`; }).join('')}</div>
      <div class="wpha-b"><div class="w2l">Phases</div>${L.map(p => { const t = wkPhTitle(p); const l = all.filter(x => ph(x) === p.id); const mv = l.filter(x => draft.has(x.id) && draft.get(x.id) !== phOf(x));
        return `<div class="wpha-bk${focusPh === p.id ? ' focus' : ''}" data-bk="${p.id}"><div class="wpha-bh"><b>${esc(wkPhLabel(p))}</b><span>${nOf(l.length, 'sign')}${p.due ? ' · installed by ' + esc(nzDate(p.due)) : ''}</span></div>${wkPhDesc(p) ? `<p>${esc(wkPhDesc(p))}</p>` : ''}${mv.length ? `<div class="wpha-mv">Moving here: ${mv.map(x => `<span class="wpill xs" style="--pc:${wkCol(x).c};--pt:${wkCol(x).t}">${esc(code(x))}</span>`).join('')}</div>` : ''}<div class="wpha-drop">${sel.size ? `<button class="wbtn sm" data-mvto="${p.id}">Move ${sel.size} ticked here</button>` : 'Drop here'}</div></div>`; }).join('')}
        <label class="wpha-n"><span class="w2l">Anything about timing <i>optional</i></span><textarea class="fld" id="phnote" rows="2" placeholder="eg. The changing village has to be finished before the soft opening">${esc(note)}</textarea></label></div></div>
      <div class="mfoot"><span class="wpha-sum">${moved.length ? `${nOf(moved.length, 'sign')} to move` : 'Nothing moved yet'}</span>${moved.length ? '<button class="tlink mid" id="phreset">Start again</button>' : ''}<button class="btn" data-close>Cancel</button><button class="btn pri" id="phgo">Send to Daymark</button></div>`;
    const nt = $('#phnote', el); nt.oninput = () => { note = nt.value; }; nt.onkeydown = e => e.stopPropagation();
    $$('[data-zo]', el).forEach(b => b.onclick = () => { const k = b.dataset.zo; open.has(k) ? open.delete(k) : open.add(k); draw(); });
    $$('[data-sk]', el).forEach(i => i.onchange = () => { i.checked ? sel.add(i.dataset.sk) : sel.delete(i.dataset.sk); draw(); });
    $$('[data-mvto]', el).forEach(b => b.onclick = () => { sel.forEach(id => draft.set(id, b.dataset.mvto)); sel.clear(); draw(); });
    $$('[data-dz]', el).forEach(h => { h.ondragstart = e => { drag = { z: h.dataset.dz }; try { e.dataTransfer.setData('text/plain', 'z'); } catch (x) { } }; h.ondragend = () => { drag = null; }; });
    $$('[data-ds]', el).forEach(r => { r.ondragstart = e => { e.stopPropagation(); drag = { s: r.dataset.ds }; try { e.dataTransfer.setData('text/plain', 's'); } catch (x) { } }; r.ondragend = () => { drag = null; }; });
    $$('[data-bk]', el).forEach(b => { b.ondragover = e => { if (!drag) return; e.preventDefault(); b.classList.add('over'); }; b.ondragleave = e => { if (!b.contains(e.relatedTarget)) b.classList.remove('over'); };
      b.ondrop = e => { e.preventDefault(); if (!drag) return; const to = b.dataset.bk; const ids = drag.z ? zones.find(z => z.k === drag.z).l.map(x => x.id) : sel.has(drag.s) ? [...sel] : [drag.s]; ids.forEach(id => draft.set(id, to)); sel.clear(); drag = null; draw(); }; });
    { const b = $('#phreset', el); if (b) b.onclick = () => { draft.clear(); draw(); }; }
    $('#phgo', el).onclick = () => { const moved = [...draft.entries()].filter(([id, p]) => p !== phOf(S.signs.get(id)));
      if (!moved.length && !note.trim()) { $('.wpha-sum', el).textContent = 'Move a sign or add a note first.'; return; }
      const by = new Map(); moved.forEach(([id, to]) => { const k = phOf(S.signs.get(id)) + '>' + to; by.set(k, [...(by.get(k) || []), id]); });
      [...by.entries()].forEach(([k, ids], n) => { const [from, to] = k.split('>'); wkSendPh(ids, from, to, '', n === 0 ? note : ''); });
      if (!moved.length) wkSendPh([], focusPh || (L[0] || {}).id, '', '', note);
      close(); toast('Sent to Daymark. They’ll look at it and come back to you.'); render(); };
  };
  draw();
}
