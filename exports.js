/* Exports, in the same system as the tool: Suisse type, Mariana ink, white paper,
   red only as a signal, type pills, ruled lists. One layout feeds the PDF and the SVG frames. */
const XC = { ink: '#231F20', red: '#DE201F', inkA: [35, 31, 32], redA: [222, 32, 31] };
const XFONT = { files: [['SuisseIntl-Regular.ttf', 'Suisse', 'normal'], ['SuisseIntl-SemiBold.ttf', 'Suisse', 'bold'], ['SuisseIntlMono-Bold.ttf', 'SuisseMono', 'bold']], b64: null, ok: false };
/* opened straight from a file, the browser won't fetch the fonts or logo: load them from a script instead */
let LA_P = null;
function localAssets() { if (location.protocol !== 'file:') return Promise.resolve(); return LA_P = LA_P || new Promise(res => { const sc = document.createElement('script'); sc.src = 'localassets.js'; sc.onload = res; sc.onerror = res; document.head.appendChild(sc); }); }
async function loadXFonts() {
  if (XFONT.b64) return XFONT.ok;
  try {
    await localAssets(); const LA = window.__LOCALASSETS;
    XFONT.b64 = await Promise.all(XFONT.files.map(async ([f]) => { if (LA && LA.fonts[f]) return LA.fonts[f]; const r = await fetch('fonts/' + f); if (!r.ok) throw new Error('font'); const u = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }));
    XFONT.ok = true;
  } catch (e) { XFONT.b64 = []; XFONT.ok = false; }
  return XFONT.ok;
}
function newDoc(o) { const doc = new (jsPDFCtor())(o); if (XFONT.ok) XFONT.files.forEach(([f, n, st], i) => { doc.addFileToVFS(f, XFONT.b64[i]); doc.addFont(f, n, st); }); doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink); return doc; }
const FN = { r: () => XFONT.ok ? ['Suisse', 'normal'] : ['helvetica', 'normal'], b: () => XFONT.ok ? ['Suisse', 'bold'] : ['helvetica', 'bold'], m: () => XFONT.ok ? ['SuisseMono', 'bold'] : ['courier', 'bold'] };
const F = (doc, k, size) => { doc.setFont(...FN[k]()); if (size) doc.setFontSize(size * (doc.__fs || 1)); };
const xDate = () => new Date().toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' });
const projLine = () => { const p = proj(); return (p.jobCode ? p.jobCode + '  ' : '') + (p.name || ''); };
const scopeLine = () => !XS ? '' : [XS.t ? pluralName((typeOf(XS.t) || {}).name || XS.t) : '', XS.ph != null ? phName(XS.ph) : ''].filter(Boolean).join(', '); /* only name what was filtered */
const STCOL = { Draft: null, Approved: '#202D85', Artworked: '#2E9E5B', Complete: '#231F20' };
const opac = (doc, a) => { try { doc.setGState(new doc.GState({ opacity: a, 'stroke-opacity': a })); } catch (e) { } }; /* strokes too, so hatching and runs keep their opacity (Vic, Dec 21) */
// shading / shaded zone fill in a PDF: solid, or a pattern drawn inside a clip of the shape (P = page points)
function pdfFill(doc, P, f, poly) {
  if (f.pat === 'none') return;
  doc.setFillColor(f.col); doc.setDrawColor(f.col); opac(doc, f.a);
  if (f.pat === 'solid') { poly(P, 'F'); opac(doc, 1); return; }
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const g = doc.internal.pageSize.getWidth() / 190;
  doc.saveGraphicsState(); poly(P, null); doc.clip(); doc.discardPath(); doc.setLineWidth(g * .09);
  if (f.pat === 'dots') { for (let x = x0; x <= x1; x += g) for (let y = y0; y <= y1; y += g) doc.circle(x, y, g * .13, 'F'); }
  else { const H = y1 - y0, W = x1 - x0;
    if (f.pat === 'grid') { for (let x = x0; x <= x1; x += g) doc.line(x, y0, x, y1); for (let y = y0; y <= y1; y += g) doc.line(x0, y, x1, y); }
    else { for (let t = -H; t <= W; t += g) doc.line(x0 + t, y0, x0 + t + H, y1); if (f.pat === 'cross') for (let t = 0; t <= W + H; t += g) doc.line(x0 + t, y0, x0 + t - H, y1); } }
  doc.restoreGraphicsState(); opac(doc, 1);
}

/* Daymark document styling: wordmark top left, document name and date in red mono caps, big red title on the cover */
const WM = { svg: '', png: null };
async function loadBrand() {
  if (WM.svg) return; await localAssets(); /* opened as a file, the logo comes from localassets.js; it still needs drawing to a PNG for the PDF cover (Vic, Dec 22) */ if (window.__LOCALASSETS && window.__LOCALASSETS.wordmark) WM.svg = window.__LOCALASSETS.wordmark; else try { WM.svg = await (await fetch('brand/daymark-wordmark.svg')).text(); } catch (e) { WM.svg = ''; return; }
  WM.png = await new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 134 * 8; c.height = 24 * 8; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(WM.svg); }); if (WM.png) XVEC.set(WM.png, WM.svg);
}
const dmy = () => { const d = new Date(); return [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map(n => String(n).padStart(2, '0')).join('.'); };
/* ---------- One grid for every export: 1920 x 1080 page, 60 margin, 12 columns, 30 gutter ----------
   Columns: gx(i) is the left edge of column i, gw(n) the width of n columns. gx(8) = 1280 = two thirds, where the
   document name sits in the header. Rows: header and footer baselines, titles, labels, body start and end. */
const GR = { W: 1920, H: 1080, M: 60, C: 12, G: 30 };
GR.CW = (GR.W - 2 * GR.M - (GR.C - 1) * GR.G) / GR.C;
const gx = i => GR.M + i * (GR.CW + GR.G);
const gw = n => n * GR.CW + (n - 1) * GR.G;
const ROW = { head: 44.5, foot: 1047, title: 150, sub: 216, rule: 250, label: 290, body: 320, end: 1000, band: 96 };
const TS = { cover: 170, title: 64, head: 34, lead: 22, body: 15, label: 13 };
/* k scales the 1920 px Daymark template to the page: 1 for 16:9 frames, 32/60 for A4 */
function chrome(doc, title, skip = (i, n) => i === 1) {
  const n = doc.getNumberOfPages(), W = GR.W, M = GR.M; const client = projLine().toUpperCase();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); opac(doc, 1); if (i === 1) { coverHead(doc, title); continue; } if (skip(i, n)) continue;
    doc.setTextColor(XC.ink); F(doc, 'm', TS.label);
    doc.text(client, M, ROW.head); doc.text(title.toUpperCase(), gx(8), ROW.head); doc.setFillColor(XC.ink); doc.lines([[13.36, 0], [5.32, 21], [-19, 0]], W - M - 13.68, 30, [1, 1], 'F', true);
    doc.text(dmy(), gx(8), ROW.foot); doc.text(String(i).padStart(2, '0') + '/' + String(n).padStart(2, '0'), W - M, ROW.foot, { align: 'right' });
  }
}
function coverHead(doc, title) { doc.setTextColor(XC.red); F(doc, 'm', TS.label); if (WM.png) doc.addImage(WM.png, 'PNG', 59, 29, 134, 24); doc.text(title.toUpperCase(), gx(8), ROW.head); doc.text(dmy(), GR.W - GR.M, ROW.head, { align: 'right' }); doc.setTextColor(XC.ink); }
/* page title: black line, then an optional grey line under it; a code in brackets at the right */
function pageTitle(doc, black, grey, code) {
  F(doc, 'r', TS.title); doc.setTextColor(XC.ink); doc.text(black, GR.M - 3, ROW.title, { charSpace: -1 }); if (grey) { doc.setTextColor('#4C4C4C'); doc.text(grey, GR.M - 3, ROW.sub, { charSpace: -1 }); doc.setTextColor(XC.ink); }
  if (code) doc.text('[' + code + ']', GR.W - GR.M, ROW.title, { align: 'right', charSpace: -1 });
}
function coverPage(doc, W, H, k, l2) {
  const M = 60 * k, name = proj().name || 'Project'; let fs = 170 * k; F(doc, 'b', fs); const cs = -fs * .025;
  const wmax = Math.max(doc.getTextWidth(name), doc.getTextWidth(l2)) * 1.0; if (wmax > W - 2 * M) { fs *= (W - 2 * M) / wmax; F(doc, 'b', fs); }
  doc.setTextColor(XC.red); const y2 = H - 80 * k, y1 = y2 - fs * .988; doc.text(name, M + 4 * k, y1, { charSpace: cs }); doc.text(l2, M + 4 * k, y2, { charSpace: cs }); doc.setTextColor(XC.ink);
  /* the project status note gets its own page straight after the cover (Vic, Dec 21) */
  const pj = proj(); if (pj.status && pj.statusOn !== false) { doc.addPage(); const x = M + 4 * k, w = W * .58;
    const fz = H * .036; F(doc, 'r', fz); const ln = doc.splitTextToSize(pj.status, w).slice(0, 12), lh = fz * 1.22; const yb = H * .84; let y = yb - (ln.length - 1) * lh;
    doc.setTextColor(XC.ink); doc.text(ln, x, y, { lineHeightFactor: 1.22, charSpace: -fz * .012 });
    F(doc, 'm', 8.5 * k); doc.text(('Where we’re up to' + (pj.statusAt ? ' · ' + new Date(pj.statusAt).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '')).toUpperCase(), x, y - fz * 1.05 - 16 * k, { charSpace: .4 * k }); }
}
/* the type pill, coloured like the tool */
function xpill(doc, x, cy, t, size) {
  const L = t ? t.letter : ''; F(doc, 'm', size); const tw = doc.getTextWidth(L); const h = size * 1.8, w = Math.max(h * 1.35, tw + size * 1.4);
  const c = typeCol(t) || XC.ink; doc.setFillColor(c); doc.roundedRect(x, cy - h / 2, w, h, h / 2, h / 2, 'F');
  doc.setTextColor(lightCol(c) ? XC.ink : '#FFFFFF'); doc.text(L, x + w / 2, cy + size * .36, { align: 'center' }); doc.setTextColor(XC.ink); return w;
}
function typeHead(doc, t, x, y, size, sub) {
  const w = xpill(doc, x, y - size * .34, t, size * .42); F(doc, 'r', size); const nm = pluralName(t.name); doc.text(nm, x + w + size * .38, y);
  if (sub) { const nw = doc.getTextWidth(nm); F(doc, 'r', Math.max(9, size * .4)); doc.text(sub, x + w + size * .38 + nw + size * .5, y); }
}
const tStyle = (o = {}) => ({ theme: 'plain', styles: { font: FN.r()[0], fontStyle: FN.r()[1], fontSize: 8.5, textColor: XC.inkA, lineColor: XC.inkA, lineWidth: { bottom: .4 }, cellPadding: { top: 5.5, bottom: 5.5, left: 0, right: 10 }, valign: 'top', overflow: 'linebreak' }, headStyles: { font: FN.r()[0], fontStyle: FN.r()[1], fontSize: 7.5, lineWidth: { bottom: .9 } }, ...o });
const monoCol = () => ({ font: FN.m()[0], fontStyle: 'bold' });
const statusCell = col => ({ didParseCell: d => { if (d.column.index === col) d.cell.styles.cellPadding = { top: 5.5, bottom: 5.5, left: 11, right: 6 }; }, didDrawCell: d => { if (d.section !== 'body' || d.column.index !== col) return; const st = d.cell.raw && d.cell.raw.st; const c = STCOL[st]; const doc = d.doc; doc.setLineWidth(.7); doc.setDrawColor(c || XC.ink); const cy = d.cell.y + 5.5 + 3.4; if (c) { doc.setFillColor(c); doc.circle(d.cell.x + 3, cy, 2.6, 'FD'); } else doc.circle(d.cell.x + 3, cy, 2.6, 'S'); } });
const stCell = s => ({ content: stLbl(s.st), st: s.st });
const sectionLabel = (doc, txt, x, y, w) => { doc.setDrawColor(XC.ink); F(doc, 'b', 10); doc.text(txt, x, y); doc.setLineWidth(.8); doc.line(x, y + 6, x + w, y + 6); return y + 6; };
const locStr = s => planName(s.plan) + ((zoneOf(s) || {}).name ? ' · ' + zoneOf(s).name : '');
const arrWords = d => dirWords(d);
const ovStr = s => Object.entries(s.ov || {}).map(([k, v]) => k + ': ' + v).join('\n');

