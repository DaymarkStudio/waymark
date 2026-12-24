/* WAYMARK plan engine: PDF painting, view transform, pins and markup */
const pdfLib = () => window.pdfjsLib || window['pdfjs-dist/build/pdf'];
const PDFC = { docs: new Map(), ents: new Map() };
function getDoc(asset, buf) {
  if (!PDFC.docs.has(asset)) PDFC.docs.set(asset, (async () => {
    const lib = pdfLib(); if (!lib) throw new Error('PDF library did not load');
    const data = buf || await (await fetch(blobUrl(asset))).arrayBuffer();
    return lib.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise;
  })().catch(e => { PDFC.docs.delete(asset); throw e; }));
  return PDFC.docs.get(asset);
}
/* PDF drawing layers (optional content): oc = { groupId: visible } overrides */
const ocKey = oc => oc ? Object.keys(oc).sort().filter(k => oc[k] === false || oc[k] === true).map(k => k + (oc[k] ? '+' : '-')).join(',') : '';
function getEnt(asset, pageNo, oc) {
  const key = asset + '#' + pageNo + '#' + ocKey(oc);
  if (!PDFC.ents.has(key)) PDFC.ents.set(key, (async () => {
    const doc = await getDoc(asset); const page = await doc.getPage(pageNo); const vp = page.getViewport({ scale: 1 });
    const ocp = ocKey(oc) ? doc.getOptionalContentConfig().then(c => { for (const [id, v] of Object.entries(oc)) { try { c.setVisibility(id, !!v); } catch (x) { } } return c; }) : undefined;
    const r = Math.min(3, 2400 / Math.max(vp.width, vp.height));
    const c = document.createElement('canvas'); c.width = Math.round(vp.width * r); c.height = Math.round(vp.height * r);
    await page.render({ canvasContext: c.getContext('2d'), viewport: page.getViewport({ scale: r }), optionalContentConfigPromise: ocp }).promise;
    return { page, w: vp.width, h: vp.height, vp, bd: c, r, ocp };
  })().catch(e => { PDFC.ents.delete(key); throw e; }));
  return PDFC.ents.get(key);
}
const I = [1, 0, 0, 1, 0, 0];
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const lastRev = pl => pl && pl.revs && pl.revs[pl.revs.length - 1];
/* images can be pieces too */
const IMGE = new Map();
function getImgEnt(asset) { if (!IMGE.has(asset)) IMGE.set(asset, (async () => { const b = await (await fetch(blobUrl(asset))).blob(); const bmp = await createImageBitmap(b); return { page: null, img: true, w: bmp.width, h: bmp.height, bd: bmp, r: 1 }; })().catch(e => { IMGE.delete(asset); throw e; })); return IMGE.get(asset); }
const entFor = r => r.kind === 'img' ? getImgEnt(r.asset) : getEnt(r.asset, r.page, r.oc);
/* a drawing is its version plus any pieces added to it; whiteouts cover parts of it */
const revLayers = rev => rev ? stackOf(rev).filter(s => !s.L.hidden).map(s => ({ rev: s.L, clip: s.L.crop, alpha: s.L.op ?? 1 })) : [];
const clipPath = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
function paintWhiteouts(ctx, M, wo) { if (!(wo || []).length) return; ctx.save(); ctx.setTransform(...M); ctx.fillStyle = '#fff'; for (const w of wo) { if ((w.pts || []).length < 3) continue; clipPath(ctx, w.pts); ctx.fill(); } ctx.restore(); }
/* draws a plan (all its pieces, cropped, then whiteouts) into any canvas at transform M0: used by exports */
async function drawPlanPieces(ctx, pl, M0) {
  const rev = lastRev(pl); const W = ctx.canvas.width, H = ctx.canvas.height;
  for (const l of revLayers(rev)) {
    let e; try { e = await entFor(l.rev); } catch (x) { continue; } const M = mul(M0, l.rev.T || I);
    let src = null; if (!e.img) { const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; await e.page.render({ canvasContext: tmp.getContext('2d'), viewport: e.vp, transform: M, background: 'rgba(0,0,0,0)', optionalContentConfigPromise: e.ocp }).promise; src = tmp; }
    const al = l.alpha ?? 1; ctx.save(); ctx.setTransform(...M); if (l.clip && l.clip.length > 2) { clipPath(ctx, l.clip); ctx.clip(); } ctx.globalAlpha = al; if (al === 1 || l === revLayers(rev)[0]) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, e.w, e.h); }
    if (e.img) ctx.drawImage(e.bd, 0, 0, e.w, e.h); else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(src, 0, 0); } ctx.restore();
  }
  paintWhiteouts(ctx, M0, rev && rev.wo);
}
async function planBounds(pl) { const rev = lastRev(pl); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const l of revLayers(rev)) { let e; try { e = await entFor(l.rev); } catch (x) { continue; } const T = l.rev.T || I; const pts = l.clip && l.clip.length > 2 ? l.clip : [[0, 0], [e.w, 0], [e.w, e.h], [0, e.h]]; for (const p of pts) { const q = apply(T, p[0], p[1]); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } } return isFinite(x0) ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, 1000, 700]; }

/* draws one layer at M. A layer with a tint shows its linework in that colour (white stays white) and
   multiplies onto what is below, so two drawings read clearly where they meet */
