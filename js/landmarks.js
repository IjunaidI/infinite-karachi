// Hand-built landmarks, from the same few primitives. Everything is centred on 0,0; south (+z) is the front.
import { C, M, F, hash, rng, coast, EXTRA, LAND } from './base.js';
import { crate } from './city.js';
const TAU = Math.PI * 2;
const ring = (n, f, o = 0) => { for (let i = 0; i < n; i++) { const a = (i + o) / n * TAU; f(Math.cos(a), Math.sin(a), a, i); } };
const dirs = f => [[1, 0, 0], [0, 1, 1], [-1, 0, 2], [0, -1, 3]].forEach(a => f(...a));
function folk(E, R, n, r0, r1) { const f = E.isFar; E.isFar = false; for (let i = 0; i < n; i++) { const a = R() * TAU, q = r0 + R() * (r1 - r0); E.inst('man', Math.cos(a) * q, 0, Math.sin(a) * q, 1, 1, 1, ['#fff', '#c94f3a', '#2f7f6a', '#6b86a8', '#e8c8d8', '#33363c'][(R() * 6) | 0], R() * 6); } E.isFar = f; }
const tree = (E, x, z, s, c = '#5f8a3e') => E.inst('tree', x, 0, z, s, s, s, c, x * 3 + z), palm = (E, x, z, s) => E.inst('palm', x, 0, z, s, s * 1.5, s, '#ffffff', x + z * 2);
function clock(E, x, y, z, w, col) { dirs((a, b, d) => E.wall(x + a * w / 2 * 1.01, y, z + b * w / 2 * 1.01, w * .72, w * .72, d, 46, col || '#ffffff')); }
const spire = (E, x, y, z, w, h, c) => E.box(x, y, z, w, h, w, c, { taper: .02 });