/* drawing: render part of a plan, then draw zones, shading and pins over it as vectors */
const planExtent = pl => planBounds(pl);
async function renderRegion(pl, region, pw, ph, fmt) {
  const c = document.createElement('canvas'); c.width = Math.round(pw); c.height = Math.round(ph); const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  const s = Math.min(pw / region[2], ph / region[3]); const ox = (pw - region[2] * s) / 2 - region[0] * s, oy = (ph - region[3] * s) / 2 - region[1] * s;
  if (typeof drawPlanPieces === 'function') await drawPlanPieces(ctx, pl, [s, 0, 0, s, ox, oy]);
  else { const rev = lastRev(pl); const e = await getEnt(rev.asset, rev.page, rev.oc); await e.page.render({ canvasContext: ctx, optionalContentConfigPromise: e.ocp, viewport: e.vp, transform: mul([s, 0, 0, s, ox, oy], rev.T || I) }).promise; }
  /* where the drawing's ink actually sits, so captions can line up with it */
  let ink = null; try { const d = ctx.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y1 = 0, x1 = 0, y0 = c.height; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const i = (y * c.width + x) * 4; if (d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200) { if (x < x0) x0 = x; if (y > y1) y1 = y; if (x > x1) x1 = x; if (y < y0) y0 = y; } } if (y1) ink = [x0, y1, x1, y0]; } catch (e) { }
  return { img: c.toDataURL(fmt === 'png' ? 'image/png' : 'image/jpeg', .92), s, ox, oy, pw, ph, ink };
}
function xshape(doc, shape, x, y, r, col) {
  doc.setFillColor(col);
  if (shape === 'square') doc.rect(x - r, y - r, 2 * r, 2 * r, 'F');
  else if (shape === 'triangle') doc.triangle(x, y - r * 1.15, x + r * 1.1, y + r * .85, x - r * 1.1, y + r * .85, 'F');
  else if (shape === 'diamond') { const d = r * 1.2; doc.lines([[d, d], [-d, d], [-d, -d]], x, y - d, [1, 1], 'F', true); }
  else doc.circle(x, y, r, 'F');
}
function xpin(doc, s, X, Y, k, hi) {
  const t = typeOf(s.t); const c = code(s); const col = hi ? XC.red : (signCol(s) || XC.ink);
  if (hi) { doc.setDrawColor(XC.red); doc.setLineWidth(1.6 * k); doc.circle(X, Y, 11 * k, 'S'); }
  doc.setDrawColor('#FFFFFF'); xshape(doc, t ? t.shape : 'circle', X, Y, 5.5 * k, col);
  F(doc, 'm', 10.5 * k); const tw = doc.getTextWidth(c); const lx = X + 12 * k, h = 16 * k, w = tw + 10 * k;
  doc.setLineWidth(.9 * k); doc.setDrawColor(hi ? XC.red : XC.ink); doc.setFillColor(hi ? XC.red : '#FFFFFF'); doc.rect(lx, Y - h / 2, w, h, 'FD');
  doc.setTextColor(hi ? '#FFFFFF' : XC.ink); doc.text(c, lx + 5 * k, Y + 3.7 * k); doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink);
}
/* box = [x,y,w,h] in doc units, q = render pixels per doc unit */
async function drawPlan(doc, pl, region, box, o = {}) {
  const k = o.k || 1, q = o.q || 2.5; const r = await renderRegion(pl, region, box[2] * q, box[3] * q, o.fmt);
  doc.addImage(r.img, o.fmt === 'png' ? 'PNG' : 'JPEG', box[0], box[1], box[2], box[3], undefined, 'FAST');
  const X = x => box[0] + (r.ox + x * r.s) / q, Y = y => box[1] + (r.oy + y * r.s) / q;
  doc.saveGraphicsState(); doc.rect(box[0], box[1], box[2], box[3], null); doc.clip(); doc.discardPath();
  const poly = (pts, style) => { const P = pts.map(p => [X(p[0]), Y(p[1])]); doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], style, true); };
  const ptsOf = m => m.pts || (m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : null);
  for (const m of S.marks.values()) {
    if (m.level !== pl.id || !xMarkOn(m)) continue; const pts = ptsOf(m); if (!pts) continue;
    if (m.kind === 'area' || (m.kind === 'zone' && m.shade)) pdfFill(doc, pts.map(p => [X(p[0]), Y(p[1])]), markFill(m), (Q, st) => doc.lines(Q.slice(1).map((p, i) => [p[0] - Q[i][0], p[1] - Q[i][1]]), Q[0][0], Q[0][1], [1, 1], st, true));
    if (m.kind === 'area' && m.line) { const Q = pts.map(p => [X(p[0]), Y(p[1])]); doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.4 * k); if (m.dash) doc.setLineDashPattern([7 * k, 5 * k], 0); doc.lines(Q.slice(1).map((p, i) => [p[0] - Q[i][0], p[1] - Q[i][1]]), Q[0][0], Q[0][1], [1, 1], 'S', true); doc.setLineDashPattern([], 0); doc.setDrawColor(XC.ink); }
    if (m.kind === 'line' && m.pts && m.pts.length > 1) { const Q = m.pts.map(p => [X(p[0]), Y(p[1])]); doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.4 * k); if (m.dash) doc.setLineDashPattern([7 * k, 5 * k], 0); doc.lines(Q.slice(1).map((p, i) => [p[0] - Q[i][0], p[1] - Q[i][1]]), Q[0][0], Q[0][1], [1, 1], 'S', false); doc.setLineDashPattern([], 0); doc.setDrawColor(XC.ink); continue; }
    if (m.kind === 'zone' && o.zones !== false) { doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(.9 * k); poly(pts, 'S'); if (m.name) { const c = labelPt(pts); F(doc, 'm', 6.5 * k); doc.text(String(m.name).toUpperCase(), X(c[0]), Y(c[1]) + 2.2 * k, { align: 'center' }); } }
  }
  const sel = o.signs || liveSigns().filter(s => s.plan === pl.id && inXS(s));
  /* runs and areas (Vic, Dec 21) */
  const spPoly = (P, st) => doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], st, st !== 'S');
  for (const s of sel) if (s.span && s.span.pts && s.span.pts.length > 1) { const col = signCol(s) || typeCol(typeOf(s.t)) || XC.ink, P = s.span.pts.map(q => [X(q[0]), Y(q[1])]);
    const A = (s.span.a ?? 100) / 100, pat = s.span.fill || 'solid';
    if (s.span.k === 'area') { pdfFill(doc, P, { pat, col, a: Math.min(1, .14 * A * (pat === 'solid' ? 1 : 5)) }, (Q, st) => spPoly(Q, st)); doc.setDrawColor(col); doc.setLineWidth(1 * k); doc.setLineDashPattern([5 * k, 3 * k], 0); spPoly(P, 'S'); doc.lines([[P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]]], P[P.length - 1][0], P[P.length - 1][1], [1, 1], 'S', false); doc.setLineDashPattern([], 0); }
    else { try { doc.saveGraphicsState(); doc.setGState(new doc.GState({ 'stroke-opacity': .55 * A })); } catch (e) { } doc.setDrawColor(col); doc.setLineWidth(4.5 * k); doc.setLineJoin && doc.setLineJoin('round'); spPoly(P, 'S'); try { doc.restoreGraphicsState(); } catch (e) { } }
    doc.setDrawColor(XC.ink); }
  for (const s of sel) if (s.id !== o.hi) { xpin(doc, s, X(s.x), Y(s.y), k, false); (s.more || []).forEach(q => xpin(doc, s, X(q[0]), Y(q[1]), k, false)); }
  const h = o.hi && S.signs.get(o.hi); if (h) xpin(doc, h, X(h.x), Y(h.y), k, true);
  doc.restoreGraphicsState(); doc.setDrawColor(XC.ink); doc.setTextColor(XC.ink);
}
/* icons and arrows as small images (pictograms come from the same set as the tool) */
const XIMG = new Map();
async function svgPng(svg, px) { if (XIMG.has(svg)) return XIMG.get(svg); const p = new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0, px, px); res(c.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); XIMG.set(svg, p); return p; }
const icoSvg = k => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="#231F20" color="#231F20">${ICONS[k][1]}</svg>`;
const arrSvg = d => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><g transform="rotate(${DIRS[d]} 12 12)" fill="none" stroke="#231F20" stroke-width="2.6" stroke-linecap="square"><path d="M12 21V4M5 11l7-7 7 7"/></g></svg>`;

