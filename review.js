/* Stage 4: Review. Rounds you share with the client, their approvals and change requests.
   Also the client's own view (#review-<project>): plan, list, approve or request a change. */
const RV = { sel: null };
const roundsSorted = () => [...S.rounds.values()].sort((a, b) => (b.created || 0) - (a.created || 0));
/* a round that is not shared yet is live: every typed sign (not Complete) is in it, unless taken out. Sharing freezes the list. */
const rSigns = r => (!r.sentAt && !r.approvedAt && r.live ? liveSigns().filter(s => s.st !== 'Complete' && !(r.out || []).includes(s.id)) : (r.signs || r.insts || []).map(id => S.signs.get(id)).filter(s => s && !s.del)).sort(byCode);
/* ---------- several people reviewing one link (Vic, Dec 22) ----------
   Everyone who opens the client link says who they are once (kept in that browser). Each person's answers are saved
   in their own record (collection answers, id <round>__<person>), so two people never overwrite each other.
   A round's own decisions hold Daymark's entries (our checks, moves settled, answers taken down from an email or a
   meeting) and anything answered before this change.
   decOf(r, sign) gives the combined answer: every voice, the overall result and whether people disagree.
   Combining: a change asked by anyone wins, then TBC, then yes. If the round has a decision maker (r.lead) who has
   answered, their answer is the one that counts. Disagreements are flagged for Daymark either way. */
const ANS_KEYS = ['loc', 'copy', 'other', 'fb', 'pos', 'prevSt'];
let ansVer = 0; onChange(q => { if (q.has('answers') || q.has('rounds') || q.has('all')) ansVer++; });
const decCache = new Map();
let WHO_MEM = null;
const whoAmI = () => { if (!S.pid) return null; try { const v = JSON.parse(localStorage.getItem('wm-who-' + S.pid) || 'null'); if (v && v.pk && v.name) return v; } catch (e) { } return WHO_MEM && WHO_MEM.pid === S.pid ? WHO_MEM : null; };
function setWho(name, role) { const old0 = whoAmI(); const nm = String(name).trim(); /* a different name is a different person; the same name keeps their answers */ const old = old0 && old0.name.toLowerCase() === nm.toLowerCase() ? old0 : null; /* same name on another device picks up their answers */ const known = !old && [...S.answers.values()].find(a => (a.name || '').toLowerCase() === nm.toLowerCase()); const w = { pk: old ? old.pk : known ? known.pk : uid('p'), name: String(name).trim().slice(0, 40), role: String(role || '').trim().slice(0, 40), pid: S.pid }; WHO_MEM = w; try { localStorage.setItem('wm-who-' + S.pid, JSON.stringify(w)); } catch (e) { }
  /* rename my existing records too */
  for (const a of S.answers.values()) if (a.pk === w.pk && (a.name !== w.name || (a.role || '') !== w.role)) put('answers', { ...a, name: w.name, role: w.role }); ansVer++; return w; }
