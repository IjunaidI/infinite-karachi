// Builds one chunk of the city: streets by 2D WFC, then every plot by 3D WFC, then street life and landmarks.
import { T, N, C, M, F, D, hash, rng, mod, coast, BEACH, isLand, district, LAND, EXTRA, reserved, aveCol, aveRow, isAveCol, isAveRow } from './base.js';
import { WFC, compile } from './wfc.js';
import { Emit } from './emit.js';
import { STYLE, CLOTH, solve, build } from './blocks.js';
import { landmark, extras } from './landmarks.js';

// ---------- streets ----------
// A tile is four sockets, n e s w: 0 nothing, 1 lane, 2 street, 3 avenue.
const TILES = [], WT = [];
const add = (p, w, turns) => { for (let r = 0; r < turns; r++) { TILES.push([0, 1, 2, 3].map(i => p[(i + r) % 4])); WT.push(w); } };
add([0, 0, 0, 0], 60, 1);
for (const t of [1, 2]) { add([t, 0, t, 0], 5, 2); add([t, t, 0, 0], .1, 4); add([t, t, t, 0], .05, 4); add([t, t, t, t], .7, 1); add([t, 0, 0, 0], .05, 4); }
add([2, 1, 2, 0], .06, 4); add([2, 1, 2, 1], .5, 2);
add([3, 0, 3, 0], 1, 2); add([3, 3, 3, 3], 1, 1); add([3, 1, 3, 0], .05, 4); add([3, 2, 3, 0], .06, 4); add([3, 1, 3, 1], .1, 2); add([3, 2, 3, 2], .1, 2); add([3, 1, 3, 2], .06, 4); add([3, 0, 0, 0], 1, 4); add([3, 3, 3, 0], 1, 4); add([3, 3, 0, 0], 1, 4);
const RSET = compile(TILES.length, [0, 1, 2, 3], (a, d, b) => TILES[a][[1, 2, 3, 0][d]] === TILES[b][[3, 0, 1, 2][d]]);
const free = (tx, tz) => isLand(tx, tz) && reserved(tx, tz) < 0;
// Sockets on chunk borders come from a hash, so neighbouring chunks agree without talking to each other.
function border(vert, tx, tz) { // vert: edge between (tx-1,tz) and (tx,tz); else between (tx,tz-1) and (tx,tz)
  const ax = vert ? tx - 1 : tx, az = vert ? tz : tz - 1;
  if (!free(ax, az) || !free(tx, tz)) return 0;
  const run = vert ? tz : tx, line = vert ? tx : tz, L = mod(run, N), k = Math.floor(run / N);
  if (vert ? isAveRow(tz) : isAveCol(tx)) return 3;
  const s = vert ? 11 : 12, p = 3 + (hash(k, line >> 5, s) < .5 ? 0 : 1), h = hash(run, line, s + 5), di = district(tx, tz);
  if (L !== p && !(L === 6 && hash(k, line >> 4, s + 9) < .4)) return 0;
  return di === D.OLD || di === D.KATCHI ? (h < .7 ? 1 : 2) : h < .85 ? 2 : 1;
}
const rc = new Map();
export function roads(cx, cz) {
  const key = cx + ',' + cz; let r = rc.get(key); if (r) return r;
  if (rc.size > 900) rc.clear();
  const X = cx * N, Z = cz * N, w = new WFC(RSET, N, 1, N), old = [D.OLD, D.KATCHI].includes(district(X + 4, Z + 4));
  const kind = new Uint8Array(64), sock = new Uint8Array(256), ex = [], ez = [];
  for (let i = 0; i < N; i++) { ez.push([border(false, X + i, Z), border(false, X + i, Z + N)]); ex.push([border(true, X, Z + i), border(true, X + N, Z + i)]); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) kind[j * N + i] = !isLand(X + i, Z + j) ? 3 : reserved(X + i, Z + j) >= 0 ? 2 : 0;
  const may = (i, _, j, m) => {
    const t = TILES[m], a = X + i, b = Z + j;
    if (kind[j * N + i]) return m === 0;
    if (j === 0 && t[0] !== ez[i][0]) return false; if (j === N - 1 && t[2] !== ez[i][1]) return false;
    if (i === 0 && t[3] !== ex[j][0]) return false; if (i === N - 1 && t[1] !== ex[j][1]) return false;
    const c = isAveCol(a), r = isAveRow(b);
    if (c !== (t[0] === 3 || t[2] === 3) || r !== (t[1] === 3 || t[3] === 3)) return false;
    if (c && t[0] !== 3 && free(a, b - 1)) return false; if (c && t[2] !== 3 && free(a, b + 1)) return false;
    if (r && t[1] !== 3 && free(a + 1, b)) return false; if (r && t[3] !== 3 && free(a - 1, b)) return false;
    return true;
  };
  let ok = false; const s = Math.imul(cx, 7919) ^ cz;
  for (let k = 0; k < 14 && !ok; k++) ok = w.init(may) && w.run((c, q) => hash(c + k * 64, s, q), (c, m) => WT[m] * (TILES[m].includes(old ? 2 : 1) ? .3 : 1));
  for (let c = 0; c < 64; c++) {
    const i = c % N, j = c >> 3; let t = TILES[w.out[c]];
    if (!ok) { const a = isAveCol(X + i) && !kind[c] ? 3 : 0, b = isAveRow(Z + j) && !kind[c] ? 3 : 0; t = [j ? a : ez[i][0], i < N - 1 ? b : ex[j][1], j < N - 1 ? a : ez[i][1], i ? b : ex[j][0]]; }
    sock.set(t, c * 4); if (!kind[c] && (t[0] || t[1] || t[2] || t[3])) kind[c] = 1;
  }
  r = { kind, sock, ok }; rc.set(key, r); return r;
}
// kind: 0 plot, 1 road, 2 landmark, 3 beach or sea
function tile(tx, tz) { const cx = Math.floor(tx / N), cz = Math.floor(tz / N), r = roads(cx, cz), c = (tz - cz * N) * N + tx - cx * N; return { k: r.kind[c], s: r.sock.subarray(c * 4, c * 4 + 4) }; }
const lo = s => s === 0 ? 9 : s === 1 ? 2 : s === 2 ? 1 : 0;
function isRoad(s, i, j) { const inn = (v, q) => q >= lo(v) && q <= 5 - lo(v), [n, e, so, w] = s; return (inn(n, i) && j <= 2) || (inn(so, i) && j >= 3) || (inn(w, j) && i <= 2) || (inn(e, j) && i >= 3) || (inn(Math.max(n, so), i) && inn(Math.max(e, w), j)); }
// Which plot does a 4 m cell belong to? Strips beside narrow streets join the plot behind them.
function owner(gx, gz) {
  const tx = Math.floor(gx / 6), tz = Math.floor(gz / 6), t = tile(tx, tz); if (t.k === 0) return [tx, tz]; if (t.k !== 1) return null;
  const i = gx - tx * 6, j = gz - tz * 6; if (isRoad(t.s, i, j)) return null;
  const dx = i <= 2 ? -1 : 1, dz = j <= 2 ? -1 : 1;
  if (t.s[dx < 0 ? 3 : 1] === 0 && tile(tx + dx, tz).k === 0) return [tx + dx, tz];
  if (t.s[dz < 0 ? 0 : 2] === 0 && tile(tx, tz + dz).k === 0) return [tx, tz + dz];
  return tile(tx + dx, tz + dz).k === 0 ? [tx + dx, tz + dz] : null;
}
// ---------- what goes on a plot ----------
export function plotKind(tx, tz) {
  const d = district(tx, tz), h = hash(tx, tz, 21);
  if (h < .035) return 'mosque'; if (h < .075) return 'park'; if (h < .1) return 'cricket';
  if (d === D.DHA) return h < .16 ? 'park' : 'villa'; if (d === D.IND) return h < .5 ? 'yard' : 'shed'; if (d === D.FIN) return h < .7 ? 'tower' : 'old:colonial';
  if (d === D.SADDAR) return h < .86 ? 'old:colonial' : 'old:flats'; if (d === D.OLD) return 'old:old'; if (d === D.KATCHI) return h < .15 ? 'cricket' : 'old:raw';
  if (d === D.CLIF) return h < .72 ? 'old:sea' : 'villa'; return h < .74 ? 'old:flats' : h < .9 ? 'old:old' : 'villa';
}
const built = k => k.startsWith('old') || k === 'tower' || k === 'shed';