const B = {
  mazar(E) {
    const R = rng(.31), W = '#f7f4ec', w2 = '#e6e0d2';
    // stepped marble platform
    for (let i = 0; i < 5; i++) E.box(0, i * .8, 0, 66 - i * 3, .8, 66 - i * 3, i % 2 ? w2 : W); E.solid(0, 0, 66, 66, .8); E.solid(0, 0, 60, 60, 2.4); E.solid(0, 0, 54, 54, 4);
    E.wall(0, 4.02, 0, 54, 54, 4, 29, '#ffffff', 9, 9);
    dirs((a, b, d) => { for (let i = 0; i < 9; i++) E.box(a * (34.5 - i * 1.1), i * .45, b * (34.5 - i * 1.1), a ? 1.2 : 14, .45, a ? 14 : 1.2, W); });
    // the tomb: walls lean in, a tall pointed arch on each side, one plain dome
    E.box(0, 4, 0, 31, 21, 31, W, { taper: .82 }); E.box(0, 25, 0, 26, .9, 26, w2);
    const lean = -Math.atan(31 * .09 / 21);
    dirs((a, b, d) => { E.arch(a * 15.35, 4, b * 15.35, 13.4, 17.6, .9, '#ffffff', d, lean); E.arch(a * 15.75, 4, b * 15.75, 10.6, 15.2, .9, '#6d5a3e', d, lean); E.arch(a * 16, 4, b * 16, 5, 8.6, .9, '#c79a4a', d, lean); });
    E.cyl(0, 25.9, 0, 11.6, 1.6, W); E.dome(0, 27.5, 0, 11.9, 13.2, W); E.cyl(0, 40.4, 0, .22, 3.4, '#d9b24c', { taper: .2 });
    E.solid(0, 0, 28, 28, 26); E.round(0, 0, 12, 41, 13);
    ring(4, (c, s) => { E.cyl(c * 34, 4, s * 34, .2, 7, '#c9c4b6'); E.box(c * 34, 11, s * 34, 1.2, .3, 1.2, '#fff1cf', { em: 6 }); }, .5);
    // gardens: a run of fountains down the south axis
    for (let i = 0; i < 4; i++) { const z = 41 + i * 8.2; E.box(0, 0, z, 9, .5, 6.4, w2); E.box(0, .5, z, 8, .06, 5.4, '#4fa3b5'); for (const q of [-2.5, 0, 2.5]) E.inst('jet', q, .5, z, .9, 2.4, .9, '#dff4f8'); }
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { palm(E, s * 9, 38 + i * 3.1, 4.6); } for (let i = 0; i < 60; i++) { const a = R() * TAU, q = 45 + R() * 26, x = Math.cos(a) * q, z = Math.sin(a) * q; if (Math.abs(x) > 12 && Math.abs(x) < 69 && Math.abs(z) < 69) tree(E, x, z, 4 + R() * 3.4, R() < .5 ? '#5f8a3e' : '#79994a'); }
    dirs((a, b) => { E.box(a * 71, 0, b * 71, a ? .5 : 142, 1.2, a ? 142 : .5, w2); }); folk(E, R, 40, 36, 60);
  },
  empress(E) {
    const R = rng(.6), S = '#dcb983', S2 = '#c99f68', RF = '#a9563b';
    for (const [x, z, w, d] of [[0, 24, 96, 13], [0, -24, 96, 13], [-41, 0, 14, 36], [41, 0, 14, 36]]) {
      E.block(x, 0, z, w, 8.4, d, 14, S, { u: 4.4, v: 8.4, roof: 28 }); E.box(x, 8.4, z, w + 1, .7, d + 1, S2);
      if (w > d) { E.box(x, 9.1, z, w - 2, 4.4, d - 1, RF, { taper: .86 }); } else E.box(x, 9.1, z, w - 1, 4.4, d - 2, RF, { taper: .5 });
      E.solid(x, z, w, d, 12);
    }
    E.block(0, 0, 0, 30, 6, 20, 13, S, { u: 5, v: 6, roof: 28 }); E.box(0, 6, 0, 31, 4, 21, RF, { taper: .5 });
    // central clock tower over the entrance
    E.block(0, 0, 31, 13, 15, 9, 15, S, { u: 4.3, v: 7.5 }); E.arch(0, 0, 35.55, 5.6, 9.5, .4, '#f0d9ae', 1); E.arch(0, 0, 35.7, 4.3, 8.3, .4, '#2d221a', 1);
    E.block(0, 15, 31, 9, 17, 9, 15, S, { u: 4.5, v: 8.5 }); E.box(0, 32, 31, 10.4, 1, 10.4, S2); clock(E, 0, 24, 31, 9.1); E.block(0, 33, 31, 7.4, 5, 7.4, 14, S, { u: 3.7, v: 5 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { E.cyl(a * 4.8, 15, 31 + b * 4.8, .8, 18, S2); spire(E, a * 4.8, 33, 31 + b * 4.8, 1.5, 4, S); }
    E.box(0, 38, 31, 8, 9, 8, '#8d5c44', { taper: .05 }); E.cyl(0, 46, 31, .1, 4, '#d9b24c'); E.solid(0, 31, 11, 9, 38);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { E.block(a * 47, 0, b * 24, 8, 13, 14, 15, S, { u: 4, v: 6.5 }); E.box(a * 47, 13, b * 24, 9, 6, 15, RF, { taper: .1 }); E.solid(a * 47, b * 24, 8, 14, 15); }
    E.isFar = false; for (let i = 0; i < 26; i++) { const x = -50 + R() * 100, z = 38 + R() * 8; E.inst('stall', x, 0, z, 1, 1, 1, ['#e98a1f', '#d23b2f', '#6fa544', '#f2cf3a'][(R() * 4) | 0], R() * 6); E.inst('umbrella', x, 0, z, 2.8, 2.8, 2.8, ['#d8372f', '#1f8d8a', '#f0b21c', '#e6e0d0'][(R() * 4) | 0]); } for (let i = 0; i < 60; i++) E.inst('man', -55 + R() * 110, 0, 36 + R() * 11, 1, 1, 1, ['#ffffff', '#c94f3a', '#2f7f6a', '#6b86a8'][(R() * 4) | 0], R() * 6); E.isFar = true;
  },
  frere(E) {
    const R = rng(.2), S = '#e6c690', S2 = '#d1a766', G = '#7c8a8c';
    E.block(0, 0, 0, 40, 14, 17, 15, S, { u: 5, v: 7 }); E.box(0, 14, 0, 41.4, .8, 18.4, S2); E.box(0, 14.8, 0, 40, 8, 17, G, { taper: .28 }); E.solid(0, 0, 40, 17, 17);
    // open verandah on pointed arches
    for (const s of [-1, 1]) { E.box(0, 7, s * 11.4, 42, .8, 6, S2); E.solid(0, s * 11.4, 42, 6, 7.8); for (let i = -4; i <= 4; i++) { E.cyl(i * 4.8, 0, s * 13.8, .38, 5, '#efdcb4'); if (i < 4) { E.arch(i * 4.8 + 2.4, 0, s * 13.9, 4.6, 6.9, .3, S, s > 0 ? 1 : 3); E.arch(i * 4.8 + 2.4, 0, s * 14, 3.7, 6.1, .34, '#4a3626', s > 0 ? 1 : 3); } } }
    // octagonal tower with the iron crown
    E.cyl(-15, 0, 9, 4.4, 26, S); E.cyl(-15, 26, 9, 5, 1, S2); for (let k = 0; k < 3; k++) ring(8, (c, s, a) => { E.inst('arch', -15 + c * 4.2, 6 + k * 7, 9 + s * 4.2, 1.5, 4.6, .5, '#3a2a20', Math.PI / 2 - a); });
    E.cyl(-15, 27, 9, 3.6, 5, S); E.cyl(-15, 32, 9, 4.2, .6, S2); E.cyl(-15, 32.6, 9, 3.8, 11, '#5f6f72', { taper: .03 }); ring(8, (c, s) => E.box(-15 + c * 4.6, 27, 9 + s * 4.6, .35, 2.6, .35, S2, { taper: .1 })); E.solid(-15, 9, 8, 8, 32);
    E.block(15, 0, 8, 9, 17, 9, 15, S, { u: 4.5, v: 5.6 }); E.box(15, 17, 8, 9.6, 9, 9.6, G, { taper: .05 }); E.solid(15, 8, 9, 9, 20);
    for (const x of [-20, -7, 7, 20]) for (const s of [-1, 1]) spire(E, x, 14.8, s * 8.4, 1.2, 4, S2);
    for (let i = 0; i < 46; i++) { const a = R() * TAU, q = 32 + R() * 26, x = Math.cos(a) * q, z = Math.sin(a) * q; if (Math.abs(x) > 6) (R() < .25 ? palm : tree)(E, x, z, 5 + R() * 4); } for (let i = 0; i < 5; i++) { E.cyl(0, 0, 26 + i * 7, 2, .4, '#d9cdb8'); E.dome(0, .4, 26 + i * 7, 1.7, .9, ['#d63f6c', '#f0b21c'][i % 2]); } folk(E, R, 34, 20, 52);
  },
  tower(E) {
    const S = '#dcbc88', S2 = '#c79c62', R = rng(.9);
    E.box(0, 0, 0, 14, .5, 14, '#cfc3ab'); E.box(0, .5, 0, 11, .5, 11, '#c6b89c'); E.solid(0, 0, 12, 12, 1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { E.box(a * 3, 1, b * 3, 2.2, 10, 2.2, S); E.box(a * 4.2, 1, b * 4.2, 1.1, 12, 1.1, S2, { taper: .7 }); spire(E, a * 4.2, 13, b * 4.2, 1.2, 4, S); }
    dirs((a, b, d) => { E.arch(a * 3.9, 1, b * 3.9, 4.2, 9, .4, S2, d); E.arch(a * 4.05, 1, b * 4.05, 3, 7.6, .3, '#33261c', d); });
    E.box(0, 10, 0, 8.4, 1, 8.4, S2); E.block(0, 11, 0, 6.6, 7, 6.6, 15, S, { u: 3.3, v: 7 }); E.box(0, 18, 0, 7.4, .6, 7.4, S2); E.box(0, 18.6, 0, 6, 4.8, 6, S); clock(E, 0, 18.9, 0, 6.05); E.box(0, 23.4, 0, 7, .6, 7, S2);
    for (const a of [-1, 1]) for (const b of [-1, 1]) spire(E, a * 3, 24, b * 3, .9, 3.4, S); E.box(0, 24, 0, 5, 7.5, 5, S2, { taper: .04 }); E.cyl(0, 31, 0, .08, 2, '#d9b24c'); E.solid(0, 0, 8, 8, 28); folk(E, R, 30, 9, 20);
  },
  plaza(E) {
    const c = '#e9e2d0'; E.cyl(0, 0, 0, 27, 7, '#cdbf9f'); E.cyl(0, 7, 0, 28, .8, c); E.round(0, 0, 27.5, 7.8); ring(30, (x, z, a) => E.box(x * 27.2, 0, z * 27.2, .5, 7, 1.4, c, { yaw: -a + Math.PI / 2 }));
    E.cyl(0, 7, 0, 15.4, 86, '#58626a'); ring(40, (x, z, a) => E.box(x * 15.9, 7.8, z * 15.9, .55, 84, 1.7, c, { yaw: -a + Math.PI / 2 })); for (let i = 1; i < 23; i++) E.cyl(0, 7.8 + i * 3.7, 0, 15.95, .55, '#d5cbb4');
    E.cyl(0, 91, 0, 17, 2.2, c); E.cyl(0, 93, 0, 9, 5, '#cdbf9f'); E.cyl(0, 98, 0, .3, 14, '#c9402f', { taper: .3 }); E.box(0, 112, 0, .7, .7, .7, '#ff3b2f', { em: 4 }); E.round(0, 0, 16.6, 93); ring(12, (x, z) => palm(E, x * 32, z * 32, 5)); folk(E, rng(.4), 30, 29, 35);
  },
  mohatta(E) {
    const P = '#d99a86', Y = '#e8cb92', R = rng(.71), G = '#c9b9a4';
    E.box(0, 0, 0, 50, 1, 36, Y); E.block(0, 1, 0, 42, 7, 28, 32, P, { u: 4.2, v: 7, roof: 28 }); E.box(0, 8, 0, 43.4, .6, 29.4, Y); E.block(0, 8.6, 0, 42, 6, 28, 32, P, { u: 4.2, v: 6, roof: 28 }); E.box(0, 14.6, 0, 43.4, .8, 29.4, Y); E.solid(0, 0, 42, 28, 15.4);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { E.cyl(a * 21, 0, b * 14, 3.6, 17, P); E.cyl(a * 21, 8, b * 14, 3.9, .6, Y); E.cyl(a * 21, 17, b * 14, 4.2, .6, Y); ring(8, (c, s) => E.cyl(a * 21 + c * 3, 17.6, b * 14 + s * 3, .22, 2.8, Y)); E.cyl(a * 21, 20.4, b * 14, 4, .4, Y); E.dome(a * 21, 20.8, b * 14, 3.5, 5, G, 1); E.solid(a * 21, b * 14, 7, 7, 21); }
    for (const x of [-8, 0, 8]) { const r = x ? 3 : 4.6; E.cyl(x, 15.4, 4, r, x ? 2 : 3, P); E.cyl(x, x ? 17.4 : 18.4, 4, r + .4, .4, Y); E.dome(x, x ? 17.8 : 18.8, 4, r + .2, x ? 4 : 6.6, G, 1); } E.round(0, 4, 5, 25, 6);
    E.block(0, 1, 17, 14, 8, 7, 32, Y, { u: 3.5, v: 8 }); E.arch(0, 1, 20.7, 5.4, 7.4, .4, '#f3dcae', 1); E.arch(0, 1, 20.85, 4, 6.4, .4, '#2f3f46', 1); E.dome(0, 9, 17, 2.6, 3.6, G, 1); E.solid(0, 17, 14, 7, 9);
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; (i % 3 ? palm : tree)(E, s * (30 + R() * 14), -30 + i * 2.4, 4.6 + R() * 2); } for (let i = 0; i < 4; i++) E.box(0, .02, 24 + i * 3, 6, .04, 1.6, '#4fa3b5'); folk(E, R, 24, 24, 34);
  },
  talwar(E) {
    E.cyl(0, 0, 0, 17, .4, '#cfc3ab'); E.cyl(0, .4, 0, 14, .4, '#5f8f45'); E.cyl(0, .8, 0, 7, 1.6, '#efe9dc'); E.round(0, 0, 7, 2.4);
    ring(3, (c, s, a) => { const x = c * 3.2, z = s * 3.2, y = -a + Math.PI / 2; E.box(x, 2.4, z, 2.5, 1.2, 1.5, '#d8d0bf', { yaw: y }); E.box(x, 3.6, z, 1.9, 15.5, .95, '#fbf9f3', { yaw: y, taper: .62 }); E.box(x, 19.1, z, 1.18, 5, .6, '#fbf9f3', { yaw: y, taper: .03 }); E.box(x, 6.4, z, 3.2, .7, 1.4, '#e4ddcc', { yaw: y }); for (let k = 0; k < 3; k++) E.box(x + c * .55, 8.5 + k * 2.6, z + s * .55, .5, 1.6, .2, '#3f6f58', { yaw: y }); E.solid(x, z, 3, 3, 22); }, .25);
    ring(16, (c, s, a, i) => E.dome(c * 11, .8, s * 11, 1.1, .8, ['#d63f6c', '#f0b21c', '#ffffff'][i % 3])); ring(6, (c, s) => { E.box(c * 9, .8, s * 9, .5, .3, .5, '#fff1cf', { em: 6 }); }); folk(E, rng(.8), 14, 16, 21);
  },
  tooba(E) {
    const W = '#f8f6f0', R = rng(.52);
    E.cyl(0, 0, 0, 40, .8, '#e6e0d2'); E.round(0, 0, 40, .8); E.cyl(0, .8, 0, 34, 2.6, W); ring(48, (c, s, a) => { E.inst('arch', c * 33.9, .8, s * 33.9, 2.7, 3.4, .5, '#5d8f95', Math.PI / 2 - a); });
    E.dome(0, 2.6, 0, 33.6, 14.4, W); E.round(0, 0, 33.6, 17, 14); ring(24, (c, s) => E.dome(c * 21, 13.2, s * 21, .5, .5, '#9fd4dc')); E.cyl(0, 16.8, 0, .8, .8, '#d9b24c'); E.cyl(0, 17.5, 0, .15, 3, '#d9b24c');
    E.box(33, 0, 33, 5, 2, 5, W); E.box(33, 2, 33, 2.4, 34, 2.4, W, { taper: .55 }); E.box(33, 27, 33, 3.6, .5, 3.6, W); E.box(33, 36, 33, 1.3, 5, 1.3, '#d9b24c', { taper: .05 }); E.solid(33, 33, 3, 3, 37);
    E.block(0, 0, 40, 16, 5, 10, 30, W, { u: 4, v: 5 }); for (let i = 0; i < 40; i++) { const a = R() * TAU, q = 46 + R() * 12, x = Math.cos(a) * q, z = Math.sin(a) * q; if (Math.abs(x) > 10 && Math.max(Math.abs(x), Math.abs(z)) < 58) (R() < .5 ? palm : tree)(E, x, z, 4.5 + R() * 2.4); } for (let i = 0; i < 3; i++) { E.box(0, 0, 50 + i * 3, 10, .3, 2, '#4fa3b5'); } folk(E, R, 40, 41, 52);
  },
  stadium(E) {
    const R = rng(.44), n = 40; E.cyl(0, 0, 0, 46, .12, '#6f9a45'); for (let i = 1; i < 6; i++) E.cyl(0, .12 + i * .012, 0, 46 - i * 7, .012, i % 2 ? '#7ba84d' : '#6f9a45'); E.box(0, .2, 0, 3.2, .04, 21, '#d9c290');
    for (const s of [-10, 10]) for (const o of [-.14, 0, .14]) E.box(o, .2, s, .05, .8, .05, '#f2e2a0'); ring(56, (c, s) => E.box(c * 44, .1, s * 44, 1.2, .5, 1.2, ['#1f8a5b', '#ffffff'][(Math.abs(c * 91) | 0) % 2]));
    ring(n, (c, s, a, i) => { const y = -a + Math.PI / 2, cc = ['#1f7f56', '#e9e4d6', '#2b9a69', '#d9b24c'][i % 4]; for (let k = 0; k < 5; k++) E.box(c * (49.5 + k * 2.9), 0, s * (49.5 + k * 2.9), 8.1 + k * .5, 2 + k * 2.2, 3, k === 4 ? '#d6ccb8' : cc, { yaw: y }); if (i % 2) E.box(c * 60, 14.5, s * 60, 9.4 * 2, .35, 9, '#eef1ee', { yaw: y, tilt: -.12 }); if (i % 2) E.box(c * 63.5, 0, s * 63.5, .6, 14.6, .6, '#b9b2a4'); for (let q = 0; q < 5; q++) { const rr = 50 + q * 2.9, aa = a + (R() - .5) * .13; E.inst('man', Math.cos(aa) * rr, 2 + q * 2.2, Math.sin(aa) * rr, 1, .85, 1, ['#1f8a5b', '#ffffff', '#1f8a5b', '#f2b41b'][(R() * 4) | 0], y + Math.PI); } });
    for (let k = 0; k < 90; k++) { const a = k / 90 * TAU; for (let q = 0; q < 5; q++) E.solid(Math.cos(a) * (49.5 + q * 2.9), Math.sin(a) * (49.5 + q * 2.9), 4, 4, 2 + q * 2.2); }
    ring(6, (c, s, a) => { E.box(c * 67, 0, s * 67, 1.2, 40, 1.2, '#cfd4d3', { taper: .5 }); E.box(c * 66, 39, s * 66, 8, 6, .8, '#fff7df', { yaw: -a + Math.PI / 2, tilt: .2, em: 4 }); E.solid(c * 67, s * 67, 3, 3, 44); }, .5);
    E.inst('man', .6, .2, 8.8, 1, 1, 1, '#1f8a5b', 3.1); E.inst('man', -.6, .2, -12, 1, 1, 1, '#2b5fb0', 0); for (let i = 0; i < 10; i++) { const a = R() * TAU, q = 12 + R() * 28; E.inst('man', Math.cos(a) * q, .1, Math.sin(a) * q, 1, 1, 1, '#2b5fb0', R() * 6); }
  },
  port(E) {
    const R = rng(.15), cc = ['#b5422e', '#2c6a9a', '#3f7f58', '#d08a2c', '#8c9496', '#6d3a5c', '#e8e2d2'];
    for (let r = 0; r < 7; r++) for (let q = 0; q < 8; q++) { const h = Math.min(5, R() * 6 | 0), x = -56 + q * 13, z = -48 + r * 9; if (q === 4) continue; for (const o of [0, 2.7]) for (let k = 0; k < h; k++) crate(E, x, k * 2.6, z + o, cc[(R() * 7) | 0], 0); if (h) E.solid(x, z + 1.3, 12, 5.4, h * 2.6); }
    for (const x of [-44, 4, 48]) { const c = x === 4 ? '#c8372d' : '#2a6fa8'; for (const a of [-1, 1]) for (const b of [-1, 1]) E.box(x + a * 8, 0, 34 + b * 9, 1.5, 34, 1.5, c); for (const b of [-1, 1]) { E.box(x, 12, 34 + b * 9, 17, 1.4, 1.2, c); E.box(x, 33, 34 + b * 9, 17, 1.8, 1.4, c); } for (const a of [-3, 3]) E.box(x + a, 35, 46, 1.2, 1.8, 74, c); E.box(x, 34, 34, 8, 16, 2, c, { taper: .5 }); for (const s of [-1, 1]) E.box(x, 42.5, 46 + s * 15, .4, .4, 31, '#e8e2d2', { tilt: s * .42 }); E.box(x, 31, 54, 4, 3.4, 5, '#f2efe6'); E.cyl(x, 14, 60, .06, 18, '#333'); crate(E, x, 11.4, 60, cc[(R() * 7) | 0], 0); E.box(x, 50, 34, .7, .7, .7, '#ff3b2f', { em: 4 }); E.solid(x, 34, 18, 20, 36); }
  }
};
// the lighthouse and the wheel's plinth, for the real map
B.manora = E => { for (let i = 0; i < 7; i++) E.cyl(0, i * 4, 0, 3.6 - i * .24, 4, i % 2 ? '#1d2326' : '#f4f1e8', { taper: .93 }); E.cyl(0, 28, 0, 3.2, .5, '#1d2326'); E.cyl(0, 28.5, 0, 1.5, 3, '#fff3cf', { em: 6 }); E.dome(0, 31.5, 0, 1.9, 1.8, '#b5422e'); E.solid(0, 0, 6, 6, 30); E.box(11, 0, 4, 8, 4, 6, '#efe6d0'); E.box(11, 4, 4, 9, 2.4, 7, '#b5563b', { taper: .3 }); };
B.wheel = () => { };
export function landmark(id, E) { B[id]?.(E); }
export function realExtras(E, cx, cz, sea, beachy) {
  const X = cx * C, Z = cz * C, R = rng(hash(cx, cz, 177)), m = sea(X + C / 2, Z + C / 2); if (m < -230) return; const cols = ['#d8372f', '#1f8d8a', '#f0b21c', '#7a3fa0', '#ffffff'], f = E.isFar;
  if (m > 60) { E.isFar = true; const n = m < 340 ? R() * 4 | 0 : R() < .3 ? 1 : 0; for (let i = 0; i < n; i++) { const x = R() * C, z = R() * C; if (sea(X + x, Z + z) > 45) E.inst('boat', x, -.5, z, 1, 1, 1, cols[(R() * 4) | 0], R() * 6); } if (m > 330 && R() < .035) ship(E, C / 2, C / 2, R); }
  else { E.isFar = false; for (let i = 0; i < 170; i++) { const x = R() * C, z = R() * C, s = sea(X + x, Z + z), b = beachy(X + x, Z + z), k = R(); if (s > -7 || s < -8 - 50 * b || b < .3) continue;
    if (k < .5) E.inst('man', x, 0, z, 1, 1, 1, cols[(R() * 5) | 0], R() * 6); else if (k < .62) { E.inst('umbrella', x, 0, z, 3, 2.7, 3, cols[(R() * 5) | 0]); E.box(x + .6, 0, z, .7, .45, 1.6, '#d9d2c0'); } else if (k < .71) E.inst('camel', x, 0, z, 1, 1, 1, cols[(R() * 3) | 0], R() * 6); else if (k < .78) E.inst('stall', x, 0, z, 1, 1, 1, cols[(R() * 3) | 0], R() * 6); else if (k < .82) E.inst('bike', x, 0, z, 1, 1, 1, '#c22b2b', R() * 6); }
    for (let i = 0; i < 6; i++) { const x = R() * C, z = R() * C, s = sea(X + x, Z + z); if (s > 6 && s < 40 && beachy(X + x, Z + z) < .2) E.inst('boat', x, -.7, z, 1, 1, 1, cols[(R() * 4) | 0], R() * 6); } }
  E.isFar = f;
}

// things that are not on plots: the beach, the lighthouse island, boats
export function extras(E, cx, cz) {
  const X = cx * C, Z = cz * C, R = rng(hash(cx, cz, 77)), zc = coast(X + C / 2), f = E.isFar;
  if (cz === 5) {
    E.isFar = false; const cols = ['#d8372f', '#1f8d8a', '#f0b21c', '#7a3fa0', '#ffffff'], busy = Math.abs(cx) < 4 ? 1 : .35;
    for (let i = 0; i < 70 * busy; i++) { const x = R() * C, z = coast(X + x) - 60 + R() * 52 - Z, k = R();
      if (k < .5) E.inst('man', x, 0, z, 1, 1, 1, cols[(R() * 5) | 0], R() * 6); else if (k < .62) { E.inst('umbrella', x, 0, z, 3, 2.7, 3, cols[(R() * 5) | 0]); E.box(x + .6, 0, z, .7, .45, 1.6, '#d9d2c0'); E.box(x - .7, 0, z + .4, .7, .45, 1.6, '#d9d2c0'); } else if (k < .72) E.inst('camel', x, 0, z, 1, 1, 1, cols[(R() * 3) | 0], R() * 6); else if (k < .8) E.inst('stall', x, 0, z, 1, 1, 1, cols[(R() * 3) | 0], R() * 6); else if (k < .86) E.inst('bike', x, 0, z, 1, 1, 1, '#c22b2b', R() * 6); }
    E.isFar = true; for (let i = 0; i < 9; i++) { const x = (i + .5) * C / 9; E.inst('palm', x, 0, coast(X + x) - 68 - Z, 5, 7.6 + R() * 2, 5, '#ffffff', R() * 6); }
    for (let i = 0; i < 4; i++) { const x = (i + .5) * C / 4, z = coast(X + x) - 71 - Z; E.cyl(x, 0, z, .12, 8, '#8b9296'); E.box(x, 8, z, 1.6, .16, .5, '#ffe2a8', { em: 5 }); }
  }
  if (cz >= 6 && cz < 14) { E.isFar = true; const n = R() * 5 | 0; for (let i = 0; i < n; i++) { const x = R() * C, z = R() * C; if (Z + z > coast(X + x) + 50) E.inst('boat', x, -.5, z, 1, 1, 1, ['#2f8f9a', '#d8372f', '#f0b21c', '#3f7f58'][(R() * 4) | 0], R() * 6); } if (R() < .1 && cz > 7) ship(E, C / 2, C / 2, R); }
  const m = EXTRA[1]; if (Math.floor(m.x / C) === cx && Math.floor(m.z / C) === cz) { E.isFar = true; const x = m.x - X, z = m.z - Z; E.cyl(x, -3, z, 40, 4.4, '#c9a873', { taper: .7 }); E.dome(x, .6, z, 26, 4, '#b99a66'); E.round(x, z, 26, 4.6, 4); for (let i = 0; i < 7; i++) { const w = i % 2 ? '#1d2326' : '#f4f1e8'; E.cyl(x, 4 + i * 4, z, 3.6 - i * .24, 4, w, { taper: .93 }); } E.cyl(x, 32, z, 3.2, .5, '#1d2326'); E.cyl(x, 32.5, z, 1.5, 3, '#fff3cf', { em: 6 }); E.dome(x, 35.5, z, 1.9, 1.8, '#b5422e'); E.solid(x, z, 6, 6, 33); E.box(x + 12, 3.4, z + 4, 8, 4, 6, '#efe6d0'); E.box(x + 12, 7.4, z + 4, 9, 2.4, 7, '#b5563b', { taper: .3 }); for (let i = 0; i < 9; i++) E.inst('palm', x + Math.cos(i) * 20, 2, z + Math.sin(i) * 20, 5, 7.5, 5, '#ffffff', i); }
  E.isFar = f;
}
function ship(E, x, z, R) { const cc = ['#b5422e', '#2c6a9a', '#3f7f58', '#d08a2c', '#e8e2d2']; E.box(x, -2, z, 92, 9, 17, '#7a2b26'); E.box(x, 5, z, 94, 2.4, 17.6, '#20303a'); E.box(x + 50, -1, z, 12, 8.4, 11, '#20303a', { taper: .9 }); E.box(x - 38, 7, z, 9, 15, 15, '#f2efe6'); E.box(x - 38, 20, z, 10, 2.4, 19, '#dfe6e6'); E.cyl(x - 43, 20, z, 1.6, 6, '#c8372d'); for (let i = 0; i < 5; i++) for (let q = -2; q <= 2; q++) for (let k = 0; k < (R() * 4 | 0) + 1; k++) crate(E, x - 24 + i * 13, 7.4 + k * 2.6, z + q * 2.9, cc[(R() * 5) | 0], 0); E.solid(x, z, 92, 17, 14); }