const answersOf = r => [...S.answers.values()].filter(a => a.round === r.id);
const myAnsDoc = r => { const w = whoAmI(); return w ? S.answers.get(r.id + '__' + w.pk) : null; };
/* the person's own answer to one sign (on the client side), or Daymark's entry (on the team side) */
const usesAnswers = r => S.client && r && r.kind !== 'team';
const myDec = (r, id) => { if (usesAnswers(r)) { const a = myAnsDoc(r); return (a && a.a && a.a[id]) || {}; } return ((r && r.decisions) || {})[id] || {}; };
function voicesOf(r, id) {
  const v = []; const b = (r.decisions || {})[id];
  if (b && (b.loc || b.copy || b.other || b.fb || b.d || b.pos)) { const old = b.d && !b.loc && !b.copy; v.push({ pk: b.client ? '_client' : '_daymark', name: b.client ? 'Client' : 'Daymark', team: !b.client, at: b.at || 0, loc: b.loc || (old ? (b.d === 'approve' ? 'ok' : '') : ''), copy: b.copy || (old && b.d === 'approve' ? 'ok' : ''), other: b.other || (old && b.d === 'change' ? 'chg' : ''), fb: b.fb || '', pos: b.pos, prevSt: b.prevSt }); }
  for (const a of answersOf(r)) { const x = a.a && a.a[id]; if (x && Object.keys(x).some(k => k !== 'at' && k !== 'prevSt')) v.push({ pk: a.pk, name: a.name || 'Client', role: a.role || '', at: x.at || 0, ...x }); }
  return v.sort((p, q) => p.at - q.at);
}
function mergeDec(r, id) {
  const b = (r.decisions || {})[id]; const v = voicesOf(r, id);
  if (!v.some(x => !String(x.pk).startsWith('_'))) return b; /* nobody has answered separately: exactly as before */
  const s = S.signs.get(id) || {}; const lead = r.lead && v.find(x => x.pk === r.lead);
  /* Daymark's own answer settles it, unless a client answers again afterwards */
  const team = v.find(x => x.pk === '_daymark'); const settled = f => !!(team && team[f] && team[f] !== 'skip' && v.filter(x => !x.team && x[f]).every(x => (x.at || 0) <= (team.at || 0)));
  const comb = f => { if (settled(f)) return team[f]; if (lead && lead[f] && lead[f] !== 'skip') return lead[f]; const l = v.map(x => x[f]).filter(Boolean); return l.includes('chg') ? 'chg' : l.includes('tbc') ? 'tbc' : l.includes('ok') ? 'ok' : l.includes('skip') ? 'skip' : ''; };
  const loc = comb('loc'), copy = comb('copy'), other = comb('other');
  const fb = v.some(x => x.fb === 'yes') ? 'yes' : v.some(x => x.fb === 'none') ? 'none' : '';
  const withPos = v.filter(x => x.pos).pop(); const posAt = withPos ? withPos.at : 0;
  const posDone = b && b.posDone && (withPos && withPos.pk === '_daymark' || withPos && withPos.pk === '_client' || (b.posDoneAt || 0) >= posAt) ? b.posDone : '';
  const split = {}; for (const f of ['loc', 'copy']) { if (settled(f)) continue; const vals = new Set(v.map(x => x[f]).filter(x => x === 'ok' || x === 'chg' || x === 'tbc')); if (vals.size > 1) split[f] = 1; }
  const cp = s.nc ? 'ok' : copy; const d = loc === 'chg' || cp === 'chg' || other === 'chg' ? 'change' : loc === 'ok' && cp === 'ok' ? 'approve' : undefined;
  const last = v[v.length - 1];
  const out = { ...(b || {}), loc, copy, other, fb, voices: v, client: v.some(x => !x.team), at: last.at, by: last.pk, prevSt: (b && b.prevSt) || (v.find(x => x.prevSt) || {}).prevSt };
  if (d) out.d = d; else delete out.d;
  if (withPos) { out.pos = withPos.pos; out.posBy = withPos.name; out.posDone = posDone; } else { delete out.pos; delete out.posDone; }
  if (Object.keys(split).length) out.split = split; else delete out.split;
  ['loc', 'copy', 'other', 'fb'].forEach(k => { if (!out[k]) delete out[k]; });
  return out;
}
const decOf = (r, id) => { if (!r) return undefined; let c = decCache.get(r.id); if (!c || c.v !== ansVer || c.r !== r) { c = { v: ansVer, r, m: new Map() }; decCache.set(r.id, c); } if (!c.m.has(id)) c.m.set(id, mergeDec(r, id)); return c.m.get(id); };
/* change one sign's answer: the person's own record on the client side, the round's decisions on the team side.
   A field set to '' or undefined is removed */