function plot(E, tx, tz, X, Z) {
  const kind = plotKind(tx, tz), R = rng(hash(tx, tz, 55)), x = (tx + .5) * T - X, z = (tz + .5) * T - Z, seed = hash(tx, tz, 56);
  if (kind === 'park') { trees(E, R, x, z, 9, 11); E.cyl(x, 0, z, 2.6, .5, '#d9cdb8'); E.cyl(x, .5, z, 2.2, .06, '#58a6b0'); for (const [a, b] of [[-6, 0], [6, 0]]) E.box(x + a, 0, z + b, .5, .5, 2, '#9a6a3f'); for (let i = 0; i < 4; i++) man(E, R, x + R() * 16 - 8, z + R() * 16 - 8); wallRing(E, x, z, 11.6, .7, '#d8ccb4'); return 1; }
  if (kind === 'cricket') { // tape-ball cricket
    E.box(x, .02, z, 2.6, .02, 15, '#d8c39a'); for (const s of [-7, 7]) for (const o of [-.14, 0, .14]) E.box(x + o, 0, z + s, .05, .75, .05, '#e8d38a');
    man(E, R, x + .5, z + 6.4, '#ffffff', Math.PI); E.box(x + .9, .4, z + 6.3, .12, .9, .06, '#d9a765', { tilt: .5 }); man(E, R, x, z - 6, '#2f9a5a', 0);
    for (let i = 0; i < 8; i++) man(E, R, x + R() * 20 - 10, z + R() * 20 - 10); if (R() < .6) E.inst('tree', x - 9, 0, z - 9, 6, 6, 6, '#6f8f45'); return 5;
  }
  if (kind === 'mosque') { mosque(E, R, x, z); return 0; }
  if (kind === 'villa') { villa(E, R, tx, tz, x, z, seed); return 1; }
  if (kind === 'yard') { yard(E, R, x, z); return 4; }
  // region: this tile plus the strips it owns in the road tiles around it
  const gx = tx * 6 - 3, gz = tz * 6 - 3, mask = new Uint8Array(144), side = new Uint8Array(144 * 4);
  const who = (i, j) => { const o = owner(gx + i, gz + j); return !o ? 0 : o[0] === tx && o[1] === tz ? 1 : built(plotKind(o[0], o[1])) ? 2 : 0; };
  const W = new Uint8Array(196); for (let j = -1; j < 13; j++) for (let i = -1; i < 13; i++) W[(j + 1) * 14 + i + 1] = who(i, j);
  const V = (i, j) => W[(j + 1) * 14 + i + 1];
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { mask[j * 12 + i] = V(i, j) === 1 ? 1 : 0; side.set([V(i + 1, j), V(i, j + 1), V(i - 1, j), V(i, j - 1)].map(v => v === 2 ? 1 : 0), (j * 12 + i) * 4); }
  if (kind === 'shed') {
    const c = ['#9fb0b3', '#c08a5e', '#7f9aa8', '#b7b19f'][(R() * 4) | 0], h = 7 + R() * 5;
    E.block(x, 0, z, 23, h, 23, 44, c, { u: 4, v: 4, roof: 44, roofc: c, seed }); E.wall(x + 11.55, 0, z, 6, 5, 0, 23, '#8d9698'); E.wall(x, 0, z + 11.55, 6, 5, 1, 23, '#8d9698');
    for (let i = -1; i <= 1; i++) E.box(x + i * 7, h, z, 3, 1.6, 22, '#d7dbd8', { taper: .4 }); if (R() < .5) { E.cyl(x + 9, h, z + 8, .9, 12, '#b56b4e', { taper: .8 }); E.cyl(x + 9, h + 9, z + 8, .92, 1, '#eee'); } return 4;
  }
  const name = kind === 'tower' ? 'tower' : kind.slice(4), st = STYLE[name], cols = new Array(144).fill(null);
  if (kind === 'tower') {
    const H = 9 + (R() * R() * 20) | 0, in0 = 3 + (R() * 2 | 0), in1 = 8 - (R() * 2 | 0), pod = 2 + (R() * 2 | 0);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) if (mask[j * 12 + i]) { const t = i >= in0 && i <= in1 && j >= in0 && j <= in1, cor = t && (i === in0 || i === in1) && (j === in0 || j === in1); cols[j * 12 + i] = t ? { min: H - (cor ? 3 : 0), max: H + (cor ? -2 : 1), plot: 1 } : { min: pod, max: pod, plot: 2 }; }
  } else {
    // cut the block into buildings two or three modules wide, in rows
    const [p0, p1] = st.plot, xs = [], zs = []; let q = 0, id = 0; const big = p0 > 8;
    for (let j = 0; j < 12; j++) { if (q-- <= 0) { id++; q = big ? 20 : 2 + (R() * 2 | 0); } zs.push(id); }
    const rows = {};
    for (let j = 0; j < 12; j++) { const r = rows[zs[j]] || (rows[zs[j]] = (() => { const a = []; let n = 0, k = 0; for (let i = 0; i < 12; i++) { if (n-- <= 0) { k++; n = p0 - 1 + (R() * (p1 - p0 + 1) | 0); } a.push(k); } return a; })()); for (let i = 0; i < 12; i++) if (mask[j * 12 + i]) { const pl = zs[j] * 16 + r[i], h = st.h[0] + (hash(pl, tx * 131 + tz, 8) * (st.h[1] - st.h[0] + 1) | 0); cols[j * 12 + i] = { min: Math.max(1, h - (big ? 0 : hash(pl, tx, 9) < .4 ? 1 : 0)), max: h, plot: pl }; } }
    if (big) for (const [i, j] of [[5, 5], [6, 5], [5, 6], [6, 6]]) if (R() < .9) cols[j * 12 + i] = { min: 1, max: 1, plot: 17 }; // light well
  }
  let ny = 3; for (const c of cols) if (c) ny = Math.max(ny, c.max + 2);
  const b = { nx: 12, nz: 12, ny, col: (i, j) => i < 0 || j < 0 || i > 11 || j > 11 ? null : cols[j * 12 + i], side: (i, j, d) => side[(j * 12 + i) * 4 + d], style: () => st };
  build(E, b, solve(b, seed), gx * M - X, gz * M - Z, seed);
  if (kind === 'tower') { const h = Math.max(...cols.map(c => c ? c.max : 0)) * F; E.isFar = true; if (R() < .5) { E.cyl(x, h, z, .25, 14, '#c9402f', { taper: .4 }); E.box(x, h + 14, z, .5, .5, .5, '#ff3b2f', { em: 3 }); } else E.block(x, h, z, 9, 4, 9, 18, '#d9d0c0'); E.isFar = false; }
  else if (R() < .11) billboard(E, R, x, ny * F - F * 1.6, z, 9, 4.5, R() < .5 ? 1 : 0, true);
  return 0;
}
const SK = ['#ffffff', '#e9e2cf', '#8fb0c9', '#5a6f86', '#b98f6b', '#2f7f6a', '#c8423a', '#d98fb0', '#6b4a7a', '#30343a'];
function man(E, R, x, z, c, yaw) { E.inst('man', x, 0, z, 1, .94 + R() * .12, 1, c || SK[(R() * SK.length) | 0], yaw ?? R() * 6.28); }
function trees(E, R, x, z, r, n) { for (let i = 0; i < n; i++) { const a = R() * 6.28, q = r * (.45 + R() * .55), s = 4.5 + R() * 3.5, p = R() < .35; E.inst(p ? 'palm' : 'tree', x + Math.cos(a) * q, 0, z + Math.sin(a) * q, s, p ? s * 1.35 : s, s, p ? '#ffffff' : ['#5f8a3e', '#78994a', '#4d7a3d', '#8a9a4c'][(R() * 4) | 0], R() * 6.28); } }
function wallRing(E, x, z, r, h, c) { E.box(x - r / 2 - 1, 0, z + r, r - 2, h, .2, c); E.box(x + r / 2 + 1, 0, z + r, r - 2, h, .2, c); E.box(x, 0, z - r, r * 2, h, .2, c); E.box(x - r, 0, z, .2, h, r * 2, c); E.box(x + r, 0, z, .2, h, r * 2, c); }
export function billboard(E, R, x, y, z, w, h, dir, roof) {
  const l = 34 + (R() * 6 | 0), o = dir === 0 || dir === 2, base = roof ? 1.4 : 7; E.isFar = true;
  for (const s of [-1, 1]) E.box(x + (o ? 0 : s * w * .32), y, z + (o ? s * w * .32 : 0), .35, base + h, .35, '#5b5f63');
  E.wall(x + (o ? .3 : 0), y + base, z + (o ? 0 : .3), w, h, o ? 0 : 1, l, '#ffffff'); E.wall(x - (o ? .3 : 0), y + base, z - (o ? 0 : .3), w, h, o ? 2 : 3, 34 + ((l - 33) % 6), '#ffffff'); E.isFar = false;
}
function mosque(E, R, x, z) {
  const c = ['#f4f1e6', '#eef3ec', '#f2ead6'][(R() * 3) | 0], g = ['#1f8a5b', '#2aa0a4', '#f2efe4'][(R() * 3) | 0]; E.isFar = true;
  E.block(x, 0, z - 2, 17, 7.5, 15, 30, c, { u: 4.25, v: 7.5, roof: 27 }); E.box(x, 7.5, z - 2, 17.6, .7, 15.6, c); E.cyl(x, 8.2, z - 2, 4.6, 1.6, c); E.dome(x, 9.8, z - 2, 4.8, 6.2, g, 1);
  for (const s of [-1, 1]) { E.dome(x + s * 6.3, 8.2, z + 3, 1.5, 2.2, g, 1); }
  const n = R() < .5 ? [-1, 1] : [1]; for (const s of n) { const X = x + s * 9.4, Z = z + 6.6; E.box(X, 0, Z, 2.6, 8, 2.6, c); E.cyl(X, 8, Z, 1, 11, c, { taper: .85 }); E.cyl(X, 15, Z, 1.5, .5, g); E.cyl(X, 19, Z, 1.4, .4, g); E.cyl(X, 19.4, Z, .8, 2.4, c); E.dome(X, 21.8, Z, 1.05, 2, g, 1); E.box(X, 19.1, Z + 1.1, .3, .3, .3, '#58ff9a', { em: 2 }); E.solid(X, Z, 3, 3, 23); }
  E.isFar = false; E.arch(x, 0, z + 5.62, 4.6, 6.6, .3, '#ffffff', 1); E.arch(x, 0, z + 5.72, 3.4, 5.6, .3, '#26463f', 1); E.round(x, z - 2, 5, 16, 6); for (let i = 0; i < 5; i++) man(E, R, x + R() * 14 - 7, z + 8 + R() * 3, '#ffffff');
}
function villa(E, R, tx, tz, x, z, seed) {
  const st = STYLE.villa, nx = 4 + (R() * 2 | 0), nz = 3 + (R() * 2 | 0), cut = R() < .6 ? 1 : 0, face = 1;
  const b = { nx, nz, ny: 5, col: (i, j) => i < 0 || j < 0 || i >= nx || j >= nz || (cut && i === 0 && j === nz - 1) ? null : { min: 1 + ((i + j) % 3 ? 1 : 0), max: 2 + (i > 1 ? 1 : 0), plot: 1 }, side: () => 0, style: () => st };
  build(E, b, solve(b, seed), x - nx * 2, z - nz * 2 - 2, seed);
  const wc = st.cols[(R() * 5) | 0], r = 11.4; E.wall(x - r / 2 - 2, 0, z + r, r - 4, 2.4, 1, 0, wc, 2, 1); E.wall(x + r / 2 + 2, 0, z + r, r - 4, 2.4, 1, 0, wc, 2, 1);
  E.box(x - r / 2 - 1.4, 0, z + r - .12, r - 2.8, 2.4, .22, wc); E.box(x + r / 2 + 1.4, 0, z + r - .12, r - 2.8, 2.4, .22, wc); E.box(x, 0, z - r, r * 2, 2.4, .22, wc); E.box(x - r, 0, z, .22, 2.4, r * 2, wc); E.box(x + r, 0, z, .22, 2.4, r * 2, wc); E.wall(x, 0, z + r, 5.6, 2.5, 1, 26, '#6b5a48');
  for (let i = 0; i < 5; i++) { const a = [[-9, 8], [9, 8], [-9, -9], [9, -9], [-9.5, 1]][i]; if (R() < .75) { const p = R() < .55, s = 4 + R() * 3; E.inst(p ? 'palm' : 'tree', x + a[0], 0, z + a[1], s, p ? s * 1.4 : s, s, p ? '#ffffff' : '#5c8a3f', R() * 6); } }
  for (let i = 0; i < 4; i++) E.dome(x + 6 + R() * 5, 2, z + r - .1, .9, .7, '#d63f8c'); // bougainvillea over the wall
  if (R() < .7) E.inst('car', x + 6, 0, z + 7, 1, 1, 1, ['#ffffff', '#20262c', '#8d959b', '#7a1f22'][(R() * 4) | 0], Math.PI / 2);
}
function yard(E, R, x, z) { const cc = ['#b5422e', '#2c6a9a', '#3f7f58', '#d08a2c', '#8c9496', '#6d3a5c']; for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { const h = R() * 4 | 0, X = x - 6 + q * 12, Z = z - 8 + r * 5; for (let k = 0; k < h; k++) crate(E, X + R() * .4, k * 2.6, Z, cc[(R() * 6) | 0], 0); if (h) E.solid(X, Z, 12, 2.5, h * 2.6); } if (R() < .4) E.inst('truck', x + 9, 0, z + 9, 1, 1, 1, '#fff', 1.57); }
export function crate(E, x, y, z, c, dir) { const w = dir ? 2.5 : 12, d = dir ? 12 : 2.5, f = E.isFar; E.isFar = true; for (const [a, b, l, s] of [[w / 2, 0, d, 0], [0, d / 2, w, 1], [-w / 2, 0, d, 2], [0, -d / 2, w, 3]]) E.wall(x + a, y, z + b, l, 2.6, s, 33, c, Math.max(1, l / 4 | 0), 1); E.wall(x, y + 2.6, z, w, d, 4, 33, c, dir ? 1 : 3, dir ? 3 : 1); E.isFar = f; }

