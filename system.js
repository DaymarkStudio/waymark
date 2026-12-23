/* Stage 2: System. Sign types, their parts, subtypes and fabrication specs */
const SYS = { sel: null, edit: null, zf: '' };
const PART_NAMES = ['Base', 'Text', 'Graphic', 'Returns', 'Pictograms and arrows', 'Fabricated letters', 'Frame or tray', 'Backer', 'Light box', 'Logo'];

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
const altDiffs = (t, a) => altFields(t).filter(f => altGet(a, f.key)).map(f => f.label.replace(' (mm)', '') + ' ' + altGet(a, f.key) + (/\(mm\)/.test(f.label) ? ' mm' : '')).concat((a.specs || []).filter(c => c.label || c.value).map(c => (c.label || 'Spec') + ': ' + (c.value || '')));
function relabel(t, L) {
  const old = t.letter; put('types', { ...t, letter: L });
  for (const s of liveSigns()) if (s.t === old) put('signs', { ...s, t: L, hist: hist(s, 'Type letter changed: was ' + old + s.n) });
  toast(old + ' signs are now ' + L + ' signs. Numbers stay the same.'); renderSystem();
}