function decPatch(r, id, ch) {
  if (usesAnswers(r)) {
    const w = whoAmI(); if (!w) return; const key = r.id + '__' + w.pk;
    const doc = S.answers.get(key) || { id: key, round: r.id, pk: w.pk, name: w.name, role: w.role || '', a: {}, created: now() };
    const cur = { ...((doc.a || {})[id] || {}) }; for (const [k, v] of Object.entries(ch)) { if (v === undefined || v === '' || v === null) delete cur[k]; else cur[k] = v; }
    const a = { ...(doc.a || {}) }; cur.at = now(); if (Object.keys(cur).some(k => k !== 'at' && k !== 'prevSt')) a[id] = cur; else delete a[id];
    put('answers', { ...doc, name: w.name, role: w.role || '', a, at: now() });
  } else {
    const all = { ...(r.decisions || {}) }; const cur = { ...(all[id] || {}) }; for (const [k, v] of Object.entries(ch)) { if (v === undefined || v === '' || v === null) delete cur[k]; else cur[k] = v; }
    if (ch.posDone) cur.posDoneAt = now();
    if ('loc' in ch || 'copy' in ch || 'other' in ch) { const s = S.signs.get(id) || {}; const cp = s.nc ? 'ok' : cur.copy; const d = cur.loc === 'chg' || cp === 'chg' || cur.other === 'chg' ? 'change' : cur.loc === 'ok' && cp === 'ok' ? 'approve' : ''; if (d) cur.d = d; else delete cur.d; cur.at = now(); cur.by = S.me || ''; cur.client = !!S.client; }
    all[id] = cur; put('rounds', { ...r, decisions: all });
  }
  ansVer++;
}
/* how far one person has got, for Daymark's list of reviewers */
function reviewers(r) { const l = rSigns(r).map(s => s.id); return answersOf(r).map(a => ({ ...a, n: l.filter(id => { const x = (a.a || {})[id]; return x && (x.loc || x.copy || x.other || x.fb); }).length, of: l.length })).sort((p, q) => (q.at || 0) - (p.at || 0)); }
/* a client can mark where a sign should go instead; Daymark moves it there or keeps it */
const pendingMoves = () => { const out = []; for (const r of roundsSorted()) for (const id of new Set([...Object.keys(r.decisions || {}), ...answersOf(r).flatMap(a => Object.keys(a.a || {}))])) { const d = decOf(r, id); if (d && d.pos && !d.posDone) { const s = S.signs.get(id); if (s && !s.del) out.push({ r, s, d }); } } return out; };
const moveOf = sid => pendingMoves().find(m => m.s.id === sid);
function moveGhost(pv, s, pos, lbl) { const x1 = pv.sx(s.x), y1 = pv.sy(s.y), x2 = pv.sx(pos[0]), y2 = pv.sy(pos[1]); return `<g pointer-events="none"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${x2}" cy="${y2}" r="10" fill="var(--panel)" stroke="var(--red)" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${x2}" cy="${y2}" r="3" fill="var(--red)"/>${lbl ? `<text x="${x2 + 16}" y="${y2 + 4}" font-family="${MONO}" font-size="11" font-weight="700" fill="var(--red)">${esc(lbl)}</text>` : ''}</g>`; }
function settleMove(rid, sid, move) { const r = S.rounds.get(rid); const d = r && decOf(r, sid); if (!d || !d.pos) return; if (move) patchSign(sid, { x: d.pos[0], y: d.pos[1] }, 'Moved to the position ' + (d.posBy && d.posBy !== 'Client' ? d.posBy : 'the client') + ' marked in ' + r.name); decPatch(r, sid, { posDone: move ? 'moved' : 'kept' }); toast(move ? 'Moved to the client\'s position.' : 'Kept where it is.'); }
const roundState = r => r.approvedAt ? 'Approved ' + fmtDate(r.approvedAt) : r.sentAt ? 'Shared ' + fmtDate(r.sentAt) : 'Not shared yet';
function roundCounts(r) { const l = rSigns(r); const a = l.filter(s => (decOf(r, s.id) || {}).d === 'approve').length, c = l.filter(s => (decOf(r, s.id) || {}).d === 'change').length; return { n: l.length, a, c, w: l.length - a - c }; }
const clientLink = () => (window.__wmClientLink && window.__wmClientLink(S.pid, proj())) || ARTIFACT_URL + '#review-' + S.pid;
const linkNote = () => window.__wmHost ? '' : ' They need to be signed in to open it.';
function addComment(c) { const w = S.client ? whoAmI() : null; put('comments', { id: uid('c'), at: now(), by: S.me || '', client: !!S.client, ...(w ? { who: w.name, pk: w.pk } : {}), ...c }); }