/* ---------- Daymark 16:9 document pages (modelled on the Daymark signage pack) ---------- */
let pxDoc = () => { const d = newDoc({ orientation: 'landscape', unit: 'px', format: [GR.W, GR.H], hotfixes: ['px_scaling'] }); d.__fs = .75; return d; };
const newPage = doc => doc.addPage([GR.W, GR.H], 'landscape');
const pt = px => px * .75; /* autotable sizes are points */
const pxStyle = (o = {}) => ({ theme: 'plain', styles: { font: FN.r()[0], fontStyle: FN.r()[1], fontSize: pt(TS.body), textColor: XC.inkA, lineColor: XC.inkA, lineWidth: { bottom: 1 }, cellPadding: { top: 9, bottom: 9, left: 0, right: 16 }, valign: 'top', overflow: 'linebreak' }, headStyles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(TS.label), lineWidth: { bottom: 2 } }, margin: { left: GR.M, right: GR.M, top: ROW.rule, bottom: GR.H - ROW.end }, ...o });
const pxMono = () => ({ font: FN.m()[0], fontStyle: 'bold' });
const pxStatus = col => ({ didParseCell: d => { if (d.column.index === col) d.cell.styles.cellPadding = { top: 9, bottom: 9, left: 20, right: 8 }; }, didDrawCell: d => { if (d.section !== 'body' || d.column.index !== col) return; const c = STCOL[d.cell.raw && d.cell.raw.st]; const doc = d.doc; doc.setLineWidth(1.4); doc.setDrawColor(c || XC.ink); const cy = d.cell.y + 9 + 7; if (c) { doc.setFillColor(c); doc.circle(d.cell.x + 6, cy, 5, 'FD'); } else doc.circle(d.cell.x + 6, cy, 5, 'S'); doc.setDrawColor(XC.ink); } });
const capLabel = (doc, txt, x, y) => { F(doc, 'm', TS.label); doc.setTextColor(XC.ink); doc.text(String(txt).toUpperCase(), x, y); };
/* the rule that opens the content area, and column rules in the gutters */
const hrule = (doc, y = ROW.rule) => { doc.setDrawColor(XC.ink); doc.setLineWidth(2); doc.line(GR.M, y, GR.W - GR.M, y); };
const vrule = (doc, col) => { doc.setDrawColor(XC.ink); doc.setLineWidth(1); const x = gx(col) - GR.G / 2; doc.line(x, ROW.rule, x, ROW.end); };
/* red end page with a white wordmark */
async function endPx(doc) {
  newPage(doc); doc.setFillColor(XC.red); doc.rect(0, 0, GR.W, GR.H, 'F');
  if (WM.svg) { const white = WM.svg.replace(/#DE201F/gi, '#FFFFFF'); const png = await new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 134 * 10; c.height = 24 * 10; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(white); }); if (png && typeof XVEC !== 'undefined') XVEC.set(png, white); if (png) { const w = GR.W - 2 * GR.M; doc.addImage(png, 'PNG', GR.M, GR.H - GR.M - w * 24 / 134, w, w * 24 / 134, undefined, 'FAST'); } }
}
/* colours: a swatch for CMYK; Pantone and other systems show as an outlined box with the reference */
function cmykHex(v) { const n = nums(v); if (n.length < 4) return null; const [c, m, y, k] = n.map(x => Math.min(100, x) / 100); const f = x => Math.round(255 * (1 - x) * (1 - k)).toString(16).padStart(2, '0'); return '#' + f(c) + f(m) + f(y); }
const nums = str => (String(str || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
/* dimensioned elevation: the sign at its size, its mounting height above the floor. z scales type and ticks */
function elevation(doc, box, w, h, d, affl, faces, z = 1, fill, ref, a0) {
  const [bx, by, bw, bh] = box; doc.setDrawColor(XC.ink); doc.setTextColor(XC.ink);
  if (!w || !h) { F(doc, 'r', 8 * z); doc.text('Size not set yet. Add it in System.', bx, by + 14 * z); return; }
  const top = affl && affl >= h ? affl : 0; const span = top || h; const padL = (top ? 64 : 20) * z, padT = 26 * z, padR = 50 * z, padB = (top ? 22 : 10) * z;
  const sc = Math.min((bw - padL - padR) / w, (bh - padT - padB) / span); const sw = w * sc, sh = h * sc;
  const x0 = bx + padL + ((bw - padL - padR) - sw) / 2, floorY = top ? by + padT + top * sc : by + padT + sh, y0 = top ? floorY - top * sc : by + padT;
  doc.setLineWidth(1.2 * z); doc.setFillColor(fill || '#FFFFFF'); doc.rect(x0, y0, sw, sh, 'FD'); doc.setLineWidth(.35 * z); for (let k = -sh, st = 5 * z; k < sw; k += st) { const t0 = Math.max(0, -k), t1 = Math.min(sh, sw - k); if (t1 > t0) doc.line(x0 + k + t0, y0 + sh - t0, x0 + k + t1, y0 + sh - t1); } doc.setLineWidth(1.2 * z); doc.rect(x0, y0, sw, sh, 'S');
  const tick = (x1, y1, x2, y2) => { doc.setLineWidth(.5 * z); doc.line(x1, y1, x2, y2); const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 4, l = 3 * z; [[x1, y1], [x2, y2]].forEach(([x, y]) => doc.line(x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l)); };
  F(doc, 'm', 7.5 * z);
  tick(x0, y0 - 12 * z, x0 + sw, y0 - 12 * z); doc.setLineWidth(.3 * z); doc.line(x0, y0 - 16 * z, x0, y0 - 2 * z); doc.line(x0 + sw, y0 - 16 * z, x0 + sw, y0 - 2 * z); doc.text(w + '', x0 + sw / 2, y0 - 16 * z, { align: 'center' });
  tick(x0 + sw + 12 * z, y0, x0 + sw + 12 * z, y0 + sh); doc.setLineWidth(.3 * z); doc.line(x0 + sw + 2 * z, y0, x0 + sw + 16 * z, y0); doc.line(x0 + sw + 2 * z, y0 + sh, x0 + sw + 16 * z, y0 + sh); doc.text(h + '', x0 + sw + 18 * z, y0 + sh / 2 + 2.5 * z);
  if (top) {
    doc.setLineWidth(1 * z); doc.line(bx + 8 * z, floorY, bx + bw - 8 * z, floorY); doc.setLineWidth(.4 * z); for (let x = bx + 12 * z; x < bx + bw - 8 * z; x += 7 * z) doc.line(x, floorY, x - 5 * z, floorY + 5 * z);
    const ax = bx + padL - 26 * z, ry = ref === 'centre' ? y0 + sh / 2 : ref === 'bottom' ? y0 + sh : y0; tick(ax, ry, ax, floorY); doc.setLineWidth(.3 * z); doc.line(ax - 4 * z, ry, x0 - 2 * z, ry); doc.text((a0 || top) + '', ax - 4 * z, (ry + floorY) / 2 + 2.5 * z, { align: 'right' }); F(doc, 'r', 6.5 * z); doc.text('AFFL', ax - 4 * z, (ry + floorY) / 2 + 11 * z, { align: 'right' }); doc.text('Finished floor level', bx + bw - 8 * z, floorY + 14 * z, { align: 'right' });
  }
  F(doc, 'r', 7 * z); doc.text([d ? 'Depth ' + d : '', faces ? faces + ' sided' : ''].filter(Boolean).join(' · ') + (d || faces ? '   ' : '') + 'All dimensions in mm', bx, by + bh + 2 * z);
}
/* copy tile: the sign face at its proportions with its copy and arrows. Not artwork: the real artwork is the snapshot and the Dropbox files */
async function artTile(doc, s, x, y, w, h) {
  const sp = effSpec(s), sz = nums(sp['Overall size']); const ar = sz[0] && sz[1] ? sz[0] / sz[1] : .75;
  let tw = w, th = w / ar; if (th > h) { th = h; tw = h * ar; }
  doc.setDrawColor(XC.ink); doc.setLineWidth(1.2); doc.setFillColor('#FFFFFF'); doc.rect(x, y, tw, th, 'FD');
  const pad = Math.max(6, Math.min(tw, th) * .08); let cy = y + pad;
  const ds = dirsOf(s.dir); const as = Math.min(28, Math.max(12, th * .16));
  for (let i = 0; i < Math.min(3, ds.length); i++) { const im = await svgPng(arrSvg(ds[i]), 192); if (im) doc.addImage(im, 'PNG', x + pad + i * (as + 4), cy, as, as); }
  if (ds.length) cy += as + pad * .5;
  const fs = Math.max(9, Math.min(28, th * .16, tw * .12)); F(doc, 'r', fs); doc.setTextColor(XC.ink); const lines = doc.splitTextToSize(s.nc ? '' : (s.copy || (s.gfx ? 'Graphics: ' + s.gfx : 'No copy yet')), tw - 2 * pad).slice(0, Math.max(1, Math.floor((y + th - pad - cy) / (fs * 1.15)))); doc.text(lines, x + pad, cy + fs * .85, { lineHeightFactor: 1.15 });
  return [tw, th];
}

/* ---------- Document pages, modelled on the Daymark signage pack ----------
   One layout for the Specification Document, the Sign schedule and the Client review: small two-line title top left
   (grey line over black), the code top right, three columns split by thin rules, mono caps labels, and a footer with
   project, document name, date and page. Columns: specifications 50-450, artwork 520-1120, visualisation 1220-1870. */
const D = { W: 1920, H: 1080, M: 50, t1: 76, t2: 120, ts: 38, top: 160, lab: 178, body: 226, end: 1000, foot: 1040, c1: 50, c1w: 400, r1: 475, c2: 520, c2w: 600, r2: 1170, c3: 1220, c3w: 650 };
const GREY = '#808080';
function dTitle(doc, grey, black, code) {
  F(doc, 'b', D.ts); if (grey) { doc.setTextColor(GREY); doc.text(grey, D.M - 2, D.t1); } doc.setTextColor(XC.ink); doc.text(black, D.M - 2, grey ? D.t2 : D.t1);
  if (code) doc.text('[' + code + ']', D.W - D.M, (D.t1 + D.t2) / 2 + 6, { align: 'right' });
}
const dLab = (doc, txt, x, y = D.lab) => { F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text(String(txt).toUpperCase(), x, y); };
let dRule = (doc, x, y0 = D.top, y1 = D.foot - 10) => { doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.line(x, y0, x, y1); };
const dHr = (doc, x0, x1, y) => { doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.line(x0, y, x1, y); };
function dFoot(doc, title, skip) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); opac(doc, 1); if (i === 1) { coverHead(doc, title); continue; } if (skip && skip(i, n)) continue;
    doc.setTextColor(XC.ink); F(doc, 'm', 12);
    doc.text(projLine().toUpperCase(), D.M, D.foot); doc.text(title.toUpperCase(), D.W * .675, D.foot); doc.text(dmy(), D.W * .84, D.foot); doc.text(String(i).padStart(2, '0') + '/' + String(n).padStart(2, '0'), D.W - D.M, D.foot, { align: 'right' });
  }
}
/* tables: mono caps head, sans rows, thin rules */
const dTable = (o = {}) => ({ theme: 'plain', styles: { font: FN.r()[0], fontStyle: FN.r()[1], fontSize: pt(14), textColor: XC.inkA, lineColor: XC.inkA, lineWidth: { bottom: .75 }, cellPadding: { top: 8, bottom: 8, left: 0, right: 14 }, valign: 'top', overflow: 'linebreak' }, headStyles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(12), lineWidth: { bottom: 1.5 } }, margin: { left: D.M, right: D.M, top: D.top, bottom: D.H - D.end }, ...o });
function subRowsX(t, l, mk, n) {
  if (!hasSubs(t)) return l.map(mk); const out = [];
  for (const { a, g } of subGroups(t, l)) { if (!a) { g.forEach(s => out.push(mk(s))); continue; } out.push([{ content: (a ? altCode(t, a) + '  ' + a.name : 'Standard').toUpperCase() + '   ' + g.length, colSpan: n, _sub: 1, styles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(11), textColor: XC.ink, lineColor: XC.ink, lineWidth: { top: 2.2, bottom: .75 }, cellPadding: { top: 14, bottom: 8, left: 0, right: 0 }, minCellHeight: 0 } }]); g.forEach(s => out.push(mk(s))); }
  return out;
}
const codesLine = l => { const c = l.map(code); return c.length > 8 ? c.slice(0, 3).join(', ') + ' … ' + c[c.length - 1] : c.join(', '); };
const typicalH = l => { const hs = l.map(s => +s.h).filter(Boolean); return hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : 0; };
async function fitImage(doc, id, x, y, w, h, px = 1800, align = 'top') { const im = await assetImage(id, px); if (!im) return 0; const sc = Math.min(w / im.w, h / im.h); const iw = im.w * sc, ih = im.h * sc; doc.addImage(im.data, 'JPEG', x + (align === 'center' ? (w - iw) / 2 : 0), y + (align === 'center' ? (h - ih) / 2 : 0), iw, ih); return ih; }
/* map region that holds these signs, padded, inside the plan */
async function regionFor(pl, l) {
  /* crop in on where these signs are, like a zone: a margin round them, never tighter than about half the plan, never outside it */
  const ext = await planExtent(pl); if (!l.length) return ext; const xs = l.map(s => s.x), ys = l.map(s => s.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const bw = x1 - x0, bh = y1 - y0;
  const pad = Math.max(Math.max(bw, bh) * .18, Math.max(ext[2], ext[3]) * .08);
  const pw = Math.min(ext[2], Math.max(ext[2] * .42, bw + pad * 2)), ph = Math.min(ext[3], Math.max(ext[3] * .42, bh + pad * 2));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const r = [cx - pw / 2, cy - ph / 2, pw, ph];
  r[0] = Math.max(ext[0], Math.min(r[0], ext[0] + ext[2] - r[2])); r[1] = Math.max(ext[1], Math.min(r[1], ext[1] + ext[3] - r[3]));
  /* barely smaller than the plan: just show the plan */
  return r[2] * r[3] > ext[2] * ext[3] * .8 ? ext : r;
}
/* a plan page: legend of the signs in the left column, the drawing to the right */
async function locationsPage(doc, docTitle, t, pl, l) {
  newPage(doc); dTitle(doc, pluralName(t.name), 'Locations, ' + pl.name, t.letter); dRule(doc, D.r1);
  dLab(doc, l.length + (l.length === 1 ? ' sign' : ' signs') + ' on this plan', D.c1);
  let y = D.body; const rowH = 46; const fit = Math.floor((D.end - y) / rowH);
  for (const s of l.slice(0, fit)) {
    F(doc, 'm', 12); doc.text(code(s), D.c1, y + 4); F(doc, 'r', 14); doc.text(doc.splitTextToSize(sTitle(s), 230)[0] || '', D.c1 + 90, y + 4);
    F(doc, 'm', 12); doc.text(s.h || hBySW(s) ? hTxt(s, ' AFFL') : 'TBC', D.c1 + D.c1w, y + 4, { align: 'right' }); doc.setTextColor(GREY); F(doc, 'm', 11); doc.text(((zoneOf(s) || {}).name || '').toUpperCase() + ((s.qty || 1) > 1 ? '  ×' + s.qty : ''), D.c1 + 90, y + 22); doc.setTextColor(XC.ink);
    dHr(doc, D.c1, D.c1 + D.c1w, y + 32); y += rowH;
  }
  if (l.length > fit) { F(doc, 'm', 12); doc.text('+ ' + (l.length - fit) + ' MORE, SEE THE SIGN SCHEDULE', D.c1, y + 4); }
  try { await drawPlan(doc, pl, await regionFor(pl, l), [D.c2, D.top + 8, D.W - D.M - D.c2, D.end - D.top - 8], { signs: l, k: 1.7, q: 2 }); } catch (e) { console.error(e); }
}

/* the wording of a sign for the PDFs. Graphics-only signs lead with the graphics, then No copy required (Vic, Dec 13) */
const pdfCopy = (s, empty) => (s.nc && s.gfx ? ['Graphics: ' + s.gfx, s.tr ? (s.trLang || 'Translation') + ': ' + s.tr : '', 'No copy required']
  : [s.nc ? 'No copy required' : (s.copy || (s.gfx ? '' : empty)), s.copyB ? 'Side B: ' + s.copyB : '', s.tr ? (s.trLang || 'Translation') + ': ' + s.tr : '', s.gfx ? 'Graphics: ' + s.gfx : '']).filter(Boolean).join('\n');
/* the full specification of one type, by section. One column for Standard and one per subtype; a subtype only shows where it differs */
async function specTablePage(doc, t, grey) {
  const alts = t.alts || []; const std = specGroups(t, null, 1); const subG = alts.map(a => specGroups(t, a, 1));
  const secs = []; const seen = new Set(); [std, ...subG].forEach(G => G.forEach(([g]) => { if (!seen.has(g)) { seen.add(g); secs.push(g); } }));
  const valOf = (G, g, l, i) => { const r = (G.find(x => x[0] === g) || [, []])[1].filter(x => x[0] === l); return r[i] ? r[i][1] : ''; };
  const body = [];
  for (const g of secs) {
    body.push([{ content: g.toUpperCase(), colSpan: 2 + alts.length, styles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(12), textColor: XC.ink, lineColor: XC.ink, lineWidth: { top: 1.5, bottom: .75 }, cellPadding: { top: 16, bottom: 8, left: 0, right: 0 } } }]);
    const labels = []; [std, ...subG].forEach(G => { const c = {}; ((G.find(x => x[0] === g) || [, []])[1]).forEach(([l]) => { c[l] = (c[l] || 0) + 1; const n = labels.filter(x => x[0] === l).length; if (c[l] > n) labels.push([l, c[l] - 1]); }); });
    for (const [l, i] of labels) { const sv = valOf(std, g, l, i); body.push([l === 'Note' ? 'Note' : l, sv || '—', ...subG.map(G => { const v = valOf(G, g, l, i); return !v ? '—' : v === sv ? 'As standard' : v; })]); }
  }
  if (!body.length) return;
  newPage(doc); dTitle(doc, pluralName(t.name), 'Full specification', t.letter);
  const vw = (D.W - 2 * D.M - 360) / (1 + alts.length);
  doc.autoTable({ ...dTable(), startY: D.top + 10, showHead: 'everyPage', head: [['', alts.length ? stdName(t).toUpperCase() : 'SPECIFICATION', ...alts.map(a => (a.name + ' [' + altCode(t, a) + ']').toUpperCase())]], body,
    columnStyles: Object.fromEntries([[0, { cellWidth: 360, font: FN.m()[0], fontStyle: 'normal', fontSize: pt(12) }], ...[...Array(1 + alts.length)].map((_, k) => [k + 1, { cellWidth: vw }])]),
    didParseCell: d => { if (d.section === 'body' && d.column.index > 1 && d.cell.raw === 'As standard') d.cell.styles.textColor = GREY; if (d.section === 'body' && d.cell.raw === 'TBC') d.cell.styles.textColor = XC.redA; },
    didAddPage: () => dTitle(doc, pluralName(t.name), 'Full specification, continued', t.letter) });
  F(doc, 'm', 12); doc.setTextColor(GREY); doc.text('ALL DIMENSIONS IN MM. HEIGHTS ARE ABOVE FINISHED FLOOR LEVEL (AFFL).', D.M, D.end + 4); doc.setTextColor(XC.ink);
}
/* every sign of the type: where it goes, what it says, its arrows and height */
async function typeSchedulePage(doc, t, grey, l) {
  if (!l.length) return; newPage(doc); dTitle(doc, pluralName(t.name), 'Sign schedule', t.letter);
  doc.autoTable({ ...dTable(), startY: D.top + 10, showHead: 'everyPage', head: [['CODE', 'NAME', 'SUBTYPE', 'LOCATION', 'COPY', 'ARROWS', 'HEIGHT AFFL', 'PHASE']],
    body: subRowsX(t, l, s => [code(s), s.what || '', (altOf(s) || {}).name || stdName(t), [planName(s.plan), (zoneOf(s) || {}).name].filter(Boolean).join(', '), pdfCopy(s, 'TBC'), arrWords(s.dir) || '—', s.h || hBySW(s) ? hTxt(s) : 'TBC', phName(phOf(s))], 8),
    columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: 110 }, 1: { cellWidth: 240 }, 2: { cellWidth: 200 }, 3: { cellWidth: 260 }, 4: { cellWidth: 520 }, 5: { cellWidth: 120 }, 6: { cellWidth: 150 } },
    didAddPage: () => dTitle(doc, pluralName(t.name), 'Sign schedule, continued', t.letter) });
}

