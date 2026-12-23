/* Exports, brought in line with Location Plans (Vic, Dec 14).
   - Every page: one small mono title line at the top, so content gets the page. Only the main cover is a title page.
   - SVG frames are the Location Plans pages themselves, drawn into SVG instead of PDF, so they match exactly.
   - Client review follows the Review page: plans first, then a checklist zone by zone with Location and Copy ticks.
   - New: Artwork schedule, every sign type with all its copy, for artworking.
   - Sign data CSV carries the review ticks and the production steps. */

/* ---------- one title system ---------- */
Object.assign(D, { top: 140, lab: 162, body: 204 }); /* room for the big title on every page (Vic, Dec 21) */
dTitle = function (doc, grey, black, code) {
  const t = [black, grey].filter(Boolean).join(' · ') + (code ? '  [' + code + ']' : '');
  F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text(t.toUpperCase(), D.M, D.M + 12);
};

/* a short line under the title saying what the page is for (Vic, Dec 14). Returns where the content can start */
/* exporting one phase: its description goes first, under the heading (Vic, Dec 22) */
function phLead(text) { const p = XS && XS.ph != null && typeof phases === 'function' ? phases().find(x => x.id === XS.ph) : null; return p && p.desc ? p.name + ': ' + p.desc.replace(/\.?$/, '.') + ' ' + text : text; }
function xLead(doc, text, y = D.top + 10, w = gw(8)) { if (!text) return y; F(doc, 'r', 20); doc.setTextColor(XC.ink); const L = doc.splitTextToSize(text, w); doc.text(L, D.M, y + 20, { lineHeightFactor: 1.3 }); return y + 20 + (L.length - 1) * 26 + 44; }
/* small grey notes under a table */
function xNotes(doc, lines, y) { F(doc, 'r', 13); doc.setTextColor('#6B6B67'); doc.text(lines, D.M, y, { lineHeightFactor: 1.55 }); doc.setTextColor(XC.ink); }
/* a sign type heading, the same as the Location Plans legend: pill, name, count, rule */
function xTypeHead(doc, t, x, y, w, n, right) { xpill(doc, x, y + 12, t, 13); const pw = Math.max(40, doc.getTextWidth(t.letter) + 26); F(doc, 'b', 18); doc.setTextColor(XC.ink); doc.text(pluralName(t.name), x + pw + 10, y + 18); const nw = doc.getTextWidth(pluralName(t.name)); F(doc, 'm', 12); doc.setTextColor('#808080'); doc.text(String(n), x + pw + 10 + nw + 10, y + 10); if (right) { doc.setTextColor(right.col || '#808080'); doc.text(right.t, x + w, y + 18, { align: 'right' }); if (right.url) doc.link(x + w - doc.getTextWidth(right.t), y + 4, doc.getTextWidth(right.t), 18, { url: right.url }); } doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink); doc.setLineWidth(1.4); doc.line(x, y + 30, x + w, y + 30); return y + 34; }

