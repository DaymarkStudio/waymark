/* Help: a one-line intro under each page title, an "About this page" pop-up (opens by itself on the first
   visit to each page), and small ⓘ hints that open a short note. Wording agreed in the Help and copy review
   doc (Dec 13). The client view uses its own entry ('client'); the tool's name never appears there. */
const HELP = {
  home: {
    title: 'Projects', line: 'Every wayfinding job, from plan to install.',
    what: 'Each project is one site, eg. Baywave. It holds the plans, signs, sign types, client reviews and exports for that site. Projects are kept separate.',
    where: 'Start here. Everything else happens inside a project.',
    how: ['Click New project, or drop the architect’s plan PDF on this page.', 'Add a name and job code.', 'Open the project and start on the Plan.'],
    tips: 'To back up a project, use Back up project in its ··· menu. You can import the backup here or into another copy of the tool.'
  },
  plan: {
    title: 'Plan', line: 'Mark where each sign goes. Update the plan when the drawings change.',
    what: 'Mark sign locations straight onto the architect’s drawings. You don’t need to know the sign type yet. Add zones, notes and routes as you go. When the architect sends a new drawing, open Plans and click Update drawing. Your signs stay where they are. Earlier revisions are kept so you can compare.',
    where: 'Step 1 of 5. Every sign in the project starts as a mark here.',
    how: ['Add the floor plan PDF and pick the pages to use.', 'Press S and click each spot where a sign goes.', 'Click a mark to add its name, copy and height.', 'Draw zones around areas like Changing or Pool hall. Signs group by zone, and each zone gets its own export page.', 'Add new drawings as revisions and line them up.'],
    tips: 'Press D to show the plan at full strength. Flagged dims everything that isn’t flagged. Artworked adds a green tick to signs with final artwork. Cmd Z undoes anything.'
  },
  types: {
    title: 'Sign types', line: 'Set up each kind of sign once. Every sign of that type uses the same spec.',
    what: 'A sign type is a style of sign that’s made the same way, eg. a blade or a glass manifestation. Add its size, materials, finishes, mounting, drawing and artwork folder. This applies to every sign of the type and goes into the Specification Document for the sign writer. Use subtypes for versions of a type, eg. levels of privacy.',
    where: 'Step 2 of 5. Set up types once you’ve marked locations, and add detail as the design firms up. Production checks the specs before export.',
    how: ['Add a type with a name, letter and colour. Its signs are numbered M1, M2 and so on.', 'Add the size, faces and typical height. The drawing updates as you go.', 'Add parts and finishes, eg. face, graphics, backer, fixings.', 'Add more sections from More specs when you need them.', 'Paste the link to the type’s Dropbox artwork folder.'],
    extra: ['Subtypes', 'A subtype’s signs are coded M1·FP. Blank fields use the Standard value. Type in a field to change it for that subtype only.'],
    tips: 'To change the spec for one sign only, open its card on the plan. Grey text starting with eg. is an example, not a value.'
  },
  schedule: {
    title: 'Index', line: 'Every sign in the project, what it says and where it’s up to.',
    what: 'The schedule lists every sign with its code, copy, type, location and status. Use it to manage the project as it develops. Flag signs that still need confirming, eg. a height to check on site or a question for the client, and keep notes on each sign. Check the sign system is complete before it goes to the client, change several signs at once, and track each sign from Draft to Complete.',
    where: 'Step 3 of 5. Check every sign has a type and copy before you share a review round.',
    how: ['Clear the To resolve list.', 'Type or check the copy for each sign in the Copy column.', 'Select rows to change type, status or phase for several signs at once.', 'Update the status as each sign moves on.'],
    extra: ['Statuses', 'Draft: still in progress. Approved by client: signed off in a review round. Artworked: final artwork done. Complete: finished, and left out of review rounds.'],
    tips: 'Add a flag or a note from any sign’s card. Notes stay with the sign and are for the team only. Double-click a row to find the sign on the plan. Shift-click selects a range. Cmd-click adds or removes a row.'
  },
  review: {
    title: 'Review', line: 'Check the location and content of every sign, with the client.',
    what: 'A round takes the signs through five steps: an optional internal review, share with the client (or record their answers from a meeting), the client reviews, you review their feedback, then wrap up. Each sign gets three questions: is it in the right place, is the content correct, and anything else. Client answers only count once you lock them in.',
    where: 'Step 4 of 5. Signs you lock in as Yes on both questions move to Approved, and on to Production.',
    how: ['Follow the steps in the left card. The step you’re on is open, with its one main button.', 'Share with client, or Record answers if you heard back in a meeting or by email.', 'Review client feedback steps you through each sign with answers. Lock in what’s right.', 'Black outline = Daymark’s own check. Coloured outline = the client’s answer. Solid = locked in.', 'Right-click a sign in the list to clear answers or mark it not needed. History keeps everything.'],
    tips: 'Flag a sign on the plan to ask the client a question. They see it as “Daymark asks”. Approved signs also get a Spec correct? check, for Daymark only.'
  },
  production: {
    title: 'Production', line: 'Get every sign specced, made and installed, phase by phase.',
    what: 'The timeline shows each phase from when it went out to its install date. Below, each row is a sign type in a phase: where it’s at, the one next step, and dots for approved, artworked, issued, proof and installed. Steps don’t have to happen in order.',
    where: 'Step 5 of 5. Signs show here once they have a type. Approval and artwork come from Review and the sign types.',
    how: ['Add phases from the timeline, and describe what each one covers.', 'Click the red next step on each row. Open a row for its full to do list.', 'Issue the ready types, then tick each step as it happens.', 'Open a type to tick off its signs as they’re installed, and note any snags.'],
    tips: 'Click a dot to tick or untick a step. Approved, Artworked and Installed move every sign in that type.'
  },
  client: {
    title: 'How to review [P]’s signs', line: 'Check where each sign goes and what it says.',
    what: 'This is the sign plan for [P] from Daymark. For each sign, you answer two questions: is the location correct, and is the content correct (the text, graphics and arrows)? You’re checking where signs go and what’s on them, not the sign designs.',
    whatLabel: 'What this is', howLabel: 'How to review', whereLabel: 'Where to find things',
    how: ['Add your name, then click Start. We take you through each sign in turn.', 'Is the location correct? The sign sits at the small dot under its code, not where the code label is. Answer Yes, No or TBC. If you know where it should go, you can mark the new position.', 'Is the content correct? If not, change the text, graphics or arrows yourself.', 'Anything else, or a sign that isn’t needed? Say so in the last question.', 'When you’re done, click Send to Daymark.'],
    where: 'Lost? Look for the beacon, top left. It’s here to guide you. Click it any time to add a sign we’ve missed, see every sign, check the phases and dates, jump to the next sign, take the tour again, or finish and send. Your answers save as you go.',
    button: 'Start reviewing'
  }
};
/* ⓘ hint text, by key */
const HINT = {
  'home.job': 'Daymark’s job code. Every export file name starts with it.',
  'home.import': 'Makes a new project from a backup file, including its plans and images. Delete the project to undo.',
  'tool.mark': 'Each click adds the next number. Numbers are never reused, even after a sign is deleted.',
  'tool.mark0': 'Add the sign type later from the sign card.',
  'tool.zone': 'Zones group signs by area, like Changing or Pool hall. Each zone gets its own page in the Location Plans export.',
  'tool.area': 'Shading highlights part of the plan. It doesn’t group signs like a zone does.',
  'tool.line': 'For routes and sightlines.',
  'tool.note': 'Notes are for the team. Clients don’t see them.',
  'tool.wo': 'Hides parts of the drawing you don’t need, like a title block. The PDF isn’t changed.',
  'card.flag': 'Flag a sign when something isn’t decided yet. Add a note saying what. It stays in To resolve until you mark it resolved.',
  'card.copy': 'What the sign says, with the lines broken where they break on the sign. Tick No copy required for signs without words, like a pictogram.',
  'card.h': 'Height above finished floor level in mm. It’s measured to the top, centre or bottom of the sign, as set on the sign type.',
  'card.qty': 'The same sign again in another spot, eg. one at each entrance to the changing rooms. It shares this sign’s number (B1.1, B1.2) and its name, copy and graphics. To start a different sign from these details, right-click and choose Copy as a new sign.',
  'card.tr': 'The same copy in another language, eg. Te reo Māori. It shows in the schedule, the client view and the exports.',
  'card.gfx': 'Logos, icons or patterns on the sign, eg. Baywave logo or wave pattern. Leave it blank if the sign is just copy.',
  'card.photo': 'A photo of the spot for the team and the sign writer. Click it to see it full size. Drag it to choose which part shows here.',
  'card.spec': 'Comes from the sign type. Edit a line here and it overrides the sign type for this sign only. To change every sign of this type, use Edit sign type.',
  'sec.draw': 'Drawn from the size, components and mounting height. Upload your own drawing (image or PDF) to use it instead.',
  'sec.dim': 'Overall width × height × depth in mm, and whether it’s single or double sided.',
  'sec.affref': 'Say where the height is measured to: the top, centre or bottom of the sign.',
  'sec.parts': 'The sign itself, built up piece by piece, eg. a 3 mm aluminium base, powder coated, with 5 mm acrylic text, cut vinyl text and a 20 mm return. Hardware like fixings and stand-offs goes under Mounting.',
  'sec.con': 'Substrate, edges and returns, frame or tray.',
  'sec.mnt': 'Mounting method, mounting height, fixings and the wall construction they go into. Freestanding signs need footings and engineering.',
  'sec.lit': 'For signs that light up: how they’re lit, the light source, power, driver location and IP rating.',
  'sec.gfx': 'How the graphics go on, eg. digital print or cut vinyl, their colour references and any laminate or coating.',
  'sec.typo': 'Typeface and weight, cap height, case and the pictogram and arrow set.',
  'sec.acc': 'Contrast (LRV difference), tactile lettering and braille. See NZBC F8 and NZS 4121.',
  'sec.cmp': 'The standards and ratings the sign must meet, and any producer statements.',
  'sec.ovw': 'What the sign does (eg. directional) and where it lives (eg. internal, wet area). Add a drawing reference and revision if you issue drawings.',
  'sec.nts': 'Shop drawings and proofs to approve before production. Notes for the fabricator and installer.',
  'sec.other': 'Anything else the supplier needs.',
  'sec.art': 'Keep all the artwork for this type in one folder. The link goes into the Specification Document, schedule and CSV.',
  'sec.ctx': 'For the drawing only. They don’t go into exports.',
  'sch.nums': 'Click a number to show only those signs. Click the total to show all signs again.',
  'sch.bad': 'Signs that are flagged or have no copy. They stay here until they’re resolved.',
  'col.copy': 'Click a cell to type what the sign says. Break the lines where they break on the sign. It saves when you click away, every export uses it.',
  'col.ccopy': 'What your client typed in their review link. Click Use this to make it the sign’s copy. You can undo this.',
  'rv.nums': 'To check: signs nobody at Daymark has checked yet. Editing a sign clears its check. To action: client feedback not done yet. Click a number to show just those.',
  'rv.rest': 'Approves every sign without an answer yet.',
  'rv.chg': 'Puts the sign back to Draft for the next round.',
  'rv.new': 'Choose which signs go in: every sign, only signs not yet approved, or signs you pick.',
  'pd.nums': 'Counts sign types in each phase. Not ready means something is missing before it can go to the sign writer. Click a number to show just those.',
  'pd.gaps': 'Specs the sign writer still needs, eg. size or height. Add them on the sign type or the sign card.',
  'pd.art': 'No Dropbox artwork link yet. Add one for each sign type.',
  'pd.ph': 'Filter by phase. The same menu adds, renames and removes phases.',
  'c.rest': 'Approves every sign you haven’t answered yet, including its location and content.',
  'c.pos': 'Click the plan where this sign should go. Daymark will decide whether to move it.',
  'c.word': 'Daymark checks your text fits the sign before it’s made.'
};
const INFO_SVG = '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.1" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="7" cy="4.1" r=".85" fill="currentColor"/><path d="M7 6.2v4.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
const info = key => HINT[key] ? `<button type="button" class="hi" data-hint="${key}" aria-label="More about this" title="More about this">${INFO_SVG}</button>` : '';
const helpLine = key => (HELP[key] || {}).line || '';
const aboutBtn = key => HELP[key] ? `<button type="button" class="abl" data-about="${key}">${INFO_SVG}<span>${key === 'client' ? 'How to review' : 'About this page'}</span></button>` : '';
const helpKey = () => S.client ? 'client' : !S.pid ? 'home' : ({ plan: 'plan', types: 'types', system: 'types', index: 'schedule', schedule: 'schedule', review: 'review', production: 'production' })[S.stage] || null;