// ---------- streets, dressed ----------
function dress(E, tx, tz, t, X, Z) {
  const R = rng(hash(tx, tz, 91)), x = (tx + .5) * T - X, z = (tz + .5) * T - Z, [n, e, s, w] = t.s, d = district(tx, tz), arms = (n > 0) + (e > 0) + (s > 0) + (w > 0);
  const ns = n && s && !e && !w, ew = e && w && !n && !s, big = Math.max(n, e, s, w);
  const at = (along, across) => ns ? [x + across, z + along] : [x + along, z + across]; const yaw = ns ? 0 : Math.PI / 2;
  const old = d === D.OLD || d === D.KATCHI || d === D.SADDAR;
  if (big === 3) {
    if (ns || ew) {
      const [lx, lz] = at(0, 0); E.isFar = true; E.cyl(lx, 0, lz, .13, 9, '#8b9296', { taper: .6 }); for (const q of [-1, 1]) { const [a, b] = at(0, q * 1.4); E.box(a, 8.9, b, ns ? 2.6 : .12, .1, ns ? .12 : 2.6, '#8b9296'); const [g, h] = at(0, q * 2.6); E.box(g, 8.78, h, .8, .14, .8, '#ffe2a8', { em: 5 }); } E.isFar = false;
      for (const q of [-8, 8]) { const [a, b] = at(q, 0), p = d === D.CLIF || d === D.DHA || d === D.GUL ? R() < .7 : R() < .3, sz = 4 + R() * 2.4; if (R() < .85) E.inst(p ? 'palm' : 'tree', a, 0, b, sz, p ? sz * 1.5 : sz, sz, p ? '#ffffff' : '#66883f', R() * 6); }
      const [hx, hz] = at(0, 0); E.box(hx, 0, hz, ns ? 1.8 : T, .32, ns ? T : 1.8, (tx + tz) & 1 ? '#c9bfa8' : '#cfc6b2');
      if (R() < .16) { const [a, b] = at(R() * 8 - 4, R() < .5 ? 11.6 : -11.6); billboard(E, R, a, 0, b, 10, 5, ns ? 1 : 0); }
      for (let i = 0; i < 6; i++) { const [a, b] = at(R() * 22 - 11, (R() < .5 ? -1 : 1) * (10.9 + R() * .8)); man(E, R, a, b); }
      if (R() < .35) { const [a, b] = at(R() * 14 - 7, 11.3); stall(E, R, a, b, yaw); }
      if (R() < .3) { const [a, b] = at(-6, -11.2); E.box(a, 0, b, ns ? 1.6 : 5, 2.6, ns ? 5 : 1.6, '#2f7f6a'); E.box(a, 2.6, b, ns ? 2.4 : 6, .15, ns ? 6 : 2.4, '#e3c04a'); }
    } else if (arms >= 3) for (const [a, b] of [[-11, -11], [11, 11]]) { E.cyl(x + a, 0, z + b, .1, 5, '#3a3f42'); E.box(x + a, 4, z + b, .4, 1.2, .4, '#23282b'); E.box(x + a, 4.75, z + b, .44, .25, .44, R() < .5 ? '#ff3a2a' : '#37e07a', { em: 3 }); }
    return;
  }
  if (!(ns || ew)) { if (arms > 1 && big === 2) { E.cyl(x + 6.3, 0, z + 6.3, .12, 8.5, '#8c857a'); if (R() < .5) stall(E, R, x - 6.6, z - 6.6, R() * 6); for (let i = 0; i < 3; i++) man(E, R, x + 6 + R(), z - 7 + R() * 3); } return; }
  const half = big === 1 ? 3.7 : 6.6, [px, pz] = at(0, half);
  E.cyl(px, 0, pz, .13, 8.6, '#8c857a', { taper: .7 }); E.box(px, 7.6, pz, ns ? 1.9 : .12, .12, ns ? .12 : 1.9, '#6f685e');
  if (R() < .3) { E.cyl(px, 5.4, pz, .42, 1.1, '#8f979a'); }
  { const [a, b] = at(0, half - 1.2); E.box(a, 7.1, b, .55, .12, .55, '#ffdca0', { em: 5 }); }
  // the cables: along the street, and across to whoever needs power
  const nt = ns ? tile(tx, tz + 1) : tile(tx + 1, tz), same = ns ? nt.s[0] === big && nt.s[2] === big && !nt.s[1] && !nt.s[3] : nt.s[1] === big && nt.s[3] === big && !nt.s[0] && !nt.s[2];
  if (nt.k === 1 && same) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * .5, y = 7.7 - (i % 2) * .7, [a, b] = at(0, half + o * .8), [g, h] = at(T, half + o * .8); E.wire(a, y, b, g, y, h, .5 + R() * .6); }
  if (old) for (let i = 0; i < 3; i++) { const [a, b] = at(0, half), [g, h] = at(R() * 20 - 10, -half - .4); E.wire(a, 7.4, b, g, 5 + R() * 3, h, .3 + R() * .5); }
  if (big === 1 && R() < .45) { const s0 = R() * 14 - 7, cs = R() < .5 ? ['#0f7a43', '#ffffff'] : ['#e23b6d', '#f7c52a', '#2aa3a8', '#ffffff']; for (let k = 0; k < 9; k++) { const u = k / 8, [a, b] = at(s0 + k * .5, -3.6 + u * 7.2); E.box(a, 5.6 - 4 * u * (1 - u) * .9, b, ns ? .5 : .03, .55, ns ? .03 : .5, cs[k % cs.length], { taper: .1, tilt: Math.PI * 0 }); } const [a, b] = at(s0, -3.7), [g, h] = at(s0 + 4, 3.7); E.wire(a, 6.2, b, g, 6.2, h, .9); }
  const nv = big === 1 ? 3 : 5;
  for (let i = 0; i < nv; i++) if (R() < .72) {
    const sd = R() < .5 ? -1 : 1, [a, b] = at(-10 + i * (20 / nv) + R() * 2, sd * (big === 1 ? 2.5 : 4.4)), k = R();
    if (k < .5 || big === 1) for (let q = 0; q < (R() * 3 | 0) + 1; q++) E.inst('bike', a + (ns ? 0 : q * .8), 0, b + (ns ? q * .8 : 0), 1, 1, 1, ['#c22b2b', '#23262a', '#2857a5'][(R() * 3) | 0], yaw + 1.3 + R() * .3);
    else if (k < .7) E.inst('rick', a, 0, b, 1, 1, 1, '#ffffff', yaw + (sd > 0 ? Math.PI : 0)); else E.inst('car', a, 0, b, 1, 1, 1, ['#f1efe8', '#c9ccce', '#7f8b94', '#a32a2a', '#2c4f6e', '#d9c9a0'][(R() * 6) | 0], yaw + (sd > 0 ? Math.PI : 0));
  }
  for (let i = 0; i < (old ? 7 : 3); i++) { const [a, b] = at(R() * 22 - 11, (R() < .5 ? -1 : 1) * (big === 1 ? 1 + R() * 2 : 5.8 + R() * 1.4)); man(E, R, a, b); }
  if (R() < (old ? .5 : .16)) { const [a, b] = at(R() * 16 - 8, -half + .5); stall(E, R, a, b, yaw + 1.57); }
  if (R() < .07 && big === 2) { const [a, b] = at(6, 5.6); E.inst('tree', a, 0, b, 5, 5, 5, '#6b8c42', R() * 6); }
}
function stall(E, R, x, z, yaw) { const g = ['#e98a1f', '#d23b2f', '#f2cf3a', '#6fa544'][(R() * 4) | 0]; E.inst('stall', x, 0, z, 1, 1, 1, g, yaw); if (R() < .8) E.inst('umbrella', x + .3, 0, z + .2, 2.6, 2.7, 2.6, ['#d8372f', '#1f8d8a', '#f0b21c', '#7a3fa0'][(R() * 4) | 0], R() * 6); man(E, R, x + 1.1, z + .8); man(E, R, x - 1.2, z - .4); }