/* ---------- a jsPDF-shaped document that draws SVG ---------- */
function svgDoc() {
  const W = GR.W, H = GR.H; const pages = []; let cur = null; let clipN = 0;
  const st = { fam: 'Suisse Intl', wt: 400, size: 16, tc: XC.ink, dc: XC.ink, fc: XC.ink, lw: 1, op: 1, dash: null }; let path = null; const stack = [];
  const mc = document.createElement('canvas').getContext('2d');
  const col = (a, b, c) => Array.isArray(a) ? `rgb(${a.join(',')})` : typeof a === 'number' ? `rgb(${a},${b ?? a},${c ?? a})` : a;
  const x = v => xmlEsc(String(v)); const n = v => (+v).toFixed(2).replace(/\.?0+$/, '');
  const opA = () => st.op < 1 ? ` opacity="${n(st.op)}"` : '';
  const dashA = () => st.dash && st.dash.length ? ` stroke-dasharray="${st.dash.join(' ')}"` : '';
  const paint = s => { s = s || 'S'; const f = /F/.test(s), d = /D|S/.test(s); return ` fill="${f ? st.fc : 'none'}"` + (d ? ` stroke="${st.dc}" stroke-width="${n(st.lw)}"${dashA()}` : ''); };
  const put = s => cur.push(s);
  const font = () => { mc.font = `${st.wt} ${st.size}px "${st.fam}", Helvetica, Arial, sans-serif`; };
  const doc = {
    internal: { pageSize: { getWidth: () => W, getHeight: () => H } },
    GState: function (o) { return o; }, setGState(o) { st.op = o && o.opacity != null ? o.opacity : 1; },
    addPage() { cur = []; pages.push(cur); stack.length = 0; return doc; }, getNumberOfPages: () => pages.length, setPage(i) { cur = pages[i - 1]; },
    setFont(f, s) { const mono = /mono|courier/i.test(f || ''); st.fam = mono ? 'Suisse Intl Mono' : 'Suisse Intl'; st.wt = mono ? 700 : /bold/i.test(s || '') ? 600 : 400; }, setFontSize(s) { st.size = s; },
    setTextColor(a, b, c) { st.tc = col(a, b, c); }, setDrawColor(a, b, c) { st.dc = col(a, b, c); }, setFillColor(a, b, c) { st.fc = col(a, b, c); },
    setLineWidth(w) { st.lw = w; }, setLineDashPattern(a) { st.dash = a; },
    getTextWidth(t) { font(); return mc.measureText(String(t)).width; },
    splitTextToSize(t, mw) { font(); const out = []; for (const para of String(t).split('\n')) { let line = ''; for (const w of para.split(/\s+/)) { const tryL = line ? line + ' ' + w : w; if (line && mc.measureText(tryL).width > mw) { out.push(line); line = w; } else line = tryL; } out.push(line); } return out; },
    text(t, X, Y, o = {}) { const L = Array.isArray(t) ? t : String(t).split('\n'); const lh = (o.lineHeightFactor || 1.15) * st.size; const anc = o.align === 'center' ? 'middle' : o.align === 'right' ? 'end' : 'start';
      const ls = o.charSpace ? ` letter-spacing="${n(o.charSpace)}"` : '';
      L.forEach((s, i) => put(`<text x="${n(X)}" y="${n(Y + i * lh)}" font-family="${st.fam === 'Suisse Intl Mono' ? 'Suisse Int&apos;l Mono' : 'Suisse Int&apos;l'}" font-weight="${st.wt}" font-size="${n(st.size)}" fill="${st.tc}" text-anchor="${anc}"${ls}${opA()}>${x(s)}</text>`)); },
    line(x1, y1, x2, y2) { put(`<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${st.dc}" stroke-width="${n(st.lw)}"${dashA()}${opA()}/>`); },
    lines(d, X, Y, sc, style, closed) { const P = [[X, Y]]; let px = X, py = Y; for (const s of d) { px += s[s.length - 2]; py += s[s.length - 1]; P.push([px, py]); } const pts = P.map(p => n(p[0]) + ',' + n(p[1])).join(' ');
      if (style == null) { path = `<polygon points="${pts}"/>`; return; } put(`<${closed ? 'polygon' : 'polyline'} points="${pts}"${paint(style)}${opA()}/>`); },
    rect(X, Y, w, h, style) { const r = `x="${n(X)}" y="${n(Y)}" width="${n(w)}" height="${n(h)}"`; if (style == null) { path = `<rect ${r}/>`; return; } put(`<rect ${r}${paint(style)}${opA()}/>`); },
    roundedRect(X, Y, w, h, rx, ry, style) { put(`<rect x="${n(X)}" y="${n(Y)}" width="${n(w)}" height="${n(h)}" rx="${n(rx)}" ry="${n(ry)}"${paint(style)}${opA()}/>`); },
    circle(X, Y, r, style) { put(`<circle cx="${n(X)}" cy="${n(Y)}" r="${n(r)}"${paint(style)}${opA()}/>`); },
    addImage(img, fmt, X, Y, w, h) { const src = typeof img === 'string' ? img : img && img.src; if (!src) return; put(`<image href="${src}" x="${n(X)}" y="${n(Y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"${opA()}/>`); },
    saveGraphicsState() { stack.push({ s: { ...st }, open: 0 }); }, restoreGraphicsState() { const f = stack.pop(); if (!f) return; for (let i = 0; i < f.open; i++) put('</g>'); Object.assign(st, f.s); },
    clip() { if (!path) return; const id = 'c' + (++clipN); put(`<clipPath id="${id}">${path}</clipPath><g clip-path="url(#${id})">`); if (stack.length) stack[stack.length - 1].open++; else stack.push({ s: { ...st }, open: 1 }); }, discardPath() { path = null; },
    textWithLink(t, X, Y, o) { doc.text(t, X, Y, o); }, link() { },
    svg(i) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#fff"/>${pages[i].join('')}</svg>`; }
  };
  doc.addPage(); return doc;
}
const xmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- Location Plans: one builder, drawn to PDF or to SVG frames ---------- */
async function buildLocationPlans(doc, by, names) {
  const pls = plansSorted().filter(pl => liveSigns().some(s => s.plan === pl.id && inXS(s)));
  const mark = nm => { if (names) names.push([doc.getNumberOfPages(), nm]); };
  coverPage(doc, GR.W, GR.H, 1, 'Wayfinding'); mark('Cover');
  const plans = pls.map(pl => { const all = liveSigns().filter(s => s.plan === pl.id && inXS(s)); return { pl, all, typed: all.filter(s => s.t) }; });
  /* each view starts with its own title page, so it's clear the same signs are shown again, sorted another way */
  const divi = (a, b, c, nm) => { lpDivider(doc, a, b, 'Location Plans', c); mark(nm); };
  divi('Locations', 'overview', '', 'Section overview');
  for (const { pl, all, typed } of plans) { await lpPage(doc, pl, await planExtent(pl), '', 'Signage location overview', typed, all); mark('Overview ' + pl.name); }
  if (by.has('zone') && plans.some(({ typed }) => typed.length)) divi('Locations', 'by zone', '', 'Section by zone');
  if (by.has('zone')) for (const { pl, all, typed } of plans) { for (const z of zonesOn(pl.id)) { const inz = typed.filter(s => inZone(s.x, s.y, z)); if (!inz.length) continue; const zb = zoneBox(z); const pad = Math.max(zb[2], zb[3]) * .12; await lpPage(doc, pl, [zb[0] - pad, zb[1] - pad, zb[2] + pad * 2, zb[3] + pad * 2], z.name || 'Zone', 'Signage locations by zone', inz, all, { zone: z }); mark('Zone ' + (z.name || 'zone')); }
    /* signs outside every zone still get a page after that plan's zones, so the by-zone section covers every sign (Vic, Dec 22) */
    { const zs = zonesOn(pl.id); const out = typed.filter(s => !zs.some(z => inZone(s.x, s.y, z))); if (!out.length) continue; await lpPage(doc, pl, await regionFor(pl, out), zs.length ? 'Not in a zone' : pl.name, 'Signage locations by zone', out, all); mark('Not in a zone ' + pl.name); } }
  if (by.has('type')) divi('Locations', 'by sign type', '', 'Section by type');
  if (by.has('type')) for (const t of typesSorted()) for (const { pl, all, typed } of plans) { const l = typed.filter(s => s.t === t.letter); if (!l.length) continue; await lpPage(doc, pl, await regionFor(pl, l), pluralName(t.name), 'Signage locations by type', l, all); mark('Type ' + t.letter + ' ' + pl.name); }
  dFoot(doc, 'Location Plans', i => doc.__div && doc.__div.has(i));
  return pls.length;
}
exportPlanPDF = async function () {
  if (!needPdf()) return; if (!plansSorted().some(pl => liveSigns().some(s => s.plan === pl.id && inXS(s)))) return toast('Mark some signs on a plan first.');
  const by = await chooseLocBreakdown(); if (!by) return;
  toast('Making the location plans…'); await loadXFonts(); await loadBrand(); const doc = pxDoc();
  await buildLocationPlans(doc, by);
  saveFile(xFile('Location Plans', 'pdf'), doc.output('blob'));
};
exportFrames = async function () {
  if (!plansSorted().some(pl => liveSigns().some(s => s.plan === pl.id && inXS(s)))) return toast('Mark some signs on a plan first.'); if (!window.JSZip) return toast('The zip library did not load. Check your connection and reload.');
  const by = await chooseLocBreakdown(); if (!by) return;
  toast('Making the frames…'); await loadBrand(); const doc = svgDoc(); const names = [];
  await buildLocationPlans(doc, by, names);
  const zip = new JSZip(); const nameOf = i => { let nm = 'Page'; for (const [p, v] of names) if (p <= i) nm = v; return nm; };
  for (let i = 1; i <= doc.getNumberOfPages(); i++) zip.file(String(i).padStart(2, '0') + ' ' + nameOf(i).replace(/[^\w\- ]+/g, '').trim() + '.svg', doc.svg(i - 1));
  saveFile(xFile('Location Plans Frames', 'zip'), await zip.generateAsync({ type: 'blob' }));
};

/* the Spec Document's location pages use the same drawing as Location Plans */
locationsPage = async function (doc, docTitle, t, pl, l) {
  const all = liveSigns().filter(s => s.plan === pl.id && inXS(s));
  await lpPage(doc, pl, await regionFor(pl, l), pluralName(t.name), 'Signage locations', l, all);
};

