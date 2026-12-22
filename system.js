/* Stage 2: System. Sign types, their parts, subtypes and fabrication specs */
const SYS = { sel: null, edit: null, zf: '' };
const PART_NAMES = ['Base', 'Text', 'Graphic', 'Returns', 'Pictograms and arrows', 'Fabricated letters', 'Frame or tray', 'Backer', 'Light box', 'Logo'];

function renderSystem() {
  const main = $('#main'); const ts = typesSorted();
  if (SYS.sel && !S.types.has(SYS.sel)) SYS.sel = null;
  if (!SYS.sel && ts.length) return renderSysCards(main, ts);
  const t = S.types.get(SYS.sel);
  main.innerHTML = `<div class="body">
    <aside class="rail"><div class="tree" id="systree">
      <button class="lnk sysback" id="sysback">← All sign types</button>
      <section class="lsec"><div class="grp"><span>Sign types</span><small>${ts.length}</small></div>
      ${ts.map(x => { const n = signsOf(x.letter).length; return `<div class="row trow ${x.id === SYS.sel ? 'sel' : ''}" data-t="${x.id}"><span class="ic">${shapeIcon(x.shape, 11)}</span><span class="cd">${esc(x.letter)}</span><span class="cp has">${esc(pluralName(x.name))}${(x.alts || []).length ? `<em class="soft">${x.alts.length} subtype${x.alts.length > 1 ? 's' : ''}</em>` : ''}</span><span class="ar mono n">${n}</span></div>`; }).join('') || '<div class="empty">No sign types yet.</div>'}
      </section></div>
      ${ts.length ? '<div class="rfoot"><button class="addbtn" id="newtype">+ New sign type</button></div>' : ''}</aside>
    <section class="sheet" id="sheet">${t ? typeSheet(t) : `<div class="sheet-empty"><h3>Set up your sign system</h3><p>A sign type is a family of signs made the same way, like a Blade or a Glazing band. Give it a letter and its signs are numbered B1, B2 and so on.</p><button class="btn pri" id="newtype2">+ New sign type</button></div>`}</section></div>`;
  const sb = $('#sysback'); if (sb) sb.onclick = () => { SYS.sel = null; SYS.edit = null; renderSystem(); };
  ($('#newtype') || {}).onclick = newTypeFlow; const n2 = $('#newtype2'); if (n2) n2.onclick = newTypeFlow;
  $('#systree').onclick = e => { const r = e.target.closest('[data-t]'); if (r) { SYS.sel = r.dataset.t; SYS.edit = null; renderSystem(); } };
  if (t) bindTypeSheet(t);
}
/* the overview: every sign type as a small card, so the system reads at a glance; click a card for its full spec */
function renderSysCards(main, ts) {
  /* zone filter: only the types used in that zone, counted in that zone */
  const zs = plansSorted().flatMap(pl => zonesOn(pl.id).map(z => ({ z, pl }))); const multi = new Set(zs.map(x => x.pl.id)).size > 1;
  if (SYS.zf && SYS.zf !== 'none' && !zs.some(x => x.z.id === SYS.zf)) SYS.zf = '';
  const inF = sg => !SYS.zf ? true : SYS.zf === 'none' ? !zoneOf(sg) : (zoneOf(sg) || {}).id === SYS.zf;
  const allS = ts.flatMap(t => signsOf(t.letter)); const outside = allS.filter(sg => !zoneOf(sg)).length;
  const sOf = t => signsOf(t.letter).filter(inF);
  const zchip = (k, l, n) => `<button class="${(SYS.zf || '') === k ? 'on' : ''}" data-zf="${k}">${esc(l)} <span class="n">${n}</span></button>`;
  const zbar = zs.length ? `<div class="phbar zfbar">${zchip('', 'All zones', allS.length)}${zs.map(({ z, pl }) => zchip(z.id, (z.name || 'Zone') + (multi ? ' · ' + pl.name : ''), allS.filter(sg => (zoneOf(sg) || {}).id === z.id).length)).join('')}${outside ? zchip('none', 'Outside zones', outside) : ''}</div>` : '';
  if (SYS.zf) ts = ts.filter(t => sOf(t).length);
  const total = ts.reduce((a, t) => a + sOf(t).length, 0);
  const facts = t => [sizeStr(t), t.mount, (t.parts || []).map(p => p.material).filter(Boolean)[0]].filter(Boolean).slice(0, 3);
  main.innerHTML = `<div class="syscards">${bigHead('System', 'Sign types, their subtypes and how each is made. Specs here apply to every sign of a type, and can be overridden per sign.')}
    <div class="sch"><h2>Sign types <small>${ts.length}</small></h2><span class="scnt">${total} ${total === 1 ? 'sign' : 'signs'} ${SYS.zf ? 'in this zone' : 'on the plans'}</span><button class="btn pri" id="newtype">+ New sign type</button></div>${zbar}
    <div class="cgrid">${ts.length ? '' : SYS.zf ? '<p class="soft">No sign types in this zone yet.</p>' : '<div class="lnext sysnext"><span class="dzstep">Step 3 of 3</span><p>Group your marks into sign types, like Blade, Glass manifestation or Room ident. Each type holds the specs for making it.</p><p>Make one here with <b>+ New sign type</b>, or on the plan select some marks and choose <b>Make sign type</b>.</p></div>'}${ts.map(t => { const n = sOf(t).length, na = (t.alts || []).length, f = facts(t), iss = sOf(t).filter(x => issues(x).length).length;
      return `<button class="tcard" data-t="${t.id}">
        ${t.mockup || t.art || refList(t)[0] ? `<span class="tim"><img src="${blobUrl(t.mockup || t.art || refList(t)[0])}" alt=""></span>` : `<span class="tim sk">${typeSketch(t)}</span>`}
        <span class="th"><span class="pill"${pillSty(t)}>${esc(t.letter)}</span><span class="nm">${esc(pluralName(t.name))}</span></span>
        ${t.desc ? `<span class="ds">${esc(t.desc)}</span>` : ''}
        <span class="fx">${f.length ? f.map(x => `<span>${esc(x)}</span>`).join('') : '<span class="soft">No specs yet</span>'}</span>
        ${na ? `<span class="sub"><span class="sl">Subtypes</span>${[{ id: '', name: stdName(t) }, ...t.alts].map(a => { const c = sOf(t).filter(x => (x.alt || '') === a.id).length; return `<span class="sr"><span class="mono">${esc(t.letter + (a.id ? altCode(t, a) : ''))}</span><span>${esc(a.name || 'Subtype')}</span><span class="mono">${c}</span></span>`; }).join('')}</span>` : ''}
        <span class="ft"><span>${n} ${n === 1 ? 'sign' : 'signs'}</span>${iss ? flagMark(iss + ' to resolve') : ''}</span>
      </button>`; }).join('')}</div></div>`;
  $('#newtype').onclick = newTypeFlow;
  $$('[data-zf]', main).forEach(b => b.onclick = () => { SYS.zf = b.dataset.zf; renderSystem(); });
  $$('.tcard', main).forEach(c => c.onclick = () => { SYS.sel = c.dataset.t; SYS.edit = null; renderSystem(); });
}
/* a small line drawing of the type, from its kind (guessed from name and mounting) and its proportions */
function typeKind(t) {
  const k = ((t.name || '') + ' ' + (t.mount || '') + ' ' + (t.desc || '')).toLowerCase();
  if (/blade|project|flag/.test(k)) return 'blade';
  if (/glass|glaz|manifest|window|vinyl band/.test(k)) return 'glass';
  if (/hang|suspend|ceiling/.test(k)) return 'hang';
  if (/pylon|totem|free|post|ground|bollard|monolith/.test(k)) return 'free';
  if (/door|room|plate|ident/.test(k)) return 'door';
  return 'wall';
}
/* a small isometric line drawing of the type, true to its size, depth and typical height: the sign as a solid
   panel, with a hint of its setting (wall, floor, glazing, ceiling). Drawn in mm; strokes stay hairline */
