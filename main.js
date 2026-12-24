/* WAYMARK: home, top bar, routing, search, keys, boot */
function renderHome() {
  const main = $('#main'); const ps = [...S.projects.values()].sort((a, b) => (b.updated || b.created || 0) - (a.updated || a.created || 0));
  const q = (H.q || '').toLowerCase(); const list = ps.filter(p => !q || ((p.jobCode || '') + ' ' + p.name).toLowerCase().includes(q));
  let V = main.querySelector(':scope > .wk.home');
  if (!V) { main.innerHTML = `<section class="view wk on home"><div class="float pbar"></div><div class="float pright"></div><div class="float psheet pwrap"></div></section>`; V = main.querySelector('.wk'); }
  const B = $('.pbar', V), R = $('.pright', V), E = $('.psheet', V);
  B.innerHTML = `<button class="on">Projects<kbd>${ps.length}</kbd></button><button id="newp" title="New project (N)">+ New project<kbd>N</kbd></button><button id="impb" title="Bring in a project from a backup file">Import backup</button>`;
  if (!R.querySelector('#hq')) { R.innerHTML = `<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><circle cx="5.5" cy="5.5" r="4.3" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8.7 8.7 12 12" stroke="currentColor" stroke-width="1.2"/></svg><input id="hq" placeholder="Find a project" autocomplete="off" aria-label="Find a project">`; const hq = $('#hq', R); hq.value = H.q || ''; hq.oninput = () => { H.q = hq.value; renderHome(); }; hq.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { hq.value = ''; H.q = ''; hq.blur(); renderHome(); } }; }
  const row = p => { const st = p.stats || {}; return `<div class="prw hm" data-p="${p.id}"><span class="cd">${esc(p.jobCode || '')}</span><div class="nm"><div class="t">${esc(p.name || 'Untitled')}</div><div class="m">${st.signs != null ? `${st.signs} ${st.signs === 1 ? 'sign' : 'signs'}${st.unassigned ? ' · ' + st.unassigned + (st.unassigned === 1 ? ' marked location' : ' marked locations') : ''}${st.resolve ? ` · <span class="fx">${st.resolve} to resolve</span>` : ''}` : 'Open it once to bring it into this version'}</div></div><span class="qy">${esc(fmtDate(p.updated || p.created))}${p.updatedBy ? `<small data-tip="${esc('Last changed by ' + p.updatedBy + (p.createdBy ? '. Started by ' + p.createdBy : ''))}">${esc(p.updatedBy)}</small>` : ''}</span><button class="pm gop" data-pm="${p.id}" data-opener aria-label="Project options" title="Rename, back up or delete">···</button><span class="go">${'<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1.5 6h8.5M6.5 2.5 10 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'}</span></div>`; };
  const add = H.adding ? `<div class="hadd"><input id="npn" placeholder="Project name, eg. Baywave Aquatic Centre"><input class="mono" id="npc" placeholder="Job code" maxlength="16"><button class="btn red" id="npgo">Make project</button><button class="tlink mid" id="npx">Cancel</button>${H.pdf ? `<span class="hpdf">Starts with ${esc(H.pdf.name)}</span>` : ''}</div>` : '';
  E.innerHTML = `<div class="psh">${aboutBtn('home')}<div><h1>Projects${ps.length ? `<sup>${ps.length}</sup>` : ''}</h1><p>${esc(helpLine('home'))} Drop a plan PDF here to start a new project, or <button class="tlink" id="impb2" title="Bring in a project from a backup file">import a project backup</button>${info('home.import')}.</p></div><div class="psa">${H.adding ? '' : '<button class="btn red" id="newp2">+ New project</button>'}</div></div>${add}
    <div class="pch hm"><span>Job${info('home.job')}</span><span>Project</span><span>Updated</span><span></span><span></span></div>
    ${list.map(row).join('') || `<div class="pempty">${ps.length ? `No project matches “${esc(H.q)}”.` : 'No projects yet.<small>Drop a plan PDF here or use New project to start.</small>'}</div>`}`;
  const start = () => { H.adding = true; renderHome(); $('#npn').focus(); };
  $('#newp', B).onclick = start; $('#impb', B).onclick = () => importBackup(); const n2 = $('#newp2', E); if (n2) n2.onclick = start; const ib2 = $('#impb2', E); if (ib2) ib2.onclick = () => importBackup();
  if (H.adding) { const go = () => { const name = $('#npn').value.trim(); if (!name) return $('#npn').focus(); const p = { id: uid('p'), name, jobCode: $('#npc').value.trim(), created: now(), updated: now(), createdBy: S.meName || '', updatedBy: S.meName || '', model: 3, spotN: 1, stats: {} }; putProject(p); H.adding = false; location.hash = 'project-' + p.id; if (H.pdf) { const f = H.pdf; H.pdf = null; setTimeout(() => uploadPlanFlow(f), 400); } }; $('#npgo').onclick = go; $('#npx').onclick = () => { H.adding = false; H.pdf = null; renderHome(); }; $$('.hadd input').forEach(i => i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') { H.adding = false; H.pdf = null; renderHome(); } }); }
  $$('.prw.hm', E).forEach(r => r.onclick = e => { if (e.target.closest('[data-pm]')) return; location.hash = 'project-' + r.dataset.p; });
  $$('[data-pm]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const p = S.projects.get(b.dataset.pm); menuAt(b, [{ html: '<span class="gl"></span>Rename', act: () => editProject(p) }, { html: '<span class="gl"></span>Back up project<small>one file, with plans and images</small>', act: () => backupProject(p) }, { sep: 1 }, { html: '<span class="gl"></span>Delete project', danger: 1, act: () => deleteProject(p) }]); });
  autoAbout();
  main.ondragover = e => { e.preventDefault(); }; main.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /\.json$/i.test(f.name)) { importBackup(f); return; } if (f && /pdf/i.test(f.type)) { H.pdf = f; H.adding = true; renderHome(); $('#npn').value = f.name.replace(/\.pdf$/i, ''); $('#npn').focus(); $('#npn').select(); } };
}
const H = { q: '', adding: false, pdf: null };
async function editProject(p) { const v = await ask('Project details', [{ label: 'Project name', value: p.name || '' }, { label: 'Job code (optional)', value: p.jobCode || '', mono: 1, max: 16 }]); if (!v) return; putProject({ ...S.projects.get(p.id), name: v[0] || p.name, jobCode: v[1] }); render(); }
async function deleteProject(p) {
  if (!await confirmBox('Delete ' + (p.name || 'this project') + '?', 'Every plan, sign, round and comment in it goes. This cannot be undone.', 'Delete project')) return;
  const pid = p.id; for (const col of [...Object.keys(COLS), 'designs', 'instances']) { try { const snap = await S.db.collection(`projects/${pid}/${col}`).get(); for (const d of snap.docs) await S.db.doc(`projects/${pid}/${col}/${d.id}`).delete(); } catch (e) { } }
  await queueWrite('projects/' + pid, () => S.db.doc('projects/' + pid).delete()); S.projects.delete(pid); renderHome(); toast('Project deleted.');
}