/* ---------- Client review: the paper version of the Review page ---------- */
exportReviewPDF = async function () {
  if (!needPdf()) return; const signs = liveSigns().filter(inXS); if (!signs.length) return toast('Mark some signs on a plan first.');
  toast('Making the client review…'); await loadXFonts(); await loadBrand(); const doc = pxDoc(); coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');
  /* how to review, in four steps */
  newPage(doc); dTitle(doc, '', 'How to review');
  F(doc, 'r', 40); doc.text(doc.splitTextToSize('Check the location and content of every sign.', 1500), D.M - 2, D.body + 40, { lineHeightFactor: 1.15 });
  const steps = ['The plans show where each sign goes, by its code.', 'On the checklist, tick Location if the location is correct. Tick Content if the content is correct: the text, graphics and arrows.', 'If something is wrong, write what should change under Comments. If you know where a sign should go, you can mark it on the plan with its code.', 'Missing a sign, or one that isn’t needed? Note it under Comments, or mark it on the plan.', 'Sign and date the last page, then send it back to Daymark.'];
  let y = D.body + 200; steps.forEach((s, i) => { F(doc, 'm', 14); doc.setTextColor(XC.red); doc.text(String(i + 1).padStart(2, '0'), D.M, y); doc.setTextColor(XC.ink); F(doc, 'r', 20); const w = doc.splitTextToSize(s, 900); doc.text(w, D.M + 70, y, { lineHeightFactor: 1.35 }); y += w.length * 27 + 26; });
  F(doc, 'm', 12); doc.setTextColor('#808080'); doc.text([(signs.length + ' SIGNS IN THIS REVIEW').toUpperCase(), ('ISSUED ' + xDate()).toUpperCase()], D.c3, D.body + 220, { lineHeightFactor: 1.7 }); doc.setTextColor(XC.ink);
  /* the plans, as in Location Plans */
  for (const pl of plansSorted()) { const all = signs.filter(s => s.plan === pl.id); if (!all.length) continue; await lpPage(doc, pl, await planExtent(pl), '', 'Signage location overview', all.filter(s => s.t), all); }
  /* the checklist, plan by plan, zone by zone, the way you'd walk the building */
  const box = (d, X, Y) => { d.setLineWidth(1.4); d.setDrawColor(XC.ink); d.rect(X, Y, 18, 18, 'S'); };
  for (const pl of plansSorted()) {
    const here = signs.filter(s => s.plan === pl.id).sort(byCode); if (!here.length) continue;
    const zs = zonesOn(pl.id); const groups = zs.map(z => ({ name: z.name || 'Zone', l: here.filter(s => (zoneOf(s) || {}).id === z.id) })).filter(g => g.l.length); const nz = here.filter(s => !zoneOf(s)); if (nz.length) groups.push({ name: 'Not in a zone', l: nz });
    const body = []; for (const g of groups) { body.push([{ content: (g.name + '   ' + g.l.length).toUpperCase(), colSpan: 6, _sub: 1, styles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(12), textColor: XC.ink, lineColor: XC.ink, lineWidth: { top: 2, bottom: .75 }, cellPadding: { top: 16, bottom: 8, left: 0, right: 0 }, minCellHeight: 0 } }]); g.l.forEach(s => body.push([code(s), (s.what || 'No name yet') + '\n' + (s.t ? (typeOf(s.t) || {}).name || '' : 'Sign type to be confirmed'), [pdfCopy(s, 'Text to come'), arrWords(s.dir) ? 'Arrows: ' + arrWords(s.dir) : ''].filter(Boolean).join('\n').replace('No copy required', 'No text on this sign'), '', '', ''])); }
    newPage(doc); dTitle(doc, pl.name, 'Review checklist'); const y0 = xLead(doc, 'Tick Location if the location is correct, and Content if the content is correct. Write anything that should change under Comments.');
    doc.autoTable({ ...dTable({ styles: { ...dTable().styles, minCellHeight: 78 }, headStyles: { ...dTable().headStyles, minCellHeight: 0 } }), startY: y0, showHead: 'everyPage', head: [['CODE', 'SIGN', 'CONTENT', 'LOCATION', 'CONTENT', 'COMMENTS']], body,
      columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: GR.CW }, 1: { cellWidth: gw(2) }, 2: { cellWidth: gw(4), cellPadding: { top: 8, bottom: 8, left: 0, right: 32 } }, 3: { cellWidth: GR.CW }, 4: { cellWidth: GR.CW } },
      didDrawCell: d => { if (d.section === 'body' && !(d.row.raw && d.row.raw[0] && d.row.raw[0]._sub) && (d.column.index === 3 || d.column.index === 4)) box(d.doc, d.cell.x, d.cell.y + 9); },
      didDrawPage: d => { if (d.pageNumber > 1) dTitle(doc, pl.name, 'Review checklist, continued'); } });
  }
  /* sign-off */
  newPage(doc); dTitle(doc, '', 'Sign-off'); F(doc, 'm', 12); doc.text('GENERAL COMMENTS', D.M, D.body); doc.setLineWidth(.75); doc.setDrawColor(XC.ink); for (let yy = D.body + 60; yy <= D.end - 170; yy += 56) doc.line(D.M, yy, D.W - D.M, yy);
  const fl = (l, x0, x1, yy) => { F(doc, 'm', 12); doc.text(l, x0, yy); doc.setLineWidth(1); doc.line(x0 + doc.getTextWidth(l) + 16, yy + 2, x1, yy + 2); };
  fl('REVIEWED BY', D.M, gx(5), D.end - 70); fl('SIGNATURE', gx(6), D.W - D.M, D.end - 70); fl('DATE', D.M, gx(5), D.end - 10); fl('APPROVED', gx(6), D.W - D.M, D.end - 10);
  await endPx(doc); dFoot(doc, 'Client review', (i, n) => i === n);
  saveFile(xFile('Client Review', 'pdf'), doc.output('blob'));
};

