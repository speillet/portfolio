/*
 * Hero painting: one landscape, three lights. A seeded, procedural impression of a
 * river valley opening onto an estuary, seen from high above. The scene is fixed and
 * every stroke keeps its place; only the light changes (dawn, morning haze, dusk),
 * like Monet returning to one motif at different hours. scripts/hero-svg.mjs draws
 * the static no-JS fallback from this same scene.
 */
(function (root) {
'use strict';

var W = 600, H = 640, HZ = 200, CZ = H - HZ, CX = 300, FL = 300;

function prng(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function P(gx, z) { return [CX + gx * FL / z, HZ + CZ / z]; }
function sq(v) { return v * v; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* ---------- colour ---------- */
var cache = {};
function rgb(hex) {
  if (cache[hex]) return cache[hex];
  var n = parseInt(hex.slice(1), 16);
  return (cache[hex] = [n >> 16 & 255, n >> 8 & 255, n & 255]);
}
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha) {
  return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (alpha === undefined ? 1 : alpha.toFixed(3)) + ')';
}
function grad(g, stops) {
  stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
  return g;
}

/* ---------- the three lights ---------- */
var MODES = {
  land: {
    sky: [[0, '#8fa3b4'], [0.38, '#b2b2c8'], [0.74, '#dcbcb2'], [1, '#eccab4']],
    skyAccents: ['#a2b2c6', '#c6bcd5', '#efc3a6', '#97a9bd', '#d8c3cc', '#e9b99c'],
    sun: { x: 150, y: 146, r: 15, color: '#f0592a', core: '#f9763c' },
    halo: '#f4a77c', haloAmt: 0.55,
    farShore: '#a39fb9',
    water: ['#c2b9cc', '#93a4b5'],
    waterAccents: ['#a3b2c4', '#c7bdd4', '#e8c0a9', '#8a9db1', '#b4c2cc', '#d9b9b5'],
    glitter: ['#f05a28', '#f58a52', '#f6b088'], glitterOn: 'estuary',
    river: ['#8999b0', '#b5b3c9'],
    haze: '#d6cad3', hazeMax: 0.64, hazeK: 0.34,
    light: '#f3c398', lightAmt: 0.34, lightSpread: 240,
    shade: '#67659a', dark: '#33474f', leaf: '#56736a', leafLight: '#b5b38d',
    base: '#7e8c86', road: '#ddcab7', sand: '#e6c6aa',
    mist: '#f4e9ea', mistAmt: 1,
    classes: { wheat: '#d3b47f', meadow: '#8fa48b', crop: '#6c8a72', soil: '#b2867d', flax: '#9c9ec7' },
    dusk: 0, vignette: [86, 86, 132, 0.24]
  },
  satellite: {
    sky: [[0, '#86a6bb'], [0.45, '#adc2cd'], [0.82, '#d8d9d2'], [1, '#e2ddd2']],
    skyAccents: ['#a6bccb', '#c9d3d9', '#e9e0cf', '#9cb4c4', '#d2ccd6', '#efdfc6'],
    sun: { x: 330, y: 60, r: 12, color: '#f7d6a2', core: '#fff3dc' },
    halo: '#f8e7c6', haloAmt: 0.55,
    farShore: '#9ea6b8',
    water: ['#c3ced5', '#93abb8'],
    waterAccents: ['#a7bcc7', '#ccd4da', '#e9dfcd', '#8fa8b6', '#b8c8cf', '#ddd5ca'],
    glitter: ['#fff2d8', '#f8dfb0', '#f3cf9a'], glitterOn: 'river',
    river: ['#7f9dad', '#b3c4cb'],
    haze: '#cfd6da', hazeMax: 0.2, hazeK: 0.2,
    light: '#f7e3bd', lightAmt: 0.12, lightSpread: 420,
    shade: '#6f789e', dark: '#2f4744', leaf: '#557a59', leafLight: '#c4c58f',
    base: '#8c9b84', road: '#e2d6c4', sand: '#e8d5bb',
    mist: '#f3f1ec', mistAmt: 0.2,
    classes: { wheat: '#cdb987', meadow: '#98ad86', crop: '#78966b', soil: '#b3907c', flax: '#a3abc9' },
    // outside the swath the land recedes into a cool veil rather than bleaching to white
    outside: 0.3, outsideTint: '#a5adb8',
    // three acquisitions, three seasons: young greens, ripe gold, russet stubble
    seasons: [
      { wheat: '#7db955', meadow: '#a2d06a', crop: '#93a35e', soil: '#8f6c52', flax: '#6fb07a', leaf: '#5e9e4c' },
      { wheat: '#ecb43c', meadow: '#d2bd55', crop: '#4f913c', soil: '#dba45a', flax: '#e3c25e', leaf: '#3c6d41' },
      { wheat: '#b5794a', meadow: '#9d8f55', crop: '#cc7a30', soil: '#74493a', flax: '#a0663f', leaf: '#c8621d' }
    ],
    seasonLight: [0.05, 0.12, -0.04],
    dusk: 0, vignette: [96, 112, 132, 0.14]
  },
  agents: {
    sky: [[0, '#3f4769'], [0.36, '#6c6787'], [0.72, '#b98a8c'], [1, '#e19a78']],
    skyAccents: ['#565c80', '#887a9a', '#d39886', '#4d557a', '#a88496', '#eba77e'],
    sun: { x: 458, y: 189, r: 19, color: '#e8481e', core: '#f4652e' },
    halo: '#f08a5c', haloAmt: 0.7,
    farShore: '#6c6382',
    water: ['#9c7f93', '#4f5676'],
    waterAccents: ['#5d6385', '#8a7896', '#d08a76', '#46506f', '#7d7290', '#b9878c'],
    glitter: ['#ea4c20', '#f27a45', '#f6a274'], glitterOn: 'estuary',
    river: ['#4a5272', '#8f7b93'],
    haze: '#86789a', hazeMax: 0.55, hazeK: 0.3,
    light: '#f29a6a', lightAmt: 0.36, lightSpread: 210,
    shade: '#2f3157', dark: '#262d45', leaf: '#3f4a5e', leafLight: '#c89a7e',
    base: '#4d5470', road: '#a99aa6', sand: '#b98f8c',
    mist: '#a493b0', mistAmt: 0.55,
    classes: { wheat: '#9d8478', meadow: '#5f6883', crop: '#4f5b78', soil: '#7f6479', flax: '#6c6c99' },
    dusk: 1, vignette: [30, 30, 62, 0.34]
  }
};

/* ---------- scene (deterministic) ---------- */
function catmull(pts, n) {
  var out = [];
  for (var i = 0; i < pts.length - 1; i++) {
    var p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (var s = 0; s < n; s++) {
      var t = s / n, t2 = t * t, t3 = t2 * t, o = [];
      for (var k = 0; k < 2; k++) {
        o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      }
      out.push(o);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

function zShore(gx) { return 6.25 + 0.36 * Math.sin(0.8 * gx + 0.6) + 0.17 * Math.sin(2.1 * gx + 2.0); }

function inPoly(x, y, poly) {
  var inside = false;
  for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function build() {
  var rand = prng(1874);
  var scene = { W: W, H: H, HZ: HZ };

  // river centreline, upstream to mouth, world (gx, z)
  var ctrl = [[-0.62, 0.74], [-0.16, 1.1], [0.27, 1.45], [0.43, 1.86], [-0.04, 2.4], [-0.8, 3.1], [-1.06, 4.0], [-0.56, 5.0], [0.28, 6.0], [0.62, 7.6]];
  var line = catmull(ctrl, 9);
  var left = [], right = [], centre = [];
  for (var i = 0; i < line.length; i++) {
    var a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, line.length - 1)];
    var tx = b[0] - a[0], tz = b[1] - a[1], len = Math.hypot(tx, tz) || 1;
    var nx = -tz / len, nz = tx / len;
    var w = (0.082 + 0.034 * (line[i][1] - 1)) / 2;
    left.push([line[i][0] + nx * w, line[i][1] + nz * w]);
    right.push([line[i][0] - nx * w, line[i][1] - nz * w]);
    centre.push({ g: line[i], n: [nx, nz], w: w });
  }
  scene.river = { centre: centre, left: left.map(function (p) { return P(p[0], p[1]); }), right: right.map(function (p) { return P(p[0], p[1]); }) };
  scene.riverPoly = scene.river.left.concat(scene.river.right.slice().reverse());

  function riverGx(z) {
    for (var i = 0; i < line.length - 1; i++) {
      if ((line[i][1] - z) * (line[i + 1][1] - z) <= 0) {
        var t = (z - line[i][1]) / ((line[i + 1][1] - line[i][1]) || 1);
        return line[i][0] + (line[i + 1][0] - line[i][0]) * t;
      }
    }
    return 0;
  }

  // shoreline, screen space
  var shore = [];
  for (var g = -8.5; g <= 8.5; g += 0.1) { var zs = zShore(g); shore.push(P(g, zs)); }
  scene.shore = shore;
  scene.shoreY = function (x) {
    for (var i = 0; i < shore.length - 1; i++) {
      if (shore[i][0] <= x && shore[i + 1][0] >= x) {
        var t = (x - shore[i][0]) / ((shore[i + 1][0] - shore[i][0]) || 1);
        return shore[i][1] + (shore[i + 1][1] - shore[i][1]) * t;
      }
    }
    return HZ + CZ / 6.3;
  };

  // woodlands: noisy ellipses
  var woods = [
    { c: [-0.98, 1.56], r: [0.44, 0.3] },
    { c: [2.95, 4.35], r: [1.25, 0.5] },
    { c: [-4.3, 5.35], r: [1.6, 0.42] },
    { c: [1.62, 2.18], r: [0.3, 0.2] },
    { c: [-2.6, 2.75], r: [0.34, 0.24] }
  ];
  woods.forEach(function (wd) {
    wd.k = [rand() * 6, rand() * 6, 0.12 + rand() * 0.08];
    wd.inside = function (gx, z) {
      var dx = (gx - wd.c[0]) / wd.r[0], dz = (z - wd.c[1]) / wd.r[1];
      var ang = Math.atan2(dz, dx);
      var rr = 1 + wd.k[2] * Math.sin(3 * ang + wd.k[0]) + 0.08 * Math.sin(5 * ang + wd.k[1]);
      return dx * dx + dz * dz < rr * rr;
    };
    var outline = [];
    for (var t = 0; t < 40; t++) {
      var ang = t / 40 * Math.PI * 2;
      var rr = 1 + wd.k[2] * Math.sin(3 * ang + wd.k[0]) + 0.08 * Math.sin(5 * ang + wd.k[1]);
      outline.push(P(wd.c[0] + Math.cos(ang) * wd.r[0] * rr, wd.c[1] + Math.sin(ang) * wd.r[1] * rr));
    }
    wd.outline = outline;
  });
  scene.woods = woods;

  // two field systems, one on each bank
  var classes = ['wheat', 'meadow', 'crop', 'soil', 'flax'];
  var weights = [0.3, 0.27, 0.2, 0.15, 0.08];
  function pick(r) { var acc = 0; for (var i = 0; i < weights.length; i++) { acc += weights[i]; if (r < acc) return classes[i]; } return 'meadow'; }

  var parcels = [];
  [[0.42, -1], [-0.3, 1]].forEach(function (sys) {
    var theta = sys[0], side = sys[1];
    var c = Math.cos(theta), s = Math.sin(theta);
    var dom = [[-8, 0.2], [8, 0.2], [8, 7], [-8, 7]];
    var amin = 1e9, amax = -1e9, bmin = 1e9, bmax = -1e9;
    dom.forEach(function (p) {
      var aa = p[0] * c - p[1] * s, bb = p[0] * s + p[1] * c;
      amin = Math.min(amin, aa); amax = Math.max(amax, aa); bmin = Math.min(bmin, bb); bmax = Math.max(bmax, bb);
    });
    var a0 = amin;
    while (a0 < amax) {
      var aw = 0.3 + rand() * 0.36;
      var stripClass = pick(rand());
      var b0 = bmin - rand() * 0.7;
      while (b0 < bmax) {
        var bl = 0.4 + rand() * 0.85;
        var r1 = rand(), r2 = rand(), r3 = rand();
        var m = 0.012;
        var q = [[a0 + m, b0 + m], [a0 + aw - m, b0 + m], [a0 + aw - m, b0 + bl - m], [a0 + m, b0 + bl - m]];
        var wq = q.map(function (p) { return [p[0] * c + p[1] * s, -p[0] * s + p[1] * c]; });
        var cg = [(wq[0][0] + wq[2][0]) / 2, (wq[0][1] + wq[2][1]) / 2];
        b0 += bl;
        if (cg[1] < 0.25 || cg[1] > zShore(cg[0]) - 0.04) continue;
        if (Math.min(wq[0][1], wq[1][1], wq[2][1], wq[3][1]) < 0.14) continue;
        var sideOf = cg[0] < riverGx(cg[1]) ? -1 : 1;
        if (sideOf !== side) continue;
        var sp = wq.map(function (p) { return P(p[0], p[1]); });
        var xs = sp.map(function (p) { return p[0]; }), ys = sp.map(function (p) { return p[1]; });
        var vis = Math.max.apply(null, xs) > -10 && Math.min.apply(null, xs) < W + 10 && Math.min.apply(null, ys) < H + 10;
        if (!vis) continue;
        var cls = r1 < 0.55 ? stripClass : pick(r2);
        parcels.push({ w: wq, s: sp, z: cg[1], g: cg, cls: cls, dir: [s, c], seed: (r3 * 1e9) | 0, meadowAngle: r2 });
      }
      a0 += aw;
    }
  });
  parcels.sort(function (p, q) { return q.z - p.z; });
  scene.parcels = parcels;

  // trees: [gx, z, radius, kind]
  var trees = [];
  woods.forEach(function (wd) {
    var n = Math.round(wd.r[0] * wd.r[1] * 900);
    var tries = 0, placed = [];
    while (placed.length < n && tries < n * 12) {
      tries++;
      var gx = wd.c[0] + (rand() * 2 - 1) * wd.r[0] * 1.2, z = wd.c[1] + (rand() * 2 - 1) * wd.r[1] * 1.2;
      if (!wd.inside(gx, z)) continue;
      var rw = 0.028 + rand() * 0.03;
      var ok = true;
      for (var k = 0; k < placed.length; k++) {
        if (sq(placed[k][0] - gx) + sq(placed[k][1] - z) < sq((placed[k][2] + rw) * 0.62)) { ok = false; break; }
      }
      if (ok) placed.push([gx, z, rw, 'wood']);
    }
    trees = trees.concat(placed);
  });
  // riparian trees in irregular clumps
  [-1, 1].forEach(function (sd) {
    var run = 0;
    for (var ci = 1; ci < centre.length - 6; ci++) {
      var cc = centre[ci];
      if (cc.g[1] > 5.9) continue;
      if (run <= 0) { run = rand() < 0.5 ? -(1 + ((rand() * 4) | 0)) : 1 + ((rand() * 4) | 0); }
      if (run < 0) { run++; if (run === 0) run = 0; continue; }
      run--;
      var count = 1 + ((rand() * 2.6) | 0);
      for (var q = 0; q < count; q++) {
        var rw = 0.022 + rand() * 0.034;
        var off = cc.w + rw * (0.9 + rand() * 1.6);
        var along = (rand() - 0.5) * 0.08;
        trees.push([cc.g[0] + cc.n[0] * off * sd + cc.n[1] * along, cc.g[1] + cc.n[1] * off * sd - cc.n[0] * along, rw, 'river']);
      }
    }
  });
  // hedgerows along one edge of some parcels
  parcels.forEach(function (p) {
    var hr = prng(p.seed);
    if (p.z > 4.8 || hr() > 0.34) return;
    var e = hr() < 0.5 ? [p.w[0], p.w[3]] : [p.w[1], p.w[2]];
    var len = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
    var steps = Math.floor(len / 0.05);
    for (var k = 0; k <= steps; k++) {
      if (hr() < 0.12) continue;
      var t = k / Math.max(steps, 1);
      trees.push([e[0][0] + (e[1][0] - e[0][0]) * t + (hr() - 0.5) * 0.02, e[0][1] + (e[1][1] - e[0][1]) * t + (hr() - 0.5) * 0.02, 0.018 + hr() * 0.016, 'hedge']);
    }
  });
  // a few lone trees in meadows
  parcels.forEach(function (p) {
    var hr = prng(p.seed + 7);
    if (p.cls !== 'meadow' || p.z > 4 || hr() > 0.3) return;
    var u = 0.25 + hr() * 0.5, v = 0.25 + hr() * 0.5;
    var a = p.w[0], b = p.w[1], c2 = p.w[2], d = p.w[3];
    var gx = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c2[0] * u) * v;
    var z = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c2[1] * u) * v;
    trees.push([gx, z, 0.03 + hr() * 0.016, 'lone']);
  });

  // Road (world polyline) with a row of poplars
  var road = [[-1.75, 0.8], [-1.1, 1.35], [-0.55, 1.95], [0.25, 2.55], [1.25, 2.98], [2.9, 3.55], [5.6, 4.3]];
  scene.road = catmull(road, 6);
  var poplars = [];
  for (var pj = 0; pj < 10; pj++) {
    var gxp = 1.45 + pj * 0.17, zp = 3.03 + pj * 0.06;
    poplars.push([gxp, zp - 0.07, 0.03, 'poplar']);
  }
  trees = trees.concat(poplars);
  // no trees in the water
  var riverPolyW = left.concat(right.slice().reverse());
  trees = trees.filter(function (t) {
    if (t[1] > zShore(t[0]) - 0.05 || t[1] < 0.6) return false;
    if (t[3] !== 'river' && inPoly(t[0], t[1], riverPolyW)) return false;
    var p = P(t[0], t[1]);
    return p[0] > -20 && p[0] < 620;
  });
  trees.sort(function (a, b) { return b[1] - a[1]; });
  scene.trees = trees;

  // satellite swath: three strips, three dates
  var sw = { o: [0.22, 1.0], d: [-0.42, 1], half: 0.6 };
  var dl = Math.hypot(sw.d[0], sw.d[1]); sw.d = [sw.d[0] / dl, sw.d[1] / dl];
  sw.n = [sw.d[1], -sw.d[0]];
  sw.strip = function (gx, z) {
    var dx = gx - sw.o[0], dz = z - sw.o[1];
    var d = dx * sw.n[0] + dz * sw.n[1];
    if (d < -sw.half || d > sw.half) return -1;
    return Math.min(2, Math.floor((d + sw.half) / (sw.half * 2 / 3)));
  };
  scene.swath = sw;

  // agent route (screen anchors)
  scene.route = [[112, 330], [242, 452], [376, 350], [492, 470]].map(function (p) {
    var z = CZ / (p[1] - HZ); return { x: p[0], y: p[1], z: z, gx: (p[0] - CX) * z / FL };
  });
  // marker and footprint tile: a parcel in the swath's middle strip
  var tile = parcels.filter(function (p) {
    var c = [(p.s[0][0] + p.s[2][0]) / 2, (p.s[0][1] + p.s[2][1]) / 2];
    return sw.strip(p.g[0], p.g[1]) === 1 && p.z > 1.45 && p.z < 3 && !inPoly(c[0], c[1], scene.riverPoly);
  }).sort(function (a, b) { return Math.abs(a.z - 2.1) - Math.abs(b.z - 2.1); })[0];
  scene.tile = tile || null;
  scene.marker = tile ? { x: (tile.s[0][0] + tile.s[1][0] + tile.s[2][0] + tile.s[3][0]) / 4, y: (tile.s[0][1] + tile.s[1][1] + tile.s[2][1] + tile.s[3][1]) / 4 } : { x: 318, y: 420 };
  return scene;
}

/* ---------- painting ---------- */
function fog(M, z) { return M.hazeMax * (1 - Math.exp(-M.hazeK * Math.max(0, z - 1))); }

function lightAt(M, x, y, c, amt) {
  var wx = Math.exp(-sq((x - M.sun.x) / M.lightSpread));
  return mix(c, rgb(M.light), M.lightAmt * wx * amt);
}

function stroke(ctx, x, y, dx, dy, len, w, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x - dx * len / 2, y - dy * len / 2);
  ctx.quadraticCurveTo(x + dy * len * 0.1, y - dx * len * 0.1, x + dx * len / 2, y + dy * len / 2);
  ctx.stroke();
}

function polyPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function skyAt(M, t) {
  var s = M.sky;
  for (var i = 0; i < s.length - 1; i++) {
    if (t <= s[i + 1][0]) return mix(rgb(s[i][1]), rgb(s[i + 1][1]), (t - s[i][0]) / (s[i + 1][0] - s[i][0]));
  }
  return rgb(s[s.length - 1][1]);
}

function paintSky(ctx, M) {
  var rand = prng(11);
  var sun = M.sun, hc = rgb(M.halo);
  ctx.fillStyle = grad(ctx.createLinearGradient(0, 0, 0, HZ + 16), M.sky);
  ctx.fillRect(0, 0, W, HZ + 16);
  ctx.fillStyle = grad(ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 210), [[0, css(hc, M.haloAmt)], [0.3, css(hc, M.haloAmt * 0.42)], [1, css(hc, 0)]]);
  ctx.fillRect(0, 0, W, HZ + 16);

  // broad washes, then smaller broken accents
  for (var i = 0; i < 560; i++) {
    var broad = i < 140;
    var y = Math.pow(rand(), 0.8) * (HZ + 8);
    var x = rand() * 700 - 50;
    var r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    var len = broad ? 70 + r1 * 150 : 12 + r1 * 70 * (0.45 + y / HZ);
    var w = broad ? 9 + r2 * 14 : 2 + r2 * 5.5;
    var ang = (r3 - 0.5) * (broad ? 0.08 : 0.2) + (x - sun.x) * 0.0001;
    var base = skyAt(M, y / (HZ + 16));
    var acc = rgb(M.skyAccents[(r4 * M.skyAccents.length) | 0]);
    var c = mix(base, acc, broad ? 0.3 + r2 * 0.3 : 0.3 + r3 * 0.55);
    var dsun = Math.hypot(x - sun.x, (y - sun.y) * 1.5);
    if (dsun < 170) c = mix(c, hc, (1 - dsun / 170) * 0.6);
    stroke(ctx, x, y, Math.cos(ang), Math.sin(ang), len, w, css(c, broad ? 0.1 + r4 * 0.1 : 0.14 + r4 * 0.26));
  }

  // the sun: a flat, vivid disc with a slightly irregular edge
  ctx.save();
  if (M.dusk) { ctx.beginPath(); ctx.rect(0, 0, W, HZ + 2); ctx.clip(); }
  var sc = rgb(M.sun.color);
  [[2.2, 0.06], [1.4, 0.14]].forEach(function (h) {
    ctx.fillStyle = css(mix(sc, hc, 0.4), h[1]);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r * h[0], 0, Math.PI * 2); ctx.fill();
  });
  for (var k = 0; k < 3; k++) {
    ctx.fillStyle = css(sc, k ? 0.55 : 1);
    ctx.beginPath(); ctx.arc(sun.x + (rand() - 0.5) * 1.4, sun.y + (rand() - 0.5) * 1.2, sun.r * (0.95 + rand() * 0.08), 0, Math.PI * 2); ctx.fill();
  }
  var core = rgb(sun.core);
  stroke(ctx, sun.x - sun.r * 0.15, sun.y - sun.r * 0.25, 1, -0.05, sun.r * 1.1, sun.r * 0.35, css(core, 0.35));
  ctx.restore();
}