// ---------- one chunk ----------
export function genChunk(cx, cz) {
  const E = new Emit(), X = cx * C, Z = cz * C, r = roads(cx, cz), ground = new Float32Array(64 * 9); let g = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, tx = cx * N + i, tz = cz * N + j, k = r.kind[c], s = r.sock.subarray(c * 4, c * 4 + 4); if (k === 3) continue;
    let base = 0; const d = district(tx, tz);
    if (k === 0) base = plot(E, tx, tz, X, Z); else if (k === 2) base = LAND[reserved(tx, tz)].g; else { dress(E, tx, tz, { k, s }, X, Z); base = d === D.IND ? 4 : 0; }
    ground.set([(i + .5) * T, (j + .5) * T, s[0], s[1], s[2], s[3], base, hash(tx, tz, 3), d === D.KATCHI ? 1 : d === D.OLD ? .7 : d === D.DHA || d === D.FIN ? .1 : .4], g); g += 9;
  }
  for (const l of LAND) if (l.cx === cx && l.cz === cz) { E.ox = l.x - X; E.oz = l.z - Z; E.isFar = true; landmark(l.id, E); E.isFar = false; E.ox = E.oz = 0; }
  extras(E, cx, cz);
  const o = E.finish(); o.ground = ground.slice(0, g); o.cx = cx; o.cz = cz; o.kind = r.kind; o.sock = r.sock; return o;
}
export function buffers(o) { return [...(o.dk ? [o.dk.buffer] : []), o.walls.buffer, o.wires.buffer, o.h.buffer, o.ground.buffer, ...Object.values(o.near).map(a => a.buffer), ...Object.values(o.far).map(a => a.buffer)]; }