/* ---------- Artwork schedule (new): every sign type with all its copy, for artworking ---------- */
async function exportArtPDF() {
  if (!needPdf()) return; const types = typesSorted().filter(t => signsOf(t.letter).some(inXS)); if (!types.length) return toast('Give some signs a type first.');
  toast('Making the artwork schedule…'); await loadXFonts(); await loadBrand(); const doc = pxDoc(); coverPage(doc, GR.W, GR.H, 1, 'Artwork');
  /* contents: each type, how many signs, size, faces and the artwork folder */
  newPage(doc); dTitle(doc, scopeLine(), 'Artwork schedule');
  const y0 = xLead(doc, phLead('Everything needed to artwork each sign. Each sign type follows on its own pages, with its size, colours and artwork folder, then every sign with its copy, translation and graphics. Tick each sign off as its artwork is done.'));
  doc.autoTable({ ...dTable(), startY: y0, head: [['CODE', 'SIGN TYPE', 'SIGNS', 'SIZE', 'SIDED', 'ARTWORKED', 'ARTWORK FOLDER']],
    body: types.map(t => { const l = signsOf(t.letter).filter(inXS); return ['[' + t.letter + ']', pluralName(t.name), l.length, sizeStr(t) || 'TBC', specOf(t, null)['Sided'] || '—', l.filter(s => ['Artworked', 'Issued', 'Complete'].includes(s.st)).length + ' of ' + l.length, t.artLink ? 'Open folder' : 'Not set yet']; }),
    columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: 110 }, 1: { cellWidth: 360 }, 2: { halign: 'right', cellWidth: 100 }, 3: { cellWidth: 300 }, 4: { cellWidth: 220 }, 5: { cellWidth: 200 } },
    didParseCell: d => { if (d.section === 'body' && d.column.index === 6) d.cell.styles.textColor = types[d.row.index] && types[d.row.index].artLink ? XC.redA : [128, 128, 128]; },
    didDrawCell: d => { const t = types[d.row.index]; if (d.section === 'body' && d.column.index === 6 && t && t.artLink) d.doc.link(d.cell.x, d.cell.y, d.cell.width, d.cell.height, { url: safeUrl(t.artLink) }); } });
  xNotes(doc, ['Copy is set out line by line, as it reads on the sign.', 'Name artwork files by sign code, eg. B4.pdf.'], doc.lastAutoTable.finalY + 48);
  for (const t of types) {
    const l = signsOf(t.letter).filter(inXS).sort(byCode); const sp = specOf(t, null);
    newPage(doc); dTitle(doc, pluralName(t.name), 'Artwork schedule', t.letter);
    /* what the artworker needs to know about the type, on one line, then its colours */
    let y = xLead(doc, t.desc || ('Every ' + t.name.toLowerCase() + ' in this job and what goes on it.')) - 10; F(doc, 'm', 12); const facts = [['SIZE', sizeStr(t) || 'TBC'], ['SIDED', sp['Sided'] || '—'], ['SIGNS', String(l.length)]]; let x = D.M;
    for (const [k, v] of facts) { doc.setTextColor(GREY); doc.text(k, x, y); doc.setTextColor(XC.ink); doc.text(String(v).toUpperCase(), x, y + 20); x += Math.max(200, doc.getTextWidth(String(v)) + 60); }
    if (t.artLink) { doc.setTextColor(GREY); doc.text('ARTWORK FOLDER', x, y); doc.setTextColor(XC.red); doc.textWithLink('OPEN IN DROPBOX', x, y + 20, { url: safeUrl(t.artLink) }); doc.setTextColor(XC.ink); x += 240; }
    const cols = (t.parts || []).filter(p => p.col).slice(0, 6); cols.forEach(p => { const hx = typeof colHex === 'function' ? colHex(p) : null; doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.setFillColor(hx || '#FFFFFF'); doc.rect(x, y - 11, 34, 34, hx ? 'FD' : 'S'); F(doc, 'm', 11); doc.setTextColor(GREY); doc.text((p.name || 'Part').toUpperCase(), x + 44, y); doc.setTextColor(XC.ink); doc.text(String(colourStr(p)).toUpperCase().slice(0, 22), x + 44, y + 18); x += 230; });
    const hasB = l.some(s => s.copyB), hasT = l.some(s => s.tr), hasG = l.some(s => s.gfx);
    const head = ['CODE', 'NAME', 'SUBTYPE', hasB ? 'COPY, SIDE A' : 'COPY', ...(hasB ? ['COPY, SIDE B'] : []), ...(hasT ? ['TRANSLATION'] : []), ...(hasG ? ['GRAPHICS'] : []), 'DONE'];
    /* icons and reference arrows are for finding signs in the tool, not artwork */ const gfxOf = s => s.gfx || '—';
    const row = s => [code(s), s.what || '', (altOf(s) || {}).name || stdName(t), s.nc ? 'No copy required' : (s.copy || 'TBC'), ...(hasB ? [s.copyB || '—'] : []), ...(hasT ? [s.tr ? (s.trLang ? s.trLang + ':\n' : '') + s.tr : '—'] : []), ...(hasG ? [gfxOf(s)] : []), ''];
    const nC = head.length; const last = nC - 1;
    doc.autoTable({ ...dTable({ styles: { ...dTable().styles, minCellHeight: 54 }, headStyles: { ...dTable().headStyles, minCellHeight: 0 } }), startY: y + 56, showHead: 'everyPage', head: [head], body: subRowsX(t, l, row, nC),
      columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: 110 }, 1: { cellWidth: 230 }, 2: { cellWidth: 180 }, [last]: { cellWidth: 70 } },
      didParseCell: d => { if (d.section === 'body' && d.cell.raw === 'TBC') d.cell.styles.textColor = XC.redA; },
      didDrawCell: d => { if (d.section === 'body' && d.column.index === last && !(d.row.raw && d.row.raw[0] && d.row.raw[0]._sub)) { d.doc.setLineWidth(1.4); d.doc.setDrawColor(XC.ink); d.doc.rect(d.cell.x, d.cell.y + 9, 18, 18, 'S'); } },
      didDrawPage: d => { if (d.pageNumber > 1) dTitle(doc, pluralName(t.name), 'Artwork schedule, continued', t.letter); } });
  }
  await endPx(doc); dFoot(doc, 'Artwork schedule', (i, n) => i === n);
  saveFile(xFile('Artwork Schedule', 'pdf'), doc.output('blob'));
}

/* ---------- Sign data CSV: everything, plus the review ticks and production steps ---------- */
exportCSV = function () {
  const keys = new Set(); const rows = liveSigns().filter(inXS).sort(byCode).map(s => { const sp = effSpec(s); Object.keys(sp).forEach(k => keys.add(k)); return { s, sp }; });
  const K = [...keys]; const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rnd = roundsSorted().find(r => r.kind !== 'team'); const tick = v => v === 'ok' ? 'Yes' : v === 'chg' ? 'Change' : v === 'tbc' ? 'TBC' : '';
  const day = v => typeof v === 'number' && v > 1 ? new Date(v).toISOString().slice(0, 10) : v ? 'Yes' : '';
  const head = ['Code', 'Name', 'Type', 'Subtype', 'Copy', 'Side B copy', 'Translation language', 'Translation', 'Graphics', 'Icon', 'Arrows', 'Plan', 'Zone', 'Height AFFL mm', 'Status', 'Phase', 'Location (Daymark)', 'Content (Daymark)', 'Spec checked', 'Client answers', 'Issued', 'Proof approved', 'Installed', 'Snag', 'Flagged', 'Note', 'Artwork link', ...K];
  const out = [head.map(q).join(',')].concat(rows.map(({ s, sp }) => { const t = typeOf(s.t); const k = rnd && typeof ckOf === 'function' ? ckOf(rnd, s) : {}; const o = t && typeof tprod === 'function' ? tprod(t, phOf(s)) : {};
    return [code(s), s.what || '', t ? t.name : 'Marked location', t ? (altOf(s) || {}).name || stdName(t) : '', s.nc ? 'No copy required' : s.copy, s.copyB, s.trLang || '', s.tr || '', s.gfx || '', s.icon || '', arrWords(s.dir) || '', planName(s.plan), (zoneOf(s) || {}).name || '', s.h || '', stLbl(s.st || 'Draft'), phName(phOf(s)), tick(k.loc), s.nc ? 'No copy' : tick(k.copy), tick(k.spec), rnd && typeof decOf === 'function' ? ((decOf(rnd, s.id) || {}).voices || []).filter(v => !v.team).map(v => v.name + ': ' + ['loc', 'copy'].filter(f => v[f]).map(f => (f === 'loc' ? 'location ' : 'content ') + ({ ok: 'yes', chg: 'change', tbc: 'TBC' }[v[f]] || v[f])).join(', ') + (v.nn ? ', not needed' : '')).join('; ') : '', day(o.issued), day(o.proof), s.st === 'Complete' ? 'Yes' : '', s.snag || '', s.f ? 'Yes' : '', s.note || '', t ? t.artLink || '' : '', ...K.map(k2 => sp[k2] || '')].map(q).join(','); }));
  saveFile(xFile('Sign data', 'csv'), new Blob(['﻿' + out.join('\n')], { type: 'text/csv' }));
};

