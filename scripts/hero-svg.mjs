// Generates the static parts of the hero painting from the same seeded scene
// as assets/hero-painting.js, and writes them into index.html between markers:
//   <!-- hero:fallback -->…<!-- /hero:fallback -->   watercolour study (no-JS / before paint)
//   <!-- hero:overlay -->…<!-- /hero:overlay -->     crisp outlines, swath, route, marker
//   <!-- hero:labels -->…<!-- /hero:labels -->       HTML route labels (stay ≥12px at any size)
//   <!-- hero:glints -->…<!-- /hero:glints -->       glints on the water (compositor-only animation)
//   <!-- hero:keys -->…<!-- /hero:keys -->           land-cover key and NDVI inset (inserted once if missing)
// It also paints the small "sun over water" studies used across the site as cached files,
// with the hero's brush (broken, tapered strokes), and points the vignette markers at them:
//   assets/vignettes/dawn.svg     homepage journal cover = the article's heading painting
//   assets/vignettes/evening.svg  homepage contact band
//   assets/vignettes/dusk.svg     article closing band
// Dev helper only (not part of the build): node scripts/hero-svg.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
vm.runInThisContext(readFileSync(new URL('assets/hero-painting.js', root), 'utf8'));
const HP = globalThis.HeroPainting;
const S = HP.build();
const { W, H, HZ, P, MODES, mix, rgb, fog, lightAt, prng, inPoly, clamp } = HP;
const M = MODES.land;

const n = (v) => (Math.round(v * 10) / 10).toString();
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const pts = (arr) => arr.map((p) => `${n(p[0])} ${n(p[1])}`).join(' ');
const pathOf = (arr, close = true) => 'M' + arr.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + (close ? 'Z' : '');
const ipath = (arr, close = true) => 'M' + arr.map((p) => `${Math.round(p[0])} ${Math.round(p[1])}`).join('L') + (close ? 'Z' : '');


