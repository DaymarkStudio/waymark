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
const clientLink = () => (window.__wmClientLink && window.__wmClientLink(S.pid, proj())) || ARTIFACT_URL + '#review-' + S.pid;
const linkNote = () => window.__wmHost ? '' : ' They need to be signed in to open it.';
function addComment(c) { const w = S.client ? whoAmI() : null; put('comments', { id: uid('c'), at: now(), by: S.me || '', client: !!S.client, ...(w ? { who: w.name, pk: w.pk } : {}), ...c }); }

function copyText(t) { try { navigator.clipboard.writeText(t); } catch (e) { } }

/* ---------- the client's view ---------- */
const C = { pv: null, sel: null, plan: null, pick: null };
const clientRound = () => roundsSorted().find(r => r.sentAt);
/* a client sending their review: stamps their own answers (which tells Daymark by email) and the round. Every Send button uses this (Vic, Dec 23) */
const sendMyAnswers = () => { const rr = clientRound(); if (!rr) return; const mine = myAnsDoc(rr); if (mine) put('answers', { ...mine, sentAt: now() }); else { const w = whoAmI(); if (w) put('answers', { id: rr.id + '__' + w.pk, round: rr.id, pk: w.pk, name: w.name, role: w.role || '', a: {}, created: now(), sentAt: now() }); } put('rounds', { ...S.rounds.get(rr.id), submittedAt: now() }); };