function typeSketch(t) {
  const kind = typeKind(t); let w = +t.w || 0, h = +t.h || 0, d0 = +t.d || 0;
  if (!w || !h) [w, h] = ({ blade: [600, 300], glass: [1200, 150], hang: [1200, 300], free: [600, 1800], door: [200, 200], wall: [900, 600] })[kind];
  if (!d0) d0 = ({ blade: 40, glass: 0, hang: 50, free: 160, door: 10, wall: 20 })[kind];
  const hs = signsOf(t.letter).map(x => +x.h).filter(Boolean); let top = hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : ({ blade: 2700, glass: 1600, hang: 2700, free: 0, door: 1650, wall: 1800 })[kind];
  if (kind === 'free') top = h; if (top < h) top = h;
  const C = Math.cos(Math.PI / 6), S = .5; const pr = ([x, y, z]) => [(x - y) * C, (x + y) * S - z];
  /* one keyline weight for everything; filled faces hide what is behind, so no line is ever doubled */
  const build = d => {
    const pts = [], out = [];
    const poly = (P, fill = true) => { const q = P.map(pr); q.forEach(v => pts.push(v)); out.push(`<path d="M${q.map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L')}Z"${fill ? ' class="f"' : ''}/>`); };
    const line = (A, B) => { const a = pr(A), b = pr(B); pts.push(a, b); out.push(`<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}"/>`); };
    const box = (x, y, z, dx, dy, dz) => {
      if (dy <= 0) return poly([[x, y, z], [x + dx, y, z], [x + dx, y, z + dz], [x, y, z + dz]]);
      poly([[x, y + dy, z], [x + dx, y + dy, z], [x + dx, y, z], [x + dx, y, z + dz], [x, y, z + dz], [x, y + dy, z + dz]]); /* silhouette of the solid */
      const N = [x + dx, y + dy, z + dz]; line(N, [x, y + dy, z + dz]); line(N, [x + dx, y, z + dz]); line(N, [x + dx, y + dy, z]); /* the three edges that meet at the nearest corner */
    };
    const room = Math.max(2100, top + 250);
    const wall = (x0, x1) => poly([[x0, 0, 0], [x1, 0, 0], [x1, 0, room], [x0, 0, room]]);
    const floor = (x0, x1, y1) => poly([[x0, 0, 0], [x1, 0, 0], [x1, y1, 0], [x0, y1, 0]]);
    if (kind === 'blade') { const x0 = -600, x1 = 600; wall(x0, x1); floor(x0, x1, w + 500); box(0, 0, top - h, d, w, h); }
    else if (kind === 'glass') { const gw = Math.max(w + 700, 1500), x0 = -(gw - w) / 2; floor(x0 - 200, x0 + gw + 200, 500); poly([[x0, 0, 0], [x0 + gw, 0, 0], [x0 + gw, 0, 2400], [x0, 0, 2400]]); box(0, 0, top - h, w, 0, h); }
    else if (kind === 'hang') { const cz = top + 500; poly([[-400, 0, cz], [w + 400, 0, cz], [w + 400, 800, cz], [-400, 800, cz]], false); line([w * .15, 400, top], [w * .15, 400, cz]); line([w * .85, 400, top], [w * .85, 400, cz]); box(0, 400 - d / 2, top - h, w, d, h); }
    else if (kind === 'free') { floor(-400, w + 400, d + 700); box(0, 350, 0, w, d, h); }
    else if (kind === 'door') { wall(-1300, w + 400); floor(-1300, w + 400, 500); poly([[-1150, 0, 0], [-250, 0, 0], [-250, 0, 2100], [-1150, 0, 2100]]); box(0, 0, top - h, w, d, h); }
    else { wall(-400, w + 400); floor(-400, w + 400, 500); box(0, 0, top - h, w, d, h); }
    const xs = pts.map(v => v[0]), ys = pts.map(v => v[1]); return { out, x0: Math.min(...xs), y0: Math.min(...ys), vw: Math.max(...xs) - Math.min(...xs), vh: Math.max(...ys) - Math.min(...ys) };
  };
  /* thickness must read on a small card: at least 5 px on screen */
  let r = build(d0); const sc = Math.min(260 / r.vw, 116 / r.vh); if (d0 && d0 * sc < 5) r = build(5 / sc);
  const pad = 10 / sc;
  return `<svg class="iso" viewBox="${(r.x0 - pad).toFixed(0)} ${(r.y0 - pad).toFixed(0)} ${(r.vw + 2 * pad).toFixed(0)} ${(r.vh + 2 * pad).toFixed(0)}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true" shape-rendering="geometricPrecision"><g fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="miter" stroke-linecap="square" vector-effect="non-scaling-stroke">${r.out.join('')}</g></svg>`;
}
const issuesOfType = t => { try { return signsOf(t.letter).filter(s => issues(s).length).length; } catch (e) { return 0; } };
async function newTypeFlow() { const before = new Set(S.types.keys()); await makeTypeFrom(null); const nt = [...S.types.keys()].find(k => !before.has(k)); if (nt) { SYS.sel = nt; renderSystem(); setTimeout(() => { const f = $('[data-tf=name]'); if (f) f.focus(); }, 40); } }