/* ---------- Specification Document ---------- */
const SPEC = 'Specification Document';
async function exportSpecPDF() {
  if (!needPdf()) return; const types = typesSorted().filter(t => signsOf(t.letter).some(inXS)); if (!types.length) { toast('Give some signs a type first.'); return; }
  toast('Making the ' + SPEC + '…'); await loadXFonts(); await loadBrand(); const doc = pxDoc();
  const all = types.flatMap(t => signsOf(t.letter).filter(inXS)); const toMake = l => l.reduce((a, s) => a + (s.qty || 1), 0);
  coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');

  // contents: every type, its size and mounting, how many to make, and the artwork link
  newPage(doc); dTitle(doc, scopeLine(), 'Sign types and quantities');
  const y0 = xLead(doc, (typeof phLead === 'function' ? phLead : x => x)('Every type of sign in this job, how it is mounted and how many to make. Each type follows on its own pages: the key specs, artwork and drawing, the full specification, its sign schedule and where each one goes.'));
  doc.autoTable({ ...dTable(), startY: y0, head: [['CODE', 'SIGN TYPE', 'SUBTYPES', 'SIZE', 'MOUNTING', 'SIGNS', 'TO MAKE', 'ARTWORK']],
    body: types.map(t => { const l = signsOf(t.letter).filter(inXS); return ['[' + t.letter + ']', pluralName(t.name), (t.alts || []).map(a => a.name + ' [' + altCode(t, a) + ']').join('\n') || '—', sizeStr(t) || 'TBC', t.mount || 'TBC', l.length, toMake(l), t.artLink ? 'Dropbox folder' : 'Not set yet']; }),
    foot: [['', 'Total', '', '', '', all.length, toMake(all), '']], footStyles: { font: FN.b()[0], fontStyle: 'bold', fontSize: pt(14), lineWidth: { top: 1.5 } },
    columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: 110 }, 1: { cellWidth: 300 }, 2: { cellWidth: 260 }, 3: { cellWidth: 220 }, 5: { halign: 'right', cellWidth: 100 }, 6: { halign: 'right', cellWidth: 110 }, 7: { cellWidth: 200 } },
    didParseCell: d => { if (d.section === 'body' && d.column.index === 7 && types[d.row.index] && types[d.row.index].artLink) d.cell.styles.textColor = XC.redA; },
    didDrawCell: d => { const t = types[d.row.index]; if (d.section === 'body' && d.column.index === 7 && t && t.artLink) d.doc.link(d.cell.x, d.cell.y, d.cell.width, d.cell.height, { url: safeUrl(t.artLink) }); } });
  xNotes(doc, ['All dimensions are in mm. Heights are above finished floor level (AFFL), to the top of the sign unless stated.', 'Artwork files are named by sign code, eg. M4.pdf. Letters after the dot mark a subtype, eg. M4·HP.', (proj().jobCode ? 'Job ' + proj().jobCode + '. ' : '') + 'Issued ' + xDate() + '.'], doc.lastAutoTable.finalY + 48);

  for (const t of types) {
    const l = signsOf(t.letter).filter(inXS); const grey = t.mount && t.mount.length < 40 ? t.mount : 'Sign type';
    newPage(doc); dTitle(doc, pluralName(t.name) + (t.mount ? ', ' + t.mount : ''), 'Specification', t.letter); dRule(doc, D.r1); dRule(doc, D.r2);
    dLab(doc, 'Specifications', D.c1); dLab(doc, 'Artwork', D.c2); dLab(doc, 'Visualisation', D.c3);
    // specifications: key in mono at the left, value beside it
    const KW = 160, VW = D.c1w - KW; let y = D.body;
    const row = (k, lines, greyLines = []) => { if (!lines.length && !greyLines.length) return; F(doc, 'm', 12); doc.setTextColor(XC.ink); const kl = doc.splitTextToSize(k.toUpperCase() + ':', KW - 12); doc.text(kl, D.c1, y, { lineHeightFactor: 1.5 }); let yy = y; for (const ln of lines) { const w = doc.splitTextToSize(String(ln).toUpperCase(), VW); doc.text(w, D.c1 + KW, yy); yy += w.length * 18; } doc.setTextColor(GREY); for (const ln of greyLines) { const w = doc.splitTextToSize(String(ln).toUpperCase(), VW); doc.text(w, D.c1 + KW, yy); yy += w.length * 18; } doc.setTextColor(XC.ink); y = Math.max(yy, y + kl.length * 18) + 16; };
    const sz = t.w && t.h ? t.w + ' (W) × ' + t.h + ' (H)' + (t.d ? ' × ' + t.d + ' (D)' : '') + ' MM' : 'TBC';
    // the key lines, for a quick read. The full specification follows on its own page
    const kv = specOf(t, null); const subDiff = lbl => (t.alts || []).map(a => { const v = specOf(t, a)[lbl]; return v && v !== kv[lbl] ? a.name + ' [' + altCode(t, a) + ']: ' + v : ''; }).filter(Boolean);
    if (t.nospec) row('Specification', ['Not specced. Specs not applicable.', ...(t.nsnote ? [t.nsnote] : [])]);
    else for (const lbl of ['Function', 'Environment', 'Overall size', 'Sided', 'Illumination', 'Mounting method', 'Mounting height']) { const sb = subDiff(lbl); if (kv[lbl] || sb.length) row(lbl === 'Overall size' ? 'Size' : lbl, [...(kv[lbl] ? [(sb.length ? stdName(t) + ': ' : '') + kv[lbl]] : ['TBC']), ...sb]); }
    row('Components', partsFor(t, null).filter(p => p.material || p.method || p.finish || p.col).map(p => (p.name || 'Component') + ': ' + [p.thick && p.material ? p.thick + ' mm ' + p.material : p.material, p.method, colourStr(p), p.finish].filter(Boolean).join(', ')));
    { const gp = typeGaps(t, null); if (gp.length) { F(doc, 'm', 12); doc.setTextColor(XC.red); const w = doc.splitTextToSize(('Still to confirm: ' + gp.join(', ')).toUpperCase(), D.c1w); doc.text(w, D.c1, y); y += w.length * 18 + 16; doc.setTextColor(XC.ink); } }
    const nSub = (t.alts || []).length; row('Quantity', [(nSub + 1) + (nSub ? ' styles' : ' style'), toMake(l) + ' to make'], [l.length + (l.length === 1 ? ' sign: ' : ' signs: ') + codesLine(l)]);
    // colours, two to a row, like the pack
    const cols = (t.parts || []).filter(p => p.col).slice(0, 6); if (cols.length) { cols.forEach((p, i) => { const x = D.c1 + (i % 2) * (D.c1w / 2 + 6), yy = y + Math.floor(i / 2) * 62; const hx = typeof colHex === 'function' ? colHex(p) : p.sys === 'CMYK' ? cmykHex(p.col) : null; doc.setLineWidth(1); doc.setDrawColor(XC.ink); doc.setFillColor(hx || '#FFFFFF'); doc.rect(x, yy - 10, 64, 16, hx ? 'FD' : 'S'); F(doc, 'm', 11); doc.setTextColor(GREY); doc.text((p.name || 'Part').toUpperCase(), x + 76, yy); doc.setTextColor(XC.ink); doc.text(doc.splitTextToSize(colourStr(p).toUpperCase(), D.c1w / 2 - 84), x + 76, yy + 16); }); y += Math.ceil(cols.length / 2) * 62 + 8; }
    if (t.artLink) { F(doc, 'm', 12); doc.text('ARTWORK:', D.c1, y); doc.setTextColor(XC.red); doc.textWithLink('OPEN THE DROPBOX FOLDER', D.c1 + KW, y, { url: safeUrl(t.artLink) }); doc.setTextColor(XC.ink); y += 34; }
    if (t.desc) { F(doc, 'm', 12); doc.text('NOTES:', D.c1, y); const w = doc.splitTextToSize(t.desc.toUpperCase(), D.c1w); doc.text(w, D.c1, y + 18); y += 18 + w.length * 18 + 16; }
    // reference under a rule
    { const rl = refList(t).slice(0, 4); const top = Math.max(y + 16, 640); if (rl.length && D.end - top > 140) { dHr(doc, D.c1, D.c1 + D.c1w, top); dLab(doc, 'Reference', D.c1, top + 30); const nc = Math.min(rl.length, 2), gp = 12, cw = (D.c1w - gp * (nc - 1)) / nc, rows = Math.ceil(rl.length / 2), rh = (D.end - top - 46 - gp * (rows - 1)) / rows; for (let i = 0; i < rl.length; i++) await fitImage(doc, rl[i], D.c1 + (i % 2) * (cw + gp), top + 46 + Math.floor(i / 2) * (rh + gp), cw, rh, 1200); } }
    // artwork: the real snapshot first, then one tile per sign with its code
    let ay = D.body - 12;
    if (t.art) { const ih = await fitImage(doc, t.art, D.c2, ay, D.c2w, 360, 2000); if (ih) ay += ih + 36; }
    const sp0 = nums(sizeStr(t)); const arOf = s => { const z = nums(effSpec(s)['Overall size']); return z[0] && z[1] ? z[0] / z[1] : .75; }; const wide = l.some(s => arOf(s) > 2.5); const tw = wide ? 420 : 160, step = wide ? D.c2w : 200; const th = Math.min(200, Math.max(...l.map(s => Math.min(200, tw / arOf(s)))));
    const perRow = Math.max(1, Math.floor((D.c2w + step - tw) / step)), rowH = th + 64; const fits = Math.max(0, Math.floor((D.end - ay) / rowH)) * perRow;
    const tile = async (s, x0, y0) => { F(doc, 'm', 12); doc.text('[' + code(s) + ']' + ((s.qty || 1) > 1 ? ' ×' + s.qty : ''), x0, y0 + 12); await artTile(doc, s, x0, y0 + 24, tw, th); };
    let k = 0; for (const s of l.slice(0, fits)) { await tile(s, D.c2 + (k % perRow) * (perRow === 1 ? 0 : step), ay + Math.floor(k / perRow) * rowH); k++; }
    if (l.length > fits) { F(doc, 'm', 12); doc.text('CONTINUED OVERLEAF', D.c2, D.end); }
    // visualisation: the mockup, then the dimensioned elevation at typical height
    let vy = D.body - 12; if (t.mockup) { const ih = await fitImage(doc, t.mockup, D.c3, vy, D.c3w, 440, 1800); if (ih) vy += ih + 44; }
    const hT = typicalH(l) || typAffl(t, null); const room = D.end - vy; if (room > 220 && t.drawing) { dLab(doc, 'Technical drawing', D.c3, vy); await fitImage(doc, t.drawing, D.c3, vy + 24, D.c3w, Math.min(560, room - 50), 2200); } else if (room > 220) { if (t.mockup) dLab(doc, 'Elevation' + (hT ? ', typical height' : ''), D.c3, vy); elevation(doc, [D.c3, vy + (t.mockup ? 24 : 0), D.c3w, Math.min(560, room - 50)], sp0[0], sp0[1], sp0[2], affTop(hT, sp0[1], sxVal(t, null, 'affref')), t.faces, 1.8, undefined, sxVal(t, null, 'affref'), hT); }
    // more tiles
    for (let i = fits; i < l.length;) {
      newPage(doc); dTitle(doc, pluralName(t.name), 'Artwork, continued', t.letter); dLab(doc, 'Artwork', D.c1, D.lab);
      const pr = Math.max(1, Math.floor((D.W - 2 * D.M + step - tw) / step)), per = Math.floor((D.end - D.body + 12) / rowH) * pr;
      for (let j = 0; j < per && i < l.length; j++, i++) await tile(l[i], D.M + (j % pr) * (pr === 1 ? 0 : step), D.body - 12 + Math.floor(j / pr) * rowH);
    }
    if (!t.nospec) await specTablePage(doc, t, grey);
    await typeSchedulePage(doc, t, grey, l);
    if (typeof ownSpecPages === 'function') await ownSpecPages(doc, t, l);
    // where they go: one page per plan, this type only
    for (const pl of plansSorted().filter(pl => l.some(s => s.plan === pl.id))) await locationsPage(doc, SPEC, t, pl, l.filter(s => s.plan === pl.id).sort(byCode));
  }
  await endPx(doc);
  dFoot(doc, SPEC, (i, n) => i === n);
  saveFile(xFile('Specification Document', 'pdf'), doc.output('blob'));
}