function paintLayer(ctx, l, e, M, k, src) {
  const al = l.alpha ?? 1;
  const shape = c => { c.setTransform(...M); if (l.clip && l.clip.length > 2) { clipPath(c, l.clip); c.clip(); } };
  const img = c => { c.imageSmoothingQuality = 'high'; if (src) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(src, 0, 0); c.restore(); } else c.drawImage(e.bd, 0, 0, e.w, e.h); };
  if (!l.tint) { ctx.save(); shape(ctx); ctx.globalAlpha = al; if (!k || al === 1) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, e.w, e.h); } img(ctx); ctx.restore(); return; }
  const t = document.createElement('canvas'); t.width = ctx.canvas.width; t.height = ctx.canvas.height; const c = t.getContext('2d');
  c.save(); shape(c); c.fillStyle = '#fff'; c.fillRect(0, 0, e.w, e.h); img(c); c.globalCompositeOperation = 'screen'; c.fillStyle = l.tint; c.fillRect(0, 0, e.w, e.h); c.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(t, 0, 0); ctx.restore();
}
/* one view onto a plan: a canvas for the drawing, an svg on top for pins and markup */
let PV_ROT = 0; /* degrees the view is turned while the overlay is being built: labels turn back by this to stay upright */
class PlanView {
  constructor(host, overlay) {
    this.host = host; this.overlay = overlay; this.V = { x: 0, y: 0, z: 1 }; this.layers = []; this.ents = []; this.tok = 0;
    host.insertAdjacentHTML('afterbegin', '<canvas class="pbg"></canvas><canvas class="pcv"></canvas><svg class="psvg" xmlns="http://www.w3.org/2000/svg"></svg>');
    this.cv = host.querySelector('.pcv'); this.bg = host.querySelector('.pbg'); this.svg = host.querySelector('.psvg');
    this.ro = new ResizeObserver(() => { if (this.pendingFit && host.clientWidth > 5) { this.pendingFit = false; this.fit(); } else this.draw(); }); this.ro.observe(host);
  }
  destroy() { this.ro.disconnect(); this.dead = true; clearTimeout(this.ldT); }
  loading(on) { let el = this.host.querySelector(':scope > .pload'); if (!on) { if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 220); } return; } if (el) { el.classList.remove('out'); return; } el = document.createElement('div'); el.className = 'pload'; el.setAttribute('role', 'status'); el.innerHTML = '<i></i>Plan finding its way'; const I = this.inset || { l: 0, r: 0, t: 0, b: 0 }; el.style.left = (I.l + (this.W - I.l - I.r) / 2) + 'px'; el.style.top = (I.t + (this.H - I.t - I.b) / 2) + 'px'; this.host.appendChild(el); }
  /* the view can be turned in quarter turns (rot 0-3). Everything below works in the turned frame; paint and the overlay turn it onto the screen */
  get SW() { return this.host.clientWidth; } get SH() { return this.host.clientHeight; }
  get W() { return this.rot & 1 ? this.SH : this.SW; } get H() { return this.rot & 1 ? this.SW : this.SH; }
  get inset() { const i = this._ins; if (!i || !this.rot) return i; return this.rot === 1 ? { l: i.t, t: i.r, r: i.b, b: i.l } : this.rot === 2 ? { l: i.r, t: i.b, r: i.l, b: i.t } : { l: i.b, t: i.l, r: i.t, b: i.r }; }
  set inset(v) { this._ins = v; }
  rotM(k = 1) { const r = this.rot || 0, w = this.W * k, h = this.H * k; return r === 1 ? [0, 1, -1, 0, h, 0] : r === 2 ? [-1, 0, 0, -1, w, h] : r === 3 ? [0, -1, 1, 0, 0, w] : [1, 0, 0, 1, 0, 0]; }
  toView(x, y) { const r = this.rot || 0, w = this.W, h = this.H; return r === 1 ? [y, h - x] : r === 2 ? [w - x, h - y] : r === 3 ? [w - y, x] : [x, y]; }
  setRot(r) { r = ((r % 4) + 4) % 4; if (r === (this.rot || 0)) return; const c = this.toView(this.SW / 2, this.SH / 2); const wx = this.bx(c[0]), wy = this.by(c[1]); this.rot = r; this.sharpC = null; const c2 = this.toView(this.SW / 2, this.SH / 2); this.V.x = c2[0] - wx * this.V.z; this.V.y = c2[1] - wy * this.V.z; this.paintedK = ''; this.draw(); }
  sx(x) { return x * this.V.z + this.V.x; } sy(y) { return y * this.V.z + this.V.y; }
  bx(x) { return (x - this.V.x) / this.V.z; } by(y) { return (y - this.V.y) / this.V.z; }
  async setLayers(list, fitKey, wo) {
    this.layers = list; this.wo = wo || []; const tok = ++this.tok; this.err = ''; this.sharpTok = (this.sharpTok || 0) + 1; this.sharpC = null; if (this.task) { try { this.task.cancel(); } catch (x) { } this.task = null; }
    /* a quiet "Plan finding its way" note if the drawing takes more than a moment */
    clearTimeout(this.ldT); this.ldT = setTimeout(() => { if (tok === this.tok && !this.dead) this.loading(true); }, 180);
    try { this.ents = await Promise.all(list.map(l => entFor(l.rev))); this.entsV = (this.entsV || 0) + 1; } catch (e) { console.error(e); this.ents = []; this.err = 'This plan PDF could not be loaded.'; }
    if (tok !== this.tok || this.dead) return;
    clearTimeout(this.ldT); this.loading(false);
    if (fitKey && this.fitted !== fitKey) { this.fitted = fitKey; this.fit(); } else this.draw();
  }
  size() { if (this.layers.length > 1 && this.ents.length) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; this.layers.forEach((l, k) => { const e = this.ents[k]; if (!e || (l.alpha ?? 1) < .5) return; const T = l.rev.T || I; const pts = l.clip && l.clip.length > 2 ? l.clip : [[0, 0], [e.w, 0], [e.w, e.h], [0, e.h]]; pts.forEach(p => { const q = apply(T, p[0], p[1]); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); }); if (isFinite(x0)) return [x1 - x0, y1 - y0, x0, y0]; }
    const l = this.layers[0]; if (!l) return [1000, 700, 0, 0]; const e = this.ents[0]; const w = (e && e.w) || l.rev.w || 1000, h = (e && e.h) || l.rev.h || 700; const T = l.rev.T || I; const a = apply(T, 0, 0), b = apply(T, w, h); return [Math.abs(b[0] - a[0]) || w, Math.abs(b[1] - a[1]) || h, Math.min(a[0], b[0]), Math.min(a[1], b[1])]; }
  target(rect, padR = 0) { const [w, h, x0, y0] = rect || this.size(); const I = this.inset || { l: 0, r: 0, t: 0, b: 0 }; /* never let panels squeeze the view to nothing: that gave a zoom of NaN and lines from the corner (Vic, Dec 24) */ const W = Math.max(240, this.W - Math.max(padR, I.r) - I.l), H = Math.max(200, this.H - I.t - I.b); let z = Math.min((W - 48) / w, (H - 48) / h); if (!isFinite(z) || z <= 0) z = this.V && isFinite(this.V.z) && this.V.z > 0 ? this.V.z : 1; return { z, x: I.l + (W - w * z) / 2 - x0 * z, y: I.t + (H - h * z) / 2 - y0 * z }; }
  fit(animate, rect, padR) { if (this.W < 5) { this.pendingFit = true; return; } const t = this.target(rect && [rect[2], rect[3], rect[0], rect[1]], padR); animate ? this.glide(t) : (Object.assign(this.V, t), this.draw()); }
  glide(t, ms = 240) { if (!t || !isFinite(t.z) || !isFinite(t.x) || !isFinite(t.y) || t.z <= 0) return;
    if (RM) { Object.assign(this.V, t); this.draw(); return; }
    const f = { ...this.V }, t0 = performance.now(); cancelAnimationFrame(this.gl); const W = this.W, H = this.H;
    const step = () => { const p = Math.min(1, (performance.now() - t0) / ms), e = EASE(p); const z = Math.exp(Math.log(f.z) + (Math.log(t.z) - Math.log(f.z)) * e); const cx0 = (W / 2 - f.x) / f.z, cy0 = (H / 2 - f.y) / f.z, cx1 = (W / 2 - t.x) / t.z, cy1 = (H / 2 - t.y) / t.z; const cx = cx0 + (cx1 - cx0) * e, cy = cy0 + (cy1 - cy0) * e; this.V = { z, x: W / 2 - cx * z, y: H / 2 - cy * z }; this.draw(); if (p < 1) this.gl = requestAnimationFrame(step); };
    this.gl = requestAnimationFrame(step);
  }
  zoomAt(f, cx, cy) { const z = Math.min(40, Math.max(.02, this.V.z * f)); const k = z / this.V.z; this.V = { z, x: cx - (cx - this.V.x) * k, y: cy - (cy - this.V.y) * k }; this.draw(); }
  zoomBy(f) { const z = Math.min(40, Math.max(.02, this.V.z * f)), cx = this.W / 2, cy = this.H / 2; this.glide({ z, x: cx - (cx - this.V.x) * z / this.V.z, y: cy - (cy - this.V.y) * z / this.V.z }); }
  wheel(e) {
    e.preventDefault(); const r = this.host.getBoundingClientRect(); const [cx, cy] = this.toView(e.clientX - r.left, e.clientY - r.top);
    const mouse = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || mouse) this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022) * (e.deltaMode === 1 ? 30 : 1)), cx, cy);
    else { const a = this.toView(0, 0), b = this.toView(e.deltaX, e.deltaY); this.V.x -= b[0] - a[0]; this.V.y -= b[1] - a[1]; this.draw(); }
  }
  draw() { if (!isFinite(this.V.z) || !isFinite(this.V.x) || !isFinite(this.V.y) || this.V.z <= 0) { const t = this.target(); if (isFinite(t.z)) Object.assign(this.V, t); } if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); this.svg.setAttribute('viewBox', `0 0 ${this.SW} ${this.SH}`); PV_ROT = (this.rot || 0) * 90; const o = this.overlay ? this.overlay(this) : ''; PV_ROT = 0; this.svg.innerHTML = this.rot ? `<g transform="matrix(${this.rotM().join(' ')})">${o}</g>` : o; }); }
  drawNow() { cancelAnimationFrame(this.raf); this.raf = 0; this.paint(); this.svg.setAttribute('viewBox', `0 0 ${this.SW} ${this.SH}`); PV_ROT = (this.rot || 0) * 90; const o = this.overlay ? this.overlay(this) : ''; PV_ROT = 0; this.svg.innerHTML = this.rot ? `<g transform="matrix(${this.rotM().join(' ')})">${o}</g>` : o; }
  vkey() { return [this.V.z, this.V.x, this.V.y, this.W, this.H, this.rot || 0].join(','); }
  lkey() { return this.layers.map((l, k) => (this.ents[k] ? 1 : 0) + ':' + l.rev.asset + ':' + l.rev.page + ':' + (l.rev.T || I).join(',') + ':' + (l.alpha ?? 1) + (l.tint || '') + ':' + (l.clip ? l.clip.length : 0) + ':' + ocKey(l.rev.oc)).join('|') + '#' + JSON.stringify(this.wo || []).length + '#' + (this.entsV || 0); }
  paint() {
    const dpr = Math.min(2, devicePixelRatio || 1), cv = this.cv, pw = Math.round(this.SW * dpr), ph = Math.round(this.SH * dpr);
    const lk = this.lkey(), vk = this.vkey() + '|' + lk + '|' + (document.documentElement.dataset.theme || '');
    if (cv.width === pw && cv.height === ph && vk === this.paintedK) return; /* nothing moved: keep the sharp drawing on screen */
    this.paintedK = vk;
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, pw, ph);
    const V = mul(this.rotM(dpr), [dpr * this.V.z, 0, 0, dpr * this.V.z, dpr * this.V.x, dpr * this.V.y]);
    this.paintMask(V, pw, ph);
    this.layers.forEach((l, k) => { const e = this.ents[k]; if (!e) return; paintLayer(ctx, l, e, mul(V, l.rev.T || I), k, null); });
    ctx.globalAlpha = 1; paintWhiteouts(ctx, V, this.wo);
    /* reuse the last sharp render, moved and scaled to the new view, so the drawing never drops back to blurry while you pan or zoom */
    const sc = this.sharpC; if (sc && !this.rot && !sc.rot && this.sharpLK === lk && sc.dpr === dpr) { const k = this.V.z / sc.V.z; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(sc.c, dpr * (this.V.x - k * sc.V.x), dpr * (this.V.y - k * sc.V.y), sc.c.width * k, sc.c.height * k); if (Math.abs(k - 1) < 1e-6 && sc.W === this.W && sc.H === this.H && Math.abs(sc.V.x - this.V.x) < .01 && Math.abs(sc.V.y - this.V.y) < .01) { clearTimeout(this.sharpT); return; } }
    clearTimeout(this.sharpT); this.sharpTok = (this.sharpTok || 0) + 1;
    if (this.task) { try { this.task.cancel(); } catch (x) { } this.task = null; }
    const need = this.layers.length && this.layers.some((l, k) => { const e = this.ents[k]; const T = l.rev.T || I; return e && !e.img && Math.hypot(T[0], T[1]) * this.V.z * dpr > e.r * 1.05; });
    if (need) this.sharpT = setTimeout(() => this.sharp(V), 160);
  }
  paintMask(V, pw, ph) {
    const c = this.bg; if (!c) return; if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, pw, ph);
    x.fillStyle = getComputedStyle(this.host).getPropertyValue('--paper').trim() || '#F5F4F0';
    this.layers.forEach((l, k) => { const e = this.ents[k]; if (!e || (k && (l.alpha ?? 1) < .5 && !l.tint)) return; x.save(); x.setTransform(...mul(V, l.rev.T || I)); if (l.clip && l.clip.length > 2) { clipPath(x, l.clip); x.clip(); } x.fillRect(0, 0, e.w, e.h); x.restore(); });
  }
  async sharp(V) {
    const tok = this.sharpTok, vk = this.vkey(), lk0 = this.lkey(), ents0 = this.ents; const W = this.cv.width, H = this.cv.height; const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d');
    for (let k = 0; k < this.layers.length; k++) {
      const l = this.layers[k], e = this.ents[k]; if (!e) continue; const M = mul(V, l.rev.T || I); let src = null;
      if (!e.img) { const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; try { this.task = e.page.render({ canvasContext: tmp.getContext('2d'), viewport: e.vp, transform: M, background: 'rgba(0,0,0,0)', optionalContentConfigPromise: e.ocp }); await this.task.promise; } catch (x) { return; } if (tok !== this.sharpTok || this.dead) return; src = tmp; }
      paintLayer(o, l, e, M, k, e.img ? null : src);
    }
    paintWhiteouts(o, V, this.wo);
    if (tok !== this.sharpTok || this.dead || vk !== this.vkey() || lk0 !== this.lkey() || ents0 !== this.ents || off.width !== this.cv.width) return;
    const ctx = this.cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, off.width, off.height); ctx.drawImage(off, 0, 0);
    this.sharpC = { c: off, V: { ...this.V }, W: this.W, H: this.H, dpr: Math.min(2, devicePixelRatio || 1), rot: this.rot || 0 }; this.sharpLK = this.lkey();
  }
}

