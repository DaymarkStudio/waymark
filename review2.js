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
/* Checked clears when the sign itself changes. Status, snags and pin moves don't count */
const CHK_KEEP = new Set(['st', 'chk', 'chkBy', 'snag', 'fsnag', 'f', 'snagLog', 'x', 'y', 'hist', 'ph', 'note']);
{ const _ps = patchSign; patchSign = function (id, f, note) { if (!('chk' in f) && Object.keys(f).some(k => !CHK_KEEP.has(k))) { const s = S.signs.get(id); if (s && s.chk) f = { ...f, chk: 0 }; } return _ps(id, f, note); }; }