/* ---------- the export menu: what each one is for ---------- */
XFN.art = () => exportArtPDF; XKIND.art = 'PDF';
XLIST.splice(0, XLIST.length,
  ['plans', 'Location Plans', 'Each floor plan marked up, with a legend of every sign and its copy. Then by zone or by sign type if you want them. PDF, or SVG frames for Figma.', 'For locations and briefing'],
  ['review', 'Client review', 'The paper version of the client portal. The plans, then a checklist zone by zone with Location and Content boxes, and a sign-off page.', 'For sign-off on paper'],
  ['art', 'Artwork schedule', 'Every sign type with all its copy, side B, translations and graphics, line by line, with a box to tick off each sign.', 'For artworking'],
  ['schedule', 'Sign schedule', 'Every sign in one table: code, name, copy, location, height, phase and status.', 'For the team and supplier'],
  ['types', 'Sign types', 'Every sign type with its colour, a short description and its subtypes.', 'For briefing and design review'],
  ['spec', 'Specification Document', 'The fabrication spec. Per sign type: specs, components and colours, artwork, drawing, then its schedule and where each one goes.', 'For the sign writer'],
  ['csv', 'Sign data', 'One row per sign with every field, Daymark’s review answers, what the client said, production steps and full spec.', 'For Excel, Sheets or other tools'],
  ['backup', 'Project backup', 'The whole project in one file: plans, signs, types, review rounds, comments and images. Import it from the Projects page.', 'To keep a copy or move the project']);

/* ---------- Sign schedule, Spec pages: a line saying what each page is, type headings like Location Plans ---------- */
const schedCols = u => ({ 0: { ...pxMono(), fontSize: pt(12), cellWidth: .8 * u }, 1: { cellWidth: 1.5 * u }, 2: { cellWidth: 1.2 * u }, 3: { cellWidth: 2.6 * u }, 4: { cellWidth: 1.5 * u }, 5: { cellWidth: .9 * u }, 6: { cellWidth: u }, 7: { cellWidth: u } });
exportSchedulePDF = async function () {
  if (!needPdf()) return; await loadXFonts(); await loadBrand(); const doc = pxDoc();
  const types = typesSorted().filter(t => signsOf(t.letter).some(inXS)); const n = types.reduce((a, t) => a + signsOf(t.letter).filter(inXS).length, 0);
  coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');
  newPage(doc); dTitle(doc, scopeLine(), 'Sign schedule');
  let y = xLead(doc, phLead(`Every sign in this job, by sign type: ${plural(n, 'sign')} across ${plural(types.length, 'type')}. Copy is set out line by line, as it reads on the sign. Heights are to the top of the sign unless stated, above finished floor level (AFFL).`));
  const u = (D.W - 2 * D.M) / 12;
  for (const t of types) {
    const l = signsOf(t.letter).filter(inXS).sort(byCode); if (y > D.end - 180) { newPage(doc); dTitle(doc, scopeLine(), 'Sign schedule, continued'); y = D.top + 10; }
    y = xTypeHead(doc, t, D.M, y, D.W - 2 * D.M, l.length, t.artLink ? { t: 'ARTWORK FOLDER', col: XC.red, url: safeUrl(t.artLink) } : null);
    doc.autoTable({ ...dTable(), ...pxStatus(8), startY: y + 4, head: [['CODE', 'NAME', 'SUBTYPE', 'COPY', 'LOCATION', 'HEIGHT AFFL', 'ARROWS', 'PHASE', 'STATUS']], body: subRowsX(t, l, s => [code(s), s.what || '', (altOf(s) || {}).name || stdName(t), pdfCopy(s, ''), locStr(s), s.h || hBySW(s) ? hTxt(s) : 'TBC', arrWords(s.dir) || '—', phName(phOf(s)), stCell(s)], 9),
      columnStyles: schedCols(u), didParseCell: d => { pxStatus(8).didParseCell(d); if (d.section === 'body' && d.cell.raw === 'TBC') d.cell.styles.textColor = XC.redA; },
      didDrawPage: d => { if (d.pageNumber > 1) dTitle(doc, scopeLine(), 'Sign schedule, continued'); } });
    y = doc.lastAutoTable.finalY + 56;
  }
  if (!types.length) { F(doc, 'r', 18); doc.text('No typed signs yet.', D.M, y + 20); }
  await endPx(doc); dFoot(doc, 'Sign schedule', (i, n2) => i === n2);
  saveFile(xFile('Sign Schedule', 'pdf'), doc.output('blob'));
};
{ const _spt = specTablePage; specTablePage = async function (doc, t, grey) {
  /* same table, with a line about how to read it */
  const pages0 = doc.getNumberOfPages(); await _spt(doc, t, grey); if (doc.getNumberOfPages() === pages0) return;
  doc.setPage(pages0 + 1); F(doc, 'r', 13); doc.setTextColor('#6B6B67'); doc.text('The full specification, section by section. TBC marks anything still to confirm.' + ((t.alts || []).length ? ' Subtypes only show where they differ from ' + stdName(t) + '.' : ''), D.W - D.M, D.M + 12, { align: 'right' }); doc.setTextColor(XC.ink); doc.setPage(doc.getNumberOfPages()); }; }