/* ---------- svg pieces shared by the plan, client view and exports ---------- */
const MONO = "'JetBrains Mono',ui-monospace,monospace";
const CAPS = "'JetBrains Mono',ui-monospace,monospace";
/* pins: a stemmed pill. The foot sits exactly on the spot; the drawing's colours never change with the theme */
const PIN = { ink: '#0B0B0B', off: '#FAF9F6', red: '#E62626', paper: '#F5F4F0' };
const SUBN = '₀₁₂₃₄₅₆₇₈₉';
const subNum = n => String(n).split('').map(d => SUBN[+d]).join('');
/* pins shrink when you're zoomed out, so a busy plan reads as a plan, not a pile of labels (Vic, Dec 24) */
function pinScale(pv) { let f = 1; try { f = pv.target().z || 1; } catch (e) { } const r = (pv.V && pv.V.z || f) / f; return Math.max(.6, Math.min(1, .6 + (r - 1) * .27)); }
function pinSvg(pv, s, o = {}) {
  const x = pv.sx(s.x), y = pv.sy(s.y), isSel = !!o.sel, isBad = o.bad ?? bad(s);
  const many = (s.more || []).length > 0; const c = code(s); const sub = many ? subNum(o.k != null ? o.k + 2 : 1) : '';
  const ic = s.icon && ICONS[s.icon] ? s.icon : ''; const ip = ic ? 20 : 0; const tw = Math.max(30, c.length * 7.3 + (sub ? 6 : 0) + 14 + ip);
  const tc = !isSel && typeof signCol === 'function' ? signCol(s) : '';
  /* flagged signs keep their normal colours and get a small red dot, so they don't shout over the plan (Vic, Dec 21) */
  let fill = isSel ? PIN.ink : (tc || PIN.off), txt = isSel ? PIN.off : tc ? (lightCol(tc) ? '#231f20' : '#ffffff') : PIN.ink, line = PIN.ink, lw = 1;
  let g = `<g class="pin${isBad ? ' bad' : ''}${isSel ? ' sel' : ''}" data-id="${s.id}"${o.k != null ? ` data-k="${o.k}"` : ''} transform="translate(${x.toFixed(1)},${y.toFixed(1)})${PV_ROT ? ` rotate(${-PV_ROT})` : ''} scale(${(o.sc || 1).toFixed(3)})" opacity="${o.dim ? .3 : o.soft ? .22 : 1}" style="cursor:pointer">`;
  if (o.glow != null) { const k = (1 - o.glow) * 1.6 % 1; g += `<circle r="${12 + k * 20}" fill="none" stroke="${PIN.red}" stroke-width="1.5" opacity="${(1 - k) * .9}"/>`; }
  if (o.ring) g += `<circle r="9" fill="none" stroke="${o.ring}" stroke-width="2"/>`;
  const lift = o.hover && !isSel ? 2 : 0;
  /* where the bubble sits from the point: top (default), right, bottom or left (Vic, Dec 21) */
  const pp = s.pp || 'top', bx = pp === 'right' ? 14 + tw / 2 : pp === 'left' ? -14 - tw / 2 : 0, by = pp === 'bottom' ? 50 : pp === 'top' ? 0 : 25;
  g += `<rect x="${-tw / 2 - 6 + bx}" y="${-40 + by}" width="${tw + 12}" height="44" fill="transparent"/>`;
  const sx2 = pp === 'right' ? 14 : pp === 'left' ? -14 : 0, sy2 = pp === 'top' ? -14 - lift : pp === 'bottom' ? 14 - lift : 0;
  g += `<line x1="0" y1="0" x2="${sx2}" y2="${sy2}" stroke="${line}" stroke-width="1"/><circle r="2.5" fill="${line}"/>`;
  g += `<g transform="translate(${bx},${by - lift})">`;
  /* the client's current sign: its own colour, a bold outline and a soft halo (Vic, Dec 22) */
  if (o.hl) g += `<rect x="${-tw / 2 - 9}" y="-45" width="${tw + 18}" height="40" rx="20" fill="${PIN.red}" opacity=".16"/><rect x="${-tw / 2 - 4}" y="-40" width="${tw + 8}" height="30" rx="15" fill="none" stroke="${PIN.red}" stroke-width="2.5"/>`;
  else if (isSel || o.hover) g += `<rect x="${-tw / 2 - 3}" y="-39" width="${tw + 6}" height="28" rx="14" fill="none" stroke="${PIN.red}" stroke-width="1"/>`;
  /* another copy of the selected or hovered sign: a dashed ring (Vic, Dec 22) */
  else if (o.rel) g += `<rect x="${-tw / 2 - 3}" y="-39" width="${tw + 6}" height="28" rx="14" fill="none" stroke="${PIN.red}" stroke-width="1.2" stroke-dasharray="3 2.5"/>`;
  g += `<rect x="${-tw / 2}" y="-36" width="${tw}" height="22" rx="11" fill="${fill}" stroke="${line}" stroke-width="${lw}"/>`;
  /* artwork view: a small green tick badge on signs whose artwork is done (Artworked or Complete) */
  const artB = o.ok || o.art && !o.dim && (s.st === 'Artworked' || s.st === 'Issued' || s.st === 'Complete') ? `<g class="artb" transform="translate(${tw / 2 - 1},-36)"><circle r="7.5" fill="#2e9e5b" stroke="#ffffff" stroke-width="1.5"/><path d="M-3.2 0.2 L-1 2.5 L3.3 -2.3" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>` : '';
  /* the pictogram gets its own round badge beside the code, big enough to read */
  /* the pictogram sits inside the bubble, before the code, big enough to read */
  /* a sign with its own spec gets a small diamond on the bubble's corner */
  if (typeof isOwn === 'function' && isOwn(s)) g += `<path d="M${tw / 2 - 2} -41.5l5 5-5 5-5-5z" fill="${PIN.ink}" stroke="${PIN.off}" stroke-width="1.5"/>`;
  if (isBad) g += `<circle class="flagdot" cx="${-tw / 2 + 3}" cy="-35" r="4.2" fill="${PIN.red}" stroke="${PIN.off}" stroke-width="1.5"/>`;
  if (ic) g += `<g transform="translate(${-tw / 2 + 6},-33) scale(.667)" color="${txt}" fill="${txt}">${ICONS[ic][1]}</g>`;
  g += `<text x="${ip / 2}" y="-21" text-anchor="middle" font-family="${MONO}" font-size="12" letter-spacing=".2" fill="${txt}">${esc(c)}${sub ? `<tspan font-size="9.5" dy="2" opacity=".75">${sub}</tspan>` : ''}</text>`;
  const okB = o.okInk ? `<g transform="translate(${tw / 2 - 1},-36)"><circle r="7.5" fill="#2e9e5b" stroke="#ffffff" stroke-width="1.5"/><path d="M-3.2 0.2 L-1 2.5 L3.3 -2.3" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>` : '';
  /* Daymark's own check, before any client answer: a black tick (Vic, Dec 22) */
  const dmB = o.okDm ? `<g transform="translate(${tw / 2 - 1},-36)"><circle r="7.5" fill="#ffffff" stroke="#0B0B0B" stroke-width="1.5"/><path d="M-3.2 0.2 L-1 2.5 L3.3 -2.3" fill="none" stroke="#0B0B0B" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>` : '';
  const tbcB = o.tbc ? `<g transform="translate(${tw / 2 - 1},-36)"><circle r="7.5" fill="#F2A900" stroke="#ffffff" stroke-width="1.5"/><text y="3.6" text-anchor="middle" font-family="${MONO}" font-size="10" font-weight="700" fill="#0B0B0B">?</text></g>` : '';
  const chgB = o.chg ? `<g transform="translate(${tw / 2 - 1},-36)"><circle r="7.5" fill="${PIN.red}" stroke="#ffffff" stroke-width="1.5"/><text y="3.6" text-anchor="middle" font-family="${MONO}" font-size="10" font-weight="700" fill="#fff">!</text></g>` : '';
  return g + artB + okB + dmB + chgB + tbcB + '</g></g>';
}
const FILLS = [['none', 'None'], ['solid', 'Solid'], ['hatch', 'Hatch'], ['cross', 'Cross'], ['grid', 'Grid'], ['dots', 'Dots']];
function markFill(m) { const pat = m.fill || (m.kind === 'area' && !m.color ? 'hatch' : 'solid'); const a = (m.alpha ?? 30) / 100; const col = m.color || '#231f20'; return { pat, col, a: pat === 'solid' ? (m.color ? a : a * .3) : Math.min(1, a * 1.6) }; }
function patDef(id, pat, col, a) {
  const L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-opacity="${a}" stroke-width="1"/>`;
  if (pat === 'hatch') return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">${L(0, 0, 0, 8)}</pattern>`;
  if (pat === 'cross') return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">${L(0, 0, 0, 8)}${L(0, 0, 8, 0)}</pattern>`;
  if (pat === 'grid') return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="10" height="10">${L(0, 0, 0, 10)}${L(0, 0, 10, 0)}</pattern>`;
  if (pat === 'dots') return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7"><circle cx="3.5" cy="3.5" r="1.25" fill="${col}" fill-opacity="${a}"/></pattern>`;
  return '';
}
function fillAttr(m, defs) { const f = markFill(m); if (f.pat === 'none') return 'fill="transparent"'; if (f.pat === 'solid') return `fill="${f.col}" fill-opacity="${f.a.toFixed(3)}"`; const id = 'pf-' + m.id; defs.push(patDef(id, f.pat, f.col, f.a.toFixed(3))); return `fill="url(#${id})"`; }
function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function segDist(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; const l = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }
// visual centre: the point inside the shape furthest from its edges
function labelPt(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const edge = (x, y) => { let d = Infinity; for (let i = 0; i < pts.length; i++) d = Math.min(d, segDist(x, y, pts[i], pts[(i + 1) % pts.length])); return d; };
  let best = [(x0 + x1) / 2, (y0 + y1) / 2], bd = inPoly(best[0], best[1], pts) ? edge(best[0], best[1]) * 1.15 : -1; const N = 14;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = x0 + (x1 - x0) * i / N, y = y0 + (y1 - y0) * j / N; if (!inPoly(x, y, pts)) continue; const d = edge(x, y); if (d > bd) { bd = d; best = [x, y]; } }
  return best;
}
function roomOf(pv, pts) { const xs = pts.map(p => pv.sx(p[0])), ys = pts.map(p => pv.sy(p[1])); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
function markLabel(X, Y, txt, on, boxed, room) {
  // subtle reference label (Vic): small regular mono caps, quiet ink, no box. Never bigger than its shape on screen.
  let fs = 10; const need = txt.length * .68 * fs; if (room) { const k = Math.min(1, room[0] * .8 / need, room[1] * .5 / (fs + 8)); fs *= k; }
  if (fs < 6) return '';
  return `<text${PV_ROT ? ` transform="rotate(${-PV_ROT} ${X.toFixed(1)} ${Y.toFixed(1)})"` : ''} x="${X.toFixed(1)}" y="${(Y + fs * .36).toFixed(1)}" text-anchor="middle" font-family="'JetBrains Mono',ui-monospace,monospace" font-size="${fs.toFixed(1)}" font-weight="400" letter-spacing=".08em" fill="${on ? 'var(--red)' : '#231f20'}" fill-opacity="${on ? 1 : .62}" stroke="#fff" stroke-opacity=".85" stroke-width="${(fs * .3).toFixed(1)}" stroke-linejoin="round" paint-order="stroke" style="cursor:pointer">${esc(txt)}</text>`;
}
/* zones, notes and drawings can each be hidden from view, like sign types (Vic, Dec 21) */
const mkGroup = m => m.kind === 'zone' ? 'zone' : m.kind === 'note' ? 'note' : 'draw';
let HIDM = new Set(), HIDM_P = null;
function loadHidM() { if (HIDM_P === S.pid) return; HIDM_P = S.pid; try { HIDM = new Set(JSON.parse(localStorage.getItem('wm-hidm-' + S.pid) || '[]')); } catch (e) { HIDM = new Set(); } }
function saveHidM() { try { localStorage.setItem('wm-hidm-' + S.pid, JSON.stringify([...HIDM])); } catch (e) { } }
function toggleHidM(k) { loadHidM(); HIDM.has(k) ? HIDM.delete(k) : HIDM.add(k); saveHidM(); const mk = P.mk && S.marks.get(P.mk); if (mk && HIDM.has(mkGroup(mk))) { P.mk = null; renderInsp(); } renderTree(); renderTb && renderTb(); syncNotesBtn(); P.pv.draw(); }
function syncNotesBtn() { const b = document.getElementById('nton'); if (b) { loadHidM(); b.classList.toggle('on', !HIDM.has('note')); } }
/* a sign or note can cover a stretch: a run along a line, or an area (Vic, Dec 21) */
function spanAnchor(sp) { const Q = sp.pts; if (sp.k === 'area') return labelPt(Q); let L = 0; const seg = []; for (let i = 1; i < Q.length; i++) { const l = Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); seg.push(l); L += l; } let h = L / 2; for (let i = 1; i < Q.length; i++) { if (h <= seg[i - 1] || i === Q.length - 1) { const t = seg[i - 1] ? Math.min(1, h / seg[i - 1]) : 0; return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * t, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * t]; } h -= seg[i - 1]; } return Q[0]; }
/* the point a sign or note shows at: on its run or area when it has one */
const spanAt = o => o && o.span && o.span.pts && o.span.pts.length > 1 ? spanAnchor(o.span) : null;
function spanSvg(pv, sp, col, sel, dim, hit) { const pe = hit ? 'visiblePainted' : 'none'; if (!sp || !sp.pts || sp.pts.length < 2) return ''; const P2 = sp.pts.map(q => [pv.sx(q[0]), pv.sy(q[1])]); const pts = P2.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  /* how strong it shows: sp.a 10-100 (default 100 = the standard look), sp.fill for areas (Vic, Dec 21) */
  const A = (sp.a ?? 100) / 100, op = (dim ? .22 : 1);
  if (sp.k === 'area') { const pat = sp.fill || 'solid', fa = (sel ? .2 : .12) * A * (pat === 'solid' ? 1 : 5); let defs = '', fill = col; if (pat === 'none') fill = 'none'; else if (pat !== 'solid') { const id = 'spp' + Math.random().toString(36).slice(2, 8); defs = `<defs>${patDef(id, pat, col, Math.min(1, fa))}</defs>`; fill = `url(#${id})`; }
    return `${defs}<polygon points="${pts}" fill="${fill}"${pat === 'solid' ? ` fill-opacity="${fa}"` : ''} stroke="${col}" stroke-opacity="${Math.max(.25, A)}" stroke-width="${sel ? 2 : 1.5}" stroke-dasharray="7 4" opacity="${op}" pointer-events="${pe}"/>`; }
  const tick = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * 8, ny = dx / L * 8; return `<line x1="${a[0] + nx}" y1="${a[1] + ny}" x2="${a[0] - nx}" y2="${a[1] - ny}" stroke="${col}" stroke-opacity="${Math.max(.3, A)}" stroke-width="2.5"/>`; };
  return `<g opacity="${op}" pointer-events="${pe}"><polyline points="${pts}" fill="none" stroke="${col}" stroke-opacity="${(sel ? .75 : .5) * A}" stroke-width="${sel ? 7 : 6}" stroke-linejoin="round"/>${tick(P2[0], P2[1])}${tick(P2[P2.length - 1], P2[P2.length - 2])}</g>`; }
