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
/* shortens text with … to a width, for one-line labels like the project name in headers and footers (Vic, Dec 23) */
const fitW = (doc, t, w) => { t = String(t || ''); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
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
function coverHead(doc, title) { doc.setTextColor(XC.red); F(doc, 'm', TS.label); if (WM.png) doc.addImage(WM.png, 'PNG', 59, 29, 134, 24); doc.text(title.toUpperCase(), gx(8), ROW.head); doc.text(dmy(), GR.W - GR.M, ROW.head, { align: 'right' }); doc.setTextColor(XC.ink); }
function coverPage(doc, W, H, k, l2) {
  /* a long project name wraps onto up to three lines before the type gets smaller, and never runs off the page (Vic, Dec 23) */
  const M = 60 * k, name = proj().name || 'Project', avail = W - 2 * M - 8 * k; let fs = 170 * k, lines = [name];
  const wid = (t, f) => { F(doc, 'b', f); return doc.getTextWidth(t) * (1 - .025); };
  const wrap = f => { const out = []; let cur = ''; for (const w of String(name).split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (cur && wid(t, f) > avail) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
  for (let f = 170 * k; f >= 40 * k; f -= 6 * k) { const L = wrap(f); fs = f; lines = L; if (L.length <= 3 && L.every(t => wid(t, f) <= avail) && wid(l2, f) <= avail) break; }
  F(doc, 'b', fs); const cs = -fs * .025;
  doc.setTextColor(XC.red); const y2 = H - 80 * k; lines.forEach((t, i) => doc.text(t, M + 4 * k, y2 - fs * .988 * (lines.length - i), { charSpace: cs })); doc.text(l2, M + 4 * k, y2, { charSpace: cs }); doc.setTextColor(XC.ink);
  /* the project status note gets its own page straight after the cover (Vic, Dec 21) */
  const pj = proj(); if (pj.status && pj.statusOn !== false) { doc.addPage(); const x = M + 4 * k, w = W * .58;
    /* a long note gets smaller type rather than being cut off (Vic, Dec 23) */
    const yb = H * .84, room = yb - H * .1; let fz = H * .036, ln; for (;;) { F(doc, 'r', fz); ln = doc.splitTextToSize(pj.status, w); if ((ln.length - 1) * fz * 1.22 <= room || fz <= H * .012) break; fz *= .92; } const lh = fz * 1.22; let y = yb - (ln.length - 1) * lh;
    doc.setTextColor(XC.ink); doc.text(ln, x, y, { lineHeightFactor: 1.22, charSpace: -fz * .012 });
    F(doc, 'm', 8.5 * k); doc.text(('Where we’re up to' + (pj.statusAt ? ' · ' + new Date(pj.statusAt).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '')).toUpperCase(), x, y - fz * 1.05 - 16 * k, { charSpace: .4 * k }); }
}
/* the type pill, coloured like the tool */
function xpill(doc, x, cy, t, size) {
  const L = t ? t.letter : ''; F(doc, 'm', size); const tw = doc.getTextWidth(L); const h = size * 1.8, w = Math.max(h * 1.35, tw + size * 1.4);
  const c = typeCol(t) || XC.ink; doc.setFillColor(c); doc.roundedRect(x, cy - h / 2, w, h, h / 2, h / 2, 'F');
  doc.setTextColor(lightCol(c) ? XC.ink : '#FFFFFF'); doc.text(L, x + w / 2, cy + size * .36, { align: 'center' }); doc.setTextColor(XC.ink); return w;
}
const stCell = s => ({ content: stLbl(s.st), st: s.st });
const locStr = s => planName(s.plan) + ((zoneOf(s) || {}).name ? ' · ' + zoneOf(s).name : '');
const arrWords = d => dirWords(d);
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
/* icons and arrows as small images (pictograms come from the same set as the tool) */
const XIMG = new Map();
async function svgPng(svg, px) { if (XIMG.has(svg)) return XIMG.get(svg); const p = new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0, px, px); res(c.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); XIMG.set(svg, p); return p; }
const arrSvg = d => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><g transform="rotate(${DIRS[d]} 12 12)" fill="none" stroke="#231F20" stroke-width="2.6" stroke-linecap="square"><path d="M12 21V4M5 11l7-7 7 7"/></g></svg>`;

/* ---------- Daymark 16:9 document pages (modelled on the Daymark signage pack) ---------- */
let pxDoc = () => { const d = newDoc({ orientation: 'landscape', unit: 'px', format: [GR.W, GR.H], hotfixes: ['px_scaling'] }); d.__fs = .75; return d; };
const newPage = doc => doc.addPage([GR.W, GR.H], 'landscape');
const pt = px => px * .75;const pxMono = () => ({ font: FN.m()[0], fontStyle: 'bold' });
const pxStatus = col => ({ didParseCell: d => { if (d.column.index === col) d.cell.styles.cellPadding = { top: 9, bottom: 9, left: 20, right: 8 }; }, didDrawCell: d => { if (d.section !== 'body' || d.column.index !== col) return; const c = STCOL[d.cell.raw && d.cell.raw.st]; const doc = d.doc; doc.setLineWidth(1.4); doc.setDrawColor(c || XC.ink); const cy = d.cell.y + 9 + 7; if (c) { doc.setFillColor(c); doc.circle(d.cell.x + 6, cy, 5, 'FD'); } else doc.circle(d.cell.x + 6, cy, 5, 'S'); doc.setDrawColor(XC.ink); } });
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
  /* all the wording fits: the type gets smaller before anything is left out (Vic, Dec 23) */
  const txt = s.nc ? '' : (s.copy || (s.gfx ? 'Graphics: ' + s.gfx : 'No copy yet')), room = y + th - pad - cy; let fs = Math.max(9, Math.min(28, th * .16, tw * .12)), lines;
  for (;;) { F(doc, 'r', fs); lines = doc.splitTextToSize(txt, tw - 2 * pad); if (lines.length * fs * 1.15 <= room || fs <= 5) break; fs = Math.max(5, fs * .9); }
  const maxL = Math.max(1, Math.floor(room / (fs * 1.15))); if (lines.length > maxL) { lines = lines.slice(0, maxL); lines[maxL - 1] = lines[maxL - 1].replace(/\s*\S{0,3}$/, '') + '…'; }
  doc.setTextColor(XC.ink); doc.text(lines, x + pad, cy + fs * .85, { lineHeightFactor: 1.15 });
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
    { /* a long project name shortens so it never runs into the document name (Vic, Dec 23) */ let pl = projLine().toUpperCase(); const pw = D.W * .675 - D.M - 30; if (doc.getTextWidth(pl) > pw) { while (pl.length > 1 && doc.getTextWidth(pl + '…') > pw) pl = pl.slice(0, -1); pl = pl.trimEnd() + '…'; } doc.text(pl, D.M, D.foot); } doc.text(title.toUpperCase(), D.W * .675, D.foot); doc.text(dmy(), D.W * .84, D.foot); doc.text(String(i).padStart(2, '0') + '/' + String(n).padStart(2, '0'), D.W - D.M, D.foot, { align: 'right' });
  }
}
/* tables: mono caps head, sans rows, thin rules */
const dTable = (o = {}) => ({ theme: 'plain', styles: { font: FN.r()[0], fontStyle: FN.r()[1], fontSize: pt(14), textColor: XC.inkA, lineColor: XC.inkA, lineWidth: { bottom: .75 }, cellPadding: { top: 8, bottom: 8, left: 0, right: 14 }, valign: 'top', overflow: 'linebreak' }, rowPageBreak: 'avoid', headStyles: { font: FN.m()[0], fontStyle: 'bold', fontSize: pt(12), lineWidth: { bottom: 1.5 } }, margin: { left: D.M, right: D.M, top: D.top, bottom: D.H - D.end }, ...o });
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

/* ---------- Location Plans: 16:9 pages laid out like the Plan stage (legend left, drawing right) ---------- */
const FR = { W: GR.W, H: GR.H, M: GR.M, K: 1 };
const svgMono = 'font-family="Suisse Int&apos;l Mono" font-weight="700"';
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
  const K = LP.kNow || LP.k || 1; F(doc, 'm', LP.fs * K); const rects = [...pins.map(p => [p.X - 4 * K, p.Y - 4 * K, 8 * K, 8 * K]), ...(LP.avoid || [])]; /* zone names and notes count as taken, so codes sit clear of them (Vic, Dec 23) */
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
  doc.saveGraphicsState(); doc.rect(box[0], box[1], box[2], box[3], null); doc.clip(); doc.discardPath(); LP.avoid = [];
  opac(doc, .75); doc.addImage(r.img, 'PNG', box[0] + sx, box[1] + sy, box[2], box[3], undefined, 'FAST'); opac(doc, 1);
  const X = x => box[0] + sx + (r.ox + x * r.s) / q, Y = y => box[1] + sy + (r.oy + y * r.s) / q;
  const poly = (P, st) => doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], st, true);
  const ptsOf = m => m.pts || (m.rect ? [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]] : null);
  for (const m of S.marks.values()) {
    if (m.level !== pl.id || !xMarkOn(m)) continue; const pts = ptsOf(m); if (!pts) continue; const P = pts.map(a => [X(a[0]), Y(a[1])]);
    if (m.kind === 'area' || (m.kind === 'zone' && m.shade)) pdfFill(doc, P, markFill(m), poly);
    if (m.kind === 'area' && m.line) { doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.6); if (m.dash) doc.setLineDashPattern([8, 6], 0); poly(P, 'S'); doc.setLineDashPattern([], 0); doc.setDrawColor(XC.ink); }
    if (m.kind === 'line' && pts.length > 1) { doc.setDrawColor(m.color || XC.ink); doc.setLineWidth(1.6); if (m.dash) doc.setLineDashPattern([8, 6], 0); doc.lines(P.slice(1).map((p, i) => [p[0] - P[i][0], p[1] - P[i][1]]), P[0][0], P[0][1], [1, 1], 'S', false); doc.setLineDashPattern([], 0); }
    if (m.kind === 'zone') { const on = o.zone && o.zone.id === m.id; if (on && typeof opac === 'function') { opac(doc, .05); doc.setFillColor(XC.ink); poly(P, 'F'); opac(doc, 1); } doc.setDrawColor(on ? XC.ink : '#9A9A96'); doc.setLineWidth(on ? 2 : 1); doc.setLineDashPattern(on ? [] : [5, 4], 0); poly(P, 'S'); doc.setLineDashPattern([], 0); if (m.name && !o.zone) { /* long zone names wrap inside the zone (Vic, Dec 23) */ const c = labelPt(pts); F(doc, 'm', 11); doc.setTextColor('#808080'); const xs = P.map(a => a[0]), zw = Math.max(60, (Math.max(...xs) - Math.min(...xs)) * .85); const zl = doc.splitTextToSize(String(m.name).toUpperCase(), zw).slice(0, 4); const cx = X(c[0]), cy = Y(c[1]); doc.text(zl, cx, cy, { align: 'center', lineHeightFactor: 1.3 }); const lw = Math.max(...zl.map(t => doc.getTextWidth(t))); LP.avoid.push([cx - lw / 2 - 2, cy - 11, lw + 4, zl.length * 14.3 + 2]); doc.setTextColor(XC.ink); } }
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
    let bx = Cc ? x - w / 2 : Lf ? x - off - w : x + off, by = Cc ? y - h / 2 : Bt ? y + off : y - off - h;
    /* a note near the edge moves back inside the plan instead of being cut off; its leader still points at its spot (Vic, Dec 23) */
    const e = 4, ib = r.ink ? [Math.max(box[0], box[0] + sx + r.ink[0] / q), Math.max(box[1], box[1] + sy + r.ink[3] / q), Math.min(box[0] + box[2], box[0] + sx + r.ink[2] / q), Math.min(box[1] + box[3], box[1] + sy + r.ink[1] / q)] : [box[0], box[1], box[0] + box[2], box[1] + box[3]]; bx = Math.max(ib[0] + e, Math.min(bx, ib[2] - w - e)); by = Math.max(ib[1] + e, Math.min(by, ib[3] - h - e)); LP.avoid.push([bx, by, w, h]);
    if (!Cc) { const lx = Math.max(bx, Math.min(x, bx + w)), ly = Math.max(by, Math.min(y, by + h)); doc.setDrawColor(nc); doc.setLineWidth(.8); if (Math.hypot(lx - x, ly - y) > 1) doc.line(x, y, lx, ly); doc.setFillColor(nc); doc.circle(x, y, 1.6 * kk, 'F'); }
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
  F(doc, 'm', 12); doc.setTextColor('#FFFFFF'); doc.text(fitW(doc, (proj().name || 'Project').toUpperCase(), D.W * .675 - D.M - 30), D.M, 62); doc.text(docTitle.toUpperCase(), D.W * .675, 62);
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
