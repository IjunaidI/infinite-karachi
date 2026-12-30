// The building kit: 20 modules, their sockets, and what each one looks like once it has collapsed.
import { M, F, hash, rng } from './base.js';
import { WFC, compile, DX, DZ } from './wfc.js';
export const AIR = 0, ROOF = 1, TANK = 2, LIFE = 3, SHOP = 4, ARC = 8, HOME = 12, HOMEB = 13, BALC = 14, STAIR = 18, MUMTY = 19, NM = 20;
const open = m => m <= LIFE, solid = m => m >= SHOP && m <= STAIR;
const faces = (m, d) => m === SHOP + d || m === ARC + d || m === BALC + d;
function above(a, b) { // may b sit on top of a?
  if (a === AIR || a === ROOF || a === TANK || a === LIFE) return b === AIR;
  if (a === MUMTY) return b === AIR || b === TANK;               // a water tank on the stair head, of course
  if (a === STAIR) return b === STAIR || b === MUMTY;             // stairs lead to the roof
  if (b >= BALC && b < BALC + 4) return a < BALC || a >= BALC + 4 || a === b; // balconies stack straight
  return b === HOME || b === HOMEB || b === ROOF || b === TANK || b === LIFE;
}
export const SET = compile(NM, [0, 1, 2, 3, 4, 5], (a, d, b) => {
  if (d === 4) return above(a, b); if (d === 5) return above(b, a);
  if (faces(a, d) && !open(b)) return false;                      // shopfronts and balconies need air in front
  if (faces(b, (d + 2) % 4) && !open(a)) return false;
  if (a === TANK && b === TANK) return false;
  if ((a === STAIR || a === MUMTY) && (b === STAIR || b === MUMTY)) return false;
  return true;
});
// What each neighbourhood is made of. Numbers are texture layers from atlas.js.
export const STYLE = {
  old: { home: [1, 2, 3, 41, 12], homeB: [4, 1], shop: [6, 7, 8, 9, 10, 11], cols: ['#e8d9b8', '#d9b48a', '#9fc4c1', '#e3a795', '#b9c98f', '#f0e6d2', '#8fb3cf', '#dcc06a', '#c98f86', '#cfd6cd'], w: { shop: 9, arc: 1, balc: 5, homeB: 1, stair: .5, life: 2.4, tank: 1.6 }, h: [2, 6], plot: [2, 3], ac: .16, cloth: .5, rebar: .3, chajja: .8 },
  colonial: { home: [14, 15, 14, 16], homeB: [16, 14], shop: [6, 7, 9, 10], arc: 13, cols: ['#e2c493', '#d8b57f', '#ead6ad', '#cfa873', '#e6cfa5', '#d9c0a0'], w: { shop: 2.5, arc: 9, balc: 1.8, homeB: 1.4, stair: .2, life: .8, tank: .7 }, h: [2, 4], plot: [4, 6], ac: .1, cloth: .1, rebar: 0, chajja: .15, cornice: 1 },
  flats: { solar: .06, home: [2, 3, 1], homeB: [4, 2], shop: [6, 7, 8, 9, 10, 11], cols: ['#e9e2d2', '#d8cbb2', '#c9d2d0', '#ead2b6', '#d6b9a0', '#cbbf9f', '#e6dccb', '#b9c7cc'], w: { shop: 5, arc: .8, balc: 9, homeB: 2, stair: .7, life: 1.4, tank: 1.8 }, h: [5, 9], plot: [12, 12], ac: .34, cloth: .55, rebar: .05, chajja: .7 },
  raw: { solar: .05, tin: .34, home: [20, 20, 20, 21], homeB: [21, 4], shop: [6, 7, 9, 10, 12], cols: ['#c9c2b6', '#bdb5a8', '#d2c6ae', '#c7b59a', '#9fc2be', '#d3a28c', '#b9b1a4', '#e0cfa2', '#a9bccb'], w: { shop: 2, arc: 0.01, balc: .8, homeB: 2, stair: .4, life: 3.2, tank: 2.2 }, h: [1, 3], plot: [2, 3], ac: .03, cloth: .5, rebar: .75, chajja: .25 },
  tower: { home: [17, 18, 19, 42], homeB: [18, 19], shop: [6, 7, 9], cols: ['#dfe3e2', '#d9d0c0', '#c7d3d6', '#efe9dc', '#c9b8a2'], w: { shop: 3, arc: 3, balc: 0.05, homeB: .1, stair: .05, life: .3, tank: .8 }, h: [12, 24], plot: [12, 12], ac: 0, cloth: 0, rebar: 0, chajja: 0 },
  villa: { solar: .34, home: [24, 25, 24], homeB: [25, 5], shop: [26, 26], arc: 24, cols: ['#f3eee2', '#e9dcc4', '#f5f1ea', '#dccbb0', '#e2ddd3'], w: { shop: .6, arc: 1, balc: 4, homeB: 2, stair: .3, life: .7, tank: 1.4 }, h: [2, 3], plot: [12, 12], ac: .15, cloth: .06, rebar: 0, chajja: .55 },
  rawtall: { home: [20, 3, 21, 1], homeB: [4, 21], shop: [6, 7, 9, 10, 12, 8], cols: ['#c9c2b6', '#d2c6ae', '#b9b1a4', '#d9c9a8', '#a9bcb8'], w: { shop: 8, arc: .01, balc: 7, homeB: 1.5, stair: .6, life: 2.4, tank: 2.6 }, h: [4, 6], plot: [12, 12], ac: .08, cloth: .7, rebar: .8, chajja: .2 },
  rawshop: { home: [82, 82, 20], homeB: [4], shop: [6, 7, 8, 9, 10, 11, 12], cols: ['#cfe3df', '#f0d9c4', '#e3e8c4', '#f2d2d8', '#d3d9ee', '#f4e6b8'], w: { shop: 14, arc: .01, balc: 3, homeB: .6, stair: .4, life: 2.4, tank: 1.8 }, h: [2, 3], plot: [12, 12], ac: .08, cloth: .5, rebar: .4, chajja: .4 },
  portions: { home: [50, 51, 50], homeB: [51], shop: [26, 26], cols: ['#e6d8c0', '#d6c2a4', '#e9e4da', '#cdb8a0', '#dcd6cc'], w: { shop: 5, arc: .01, balc: 7, homeB: 1.6, stair: .3, life: .5, tank: 1.4 }, h: [3, 4], plot: [12, 12], ac: .5, cloth: .15, rebar: 0, chajja: 0, gate: .8, solar: .3 },
  villa70: { home: [52, 24, 52], homeB: [4, 52], shop: [26, 26], arc: 52, cols: ['#f3ead6', '#e8d9bc', '#efe6d8', '#dfe3da'], w: { shop: .8, arc: .8, balc: 5, homeB: 2.2, stair: .2, life: .6, tank: 1.3 }, h: [2, 3], plot: [12, 12], ac: .2, cloth: .08, rebar: 0, chajja: .3, gate: .3, solar: .28 },
  villaglass: { home: [53, 24, 53], homeB: [25, 5], shop: [26, 26], arc: 53, cols: ['#f7f5f0', '#e9e7e2', '#dcd8d0', '#f2eee6'], w: { shop: .8, arc: 1.4, balc: 4, homeB: 1.6, stair: .1, life: .3, tank: .6 }, h: [2, 3], plot: [12, 12], ac: .05, cloth: 0, rebar: 0, chajja: 0, gate: .3, solar: .5 },
  villatile: { home: [24, 14, 24], homeB: [25], shop: [26, 26], arc: 13, cols: ['#f6ecd8', '#f0dcc0', '#f7f1e6', '#ecd0b4'], w: { shop: .8, arc: 2.6, balc: 4, homeB: .8, stair: .1, life: .05, tank: .2 }, h: [2, 3], plot: [12, 12], ac: .1, cloth: 0, rebar: 0, chajja: 0, gate: .3 },
  quarters: { home: [54], homeB: [54], shop: [54, 54], cols: ['#f2e4ba', '#efe0c4', '#e9e0c0'], w: { shop: .5, arc: .01, balc: .01, homeB: 1, stair: .01, life: 1.2, tank: .8 }, h: [1, 2], plot: [12, 12], ac: .04, cloth: .3, rebar: 0, chajja: 0 },
  walkup: { home: [55, 2, 55], homeB: [4, 40], shop: [55, 55], cols: ['#f0e6c8', '#e9d9b8', '#e6e2d2', '#dfe4dc'], w: { shop: .5, arc: .01, balc: 7, homeB: 1.8, stair: 2, life: 1.6, tank: 2 }, h: [5, 5], plot: [12, 12], ac: .3, cloth: .75, rebar: 0, chajja: .2 },
  plotapt: { home: [56, 50, 3], homeB: [56], shop: [6, 7, 8, 9, 10, 11], cols: ['#e0d2b6', '#cfc0a2', '#dcd6cc', '#c9d0ca', '#e6cfb4'], w: { shop: 9, arc: .5, balc: 6, homeB: 3, stair: .6, life: 1.2, tank: 2.2 }, h: [5, 7], plot: [12, 12], ac: .5, cloth: .5, rebar: .04, chajja: .1 },
  highrise: { home: [57, 57, 22], homeB: [57], shop: [6, 7, 9], arc: 17, cols: ['#f4f4f2', '#e3e6e6', '#efe8dc', '#d9dfe2'], w: { shop: 2, arc: 4, balc: 6, homeB: 1, stair: .05, life: .2, tank: .6 }, h: [12, 20], plot: [12, 12], ac: 0, cloth: .05, rebar: 0, chajja: 0 },
  deco: { home: [58, 58, 14], homeB: [58], shop: [6, 7, 9, 10], arc: 13, cols: ['#f3e2ba', '#e9d8c4', '#dfe3cc', '#f0d3b8'], w: { shop: 7, arc: 3, balc: 5, homeB: 1, stair: .3, life: .8, tank: .9 }, h: [3, 4], plot: [12, 12], ac: .16, cloth: .12, rebar: 0, chajja: 0, cornice: 1 },
  timber: { home: [59, 59, 41], homeB: [16, 59], shop: [6, 7, 9, 10, 11], arc: 13, cols: ['#dcc296', '#cfae7c', '#e3cfa8'], w: { shop: 9, arc: 2, balc: .2, homeB: 1.2, stair: .3, life: 1.4, tank: 1.2 }, h: [3, 4], plot: [12, 12], ac: .1, cloth: .3, rebar: 0, chajja: 0, cornice: 1 },
  plaza: { home: [60, 60, 19], homeB: [60], shop: [6, 7, 8, 9, 10, 11], cols: ['#d9d2c4', '#cfd6d6', '#e0d2ba'], w: { shop: 14, arc: .5, balc: .1, homeB: .6, stair: .3, life: .5, tank: 1.6 }, h: [3, 5], plot: [12, 12], ac: .35, cloth: 0, rebar: 0, chajja: 0, solar: .2 },
  glass: { home: [61, 17, 61], homeB: [61], shop: [61, 61], arc: 61, cols: ['#dfe3e2'], w: { shop: .3, arc: 2, balc: .01, homeB: .2, stair: .01, life: .1, tank: .4 }, h: [9, 20], plot: [12, 12], ac: 0, cloth: 0, rebar: 0, chajja: 0 },
  brutal: { home: [63, 63, 18], homeB: [63], shop: [6, 9], arc: 18, cols: ['#d8cfbc', '#cbbfa8', '#e0d8c8'], w: { shop: 1, arc: 4, balc: .01, homeB: .3, stair: .05, life: .2, tank: .8 }, h: [7, 14], plot: [12, 12], ac: .04, cloth: 0, rebar: 0, chajja: 0 },
  hotel: { home: [67], homeB: [67], shop: [7, 10], arc: 13, cols: ['#ead9b8', '#e6ddcb', '#d9c4a0'], w: { shop: 2, arc: 5, balc: .5, homeB: 1, stair: .05, life: .3, tank: .8 }, h: [5, 9], plot: [12, 12], ac: .1, cloth: 0, rebar: 0, chajja: 0, cornice: 1 },
  school: { home: [64], homeB: [64], shop: [64, 64], arc: 13, cols: ['#f4ecd4', '#efe2c0', '#e6ecdc'], w: { shop: .3, arc: 4, balc: 3, homeB: 1, stair: .5, life: .1, tank: 1 }, h: [2, 3], plot: [12, 12], ac: .02, cloth: 0, rebar: 0, chajja: .2, solar: .25 },
  college: { home: [66, 64], homeB: [66], shop: [66, 66], arc: 13, cols: ['#ecd8ac', '#e6cfa0', '#efe2c4'], w: { shop: .3, arc: 6, balc: 1, homeB: 1, stair: .4, life: .1, tank: .8 }, h: [2, 4], plot: [12, 12], ac: .08, cloth: 0, rebar: 0, chajja: .1, cornice: 1, solar: .15 },
  hospital: { home: [65], homeB: [65], shop: [80, 80], arc: 65, cols: ['#f7f8f6', '#eef3f0'], w: { shop: 1.4, arc: 2, balc: .3, homeB: 1, stair: .3, life: .1, tank: 1.6 }, h: [3, 6], plot: [12, 12], ac: .3, cloth: 0, rebar: 0, chajja: .1, solar: .2 },
  clinic: { home: [65, 1], homeB: [65], shop: [80, 80, 7], cols: ['#f4f4ee', '#e6ece6'], w: { shop: 12, arc: .01, balc: 1, homeB: .6, stair: .3, life: .8, tank: 1.6 }, h: [2, 3], plot: [12, 12], ac: .4, cloth: .1, rebar: .1, chajja: .3 },
  govt: { home: [66], homeB: [66], shop: [66, 66], arc: 13, cols: ['#ecd8ac', '#e9e0c8', '#e2c493'], w: { shop: .3, arc: 6, balc: .5, homeB: 1, stair: .2, life: .1, tank: .7 }, h: [2, 4], plot: [12, 12], ac: .25, cloth: 0, rebar: 0, chajja: 0, cornice: 1 },
  house: { solar: .12, home: [1, 2, 24, 1], homeB: [4, 25], shop: [6, 7, 8, 9, 10, 11, 12], cols: ['#ece5d6', '#ddd0b8', '#d4dcd9', '#ead7bd', '#cfc3a6', '#e8dfcf', '#c9d3d6', '#e3c9ae'], w: { shop: 6, arc: 0.01, balc: 3, homeB: 1.2, stair: .5, life: 1.3, tank: 2 }, h: [2, 3], plot: [12, 12], ac: .2, cloth: .25, rebar: .18, chajja: .55, gate: .5 },
  sea: { home: [22, 3, 24], homeB: [22, 5], shop: [6, 7, 9, 10], cols: ['#f2eee6', '#e3e9ea', '#f0dfc9', '#cfe0e2', '#efe3d6'], w: { shop: 4, arc: 2, balc: 9, homeB: 1.5, stair: .3, life: .8, tank: 1.2 }, h: [8, 15], plot: [12, 12], ac: .2, cloth: .2, rebar: 0, chajja: .3 }
};
export const CLOTH = ['#d8432f', '#1f8a8c', '#f2b41b', '#ffffff', '#7a3fa0', '#2f6fc0', '#e76fa3', '#3f9a55'];
const AWN = ['#c8372d', '#1f7f86', '#e2a21a', '#2c62a8', '#7d2f6b', '#2f8a4c'];