function renderReview() {
  const main = $('#main'); const rs = roundsSorted();
  if (!RV.sel || !S.rounds.has(RV.sel)) RV.sel = rs[0] ? rs[0].id : null; const r = S.rounds.get(RV.sel);
  main.innerHTML = `<div class="rvp">${bigHead('Review', 'Send signs to the client for sign-off. Their approvals and change requests land here.')}<div class="body">
    <aside class="rail"><div class="tree" id="rvtree"><section class="lsec"><div class="grp"><span>Review rounds</span><small>${rs.length}</small></div>
      ${rs.map(x => { const c = roundCounts(x); return `<div class="row trow rrow ${x.id === RV.sel ? 'sel' : ''}" data-r="${x.id}"><span class="ic">${x.approvedAt ? '<span class="sd full"></span>' : x.sentAt ? '<span class="sd half"></span>' : '<span class="sd"></span>'}</span><span class="cp has rn">${esc(x.name)}<em class="${c.c ? '' : 'soft'}">${roundState(x)}${c.c ? ' · ' + c.c + ' changes asked' : ''}</em></span><span class="ar mono n">${c.a}/${c.n}</span></div>`; }).join('') || '<div class="empty">No rounds yet.</div>'}
      </section></div>${S.rounds.size ? '<div class="rfoot"><button class="addbtn" id="newround">+ New review round</button></div>' : ''}</aside>
    <section class="sheet" id="sheet">${r ? roundSheet(r) : `<div class="sheet-empty"><h3>Share the plan with your client</h3><p>A review round is a set of signs you send for sign-off. Your client opens a link, sees the plan and the list, and approves each sign or asks for a change.</p><button class="btn pri" id="newround2">+ New review round</button></div>`}</section></div></div>`;
  ($('#newround') || {}).onclick = newRound; const n2 = $('#newround2'); if (n2) n2.onclick = newRound;
  $('#rvtree').onclick = e => { const x = e.target.closest('[data-r]'); if (x) { RV.sel = x.dataset.r; renderReview(); } };
  if (r) bindRound(r);
}
async function newRound() {
  const v = await ask('New review round', [{ label: 'Name', value: 'Design intent ' + (S.rounds.size + 1) }], 'Make round'); if (!v) return;
  const ids = liveSigns().filter(s => s.st !== 'Complete').map(s => s.id);
  const r = { id: uid('r'), name: v[0] || 'Review', created: now(), signs: ids, decisions: {} }; put('rounds', r); RV.sel = r.id; renderReview();
  toast(ids.length + ' signs added. Remove any that are not ready.');
}
function roundSheet(r) {
  const c = roundCounts(r); const list = rSigns(r); const inR = new Set(list.map(s => s.id));
  const others = liveSigns().filter(s => !inR.has(s.id)).sort(byCode);
  const coms = [...S.comments.values()].filter(x => x.round === r.id && !x.sign).sort((a, b) => a.at - b.at);
  return `<div class="tsheet">
    <header class="thead"><input class="tname" id="rname" value="${esc(r.name)}"></header>
    <p class="rline">${roundState(r)} · ${c.n} ${c.n === 1 ? 'sign' : 'signs'} · ${c.a} approved${c.c ? ` · <b class="red">${c.c} ${c.c === 1 ? 'change' : 'changes'} requested</b>` : ''}${c.w ? ' · ' + c.w + ' to review' : ''}</p>
    <div class="ractions">${r.sentAt ? `<button class="btn pri" id="copylink">Copy client link</button>` : `<button class="btn pri" id="share">Share with client</button>`}<button class="lnk" id="preview">Preview as client</button>${r.sentAt && !r.approvedAt ? `<button class="lnk" id="approveall">Mark round approved</button>` : ''}<button class="lnk" id="rdel">Delete round</button></div>
    <p class="soft small rnote">Clients need a Claude account to open the link. Invite anyone outside Daymark to the tool first.</p>
    <section class="tsec"><h4>Signs in this round</h4>
      ${list.map(s => { const d = decOf(r, s.id); const sc = [...S.comments.values()].filter(x => x.round === r.id && x.sign === s.id).sort((a, b) => a.at - b.at); return `<div class="row rvrow ${d && d.d === 'change' ? 'bad' : ''}" data-go="${s.id}"><span class="ic">${ico(s.icon)}</span><span class="cd">${esc(code(s))}</span><span class="cp has">${esc(sTitle(s))}${sc.length ? `<em class="${d && d.d === 'change' ? '' : 'soft'}">${esc(sc[sc.length - 1].text)}</em>` : ''}</span><span class="dec ${d ? d.d : ''}">${decDot(d)}${d ? (d.d === 'approve' ? 'Approved' : d.pos && !d.posDone ? 'Move requested' : 'Change requested') : 'To review'}${d && d.pos && !d.posDone ? `<span class="mvacts"><button class="lnk red" data-mv="${s.id}">Move here</button><button class="lnk" data-keep="${s.id}">Keep</button></span>` : ''}</span><button class="lnk out" data-out="${s.id}" title="Take out of this round">Remove</button></div>`; }).join('') || '<p class="soft">No signs in this round.</p>'}
      ${others.length ? `<button class="addbtn" id="addsigns" data-opener>+ Add signs (${others.length} not in this round) <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button>` : ''}</section>
    <section class="tsec"><h4>Comments</h4>${coms.map(x => `<div class="com ${x.client ? 'cl' : ''}"><span class="mono">${fmtDate(x.at)}</span><b data-uid="${esc(x.by || '')}">${x.client ? 'Client' : 'Daymark'}</b><p>${esc(x.text)}</p></div>`).join('') || '<p class="soft">No comments yet.</p>'}
      <div class="cbox"><textarea id="ctext" rows="2" placeholder="Add a comment for this round"></textarea><button class="lnk" id="csend">Post</button></div></section>
  </div>`;
}
function bindRound(r) {
  const R = () => S.rounds.get(r.id);
  const rn = $('#rname'); rn.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') rn.blur(); }; rn.onchange = () => { patch('rounds', r.id, { name: rn.value.trim() || r.name }); renderReview(); };
  $('#rdel').onclick = async () => { if (!await confirmBox('Delete ' + r.name + '?', 'Its approvals and comments go too. Signs are not changed.', 'Delete round')) return; [...S.comments.values()].filter(c => c.round === r.id).forEach(c => delDoc('comments', c.id)); delDoc('rounds', r.id); RV.sel = null; renderReview(); };
  const sh = $('#share'); if (sh) sh.onclick = () => { patch('rounds', r.id, { sentAt: now() }); rSigns(r).forEach(s => patchSign(s.id, {}, 'Shared in ' + r.name)); copyText(clientLink()); toast('Shared. Client link copied.'); renderReview(); };
  const cl = $('#copylink'); if (cl) cl.onclick = () => { copyText(clientLink()); toast('Client link copied.'); };
  $('#preview').onclick = () => { location.hash = 'review-' + S.pid; };
  const aa = $('#approveall'); if (aa) aa.onclick = () => { const d = { ...(R().decisions || {}) }; rSigns(R()).forEach(s => { if (!d[s.id]) d[s.id] = { d: 'approve', at: now(), by: S.me || '' }; if (d[s.id].d === 'approve' && s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved in ' + r.name); }); put('rounds', { ...R(), decisions: d, approvedAt: now() }); renderReview(); };
  $$('[data-out]').forEach(b => b.onclick = e => { e.stopPropagation(); patch('rounds', r.id, { signs: (R().signs || R().insts || []).filter(x => x !== b.dataset.out) }); renderReview(); });
  $$('.rvrow[data-go]').forEach(x => x.onclick = e => { if (e.target.closest('button')) return; showSignOnPlan(x.dataset.go); });
  $$('[data-mv]').forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.mv, true); renderReview(); });
  $$('[data-keep]').forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.keep, false); renderReview(); });
  const ad = $('#addsigns'); if (ad) ad.onclick = () => { const inR = new Set(rSigns(R()).map(s => s.id)); const others = liveSigns().filter(s => !inR.has(s.id)).sort(byCode); menuAt(ad, [{ html: '<span class="gl">+</span>Add all ' + others.length, act: () => { patch('rounds', r.id, { signs: [...(R().signs || []), ...others.map(s => s.id)] }); renderReview(); } }, { sep: 1 }, ...others.slice(0, 40).map(s => ({ html: `<span class="gl">${esc(code(s))}</span>${esc(sTitle(s))}`, act: () => { patch('rounds', r.id, { signs: [...(R().signs || []), s.id] }); renderReview(); } }))]); };
  $('#csend').onclick = () => { const t = $('#ctext').value.trim(); if (!t) return; addComment({ round: r.id, text: t }); renderReview(); };
  $('#ctext').onkeydown = e => e.stopPropagation();
}
const decDot = d => `<span class="sd ${d ? (d.d === 'approve' ? 'appr' : 'chg') : ''}"></span>`;
function copyText(t) { try { navigator.clipboard.writeText(t); } catch (e) { } }