function paintFarShore(ctx, M) {
  var rand = prng(23);
  var fc = rgb(M.farShore);
  for (var i = 0; i < 110; i++) {
    var y = HZ - 3 + rand() * 13;
    var x = rand() * 680 - 40;
    var c = mix(fc, skyAt(M, 0.95), rand() * 0.5);
    stroke(ctx, x, y, 1, (rand() - 0.5) * 0.03, 26 + rand() * 90, 2 + rand() * 3.4, css(c, 0.45 + rand() * 0.3));
  }
  for (var j = 0; j < 9; j++) {
    var x2 = 30 + rand() * 540, h = 4 + rand() * 7;
    stroke(ctx, x2, HZ - h / 2 + 1, 0, 1, h, 1.2 + rand(), css(mix(fc, rgb(M.shade), 0.3), 0.18 + rand() * 0.18));
  }
}

function shorePath(ctx, scene) {
  ctx.beginPath();
  ctx.moveTo(-10, HZ + 7);
  ctx.lineTo(W + 10, HZ + 7);
  for (var i = scene.shore.length - 1; i >= 0; i--) ctx.lineTo(scene.shore[i][0], scene.shore[i][1]);
  ctx.closePath();
}

// The satellite swath on screen. Its four edges stay straight lines under the projection, and
// they split the land into five regions: 0 outside (one side), 1-3 the three strips, 4 outside
// (other side). region(x, y) names the region of a point; span(p) gives the regions a parcel's
// brushwork can reach (strokes start up to 6% beyond the parcel's sides and run up to about
// 16px / z^0.66 further); where() tells whether one mark lies inside a region, crosses its
// edge or misses it; cut() shortens a crossing mark to the region; clip(ctx, r) clips to one
// region. Regions are painted in order and each strip's clip reaches 0.75px past its edges, so
// the next region's wash always lands on paint, never on a hairline gap.
function swathRegions(scene) {
  var sw = scene.swath;
  function at(d, z) { var t = (z - sw.o[1] - sw.n[1] * d) / sw.d[1]; return P(sw.o[0] + sw.n[0] * d + sw.d[0] * t, z); }
  var lines = [-sw.half, -sw.half / 3, sw.half / 3, sw.half].map(function (d) {
    var a = at(d, 0.5), b = at(d, 12), ux = b[0] - a[0], uy = b[1] - a[1], ul = Math.hypot(ux, uy);
    var n = [-uy / ul, ux / ul], t = at(d + 0.1, 2);
    if ((t[0] - a[0]) * n[0] + (t[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
    return { a: a, b: b, u: [ux / ul, uy / ul], n: n };
  });
  function off(p, v, s) { return [p[0] + v[0] * s, p[1] + v[1] * s]; }
  function dist(L, x, y) { return (x - L.a[0]) * L.n[0] + (y - L.a[1]) * L.n[1]; }
  var CORNERS = [[-0.06, -0.06], [1.06, -0.06], [1.06, 1.06], [-0.06, 1.06]];
  return {
    region: function (x, y) { var k = 0; lines.forEach(function (L) { if (dist(L, x, y) > 0) k++; }); return k; },
    // a mark centred at (x, y) reaching `reach` px: 1 if it lies wholly inside region r,
    // 2 if it crosses one of the region's edges, 0 if it cannot touch the region
    where: function (r, x, y, reach) {
      var m = Math.min(r < 1 ? 1e9 : dist(lines[r - 1], x, y), r > 3 ? 1e9 : -dist(lines[r], x, y));
      return m > reach ? 1 : m > -reach ? 2 : 0;
    },
    // the part of a mark's centre line inside region r, as a shorter mark (null if too short)
    cut: function (r, m) {
      var hx = m.dx * m.len / 2, hy = m.dy * m.len / 2, x0 = m.x - hx, y0 = m.y - hy, t0 = 0, t1 = 1;
      function keep(L, sign) {
        var a = sign * dist(L, x0, y0), b = sign * dist(L, x0 + 2 * hx, y0 + 2 * hy);
        if (a < 0 && b < 0) t1 = -1;
        else if (a < 0) t0 = Math.max(t0, a / (a - b));
        else if (b < 0) t1 = Math.min(t1, a / (a - b));
      }
      if (r > 0) keep(lines[r - 1], 1);
      if (r < 4) keep(lines[r], -1);
      if ((t1 - t0) * m.len < 0.5) return null;
      var t = (t0 + t1) / 2;
      return { x: x0 + 2 * hx * t, y: y0 + 2 * hy * t, dx: m.dx, dy: m.dy, len: m.len * (t1 - t0), w: m.w, big: m.big, r1: m.r1, r3: m.r3, r4: m.r4, r5: m.r5 };
    },
    span: function (p) {
      var q = p.w, zmin = 1e9, pts = CORNERS.map(function (uv) {
        var u = uv[0], v = uv[1];
        var gx = (q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v;
        var z = (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v;
        zmin = Math.min(zmin, z);
        return P(gx, Math.max(z, 0.3));
      });
      var m = 18 / Math.pow(Math.max(zmin, 0.62), 0.66) + 1, lo = 0, hi = 0;
      lines.forEach(function (L) {
        var dmin = 1e9, dmax = -1e9;
        pts.forEach(function (c) { var d = dist(L, c[0], c[1]); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); });
        if (dmin > m) lo++;
        if (dmax > -m) hi++;
      });
      return [Math.min(lo, hi), hi];
    },
    clip: function (ctx, r) {
      var far = 4000, eps = 0.75, quad;
      if (r === 0 || r === 4) {
        var L = lines[r ? 3 : 0], a = off(L.a, L.u, -far), b = off(L.b, L.u, far), s = r ? far : -far;
        quad = [a, b, off(b, L.n, s), off(a, L.n, s)];
      } else {
        var L0 = lines[r - 1], L1 = lines[r];
        quad = [off(L0.a, L0.n, -eps), off(L0.b, L0.n, -eps), off(L1.b, L1.n, eps), off(L1.a, L1.n, eps)];
      }
      polyPath(ctx, quad);
      ctx.clip();
    }
  };
}

// each land-cover colour breaks into a few neighbouring hues
var ECHO = { wheat: '#e9b98f', meadow: '#7fa0a0', crop: '#a7b46f', soil: '#b48a9c', flax: '#c3b6d6' };

function paintLand(ctx, M, scene, seasonFor) {
  var haze = rgb(M.haze), shade = rgb(M.shade), light = rgb(M.light);
  var base = rgb(M.base);
  ctx.fillStyle = grad(ctx.createLinearGradient(0, HZ + 50, 0, H), [[0, css(mix(base, haze, fog(M, 6) * 0.8))], [0.5, css(mix(base, haze, fog(M, 2) * 0.8))], [1, css(base)]]);
  ctx.fillRect(0, HZ + 40, W, H - HZ - 40);

  var outsideTint = M.outsideTint ? rgb(M.outsideTint) : haze;
  // the marks of one parcel, drawn from its own seed: the same strokes whatever the light
  function parcelMarks(p) {
    var rand = prng(p.seed), marks = [];
    var area = Math.abs((p.s[2][0] - p.s[0][0]) * (p.s[3][1] - p.s[1][1]) - (p.s[3][0] - p.s[1][0]) * (p.s[2][1] - p.s[0][1])) / 2;
    var n = clamp(Math.round(area / 8), 5, 1100);
    var a = p.w[0], b = p.w[1], c = p.w[2], d = p.w[3];
    var meadow = p.cls === 'meadow';
    for (var i = 0; i < n; i++) {
      var u = rand() * 1.12 - 0.06, v = rand() * 1.12 - 0.06;
      var r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand();
      var gx = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v;
      var z = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v;
      if (z < 0.62) continue;
      var s0 = P(gx, z), s1 = P(gx + p.dir[0] * 0.05, z + p.dir[1] * 0.05);
      if (s0[0] < -30 || s0[0] > W + 30) continue;
      var dx = s1[0] - s0[0], dy = s1[1] - s0[1], dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      if (meadow) { var ang = (r4 - 0.5) * 1.2; dx = Math.cos(ang); dy = Math.sin(ang) * 0.45; }
      var big = i < n * 0.35;
      var depth = Math.pow(z, 0.75);
      var len = (big ? 10 + r1 * 16 : 4 + r1 * 10) / depth;
      var w = Math.max(0.75, (big ? 3 + r2 * 3.5 : 1.4 + r2 * 2.2) / Math.pow(z, 0.66));
      marks.push({ x: s0[0], y: s0[1], dx: dx, dy: dy, len: len, w: w, big: big, r1: r1, r3: r3, r4: r4, r5: r5 });
    }
    return marks;
  }

  // one parcel under one light (a season inside the swath, a veil outside it): a base wash, then
  // its marks. Inside region r of the swath the wash is clipped to the region, and a mark that
  // crosses one of its edges stops at the edge (cut along its own line, no canvas clip).
  function paintParcel(p, marks, season, outside, r) {
    var bc = rgb(season ? season.pal[p.cls] : M.classes[p.cls]);
    if (season && M.seasonLight) bc = M.seasonLight[season.i] > 0 ? mix(bc, [255, 248, 230], M.seasonLight[season.i]) : mix(bc, [40, 34, 40], -M.seasonLight[season.i]);
    // inside the swath a colour breaks into its own lighter and deeper notes, not the dawn echoes
    var echo = season ? mix(bc, season.i === 2 ? [120, 60, 40] : [250, 236, 170], 0.3) : rgb(ECHO[p.cls]);
    var f = season ? 0 : fog(M, p.z);
    var veil = Math.min(1, f);
    var cx = (p.s[0][0] + p.s[2][0]) / 2, cy = (p.s[0][1] + p.s[2][1]) / 2;
    function draw(m) {
      var col = bc;
      if (m.r3 < 0.24) col = mix(col, light, 0.2 + m.r4 * 0.28);
      else if (m.r3 < 0.46) col = mix(col, shade, 0.14 + m.r4 * 0.22);
      else if (m.r3 < 0.66) col = mix(col, echo, 0.35 + m.r4 * 0.35);
      col = mix(col, m.r5 < 0.5 && !M.dusk ? [252, 246, 236] : [44, 46, 74], 0.03 + m.r1 * 0.07);
      col = lightAt(M, m.x, m.y, col, 1);
      col = mix(mix(col, haze, veil), outsideTint, outside);
      stroke(ctx, m.x, m.y, m.dx, m.dy, m.len, m.w, css(col, m.big ? 0.32 + m.r4 * 0.3 : 0.55 + m.r4 * 0.4));
    }
    var clipped = r !== undefined;
    if (clipped) { ctx.save(); swath.clip(ctx, r); }
    polyPath(ctx, p.s);
    ctx.fillStyle = css(mix(mix(lightAt(M, cx, cy, mix(bc, base, season ? 0.04 : 0.12), 0.7), haze, veil), outsideTint, outside));
    ctx.fill();
    if (clipped) ctx.restore();
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (!clipped) { draw(m); continue; }
      var where = swath.where(r, m.x, m.y, m.len * 0.55 + m.w * 0.5 + 1.5);
      if (where === 1) draw(m);
      else if (where === 2 && (m = swath.cut(r, m))) draw(m);
    }
  }

  // satellite: each strip's season stops at the strip's edge, so a parcel (and the strokes that
  // spill over its edges) lying across an edge is painted once per region it reaches
  var swath = seasonFor ? swathRegions(scene) : null;
  scene.parcels.forEach(function (p) {
    var marks = parcelMarks(p);
    if (!swath) { paintParcel(p, marks, null, 0); return; }
    var span = swath.span(p);
    for (var r = span[0]; r <= span[1]; r++) {
      var season = r > 0 && r < 4 ? { i: r - 1, pal: M.seasons[r - 1] } : null;
      paintParcel(p, marks, season, season ? 0 : M.outside, span[0] === span[1] ? undefined : r);
    }
  });

  // woodland floor: a dark, violet-tinged mass that thickens toward its heart, so the
  // wood has no drawn edge (the trees break whatever edge is left); in the satellite light the
  // veil outside the swath stops at the swath's edge
  scene.woods.forEach(function (wd) {
    var c0 = P(wd.c[0], wd.c[1]);
    var col = mix(mix(rgb(M.dark), shade, 0.32), haze, fog(M, wd.c[1]) * 0.9);
    var rings = [[1.02, 0.3], [0.94, 0.42], [0.84, 0.62]].map(function (s) {
      return [wd.outline.map(function (q) { return [c0[0] + (q[0] - c0[0]) * s[0], c0[1] + (q[1] - c0[1]) * s[0]]; }), s[1]];
    });
    var floor = function (c) { rings.forEach(function (g) { polyPath(ctx, g[0]); ctx.fillStyle = css(c, g[1]); ctx.fill(); }); };
    if (!swath) { floor(col); return; }
    var regs = rings[0][0].map(function (q) { return swath.region(q[0], q[1]); });
    var lo = Math.min.apply(null, regs), hi = Math.max.apply(null, regs);
    for (var r = lo; r <= hi; r++) {
      var c = r > 0 && r < 4 ? col : mix(col, outsideTint, M.outside * 0.8);
      if (lo === hi) { floor(c); break; }
      ctx.save();
      swath.clip(ctx, r);
      floor(c);
      ctx.restore();
    }
  });
}

function paintRoad(ctx, M, scene) {
  var rc = rgb(M.road), haze = rgb(M.haze);
  for (var i = 0; i < scene.road.length - 1; i++) {
    var a = scene.road[i], b = scene.road[i + 1];
    var pa = P(a[0], a[1]), pb = P(b[0], b[1]);
    var z = (a[1] + b[1]) / 2;
    ctx.strokeStyle = css(mix(lightAt(M, pa[0], pa[1], rc, 0.8), haze, fog(M, z)), 0.85);
    ctx.lineWidth = Math.max(0.9, 0.03 * FL / z);
    ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
  }
}

function glitter(ctx, M, rand, y0, y1, spread0, grow, strength) {
  var sun = M.sun;
  for (var y = y0; y < y1; y += 1.6) {
    var near = (y - y0) / (y1 - y0);
    var count = rand() < 0.18 ? 0 : 1 + ((rand() * 2.2) | 0);
    for (var k = 0; k < count; k++) {
      var gx = ((rand() + rand() + rand()) / 3 - 0.5) * 2.3;
      var x = sun.x + gx * (spread0 + near * grow);
      var c = rgb(M.glitter[(rand() * M.glitter.length) | 0]);
      var a = strength * (1 - Math.abs(gx) * 0.7) * (0.55 + rand() * 0.45);
      stroke(ctx, x, y, 1, 0, 4 + rand() * (7 + near * 14), 1.3 + rand() * (1.1 + near * 1.6), css(c, clamp(a, 0, 1)));
    }
  }
}

function paintWater(ctx, M, scene) {
  var rand = prng(37);
  var haze = rgb(M.haze);
  ctx.save();
  shorePath(ctx, scene);
  ctx.fillStyle = grad(ctx.createLinearGradient(0, HZ + 6, 0, HZ + 86), [[0, M.water[0]], [1, M.water[1]]]);
  ctx.fill();
  ctx.clip();
  for (var i = 0; i < 1100; i++) {
    var y = HZ + 8 + rand() * 84, x = rand() * 660 - 30;
    var r1 = rand(), r2 = rand(), r3 = rand();
    var near = (y - HZ) / 82;
    var c = rgb(M.waterAccents[(r1 * M.waterAccents.length) | 0]);
    c = mix(c, mix(rgb(M.water[0]), rgb(M.water[1]), near), 0.3);
    c = mix(c, haze, fog(M, CZ / (y - HZ)) * 0.45);
    stroke(ctx, x, y, 1, 0, 3 + r2 * (8 + near * 22), 0.9 + r3 * (0.8 + near * 1.6), css(c, 0.4 + r3 * 0.45));
  }
  if (M.glitterOn === 'estuary') glitter(ctx, M, rand, HZ + 6, HZ + 86, 5, 26, 0.95);
  else glitter(ctx, M, rand, HZ + 6, HZ + 86, 16, 40, 0.28);
  ctx.restore();

  var sand = rgb(M.sand);
  for (var k = 0; k < scene.shore.length - 1; k++) {
    var p = scene.shore[k];
    if (p[0] < -20 || p[0] > 620 || rand() < 0.3) continue;
    stroke(ctx, p[0], p[1] + 0.5 + rand() * 2.5, 1, 0, 10 + rand() * 18, 1.2 + rand() * 2, css(mix(lightAt(M, p[0], p[1], sand, 1), haze, 0.2), 0.5 + rand() * 0.35));
  }

  // river
  ctx.save();
  polyPath(ctx, scene.riverPoly);
  ctx.fillStyle = grad(ctx.createLinearGradient(0, H, 0, HZ + 60), [[0, M.river[0]], [1, M.river[1]]]);
  ctx.fill();
  ctx.clip();
  var rb = rgb(M.river[0]);
  for (var j = 0; j < 1000; j++) {
    var yy = HZ + 60 + rand() * (H - HZ - 60);
    var xx = 90 + rand() * 360;
    var s1 = rand(), s2 = rand(), s3 = rand();
    var zz = CZ / (yy - HZ);
    var cc = mix(rgb(M.waterAccents[(s1 * M.waterAccents.length) | 0]), rb, 0.12);
    if (s2 < 0.18) cc = mix(cc, rgb(M.halo), 0.45);
    else if (s2 > 0.86) cc = mix(cc, rgb(M.shade), 0.4);
    cc = mix(lightAt(M, xx, yy, cc, 0.8), haze, fog(M, zz) * 0.55);
    stroke(ctx, xx, yy, 1, 0, (5 + s2 * 14) / Math.pow(zz, 0.6), Math.max(0.8, (1.4 + s3 * 1.8) / Math.pow(zz, 0.5)), css(cc, 0.5 + s3 * 0.4));
  }
  if (M.glitterOn === 'river') glitter(ctx, M, rand, 300, 480, 10, 16, 0.95);
  ctx.restore();

  // banks: broken grass strokes that lose the river's edge
  var shade = rgb(M.shade), base = rgb(M.base);
  [scene.river.left, scene.river.right].forEach(function (bank, bi) {
    var facing = (bi === 0 ? 1 : -1) * (M.sun.x < CX ? 1 : -1);
    for (var m = 0; m < bank.length - 1; m++) {
      var p1 = bank[m], p2 = bank[m + 1];
      if (p1[1] < HZ + 60) continue;
      var z = CZ / (p1[1] - HZ);
      var dx = p2[0] - p1[0], dy = p2[1] - p1[1], dl = Math.hypot(dx, dy) || 1;
      for (var q = 0; q < 3; q++) {
        var t = rand();
        var c = facing > 0 ? mix(shade, base, 0.3 + rand() * 0.3) : mix(base, rgb(M.light), 0.3 + rand() * 0.3);
        c = mix(c, haze, fog(M, z));
        stroke(ctx, p1[0] + dx * t + (rand() - 0.5) * 1.5, p1[1] + dy * t + (rand() - 0.5) * 1.2, dx / dl, dy / dl, (4 + rand() * 8) / Math.pow(z, 0.5), Math.max(0.7, (1.2 + rand() * 1.6) / Math.pow(z, 0.6)), css(c, 0.35 + rand() * 0.35));
      }
    }
  });
}

function paintTrees(ctx, M, scene, seasonFor) {
  var haze = rgb(M.haze), shade = rgb(M.shade), dark = rgb(M.dark), light = rgb(M.light), leafLight = rgb(M.leafLight);
  var sun = M.sun;
  var sdx = (sun.x - CX) / FL, sdl = Math.hypot(sdx, 1);
  var shW = [-sdx / sdl, -1 / sdl];
  var elev = Math.max(0.05, (HZ - sun.y) / FL);
  var shLen = clamp(0.42 / elev, 0.8, 1.9);
  var outsideTint = M.outsideTint ? rgb(M.outsideTint) : haze;
  var cap = 'round';
  function dab(x, y, ang, len, w, col, alpha, flat) {
    var want = flat ? 'butt' : 'round';
    if (want !== cap) { cap = want; ctx.lineCap = want; }
    stroke(ctx, x, y, Math.cos(ang), Math.sin(ang), len, w, css(col, alpha));
  }
  scene.trees.forEach(function (t, idx) {
    var rand = prng(idx * 7919 + 13);
    var gx = t[0], z = t[1], rw = t[2], kind = t[3];
    var p = P(gx, z), r = rw * FL / z;
    var f = fog(M, z);
    var season = seasonFor ? seasonFor(gx, z) : null;
    var outside = seasonFor && !season ? M.outside * 0.8 : 0;
    if (season) f *= 0.25;
    var veil = Math.min(1, f);
    var tint = function (c) { return mix(mix(c, haze, veil), outsideTint, outside); };
    var leaf = rgb(season ? season.pal.leaf : M.leaf);
    var poplar = kind === 'poplar';
    var h = poplar ? r * 4.4 : r * 1.2;
    var r0 = rand(), r1 = rand(), r2 = rand();
    var cy = p[1] - h * 0.5;
    var lx = sun.x - p[0], ly = sun.y - cy, ll = Math.hypot(lx, ly) || 1;
    var ux = lx / ll, uy = ly / ll;
    // soft coloured shadow on the ground: violet, never grey, and lost at its far end
    var sl = rw * shLen * (poplar ? 2.4 : 1.1);
    var ps = P(gx + shW[0] * sl, z + shW[1] * sl);
    var sx = ps[0] - p[0], sy = ps[1] - p[1], sd = Math.hypot(sx, sy) || 1;
    var shc = tint(mix(shade, dark, 0.12));
    dab(p[0] + sx * 0.4, p[1] + sy * 0.4, Math.atan2(sy, sx), sd * 0.8 + r * 0.4, r * (poplar ? 0.7 : 1.2), shc, 0.15 + r2 * 0.07, true);
    if (r > 2.5) dab(p[0] + sx * 0.75, p[1] + sy * 0.75, Math.atan2(sy, sx), sd * 0.6, r * (poplar ? 0.4 : 0.7), shc, 0.1, false);
    // warm light on the side facing the sun (woodland: only its sunlit edge)
    var lit = 1;
    if (kind === 'wood') {
      var wd = nearestWood(scene, gx, z);
      var wc = P(wd.c[0], wd.c[1]);
      var ex = p[0] - wc[0], ey = p[1] - wc[1], el = Math.hypot(ex, ey) || 1;
      lit = clamp((ex * lx + ey * ly) / (el * ll) * 1.2 + 0.1, 0, 1) * clamp(el / (wd.r[0] * FL / wd.c[1] * 0.6), 0, 1);
    }
    if (poplar) {
      for (var k = 0; k < 4; k++) {
        var q = rand();
        var c = tint(q < 0.4 ? mix(dark, leaf, 0.3 + rand() * 0.3) : q < 0.7 ? mix(leaf, dark, rand() * 0.3) : mix(dark, shade, 0.45 + rand() * 0.3));
        dab(p[0] + (rand() - 0.5) * r * 0.5 - ux * r * 0.12, cy + (rand() - 0.5) * h * 0.7, Math.PI / 2 + (rand() - 0.5) * 0.12, h * (0.4 + rand() * 0.3), r * (0.55 + rand() * 0.4), c, 0.8, k % 2 === 0);
      }
      if (r0 < lit * 0.95) dab(p[0] + ux * r * 0.3, cy + (rand() - 0.4) * h * 0.5, Math.PI / 2, h * 0.35, r * 0.4, tint(lightAt(M, p[0], p[1], mix(mix(leaf, leafLight, 0.6), light, 0.25), 1)), 0.7, false);
      return;
    }
    // canopy: a shaded mass on the side away from the sun (blue-violet, a coloured shadow),
    // then broken leaf strokes in every direction, then a few warm touches; no dab is round
    var big = r > 3.2, tiny = r < 1.6;
    var nShade = tiny ? 1 : big ? 3 : 2, nMid = tiny ? 1 : big ? 4 : 2;
    for (var a = 0; a < nShade; a++) {
      var sc = tint(mix(dark, shade, 0.22 + rand() * 0.36));
      dab(p[0] - ux * r * 0.22 + (rand() - 0.5) * r * 0.8, cy + r * 0.1 + (rand() - 0.5) * r * 0.55, (rand() - 0.5) * 1.3,
        r * (0.75 + rand() * 0.7), r * (0.5 + rand() * 0.32), sc, 0.62 + rand() * 0.22, rand() < 0.22);
    }
    for (var b = 0; b < nMid; b++) {
      var qm = rand();
      var mc = tint(qm < 0.55 ? mix(leaf, dark, 0.1 + rand() * 0.35) : qm < 0.8 ? mix(leaf, shade, 0.2 + rand() * 0.25) : mix(dark, leaf, 0.5));
      dab(p[0] + (rand() - 0.5) * r * 0.95, cy - r * 0.08 + (rand() - 0.5) * r * 0.75, rand() * Math.PI,
        r * (0.5 + rand() * 0.65), r * (0.22 + rand() * 0.3), mc, 0.7 + rand() * 0.22, rand() < 0.15);
    }
    if (r0 < lit * 0.95) {
      var nl = tiny ? 1 : 1 + ((r1 * (big ? 2.6 : 1.8)) | 0);
      for (var j = 0; j < nl; j++) {
        var hc = mix(mix(leaf, leafLight, 0.4 + rand() * 0.4), light, 0.12 + rand() * 0.3);
        hc = tint(lightAt(M, p[0], p[1], hc, 1));
        var off = r * (0.28 + rand() * 0.26), side = (rand() - 0.5) * r * 0.5;
        dab(p[0] + ux * off - uy * side, cy + uy * off * 0.55 + ux * side * 0.5, Math.atan2(ux, -uy) + (rand() - 0.5) * 0.6,
          r * (0.3 + rand() * 0.4), r * (0.16 + rand() * 0.16), hc, 0.5 + r1 * 0.35, false);
      }
    }
    // the edge breaks into a few loose touches instead of a contour
    if (!tiny) {
      for (var e = 0; e < (big ? 2 : 1); e++) {
        var ea = rand() * Math.PI * 2, er = r * (0.55 + rand() * 0.3);
        dab(p[0] + Math.cos(ea) * er, cy + Math.sin(ea) * er * 0.75, ea + Math.PI / 2 + (rand() - 0.5), r * (0.25 + rand() * 0.25), r * (0.12 + rand() * 0.12),
          tint(mix(leaf, rand() < 0.5 ? shade : dark, 0.4)), 0.35 + rand() * 0.2, false);
      }
    }
  });
  ctx.lineCap = 'round';
}

function nearestWood(scene, gx, z) {
  var best = scene.woods[0], bd = 1e9;
  scene.woods.forEach(function (wd) { var d = sq(wd.c[0] - gx) + sq(wd.c[1] - z); if (d < bd) { bd = d; best = wd; } });
  return best;
}

function paintMist(ctx, M, scene) {
  var rand = prng(53);
  var mc = rgb(M.mist), hz = rgb(M.haze);
  var cen = scene.river.centre;
  for (var i = 0; i < 140; i++) {
    var c = cen[(rand() * (cen.length - 8)) | 0];
    var p = P(c.g[0] + (rand() - 0.5) * 0.8, c.g[1] + (rand() - 0.5) * 0.4);
    var z = c.g[1];
    var len = (90 + rand() * 160) / Math.pow(z, 0.45);
    var a = (0.07 + rand() * 0.13) * M.mistAmt * clamp((z - 1.2) / 1.6, 0.15, 1);
    stroke(ctx, p[0], p[1], 1, (rand() - 0.5) * 0.05, len, (9 + rand() * 16) / Math.pow(z, 0.4), css(mc, a));
  }
  ctx.fillStyle = grad(ctx.createLinearGradient(0, HZ - 30, 0, HZ + 160), [[0, css(hz, 0)], [0.2, css(hz, 0.3 * M.mistAmt + 0.08)], [0.5, css(hz, 0.12)], [1, css(hz, 0)]]);
  ctx.fillRect(0, HZ - 30, W, 190);
}

function paintExtras(ctx, M, scene, mode) {
  if (mode === 'agents') {
    scene.route.forEach(function (p) {
      ctx.fillStyle = grad(ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 50), [[0, 'rgba(255,200,146,.5)'], [0.45, 'rgba(244,150,104,.18)'], [1, 'rgba(244,150,104,0)']]);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 50, 32, 0, 0, Math.PI * 2); ctx.fill();
    });
  }
  // atmosphere: warm glaze toward the sun, cool veil at the edges
  var sun = M.sun, hc = rgb(M.halo), sh = rgb(M.shade), v = M.vignette;
  ctx.fillStyle = grad(ctx.createRadialGradient(sun.x, sun.y + 120, 20, sun.x, sun.y + 120, 420), [[0, css(hc, 0.16)], [1, css(hc, 0)]]);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grad(ctx.createLinearGradient(0, H * 0.6, 0, H), [[0, css(sh, 0)], [1, css(sh, M.dusk ? 0.3 : 0.2)]]);
  ctx.fillRect(0, H * 0.6, W, H * 0.4);
  ctx.fillStyle = grad(ctx.createRadialGradient(W / 2, H * 0.5, H * 0.34, W / 2, H * 0.5, H * 0.8), [[0, css(v, 0)], [1, css(v, v[3])]]);
  ctx.fillRect(0, 0, W, H);
}

// Inside the satellite's footprint tile the brushwork turns into pixels: the parcel is cut
// into 11 x 11 ground cells (seen in perspective) and each cell takes the mean of the paint under it.
function pixelate(ctx, k, tile) {
  if (!tile || typeof document === 'undefined') return;
  var N = 11, q = tile.w;
  var at = function (u, v) {
    return P((q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v,
      (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v);
  };
  var xs = tile.s.map(function (p) { return p[0]; }), ys = tile.s.map(function (p) { return p[1]; });
  var x0 = Math.max(0, Math.floor(Math.min.apply(null, xs) * k) - 2), y0 = Math.max(0, Math.floor(Math.min.apply(null, ys) * k) - 2);
  var x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max.apply(null, xs) * k) + 2), y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max.apply(null, ys) * k) + 2);
  if (x1 <= x0 || y1 <= y0) return;
  // the tile is first averaged down 3:1 into a fresh scratch canvas (the GPU does the mean),
  // and only that small copy is read back: the painted canvas itself is never read
  var f = 3, iw = Math.max(1, Math.round((x1 - x0) / f)), ih = Math.max(1, Math.round((y1 - y0) / f));
  var tmp = document.createElement('canvas');
  tmp.width = iw; tmp.height = ih;
  var tc = tmp.getContext('2d');
  if (!tc) return;
  tc.imageSmoothingEnabled = true;
  tc.imageSmoothingQuality = 'high';
  tc.drawImage(ctx.canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, iw, ih);
  var d = tc.getImageData(0, 0, iw, ih).data;
  var sx = iw / (x1 - x0), sy = ih / (y1 - y0);
  var rand = prng(91), gap = 0.07;
  for (var j = 0; j < N; j++) {
    for (var i = 0; i < N; i++) {
      var r = 0, g = 0, b = 0, m = 0;
      for (var sj = 0; sj < 5; sj++) {
        for (var si = 0; si < 5; si++) {
          var pt = at((i + (si + 0.5) / 5) / N, (j + (sj + 0.5) / 5) / N);
          var px = Math.floor((pt[0] * k - x0) * sx), py = Math.floor((pt[1] * k - y0) * sy);
          if (px < 0 || py < 0 || px >= iw || py >= ih) continue;
          var o = (py * iw + px) * 4;
          r += d[o]; g += d[o + 1]; b += d[o + 2]; m++;
        }
      }
      if (!m) continue;
      var jit = 0.95 + rand() * 0.1;
      polyPath(ctx, [at((i + gap) / N, (j + gap) / N), at((i + 1 - gap) / N, (j + gap) / N), at((i + 1 - gap) / N, (j + 1 - gap) / N), at((i + gap) / N, (j + 1 - gap) / N)]);
      ctx.fillStyle = 'rgba(' + Math.min(255, r / m * jit) + ',' + Math.min(255, g / m * jit) + ',' + Math.min(255, b / m * jit) + ',0.97)';
      ctx.fill();
    }
  }
}