const SPEC_F = [['w', 'Width', 'mm'], ['h', 'Height', 'mm'], ['d', 'Depth', 'mm'], ['faces', 'Sided', ''], ['mount', 'Mounting method', ''], ['illum', 'Illumination', '']];
const PART_K = [['material', 'material'], ['method', 'method'], ['col', 'colour'], ['finish', 'finish']];
/* every spec line a subtype can change, with the standard value */
function altFields(t) {
  const out = SPEC_F.map(([k, l, u]) => ({ key: 'ov:' + k, label: l + (u ? ' (' + u + ')' : ''), std: k === 'faces' ? (t.faces || 'Single') : (t[k] || '') }));
  for (const p of t.parts || []) for (const [k, l] of PART_K) out.push({ key: 'p:' + p.id + ':' + k, label: (p.name || 'Part') + ' ' + l, std: k === 'col' ? colourStr(p) : (p[k] || '') });
  for (const c of t.specs || []) out.push({ key: 'sp:' + c.id, label: c.label || 'Spec', std: c.value || '' });
  for (const k of Object.keys(t.sx || {})) if (SXDEF[k]) out.push({ key: 'x:' + k, label: SXDEF[k].l + (SXDEF[k].u ? ' (' + SXDEF[k].u + ')' : ''), std: t.sx[k] || '' });
  return out;
}
const altGet = (a, key) => { const [kind, x, y] = key.split(':'); if (kind === 'ov') return (a.ov || {})[x]; if (kind === 'x') return (a.ov || {})['x:' + x]; if (kind === 'sp') return (a.ov || {})['sp:' + x]; if (kind === 'p') return ((a.parts || {})[x] || {})[y]; };
const altHas = (a, key) => altGet(a, key) != null;
function altSet(a, key, v) {
  a = JSON.parse(JSON.stringify(a)); const [kind, x, y] = key.split(':');
  if (kind === 'ov' || kind === 'sp' || kind === 'x') { a.ov = a.ov || {}; const k = kind === 'ov' ? x : kind + ':' + x; if (v === undefined) delete a.ov[k]; else a.ov[k] = v; }
  else { a.parts = a.parts || {}; const cur = { ...(a.parts[x] || {}) }; if (v === undefined) delete cur[y]; else { cur[y] = v; if (y === 'col') cur.sys = v ? 'Other' : ''; } if (v === undefined && y === 'col') delete cur.sys; a.parts[x] = cur; }
  return a;
}
/* System reads like a spec sheet: only filled lines show, click a line to edit, add lines from one menu */
const SPEC_LBL = { size: 'Size', faces: 'Faces', mount: 'Mounting', illum: 'Lighting' };
const hasStd = (t, k) => k === 'size' ? [t.w, t.h, t.d].some(Boolean) : !!t[k];
const altDiffs = (t, a) => altFields(t).filter(f => altGet(a, f.key)).map(f => f.label.replace(' (mm)', '') + ' ' + altGet(a, f.key) + (/\(mm\)/.test(f.label) ? ' mm' : '')).concat((a.specs || []).filter(c => c.label || c.value).map(c => (c.label || 'Spec') + ': ' + (c.value || '')));
function typeSheet(t) {
  const list = signsOf(t.letter); const ed = SYS.edit || '';
  const line = (key, k, v, editor) => ed === key ? `<div class="sl3 on" data-row="${key}"><span class="k">${k}</span><div class="ed">${editor}</div><span class="acts"><button class="lnk" data-done>Done</button><button class="lnk" data-rm="${key}">Remove</button></span></div>`
    : `<div class="sl3" data-ed="${key}"><span class="k">${k}</span><span class="v">${v}</span><span class="acts"><button class="lnk">Edit</button></span></div>`;
  const inp = (k, v, ph, cls = '') => `<input class="ti ${cls}" data-tf="${k}" value="${esc(v ?? '')}" placeholder="${esc(ph)}">`;
  let rows = '';
  if (hasStd(t, 'size') || ed === 'size') rows += line('size', 'Size', esc(sizeStr(t)), `<span class="szf">${inp('w', t.w, 'Width', 'mono')}<i>×</i>${inp('h', t.h, 'Height', 'mono')}<i>×</i>${inp('d', t.d, 'Depth', 'mono')}<em>mm</em></span>`);
  if (hasStd(t, 'faces') || ed === 'faces') rows += line('faces', 'Faces', esc(t.faces || 'Single'), `<span class="seg txt">${['Single', 'Double'].map(f => `<button data-faces="${f}" class="${(t.faces || 'Single') === f ? 'on' : ''}">${f}</button>`).join('')}</span>`);
  if (hasStd(t, 'mount') || ed === 'mount') rows += line('mount', 'Mounting', esc(t.mount), inp('mount', t.mount, 'eg. Wall mounted, 4 × M8 into concrete'));
  if (hasStd(t, 'illum') || ed === 'illum') rows += line('illum', 'Lighting', esc(t.illum), inp('illum', t.illum, 'eg. Internally lit LED'));
  for (const p of t.parts || []) rows += line('p:' + p.id, esc(p.name || 'Part'), esc(partStr(p)) || '<span class="soft">Nothing set yet</span>', `<div class="pg"><label><span>Part</span><input class="ti" data-pf="name" data-pid="${p.id}" value="${esc(p.name || '')}" list="partnames"></label><label><span>Material</span><input class="ti" data-pf="material" data-pid="${p.id}" value="${esc(p.material || '')}" placeholder="eg. 3 mm ACM"></label><label><span>Method</span><input class="ti" data-pf="method" data-pid="${p.id}" value="${esc(p.method || '')}" placeholder="eg. Digital print"></label><label><span>Colour</span><span class="colf"><button class="sys" data-sys="${p.id}" data-opener>${esc(p.sys || 'Pantone')} <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><input class="ti mono" data-pf="col" data-pid="${p.id}" value="${esc(p.col || '')}" placeholder="${p.sys === 'CMYK' ? '0 0 0 100' : p.sys === 'Other' ? 'eg. Resene Black' : '485 C'}"></span></label><label><span>Finish</span><input class="ti" data-pf="finish" data-pid="${p.id}" value="${esc(p.finish || '')}" placeholder="eg. Matte"></label></div>`);
  for (const c of t.specs || []) rows += line('c:' + c.id, esc(c.label || 'Spec'), esc(c.value || ''), `<div class="pg two"><label><span>Name</span><input class="ti" data-cf="label" data-cid="${c.id}" value="${esc(c.label || '')}" placeholder="eg. Substrate thickness"></label><label><span>Value</span><input class="ti" data-cf="value" data-cid="${c.id}" value="${esc(c.value || '')}" placeholder="eg. 6 mm"></label></div>`);
  const altRow = a => { const n = signsOf(t.letter).filter(s => s.alt === a.id).length; const df = altDiffs(t, a); if (ed !== 'a:' + a.id) return `<div class="sl3 alt" data-ed="a:${a.id}"><span class="k b">${esc(a.name)} <span class="soft acx">· codes end in <b class="mono">${esc(altCode(t, a))}</b></span></span><span class="v">${df.length ? esc(df.join(' · ')) : '<span class="soft">Same as standard so far</span>'}</span><span class="acts"><span class="n">${n} ${n === 1 ? 'sign' : 'signs'}</span><button class="lnk">Edit</button></span></div>`;
    const fs = altFields(t).filter(f => altHas(a, f.key));
    return `<div class="sl3 alt on" data-row="a:${a.id}" data-a="${a.id}"><span class="k"><input class="ti b" data-af="name" value="${esc(a.name)}" placeholder="Subtype name"><label class="acode">Code <b class="mono">${esc(t.letter)}1</b><input class="ti mono" data-af="code" value="${esc(altCode(t, a))}" maxlength="3" aria-label="Subtype code"></label></span><div class="ed">
      ${fs.map(f => `<div class="dl"><span>${esc(f.label)}</span><input class="ti" data-ak="${f.key}" value="${esc(altGet(a, f.key) || '')}" placeholder="${esc(f.std ? 'Standard: ' + f.std : 'Type the new value')}"><button class="x" data-areset="${f.key}" title="Back to standard" aria-label="Back to standard">×</button></div>`).join('')}
      ${(a.specs || []).map(c => `<div class="dl" data-ac="${c.id}"><input class="ti" data-acf="label" value="${esc(c.label || '')}" placeholder="Spec name"><input class="ti" data-acf="value" value="${esc(c.value || '')}" placeholder="Value"><button class="x" data-acdel title="Remove line" aria-label="Remove line">×</button></div>`).join('')}
      <button class="addbtn" data-achg data-opener>+ Change a spec <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button></div>
      <span class="acts"><button class="lnk" data-done>Done</button><button class="lnk" data-adel>Remove</button></span></div>`; };
  return `<div class="tsheet sys3"><p class="xdesc rvhelp">The sign system: each sign type and what it is made of. Specs set here apply to every sign of that type and go out on the Specification Document. Subtypes record only what differs, and add their code to the sign code.</p>
    <header class="thead"><span class="pill"${pillSty(t)}>${esc(t.letter)}</span><input class="tname" data-tf="name" value="${esc(t.name)}" placeholder="Sign type name"></header>
    <textarea class="tdesc" data-tf="desc" rows="1" placeholder="Add a short description: what it is for, and where it goes">${esc(t.desc || '')}</textarea>
    ${ed === 'col' ? `<div class="meta tcol"><span>Colour</span>${swatchRow({ color: t.color || '' }).replace('id="ccol"', 'id="tcol"')}<button class="lnk" data-done>Done</button></div><div class="meta tcol"><span>Pin</span><span class="seg">${SHAPES.map(sh => `<button data-shape="${sh}" class="${(t.shape || 'circle') === sh ? 'on' : ''}" title="${sh}" aria-label="${sh}">${shapeIcon(sh, 10)}</button>`).join('')}</span><span>Letter</span><input class="ti mono" data-tf="letter" value="${esc(t.letter)}" maxlength="3" aria-label="Letter"></div>` : `<div class="meta tcol"><span>Colour</span><i class="cdot" style="background:${esc(typeCol(t) || "#231F20")}"></i><span>${t.color ? 'Custom' : 'Default'}</span><button class="lnk" id="tcolchg">Change colour, pin or letter</button></div>`}

    <section class="s3"><h4>Specs</h4>
      ${rows || '<p class="soft empty3">No specs yet. Add the size, mounting and each part it is made of.</p>'}
      <datalist id="partnames">${PART_NAMES.map(n => `<option value="${n}">`).join('')}</datalist>
      <button class="addbtn big" id="addspec" data-opener>+ Add spec <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button></section>

    <section class="s3"><h4>Subtypes <span class="hintx">variations of this type, listing only what is different</span></h4>
      ${(t.alts || []).map(altRow).join('') || '<p class="soft empty3">None. Add one when some of these signs are made differently, like half or full privacy.</p>'}
      <button class="addbtn big" id="addalt">+ Add subtype</button></section>

    <section class="s3 minor"><h4>Artwork and images</h4>
      <div class="sl3 flat"><span class="k">Dropbox folder</span><span class="v">${inp('artLink', t.artLink, 'Paste the link to the Dropbox folder for this sign type')}</span><span class="acts">${t.artLink ? `<a class="lnk" href="${esc(safeUrl(t.artLink))}" target="_blank" rel="noopener">Open ↗</a>` : ''}</span></div>
      <p class="soft arttip">The artwork snapshot shows the real artwork in use (icons, type, layout) and leads the Artwork column of the Specification Document. Tip: one Dropbox folder per sign type, named eg. <b>${esc(t.letter)} ${esc(pluralName(t.name))}</b>, with each file named by its sign code (<b>${esc(t.letter)}1</b>, <b>${esc(t.letter)}2</b>) so the supplier can match them.</p>
      <div class="imgs3">${['art', 'ref', 'mockup'].map(k => `<div class="img"><span class="lab">${({ art: 'Artwork snapshot', ref: 'Reference', mockup: 'Mockup' })[k]}</span>${t[k] ? `<div class="imgbox has"><img src="${blobUrl(t[k])}" alt="${k}"><span><button data-imgrep="${k}">Replace</button><button data-imgdel="${k}">Remove</button></span></div>` : `<button class="imgbox" data-imgadd="${k}">+ Add image</button>`}</div>`).join('')}</div></section>

    <section class="s3 minor"><h4>${esc(pluralName(t.name))} on the plan</h4>
      <p class="signlist">${list.map(s => `<button data-go="${s.id}" title="${esc(s.copy || '')}">${esc(code(s))}</button>`).join('') || `<span class="soft">None yet. Pick ${esc(t.letter)} from the Locations menu on the plan.</span>`}</p>
      <button class="lnk del" id="tdel">Delete this sign type</button></section>
  </div>`;
}
function bindTypeSheet(t) {
  const sh = $('#sheet'); const T = () => S.types.get(t.id);
  const save = f => { put('types', { ...T(), ...f }); };
  const close = () => { SYS.edit = null; renderSystem(); };
  const open = k => { SYS.edit = k; renderSystem(); setTimeout(() => { const i = $(`[data-row="${k}"] input:not([type=hidden])`); if (i) i.focus(); }, 20); };
  const keyIn = i => { i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { i.blur(); close(); } if (e.key === 'Enter' && i.tagName === 'INPUT') { i.blur(); if (!i.closest('.dl')) close(); } }; };
  $$('[data-ed]', sh).forEach(r => r.onclick = e => { if (e.target.closest('a')) return; open(r.dataset.ed); });
  $$('[data-done]', sh).forEach(b => b.onclick = e => { e.stopPropagation(); close(); });
  $$('[data-tf]', sh).forEach(i => { keyIn(i); i.onchange = () => {
    const k = i.dataset.tf; let v = i.value.trim();
    if (['w', 'h', 'd'].includes(k)) v = parseInt(v, 10) || '';
    if (k === 'letter') { v = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!v || v === T().letter) { i.value = T().letter; return; } if (typeOf(v)) { toast(v + ' is already a sign type.'); i.value = T().letter; return; } relabel(T(), v); return; }
    save({ [k]: v }); saved(); if (['name', 'artLink'].includes(k)) renderSystem(); }; });
  $$('[data-shape]', sh).forEach(b => b.onclick = () => { save({ shape: b.dataset.shape }); SYS.edit = 'col'; renderSystem(); });
  const tcc = $('#tcolchg', sh); if (tcc) tcc.onclick = () => { SYS.edit = 'col'; renderSystem(); };
  $$('.tcol [data-col]', sh).forEach(b => b.onclick = () => { save({ color: b.dataset.col }); renderSystem(); });
  const tc = $('#tcol', sh); if (tc) tc.onchange = () => { save({ color: tc.value }); renderSystem(); };
  $$('[data-faces]', sh).forEach(b => b.onclick = () => { save({ faces: b.dataset.faces }); renderSystem(); });
  const parts = () => JSON.parse(JSON.stringify(T().parts || [])); const specs = () => JSON.parse(JSON.stringify(T().specs || []));
  $$('[data-pf]', sh).forEach(i => { keyIn(i); i.onchange = () => { save({ parts: parts().map(p => p.id === i.dataset.pid ? { ...p, [i.dataset.pf]: i.value.trim() } : p) }); saved(); }; });
  $$('[data-sys]', sh).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.sys; menuAt(b, [{ h: 'Colour system' }, ...COLOUR_SYS.map(c => ({ html: `<span class="gl"></span>${c}`, on: (parts().find(p => p.id === id) || {}).sys === c, act: () => { save({ parts: parts().map(p => p.id === id ? { ...p, sys: c } : p) }); renderSystem(); } }))]); });
  $$('[data-cf]', sh).forEach(i => { keyIn(i); i.onchange = () => { save({ specs: specs().map(c => c.id === i.dataset.cid ? { ...c, [i.dataset.cf]: i.value.trim() } : c) }); saved(); }; });
  $$('[data-rm]', sh).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.rm; const old = T();
    if (k === 'size') save({ w: '', h: '', d: '' }); else if (SPEC_LBL[k]) save({ [k]: '' });
    else if (k.startsWith('p:')) save({ parts: parts().filter(p => p.id !== k.slice(2)) }); else if (k.startsWith('c:')) save({ specs: specs().filter(c => c.id !== k.slice(2)) });
    SYS.edit = null; renderSystem(); toast('Spec removed.', () => { put('types', old); renderSystem(); }); });
  $('#addspec').onclick = e => { e.stopPropagation(); const x = T(); const usedP = new Set((x.parts || []).map(p => p.name));
    menuAt(e.currentTarget, [{ h: 'Add to the specs' }, ...Object.keys(SPEC_LBL).filter(k => !hasStd(x, k)).map(k => ({ html: `<span class="gl"></span>${SPEC_LBL[k]}`, act: () => { if (k === 'faces') save({ faces: 'Single' }); open(k); } })), { sep: 1 }, { h: 'A part it is made of' },
      ...PART_NAMES.filter(n => !usedP.has(n)).map(n => ({ html: `<span class="gl"></span>${n}`, act: () => { const id = uid('p'); save({ parts: [...parts(), { id, name: n, material: '', method: '', sys: 'PMS', col: '', finish: '' }] }); open('p:' + id); } })),
      { sep: 1 }, { html: '<span class="gl">+</span>Custom spec line<small>eg. Substrate thickness</small>', act: () => { const id = uid('c'); save({ specs: [...specs(), { id, label: '', value: '' }] }); open('c:' + id); } }]); };
  const alts = () => JSON.parse(JSON.stringify(T().alts || []));
  const saveAlt = (id, fn) => save({ alts: alts().map(a => a.id === id ? fn(a) : a) });
  $('#addalt').onclick = () => { const id = uid('a'); save({ alts: [...alts(), { id, name: 'Subtype ' + (alts().length + 1), parts: {}, ov: {}, specs: [] }] }); SYS.edit = 'a:' + id; renderSystem(); setTimeout(() => { const i = $(`[data-a="${id}"] [data-af=name]`); if (i) { i.focus(); i.select(); } }, 20); };
  const ab = $('.sl3.alt.on', sh); if (ab) { const id = ab.dataset.a; const A = () => alts().find(a => a.id === id);
    const nm = ab.querySelector('[data-af=name]'); keyIn(nm); nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); }; nm.onchange = () => { saveAlt(id, a => ({ ...a, name: nm.value.trim() || a.name })); saved(); };
    const cd = ab.querySelector('[data-af=code]'); if (cd) { keyIn(cd); cd.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') cd.blur(); }; cd.onchange = () => { const v = cd.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 3); if (!v) { cd.value = altCode(T(), alts().find(a => a.id === id)); return; } if (alts().some(a => a.id !== id && altCode(T(), a) === v)) { toast('Another subtype already uses ' + v + '.'); cd.value = altCode(T(), alts().find(a => a.id === id)); return; } saveAlt(id, a => ({ ...a, code: v })); saved(); renderSystem(); }; }
    ab.querySelector('[data-adel]').onclick = e => { e.stopPropagation(); const old = T(); const n = signsOf(T().letter).filter(s => s.alt === id); setType(n.map(s => s.id), T().letter, ''); save({ alts: alts().filter(a => a.id !== id) }); SYS.edit = null; renderSystem(); toast('Subtype removed' + (n.length ? '. ' + n.length + ' signs went back to standard.' : '.'), n.length ? null : () => { put('types', old); renderSystem(); }); };
    $$('[data-ak]', ab).forEach(i => { keyIn(i); i.onchange = () => { let v = i.value.trim(); if (/^ov:[whd]$/.test(i.dataset.ak)) v = v ? (parseInt(v, 10) || '') : ''; saveAlt(id, a => altSet(a, i.dataset.ak, v)); saved(); }; });
    $$('[data-areset]', ab).forEach(x => x.onclick = e => { e.stopPropagation(); saveAlt(id, a => altSet(a, x.dataset.areset, undefined)); renderSystem(); });
    $$('[data-ac]', ab).forEach(r => { const cid = r.dataset.ac; $$('[data-acf]', r).forEach(i => { keyIn(i); i.onchange = () => { saveAlt(id, a => ({ ...a, specs: (a.specs || []).map(c => c.id === cid ? { ...c, [i.dataset.acf]: i.value.trim() } : c) })); saved(); }; }); r.querySelector('[data-acdel]').onclick = e => { e.stopPropagation(); saveAlt(id, a => ({ ...a, specs: (a.specs || []).filter(c => c.id !== cid) })); renderSystem(); }; });
    ab.querySelector('[data-achg]').onclick = e => { e.stopPropagation(); const a = A(); const fs = altFields(T()).filter(f => !altHas(a, f.key)); const foc = sel => setTimeout(() => { const i = $$(`[data-a="${id}"] ${sel}`).pop(); if (i) i.focus(); }, 20);
      menuAt(e.currentTarget, [{ h: 'What is different for ' + a.name + '?' }, ...fs.map(f => ({ html: `<span class="gl"></span>${esc(f.label)}<small>${esc(f.std || '')}</small>`, act: () => { saveAlt(id, x => altSet(x, f.key, '')); renderSystem(); foc(`[data-ak="${f.key}"]`); } })), { sep: 1 }, { html: '<span class="gl">+</span>Custom spec line<small>only for this subtype</small>', act: () => { saveAlt(id, x => ({ ...x, specs: [...(x.specs || []), { id: uid('c'), label: '', value: '' }] })); renderSystem(); foc('[data-acf=label]'); } }]); }; }
  $$('[data-imgadd],[data-imgrep]', sh).forEach(b => b.onclick = async () => { const k = b.dataset.imgadd || b.dataset.imgrep; const f = await pickFile('image/*'); if (!f) return; const up = await uploadFile(f, { image: true }); if (up) { save({ [k]: up.id }); renderSystem(); } });
  $$('[data-imgdel]', sh).forEach(b => b.onclick = () => { save({ [b.dataset.imgdel]: '' }); renderSystem(); });
  $$('.imgbox', sh).forEach(b => { b.ondragover = e => { e.preventDefault(); b.classList.add('drop'); }; b.ondragleave = () => b.classList.remove('drop'); b.ondrop = async e => { e.preventDefault(); const f = e.dataTransfer.files[0]; const k = b.dataset.imgadd || (b.parentElement.querySelector('[data-imgrep]') || {}).dataset?.imgrep; if (!f || !k) return; const up = await uploadFile(f, { image: true }); if (up) { save({ [k]: up.id }); renderSystem(); } }; });
  $$('[data-go]', sh).forEach(r => r.onclick = () => showSignOnPlan(r.dataset.go));
  $('#tdel').onclick = async () => {
    const n = signsOf(T().letter);
    if (!await confirmBox('Delete ' + T().letter + ' ' + T().name + '?', n.length ? `Its ${n.length} signs become unassigned marks. Their old numbers stay in their history.` : 'It has no signs yet.', 'Delete sign type')) return;
    if (n.length) setType(n.map(s => s.id), ''); delDoc('types', t.id); SYS.sel = null; renderSystem();
  };
}
function relabel(t, L) {
  const old = t.letter; put('types', { ...t, letter: L });
  for (const s of liveSigns()) if (s.t === old) put('signs', { ...s, t: L, hist: hist(s, 'Type letter changed: was ' + old + s.n) });
  toast(old + ' signs are now ' + L + ' signs. Numbers stay the same.'); renderSystem();
}