// b: { nx, nz, ny, col(i,j) -> null | {min,max,plot}, side(i,j,d) -> 0 street, 1 party wall, style(plot) }
export function solve(b, seed) {
  const cols = []; for (let j = 0; j < b.nz; j++) for (let i = 0; i < b.nx; i++) cols.push(b.col(i, j));
  const at = (i, j) => i < 0 || j < 0 || i >= b.nx || j >= b.nz ? null : cols[j * b.nx + i];
  const w = new WFC(SET, b.nx, b.ny, b.nz), sc = (seed * 1e6) | 0;
  const may = (x, y, z, m) => {
    const c = at(x, z); if (!c || y > c.max + 1) return m === AIR;
    if (y === 0) { if (m === AIR) return false; if (m <= LIFE || m === MUMTY || (m >= BALC && m < BALC + 4)) return false; }
    if (m >= SHOP && m < HOME) { if (y) return false; const d = (m - SHOP) % 4; return !at(x + DX[d], z + DZ[d]) && b.side(x, z, d) === 0; }
    if (m >= BALC && m < BALC + 4) { const d = m - BALC; if (!at(x + DX[d], z + DZ[d]) && b.side(x, z, d) % 2) return false; } // 1 = shared wall, 3 = a gap too narrow for a balcony
    if (y < c.min) return solid(m);
    if (y === c.max + 1) return m === AIR || m === TANK;
    if (y === c.max) return m <= LIFE || m === MUMTY;
    return true;
  };
  const wt = (cell, m) => {
    const x = cell % b.nx, z = ((cell / b.nx) | 0) % b.nz, c = at(x, z); if (!c) return 1; const s = b.style(c.plot).w;
    if (m >= SHOP && m < ARC) return s.shop; if (m >= ARC && m < HOME) return s.arc; if (m === HOME) return 4; if (m === HOMEB) return s.homeB; if (m >= BALC && m < STAIR) return s.balc; if (m === STAIR) return b.calm ? s.stair * .25 : s.stair; if (m === MUMTY) return 3;
    return m === ROOF ? (b.calm || 2.2) : m === TANK ? s.tank : m === LIFE ? s.life : .4;
  };
  for (let t = 0; t < 6; t++) { if (!w.init(may)) break; if (w.run((c, k) => hash(c, k + t * 16, sc), wt)) return w; }
  // give up on variety, keep the shape
  w.out.fill(AIR); w.order = [];
  for (let j = 0; j < b.nz; j++) for (let i = 0; i < b.nx; i++) { const c = at(i, j); if (c) for (let y = 0; y <= c.max; y++) w.out[w.idx(i, y, j)] = y < c.max ? HOME : ROOF; }
  return w;
}