/* ---------- the client's view ---------- */
const C = { pv: null, sel: null, plan: null, pick: null };
const clientRound = () => roundsSorted().find(r => r.sentAt);
/* a client sending their review: stamps their own answers (which tells Daymark by email) and the round. Every Send button uses this (Vic, Dec 23) */
const sendMyAnswers = () => { const rr = clientRound(); if (!rr) return; const mine = myAnsDoc(rr); if (mine) put('answers', { ...mine, sentAt: now() }); else { const w = whoAmI(); if (w) put('answers', { id: rr.id + '__' + w.pk, round: rr.id, pk: w.pk, name: w.name, role: w.role || '', a: {}, created: now(), sentAt: now() }); } put('rounds', { ...S.rounds.get(rr.id), submittedAt: now() }); };
function renderClient() {
  const main = $('#main'); const r = clientRound();
  if (!r) { if (C.pv) { C.pv.destroy(); C.pv = null; } main.innerHTML = `<div class="page"><div class="sheet-empty"><h3>Nothing to review yet</h3><p>Daymark hasn’t shared a review round for this project yet. You’ll get a link when it’s ready.</p></div></div>`; return; }
  const list = rSigns(r); const plans = [...new Set(list.map(s => s.plan))].map(id => S.plans.get(id)).filter(Boolean);
  if (!C.plan || !plans.some(p => p.id === C.plan)) C.plan = (plans[0] || {}).id;
  if (!main.querySelector('#cstage')) {
    main.innerHTML = `<div class="body"><aside class="rail"><div class="tree" id="ctree"></div><div class="rfoot" id="cfoot"></div></aside><section class="stage" id="cstage"><div class="plbar"><button class="plbox" id="cplbox" data-opener><b id="cplname"></b><span><svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></span></button></div><div class="zoom"><button id="czout" aria-label="Zoom out">−</button><button id="czin" aria-label="Zoom in">+</button><button id="czfit" style="width:44px">Fit</button></div><aside class="insp" id="cinsp"></aside></section></div>`;
    if (C.pv) C.pv.destroy();
    C.pv = new PlanView($('#cstage'), pv => { const rr = clientRound(); if (!rr) return ''; let s = marksSvg(pv, C.plan, { noNotes: true }); for (const x of rSigns(rr)) if (x.plan === C.plan) { const d = decOf(rr, x.id); s += pinSvg(pv, x, { sel: C.sel === x.id, bad: d && d.d === 'change' }); if (d && d.pos) s += moveGhost(pv, x, d.pos, 'New position'); } return s; });
    const st = $('#cstage');
    st.addEventListener('wheel', e => { if (e.target.closest('.insp,.menu')) return; C.pv.wheel(e); }, { passive: false });
    let drag = null;
    st.addEventListener('pointerdown', e => { if (e.target.closest('.insp,.plbar,.zoom,.menu')) return; if (C.pick) { const rc = st.getBoundingClientRect(); const rr = clientRound(); const sid = C.pick; const d = decOf(rr, sid) || {}; put('rounds', { ...rr, decisions: { ...(rr.decisions || {}), [sid]: { ...d, d: 'change', at: now(), by: S.me || '', pos: [C.pv.bx(e.clientX - rc.left), C.pv.by(e.clientY - rc.top)], posDone: '' } } }); const sg = S.signs.get(sid); if (sg && sg.st === 'Approved') patchSign(sid, { st: 'Draft' }, 'Change asked by client in ' + rr.name); C.pick = null; st.classList.remove('picking'); toast('New position marked. Add a note if it helps.'); renderClient(); return; } const g = e.target.closest('g[data-id]'); if (g) { C.sel = g.dataset.id; renderClient(); return; } drag = { s: [e.clientX, e.clientY], v: { ...C.pv.V } }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (!drag) return; C.pv.V.x = drag.v.x + e.clientX - drag.s[0]; C.pv.V.y = drag.v.y + e.clientY - drag.s[1]; C.pv.draw(); });
    st.addEventListener('pointerup', e => { if (drag && Math.hypot(e.clientX - drag.s[0], e.clientY - drag.s[1]) < 4 && !e.target.closest('g[data-id]')) { C.sel = null; renderClient(); } drag = null; });
    $('#czin').onclick = () => C.pv.zoomBy(1.4); $('#czout').onclick = () => C.pv.zoomBy(1 / 1.4); $('#czfit').onclick = () => C.pv.fit(true);
    $('#cplbox').onclick = () => { const rr = clientRound(); const ps = [...new Set(rSigns(rr).map(s => s.plan))].map(id => S.plans.get(id)).filter(Boolean); menuAt($('#cplbox'), [{ h: 'Plans' }, ...ps.map(p => ({ html: `<span class="gl"></span>${esc(p.name)}`, on: p.id === C.plan, act: () => { C.plan = p.id; C.sel = null; renderClient(); } }))], false, $('#cstage')); };
  }
  const pl = S.plans.get(C.plan); $('#cplname').textContent = pl ? pl.name : '';
  if (pl) C.pv.setLayers(revLayers(lastRev(pl)), 'c' + pl.id, lastRev(pl).wo);
  const c = roundCounts(r); const groups = [...new Set(list.map(s => s.t))];
  $('#ctree').innerHTML = `<div class="cintro"><h2>${esc(r.name)}</h2><p>Please review each sign location. Select a sign to approve it or request a change.</p><p class="cprog2">${c.a} of ${c.n} approved${c.c ? ` · <b class="red">${c.c} ${c.c === 1 ? 'change' : 'changes'} requested</b>` : ''}${c.w ? ' · ' + c.w + ' to review' : ''}</p></div>` + groups.map(L => { const t = typeOf(L); const l = list.filter(s => s.t === L); return `<section class="lsec"><div class="grp"><span>${esc(t ? pluralName(t.name) : 'Signs')}</span><small>${l.length}</small></div>${l.map(s => { const d = decOf(r, s.id); return `<div class="row ${C.sel === s.id ? 'sel' : ''} ${d && d.d === 'change' ? 'bad' : ''}" data-row="${s.id}"><span class="ic">${ico(s.icon)}</span><span class="cd">${esc(code(s))}</span><span class="cp ${s.copy ? 'has' : 'soft'}">${esc(sTitle(s))}</span><span class="cdec ${d ? d.d : ''}">${decDot(d)}${d ? (d.d === 'approve' ? 'Approved' : 'Change requested') : 'To review'}</span></div>`; }).join('')}</section>`; }).join('');
  /* the client works through the signs, then submits once so Daymark gets one clear moment (Vic, Dec 13) */
  $('#cfoot').innerHTML = (c.n && c.a === c.n) ? '<div class="cdone">Every sign is approved. Thank you.</div>' : (r.submittedAt ? `<div class="cdone">Sent to Daymark ${esc(nzDate(r.submittedAt))}. You can still make changes.</div>` : `<button class="btn pri" id="csub">Send my review to Daymark</button>`) + (c.w ? `<button class="tlink mid" id="capprove">Approve the rest (${c.w})</button>` : '');
  const cs = $('#csub'); if (cs) cs.onclick = () => { sendMyAnswers(); toast(c.w ? 'Sent. ' + c.w + ' signs are still waiting for your decision.' : 'Sent. Thank you.'); renderClient(); };
  $('#ctree').onclick = e => { const x = e.target.closest('[data-row]'); if (!x) return; C.sel = x.dataset.row; const s = S.signs.get(C.sel); if (s.plan !== C.plan) C.plan = s.plan; renderClient(); const z = Math.max(C.pv.V.z, C.pv.target().z * 2); C.pv.glide({ z, x: (C.pv.W - 340) / 2 - s.x * z, y: C.pv.H / 2 - s.y * z }); };
  const ca = $('#capprove'); if (ca) ca.onclick = () => { const rr = clientRound(); const d = { ...(rr.decisions || {}) }; rSigns(rr).forEach(s => { if (!d[s.id]) { d[s.id] = { d: 'approve', at: now(), by: S.me || '' }; if (s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + rr.name); } }); put('rounds', { ...rr, decisions: d, approvedAt: now() }); toast('Round approved.'); renderClient(); };
  renderClientInsp(r); C.pv.draw();
}
function renderClientInsp(r) {
  const el = $('#cinsp'); const s = C.sel && S.signs.get(C.sel); el.classList.toggle('open', !!s); $('#cstage').classList.toggle('io', !!s); if (!s) return;
  const t = typeOf(s.t), d = decOf(r, s.id), sp = effSpec(s); const coms = [...S.comments.values()].filter(x => x.round === r.id && x.sign === s.id && !x.note).sort((a, b) => a.at - b.at);
  el.innerHTML = `<header><b>${esc(code(s))}</b><button class="x" id="cix" aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button></header>
    <div class="iact"><button data-d="approve" class="${d && d.d === 'approve' ? 'on' : ''}">${d && d.d === 'approve' ? '✓ Approved' : 'Approve'}</button><button data-d="change" class="${d && d.d === 'change' ? 'red' : ''}">${d && d.d === 'change' ? 'Change requested' : 'Request change'}</button></div>
    <div class="sec"><div class="lab">${t ? esc(t.name) : 'Sign'}${altOf(s) ? ' · ' + esc(altOf(s).name) : ''}</div><div class="copyro">${esc(sTitle(s))}</div>${s.copyB ? `<div class="lab" style="margin-top:12px">Side B</div><div class="val">${esc(s.copyB)}</div>` : ''}${s.icon || s.dir ? `<div class="icro">${ico(s.icon, 28)}${arr(s.dir, 22)}</div>` : ''}</div>
    ${Object.keys(sp).some(k => sp[k]) ? `<div class="sec"><div class="lab">Spec</div><div class="spec">${Object.keys(sp).filter(k => sp[k]).map(k => `<span>${esc(k)}</span><span class="mono">${esc(sp[k])}</span>`).join('')}</div></div>` : ''}
    ${d && d.d === 'change' ? `<div class="sec"><div class="lab">Location</div>${d.pos ? `<p class="val">New position marked on the plan.</p><div class="lrow"><button class="lnk" id="cmv">Mark again</button><button class="lnk" id="cmvx">Remove the mark</button></div>` : `<p class="soft">If the sign should be somewhere else, mark the spot.</p><button class="btn" id="cmv" style="margin-top:10px">Mark the new position</button>`}</div>` : ''}
    ${s.h ? `<div class="sec"><div class="lab">Height AFFL</div><div class="val mono">${s.h} mm</div></div>` : ''}
    <div class="sec"><div class="lab">Comments</div>${coms.map(x => `<div class="com ${x.client ? 'cl' : ''}"><span class="mono">${fmtDate(x.at)}</span><b>${x.client ? 'You' : 'Daymark'}</b><p>${esc(x.text)}</p>${x.done ? `<p class="rep">Daymark: ${esc(x.reply || 'Done')}</p>` : ''}</div>`).join('')}<textarea class="ed nnote" id="cct" rows="2" placeholder="${d && d.d === 'change' ? 'Describe the change needed' : 'Add a comment'}"></textarea><button class="btn" id="ccs" style="margin-top:10px">Post</button></div>`;
  $('#cix').onclick = () => { C.sel = null; renderClient(); };
  $$('[data-d]', el).forEach(b => b.onclick = () => { const rr = clientRound(); put('rounds', { ...rr, decisions: { ...(rr.decisions || {}), [s.id]: { d: b.dataset.d, at: now(), by: S.me || '' } } }); if (b.dataset.d === 'approve' && s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + rr.name); else if (b.dataset.d === 'change') patchSign(s.id, s.st === 'Approved' ? { st: 'Draft' } : {}, 'Change asked by client in ' + rr.name); if (b.dataset.d === 'change') { setTimeout(() => { const f = $('#cct'); if (f) f.focus(); }, 40); toast('Describe the change needed, then post.'); } else toast(code(s) + ' approved.'); renderClient(); });
  $('#cct').onkeydown = e => e.stopPropagation();
  const mv = $('#cmv'); if (mv) mv.onclick = () => { C.pick = s.id; $('#cstage').classList.add('picking'); toast('Click the plan where the sign should go.'); };
  const mx = $('#cmvx'); if (mx) mx.onclick = () => { const rr = clientRound(); const d0 = decOf(rr, s.id); const { pos, posDone, ...rest } = d0; put('rounds', { ...rr, decisions: { ...rr.decisions, [s.id]: rest } }); renderClient(); };
  $('#ccs').onclick = () => { const v = $('#cct').value.trim(); if (!v) return; addComment({ round: r.id, sign: s.id, text: v }); renderClient(); };
}