/* the pop-up: kept light (Vic, Dec 13). A title, one line, three numbered steps. The page line and the ⓘ notes carry the rest */
const POP = {
  home: { title: 'Welcome to Waymark', intro: 'Waymark is your wayfinding planning tool. Mark where signage and environmental graphics go on a floor plan. Spec each kind of sign, get your client’s sign-off and export the documents for the sign writer, all in one place.', flow: ['Plan', 'Sign types', 'Index', 'Review', 'Production'], steps: ['Click {New project}', 'Give it a name and the job code. Each project is one site, eg. Baywave', 'Drop in the architect’s floor plan PDF'], button: 'Let’s go' },
  plan: { eyebrow: 'Step 1 of 5', title: 'Make your marks', intro: 'Mark where every sign goes on the architect’s drawings. You don’t need to know the sign type yet. When the architect sends a revised plan, add it as a new revision and your marks carry over.', steps: ['Add the floor plan PDF and pick the pages to use', 'Press {S}, then click each spot where a sign goes', 'Click a mark to give it a name and copy', 'Draw zones around areas like the changing rooms. Signs group by zone'], next: 'Sign types' },
  types: { eyebrow: 'Step 2 of 5', title: 'Make the sign types', intro: 'A sign type is a kind of sign made the same way, eg. glass manifestations. Spec it once here, every sign of that type follows suit. It all goes into the Specification Document.', steps: ['Set up a sign type, then set its code: a letter and colour, eg. M for Manifestations', 'Fill in the size and height. The technical drawing draws itself', 'Add the specification details and Dropbox artwork link', 'Give each marked location its sign type from its card on the plan'], note: 'Need versions of a type? Add subtypes, eg. full privacy, half privacy or band. Got one sign that needs its own specs? Override them from its card.', next: 'Schedule' },
  schedule: { eyebrow: 'Step 3 of 5', title: 'Check the list', intro: 'Every sign in one place, with what it says and where it’s up to. Use it to fill the gaps, keep track of anything still up in the air.', steps: ['Filter by zone, status or {to resolve} from the column headings', 'Click a {Copy} cell to type what each sign says', 'Move each sign’s status along as it goes'], next: 'Review' },
  review: { eyebrow: 'Step 4 of 5', title: 'Check the plan', intro: 'Each sign gets three questions: is it in the right place, is the content correct, and anything else. The left panel takes you through each step.', steps: ['Check the signs yourself first, if you like', 'Click {Share with client}, or record their answers from a meeting', 'When answers come back, click {Start review} and lock in what’s right', 'Wrap up and start the next round for anything that changed'], next: 'Production' },
  production: { eyebrow: 'Step 5 of 5', title: 'Get it made', intro: 'A timeline of the phases, then every sign type, phase by phase, with its one next step.', steps: ['Add the sign writer, install date and a description for each phase', 'Click the red next step on each sign type', 'Issue the ready types, then tick each step as it happens', 'Open a type to tick off installs and note any snags'] },
  client: { title: 'The sign plan for [P]', intro: 'Daymark has shared the sign plan with you. Check where each sign goes and what it says.', steps: ['Add your name, then click {Start}. We’ll take you through each sign in turn', 'For each sign, answer: is the location correct, and is the content correct (the text, graphics and arrows)?', 'If not, say what should change. Marking a new position is optional', 'Click {Send to Daymark} when you’re done'], button: 'Got it' }
};
function openAbout(key) {
  const h = POP[key]; if (!h) return; const pn = esc((proj() || {}).name || 'this project'); const sub = s => esc(s).replace(/\[P\]/g, pn).replace(/\{([^}]+)\}/g, '‘$1’'); /* {name} = a button or view in the tool, shown in quotes */
  const { el, close } = modal(`<div class="about">${h.eyebrow ? `<div class="abeye">${esc(h.eyebrow)}</div>` : ''}<h2>${sub(h.title)}</h2><p class="abline">${sub(h.intro)}</p>
    ${h.flow ? `<div class="abflow">${h.flow.map((x, i) => `<span class="uip">${i + 1} ${esc(x)}</span>`).join('<i>→</i>')}</div>` : ''}
    <ol class="absteps">${h.steps.map((x, i) => `<li><i>${i + 1}</i><span>${sub(x)}</span></li>`).join('')}</ol>
    ${h.note ? `<p class="abnote">${sub(h.note)}</p>` : ''}
    <div class="abfoot">${typeof DMTOUR !== 'undefined' && DMTOUR[key] && !S.client ? '<button class="tlink abtour" id="abtour">Show me around this page →</button>' : '<span></span>'}<button class="btn red" data-close>${h.button || 'Got it'}</button></div></div>`);
  { const t = el.querySelector('#abtour'); if (t) t.onclick = () => { close(); setTimeout(() => dmTour(key), 250); }; }
  return { el, close };
}
/* opens by itself the first time you visit each page (per browser); the client view keys it per project */
function autoAbout() {
  const k = helpKey(); if (!k) return; const id = 'wm-about-' + k + (k === 'client' ? '-' + S.pid : '');
  try { if (localStorage.getItem(id)) return; localStorage.setItem(id, '1'); } catch (e) { return; }
  setTimeout(() => { if (helpKey() === k && !document.querySelector('#modal:not([hidden]) .about')) openAbout(k); }, 450);
}