function paint(ctx, k, mode, scene) {
  var M = MODES[mode] || MODES.land;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round';
  var seasonFor = null;
  if (mode === 'satellite') {
    seasonFor = function (gx, z) {
      var s = scene.swath.strip(gx, z);
      return s < 0 ? null : { i: s, pal: M.seasons[s] };
    };
  }
  paintSky(ctx, M);
  paintFarShore(ctx, M);
  paintLand(ctx, M, scene, seasonFor);
  paintRoad(ctx, M, scene);
  paintWater(ctx, M, scene);
  paintTrees(ctx, M, scene, seasonFor);
  paintMist(ctx, M, scene);
  paintExtras(ctx, M, scene, mode);
  if (mode === 'satellite') { try { pixelate(ctx, k, scene.tile); } catch (e) { /* readback blocked: keep the brushwork, skip the pixel tile */ } }
}

var api = { W: W, H: H, HZ: HZ, P: P, MODES: MODES, build: build, paint: paint, prng: prng, zShore: zShore,
  fog: fog, lightAt: lightAt, mix: mix, rgb: rgb, inPoly: inPoly, stroke: stroke, clamp: clamp };
root.HeroPainting = api;

/* ---------- browser wiring ---------- */
if (typeof document === 'undefined') return;
var panel = document.querySelector('.map-panel');
var holder = panel && panel.querySelector('.map-paint');
if (!holder || !document.createElement('canvas').getContext) return;