/* ---------- Sign schedule ---------- */
async function exportSchedulePDF() {
  if (!needPdf()) return; await loadXFonts(); await loadBrand(); const doc = pxDoc();
  const types = typesSorted().filter(t => signsOf(t.letter).some(inXS)); const n = types.reduce((a, t) => a + signsOf(t.letter).filter(inXS).length, 0);
  coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');
  const page = () => { newPage(doc); dTitle(doc, scopeLine(), 'Sign schedule'); return D.top + 20; };
  let y = page();
  const u = (D.W - 2 * D.M) / 12;
  for (const t of types) {
    const l = signsOf(t.letter).filter(inXS).sort(byCode); if (y > D.end - 160) y = page();
    F(doc, 'm', 12); doc.text('[' + t.letter + ']  ' + pluralName(t.name).toUpperCase() + '  ·  ' + l.length + (l.length === 1 ? ' SIGN' : ' SIGNS'), D.M, y + 14);
    if (t.artLink) { doc.setTextColor(XC.red); doc.textWithLink('ARTWORK', D.W - D.M, y + 14, { url: safeUrl(t.artLink), align: 'right' }); doc.setTextColor(XC.ink); }
    doc.autoTable({ ...dTable(), ...pxStatus(8), startY: y + 28, head: [['CODE', 'NAME', 'SUBTYPE', 'COPY', 'LOCATION', 'HEIGHT AFFL', 'ARROWS', 'PHASE', 'STATUS']], body: subRowsX(t, l, s => [code(s), s.what || '', (altOf(s) || {}).name || stdName(typeOf(s.t)), pdfCopy(s, ''), locStr(s), s.h || hBySW(s) ? hTxt(s) : 'TBC', arrWords(s.dir), phName(phOf(s)), stCell(s)], 9),
      columnStyles: { 0: { ...pxMono(), fontSize: pt(12), cellWidth: .8 * u }, 1: { cellWidth: 1.5 * u }, 2: { cellWidth: 1.2 * u }, 3: { cellWidth: 2.6 * u }, 4: { cellWidth: 1.5 * u }, 5: { cellWidth: .9 * u }, 6: { cellWidth: u }, 7: { cellWidth: u } } });
    y = doc.lastAutoTable.finalY + 60;
  }
  if (!types.length) { F(doc, 'r', 18); doc.text('No typed signs yet.', D.M, D.body); }
  await endPx(doc);
  dFoot(doc, 'Sign schedule', (i, n2) => i === n2);
  saveFile(xFile('Sign Schedule', 'pdf'), doc.output('blob'));
}

/* ---------- Location Plans: 16:9 pages laid out like the Plan stage (legend left, drawing right) ---------- */
const FR = { W: GR.W, H: GR.H, M: GR.M, K: 1 };
function frameTargets() { const out = []; for (const pl of plansSorted()) { const on = liveSigns().filter(s => s.plan === pl.id && s.t && inXS(s)); if (!on.length) continue; out.push({ pl, zone: null }); for (const z of zonesOn(pl.id)) if (on.some(s => inZone(s.x, s.y, z))) out.push({ pl, zone: z }); } return out; }
function legendModel(signs) { const g = []; for (const t of typesSorted()) { let l = signs.filter(s => s.t === t.letter).sort(byCode); if (hasSubs(t)) l = subGroups(t, l).flatMap(o => o.g); if (l.length) g.push({ t, l }); } return g; }
/* lays the legend out; draws through the given pen so the PDF and the SVG match */
function legendLayout(groups, x, y, w, bottom) {
  const ops = []; const nRows = groups.reduce((a, g) => a + g.l.length, 0); const fixed = groups.length * 92;
  let cols = 1, rh = Math.min(46, (bottom - y - fixed) / Math.max(1, nRows)); if (rh < 30) { cols = 2; rh = Math.min(40, (bottom - y - fixed / 1.6) / Math.max(1, Math.ceil(nRows / 2))); } rh = Math.max(24, rh);
  const cw = cols === 2 ? (w - GR.G) / 2 : w; let cx = x, cy = y;
  for (const { t, l } of groups) {
    if (cy + 92 + rh > bottom && cols === 2 && cx === x) { cx = x + cw + GR.G; cy = y; }
    ops.push({ k: 'head', t, n: l.length, x: cx, y: cy + 30, w: cw }); cy += 54;
    for (const s of l) { if (cy + rh > bottom && cols === 2 && cx === x) { cx = x + cw + GR.G; cy = y; } ops.push({ k: 'row', s, x: cx, y: cy, w: cw, h: rh }); cy += rh; }
    cy += 26;
  }
  return { ops, cols, lw: w };
}
async function frameModel({ pl, zone }) {
  const signs = liveSigns().filter(s => s.plan === pl.id && s.t && inXS(s) && (!zone || inZone(s.x, s.y, zone)));
  const groups = legendModel(signs); const top = D.body, bottom = D.end;
  /* legend in columns 0-2 (or 0-5 when it needs two columns), the drawing in the rest, from the header band to the end row */
  let lay = legendLayout(groups, D.M, top, D.c1w, bottom); let bx = D.c2; if (lay.cols === 2) { lay = legendLayout(groups, D.M, top, 860, bottom); bx = 970; }
  const box = [bx, D.top, D.W - D.M - bx, D.end - D.top];
  let region; if (zone) { const zb = zoneBox(zone); region = [zb[0] - zb[2] * .06, zb[1] - zb[3] * .06, zb[2] * 1.12, zb[3] * 1.12]; } else region = await planExtent(pl);
  const q = 1.5; const r = await renderRegion(pl, region, box[2] * q, box[3] * q, 'png');
  const X = x => box[0] + (r.ox + x * r.s) / q, Y = y => box[1] + (r.oy + y * r.s) / q;
  const ptsOf = m => m.pts || (m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : null);
  const shapes = []; for (const m of S.marks.values()) { if (m.level !== pl.id || !xMarkOn(m)) continue; const p = ptsOf(m); if (!p) continue; const P = p.map(a => [X(a[0]), Y(a[1])]); if (m.kind === 'area' || (m.kind === 'zone' && m.shade)) shapes.push({ k: 'fill', P, f: markFill(m), id: m.id }); if (m.kind === 'area' && m.line) shapes.push({ k: 'line', P: [...P, P[0]], col: m.color || XC.ink, dash: !!m.dash }); if (m.kind === 'zone') { const c = labelPt(p); shapes.push({ k: 'zone', P, col: m.color || XC.ink, name: m.name || '', lx: X(c[0]), ly: Y(c[1]) + 5 }); } if (m.kind === 'line' && p.length > 1) shapes.push({ k: 'line', P, col: m.color || XC.ink, dash: !!m.dash }); }
  for (const s of signs) if (s.span && s.span.pts && s.span.pts.length > 1) { const col = signCol(s) || typeCol(typeOf(s.t)) || XC.ink, P = s.span.pts.map(a => [X(a[0]), Y(a[1])]); const A = (s.span.a ?? 100) / 100, pat = s.span.fill || 'solid'; if (s.span.k === 'area') { shapes.push({ k: 'fill', P, f: { pat, col, a: Math.min(1, .14 * A * (pat === 'solid' ? 1 : 5)) } }); shapes.push({ k: 'line', P: [...P, P[0]], col, dash: true }); } else shapes.push({ k: 'line', P, col, dash: false }); }
  const title = zone ? zone.name : pl.name, sub = zone ? pl.name : (lastRev(pl) ? revName(lastRev(pl), pl.revs.length - 1) : ''); const est = Math.max(title.length, sub.length) * TS.title * .52; const ts = Math.max(36, Math.min(TS.title, TS.title * (box[0] - GR.G - gx(0)) / Math.max(1, est)));
  return { ts, title: zone ? zone.name : (proj().name || 'Project'), sub: zone ? 'Signage locations by zone' : 'Signage location overview', fine: ('Floor plan: ' + pl.name + (lastRev(pl) ? ', ' + revName(lastRev(pl), pl.revs.length - 1) : '')).toUpperCase(), n: signs.length, img: r.img, box, lay, shapes, pins: signs.flatMap(s => [{ s, X: X(s.x), Y: Y(s.y) }, ...(s.more || []).map(q => ({ s, X: X(q[0]), Y: Y(q[1]) }))]), ver: lastRev(pl) ? revName(lastRev(pl), pl.revs.length - 1) : '' };
}
function framePDF(doc, f) {
  const M = FR.M, K = FR.K;
  dTitle(doc, f.sub, f.title); dLab(doc, f.n + (f.n === 1 ? ' sign' : ' signs'), D.M);
  doc.addImage(f.img, 'PNG', f.box[0], f.box[1], f.box[2], f.box[3], undefined, 'FAST');
  doc.saveGraphicsState(); doc.rect(f.box[0], f.box[1], f.box[2], f.box[3], null); doc.clip(); doc.discardPath();
  const poly = (P, st) => doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], st, true);
  for (const sh of f.shapes) { if (sh.k === 'fill') pdfFill(doc, sh.P, sh.f, poly); else if (sh.k === 'line') { doc.setDrawColor(sh.col); doc.setLineWidth(2.5); if (sh.dash) doc.setLineDashPattern([12, 8], 0); doc.lines(sh.P.slice(1).map((p, i) => [p[0] - sh.P[i][0], p[1] - sh.P[i][1]]), sh.P[0][0], sh.P[0][1], [1, 1], 'S', false); doc.setLineDashPattern([], 0); doc.setDrawColor(XC.ink); } else { doc.setDrawColor(sh.col || XC.ink); doc.setDrawColor(XC.ink); doc.setLineWidth(2); poly(sh.P, 'S'); if (sh.name) { F(doc, 'm', 13); doc.text(sh.name.toUpperCase(), sh.lx, sh.ly, { align: 'center' }); } } }
  for (const p of f.pins) xpin(doc, p.s, p.X, p.Y, 2, false);
  doc.restoreGraphicsState();
  for (const o of f.lay.ops) {
    if (o.k === 'head') { F(doc, 'b', 24); doc.text(pluralName(o.t.name), o.x, o.y); const nw = doc.getTextWidth(pluralName(o.t.name)); F(doc, 'm', 15); doc.text(String(o.n), o.x + nw + 12, o.y - 12); F(doc, 'm', 15); const L = o.t.letter; const tw = doc.getTextWidth(L); const pw = Math.max(48, tw + 28); xpill(doc, o.x + o.w - pw, o.y - 10, o.t, 15); doc.setLineWidth(2); doc.setDrawColor(XC.ink); doc.line(o.x, o.y + 18, o.x + o.w, o.y + 18); }
    else { const s = o.s, mid = o.y + o.h / 2; F(doc, 'm', Math.min(18, o.h * .42)); doc.text(code(s), o.x + 6, mid + 6); F(doc, 'r', Math.min(21, o.h * .5)); const cp = doc.splitTextToSize(sTitle(s), o.w - 170)[0] || ''; doc.text(cp, o.x + 110, mid + 7); dirsOf(s.dir).slice(0, 3).forEach((d, i) => { const ax = o.x + o.w - 22 - i * 26, a = DIRS[d] * Math.PI / 180, L = 9; const ex = ax + Math.sin(a) * L, ey = mid - Math.cos(a) * L, sx = ax - Math.sin(a) * L, sy = mid + Math.cos(a) * L; doc.setLineWidth(2.6); doc.line(sx, sy, ex, ey); const hx = Math.cos(a) * 6, hy = Math.sin(a) * 6, bx = ex - Math.sin(a) * 6, by = ey + Math.cos(a) * 6; doc.line(bx - hx, by - hy, ex, ey); doc.line(bx + hx, by + hy, ex, ey); }); doc.setLineWidth(1); doc.line(o.x, o.y + o.h, o.x + o.w, o.y + o.h); }
  }
}
const svgMono = 'font-family="Suisse Int&apos;l Mono" font-weight="700"';
const svgHead = (title, cover) => cover ? `${WM.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}<text x="${gx(8)}" y="${ROW.head}" font-size="13" ${svgMono} fill="${XC.red}">${esc(title.toUpperCase())}</text><text x="${FR.W - 60}" y="44.5" font-size="13" text-anchor="end" ${svgMono} fill="${XC.red}">${dmy()}</text>` : `<text x="${D.M}" y="${D.foot}" font-size="12" ${svgMono} fill="${XC.ink}">${esc(projLine().toUpperCase())}</text><text x="${D.W * .675}" y="${D.foot}" font-size="12" ${svgMono} fill="${XC.ink}">${esc(title.toUpperCase())}</text><text x="${D.W * .84}" y="${D.foot}" font-size="12" ${svgMono} fill="${XC.ink}">${dmy()}</text>`;
function coverSVG() { const name = esc(proj().name || 'Project'); return `<svg xmlns="http://www.w3.org/2000/svg" width="${FR.W}" height="${FR.H}" viewBox="0 0 ${FR.W} ${FR.H}" font-family="Suisse Int&apos;l"><rect width="100%" height="100%" fill="#fff"/>${svgHead('Location Plans', true)}<text x="64" y="832" font-size="170" font-weight="600" letter-spacing="-4" fill="${XC.red}" textLength="" >${name}</text><text x="64" y="1000" font-size="170" font-weight="600" letter-spacing="-4" fill="${XC.red}">Wayfinding</text></svg>`.replace(' textLength="" ', ''); }
function frameSVG(f) {
  const M = FR.M, mono = `font-family="Suisse Int&apos;l Mono" font-weight="700"`, p = proj();
  let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${FR.W}" height="${FR.H}" viewBox="0 0 ${FR.W} ${FR.H}" font-family="Suisse Int&apos;l" fill="${XC.ink}"><rect width="100%" height="100%" fill="#fff"/>`;
  g += svgHead('Location Plans');
  g += `${f.sub ? `<text x="${D.M - 2}" y="${D.t1}" font-size="${D.ts}" font-weight="600" fill="${GREY}">${esc(f.sub)}</text>` : ''}<text x="${D.M - 2}" y="${f.sub ? D.t2 : D.t1}" font-size="${D.ts}" font-weight="600">${esc(f.title)}</text><text x="${D.M}" y="${D.lab}" font-size="12" ${mono}>${f.n} ${f.n === 1 ? 'SIGN' : 'SIGNS'}</text>`;
  g += `<defs><clipPath id="cb"><rect x="${f.box[0]}" y="${f.box[1]}" width="${f.box[2]}" height="${f.box[3]}"/></clipPath></defs><g clip-path="url(#cb)"><image href="${f.img}" x="${f.box[0]}" y="${f.box[1]}" width="${f.box[2]}" height="${f.box[3]}" opacity=".75"/>`;
  const P = pts => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  for (const sh of f.shapes) g += sh.k === 'fill' ? (sh.f.pat === 'none' ? '' : sh.f.pat === 'solid' ? `<polygon points="${P(sh.P)}" fill="${sh.f.col}" fill-opacity="${sh.f.a.toFixed(3)}"/>` : `<defs>${patDef('xf-' + sh.id, sh.f.pat, sh.f.col, sh.f.a.toFixed(3))}</defs><polygon points="${P(sh.P)}" fill="url(#xf-${sh.id})"/>`) : sh.k === 'line' ? `<polyline points="${P(sh.P)}" fill="none" stroke="${sh.col}" stroke-width="2.5"${sh.dash ? ' stroke-dasharray="12 8"' : ''}/>` : `<polygon points="${P(sh.P)}" fill="none" stroke="${sh.col || XC.ink}" stroke-width="2"/>${sh.name ? `<text x="${sh.lx}" y="${sh.ly}" font-size="13" text-anchor="middle" ${mono}>${esc(sh.name.toUpperCase())}</text>` : ''}`;
  /* same markers as the PDF: dot, stem and a code pill that finds a clear spot (Dec 13) */
  { const fake = { setFont() { }, setFontSize() { }, getTextWidth: t => t.length * 7.3 }; const P = f.pins.map(p => ({ ...p, text: code(p.s), label: true })); lpPlace(fake, P, f.box);
    for (const p of P) { const r = p.lab.r; const cx = Math.max(r[0] + 4, Math.min(p.X, r[0] + r[2] - 4)), cy = Math.max(r[1], Math.min(p.Y, r[1] + r[3])); g += `<line x1="${p.X.toFixed(1)}" y1="${p.Y.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${XC.ink}" stroke-width="1"/>`; }
    for (const p of P) g += `<circle cx="${p.X.toFixed(1)}" cy="${p.Y.toFixed(1)}" r="2.6" fill="${XC.ink}"/>`;
    for (const p of P) { const r = p.lab.r, tc = signCol(p.s), fill = tc || XC.ink, txt = tc && lightCol(tc) ? XC.ink : '#FFFFFF'; g += `<rect x="${r[0].toFixed(1)}" y="${r[1].toFixed(1)}" width="${r[2].toFixed(1)}" height="${r[3]}" rx="${r[3] / 2}" fill="${fill}" stroke="${XC.ink}" stroke-width="1"/><text x="${(r[0] + r[2] / 2).toFixed(1)}" y="${(r[1] + r[3] / 2 + 4.2).toFixed(1)}" font-size="12" text-anchor="middle" ${mono} fill="${txt}">${esc(p.text)}</text>`; } }
  g += '</g>';
  if (f.fine) g += `<text x="${f.box[0]}" y="${D.end + 20}" font-size="10" ${mono} fill="#808080">${esc(f.fine)}</text>`;
  for (const o of f.lay.ops) {
    if (o.k === 'head') { const c = typeCol(o.t) || XC.ink, L = o.t.letter, pw = Math.max(48, L.length * 12.6 + 28); g += `<text x="${o.x}" y="${o.y}" font-size="24" font-weight="600" letter-spacing="-.3">${esc(pluralName(o.t.name))}<tspan dx="12" dy="-12" font-size="15" font-family="Suisse Int&apos;l Mono" font-weight="700" letter-spacing="0">${o.n}</tspan></text><rect x="${o.x + o.w - pw}" y="${o.y - 10 - 13.5}" width="${pw}" height="27" rx="13.5" fill="${c}"/><text x="${o.x + o.w - pw / 2}" y="${o.y - 10 + 5.4}" font-size="15" text-anchor="middle" ${mono} fill="${lightCol(c) ? XC.ink : '#fff'}">${esc(L)}</text><line x1="${o.x}" y1="${o.y + 18}" x2="${o.x + o.w}" y2="${o.y + 18}" stroke="${XC.ink}" stroke-width="2"/>`; }
    else { const s = o.s, mid = o.y + o.h / 2, fs = Math.min(21, o.h * .5); g += `<text x="${o.x + 6}" y="${mid + 6}" font-size="${Math.min(18, o.h * .42)}" ${mono}>${esc(code(s))}</text><text x="${o.x + 110}" y="${mid + 7}" font-size="${fs}">${esc(String(sTitle(s)).slice(0, Math.floor((o.w - 170) / (fs * .5))))}</text>${dirsOf(s.dir).slice(0, 3).map((d, i) => `<g transform="translate(${o.x + o.w - 34 - i * 26},${mid - 12}) rotate(${DIRS[d]} 12 12)" fill="none" stroke="${XC.ink}" stroke-width="2.6" stroke-linecap="square"><path d="M12 21V4M5 11l7-7 7 7"/></g>`).join('')}<line x1="${o.x}" y1="${o.y + o.h}" x2="${o.x + o.w}" y2="${o.y + o.h}" stroke="${XC.ink}"/>`; }
  }
  return g + '</svg>';
}
/* ---------- Location Plans (Dec 13 rebuild) ----------
   Straight up: the floor plan marked up, and a legend of every sign with its name and copy. Then, if asked, the plan again
   by zone (zoomed in) or by sign type. Markers are small and fixed in size on the page; labels find a clear spot around
   their marker and take a leader line when they have to move away, so codes never sit on top of each other. */