/* the ⓘ note */
let hintEl = null;
function closeHint() { if (hintEl) { hintEl.remove(); hintEl = null; } }
function openHint(btn) {
  const key = btn.dataset.hint; if (hintEl && hintEl.dataset.k === key && hintEl._b === btn) return closeHint(); closeHint();
  const d = document.createElement('div'); d.className = 'hpop'; d.dataset.k = key; d._b = btn; d.textContent = HINT[key] || ''; document.body.appendChild(d); hintEl = d;
  const r = btn.getBoundingClientRect(), w = d.offsetWidth, hh = d.offsetHeight;
  let x = Math.min(Math.max(8, r.left + r.width / 2 - 24), innerWidth - w - 8), y = r.bottom + 8; if (y + hh > innerHeight - 8 || r.top > innerHeight * .66) y = r.top - hh - 8; d._at = Date.now();
  d.style.left = x + 'px'; d.style.top = y + 'px';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hint]'); if (b) { e.preventDefault(); e.stopPropagation(); openHint(b); return; }
  const a = e.target.closest('[data-about]'); if (a) { e.preventDefault(); e.stopPropagation(); closeHint(); openAbout(a.dataset.about); return; }
  if (hintEl && !e.target.closest('.hpop')) closeHint();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && hintEl) { closeHint(); e.stopPropagation(); } }, true);