var scene = null, canvases = {}, painted = {}, active = null, broken = false, settle = 0;
var order = ['land', 'satellite', 'agents'];

function cssWidth() { return holder.getBoundingClientRect().width; }

// If the canvas cannot paint, every canvas is withdrawn and the SVG study stays in view.
function fail(err) {
  broken = true;
  clearTimeout(settle);
  panel.classList.remove('is-painted');
  order.forEach(function (m) { canvases[m].classList.remove('is-ready', 'is-active', 'is-prev'); });
  if (window.console && console.warn) console.warn('Hero painting unavailable, keeping the SVG study:', err);
}

function paintMode(mode) {
  if (broken) return false;
  var cv = canvases[mode];
  var w = cssWidth();
  if (!cv || !w) return false;
  var px = Math.round(w * Math.min(window.devicePixelRatio || 1, 2));
  if (painted[mode] === px) return true;
  try {
    var ctx = cv.getContext('2d');
    if (!ctx) return false;
    cv.width = px;
    cv.height = Math.round(px * H / W);
    scene = scene || build();
    paint(ctx, px / W, mode, scene);
  } catch (err) {
    fail(err);
    return false;
  }
  painted[mode] = px;
  cv.classList.add('is-ready');
  return true;
}

// the new light fades in over the previous one; once the first one has fully arrived, the
// SVG study (whose feDisplacementMap filter is costly to re-render) leaves the render tree
function show(mode) {
  if (mode === active || !painted[mode]) return;
  var prev = active;
  active = mode;
  order.forEach(function (m) {
    canvases[m].classList.toggle('is-active', m === mode);
    canvases[m].classList.toggle('is-prev', m === prev);
  });
  if (!prev) settle = setTimeout(function () { if (!broken) panel.classList.add('is-painted'); }, 1300);
}