const LP = { dot: 5, fs: 12, lh: 16, pad: 4, k: (() => { try { return +localStorage.getItem('wm-lpk') || .75; } catch (e) { return .75; } })() }; /* k: marker size, picked when exporting (Vic, Dec 21: markers were covering the plans) */
function lpCopy(s) { if (s.nc && s.gfx) return 'Graphics: ' + s.gfx; if (s.nc) return 'No copy required'; const c = String(s.copy || '').split(/\n+/).map(x => x.trim()).filter(Boolean).join(' / '); return c ? '“' + c + '”' : (s.gfx ? 'Graphics: ' + s.gfx : ''); }
function lpArrow(doc, cx, cy, d, L = 6) { const a = DIRS[d] * Math.PI / 180, ex = cx + Math.sin(a) * L, ey = cy - Math.cos(a) * L, sx = cx - Math.sin(a) * L, sy = cy + Math.cos(a) * L; doc.setLineWidth(1.6); doc.line(sx, sy, ex, ey); const hx = Math.cos(a) * 4, hy = Math.sin(a) * 4, bx = ex - Math.sin(a) * 4, by = ey + Math.cos(a) * 4; doc.line(bx - hx, by - hy, ex, ey); doc.line(bx + hx, by + hy, ex, ey); }
/* place every label: try spots right next to the marker first, then further out with a leader line */
function lpPlace(doc, pins, box) {
  /* pins are styled like the live plan: a small dot, a stem, and the code in a pill above. The pill sits straight above
     its dot; when that spot is taken it rises on a longer stem, then tries below, then off to the sides */
  const K = LP.kNow || LP.k || 1; F(doc, 'm', LP.fs * K); const rects = pins.map(p => [p.X - 4 * K, p.Y - 4 * K, 8 * K, 8 * K]);
  const hit = (r, list) => list.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]);
  const inside = r => r[0] >= box[0] + 2 && r[1] >= box[1] + 2 && r[0] + r[2] <= box[0] + box[2] - 2 && r[1] + r[3] <= box[1] + box[3] - 2;
  /* straight up first, then any angle round the dot, moving out a step at a time. The stem follows the angle */
  const ANG = [0, 180, 30, -30, 150, -150, 60, -60, 120, -120, 90, -90].map(d => d * Math.PI / 180);
  const PREF = { top: 0, right: 90, bottom: 180, left: -90 };
  const cand = (p, w, h) => { const o = []; const pf = p.s && p.s.pp && PREF[p.s.pp] != null ? PREF[p.s.pp] * Math.PI / 180 : 0; const AA = [pf, ...ANG.filter(x => Math.abs(x - pf) > 1e-6)]; for (const st of [14, 24, 36, 52, 72, 96, 130, 170].map(v => v * K)) for (const a of AA) { const ux = Math.sin(a), uy = -Math.cos(a); const ext = Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2; const cx = p.X + ux * (st + ext), cy = p.Y + uy * (st + ext); o.push([cx - w / 2, cy - h / 2]); } return o; };
  const order = pins.map((p, i) => i).sort((a, b) => pins[a].Y - pins[b].Y || pins[a].X - pins[b].X);
  for (const i of order) {
    const p = pins[i]; const w = Math.max(30 * K, doc.getTextWidth(p.text) + 16 * K), h = 20 * K; let best = null;
    for (const [x, y] of cand(p, w, h)) { const r = [x, y, w, h]; if (inside(r) && !hit(r, rects)) { best = r; break; } }
    p.lab = { r: best || [p.X - w / 2, p.Y - 14 * K - h, w, h] }; rects.push(p.lab.r);
  }
}
async function lpDrawPlan(doc, pl, region, box, pins, o = {}) {
  /* markers grow on zoomed-in pages (zones), so they suit the scale of the drawing (Vic, Dec 21) */
  { let zf = 1; try { const ext = await planExtent(pl); zf = Math.max(1, ext[2] / region[2], ext[3] / region[3]); } catch (e) { } LP.kNow = Math.min(1.2, (LP.k || 1) * Math.min(2, Math.pow(zf, .75))); }
  const q = 1.6; const r = await renderRegion(pl, region, box[2] * q, box[3] * q, 'png');
  /* the drawing is knocked back to 75% so the markers read first (Vic, Dec 13) */
  /* push the drawing to the top right of its space, so it lines up with the page number below and the legend's top (Vic, Dec 13) */
  const sx = r.ink ? (box[2] * q - 6 - r.ink[2]) / q : 0, sy = r.ink ? (4 - r.ink[3]) / q : 0;
  doc.saveGraphicsState(); doc.rect(box[0], box[1], box[2], box[3], null); doc.clip(); doc.discardPath();
  opac(doc, .75); doc.addImage(r.img, 'PNG', box[0] + sx, box[1] + sy, box[2], box[3], undefined, 'FAST'); opac(doc, 1);
  const X = x => box[0] + sx + (r.ox + x * r.s) / q, Y = y => box[1] + sy + (r.oy + y * r.s) / q;
  const poly = (P, st) => doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], st, true);
  const ptsOf = m => m.pts || (m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : null);
  for (const m of S.marks.values()) {
    if (m.level !== pl.id || !xMarkOn(m)) continue; const pts = ptsOf(m); if (!pts) continue; const P = pts.map(a => [X(a[0]), Y(a[1])]);
    if (m.kind === 'area' || (m.kind === 'zone' && m.shade)) pdfFill(doc, P, markFill(m), poly);
    if (m.kind === 'area' && m.line) { doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.6); if (m.dash) doc.setLineDashPattern([8, 6], 0); poly(P, 'S'); doc.setLineDashPattern([], 0); doc.setDrawColor(XC.ink); }
    if (m.kind === 'line' && pts.length > 1) { doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.6); if (m.dash) doc.setLineDashPattern([8, 6], 0); doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], 'S', false); doc.setLineDashPattern([], 0); }
    if (m.kind === 'zone') { const on = o.zone && o.zone.id === m.id; if (on && typeof opac === 'function') { opac(doc, .05); doc.setFillColor(XC.ink); poly(P, 'F'); opac(doc, 1); } doc.setDrawColor(on ? XC.ink : '#9A9A96'); doc.setLineWidth(on ? 2 : 1); doc.setLineDashPattern(on ? [] : [5, 4], 0); poly(P, 'S'); doc.setLineDashPattern([], 0); if (m.name && !o.zone) { const c = labelPt(pts); F(doc, 'm', 11); doc.setTextColor('#808080'); doc.text(String(m.name).toUpperCase(), X(c[0]), Y(c[1]), { align: 'center' }); doc.setTextColor(XC.ink); } }
  }
  /* runs and areas a sign covers (Vic, Dec 21) */
  for (const s of new Set(pins.map(p => p.s))) if (s.span && s.span.pts && s.span.pts.length > 1) { const col = signCol(s) || typeCol(typeOf(s.t)) || XC.ink, Q = s.span.pts.map(a => [X(a[0]), Y(a[1])]); const on = pins.some(p => p.s === s && p.label);
    const A = (s.span.a ?? 100) / 100, pat = s.span.fill || 'solid';
    if (s.span.k === 'area') { pdfFill(doc, Q, { pat, col, a: Math.min(1, (on ? .14 : .06) * A * (pat === 'solid' ? 1 : 5)) }, poly); doc.setDrawColor(col); doc.setLineWidth(.7); doc.setLineDashPattern([5, 3], 0); try { doc.saveGraphicsState(); doc.setGState(new doc.GState({ 'stroke-opacity': Math.max(.3, A) })); } catch (e) { } poly(Q, 'S'); try { doc.restoreGraphicsState(); } catch (e) { } doc.setLineDashPattern([], 0); }
    else { try { doc.saveGraphicsState(); doc.setGState(new doc.GState({ 'stroke-opacity': (on ? .5 : .2) * A })); } catch (e) { } doc.setDrawColor(col); doc.setLineWidth(3); doc.lines(Q.slice(1).map((p, i) => [p[0] - Q[i][0], p[1] - Q[i][1]]), Q[0][0], Q[0][1], [1, 1], 'S', false); try { doc.restoreGraphicsState(); } catch (e) { } }
    doc.setDrawColor(XC.ink); }
  /* plan notes set to client can see (Vic, Dec 22): a small box like on screen, with its run or area */
  for (const m of S.marks.values()) { if (m.kind !== 'note' || m.level !== pl.id || !m.pt || !xMarkOn(m)) continue;
    const nc = m.color || XC.ink, bx0 = m.nbox || (m.color ? 'fill' : 'line'), kk = (LP.kNow || LP.k || 1) * (m.nsz || 1);
    if (m.span && m.span.pts && m.span.pts.length > 1) { const Q = m.span.pts.map(a => [X(a[0]), Y(a[1])]); doc.setDrawColor(nc); if (m.span.k === 'area') { pdfFill(doc, Q, { pat: m.span.fill || 'solid', col: nc, a: .06 }, poly); doc.setLineWidth(.7); doc.setLineDashPattern([5, 3], 0); poly(Q, 'S'); doc.setLineDashPattern([], 0); } else { doc.setLineWidth(2); doc.lines(Q.slice(1).map((p, i) => [p[0] - Q[i][0], p[1] - Q[i][1]]), Q[0][0], Q[0][1], [1, 1], 'S', false); } }
    const ap = (typeof spanAt === 'function' && spanAt(m)) || m.pt; const x = X(ap[0]), y = Y(ap[1]); F(doc, 'r', 11 * kk);
    const lines = doc.splitTextToSize(String(m.text || 'Note'), (m.nw ? m.nw * .9 : 190) * kk); const lh = 14 * kk, pad = 6 * kk, off = m.nanc === 'c' ? 0 : 8 * kk;
    const w = Math.max(...lines.map(l => doc.getTextWidth(l))) + pad * 2, h = lines.length * lh + pad * 1.2; const an = m.nanc || 'tr', Lf = an[1] === 'l', Bt = an[0] === 'b', Cc = an === 'c';
    const bx = Cc ? x - w / 2 : Lf ? x - off - w : x + off, by = Cc ? y - h / 2 : Bt ? y + off : y - off - h;
    if (!Cc) { doc.setDrawColor(nc); doc.setLineWidth(.8); doc.line(x, y, Lf ? bx + w : bx, Bt ? by : by + h); doc.setFillColor(nc); doc.circle(x, y, 1.6 * kk, 'F'); }
    if (bx0 === 'fill') { doc.setFillColor(nc); if (typeof opac === 'function') opac(doc, (m.alpha ?? 100) / 100); doc.rect(bx, by, w, h, 'F'); if (typeof opac === 'function') opac(doc, 1); }
    else if (bx0 === 'line') { doc.setFillColor('#FFFFFF'); doc.setDrawColor(nc); doc.setLineWidth(.8); doc.rect(bx, by, w, h, 'FD'); }
    doc.setTextColor(bx0 === 'fill' && (m.alpha ?? 100) > 45 ? (typeof lightCol === 'function' && lightCol(nc) ? XC.ink : '#FFFFFF') : nc); doc.text(lines, bx + pad, by + pad * .6 + 11 * kk * .85, { lineHeightFactor: lh / (11 * kk) }); doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink); }
  const K = LP.kNow || LP.k || 1; const P = pins.map(p => ({ ...p, X: X(p.x), Y: Y(p.y), text: code(p.s) }));
  lpPlace(doc, P.filter(p => p.label), box);
  /* faint markers first (signs not on this page's list), then the real ones, then leaders and labels on top */
  for (const p of P) if (!p.label) { doc.setFillColor('#C8C8C4'); doc.circle(p.X, p.Y, 2.6 * K, 'F'); }
  /* stem from the dot to the nearest edge of its pill, then the dot, then the pill on top */
  for (const p of P) if (p.label && p.lab) { const r = p.lab.r; const cx = Math.max(r[0] + 4, Math.min(p.X, r[0] + r[2] - 4)), cy = Math.max(r[1], Math.min(p.Y, r[1] + r[3])); doc.setDrawColor(XC.ink); doc.setLineWidth(1); doc.line(p.X, p.Y, cx, cy); }
  for (const p of P) if (p.label) { doc.setFillColor(XC.ink); doc.circle(p.X, p.Y, 2.6 * K, 'F'); }
  F(doc, 'm', LP.fs * K);
  for (const p of P) if (p.label && p.lab) { const r = p.lab.r; const tc = signCol(p.s); const fill = tc || XC.ink; const txt = tc && lightCol(tc) ? XC.ink : '#FFFFFF'; doc.setFillColor(fill); doc.setDrawColor(XC.ink); doc.setLineWidth(.8 * K); doc.roundedRect(r[0], r[1], r[2], r[3], r[3] / 2, r[3] / 2, 'FD'); doc.setTextColor(txt); doc.text(p.text, r[0] + r[2] / 2, r[1] + r[3] / 2 + 4.2 * K, { align: 'center' }); }
  /* flagged: a small red dot on the pill's corner (Vic, Dec 21) */
  for (const p of P) if (p.label && p.lab && p.s.f) { const r = p.lab.r; doc.setFillColor(XC.red); doc.setDrawColor('#FFFFFF'); doc.setLineWidth(1.2); doc.circle(r[0] + 2.5 * K, r[1] + 1.5 * K, 4.6 * K, 'FD'); }
  doc.restoreGraphicsState(); doc.setDrawColor(XC.ink); doc.setTextColor(XC.ink);
  return r.ink ? [box[0] + sx + r.ink[0] / q, box[1] + sy + r.ink[1] / q] : [box[0], box[1] + box[3]];
}
/* key plan on zone pages: the whole floor, small, with this zone shaded, so you know where you are (Vic, Dec 21).
   Sits at the bottom of the legend column. Returns the y the legend must stop above */