// Dashes grouped by colour (one <g stroke>), then by width / opacity bucket (one <path> each).
// Within a path the dashes are sorted and written with relative moves ("m dx dy h len").
const fmtA = (a) => (a >= 1 ? '1' : String(+a.toFixed(2)).replace(/^0/, ''));
const wBucket = (w) => +Math.pow(1.4, Math.round(Math.log(Math.max(1, w)) / Math.log(1.4))).toFixed(1);
function dashGroup(list) {
  const byColour = new Map();
  for (const d of list) {
    if (!byColour.has(d.c)) byColour.set(d.c, new Map());
    const groups = byColour.get(d.c);
    const key = `${wBucket(d.w)}|${fmtA(Math.max(0.2, Math.round(d.a * 3.4) / 3.4))}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ x: Math.round(d.x), y: Math.round(d.y * 2) / 2, len: Math.max(1, Math.round(d.len)) });
  }
  let out = '';
  for (const [c, groups] of byColour) {
    out += `<g stroke="${c}">`;
    for (const [k, segs] of groups) {
      const [w, a] = k.split('|');
      segs.sort((p, q) => p.y - q.y || p.x - q.x);
      let d = '', cx = 0, cy = 0;
      segs.forEach((g, i) => {
        d += i === 0 ? `M${g.x} ${g.y}` : `m${g.x - cx} ${+(g.y - cy).toFixed(1)}`;
        d += `h${g.len}`;
        cx = g.x + g.len; cy = g.y;
      });
      out += `<path d="${d}" stroke-width="${w}"${a === '1' ? '' : ` opacity="${a}"`}/>`;
    }
    out += '</g>';
  }
  return out;
}

/* ---------- fallback: a calm watercolour study of the dawn light ---------- */
function fallback() {
  const out = [];
  const haze = rgb(M.haze);
  const sky = M.sky.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  out.push(`<defs>
<linearGradient id="fb-sky" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
<radialGradient id="fb-halo" cx="${M.sun.x}" cy="${M.sun.y}" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${M.halo}" stop-opacity="${M.haloAmt}"/><stop offset=".3" stop-color="${M.halo}" stop-opacity="${(M.haloAmt * 0.42).toFixed(2)}"/><stop offset="1" stop-color="${M.halo}" stop-opacity="0"/></radialGradient>
<linearGradient id="fb-water" x1="0" y1="${HZ + 6}" x2="0" y2="${HZ + 86}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${M.water[0]}"/><stop offset="1" stop-color="${M.water[1]}"/></linearGradient>
<linearGradient id="fb-river" x1="0" y1="${H}" x2="0" y2="${HZ + 60}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${M.river[0]}"/><stop offset="1" stop-color="${M.river[1]}"/></linearGradient>
<linearGradient id="fb-mist" x1="0" y1="${HZ - 30}" x2="0" y2="${HZ + 160}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${M.haze}" stop-opacity="0"/><stop offset=".2" stop-color="${M.haze}" stop-opacity=".38"/><stop offset=".5" stop-color="${M.haze}" stop-opacity=".12"/><stop offset="1" stop-color="${M.haze}" stop-opacity="0"/></linearGradient>
<radialGradient id="fb-vignette" cx="300" cy="320" r="512" gradientUnits="userSpaceOnUse"><stop offset=".42" stop-color="#565684" stop-opacity="0"/><stop offset="1" stop-color="#565684" stop-opacity=".24"/></radialGradient>
<pattern id="fb-ripples" width="44" height="7" patternUnits="userSpaceOnUse"><path d="M3 2h12M24 5.5h8M37 2.5h5" stroke="#d7c3c8" stroke-width="1.3" stroke-linecap="round" opacity=".55"/></pattern>
<pattern id="trees" width="15" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-9)"><path d="M1 5q3-3 7-1M9 9q3-2 5 0M7 2q2-1 4 0" stroke="#7f9479" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".55"/><path d="M8 7.5q3-2.5 6-1M2 8q2-2 4-1" stroke="#2f4049" stroke-width="3" fill="none" opacity=".45"/><path d="M9 1.6h2.4" stroke="#c7b48c" stroke-width="2" stroke-linecap="round" opacity=".55"/></pattern>
<pattern id="field-lines" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-62)"><path d="M0 0v7" stroke="#fff6ea" stroke-width="1.1" opacity=".22"/></pattern>
<clipPath id="map-clip"><rect width="600" height="640"/></clipPath>
<filter id="fb-rough" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".035 .08" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="8"/></filter>
</defs>`);
  out.push('<g class="fallback" clip-path="url(#map-clip)">');
  out.push(`<rect width="${W}" height="${HZ + 16}" fill="url(#fb-sky)"/><rect width="${W}" height="${HZ + 16}" fill="url(#fb-halo)"/>`);
  // a few broad sky strokes
  const r = prng(5);
  const skyStrokes = [];
  for (let i = 0; i < 18; i++) {
    const y = 12 + r() * (HZ - 20), x = r() * 600, len = 60 + r() * 140;
    const c = mix(rgb(M.skyAccents[(r() * M.skyAccents.length) | 0]), rgb('#ffffff'), 0.1);
    skyStrokes.push(`<path d="M${n(x - len / 2)} ${n(y)}q${n(len / 2)} ${n(-2 - r() * 3)} ${n(len)} 0" stroke="${hex(c)}" stroke-width="${n(3 + r() * 6)}" opacity="${(0.18 + r() * 0.22).toFixed(2)}"/>`);
  }
  out.push(`<g fill="none" stroke-linecap="round">${skyStrokes.join('')}</g>`);
  out.push(`<circle cx="${M.sun.x}" cy="${M.sun.y}" r="${M.sun.r * 1.5}" fill="${M.sun.color}" opacity=".16"/><circle cx="${M.sun.x}" cy="${M.sun.y}" r="${M.sun.r}" fill="${M.sun.color}"/>`);
  // far shore
  const far = [];
  for (let x = -10; x <= 610; x += 20) far.push([x, HZ + 2 - 4 * Math.sin(x / 70) - 2.5 * Math.sin(x / 23 + 1)]);
  out.push(`<path d="M-10 ${HZ + 14}${far.map((p) => `L${n(p[0])} ${n(p[1])}`).join('')}L610 ${HZ + 14}Z" fill="${M.farShore}" opacity=".75"/>`);
  // land base
  out.push(`<rect y="${HZ + 40}" width="${W}" height="${H - HZ - 40}" fill="${hex(mix(rgb(M.base), haze, 0.25))}"/>`);
  // parcels
  const q = (c) => hex(c.map((v) => Math.round(v / 6) * 6));
  const byColour = new Map();
  S.parcels.forEach((p) => {
    const bc = rgb(M.classes[p.cls]);
    const cx = (p.s[0][0] + p.s[2][0]) / 2, cy = (p.s[0][1] + p.s[2][1]) / 2;
    const c = q(mix(lightAt(M, cx, cy, mix(bc, rgb(M.base), 0.12), 0.9), haze, fog(M, p.z)));
    if (!byColour.has(c)) byColour.set(c, []);
    byColour.get(c).push(ipath(p.s));
  });
  out.push(`<g filter="url(#fb-rough)">${[...byColour].map(([c, d]) => `<path d="${d.join('')}" fill="${c}"/>`).join('')}</g>`);
  // woods
  out.push(`<rect y="${HZ + 30}" width="${W}" height="${H - HZ - 30}" fill="url(#field-lines)"/>`);
  // woods: a green-slate mass with a dabbed canopy texture, roughened like the parcels
  out.push(`<g filter="url(#fb-rough)">${S.woods.map((wd) => { const d = ipath(wd.outline); return `<path d="${d}" fill="${hex(mix(mix(rgb(M.dark), rgb(M.leaf), 0.45), haze, fog(M, wd.c[1]) * 0.85))}"/><path d="${d}" fill="url(#trees)" opacity="${(0.95 - fog(M, wd.c[1]) * 0.7).toFixed(2)}"/>`; }).join('')}</g>`);
  // road
  out.push(`<path d="${ipath(S.road.map((g) => P(g[0], g[1])).filter((p, i) => i % 2 === 0), false)}" fill="none" stroke="${hex(mix(rgb(M.road), haze, 0.3))}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`);
  // river
  out.push(`<path d="${ipath(S.riverPoly.filter((p, i) => i % 2 === 0))}" fill="url(#fb-river)"/>`);
  // estuary + ripples + glitter
  const shore = S.shore.filter((p, i) => p[0] > -40 && p[0] < 640 && i % 3 === 0);
  const estuary = `M-10 ${HZ + 7}L610 ${HZ + 7}L610 ${Math.round(S.shoreY(600))}` + shore.slice().reverse().map((p) => `L${Math.round(p[0])} ${n(p[1])}`).join('') + `L-10 ${Math.round(S.shoreY(0))}Z`;
  out.push(`<path d="${estuary}" fill="url(#fb-water)"/><path d="${estuary}" fill="url(#fb-ripples)"/>`);
  const gl = [];
  const rg = prng(9);
  for (let y = HZ + 9; y < HZ + 70; y += 3.2) {
    const near = (y - HZ) / 70;
    const x = M.sun.x + (rg() - 0.5) * (8 + near * 30), len = 5 + rg() * (8 + near * 12);
    gl.push({ x: x - len / 2, y, len, c: M.glitter[(rg() * 3) | 0], w: 1.4 + rg() * 1.6, a: 0.65 + rg() * 0.35 });
  }
  out.push(`<g fill="none" stroke-linecap="round">${dashGroup(gl)}</g>`);
  // trees (riparian, lone and a share of the hedges): two or three broken dabs each,
  // a violet shade side and a warm lit side, never a single round blob
  const tr = prng(3);
  const treeGroups = new Map();
  const addDab = (key, seg) => { if (!treeGroups.has(key)) treeGroups.set(key, []); treeGroups.get(key).push(seg); };
  const qc = (c) => hex(c.map((v) => Math.round(v / 10) * 10));
  S.trees.filter((t) => (t[3] === 'river' && tr() < 0.42 && t[1] < 4.5) || t[3] === 'lone').forEach((t) => {
    const p = P(t[0], t[1]), rad = Math.max(0.8, t[2] * 300 / t[1] * 1.05);
    const f = Math.round(fog(M, t[1]) * 4) / 4;
    const x = p[0], y = p[1] - rad * 0.6;
    const dabs = [[-0.28, 0.12, 1.5, mix(mix(rgb(M.dark), rgb(M.shade), 0.35), haze, f), '.8', 0.95],
      [0.12, -0.12, 1.3, mix(mix(rgb(M.dark), rgb(M.leaf), 0.35 + tr() * 0.35), haze, f), '.85', 0.95],
      [0.34, -0.28, 0.8, mix(mix(rgb(M.leaf), rgb(M.leafLight), 0.55), haze, f), '.7', 0.55]];
    dabs.forEach(([ox, oy, len, c, a, wk], i) => {
      const ang = (tr() - 0.5) * 1.2 + (i === 2 ? -0.6 : 0), L = rad * len * (0.8 + tr() * 0.4);
      const cx = x + ox * rad * 1.6, cy = y + oy * rad * 1.6;
      const dx = Math.cos(ang) * L / 2, dy = Math.sin(ang) * L / 2;
      addDab(`${qc(c)}|${Math.max(1, Math.round(rad * wk * 2) / 2)}|${a}`, [Math.round(cx - dx), Math.round(cy - dy), Math.round(dx * 2) || 1, Math.round(dy * 2)]);
    });
  });
  out.push(`<g fill="none" stroke-linecap="round">${[...treeGroups].map(([key, segs]) => {
    const [c, w, a] = key.split('|');
    segs.sort((u, v) => u[1] - v[1] || u[0] - v[0]);
    let d = '', px = 0, py = 0;
    segs.forEach((g, i) => { d += (i ? `m${nums([g[0] - px, g[1] - py])}` : `M${nums([g[0], g[1]])}`) + `l${nums([g[2], g[3]])}`; px = g[0] + g[2]; py = g[1] + g[3]; });
    return `<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${a}"/>`;
  }).join('')}</g>`);
  out.push(`<rect y="${HZ - 30}" width="${W}" height="190" fill="url(#fb-mist)"/><rect width="${W}" height="${H}" fill="url(#fb-vignette)"/>`);
  out.push('</g>');
  return out.join('\n');
}

/* ---------- overlay: what each perspective adds, drawn crisp ---------- */
function overlay() {
  const o = [];
  const sw = S.swath;
  const lineAt = (d, z0, z1) => {
    // point on the band line at depth z: o + n*d + d*t, with z = o.z + n.z*d + d.z*t
    const at = (z) => { const t = (z - sw.o[1] - sw.n[1] * d) / sw.d[1]; return [sw.o[0] + sw.n[0] * d + sw.d[0] * t, z]; };
    return [P(...at(z0)), P(...at(z1))];
  };
  const zFar = 6.05, zNear = 0.94;
  const edges = [-sw.half, -sw.half / 3, sw.half / 3, sw.half].map((d) => lineAt(d, zNear, zFar));
  const sat = [148, 74];

  // land-cover perspective: segmentation outlines over the middle distance (the near parcels
  // are too large to outline, the far ones too small), cut away where the river and woods lie
  const outline = new Map();
  const addOutline = (a, d) => { if (!outline.has(a)) outline.set(a, []); outline.get(a).push(d); };
  S.parcels.forEach((p) => {
    if (p.z < 1.3 || p.z > 3.8) return;
    addOutline(p.z < 1.9 ? '.5' : p.z < 2.7 ? '.38' : '.24', ipath(p.s));
  });
  const woodsNear = S.woods.filter((wd) => wd.c[1] < 4);
  const woods = woodsNear.map((wd) => ipath(wd.outline.filter((q, i) => i % 2 === 0))).join('');
  const river = ipath(S.riverPoly.filter((q, i) => i % 2 === 0));
  o.push(`<clipPath id="ov-cut"><path clip-rule="evenodd" d="M0 0H600V640H0Z${river}${woods}"/></clipPath>`);
  o.push('<g class="ov ov-land" fill="none" stroke="#fff7ec" stroke-linejoin="round">');
  o.push(`<g clip-path="url(#ov-cut)">${[...outline].map(([a, d]) => `<path d="${d.join('')}" stroke-width="1" vector-effect="non-scaling-stroke" opacity="${a}"/>`).join('')}</g>`);
  o.push(`<path d="${woods}" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".42"/>`);
  o.push(`<path d="${ipath(S.river.left.filter((q, i) => i % 2 === 0 && q[1] > HZ + 70), false)}${ipath(S.river.right.filter((q, i) => i % 2 === 0 && q[1] > HZ + 70), false)}" stroke="#e8eef6" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".5"/>`);
  o.push('</g>');

  // satellite perspective
  o.push('<g class="ov ov-satellite">');
  o.push(`<path d="M${n(sat[0])} ${n(sat[1])}L${n(edges[0][1][0])} ${n(edges[0][1][1])}L${n(edges[3][1][0])} ${n(edges[3][1][1])}Z" fill="#fff8ec" opacity=".14"/>`);
  o.push(`<path d="M${n(sat[0])} ${n(sat[1])}L${n(edges[0][1][0])} ${n(edges[0][1][1])}M${n(sat[0])} ${n(sat[1])}L${n(edges[3][1][0])} ${n(edges[3][1][1])}" stroke="#fff8ec" stroke-width="1" opacity=".75" fill="none"/>`);
  o.push(`<path d="M-12 118Q150 52 330 22" stroke="#1d2833" stroke-width="1" stroke-dasharray="2 5" stroke-linecap="round" fill="none" opacity=".45"/>`);
  o.push(`<g fill="none" stroke="#fff8ec" stroke-linecap="round"><path d="M${pts(edges[0])}M${pts(edges[3])}" stroke-width="1.6" stroke-dasharray="6 5"/><path d="M${pts(edges[1])}M${pts(edges[2])}" stroke-width="1" stroke-dasharray="1 5" opacity=".9"/></g>`);
  // scan lines across the swath
  const scans = [1.08, 1.3, 1.6, 2.0, 2.55, 3.3, 4.4].map((z) => {
    const l = lineAt(-sw.half, z, z)[0], r = lineAt(sw.half, z, z)[0];
    return `M${n(l[0])} ${n(l[1])}L${n(r[0])} ${n(r[1])}`;
  });
  o.push(`<path id="grid" d="${scans.join('')}" stroke="#fff8ec" stroke-width=".8" opacity=".32" fill="none"/>`);
  // footprint tile around a parcel in the middle strip (the canvas turns its paint into pixels)
  const tile = S.tile;
  if (tile) o.push(`<path d="${pathOf(tile.s)}" fill="none" stroke="#fff8ec" stroke-width="3.4" stroke-linejoin="round" opacity=".55"/><path d="${pathOf(tile.s)}" fill="none" stroke="#c2461e" stroke-width="1.8" stroke-dasharray="5 4" stroke-linejoin="round"/>`);
  // the satellite
  o.push(`<g transform="translate(${sat[0]} ${sat[1]}) rotate(-20)"><rect x="-17" y="-3" width="11" height="6" rx="1" fill="#1d2833"/><rect x="6" y="-3" width="11" height="6" rx="1" fill="#1d2833"/><path d="M-6 0h12" stroke="#1d2833" stroke-width="1.2"/><rect x="-4" y="-4.5" width="8" height="9" rx="1.5" fill="#fff8ec" stroke="#1d2833" stroke-width="1.4"/><circle r="2" fill="#e8572a"/></g>`);
  // season chips at the near end of each strip
  const seasons = MODES.satellite.seasons;
  [0, 1, 2].forEach((i) => {
    const d = -sw.half + (i + 0.5) * (sw.half * 2 / 3);
    const p = lineAt(d, 1.02, 1.02)[0];
    o.push(`<rect x="${n(p[0] - 7)}" y="${n(p[1] - 7)}" width="14" height="14" rx="3" fill="${seasons[i].wheat}" stroke="#fff8ec" stroke-width="2"/>`);
  });
  o.push('</g>');

  // agents perspective: a route of lit steps at dusk
  const R = S.route;
  let d = `M${R[0].x} ${R[0].y}`;
  for (let i = 0; i < R.length - 1; i++) {
    const p0 = R[Math.max(i - 1, 0)], p1 = R[i], p2 = R[i + 1], p3 = R[Math.min(i + 2, R.length - 1)];
    const c1 = [p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6], c2 = [p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6];
    d += `C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${p2.x} ${p2.y}`;
  }
  o.push('<g class="ov ov-agents">');
  o.push(`<path d="${d}" fill="none" stroke="#ffe7cf" stroke-width="7" stroke-linecap="round" opacity=".28"/>`);
  o.push(`<path class="route-line" d="${d}" fill="none" stroke="#ffd9b5" stroke-width="2.4" stroke-dasharray="7 6" stroke-linecap="round"/>`);
  R.forEach((p) => {
    o.push(`<g transform="translate(${p.x} ${p.y})"><circle class="lantern-halo" r="17" fill="#ffc796" opacity=".32"/><circle r="8.5" fill="#fff6ec" stroke="#e8572a" stroke-width="2.6"/><circle r="3" fill="#c2461e"/></g>`);
  });
  o.push('</g>');

  // land-cover marker (land and satellite)
  const mk = S.marker;
  o.push(`<g class="ov-marker" transform="translate(${mk.x} ${mk.y})"><circle r="10" fill="#fff6ec" opacity=".9"/><circle r="10" fill="none" stroke="#e8572a" stroke-width="2.6"/><circle r="3.4" fill="#c2461e"/></g>`);

  // frame: corner ticks and a north arrow drawn as paths
  o.push(`<g class="ov-frame" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M18 34V18h16M582 34V18h-16M18 606v16h16M582 606v16h-16"/></g>`);
  o.push(`<g class="ov-north" transform="translate(560 54)" fill="currentColor"><path d="M0-17 6 4 0 0-6 4Z"/><text y="22" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="12.5" font-weight="600">N</text></g>`);
  return o.join('\n');
}