/* ---------- top bar ---------- */
/* the real Daymark wordmark and beacon (Vic, Dec 22) */ const DMWM = 'M268.027 53.8929H257.221V1.13526H268.027V21.4077L282.028 1.13526H294.375L278.638 23.7487L295.097 53.8929H282.751L271.944 33.4442L268.047 39.0853L268.027 53.8929ZM252.175 53.8929H240.477L233.332 37.3083H226.402V53.8929H215.595V1.13526H232.339C235.74 1.06416 239.107 1.85282 242.152 3.43397C244.895 4.88013 247.182 7.11679 248.744 9.87885C250.328 12.7115 251.141 15.9421 251.095 19.2218C251.149 22.2943 250.452 25.3306 249.068 28.0429C247.724 30.6254 245.742 32.785 243.328 34.2974L252.175 53.8929ZM226.402 11.691V26.7596H232.339C234.788 26.7596 236.724 26.0827 238.147 24.7288C238.861 24.0253 239.421 23.1689 239.788 22.2184C240.155 21.2678 240.321 20.2456 240.275 19.2218C240.32 18.1992 240.154 17.1783 239.787 16.229C239.42 15.2798 238.86 14.4245 238.147 13.7218C236.729 12.3679 234.793 11.691 232.339 11.691H226.402ZM0 53.8929V1.13526H14.6563C18.6199 1.06555 22.501 2.32067 25.7329 4.71731C28.9981 7.17346 31.5654 10.5068 33.1623 14.3635C34.9025 18.5048 35.7797 22.985 35.7356 27.507C35.773 32.0336 34.8865 36.5166 33.1353 40.6577C31.5413 44.5162 28.9734 47.8503 25.7058 50.3038C22.4755 52.7036 18.5933 53.9591 14.6292 53.8859L0 53.8929ZM14.6563 42.9635C16.4461 42.9412 18.1708 42.2594 19.5259 41.0385C21.1693 39.5753 22.4251 37.6961 23.1731 35.5808C24.1154 33.0074 24.574 30.2686 24.5239 27.5141C24.574 24.7596 24.1154 22.0208 23.1731 19.4474C22.4235 17.333 21.1679 15.4541 19.5259 13.9897C18.1708 12.7688 16.4461 12.087 14.6563 12.0647H11.1914V42.9635H14.6563ZM101.466 53.8929H90.2812V35.8064L74.6118 1.13526H86.8096L95.9073 22.6135H96.1234L105.072 1.13526H117.128L101.466 35.8064V53.8929ZM179.482 1.14231L168.675 53.8859H180.002L181.981 43.309H197.218L199.19 53.8859H210.523L199.717 1.14231H179.482ZM191.72 13.6654L195.367 33.2115H183.885L187.526 13.6654H191.72ZM47.3795 1.14231L36.5731 53.8859H47.9131L49.8853 43.309H65.1359L67.1148 53.8859H78.4481L67.6416 1.14231H47.3795ZM59.6178 13.6654L63.2583 33.2115H51.7764L55.3831 13.6654H59.6178ZM151.567 1.13526L142.47 23.107H142.334L133.237 1.13526H121.14V53.8929H131.913V25.2788H132.068L140.247 43.3583H144.536L152.715 25.2788H152.871V53.8929H163.637V1.13526H151.567ZM313.779 6.27564C322.167 6.27564 328.982 15.8019 328.982 27.507C328.982 39.2122 322.167 48.7526 313.779 48.7526C305.39 48.7526 298.582 39.2263 298.582 27.507C298.582 15.7878 305.397 6.26859 313.779 6.26859V6.27564ZM313.779 0C302.054 0 292.551 12.3186 292.551 27.5C292.551 42.6814 302.054 55 313.779 55C325.504 55 335 42.7026 335 27.507C335 12.3115 325.504 0.00705128 313.779 0.00705128V0ZM318.736 31.2724C320.067 30.4401 321.153 29.2426 321.877 27.8103C322.631 26.3258 323.017 24.6675 322.998 22.9872C323.037 21.6702 322.806 20.3597 322.32 19.1436C321.835 17.9274 321.105 16.8338 320.182 15.9359C318.304 14.1026 315.85 13.1859 312.82 13.1859H305.89V41.8353H311.739V32.866H313.252L317.082 41.8353H323.572L318.736 31.2724ZM315.994 25.9981C315.118 26.7937 313.979 27.201 312.82 27.1333H311.739V18.9256H312.82C313.973 18.8544 315.108 19.2453 315.994 20.0186C316.382 20.3971 316.687 20.8595 316.886 21.3734C317.086 21.8873 317.175 22.4404 317.149 22.9942C317.173 23.553 317.082 24.1107 316.883 24.63C316.684 25.1492 316.381 25.6181 315.994 26.0051V25.9981Z'; const BEACON = '<svg width="12" height="13" viewBox="0 0 114 126" aria-hidden="true"><path d="M114 125.06L82.096 0H31.904L0 125.06H114Z" fill="var(--red)"/></svg>';
function renderTop() {
  const p = S.pid && proj();
  const br = $('#brand'), pb = $('#proj'), sep = $('#bsep');
  const BY = '<span class="wmby">by <svg viewBox="0 0 335 55" height="11" aria-label="Daymark"><path fill="#DE201F" d="'+DMWM+'"/></svg></span>';
  br.innerHTML = BEACON + '<span class="wm">WAYMARK</span>'; /* the client sees WAYMARK too (Vic, Dec 22) */ br.title = S.client ? '' : 'All projects';
  br.onclick = S.client ? null : () => { location.hash = ''; };
  pb.hidden = sep.hidden = !p;
  if (p) { pb.title = (p.jobCode ? p.jobCode + ' · ' : '') + (p.name || ''); pb.innerHTML = `<span class="pn">${esc(p.name || (S.projLoaded ? 'Project not found' : ''))}</span>${p.jobCode ? `<span class="job">${esc(p.jobCode)}</span>` : ''}`; }
  /* by DAYMARK sits in the right-hand corner, left of the colour modes (Vic, Dec 22) */
  if (typeof helpBtn === 'function') helpBtn();
  { let by = $('#wmbyr'); const th = $('#theme'); if (S.client && th) { if (!by) { by = document.createElement('div'); by.id = 'wmbyr'; by.innerHTML = BY; th.before(by); } } else if (by) by.remove(); }
  /* WAYMARK first, then the project (Vic, Dec 22). Clients see the project and what the page is for */
  document.title = S.client ? ('Sign review' + (p && p.name ? ' · ' + p.name : '')) : ('WAYMARK' + (p && p.name ? ' · ' + p.name : ''));
  $$('#theme button').forEach(b => b.classList.toggle('on', b.dataset.th === effTheme()));
  const xb = $('#exportBtn');
  if (S.client && isTeam()) { $('#stages').innerHTML = `<span class="cl-lbl">Previewing as client</span><button class="cl-exit" id="clExit">Back to WAYMARK</button>`; $('#clExit').onclick = exitPreview; br.onclick = exitPreview; br.title = 'Back to WAYMARK'; }
  else if (S.client) { $('#stages').innerHTML = `<span class="cl-lbl">Client review</span>`; }
  if (S.client) { $('#kbtn').hidden = true; xb.hidden = true; pb.onclick = null; pb.classList.add('ro'); return; }
  pb.classList.remove('ro'); $('#kbtn').hidden = false; xb.hidden = !p;
  const cur = curStage();
  $('#stages').innerHTML = p ? STAGES.map(([k, n]) => { const b = k === 'review' && typeof backFromClient === 'function' ? backFromClient() : 0; return `<button class="${cur === k ? 'on' : ''}" data-st="${k}"${b ? ` title="${b} from the client to sort"` : ''}>${n}${b ? `<i class="stb">${b}</i>` : ''}</button>`; }).join('') : '';
  pb.onclick = () => menuAt(pb, [{ h: (p.jobCode ? p.jobCode + ' · ' : '') + (p.name || '') }, ...(p.createdBy || p.updatedBy ? [{ html: `<span class="mwho">${p.createdBy ? 'Started by ' + esc(p.createdBy) + (p.created ? ', ' + esc(fmtDate(p.created)) : '') : ''}${p.createdBy && p.updatedBy ? '<br>' : ''}${p.updatedBy ? 'Last changed by ' + esc(p.updatedBy) + (p.updated ? ', ' + esc(fmtDate(p.updated)) : '') : ''}</span>`, dis: 1 }] : []), { html: 'Project details', act: () => editProject(p) }, { html: 'Keyboard shortcuts<small>?</small>', act: shortcuts }, { sep: 1 }, { html: '← All projects', act: () => { location.hash = ''; } }]);
  xb.onclick = () => { const ph = S.stage === 'production' && PR.ph !== 'all' ? PR.ph : null; exportMenu(xb, ph ? { ph } : null, ph ? ['plans', 'frames', 'review', 'art', 'schedule', 'types', 'spec', 'csv'] : ['plans', 'frames', 'review', 'art', 'schedule', 'types', 'spec', 'csv', 'backup'], ph ? 'Spec, schedule and data for ' + phName(ph) + ' only' : ''); };
}
const curStage = () => ['index', 'system', 'schedule'].includes(S.stage) ? 'schedule' : S.stage;
const THEMES = ['light', 'dark', 'red'];
const effTheme = () => THEMES.includes(document.documentElement.dataset.theme) ? document.documentElement.dataset.theme : 'light';
function setTheme(t, quiet) {
  const was = effTheme(); document.documentElement.dataset.theme = t; try { localStorage.setItem('wm-theme', t); } catch (e) { }
  $$('#theme button').forEach(b => b.classList.toggle('on', b.dataset.th === t));
  if (t === 'red' && was !== 'red' && !quiet && !RM) seeingRed();
  if (typeof P !== 'undefined' && P.pv) P.pv.draw(); if (typeof C !== 'undefined' && C.pv) C.pv.draw();
}
function toggleTheme() { setTheme(THEMES[(THEMES.indexOf(effTheme()) + 1) % 3]); }
function seeingRed() {
  const el = $('#sred');
  el.innerHTML = `<div class="sr"><span>Seeing red</span></div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(seeingRed.t); seeingRed.t = setTimeout(() => el.classList.remove('on'), 1600);
}
$('#theme').onclick = e => { const b = e.target.closest('[data-th]'); if (b) setTheme(b.dataset.th); };
function shortcuts() { modal(`<h2>Keyboard shortcuts</h2><div class="keys">${[['S', 'Place signs'], ['V', 'Select'], ['H', 'Pan (or hold Space)'], ['Z  A  N  L', 'Zone, shading, note, line'], ['I', 'Show or hide the sign list'], ['Enter', 'Edit the selected sign’s copy'], ['Tab', 'In sign copy: next sign'], ['F', 'Fit the plan'], ['D', 'Fade the drawing'], ['T', 'Change the colour theme'], ['Delete', 'Delete what is selected'], ['⌘Z', 'Undo (Shift+⌘Z redo)'], ['Esc', 'Stop, or close the card'], ['⌘K', 'Search everything'], ['1 – 5', 'Plan, Sign types, Index, Review, Production']].map(([k, l]) => `<div><kbd>${k}</kbd><span>${l}</span></div>`).join('')}</div>`); }

/* ---------- routing ---------- */
function setStage(st) { closeMenus(); if (st === 'system') st = 'types'; else if (st === 'index') { SCH.sub = 'all'; st = 'schedule'; } S.stage = st; if (S.pid) { try { localStorage.setItem('wm-stage-' + S.pid, st); } catch (e) { } history.replaceState(null, '', '#project-' + S.pid + (st === 'plan' ? '' : '/' + st)); } render(); }
function route() {
  const h = location.hash.slice(1); let m;
  if ((m = /^review-([A-Za-z0-9]+)$/.exec(h))) { S.client = true; openProject(m[1]); }
  else if ((m = /^project-([A-Za-z0-9]+)(?:\/(\w+))?$/.exec(h))) { markTeam(); const was = S.client; S.client = false; if (S.pid !== m[1] || was) { if (S.pid) flushTouch(); let st = m[2]; /* opening a project always starts on Plan (Vic, Dec 14). Coming back from the client preview returns to where you were */ if (!st && was) { try { st = localStorage.getItem('wm-stage-' + m[1]); } catch (e) { } } if (st === 'system') st = 'types'; else if (st === 'index') { SCH.sub = 'all'; st = 'schedule'; } S.stage = STAGES.some(x => x[0] === st) ? st : 'plan'; P.sel = new Set(); P.mk = null; P.zoneF = ''; P.align = null; SYS.sel = null; RV.sel = null; } else if (m[2]) { let st = m[2]; if (st === 'system') st = 'types'; else if (st === 'index') { SCH.sub = 'all'; st = 'schedule'; } S.stage = st; } if (was) $('#main').innerHTML = ''; openProject(m[1]); }
  else { markTeam(); S.client = false; if (S.pid) flushTouch(); openProject(null); }
  render();
}
let lastStage = null;
function render() {
  renderTop(); const main = $('#main'); document.body.dataset.stage = S.client ? 'client' : S.pid ? S.stage : 'home';
  const key = S.client ? 'client' : S.pid ? S.stage : 'home';
  if (key !== lastStage) { if (P.pv && key !== 'plan') { P.pv.destroy(); P.pv = null; } if (C.pv && key !== 'client') { C.pv.destroy(); C.pv = null; } main.innerHTML = ''; main.onclick = null; main.ondragover = null; main.ondrop = null; lastStage = key; }
  if (!S.pid) return renderHome();
  if (S.pid && S.projLoaded && !S.projects.has(S.pid) && S.db) { main.innerHTML = '<div class="page"><div class="sheet-empty"><h3>Project not found</h3><p>It may have been deleted.</p><button class="btn" onclick="location.hash=\'\'">All projects</button></div></div>'; lastStage = 'nf'; return; }
  if (S.client) return renderClient();
  ({ plan: renderPlanStage, types: renderTypesStage, schedule: renderSchedule, review: renderReview, production: renderProduction })[S.stage]();
}
let pending = false;
onChange(q => {
  if (q.has('projects') && !S.pid) { render(); return; }
  const ae = document.activeElement;
  if (ae && ae.closest('#main') && /INPUT|TEXTAREA/.test(ae.tagName) && !/checkbox|radio|range/.test(ae.type || '')) { renderTop(); pending = true; return; }
  render();
});
document.addEventListener('focusout', () => setTimeout(() => { const ae = document.activeElement; if (pending && !(ae && /INPUT|TEXTAREA/.test(ae.tagName) && ae.closest('#main'))) { pending = false; render(); } }, 0));

/* ---------- search (Cmd/Ctrl+K) ---------- */
function palette() {
  closeMenus(); const box = document.createElement('div'); box.className = 'pal'; box.innerHTML = `<input placeholder="${S.pid ? 'Search signs, types, plans, or go to a stage' : 'Find a project'}" aria-label="Search"><div class="pres"></div>`; document.body.appendChild(box);
  const inp = box.querySelector('input'), res = box.querySelector('.pres'); let items = [], k = 0;
  const build = () => {
    const q = inp.value.trim().toLowerCase(); const out = [];
    if (!S.pid) for (const p of S.projects.values()) out.push({ l: `<span class="mono">${esc(p.jobCode || '')}</span>${esc(p.name)}`, t: (p.jobCode + ' ' + p.name), go: () => location.hash = 'project-' + p.id });
    if (!S.pid) out.push({ l: '<span class="mono">↑</span>Import a project backup', t: 'import backup restore project', go: () => importBackup() });
    else {
      STAGES.forEach(([s, n], i) => out.push({ l: `<span class="mono">${i + 1}</span>${n}`, t: n + ' stage', go: () => setStage(s) }));
      for (const s of liveSigns().sort(byCode)) out.push({ l: `<span class="mono">${esc(code(s))}</span>${esc(s.copy || s.note || (s.t ? 'No copy yet' : 'Marked location'))}<small>${esc(planName(s.plan))}</small>`, t: code(s) + ' ' + s.copy + ' ' + (s.note || '') + ' ' + ((typeOf(s.t) || {}).name || ''), go: () => showSignOnPlan(s.id) });
      for (const t of typesSorted()) out.push({ l: `<span class="mono">${esc(t.letter)}</span>${esc(t.name)}<small>sign type</small>`, t: t.letter + ' ' + t.name + ' type', go: () => { SYS.sel = t.id; setStage('system'); } });
      for (const p of plansSorted()) out.push({ l: `<span class="mono">▭</span>${esc(p.name)}<small>plan</small>`, t: p.name + ' plan', go: () => { S.plan = p.id; setStage('plan'); } });
      if (curPlan()) out.push({ l: `<span class="mono">+</span>Add a drawing to ${esc(curPlan().name)}<small>piece</small>`, t: 'add drawing piece plan join', go: () => { setStage('plan'); addPieceFlow(curPlan()); } }); out.push({ l: '<span class="mono">+</span>Add as a new plan<small>from a PDF</small>', t: 'upload plan pdf add new', go: () => uploadPlanFlow() }, { l: '<span class="mono">+</span>New sign type', t: 'new sign type', go: () => { setStage('system'); newTypeFlow(); } }); out.push({ l: '<span class="mono">↓</span>Back up this project<small>one file</small>', t: 'back up backup project save export move', go: () => backupProject(proj()) });
    }
    items = q ? out.filter(i => i.t.toLowerCase().includes(q)).slice(0, 30) : out.slice(0, 12); k = 0; paint();
  };
  const paint = () => { res.innerHTML = items.map((i, n) => `<button class="${n === k ? 'on' : ''}" data-n="${n}">${i.l}</button>`).join('') || '<div class="none">Nothing found</div>'; };
  const close = () => box.remove();
  inp.oninput = build; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'ArrowDown') { k = Math.min(items.length - 1, k + 1); paint(); e.preventDefault(); } if (e.key === 'ArrowUp') { k = Math.max(0, k - 1); paint(); e.preventDefault(); } if (e.key === 'Enter' && items[k]) { close(); items[k].go(); } };
  res.onclick = e => { const b = e.target.closest('[data-n]'); if (b) { close(); items[+b.dataset.n].go(); } };
  box.onpointerdown = e => e.stopPropagation(); setTimeout(() => addEventListener('pointerdown', close, { once: true }), 0);
  build(); inp.focus();
}

/* ---------- keys ---------- */
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; $('#modal').innerHTML = ''; return; }
  if (typeof PO !== 'undefined' && PO.open) { if (e.key === 'Escape') { closeMenus(); closePlans(); } return; }
  const ae = document.activeElement; if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) { if (e.key === 'Escape') ae.blur(); return; }
  if (!$('#modal').hidden || $('.pal')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !S.client) { e.preventDefault(); palette(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && S.pid && !S.client) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && S.pid && !S.client) { e.preventDefault(); redo(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!S.pid) { if (e.key.toLowerCase() === 'n') { e.preventDefault(); H.adding = true; renderHome(); $('#npn').focus(); } return; }
  if (S.client) { if (e.key === 'Escape' && typeof C !== 'undefined' && C.wmode !== 'sign') { C.sel = null; renderClient(); } return; } /* Escape never throws a client out of the sign they're on (Vic, Dec 24) */
  if (e.key === '?') return shortcuts();
  if (/^[1-5]$/.test(e.key)) return setStage(STAGES[+e.key - 1][0]);
  if ((e.key === 't' || e.key === 'T') && S.stage !== 'plan') return toggleTheme();
  if (S.stage === 'plan' && P.pv) planKey(e);
});
const spaceOff = () => { P.space = false; const st = document.getElementById('stage'); if (st) st.classList.remove('spacepan'); };
addEventListener('keyup', e => { if (e.key === ' ') { if (P.space) e.preventDefault(); spaceOff(); } });
addEventListener('blur', spaceOff);
addEventListener('hashchange', route);
$('#kbtn').onclick = () => palette();
$('#stages').onclick = e => { const b = e.target.closest('[data-st]'); if (b) setStage(b.dataset.st); };

(async function boot() {
  try { const th = localStorage.getItem('wm-theme'); setTheme(THEMES.includes(th) ? th : 'light', true); } catch (e) { setTheme('light', true); }
  route();
  if (!window.claude || !window.claude.use) { S.projLoaded = true; render(); return; }
  const [db, assets, user, downloads] = await Promise.all(['db', 'assets', 'user', 'downloads'].map(n => claude.use(n).catch(() => null)));
  S.db = db; S.assets = assets; S.user = user; S.downloads = downloads;
  if (user) { try { S.me = await user.id(); } catch (e) { } /* the signed-in person's name, to note who made and changed a project (Vic, Dec 23) */ try { const ps = await user.profiles([S.me]); S.meName = (ps && ps[S.me] && ps[S.me].name) || ''; } catch (e) { } }
  if (!db) { S.projLoaded = true; render(); return; }
  subProjects(); const pid = S.pid; S.pid = null; openProject(pid); render();
})();

/* team members get a way out of the client preview; real clients (who never open the tool itself) do not see it */
function markTeam() { try { localStorage.setItem('wm-team', '1'); } catch (e) { } }
/* a real client link (/review/ on the hosted site) never shows the team's preview bar, even in a browser the team has used (Vic, Dec 22) */
function isTeam() { if (/^\/review(\/|$)/.test(location.pathname)) return false; try { if (localStorage.getItem('wm-team')) return true; for (let i = 0; i < localStorage.length; i++) if (/^wm-(stage|fade|list)/.test(localStorage.key(i))) return true; } catch (e) { } return false; }
function exitPreview() { location.hash = 'project-' + S.pid + '/review'; }
/* hover tips everywhere, styled like the plan toolbar's (Vic, Dec 22). Any element with data-tip, or a title, gets one.
   Titles turn into tips on first hover so the browser's slow grey box never shows. The toolbar and icon keep their own CSS tips */
(() => {
  let tip = null, cur = null, timer = 0, lastHide = 0;
  const box = () => tip || (tip = Object.assign(document.createElement('div'), { id: 'wmtip', role: 'tooltip' }), document.body.appendChild(tip), tip);
  const hide = () => { clearTimeout(timer); if (cur) lastHide = Date.now(); cur = null; if (tip) tip.classList.remove('on'); };
  const show = el => { const t = box(); t.textContent = el.dataset.tip; t.classList.add('on'); const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8, up = false; if (y + h > innerHeight - 8) { y = r.top - h - 8; up = true; }
    x = Math.max(8, Math.min(innerWidth - w - 8, x)); t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.toggle('up', up);
    t.style.setProperty('--ax', Math.max(10, Math.min(w - 10, r.left + r.width / 2 - x)) + 'px'); };
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-tip],[title]');
    if (!el || el === cur) return; if (!(el instanceof HTMLElement) || el.matches('input,textarea,select,iframe') || el.closest('.itools,.hic')) { hide(); return; }
    if (el.hasAttribute('title')) { const v = el.getAttribute('title'); el.removeAttribute('title'); if (!v) return; el.dataset.tip = v; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', v); }
    if (!el.dataset.tip) return; hide(); cur = el; timer = setTimeout(() => cur === el && el.isConnected && show(el), Date.now() - lastHide < 400 ? 60 : 450);
  }, true);
  document.addEventListener('pointerout', e => { if (cur && (!e.relatedTarget || !cur.contains(e.relatedTarget))) hide(); }, true);
  /* a tip whose button has gone (the page redrew) goes too (Vic, Dec 24) */ setInterval(() => { if (cur && !cur.isConnected) hide(); else if (!cur && tip && tip.classList.contains('on')) tip.classList.remove('on'); }, 400);
  ['pointerdown', 'keydown', 'wheel'].forEach(k => document.addEventListener(k, hide, true)); addEventListener('scroll', hide, true); addEventListener('blur', hide);
})();