async function lpKeyPlan(doc, pl, zone, x, w, bottom) {
  const ext = await planExtent(pl); const h = Math.min(260, w * ext[3] / ext[2]), ww = Math.min(w, h * ext[2] / ext[3]); const y = bottom - h;
  const q = 1.4; const r = await renderRegion(pl, ext, ww * q, h * q, 'png');
  opac(doc, .45); doc.addImage(r.img, 'PNG', x, y, ww, h, undefined, 'FAST'); opac(doc, 1);
  const X = v => x + (r.ox + v * r.s) / q, Y = v => y + (r.oy + v * r.s) / q;
  const poly = (P, st) => doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], st, true);
  const ptsOfZ = m => m.pts || (m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : null);
  for (const z of zonesOn(pl.id)) { const p = ptsOfZ(z); if (!p) continue; const P = p.map(a => [X(a[0]), Y(a[1])]); if (z.id === zone.id) { opac(doc, .22); doc.setFillColor(XC.red); poly(P, 'F'); opac(doc, 1); doc.setDrawColor(XC.red); doc.setLineWidth(1.4); poly(P, 'S'); } else { doc.setDrawColor('#9A9A96'); doc.setLineWidth(.5); poly(P, 'S'); } }
  doc.setDrawColor(XC.ink); doc.setLineWidth(.6); doc.rect(x, y, ww, h, 'S');
  F(doc, 'm', 11); doc.setTextColor(XC.ink); doc.text(('Key plan · ' + pl.name).toUpperCase(), x, y - 10);
  return y - 34;
}
/* the legend: grouped by type, each sign with its name and the copy that goes on it. Returns the rows that did not fit */
function lpLegend(doc, groups, x, y, w, bottom) {
  const rows = []; for (const g of groups) { rows.push({ head: g.t, n: g.n ?? g.l.length, cont: g.cont }); for (const s of g.l) rows.push({ s }); }
  let cy = y; const left = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; const pv = i && rows[i - 1].s, lkc = r.s && r.s.link && pv && pv.link === r.s.link; /* notes wrap in full, never cut off (Vic, Dec 22) */ let noteL = []; if (r.s) { const s0 = r.s, na0 = dirsOf(s0.dir).slice(0, 3).length; F(doc, 'r', lkc ? 11 : 12); if (lkc) { const p0 = rows.find(o => o.s && o.s.link === s0.link).s, z = zoneOf(s0), z0 = zoneOf(p0); const df = [z && (!z0 || z.id !== z0.id) ? z.name : '', s0.h && s0.h !== p0.h ? hTxt(s0, ' AFFL') : '', clientNote(s0)].filter(Boolean).join(' · '); if (df) noteL = doc.splitTextToSize(df, w - 92 - 70); } else if (clientNote(s0)) noteL = doc.splitTextToSize((s0.f ? 'Flagged: ' : 'Note: ') + clientNote(s0), w - (na0 ? na0 * 20 + 8 : 0) - 92); }
    const need = r.head ? 52 : lkc ? 22 + Math.max(0, noteL.length - 1) * 15 : (clientNote(r.s) ? 30 + noteL.length * 16 : r.s.f ? 46 : 30);
    if (cy + need > bottom) { left.push(...rows.slice(i)); break; }
    if (r.head) { cy += i ? 18 : 0; xpill(doc, x, cy + 12, r.head, 13); const pw = Math.max(40, doc.getTextWidth(r.head.letter) + 26); F(doc, 'b', 18); doc.text(pluralName(r.head.name) + (r.cont ? ', continued' : ''), x + pw + 10, cy + 18); F(doc, 'm', 12); doc.setTextColor('#808080'); doc.text(String(r.n), x + w, cy + 18, { align: 'right' }); doc.setTextColor(XC.ink); doc.setLineWidth(1.4); doc.line(x, cy + 30, x + w, cy + 30); cy += 34; continue; }
    /* copies of the same sign: a short indented line under the first one, so it reads as one sign in several places (Vic, Dec 21) */
    if (lkc) { const s = r.s; doc.setDrawColor('#9A9A96'); doc.setLineWidth(.8); doc.line(x + 8, cy - 4, x + 8, cy + 9); doc.line(x + 8, cy + 9, x + 18, cy + 9); F(doc, 'm', 11); doc.setTextColor('#6B6B67'); doc.text(code(s), x + 24, cy + 13); F(doc, 'r', 11); /* only what differs from the first one (Vic, Dec 21) */ const p0 = rows.find(o => o.s && o.s.link === s.link).s, z = zoneOf(s), z0 = zoneOf(p0); if (noteL.length) doc.text(noteL, x + 92, cy + 13, { lineHeightFactor: 15 / 11 }); if (s.dir && s.dir !== p0.dir) { doc.setDrawColor(XC.ink); dirsOf(s.dir).slice(0, 3).forEach((d, k) => lpArrow(doc, x + w - 10 - k * 20, cy + 8, d)); } if (s.f) { doc.setFillColor(XC.red); doc.circle(x + 24 + doc.getTextWidth(code(s)) + 8, cy + 9, 2.6, 'F'); } doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink); cy += 22; continue; }
    /* one line per sign: code, name, then the copy right-aligned on the same line (Vic, Dec 13) */
    const s = r.s; const na = dirsOf(s.dir).slice(0, 3).length; const right = x + w - (na ? na * 20 + 8 : 0); const avail = right - (x + 92);
    F(doc, 'm', 12); doc.text(code(s), x, cy + 18); if (s.f) { const cw0 = doc.getTextWidth(code(s)); doc.setFillColor(XC.red); doc.circle(x + cw0 + 7, cy + 14, 3, 'F'); }
    const nLk = s.link ? rows.filter(o => o.s && o.s.link === s.link).length : 0; F(doc, 'r', 14); const nm = (doc.splitTextToSize(s.what || 'No name yet', avail * .48 - (nLk > 1 ? 30 : 0))[0] || '') + (nLk > 1 ? '  ×' + nLk : ''); doc.text(nm, x + 92, cy + 18); const nw = doc.getTextWidth(nm);
    F(doc, 'r', 12); doc.setTextColor('#6B6B67'); const cp = lpCopy(s) || 'No copy yet'; const cw = Math.max(40, avail - nw - 16); let ct = cp; while (ct.length > 4 && doc.getTextWidth(ct) > cw) ct = ct.slice(0, -2); if (ct !== cp) ct = ct.replace(/\s*\S?$/, '') + '…'; doc.text(ct, right, cy + 18, { align: 'right' });
    if (clientNote(s)) { if (s.f) doc.setTextColor(XC.red); F(doc, 'r', 12); doc.text(noteL, x + 92, cy + 35, { lineHeightFactor: 16 / 12 }); doc.setTextColor('#6B6B67'); } else if (s.f) { doc.setTextColor(XC.red); doc.text('Flagged', x + 92, cy + 35); doc.setTextColor('#6B6B67'); }
    doc.setTextColor(XC.ink); doc.setDrawColor(XC.ink); dirsOf(s.dir).slice(0, 3).forEach((d, k) => lpArrow(doc, x + w - 10 - k * 20, cy + 13, d));
    cy += need; doc.setDrawColor('#CFCFCB'); doc.setLineWidth(.6); doc.line(x, cy - 4, x + w, cy - 4); doc.setDrawColor(XC.ink);
  }
  return left;
}
const lpGroups = l => { const g = []; for (const t of typesSorted()) { let x = l.filter(s => s.t === t.letter).sort(byCode); if (hasSubs(t)) x = subGroups(t, x).flatMap(o => o.g); if (x.length) g.push({ t, l: x }); } return g; };
/* section title page, like the Daymark deck dividers: dark page, small header, big two-tone title bottom left (Vic, Dec 13) */
function lpDivider(doc, a, b, docTitle, c) {
  newPage(doc); const n = doc.getNumberOfPages(); doc.setFillColor(XC.ink); doc.rect(0, 0, GR.W, GR.H, 'F');
  F(doc, 'm', 12); doc.setTextColor('#FFFFFF'); doc.text((proj().name || 'Project').toUpperCase(), D.M, 62); doc.text(docTitle.toUpperCase(), D.W * .675, 62);
  doc.setFillColor('#FFFFFF'); const mx = D.W - D.M - 22, my = 46; doc.lines([[12, 0], [6, 24], [-24, 0]], mx + 6, my, [1, 1], 'F', true);
  if (c) { F(doc, 'r', 24); doc.setTextColor('#B5B5B0'); doc.text(c, D.M, D.H - D.M - 34 - 138 - 150); } F(doc, 'b', 150); doc.setTextColor('#FFFFFF'); doc.text(a, D.M - 2, D.H - D.M - 34 - 138); doc.setTextColor('#8A8A86'); doc.text(b, D.M - 2, D.H - D.M - 34); doc.setTextColor(XC.ink);
  (doc.__div = doc.__div || new Set()).add(n);
}
async function lpPage(doc, pl, region, title, sub, shown, all, o = {}) {
  /* no page headings: the section title page says what follows, the legend says what's on it. Zone pages keep the zone name */
  /* one small title line at the top, so the drawing and legend get the page (Vic, Dec 13) */
  newPage(doc); const big = typeof XBIG !== 'undefined' && XBIG; const top = big ? D.top : D.M + 46; /* the heading always names the plan, so every view says which floor it shows */ const plN = plansSorted().length > 1 || !title ? pl.name : ''; const headL = [sub, title, plN].filter(Boolean).join(' · ') || pl.name; if (big) { F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text([sub, title ? plN : ''].filter(Boolean).join(' · ').toUpperCase(), D.W * .675, D.M + 12); F(doc, 'r', 40); doc.setTextColor(XC.ink); doc.text(title || pl.name, D.M - 3, D.M + 40, { charSpace: -.4 }); } else { const head = headL.toUpperCase(); F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text(head, D.M, D.M + 12); }
  /* o.full: the map takes the whole page and the legend follows on its own pages (overviews) */
  const lw = 520, bx = o.full ? D.M : D.M + lw + 60, box = [bx, top, D.W - D.M - bx, D.end - top];
  const pins = all.flatMap(s => [{ s, x: (spanAt(s) || [s.x])[0], y: (spanAt(s) || [0, s.y])[1], label: shown.includes(s) }, ...(s.more || []).map(q => ({ s, x: q[0], y: q[1], label: shown.includes(s) }))]);
  const at = await lpDrawPlan(doc, pl, region, box, pins, o);
  /* fine print under the drawing, left-aligned with it: which floor plan these marks sit on (Vic, Dec 13) */
  { const rv = lastRev(pl); F(doc, 'r', 11); doc.setTextColor('#808080'); doc.text('Floor plan: ' + pl.name + (rv ? ', ' + revName(rv, pl.revs.length - 1) : ''), at[0], Math.min(at[1] + 18, D.end + 24)); doc.setTextColor(XC.ink); }
  const toGroups = rows => { const g = []; let cur = null; for (const r of rows) { if (r.head) { cur = { t: r.head, l: [], n: r.n }; g.push(cur); } else { if (!cur) { const t = typeOf(r.s.t); cur = { t, l: [], n: shown.filter(s => s.t === t.letter).length, cont: true }; g.push(cur); } cur.l.push(r.s); } } return g; };
  let left;
  const lpHead = more => { F(doc, 'm', 12); doc.setTextColor(XC.ink); doc.text([sub, title ? plN : ''].filter(Boolean).join(' · ').toUpperCase(), D.W * .675, D.M + 12); /* Legend, continued: small, left, above the name (Vic) */ doc.text(more.toUpperCase(), D.M, D.M + 12); F(doc, 'r', 40); doc.text(title || pl.name, D.M - 3, D.M + 62, { charSpace: -.4 }); };
  if (o.full) { newPage(doc); lpHead('Legend'); const cw = (D.W - 2 * D.M - 2 * 60) / 3; let next = null; for (let c = 0; c < 3; c++) { next = lpLegend(doc, c ? toGroups(next) : lpGroups(shown), D.M + c * (cw + 60), D.top + 26, cw, D.end); if (!next.length) break; } left = next; }
  else { const kp = o.zone ? await lpKeyPlan(doc, pl, o.zone, D.M, lw, D.end) : D.end; left = lpLegend(doc, lpGroups(shown), D.M, top, lw, kp); }
  /* anything that did not fit carries on over the page, in three columns */
  while (left.length) { newPage(doc); lpHead('Legend, continued'); const cw = (D.W - 2 * D.M - 2 * 60) / 3; let next = left; for (let c = 0; c < 3 && next.length; c++) { const g = []; let cur = null; for (const r of next) { if (r.head) { cur = { t: r.head, l: [], n: r.n }; g.push(cur); } else { if (!cur) { const t = typeOf(r.s.t); cur = { t, l: [], n: shown.filter(s => s.t === t.letter).length, cont: true }; g.push(cur); } cur.l.push(r.s); } } next = lpLegend(doc, g, D.M + c * (cw + 60), D.top + 26, cw, D.end); } left = next; }
}
async function chooseLocBreakdown() {
  /* pick what goes in: the floor plan overviews always do; zones and sign types are ticked on or off (Vic, Dec 13) */
  const hasZ = plansSorted().some(pl => zonesOn(pl.id).length);
  return new Promise(res => { let done = false; const { el, close } = modal(`<h2>Location plans</h2><p>Each floor plan always comes first, marked up with a legend of every sign and its copy. Choose what else to include:</p><div class="lpch">${[['zone', 'By zone', hasZ ? 'Each zone zoomed in, with its own legend' : 'No zones drawn yet', !hasZ], ['type', 'By sign type', 'The plan again for each sign type, showing just those signs']].map(([k, l, d, off]) => `<label class="lpo${off ? ' off' : ''}"><input type="checkbox" data-k="${k}"${off ? ' disabled' : ' checked'}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div><div class="lpsz"><span>Marker size</span>${[['0.6', 'Small'], ['0.75', 'Medium'], ['1', 'Large']].map(([v, l]) => `<label><input type="radio" name="lpk" value="${v}"${String(LP.k) === v ? ' checked' : ''}>${l}</label>`).join('')}<small>Smaller markers cover less of the plan.</small></div><div class="lpact"><button class="tlink" id="lpall">Select all</button><button class="btn pri" id="lpgo">Export PDF</button></div>`, { onClose: () => { if (!done) res(null); } });
    const boxes = [...el.querySelectorAll('input[data-k]:not([disabled])')]; const lab = () => { el.querySelector('#lpall').textContent = boxes.every(b => b.checked) ? 'Clear' : 'Select all'; }; lab(); boxes.forEach(b => b.onchange = lab);
    el.querySelector('#lpall').onclick = () => { const all = boxes.every(b => b.checked); boxes.forEach(b => b.checked = !all); lab(); };
    el.querySelector('#lpgo').onclick = () => { const kv = el.querySelector('input[name=lpk]:checked'); if (kv) { LP.k = +kv.value; try { localStorage.setItem('wm-lpk', kv.value); } catch (e) { } } done = true; const by = new Set(boxes.filter(b => b.checked).map(b => b.dataset.k)); close(); res(by); }; });
}
async function exportPlanPDF() {
  if (!needPdf()) return; const pls = plansSorted().filter(pl => liveSigns().some(s => s.plan === pl.id && inXS(s))); if (!pls.length) return toast('Mark some signs on a plan first.');
  const by = await chooseLocBreakdown(); if (!by) return;
  toast('Making the location plans…'); await loadXFonts(); await loadBrand(); const doc = pxDoc(); coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');
  const plans = pls.map(pl => { const all = liveSigns().filter(s => s.plan === pl.id && inXS(s)); return { pl, all, typed: all.filter(s => s.t) }; });
  for (const { pl, all, typed } of plans) await lpPage(doc, pl, await planExtent(pl), '', 'Signage location overview', typed, all);
  if (by.has('zone') && plans.some(({ pl, typed }) => zonesOn(pl.id).some(z => typed.some(s => inZone(s.x, s.y, z))))) {
    for (const { pl, all, typed } of plans) for (const z of zonesOn(pl.id)) { const inz = typed.filter(s => inZone(s.x, s.y, z)); if (!inz.length) continue; const zb = zoneBox(z); const pad = Math.max(zb[2], zb[3]) * .12; await lpPage(doc, pl, [zb[0] - pad, zb[1] - pad, zb[2] + pad * 2, zb[3] + pad * 2], z.name || 'Zone', 'Signage locations by zone', inz, all, { zone: z }); }
  }
  if (by.has('type')) {
    for (const t of typesSorted()) for (const { pl, all, typed } of plans) { const l = typed.filter(s => s.t === t.letter); if (!l.length) continue; await lpPage(doc, pl, await planExtent(pl), pluralName(t.name), 'Signage locations by type', l, all); }
  }
  dFoot(doc, 'Location Plans', i => doc.__div && doc.__div.has(i));
  saveFile(xFile('Location Plans', 'pdf'), doc.output('blob'));
}
async function exportFrames() {
  const ts = frameTargets(); if (!ts.length) return toast('Place some typed signs on a plan first.'); if (!window.JSZip) return toast('The zip library did not load. Check your connection and reload.');
  toast('Making ' + ts.length + ' frames…'); await loadBrand(); const zip = new JSZip(); let k = 1; zip.file('00_Cover.svg', coverSVG());
  for (const t of ts) { try { const f = await frameModel(t); zip.file(String(k++).padStart(2, '0') + '_' + camelW(f.title) + '.svg', frameSVG(f)); } catch (e) { console.error(e); } }
  saveFile(xFile('Location Plans Frames', 'zip'), await zip.generateAsync({ type: 'blob' }));
}

/* ---------- Client review: plans, then a sheet per type to tick and comment on, all on the shared grid ---------- */
async function exportReviewPDF() {
  if (!needPdf()) return; const grps = [...typesSorted().map(t => ({ title: pluralName(t.name), code: t.letter, t, l: signsOf(t.letter).filter(inXS) })), { title: 'Sign type to be confirmed', code: '', l: liveSigns().filter(s => !s.t).filter(inXS).sort(byCode) }].filter(g => g.l.length); if (!grps.length) return toast('Mark some signs on the plan first.');
  toast('Making the client review PDF…'); await loadXFonts(); await loadBrand(); const doc = pxDoc(); coverPage(doc, GR.W, GR.H, 1, 'Wayfinding');
  newPage(doc); dTitle(doc, scopeLine(), 'How to review');
  F(doc, 'r', TS.lead); doc.text(doc.splitTextToSize('The plans show where each sign goes, by its code. The sheets after them list every sign with its wording. For each sign, tick Approve, or tick Change and write what needs to change in Comments: the wording, the position, or anything else. Mark a new position on the plan with the sign code if it needs to move.', 900), D.M, D.body, { lineHeightFactor: 1.45 });
  F(doc, 'r', TS.body); doc.text(['Signs in this review: ' + grps.reduce((a, g) => a + g.l.length, 0), 'Issued ' + xDate()], D.c3, D.body, { lineHeightFactor: 1.6 });
  for (const t of frameTargets()) { let f; try { f = await frameModel(t); } catch (e) { console.error(e); continue; } newPage(doc); framePDF(doc, f); }
  const box = (d, x, y) => { d.setLineWidth(1.4); d.setDrawColor(XC.ink); d.rect(x, y, 16, 16, 'S'); };
  for (const G of grps) {
    const l = G.l;
    newPage(doc); dTitle(doc, 'For review', G.title, G.code);
    doc.autoTable({ ...dTable({ styles: { ...dTable().styles, minCellHeight: 90 } }), startY: D.top + 10, showHead: 'everyPage', head: [['SIGN', 'WORDING', 'LOCATION', 'APPROVE', 'CHANGE', 'COMMENTS']], body: subRowsX(G.t, l, s => [code(s), (s.what ? s.what + '\n' : '') + pdfCopy(s, 'No copy yet') + (dirsOf(s.dir).length ? '\nArrows: ' + arrWords(s.dir) : ''), locStr(s), '', '', ''], 6), columnStyles: { 0: { ...pxMono(), cellWidth: GR.CW }, 1: { cellWidth: gw(4) }, 2: { cellWidth: gw(2) }, 3: { cellWidth: GR.CW }, 4: { cellWidth: GR.CW } },
      didDrawCell: d => { if (d.section === 'body' && !(d.cell.raw && d.cell.raw._sub) && (d.column.index === 3 || d.column.index === 4)) box(d.doc, d.cell.x, d.cell.y + 9); },
      didDrawPage: d => { if (d.pageNumber > 1) dTitle(doc, 'For review, continued', G.title, G.code); } });
  }
  newPage(doc); dTitle(doc, 'Anything not about one sign', 'General comments'); doc.setLineWidth(.75); for (let y = D.top + 60; y <= D.end - 120; y += 56) doc.line(D.M, y, D.W - D.M, y);
  F(doc, 'm', TS.label); doc.text('REVIEWED BY', D.M, D.end - 20); doc.text('DATE', D.c3, D.end - 20); doc.line(D.M + 130, D.end - 18, D.c3 - 50, D.end - 18); doc.line(D.c3 + 70, D.end - 18, D.W - D.M, D.end - 18);
  await endPx(doc); dFoot(doc, 'Client review', (i, n) => i === n);
  saveFile(xFile('Client Review', 'pdf'), doc.output('blob'));
}