/* ---------- keys: what the colours mean (land) and how the season runs (satellite) ---------- */
function keys() {
  const c = M.classes;
  const sat = MODES.satellite.seasons;
  const sw = (bg) => `<i style="background:${bg}"></i>`;
  const land = [
    ['Crops', `linear-gradient(135deg,${c.wheat} 0 46%,${c.soil} 54%)`],
    ['Meadow', c.meadow],
    ['Woodland', hex(mix(mix(rgb(M.dark), rgb(M.leaf), 0.45), rgb(M.shade), 0.15))],
    ['Water', hex(mix(rgb(M.river[0]), rgb(M.water[0]), 0.4))],
  ].map(([label, bg]) => `<span>${sw(bg)}${label}</span>`).join('');
  // an illustrative NDVI season: greening in spring, peak in early summer, falling as crops
  // ripen and are harvested; the three dots are the swath's three acquisitions
  const curve = 'M4 41C22 40 32 13 56 9S88 10 104 22 136 40 156 40';
  const dot = (x, y, colr) => `<circle cx="${x}" cy="${y}" r="5" fill="${colr}"/>`;
  const ndvi = `<svg class="ndvi" viewBox="0 0 160 46" focusable="false"><path class="ndvi-area" d="${curve}V45H4Z"/><path class="ndvi-line" d="${curve}"/>${dot(28, 26, sat[0].wheat)}${dot(91, 13, sat[1].wheat)}${dot(139, 38.4, sat[2].wheat)}</svg>`;
  return `<div class="map-key key-land">${land}</div>`
    + `<div class="map-key key-satellite"><span class="key-title">NDVI</span>${ndvi}<span class="months"><span>Apr</span><span>Jun</span><span>Aug</span><span>Oct</span></span></div>`;
}