typeSchedulePage = async function (doc, t, grey, l) {
  if (!l.length) return; newPage(doc); dTitle(doc, pluralName(t.name), 'Sign schedule', t.letter);
  const y = xLead(doc, `Every ${t.name.toLowerCase()} in this job: what it says, where it goes and how high it sits.`);
  doc.autoTable({ ...dTable(), startY: y, showHead: 'everyPage', head: [['CODE', 'NAME', 'SUBTYPE', 'LOCATION', 'COPY', 'ARROWS', 'HEIGHT AFFL', 'PHASE']],
    body: subRowsX(t, l, s => [code(s), s.what || '', (altOf(s) || {}).name || stdName(t), locStr(s), pdfCopy(s, 'TBC'), arrWords(s.dir) || '—', s.h || hBySW(s) ? hTxt(s) : 'TBC', phName(phOf(s))], 8),
    columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: 110 }, 1: { cellWidth: 240 }, 2: { cellWidth: 200 }, 3: { cellWidth: 260 }, 4: { cellWidth: 520 }, 5: { cellWidth: 120 }, 6: { cellWidth: 150 } },
    didParseCell: d => { if (d.section === 'body' && d.cell.raw === 'TBC') d.cell.styles.textColor = XC.redA; },
    didDrawPage: d => { if (d.pageNumber > 1) dTitle(doc, pluralName(t.name), 'Sign schedule, continued', t.letter); } });
};
/* the full specification: label, value, a column per subtype. With no subtypes the table takes two thirds and the drawing sits beside it */
specTablePage = async function (doc, t, grey) {
  const alts = t.alts || []; const std = specGroups(t, null, 1); const subG = alts.map(a => specGroups(t, a, 1));
  const secs = []; const seen = new Set(); [std, ...subG].forEach(G => G.forEach(([g]) => { if (!seen.has(g)) { seen.add(g); secs.push(g); } }));
  const valOf = (G, g, l, i) => { const r = (G.find(x => x[0] === g) || [, []])[1].filter(x => x[0] === l); return r[i] ? r[i][1] : ''; };
  const body = [];
  for (const g of secs) {
    body.push([{ content: g.toUpperCase(), colSpan: 2 + alts.length, styles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(12), textColor: XC.ink, lineColor: XC.ink, lineWidth: { top: 1.5, bottom: .75 }, cellPadding: { top: 16, bottom: 8, left: 0, right: 0 } } }]);
    const labels = []; [std, ...subG].forEach(G => { const c = {}; ((G.find(x => x[0] === g) || [, []])[1]).forEach(([l]) => { c[l] = (c[l] || 0) + 1; const n = labels.filter(x => x[0] === l).length; if (c[l] > n) labels.push([l, c[l] - 1]); }); });
    for (const [l, i] of labels) { const sv = valOf(std, g, l, i); body.push([l, sv || 'TBC', ...subG.map(G => { const v = valOf(G, g, l, i); return !v ? '—' : v === sv ? 'As standard' : v; })]); }
  }
  if (!body.length) return;
  newPage(doc); dTitle(doc, pluralName(t.name), 'Full specification', t.letter);
  const y0 = xLead(doc, 'The full specification, section by section. TBC marks anything still to confirm.' + (alts.length ? ' Subtypes only show where they differ from ' + stdName(t) + '.' : ''));
  const wide = !alts.length; const right = wide ? D.W - gx(8) + GR.G : D.M; const tw = D.W - D.M - right; const vw = (tw - D.M - 330) / (1 + alts.length);
  doc.autoTable({ ...dTable(), startY: y0, margin: { left: D.M, right, top: D.top + 20, bottom: D.H - D.end }, showHead: 'everyPage', head: [['', alts.length ? stdName(t).toUpperCase() : 'SPECIFICATION', ...alts.map(a => (a.name + ' [' + altCode(t, a) + ']').toUpperCase())]], body,
    columnStyles: Object.fromEntries([[0, { cellWidth: 330, textColor: '#6B6B67' }], ...[...Array(1 + alts.length)].map((_, k) => [k + 1, { cellWidth: vw }])]),
    didParseCell: d => { if (d.section === 'body' && d.column.index > 1 && d.cell.raw === 'As standard') d.cell.styles.textColor = GREY; if (d.section === 'body' && d.cell.raw === 'TBC') d.cell.styles.textColor = XC.redA; },
    didAddPage: () => dTitle(doc, pluralName(t.name), 'Full specification, continued', t.letter) });
  if (wide) { const x = gx(8), w = D.W - D.M - x; const sp0 = nums(sizeStr(t)); const l = signsOf(t.letter); const hT = typicalH(l) || typAffl(t, null);
    doc.setPage(doc.getNumberOfPages() - (doc.lastAutoTable.pageCount || 1) + 1); dLab(doc, t.drawing ? 'Technical drawing' : 'Elevation' + (hT ? ', typical height' : ''), x, y0 + 4);
    if (t.drawing) await fitImage(doc, t.drawing, x, y0 + 24, w, 520, 2000); else if (sp0[0] && sp0[1]) elevation(doc, [x, y0 + 24, w, 520], sp0[0], sp0[1], sp0[2], affTop(hT, sp0[1], sxVal(t, null, 'affref')), t.faces, 1.4, undefined, sxVal(t, null, 'affref'), hT);
    doc.setPage(doc.getNumberOfPages()); }
  xNotes(doc, ['All dimensions are in mm. Heights are above finished floor level (AFFL).'], D.end + 4);
};
/* column rules stop above the footer */
dRule = (doc, x, y0 = D.top, y1 = D.end + 10) => { doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.line(x, y0, x, y1); };