order.forEach(function (mode) {
  var cv = document.createElement('canvas');
  cv.className = 'paint-layer';
  cv.setAttribute('data-light', mode);
  holder.appendChild(cv);
  canvases[mode] = cv;
});

var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 80); };
// the light in view is painted now; the other two wait for idle time
function paintAll() {
  var current = panel.getAttribute('data-mode') || 'land';
  if (paintMode(current)) show(current);
  order.forEach(function (m, i) {
    if (m !== current) idle(function () { paintMode(m); }, { timeout: 800 + i * 400 });
  });
}
requestAnimationFrame(paintAll);

new MutationObserver(function () {
  var mode = panel.getAttribute('data-mode') || 'land';
  if (paintMode(mode)) show(mode);
}).observe(panel, { attributes: true, attributeFilter: ['data-mode'] });

var timer;
window.addEventListener('resize', function () {
  clearTimeout(timer);
  timer = setTimeout(function () {
    if (broken || !active) return;
    var px = Math.round(cssWidth() * Math.min(window.devicePixelRatio || 1, 2));
    if (Math.abs(px - (painted[active] || 0)) <= 80) return;
    order.forEach(function (m) { painted[m] = 0; });
    paintAll();
  }, 250);
});

// pause the glints out of view
if ('IntersectionObserver' in window) {
  new IntersectionObserver(function (entries) {
    panel.classList.toggle('is-offscreen', !entries[0].isIntersecting);
  }).observe(holder);
}
})(typeof window !== 'undefined' ? window : globalThis);