/* ---------- vignettes: small "sun over water" paintings, saved as cached SVG files ---------- */

// Seeded value noise (two octaves), for the large-scale bands of reflected light.
function noise2(seed) {
  const r = prng(seed);
  const perm = new Uint8Array(512), val = new Float32Array(256);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) val[i] = r();
  const sm = (t) => t * t * (3 - 2 * t);
  const one = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi), X = xi & 255, Y = yi & 255;
    const a = val[perm[X + perm[Y]]], b = val[perm[X + 1 + perm[Y]]], c = val[perm[X + perm[Y + 1]]], d = val[perm[X + 1 + perm[Y + 1]]];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
  return (x, y) => one(x, y) * 0.62 + one(x * 2.3 + 31.7, y * 2.3 + 11.3) * 0.38;
}

// numbers joined compactly: no space before a minus sign
const nums = (list) => list.reduce((s, v, i) => s + (i && v >= 0 ? ' ' : '') + v, '');

// A pen that records brush marks and writes them as SVG paths. At the end the colours are
// reduced to a small palette (k-means), and marks of the same colour, width, cap and opacity
// share one <path>; layers keep the painting order (washes, body, accents).
// Coordinates are integers in units of 1/k.
function makePen(k, paletteSize = 44) {
  const layers = [];
  let marks;
  const q = (v) => Math.round(v * k);
  const C = (c) => (typeof c === 'string' ? rgb(c) : c);
  const ALPHA = [0.08, 0.14, 0.22, 0.32, 0.45, 0.6, 0.78, 0.95];
  const alpha = (a) => ALPHA.reduce((best, v) => (Math.abs(v - a) < Math.abs(best - a) ? v : best), 1);
  const width = (w) => { const v = w * k; if (v < 1.75) return Math.max(0.5, Math.round(v * 2) / 2); return +Math.pow(1.35, Math.round(Math.log(v) / Math.log(1.35))).toFixed(1); };
  const pen = {
    q,
    layer() { marks = []; layers.push(marks); },
    raw(svg) { marks.push({ raw: svg }); },
    // a loaded stroke of constant width with a slight bow (the hero's stroke())
    stroke(x, y, ang, len, w, c, a, cap = 'round', bow = 0.1) {
      if (a < 0.04 || len <= 0 || w <= 0) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const x0 = q(x - ca * len / 2), y0 = q(y - sa * len / 2), x1 = q(x + ca * len / 2), y1 = q(y + sa * len / 2);
      const cx = q(x + sa * len * bow), cy = q(y - ca * len * bow);
      marks.push({ t: 's', c: C(c), a: alpha(a), w: width(w), cap, v: [x0, y0, cx - x0, cy - y0, x1 - x0, y1 - y0], end: [x1, y1] });
    },
    // a willow-leaf mark, pointed at both ends, bent a little
    leaf(x, y, ang, len, w, c, a, bend = 0) {
      if (a < 0.04 || len <= 0 || w <= 0) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const x0 = q(x - ca * len / 2), y0 = q(y - sa * len / 2), x1 = q(x + ca * len / 2), y1 = q(y + sa * len / 2);
      const nx = -sa * w, ny = ca * w, bx = -sa * bend, by = ca * bend;
      const c1x = q(x + nx + bx), c1y = q(y + ny + by), c2x = q(x - nx + bx), c2y = q(y - ny + by);
      marks.push({ t: 'f', c: C(c), a: alpha(a), d: [x0, y0], v: `q${nums([c1x - x0, c1y - y0, x1 - x0, y1 - y0])}q${nums([c2x - x1, c2y - y1, x0 - x1, y0 - y1])}z` });
    },
    // a loaded mark that lands round and lifts off to a point
    lens(x, y, ang, len, w, c, a, bend = 0) {
      if (a < 0.04 || len <= 0 || w <= 0) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const x0 = x - ca * len * 0.5, y0 = y - sa * len * 0.5;
      const ax = x0 + ca * len * 0.08, ay = y0 + sa * len * 0.08, bx = x0 + ca * len * 0.62, by = y0 + sa * len * 0.62;
      const hh = w * 0.7, nx = -sa * hh, ny = ca * hh, ox = -sa * bend, oy = ca * bend;
      const v = [x0, y0, ax + nx + ox, ay + ny + oy, bx + nx + ox, by + ny + oy, x + ca * len * 0.5, y + sa * len * 0.5, bx - nx + ox, by - ny + oy, ax - nx + ox, ay - ny + oy].map(q);
      marks.push({ t: 'f', c: C(c), a: alpha(a), d: [v[0], v[1]], v: 'c' + nums([v[2] - v[0], v[3] - v[1], v[4] - v[0], v[5] - v[1], v[6] - v[0], v[7] - v[1]])
        + 'c' + nums([v[8] - v[6], v[9] - v[7], v[10] - v[6], v[11] - v[7], v[0] - v[6], v[1] - v[7]]) + 'z' });
    },
    emit() {
      // palette: k-means on every mark's colour, seeded with an even spread
      const all = layers.flat().filter((m) => !m.raw);
      let pal = all.filter((m, i) => i % Math.max(1, Math.floor(all.length / paletteSize)) === 0).slice(0, paletteSize).map((m) => m.c.slice());
      const nearest = (c) => { let bi = 0, bd = 1e9; pal.forEach((p, i) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 * 1.3 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
      for (let it = 0; it < 8; it++) {
        const acc = pal.map(() => [0, 0, 0, 0]);
        for (const m of all) { const i = nearest(m.c); acc[i][0] += m.c[0]; acc[i][1] += m.c[1]; acc[i][2] += m.c[2]; acc[i][3]++; }
        pal = pal.map((p, i) => (acc[i][3] ? [acc[i][0] / acc[i][3], acc[i][1] / acc[i][3], acc[i][2] / acc[i][3]] : p));
      }
      const hexes = pal.map((p) => hex(p));
      const used = { s: new Set(), f: new Set(), w: new Map(), o: new Map() };
      const cls = (map, v, prefix) => { if (!map.has(v)) map.set(v, prefix + map.size.toString(36)); return map.get(v); };
      let out = '';
      for (const list of layers) {
        const groups = new Map();
        for (const m of list) {
          if (m.raw) { groups.set(Symbol('raw'), m); continue; }
          const ci = nearest(m.c);
          const key = m.t === 's' ? `s${ci}|${m.w}|${m.cap}|${m.a}` : `f${ci}|${m.a}`;
          if (!groups.has(key)) groups.set(key, { t: m.t, ci, a: m.a, w: m.w, cap: m.cap, d: [], px: null, py: null });
          const g = groups.get(key);
          const start = m.t === 's' ? [m.v[0], m.v[1]] : m.d;
          g.d.push(g.px === null ? 'M' + nums(start) : 'm' + nums([start[0] - g.px, start[1] - g.py]));
          if (m.t === 's') { g.d.push('q' + nums(m.v.slice(2))); [g.px, g.py] = m.end; } else { g.d.push(m.v); [g.px, g.py] = start; }
        }
        for (const g of groups.values()) {
          if (g.raw) { out += g.raw; continue; }
          const c = [g.t + g.ci.toString(36)];
          used[g.t].add(g.ci);
          if (g.t === 's') { c.push(cls(used.w, g.w, 'w')); if (g.cap !== 'round') c.push('b'); }
          if (g.a < 1) c.push(cls(used.o, g.a, 'o'));
          out += `<path class="${c.join(' ')}" d="${g.d.join('')}"/>`;
        }
      }
      const css = [...used.s].map((i) => `.s${i.toString(36)}{stroke:${hexes[i]}}`).join('') + [...used.f].map((i) => `.f${i.toString(36)}{fill:${hexes[i]}}`).join('')
        + [...used.w].map(([v, c]) => `.${c}{stroke-width:${v}}`).join('') + [...used.o].map(([v, c]) => `.${c}{stroke-opacity:${fmtA(v)};fill-opacity:${fmtA(v)}}`).join('') + '.b{stroke-linecap:butt}';
      out = `<style>${css}</style>` + out;
      return out;
    },
  };
  pen.layer();
  return pen;
}

// One estuary under one light, painted like the hero: broad washes that set zones of reflected
// sky and deep water, broken strokes gathered in drifts rather than rows, a vermilion column
// broken by ripples, a far shore lost in the haze, and (at dawn) rowing boats as in Le Havre, 1872.
function estuary(o) {
  const { w, h, hz } = o;
  const [sx, sy, sr] = o.sun;
  const r = prng(o.seed), nz = noise2(o.seed * 7 + 3), drift = noise2(o.seed * 13 + 5);
  const k = o.k || 1;
  const pen = makePen(o.precision || 1, o.palette || 44);
  const q = pen.q;
  const pick = (list) => list[(r() * list.length) | 0];
  const C = (c) => (typeof c === 'string' ? rgb(c) : c);
  const stopsAt = (stops, t) => {
    for (let i = 0; i < stops.length - 1; i++) {
      if (t <= stops[i + 1][0]) {
        const u = (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
        return [mix(C(stops[i][1]), C(stops[i + 1][1]), u), (stops[i][2] ?? 1) + ((stops[i + 1][2] ?? 1) - (stops[i][2] ?? 1)) * u];
      }
    }
    const last = stops[stops.length - 1];
    return [C(last[1]), last[2] ?? 1];
  };
  const skyAt = (y) => stopsAt(o.sky, clamp(y / hz, 0, 1));
  const waterAt = (y) => stopsAt(o.waterFill, clamp((y - hz) / (h - hz), 0, 1))[0];
  const top = (y) => (o.topFade ? clamp((y - o.topFade[0]) / (o.topFade[1] - o.topFade[0]), 0, 1) : 1);
  const bottom = (y, keep = 0.15) => (o.bottomShade ? clamp((h - y) / (o.bottomShade[0] * 0.9), keep, 1) : 1);
  const calm = (x, y) => {
    if (!o.calm) return 0;
    const [x0, y0, x1, y1, soft] = o.calm;
    const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1);
    return Math.max(0, 1 - Math.hypot(dx, dy) / soft);
  };
  const light = [255, 246, 236], dark = C(o.streakDark || [40, 44, 70]);
  // a mark is a willow leaf, a loaded lens, a round or a flat stroke; big ones carry a streak
  const mark = (x, y, ang, len, wd, c, a, kind) => {
    const roll = kind ?? r();
    const flip = r() < 0.5 ? Math.PI : 0;
    if (roll < 0.3) pen.leaf(x, y, ang, len, wd * 0.95, c, a, (r() - 0.5) * wd * 0.8);
    else if (roll < 0.48) pen.lens(x, y, ang + flip, len, wd * 1.05, c, a, (r() - 0.5) * wd * 0.6);
    else pen.stroke(x, y, ang, len, wd, c, a, roll < 0.88 ? 'round' : 'butt', (r() - 0.5) * 0.12);
    if (wd > 2.6 * k && r() < 0.4) {
      const off = (r() - 0.5) * wd * 0.5;
      pen.leaf(x - Math.sin(ang) * off, y + Math.cos(ang) * off, ang, len * (0.55 + r() * 0.3), wd * 0.3, mix(c, r() < 0.55 ? light : dark, 0.24), a * 0.7, 0);
    }
  };

  const defs = [];
  const sky = o.sky.map(([of, c, a]) => `<stop offset="${of}" stop-color="${c}"${(a ?? 1) < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');
  defs.push(`<linearGradient id="s" x1="0" y1="0" x2="0" y2="${q(hz)}" gradientUnits="userSpaceOnUse">${sky}</linearGradient>`);
  defs.push(`<radialGradient id="g" cx="${q(sx)}" cy="${q(sy)}" r="${q(sr * o.haloR)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${o.halo}" stop-opacity="${o.haloA}"/><stop offset=".28" stop-color="${o.halo}" stop-opacity="${+(o.haloA * 0.45).toFixed(2)}"/><stop offset="1" stop-color="${o.halo}" stop-opacity="0"/></radialGradient>`);
  defs.push(`<linearGradient id="w" x1="0" y1="${q(hz)}" x2="0" y2="${q(h)}" gradientUnits="userSpaceOnUse">${o.waterFill.map(([of, c]) => `<stop offset="${of}" stop-color="${c}"/>`).join('')}</linearGradient>`);
  defs.push(`<clipPath id="c"><rect width="${q(w)}" height="${q(hz + 0.6)}"/></clipPath>`);
  if (o.bottomShade) defs.push(`<linearGradient id="b" x1="0" y1="${q(h - o.bottomShade[0])}" x2="0" y2="${q(h)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${o.bottomShade[1]}" stop-opacity="0"/><stop offset="1" stop-color="${o.bottomShade[1]}"/></linearGradient>`);
  pen.raw(`<rect width="${q(w)}" height="${q(hz + 2)}" fill="url(#s)"/><rect width="${q(w)}" height="${q(hz + 2)}" fill="url(#g)"/>`);

  // sky: broad washes (flat or tapered brush), then broken touches gathered in drifts
  pen.layer();
  for (let i = 0; i < o.skyWash; i++) {
    const y = 2 + Math.pow(r(), 0.85) * (hz - 4), x = r() * (w + 120) - 60;
    const [base, ba] = skyAt(y);
    let c = mix(base, C(pick(o.skyInk)), 0.3 + r() * 0.4);
    const ds = Math.hypot(x - sx, (y - sy) * 1.6);
    if (ds < sr * 9) c = mix(c, C(pick(o.skyWarm)), (1 - ds / (sr * 9)) * 0.8);
    const a = (0.1 + r() * 0.14) * top(y) * Math.max(ba, 0.3) * (1 - calm(x, y) * 0.5) * (o.washA || 1);
    const len = (60 + r() * 170) * k, wd = (5 + r() * 9) * k;
    if (r() < 0.45) pen.leaf(x, y, (r() - 0.5) * 0.05, len, wd * 0.9, c, a, (r() - 0.5) * wd * 0.6);
    else pen.stroke(x, y, (r() - 0.5) * 0.05, len, wd, c, a, r() < 0.2 ? 'butt' : 'round', (r() - 0.5) * 0.05);
  }
  pen.layer();
  for (let i = 0; i < o.skyTouch; i++) {
    const y = 2 + Math.pow(r(), 0.75) * (hz - 4), x = r() * (w + 40) - 20;
    if (drift(x * 0.006 / k, y * 0.035 / k) < 0.36) continue;
    const [base, ba] = skyAt(y);
    const ds = Math.hypot(x - sx, (y - sy) * 1.5);
    const warm = ds < sr * 7 && r() < 0.75;
    const c = mix(base, C(warm ? pick(o.skyWarm) : pick(o.skyInk)), 0.45 + r() * 0.45);
    const a = (0.2 + r() * 0.4) * top(y) * Math.max(ba, 0.3) * (1 - calm(x, y) * 0.6) * (o.touchA || 1);
    mark(x, y, (r() - 0.5) * 0.2, (12 + r() * 46 * (0.5 + y / hz)) * k, (1.6 + r() * 3.6) * k, c, a);
  }

  // the sun: a flat vivid disc, slightly irregular, crossed by thin bands of mist
  pen.layer();
  const sun = [];
  sun.push(`<circle cx="${q(sx)}" cy="${q(sy)}" r="${q(sr * 2.1)}" fill="${o.halo}" fill-opacity=".12"/><circle cx="${q(sx)}" cy="${q(sy)}" r="${q(sr * 1.35)}" fill="${o.halo}" fill-opacity=".2"/>`);
  for (let i = 0; i < 3; i++) sun.push(`<circle cx="${q(sx + (r() - 0.5) * sr * 0.08)}" cy="${q(sy + (r() - 0.5) * sr * 0.07)}" r="${q(sr * (0.95 + r() * 0.07))}" fill="${o.sunColor}"${i ? ' fill-opacity=".55"' : ''}/>`);
  sun.push(`<path d="M${q(sx - sr * 0.7)} ${q(sy - sr * 0.28)}q${q(sr * 0.55)} ${q(-sr * 0.12)} ${q(sr * 1.1)} ${q(-sr * 0.04)}" stroke="${o.sunCore}" stroke-width="${q(sr * 0.3)}" stroke-opacity=".35"/>`);
  const band = (dy, len, wd, a) => `<path d="M${q(sx - len / 2)} ${q(sy + dy)}q${q(len / 2)} ${q(-wd * 0.3)} ${q(len)} 0" stroke="${o.skyInk[1]}" stroke-width="${q(wd)}" stroke-opacity="${a}"/>`;
  sun.push(band(sr * 0.34, sr * 2.8, Math.max(1.4, sr * 0.12), 0.45) + band(-sr * 0.46, sr * 1.8, Math.max(1, sr * 0.08), 0.32));
  pen.raw(`<g clip-path="url(#c)">${sun.join('')}</g>`);

  // water ground, then the far shore lost in the haze
  pen.raw(`<rect y="${q(hz)}" width="${q(w)}" height="${q(h - hz)}" fill="url(#w)"/>`);
  const sh = [];
  for (let x = -10; x <= w + 10; x += 16) sh.push(`L${q(x)} ${q(hz - 1.4 - 2.4 * Math.sin(x / 47 + o.seed) - 1.4 * Math.sin(x / 13))}`);
  pen.raw(`<path d="M${q(-10)} ${q(hz + 2.5)}${sh.join('')}L${q(w + 10)} ${q(hz + 2.5)}Z" fill="${o.shore}" fill-opacity=".6"/>`);
  pen.layer();
  for (let i = 0; i < o.shoreStrokes; i++) {
    const x = r() * (w + 60) - 30, y = hz - 3.2 + r() * 6.4;
    const c = mix(C(o.shore), skyAt(hz * 0.92)[0], r() * 0.55);
    mark(x, y, (r() - 0.5) * 0.03, (16 + r() * 70) * k, (1.3 + r() * 2.4) * k, c, 0.28 + r() * 0.4, r() < 0.3 ? 0 : 0.6);
  }
  for (let i = 0; i < (o.masts || 0); i++) {
    const x = o.mastsAt[0] + r() * (o.mastsAt[1] - o.mastsAt[0]), hh = (4 + r() * 11) * k;
    pen.leaf(x, hz - hh / 2 - 1, Math.PI / 2 + (r() - 0.5) * 0.1, hh, (0.9 + r() * 0.9) * k, mix(C(o.shore), [70, 70, 100], 0.2), 0.1 + r() * 0.16, 0);
  }

  // water, 1: broad washes setting zones of reflected sky (light) and deep water (dark)
  const zone = (x, y) => {
    const b = nz(x * 0.0042 / k, y * 0.05 / k + 4);
    return b > 0.58 ? o.waterLight : b < 0.42 ? o.waterDeep : o.waterMid;
  };
  pen.layer();
  for (let i = 0; i < o.wash; i++) {
    const y = hz + 2 + Math.pow(r(), 1.05) * (h - hz - 3), near = (y - hz) / (h - hz), x = r() * (w + 200) - 100;
    const c = mix(C(pick(zone(x, y))), waterAt(y), 0.25 + near * 0.3);
    const wd = (3 + r() * (4 + near * 9)) * k, len = (50 + r() * 170) * k * (0.6 + near * 0.8);
    if (r() < 0.55) pen.leaf(x, y, (r() - 0.5) * 0.03, len, wd * 0.9, c, (0.16 + r() * 0.18) * bottom(y), (r() - 0.5) * wd * 0.5);
    else pen.stroke(x, y, (r() - 0.5) * 0.03, len, wd, c, (0.14 + r() * 0.16) * bottom(y), r() < 0.15 ? 'butt' : 'round', (r() - 0.5) * 0.03);
  }
  // the glow of the sky near the horizon, reflected and fading toward the viewer
  for (let i = 0; i < o.wash * 0.5; i++) {
    const y = hz + 1.5 + Math.pow(r(), 1.6) * (h - hz) * 0.42, near = (y - hz) / ((h - hz) * 0.42);
    const x = r() * (w + 100) - 50;
    const c = mix(skyAt(hz * (0.78 + r() * 0.2))[0], C(pick(o.waterLight)), 0.35);
    pen.stroke(x, y, (r() - 0.5) * 0.03, (20 + r() * 90) * k, (1.2 + r() * 2.6) * k, c, (0.16 + r() * 0.2) * (1 - near * 0.75), r() < 0.2 ? 'butt' : 'round', (r() - 0.5) * 0.04);
  }

  // water, 2: broken strokes in drifts (busy here, calm there), growing toward the viewer
  pen.layer();
  const body = (count, scale, alphaK) => {
    for (let i = 0; i < count; i++) {
      const y = hz + 1.5 + Math.pow(r(), 1.1) * (h - hz - 1), near = (y - hz) / (h - hz), x = r() * (w + 60) - 30;
      const busy = drift(x * 0.005 / k, y * 0.04 / k + 9);
      if (busy < 0.32 && r() < 0.75) continue;
      let c = mix(C(pick(zone(x, y))), waterAt(y), 0.18 + near * (o.groundPull ?? 0.32));
      const cz = calm(x, y);
      if (cz) c = mix(c, waterAt(y), cz * 0.6);
      const len = (7 + r() * (14 + near * 46)) * k * scale, wd = (1.1 + r() * (1.2 + near * 3.4)) * k * Math.sqrt(scale);
      mark(x, y, (r() - 0.5) * 0.05, len, wd, c, (0.34 + r() * 0.44) * alphaK * bottom(y) * (1 - cz * 0.5) * (0.7 + busy * 0.5));
    }
  };
  body(o.water, 1, 1);

  // the far shore and the sun's halo, reflected and broken by ripples
  pen.layer();
  for (let i = 0; i < o.water * 0.05; i++) {
    const y = hz + 1 + r() * 7, x = r() * (w + 40) - 20;
    pen.stroke(x, y, (r() - 0.5) * 0.04, (8 + r() * 30) * k, (1 + r() * 1.6) * k, mix(C(o.shore), C(pick(o.waterDeep)), 0.4), 0.2 + r() * 0.22, 'butt', 0.02);
  }
  for (let i = 0; i < o.water * 0.07; i++) {
    const y = hz + 2 + Math.pow(r(), 1.4) * (h - hz - 4), near = (y - hz) / (h - hz);
    const x = sx + ((r() + r() + r()) / 3 - 0.5) * 2 * (sr * 3 + near * sr * 7);
    pen.leaf(x, y, (r() - 0.5) * 0.03, (14 + r() * 50) * k, (2 + r() * (2 + near * 5)) * k, mix(C(o.halo), waterAt(y), 0.3 + near * 0.3), (0.1 + r() * 0.14) * (1 - near * 0.5), 0);
  }

  // the vermilion column: rows of glitter widening toward the viewer, with gaps where
  // ripples break the reflection
  pen.layer();
  for (let y = hz + 2; y < h - 2; y += o.glitterGap * (0.75 + r() * 0.5)) {
    const near = (y - hz) / (h - hz);
    if (nz(3.1, y * 0.18 / k) > 0.66 || r() < 0.1) continue;
    const cnt = 1 + ((r() * (2.2 + near)) | 0);
    for (let j = 0; j < cnt; j++) {
      const off = ((r() + r() + r()) / 3 - 0.5) * 2 * (sr * 0.55 + near * sr * 1.8);
      const len = sr * (0.3 + r() * (0.5 + near * 1.1)), wd = (1.3 + r() * (1 + near * 2.3)) * k;
      mark(sx + off, y + (r() - 0.5) * 1.2, (r() - 0.5) * 0.06, len, wd, C(pick(o.glitter)), (0.6 + r() * 0.4) * (1 - Math.abs(off) / (sr * 3.4)) * bottom(y, 0.25), r() < 0.6 ? 0.2 : 0.4);
    }
  }
  // ripples: thin dark lines crossing the light, so no reflection is ever whole
  pen.layer();
  for (let i = 0; i < o.ripples; i++) {
    const y = hz + 3 + Math.pow(r(), 0.9) * (h - hz - 5), near = (y - hz) / (h - hz);
    const x = r() < 0.55 ? sx + (r() - 0.5) * (sr * 4 + near * sr * 6) : r() * w;
    const c = mix(C(pick(o.waterDeep)), waterAt(y), 0.15);
    pen.stroke(x, y, (r() - 0.5) * 0.03, (10 + r() * (20 + near * 50)) * k, (0.7 + r() * (0.6 + near * 1.3)) * k, c, 0.3 + r() * 0.32, r() < 0.5 ? 'butt' : 'round', (r() - 0.5) * 0.04);
  }
  // a last, sparse pass of small bright touches on top
  pen.layer();
  body(Math.round(o.water * 0.2), 0.55, 0.85);

  // rowing boats: a reflection in pieces, a heavy dark hull, an oarsman, an oar
  for (const b of o.boats || []) {
    pen.layer();
    const s = b.s * k, hull = C(o.boat[0]), deep = C(o.boat[1]);
    for (let i = 0; i < 7; i++) {
      const yy = b.y + (2.5 + i * 2.3) * s, len = (25 - i * 2.6) * s * (0.7 + r() * 0.5);
      pen.stroke(b.x + (r() - 0.5) * 6 * s, yy, (r() - 0.5) * 0.04, len, (2 - i * 0.18) * s, mix(hull, waterAt(yy), 0.25 + i * 0.09), 0.6 - i * 0.065, r() < 0.5 ? 'butt' : 'round', 0.02);
    }
    pen.lens(b.x, b.y, Math.PI - 0.03, 34 * s, 6 * s, hull, 0.95, 1.2 * s);
    pen.lens(b.x - 2 * s, b.y + 1.3 * s, Math.PI + 0.02, 26 * s, 3.4 * s, deep, 0.85, 0);
    pen.leaf(b.x + 2 * s, b.y - 6.8 * s, Math.PI / 2 + 0.12, 12 * s, 3.4 * s, hull, 0.95, 0.6 * s);
    pen.leaf(b.x + 2.9 * s, b.y - 12.6 * s, Math.PI / 2, 4.2 * s, 2.6 * s, deep, 0.95, 0);
    pen.stroke(b.x - 6 * s, b.y + 0.6 * s, -0.42, 19 * s, 1.1 * s, hull, 0.8, 'round', 0.02);
    pen.stroke(b.x - 3 * s, b.y - 2.3 * s, 0, 14 * s, 0.9 * s, mix(C(o.halo), hull, 0.55), 0.5, 'round', 0.03);
  }

  if (o.bottomShade) { pen.layer(); pen.raw(`<rect y="${q(h - o.bottomShade[0])}" width="${q(w)}" height="${q(o.bottomShade[0])}" fill="url(#b)"/>`); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q(w)} ${q(h)}" width="${w}" height="${h}" fill="none" stroke-linecap="round"><defs>${defs.join('')}</defs>${pen.emit()}</svg>\n`;
}

// Dawn: the painting behind the journal cover and the article heading (one shared file).
const DAWN = {
  w: 640, h: 360, hz: 196, sun: [418, 122, 17], seed: 3, precision: 1, palette: 34,
  sky: [[0, '#a5b2c4'], [0.42, '#c3bfd1'], [0.78, '#e7c7b7'], [1, '#efceb5']],
  skyInk: ['#aeb9ca', '#c7bfd3', '#d8cad4', '#b9c4d2', '#a3afc4'],
  skyWarm: ['#f0c0a0', '#f3ad86', '#eba585', '#f6cfb1'],
  halo: '#f3a980', haloR: 9, haloA: 0.62, sunColor: '#ec5726', sunCore: '#fb8a4e',
  shore: '#9f9cba', shoreStrokes: 150, masts: 9, mastsAt: [40, 320],
  waterFill: [[0, '#c4bccd'], [0.4, '#a2aebe'], [1, '#7f90a6']],
  waterLight: ['#ddc9cf', '#e5c6b6', '#cdd0db', '#d8c6d0'],
  waterMid: ['#a5b1c2', '#b2acc6', '#97a8ba', '#aeb7c8'],
  waterDeep: ['#71859b', '#787d9f', '#63778e', '#687795'],
  glitter: ['#ec5726', '#f2814c', '#f6a77c', '#fbd0b0'],
  boat: ['#323f58', '#262f47'],
  boats: [{ x: 246, y: 300, s: 1.25 }, { x: 534, y: 246, s: 0.62 }],
  skyWash: 70, skyTouch: 330, wash: 150, water: 980, ripples: 90, glitterGap: 2.5,
  calm: [-40, -40, 150, 400, 120],
};

// Evening over the water behind the contact band (dark section above, night footer below).
const EVENING = {
  w: 1440, h: 250, hz: 108, sun: [1150, 101, 30], seed: 21, precision: 1, palette: 30,
  sky: [[0, '#2a2e4c', 0], [0.55, '#4c4266', 0.5], [1, '#b8705f', 0.92]],
  skyInk: ['#4a4f73', '#6d6288', '#5b5a80', '#8a7395'],
  skyWarm: ['#c98a78', '#d99a7c', '#b87a7a', '#e7a885'],
  halo: '#ef8a5e', haloR: 8, haloA: 0.7, sunColor: '#e9481e', sunCore: '#f6703a',
  shore: '#4f4a6c', shoreStrokes: 150,
  waterFill: [[0, '#3f3859'], [0.45, '#282b47'], [1, '#1b1f33']],
  waterLight: ['#9a7c93', '#b07c74', '#8a7395', '#7c6e92'],
  waterMid: ['#525a82', '#61688e', '#5a5880'],
  waterDeep: ['#3a4266', '#2d3457', '#34375c'],
  glitter: ['#ee5524', '#f4844c', '#f8ab7c', '#ffc9a0'],
  streakDark: [24, 27, 48], groundPull: 0.42, washA: 0.75, touchA: 0.85,
  topFade: [10, 78], bottomShade: [56, '#1b1f33'],
  skyWash: 70, skyTouch: 280, wash: 190, water: 1150, ripples: 120, glitterGap: 3,
};

// Sunset band closing the article, melting into the night footer.
const DUSK = {
  w: 1440, h: 230, hz: 96, sun: [1090, 94, 21], seed: 34, precision: 1, palette: 30,
  sky: [[0, '#efe4dc', 0], [0.5, '#ecd6ca', 0.75], [1, '#e8b7a0', 1]],
  skyInk: ['#dccbd4', '#d2c8da', '#e8d1c9', '#d6cfdb'],
  skyWarm: ['#f0b596', '#f2a47f', '#eba189', '#f6c6a8'],
  halo: '#f0a37c', haloR: 8, haloA: 0.7, sunColor: '#e24a1f', sunCore: '#f2733f',
  shore: '#9a90b0', shoreStrokes: 150,
  waterFill: [[0, '#a59ab4'], [0.3, '#6c6786'], [0.7, '#33354f'], [1, '#1b1f33']],
  waterLight: ['#c09590', '#ab9ab5', '#cfa79e', '#9f93b2'],
  waterMid: ['#7a7596', '#837e9f', '#8d86a6'],
  waterDeep: ['#585d81', '#454c6b', '#3a4060'],
  glitter: ['#e24a1f', '#f07f4e', '#f5a77d', '#ffd0aa'],
  streakDark: [30, 32, 56], groundPull: 0.45,
  topFade: [6, 60], bottomShade: [58, '#1b1f33'],
  skyWash: 60, skyTouch: 240, wash: 180, water: 1050, ripples: 110, glitterGap: 3,
};


// Glints on the water and the marker ripple are HTML spans: their opacity/transform
// animations run on the compositor and never repaint the SVG.
function glints() {
  const out = [];
  const set = (mode, x, y0, y1, spread, clipToRiver) => {
    const rr = prng(mode.length * 31);
    const g = [];
    let tries = 0;
    while (g.length < 12 && tries++ < 500) {
      const y = y0 + rr() * (y1 - y0), near = (y - y0) / (y1 - y0);
      const xx = x + (rr() - 0.5) * (spread + near * spread);
      if (clipToRiver && !inPoly(xx, y, S.riverPoly)) continue;
      const len = 5 + rr() * 10;
      g.push(`<i style="--x:${n((xx - len / 2) / W * 100)}%;--y:${n(y / H * 100)}%;--w:${n(len / W * 100)}%;--d:${(rr() * 3.2).toFixed(1)}s"></i>`);
    }
    out.push(`<span class="glints glints-${mode}">${g.join('')}</span>`);
  };
  set('land', MODES.land.sun.x, HZ + 10, HZ + 66, 16, false);
  set('satellite', MODES.satellite.sun.x, 300, 480, 40, true);
  set('agents', MODES.agents.sun.x, HZ + 8, HZ + 68, 18, false);
  const mk = S.marker;
  out.push(`<span class="marker-ripple" style="--x:${n(mk.x / W * 100)}%;--y:${n(mk.y / H * 100)}%"></span>`);
  return out.join('');
}

function labels() {
  const names = ['Find data', 'Use tools', 'Analyse', 'Map'];
  return S.route.map((p, i) => `<li style="--x:${n(p.x / W * 100)}%;--y:${n(p.y / H * 100)}%">${names[i]}</li>`).join('');
}

// paint the vignette files
const vdir = new URL('assets/vignettes/', root);
mkdirSync(vdir, { recursive: true });
const files = { 'dawn.svg': estuary(DAWN), 'evening.svg': estuary(EVENING), 'dusk.svg': estuary(DUSK) };
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(name, vdir), svg);
const img = (base, name, o) => `<img src="${base}assets/vignettes/${name}" alt="" width="${o.w}" height="${o.h}" decoding="async">`;

const file = new URL('index.html', root);
let html = readFileSync(file, 'utf8');
const put = (name, content) => {
  const re = new RegExp(`(<!-- hero:${name} -->)[\\s\\S]*?(<!-- /hero:${name} -->)`);
  if (!re.test(html)) throw new Error(`marker hero:${name} not found`);
  html = html.replace(re, `$1\n${content}\n$2`);
};
// the keys region is created once, right after the glints, inside the painting's frame
if (!html.includes('<!-- hero:keys -->')) {
  const anchor = '<!-- /hero:glints --></div>';
  if (!html.includes(anchor)) throw new Error('anchor for hero:keys not found');
  html = html.replace(anchor, `${anchor}\n            <div class="map-keys" aria-hidden="true"><!-- hero:keys -->\n<!-- /hero:keys --></div>`);
}
put('fallback', fallback());
put('overlay', overlay());
put('labels', labels());
put('glints', glints());
put('keys', keys());
const putV = (doc, name, content) => {
  const re = new RegExp(`(<!-- vignette:${name} -->)[\\s\\S]*?(<!-- /vignette:${name} -->)`);
  if (!re.test(doc)) throw new Error(`marker vignette:${name} not found`);
  return doc.replace(re, `$1\n${content}\n$2`);
};
html = putV(html, 'journal', img('./', 'dawn.svg', DAWN));
html = putV(html, 'contact', img('./', 'evening.svg', EVENING));
writeFileSync(file, html);
const art = new URL('blog/p16-ia-confiance/index.html', root);
let ahtml = readFileSync(art, 'utf8');
if (ahtml.includes('<!-- vignette:article -->')) ahtml = putV(ahtml, 'article', img('../../', 'dawn.svg', DAWN));
if (ahtml.includes('<!-- vignette:dusk -->')) ahtml = putV(ahtml, 'dusk', img('../../', 'dusk.svg', DUSK));
writeFileSync(art, ahtml);
const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`;
console.log('hero SVG written:', { fallback: kb(fallback()), overlay: kb(overlay()), keys: kb(keys()), ...Object.fromEntries(Object.entries(files).map(([k2, v]) => [k2, kb(v)])) });