/* Spec Document: bigger headings (Vic, Dec 14). A small mono category line, then the page's name large */
let XBIG = true; /* every export uses the clear title: small mono line, then the page name large */
{ const _small = dTitle; dTitle = function (doc, grey, black, code) {
    if (!XBIG) return _small(doc, grey, black, code);
    /* type pages: the type is the big line, the page kind sits above. Other pages: the page kind is big, the project scope sits above */
    const big = code ? grey : black, small = code ? String(black || '').toUpperCase() + '  [' + code + ']' : String(grey || '').toUpperCase();
    /* the small label sits top right, in line with the document name in the footer, so the big title has room (Vic, Dec 21) */
    /* long names: the big title gets smaller, then shortens, so it never runs into the label; the label never runs off the page (Vic, Dec 23) */
    const fit = (t, w) => { t = String(t || ''); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
    F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text(fit(small, (D.W - D.M - D.W * .675) * .9), D.W * .675, D.M + 12);
    const bw = D.W * .675 - D.M - 40; let bf = 40; F(doc, 'r', bf); while (bf > 26 && doc.getTextWidth(String(big || '')) > bw) { bf -= 2; F(doc, 'r', bf); }
    doc.setTextColor(XC.ink); doc.text(fit(big, bw), D.M - 3, D.M + 40, { charSpace: -.4 * bf / 40 }); }; }
{ const _spec = exportSpecPDF; exportSpecPDF = async function (...a) { const keep = { top: D.top, lab: D.lab, body: D.body }; XBIG = true; Object.assign(D, { top: 140, lab: 162, body: 204 }); try { return await _spec(...a); } finally { Object.assign(D, keep); } }; }

/* Spec document: a page for each sign (or group of identical signs) with its own spec, after its type */
async function ownSpecPages(doc, t, l) {
  const inL = new Set(l.map(s => s.id));
  for (const g of ownGroups(t.letter).map(g => g.filter(s => inL.has(s.id))).filter(g => g.length)) {
    const s0 = g[0], a = altOf(s0), ov = sOv(s0), sp = specOf(t, a);
    newPage(doc); dTitle(doc, pluralName(t.name) + ', own spec', 'Specification', t.letter);
    let y = xLead(doc, g.map(code).join(', ') + (g.length > 1 ? ' share these changes.' : ' has these changes.') + ' Everything else follows the ' + (a ? a.name + ' subtype' : t.name + ' sign type') + '.', D.top + 10, gw(6)) + 36;
    const xL = D.M, xV = D.M + 230, wV = (s0.drawing ? D.W / 2 - 40 : D.W - D.M) - xV;
    for (const [k, v] of Object.entries(ov)) { if (y > D.end - 40) break;
      F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text(doc.splitTextToSize(k.toUpperCase(), 210), xL, y);
      F(doc, 'r', 15); const vl = doc.splitTextToSize(String(v), wV); doc.text(vl, xV, y); let h = vl.length * 20;
      if (sp[k]) { F(doc, 'r', 12); doc.setTextColor('#808080'); const tl = doc.splitTextToSize('Type: ' + sp[k], wV); doc.text(tl, xV, y + h); h += tl.length * 16; doc.setTextColor(XC.ink); }
      y += h + 14; doc.setDrawColor('#D9D9D6'); doc.setLineWidth(.6); doc.line(xL, y - 8, xV + wV, y - 8); y += 10; }
    if (s0.drawing) { const x = D.W / 2, top = D.top + 10; F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text('DRAWING', x, top); await fitImage(doc, s0.drawing, x, top + 16, D.W - D.M - x, D.end - top - 16); }
  }
}

/* ---------- Sign types: the kit of parts. Every type with its picture, size, description and subtypes. No locations or schedule (Vic, Dec 22) ---------- */
async function exportTypesPDF() {
  if (!needPdf()) return;
  const types = typesSorted().filter(t => !(XHID && typeof HIDT !== 'undefined' && HIDT.has(t.letter)) && (!XS || signsOf(t.letter).some(inXS)));
  if (!types.length) { toast('Add a sign type first.'); return; }
  const keep = { top: D.top, lab: D.lab, body: D.body }; Object.assign(D, { top: 140, lab: 162, body: 204 });
  try {
    toast('Making the sign types…'); await loadXFonts(); await loadBrand(); const doc = pxDoc();
    coverPage(doc, GR.W, GR.H, 1, 'Sign types');
    /* a list like the plan panel: the type's colour pill, its name and count, then a short description underneath (Vic, Dec 22) */
    const GAP = 60, cw = (D.W - 2 * D.M - GAP) / 2, top = D.lab, PILL = 56;
    let col = 0, y = top; const start = () => { newPage(doc); dTitle(doc, scopeLine(), 'Sign types'); col = 0; y = top; };
    const meas = t => { F(doc, 'b', 26); const nl = doc.splitTextToSize(t.name || 'Sign type', cw - PILL - 90); F(doc, 'r', 17); const dl = t.desc ? doc.splitTextToSize(t.desc, cw - PILL - 20) : []; const subs = (t.alts || []).map(a => '[' + altCode(t, a) + '] ' + a.name); F(doc, 'm', 12); const sl = subs.length ? doc.splitTextToSize(('Subtypes: ' + subs.join('   ')).toUpperCase(), cw - PILL - 20) : []; return { nl, dl, sl, h: 30 + 34 + (nl.length - 1) * 32 + dl.length * 23 + (sl.length ? 10 + sl.length * 18 : 0) + 24 }; };
    start();
    for (const t of types) {
      const m = meas(t);
      if (y + m.h > D.end + 10) { if (col === 0) { col = 1; y = top; } else start(); }
      const x = D.M + col * (cw + GAP); doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.line(x, y, x + cw, y);
      let ty = y + 46; xpill(doc, x, ty - 9, t, 17);
      const tx = x + PILL + 20; /* a long name wraps, never cut off (Vic, Dec 23) */ F(doc, 'b', 26); doc.setTextColor(XC.ink); doc.text(m.nl, tx, ty, { lineHeightFactor: 32 / 26 }); ty += (m.nl.length - 1) * 32; const nm = m.nl[m.nl.length - 1];
      const n = signsOf(t.letter).filter(inXS).length; const nw = doc.getTextWidth(nm); F(doc, 'm', 13); doc.setTextColor(GREY); doc.text(String(n), tx + nw + 12, ty - 2);
      ty += 32; if (m.dl.length) { F(doc, 'r', 17); doc.setTextColor('#5A5A57'); doc.text(m.dl, tx, ty, { lineHeightFactor: 23 / 17 }); ty += m.dl.length * 23; }
      if (m.sl.length) { F(doc, 'm', 12); doc.setTextColor(GREY); doc.text(m.sl, tx, ty + 6, { lineHeightFactor: 1.5 }); }
      doc.setTextColor(XC.ink); y += m.h;
    }
    await endPx(doc);
    dFoot(doc, 'Sign types', (i, n) => i === n);
    saveFile(xFile('Sign Types', 'pdf'), doc.output('blob'));
  } finally { Object.assign(D, keep); }
}

/* ---------- every export as PDF or SVG (Vic, Dec 22) ----------
   SVG mode draws the real PDF and records each drawing call as it goes, so the SVG pages match the PDF exactly:
   same measuring, same tables. Each page becomes one SVG, zipped. Text stays live text in Suisse Int'l */
let XFMT = 'pdf';
const XVEC = new Map(); /* raster logos → their vector SVG, so SVG pages get the real logo */
function svgRecord(doc) {
  const sf = doc.internal.scaleFactor || 1, W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const pages = {}; let clipN = 0, depth = 0, path = null; const stack = [];
  const st = { fam: 'Suisse Int&apos;l', wt: 400, size: 16, tc: XC.ink, dc: XC.ink, fc: XC.ink, lw: 1, fo: 1, so: 1, dash: null };
  const pg = () => doc.internal.getCurrentPageInfo().pageNumber;
  const put = s => { const p = pg(); (pages[p] = pages[p] || []).push(s); };
  const n = v => (+v).toFixed(2).replace(/\.?0+$/, '') || '0';
  const hx = v => v.toString(16).padStart(2, '0');
  const col = (a, b, c) => { if (Array.isArray(a)) [a, b, c] = a; if (typeof a === 'number') { if (b == null) b = c = a; return '#' + [a, b, c].map(v => hx(Math.round(Math.max(0, Math.min(255, v))))).join(''); } return String(a || '#000'); };
  const dashA = () => st.dash && st.dash.length ? ` stroke-dasharray="${st.dash.map(n).join(' ')}"` : '';
  const paint = s => { if (s === undefined) s = 'S'; s = String(s); const f = /F|f/.test(s) && s !== 'S', d = /D|S/.test(s); return ` fill="${f ? st.fc : 'none'}"${f && st.fo < 1 ? ` fill-opacity="${n(st.fo)}"` : ''}` + (d ? ` stroke="${st.dc}" stroke-width="${n(st.lw)}"${st.so < 1 ? ` stroke-opacity="${n(st.so)}"` : ''}${dashA()}` : ''); };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const wrap = (name, fn) => { const o = doc[name].bind(doc); doc[name] = function (...a) { const top = depth === 0; depth++; try { if (top) fn(...a); } finally { depth--; } return o(...a) === doc ? doc : doc; }; };
  const keep = (name, fn) => { const o = doc[name].bind(doc); doc[name] = function (...a) { fn(...a); return o(...a); }; };
  keep('setFont', (f, s) => { const mono = /mono|courier/i.test(f || ''); st.fam = mono ? 'Suisse Int&apos;l Mono' : 'Suisse Int&apos;l'; st.wt = mono ? 700 : /bold/i.test(s || '') ? 600 : 400; });
  keep('setFontSize', s => { st.size = s / sf; });
  keep('setTextColor', (a, b, c) => { st.tc = col(a, b, c); }); keep('setDrawColor', (a, b, c) => { st.dc = col(a, b, c); }); keep('setFillColor', (a, b, c) => { st.fc = col(a, b, c); });
  keep('setLineWidth', w => { st.lw = w; }); keep('setLineDashPattern', a => { st.dash = a; });
  keep('setGState', g => { if (!g) return; if (g.opacity != null) st.fo = +g.opacity; if (g['stroke-opacity'] != null) st.so = +g['stroke-opacity']; });
  keep('saveGraphicsState', () => { stack.push({ s: { ...st }, open: 0 }); });
  keep('restoreGraphicsState', () => { const f = stack.pop(); if (!f) return; for (let i = 0; i < f.open; i++) put('</g>'); Object.assign(st, f.s); });
  keep('clip', () => { if (!path) return; const id = 'c' + (++clipN); put(`<clipPath id="${id}">${path}</clipPath><g clip-path="url(#${id})">`); if (stack.length) stack[stack.length - 1].open++; path = null; });
  keep('discardPath', () => { path = null; });
  wrap('rect', (x, y, w, h, s) => { if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } const r = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`; if (s === null) { path = `<rect ${r}/>`; return; } put(`<rect ${r}${paint(s)}/>`); });
  wrap('ellipse', (x, y, rx, ry, s) => { const e = `cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}"`; if (s === null) { path = `<ellipse ${e}/>`; return; } put(`<ellipse ${e}${paint(s)}/>`); });
  wrap('lines', (L, x, y, sc, s, closed) => { const [kx, ky] = sc || [1, 1]; let px = x, py = y, d = `M${n(x)} ${n(y)}`;
    for (const g of L) { if (g.length === 6) { d += `C${n(px + g[0] * kx)} ${n(py + g[1] * ky)} ${n(px + g[2] * kx)} ${n(py + g[3] * ky)} ${n(px + g[4] * kx)} ${n(py + g[5] * ky)}`; px += g[4] * kx; py += g[5] * ky; } else { px += g[0] * kx; py += g[1] * ky; d += `L${n(px)} ${n(py)}`; } }
    if (closed) d += 'Z'; if (s === null) { path = `<path d="${d}"/>`; return; } put(`<path d="${d}"${paint(s)} stroke-linejoin="round"/>`); });
  wrap('text', (t, x, y, o = {}) => { if (typeof t === 'number' && typeof x === 'string') [t, x, y] = [x, t, y]; o = o || {};
    let L = Array.isArray(t) ? t.slice() : String(t).split('\n'); if (o.maxWidth) L = L.flatMap(s => doc.splitTextToSize(String(s), o.maxWidth));
    const lh = (o.lineHeightFactor || doc.getLineHeightFactor()) * st.size, anc = o.align === 'center' ? 'middle' : o.align === 'right' ? 'end' : 'start';
    const bl = { top: 'text-before-edge', hanging: 'hanging', middle: 'central', bottom: 'text-after-edge' }[o.baseline] || '';
    const at = `font-family="${st.fam}" font-weight="${st.wt}" font-size="${n(st.size)}" fill="${st.tc}"${st.fo < 1 ? ` fill-opacity="${n(st.fo)}"` : ''}${anc !== 'start' ? ` text-anchor="${anc}"` : ''}${o.charSpace ? ` letter-spacing="${n(o.charSpace)}"` : ''}${bl ? ` dominant-baseline="${bl}"` : ''}${o.angle ? ` transform="rotate(${n(-o.angle)} ${n(x)} ${n(y)})"` : ''}`;
    L.forEach((s, i) => { if (s === '' || s == null) return; put(`<text x="${n(x)}" y="${n(y + i * lh)}" ${at} xml:space="preserve">${esc(s)}</text>`); }); });
  wrap('addImage', (img, fmt, x, y, w, h) => { if (img && typeof img === 'object' && !img.src && !img.toDataURL && img.imageData) { ({ x, y, w, h } = img); img = img.imageData; }
    const vec = XVEC.get(img); if (vec) { const vb = (vec.match(/viewBox="([^"]+)"/) || [])[1]; put(`<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${vb ? ` viewBox="${vb}"` : ''} preserveAspectRatio="none">${vec.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '')}</svg>`); return; }
    const src = typeof img === 'string' ? (img.startsWith('data:') ? img : 'data:image/' + String(fmt || 'png').toLowerCase() + ';base64,' + img) : img && img.toDataURL ? img.toDataURL('image/png') : img && img.src; if (!src) return;
    put(`<image href="${src}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"${st.fo < 1 ? ` opacity="${n(st.fo)}"` : ''}/>`); });
  doc.__svgPage = i => `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}" height="${n(H)}" viewBox="0 0 ${n(W)} ${n(H)}"><rect width="100%" height="100%" fill="#fff"/>${(pages[i] || []).join('')}</svg>`;
  /* the export asks for the PDF blob: give it a zip of SVG pages instead */
  const out = doc.output.bind(doc);
  doc.output = function (kind, ...a) { if (kind !== 'blob') return out(kind, ...a); const zip = new JSZip(); const N = doc.getNumberOfPages(), base = (doc.__svgName || window.__xsvgName || 'Page').replace(/[^\w\- ]+/g, '').trim();
    for (let i = 1; i <= N; i++) zip.file(base + ' ' + String(i).padStart(2, '0') + '.svg', doc.__svgPage(i));
    return zip.generateAsync({ type: 'blob' }); };
  return doc;
}
{ const _px = pxDoc; pxDoc = function () { const d = _px(); return XFMT === 'svg' ? svgRecord(d) : d; }; }
{ const _xf = xFile; xFile = function (name, ext) { if (XFMT === 'svg' && ext === 'pdf') { ext = 'zip'; window.__xsvgName = name; name = name + ' SVG'; } return _xf(name, ext); }; }
{ const _sf = saveFile; saveFile = async function (fn, data) { return _sf(fn, await data); }; }

/* the popup: PDF or SVG, remembering the last choice */
const XSVGOK = ['plans', 'review', 'art', 'schedule', 'types', 'spec'];
function askFormat(label) { return new Promise(res => {
  let last = 'pdf'; try { last = localStorage.getItem('wm-xfmt') || 'pdf'; } catch (e) { }
  const { el } = modal(`<h2>Export ${esc(label)}</h2><p>PDF to send or print. SVG to edit in Figma or Illustrator: one file per page, zipped.</p><div class="xfmt"><button class="btn${last === 'pdf' ? ' pri' : ''}" data-fmt="pdf">PDF</button><button class="btn${last === 'svg' ? ' pri' : ''}" data-fmt="svg">SVG</button></div><div class="mfoot"><button class="btn" id="xfno">Cancel</button></div>`);
  const done = v => { $('#modal').hidden = true; $('#modal').innerHTML = ''; if (v) try { localStorage.setItem('wm-xfmt', v); } catch (e) { } res(v); };
  el.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => done(b.dataset.fmt)); el.querySelector('#xfno').onclick = () => done(null);
  const f = el.querySelector(`[data-fmt="${last}"]`); if (f) f.focus();
}); }
{ const _run = runX; runX = async function (k, scope) {
    if (k === 'frames') k = 'plans'; if (!XSVGOK.includes(k)) return _run(k, scope);
    const f = await askFormat((XLIST.find(x => x[0] === k) || [, 'export'])[1]); if (!f) return;
    if (f === 'svg' && !window.JSZip) return toast('The zip library did not load. Check your connection and reload.');
    if (k === 'plans' && f === 'svg') return _run('frames', scope); /* Location Plans already has its own SVG frames, named by page */
    XFMT = f; try { return await _run(k, scope); } finally { XFMT = 'pdf'; } }; }