function marksSvg(pv, plan, o = {}) { loadHidM();
  let s = ''; const defs = [];
  const P = pts => pts.map(p => pv.sx(p[0]).toFixed(1) + ',' + pv.sy(p[1]).toFixed(1)).join(' ');
  for (const m of S.marks.values()) {
    if (m.level !== plan) continue; /* every layer shows to the client unless set to team only (Vic, Dec 22) */ if (o.clientNotes && m.client === false) continue; if (m.kind === 'note' && o.noNotes && !o.clientNotes) continue; if (m.kind === 'note' && m.span && !(typeof HIDM !== 'undefined' && HIDM.has('note'))) s += spanSvg(pv, m.span, m.color || '#6B6B6B', o.sel === m.id); if (!o.all && typeof HIDM !== 'undefined' && HIDM.has(mkGroup(m)) && o.sel !== m.id) continue; const sel = o.sel === m.id; const stroke = sel ? 'var(--red)' : 'var(--ink)'; const dim = o.dim && o.dim(m) ? .25 : 1;
    if (m.kind === 'zone' && (m.rect || m.pts)) { if (o.noZones) continue; const pts = m.pts || [[m.rect[0], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1]], [m.rect[0] + m.rect[2], m.rect[1] + m.rect[3]], [m.rect[0], m.rect[1] + m.rect[3]]]; const on = o.zoneOn === m.id || sel; const c = labelPt(pts); s += `<g data-mk="${m.id}" opacity="${dim}">${m.shade ? `<polygon points="${P(pts)}" ${fillAttr(m, defs)} pointer-events="none"/>` : ''}<polygon points="${P(pts)}" fill="transparent" stroke="${on ? 'var(--red)' : m.color || 'var(--ink)'}" stroke-width="${on ? 1.5 : m.color ? 1.5 : 1}" stroke-dasharray="6 4" pointer-events="stroke"/>${markLabel(pv.sx(c[0]), pv.sy(c[1]), (m.name || 'Zone').toUpperCase(), on, true, roomOf(pv, pts))}</g>`; }
    else if (m.kind === 'area' && m.pts) { const c = labelPt(m.pts); s += `<g data-mk="${m.id}" opacity="${dim}"><polygon points="${P(m.pts)}" ${fillAttr(m, defs)} stroke="${sel ? 'var(--red)' : m.color || stroke}" stroke-width="${m.line ? (sel ? 2.5 : 2) : sel ? 2 : 1.2}"${m.line && m.dash ? ' stroke-dasharray="8 5"' : ''}/>${m.name ? markLabel(pv.sx(c[0]), pv.sy(c[1]), m.name.toUpperCase(), sel, false, roomOf(pv, m.pts)) : ''}</g>`; }
    else if (m.kind === 'line' && m.pts) s += `<g data-mk="${m.id}" opacity="${dim}"><polyline points="${P(m.pts)}" fill="none" stroke="transparent" stroke-width="12"/><polyline points="${P(m.pts)}" fill="none" stroke="${sel ? stroke : m.color || stroke}" stroke-width="2" stroke-dasharray="${m.dash ? '7 5' : ''}"/></g>`;
    else if (m.kind === 'note' && m.pt) { const ap = spanAt(m) || m.pt; const X = pv.sx(ap[0]), Y = pv.sy(ap[1]); const t = String(m.text || 'Note'); const nc = m.color || '', box = m.nbox || (nc ? 'fill' : 'line'), na = (m.alpha ?? 100) / 100, stroke = sel ? 'var(--red)' : (nc || 'var(--rule)'), nfill = box === 'fill' ? (nc || 'var(--ink)') : box === 'line' ? 'var(--panel)' : 'none', ntext = box === 'fill' && na > .45 ? (lightCol(nc || '#0B0B0B') ? '#231f20' : '#fff') : nc || (sel ? 'var(--ink)' : 'var(--mid)');
      /* notes sit back: smaller than signs, and they shrink as you zoom out */
      if (pv._nkV !== pv.V.z) { pv._nkV = pv.V.z; let fz = 1; try { fz = pv.target().z || 1; } catch (x) { } pv._nk = Math.max(.6, Math.min(.85, Math.sqrt(pv.V.z / fz) * .75)); }
      const K = (sel ? Math.max(pv._nk, .85) : pv._nk) * (m.nsz || 1), fs = 12 * K, lh = 15 * K, pad = 7 * K, off = m.nanc === 'c' ? 0 : 8 * K;
      let lines, w, h; if (m.nw) { /* a size the person set by dragging the corner (Vic, Dec 21) */ const cpl = Math.max(4, Math.floor((m.nw - 14) / 6.6)), all = wrapText(t, cpl), max = Math.max(1, Math.floor((m.nh - 9.8) / 15)); lines = all.slice(0, max); if (all.length > max) lines[max - 1] = lines[max - 1].replace(/.?$/, '…'); w = m.nw * K; h = m.nh * K; }
      else { lines = wrapText(t, 28).slice(0, sel ? 4 : 2); if (!sel && wrapText(t, 28).length > 2) lines[1] = lines[1].replace(/.?$/, '…'); w = Math.max(...lines.map(l => l.length)) * 6.6 * K + pad * 2; h = lines.length * lh + pad * 1.4; }
      const an = m.nanc || 'tr', L = an[1] === 'l', B = an[0] === 'b', C = an === 'c'; const bx = C ? X - w / 2 : L ? X - off - w : X + off, by = C ? Y - h / 2 : B ? Y + off : Y - off - h, ex = C ? X : L ? X - off : X + off, ey = C ? Y : B ? Y + off : Y - off;
      s += `<g data-mk="${m.id}" opacity="${sel ? dim : dim * .9}" style="cursor:pointer"${PV_ROT ? ` transform="rotate(${-PV_ROT} ${X} ${Y})"` : ''}>${C ? '' : `<circle cx="${X}" cy="${Y}" r="${2.5 * K}" fill="${sel ? 'var(--red)' : nc || 'var(--mid)'}"/><line x1="${X}" y1="${Y}" x2="${ex}" y2="${ey}" stroke="${stroke}"/>`}<rect x="${bx}" y="${by}" width="${w}" height="${h}" fill="${box === 'none' ? 'transparent' : nfill}"${box === 'fill' ? ` fill-opacity="${na}"` : ''} stroke="${box === 'none' && !sel ? 'none' : stroke}"/>${lines.map((l, k) => `<text x="${bx + pad}" y="${by + pad * .7 + lh * .8 + k * lh}" font-size="${fs.toFixed(1)}" fill="${ntext}" font-family="'Suisse Intl',Inter,sans-serif">${esc(l)}</text>`).join('')}${sel ? (() => { const hx = C ? bx + w : L ? bx : bx + w, hy = C ? by + h : B ? by + h : by; return `<rect data-nrs="${m.id}" data-k="${K}" data-fx="${C ? X : L ? bx + w : bx}" data-fy="${C ? Y : B ? by : by + h}" data-c="${C ? 1 : 0}" x="${hx - 5}" y="${hy - 5}" width="10" height="10" fill="#fff" stroke="var(--red)" stroke-width="1.5" style="cursor:${(L ? !B : B) ? 'nesw' : 'nwse'}-resize"/>`; })() : ''}</g>`; }
  }
  return (defs.length ? `<defs>${defs.join('')}</defs>` : '') + s;
}
function lightCol(c) { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150; }
function wrapText(t, n) { const out = []; let cur = ''; for (const w of String(t).split(/\s+/)) { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) out.push(cur); return out.length ? out : ['']; }