// Turns solved cells into panels and props. x0,z0 = corner of cell 0,0. shown(cell) hides undecided cells in the builder.
export function build(E, b, w, x0, z0, seed, shown) {
  const { nx, ny, nz, out } = w, A = (i, y, j) => { if (i < 0 || j < 0 || y < 0 || i >= nx || j >= nz || y >= ny) return AIR; const c = i + nx * (j + nz * y); return shown && !shown(c) ? AIR : out[c]; };
  const S = (seed * 9973) | 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = b.col(i, j); if (!c) continue;
    const st = b.style(c.plot), R = rng(hash(i + S, j, c.plot + 3)), x = x0 + (i + .5) * M, z = z0 + (j + .5) * M;
    const col = st.cols[(hash(c.plot, S, 4) * st.cols.length) | 0], trim = hash(c.plot, S, 9), awn = AWN[(hash(c.plot, i >> 1, S) * AWN.length) | 0];
    let top = 0;
    for (let d = 0; d < 4; d++) {
      const ni = i + DX[d], nj = j + DZ[d], out1 = !b.col(ni, nj), party = out1 && b.side(i, j, d) === 1;
      const px = x + DX[d] * M / 2, pz = z + DZ[d] * M / 2, along = d % 2; // panel centre; along=1 -> panel runs in x
      const pick = hash(c.plot * 7 + ((along ? i : j) >> (st.h[0] > 4 ? 0 : 0)), d, S + 5), homeL = st.home[(pick * pick * st.home.length) | 0], homeB = st.homeB[(hash(i, j, S + d) * st.homeB.length) | 0];
      let run = null; const flush = () => { if (run) { E.wall(px, run.y * F, pz, M, run.n * F, d, run.l, run.c, 1, run.n, run.s); run = null; } };
      for (let y = 0; y < ny; y++) {
        const m = A(i, y, j), nb = A(ni, y, nj);
        if (m === AIR) { flush(); if (y > c.max) break; continue; }
        if (m <= LIFE) { // roof edge: parapet or a low wall between neighbours
          flush();
          const lower = nb === AIR || nb > MUMTY, other = !out1 && b.col(ni, nj).plot !== c.plot && nb <= LIFE;
          if (lower || (other && d < 2)) { const h = lower ? .95 : .7; E.box(px - DX[d] * .09, y * F, pz - DZ[d] * .09, along ? M : .18, h, along ? .18 : M, col); if (st.cornice && lower) E.box(px + DX[d] * .15, y * F - .35, pz + DZ[d] * .15, along ? M + .3 : .5, .35, along ? .5 : M + .3, '#efdcb8'); }
          continue;
        }
        if (nb >= SHOP) { flush(); continue; } // hidden by the neighbour
        let l;
        const tall = st.h[0] > 4;
        if (party && (!tall || y < 3)) l = 0;
        else if (m === SHOP + d) l = st.shop[(hash(i * 3 + d, j * 5, S) * st.shop.length) | 0];
        else if (m === ARC + d) l = st.arc || 13;
        else if (m === BALC + d) l = 5 === homeB ? 5 : 3;
        else if (m === STAIR) l = 40;
        else if (m === MUMTY) l = d === ((S + i) & 3) ? 43 : 0;
        else if (m === HOMEB) l = homeB;
        else if (m >= SHOP && m < HOME) l = y ? homeL : 0;
        else if (st.gate && y === 0 && !party && b.side(i, j, d) === 2 && hash(i * 5 + d, j, S + 71) < st.gate * .5) l = 26;
        else l = y === 0 && st.h[0] < 5 && hash(i, j, S + 40 + d) < .5 ? (st.home[0] === 24 ? 25 : 43) : homeL;
        if (!run || run.l !== l) { flush(); run = { y, n: 0, l, c: col, s: hash(i * 4 + d, j, S + y) }; }
        run.n++;
        if (party) continue;
        // things that stick out
        const Y = y * F, ox = DX[d], oz = DZ[d], put = (off, up, side, w, h, dp, cc, o) => E.box(px + ox * off + (along ? side : 0), Y + up, pz + oz * off + (along ? 0 : side), along ? w : dp, h, along ? dp : w, cc, o);
        if (m === SHOP + d && l >= 6 && l <= 12 || l === 80) {
          E.lamp(px + ox * 1.6, pz + oz * 1.6, .5, 3.6, .35); // shops spill light onto the street
          const yaw = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][d];
          E.inst('awning', px, Y + 2.35, pz, 3.7, .5, 1.5 + R() * .5, awn, yaw);
          if (R() < .55) { const g = CLOTH[(R() * 8) | 0]; for (let k = 0; k < 3; k++) put(.7 + R() * .4, 0, -1.2 + k * .95 + R() * .2, .6, .35 + R() * .5, .55, k === 1 ? '#b98a52' : g); }
          if (R() < .22) put(.75, F - .1, 1.4, .16, 1.1, 1.3, AWN[(R() * 6) | 0], { em: .55 });
        } else if (m === BALC + d) {
          put(.6, -.12, 0, 3.7, .16, 1.25, '#cfc6b6'); const solidRail = trim < .45, rc = trim < .2 ? '#7b5a3c' : trim < .45 ? col : '#5d6f70';
          if (solidRail) { put(1.18, .04, 0, 3.7, .85, .1, rc); put(.6, .04, 1.8, .1, .85, 1.2, rc); put(.6, .04, -1.8, .1, .85, 1.2, rc); }
          else { put(1.18, .85, 0, 3.7, .07, .07, rc); put(1.18, .4, 0, 3.7, .05, .05, rc); for (let k = -3; k <= 3; k += 1.5) put(1.18, 0, k * .6, .05, .9, .05, rc); put(.6, .85, 1.8, .06, .06, 1.2, rc); put(.6, .85, -1.8, .06, .06, 1.2, rc); }
          if (R() < st.cloth) for (let k = 0; k < 3; k++) if (R() < .75) put(1.27, .2 + R() * .15, -1.2 + k * 1.15, .8, .85, .04, CLOTH[(R() * 8) | 0]);
          if (R() < .2) { put(.9, .05, 1.35, .3, .35, .3, '#a5532f'); put(.9, .4, 1.35, .5, .55, .5, '#4f8a3c'); }
        } else if ((m === HOME || m === HOMEB) && y > 0) {
          if (R() < st.chajja && l !== 4 && l !== 21 && l < 50) put(.32, 2.62, 0, 2.7, .1, .7, '#d6cdbd');
          if (R() < st.ac) { put(.3, .55, R() < .5 ? -1.35 : 1.35, .85, .6, .42, '#e6e4dd'); }
          if (st.cornice && y === 1) put(.14, -.18, 0, M, .3, .3, '#efdcb8');
        } else if (m === ARC + d && st.cornice) put(.2, -.02, 1.85, .42, 2.5, .42, '#efdcb8');
      }
      flush();
    }
    // roofs
    for (let y = 1; y < ny; y++) {
      const m = A(i, y, j), Y = y * F; if (m === AIR) continue;
      top = Math.max(top, m <= LIFE ? Y : Y + F);
      if (m === MUMTY) { if (A(i, y + 1, j) === AIR) { E.box(x, Y + F - .05, z, M + .5, .18, M + .5, col); E.wall(x, Y + F + .14, z, M, M, 4, 27, '#b9b2a4'); } continue; }
      if (m > LIFE) continue;
      const tin = st.tin && y < 3 && hash(c.plot, S, 14) < st.tin, rc = tin ? ['#a9785a', '#9aa4a6', '#8d8f8c', '#b58a63'][(hash(c.plot, S, 15) * 4) | 0] : hash(c.plot, S, 12) < .25 ? '#c98a6a' : '#c4bcab';
      if (tin) { E.wall(x, Y + .5, z, M * 1.06, M * 1.06, 4, 44, rc, 1, 1, R()); for (let q = 0; q < 3; q++) E.box(x - 1.4 + R() * 2.8, Y + .5, z - 1.4 + R() * 2.8, .3, .16, .22, R() < .5 ? '#a5532f' : '#8d877c'); E.roof(x, Y + .5, z); continue; } // sheet roof held down with bricks
      E.wall(x, Y, z, M, M, 4, st.cornice ? 28 : 27, rc, 1, 1, R());
      if (m === TANK) {
        const blue = R(); if (blue < .55) { const r = .85, tc = blue < .3 ? '#2f7fc1' : '#23272b'; for (const [a, e] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) E.box(x + a, Y, z + e, .12, 1.1, .12, '#6d5a4a'); E.box(x, Y + 1.1, z, 1.8, .1, 1.8, '#7d6a58'); E.cyl(x, Y + 1.2, z, r, 1.5, tc); E.cyl(x, Y + 2.7, z, r, .35, tc, { taper: .35 }); }
        else { E.box(x, Y, z, 2.4, .9, 1.8, '#bdb3a2'); E.box(x, Y + .9, z, 2.6, 1.2, 2, col); }
        if (R() < .35) E.cyl(x + 1.4, Y, z - 1.3, .04, 4 + R() * 3, '#777'); top = Math.max(top, Y);
      } else if (m === LIFE) {
        const k = R();
        if (k < .4) { E.box(x - 1.7, Y, z, .07, 1.9, .07, '#777'); E.box(x + 1.7, Y, z, .07, 1.9, .07, '#777'); E.box(x, Y + 1.85, z, 3.4, .03, .03, '#ddd'); for (let q = 0; q < 4; q++) E.box(x - 1.2 + q * .8, Y + .85 + R() * .2, z, .62, .95, .04, CLOTH[(R() * 8) | 0]); }
        else if (k < .62) { E.cyl(x + .4, Y, z, .06, 1, '#8a8a86'); E.inst('dish', x + .4, Y + 1.2, z, 1.7, 1.7, 1.7, '#dcdad2', 2.6 + R() * .8); }
        else if (k < .8) { E.box(x, Y, z, 1.9, .5, .9, '#8a5f38'); E.box(x, Y + .5, z, 1.85, .07, .85, '#e9d9b0'); if (R() < .6) { E.inst('man', x + .9, Y, z + 1.1, 1, 1, 1, CLOTH[(R() * 8) | 0], R() * 6); } }
        else { E.box(x, Y, z, 2.6, .3, 2, '#7a6248'); E.box(x, Y + .3, z, 2.5, 1.7, 1.9, '#3e8f8a'); E.box(x, Y + 2, z, 2.8, .1, 2.2, '#d8cdb8'); for (let q = 0; q < 5; q++) E.box(x - 1 + q * .5, Y + 2.1, z + R() * 1.4 - .7, .16, .2, .28, '#f2f2f2'); }
      } else if (st.rebar && R() < st.rebar) for (const [a, e] of [[-1.5, -1.5], [1.5, 1.5]]) { E.box(x + a, Y, z + e, .4, .7, .4, '#b7afa2'); for (let q = 0; q < 4; q++) E.box(x + a + (q % 2 ? .1 : -.1), Y + .7, z + e + (q < 2 ? .1 : -.1), .035, 1 + R() * .5, .035, '#7b3f22'); }
      if (m === ROOF) { if (st.solar && R() < st.solar) { E.wall(x, Y + .75, z, M * .94, M * .9, 4, 76, '#ffffff', 1, 1, R()); E.box(x - 1.4, Y, z, .06, .75, .06, '#9aa0a2'); E.box(x + 1.4, Y, z, .06, .75, .06, '#9aa0a2'); } E.roof(x, Y, z); }
    }
    if (top) E.solid(x, z, M, M, top);
  }
}