addEventListener('scroll', () => { if (hintEl && Date.now() - hintEl._at > 300) closeHint(); }, true);
const LINK_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 9.5l3-3"/><path d="M7 4.5l1.2-1.2a2.6 2.6 0 0 1 3.7 3.7L10.7 8.2"/><path d="M9 11.5l-1.2 1.2a2.6 2.6 0 0 1-3.7-3.7L5.3 7.8"/></svg>';
const MAG_SVG = '<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><circle cx="5.5" cy="5.5" r="4.3" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8.7 8.7 12 12" stroke="currentColor" stroke-width="1.2"/></svg>';

/* ---------- Show me around: a short spotlight tour of the page you're on, for the Daymark side (Vic, Dec 22).
   Same look as the client tour. Steps that point at something not on screen are skipped ---------- */
const DMTOUR = {
  plan: [
    ['#armbtn', 'Place signs', 'Pick a sign type, then click the plan to place a sign. Press S for the same thing.'],
    ['#plist', 'Every sign on this plan', 'Grouped by sign type. Click a sign to open its card. Right-click for more.'],
    ['#insp', 'The sign card', 'Name, type, status, phase, then what goes on it and its spec. The strip beside it places the sign on the plan.'],
    ['#plbar', 'Plans and revisions', 'Switch floors, add a plan, or bring in a new revision. Your marks carry over.'],
    ['#kbtn', 'Search everything', 'Find any sign, sign type or zone. Press ⌘K from anywhere.']],
  types: [
    ['.tside', 'Your sign types', 'Each kind of sign made the same way. Click one to spec it. Drag to reorder.'],
    ['.sysb', 'The spec', 'Size, materials, fixing and drawing, set once for every sign of this type. Subtypes only hold what’s different.']],
  schedule: [
    ['.psh .psa', 'Where things are up to', 'Counts across the project. Click one to filter.'],
    ['.pch, .lhd', 'Sort and filter', 'Click a column heading to sort or filter by it.'],
    ['.prw[data-id] .opc', 'Open the sign card', 'Click here, or anywhere on the row, to open the sign. Right-click a row for more.']],
  review: [
    ['#cintro .ckflow', 'The review, step by step', 'Internal review, share with the client, their review, then review their feedback and wrap up. The step you’re on is open, with its one main button.'],
    ['#ctree', 'Every sign in the round', 'Black outline is Daymark’s check, coloured outline is the client’s answer, solid is locked in. Hover KEY for a reminder. Right-click a sign to clear answers.'],
    ['#insp', 'The sign card', 'What’s on the sign, then the questions. Client answers sit inside each question, with Daymark’s answer underneath.'],
    ['#cintro .ckbt', 'Incoming and History', 'Everything the client sent that’s waiting for you, and a full log of the round. Removed signs can be restored from History.']],
  production: [
    ['.ptl', 'Timeline', 'Each phase from when it went out to its install date. It fills as signs are installed.'],
    ['.phb .phdw, .phb .phh1', 'A phase', 'Who’s making it, when it’s due and what it covers. Click any of these to edit.'],
    ['.pnext', 'The next step', 'The one thing to do next for this sign type. Open the row for the full list.'],
    ['.pdg', 'Where it’s at', 'Approved, artworked, issued, proof and installed. Click a dot to tick it.']]
};
function dmTour(key, i = 0) {
  const L = DMTOUR[key || helpKey()] || []; const done = () => { const el = document.getElementById('wtour'); if (el) el.remove(); };
  for (; i < L.length; i++) { const e = document.querySelector(L[i][0]); if (e && e.offsetParent !== null) break; }
  if (i >= L.length) { done(); return; }
  const [sel, h, t] = L[i]; const e = document.querySelector(sel); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect();
  const left = L.slice(i + 1).filter(x => { const q = document.querySelector(x[0]); return q && q.offsetParent !== null; }).length;
  let el = document.getElementById('wtour'); if (!el) { el = document.createElement('div'); el.id = 'wtour'; document.body.appendChild(el); }
  const pad = 6, R = { l: r.left - pad, t: r.top - pad, w: r.width + pad * 2, h: Math.min(r.height + pad * 2, innerHeight - r.top) };
  const bw = 300; const right = R.l + R.w / 2 > innerWidth / 2;
  let bx = right ? R.l - bw - 18 : R.l + R.w + 18; if (bx < 12 || bx + bw > innerWidth - 12) bx = Math.max(12, Math.min(innerWidth - bw - 12, R.l)); const by = Math.max(60, Math.min(innerHeight - 220, (bx === R.l || bx === 12 || bx === innerWidth - bw - 12) && R.t + R.h + 12 < innerHeight - 200 ? R.t + R.h + 12 : R.t));
  el.innerHTML = `<div class="wtring" style="left:${R.l}px;top:${R.t}px;width:${R.w}px;height:${R.h}px"></div><div class="wtbub" style="left:${bx}px;top:${by}px;width:${bw}px"><div class="wmbh">Show me around</div><p><b>${h}</b><br>${t}</p><div class="wfr wfr2"><button class="tlink" id="wtskip">${left ? 'Skip the tour' : ''}</button><button class="wnx" id="wtnext">${left ? 'Next →' : 'Got it'}</button></div></div>`;
  el.querySelector('#wtnext').onclick = () => left ? dmTour(key, i + 1) : done(); el.querySelector('#wtskip').onclick = done;
}
/* a Help button in the top bar on every Daymark page: show me around, or read about the page */
function helpBtn() {
  const tr = document.querySelector('#top .tright'); if (!tr) return; let b = document.getElementById('hlpbtn');
  if (S.client || !S.pid) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'hlpbtn'; b.dataset.opener = ''; b.innerHTML = `${INFO_SVG}<span>Help</span>`; b.setAttribute('data-tip', 'Show me around this page, or read how it works'); tr.insertBefore(b, tr.firstChild);
    b.onclick = e => { e.stopPropagation(); const k = helpKey(); menuAt(b, [{ h: 'Help' }, ...(DMTOUR[k] ? [{ html: '<span class="gl">→</span><span class="lb">Show me around<span class="d">A quick tour of this page</span></span>', act: () => dmTour(k) }] : []), { html: '<span class="gl">ⓘ</span><span class="lb">About this page<span class="d">What it’s for and how to use it</span></span>', act: () => openAbout(k) }, { html: '<span class="gl">⌘</span><span class="lb">Search everything<span class="d">Press ⌘K from anywhere</span></span>', act: () => { const k2 = document.getElementById('kbtn'); if (k2) k2.click(); } }]); }; }
}
