// Collects geometry as compact instance lists. One chunk ends up as a handful of draw calls.
import { M, F, C } from './base.js';
export const WALL = 14, INST = 14; // the last float is baked lamplight
const LN = 72, LC = 3; // // floats per wall panel / per prop instance
class Buf { constructor(n = 512) { this.a = new Float32Array(n); this.n = 0; } room(k) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } done() { return this.a.slice(0, this.n); } }
export const HG = 2, HN = (C + 24) / HG; // height grid: 2 m cells, 12 m margin
const memo = new Map(), ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI], BOXY = new Set(['box', 'slim', 'arch', 'awning', 'gable', 'saw']), KEEP = new Set(['man', 'car', 'rick', 'bike', 'stall', 'umbrella', 'camel', 'truck', 'boat', 'bus', 'palm', 'tree', 'jet']);
export function rgb(c) { if (typeof c !== 'string') return c; let v = memo.get(c); if (!v) { const n = parseInt(c.length === 4 ? c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c.slice(1), 16), l = x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; v = [l(n >> 16), l((n >> 8) & 255), l(n & 255)]; memo.set(c, v); } return v; }
export class Emit {
  constructor() { this.walls = new Buf(4096); this.near = {}; this.far = {}; this.isFar = false; this.wires = new Buf(1024); this.h = new Float32Array(HN * HN); this.roofs = []; this.ox = this.oz = 0; this.f = null; this.lamps = []; this.dk = null; }
  // a pool of lamplight on the ground: strength, reach, and how white it is (0 sodium .. 1 LED)
  lamp(x, z, p, r, white = .5) { this.lamps.push([this.px(x, z), this.pz(x, z), p, r, white]); }
  deck(x0, z0, y0, x1, z1, y1, hw) { // a raised road: drivable on top, open underneath once it is high enough
    if (!this.dk) this.dk = new Float32Array(HN * HN * 2); const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1, r = hw + 1; for (let j = Math.max(0, ((Math.min(z0, z1) - r + 12) / HG) | 0); j <= Math.min(HN - 1, (Math.max(z0, z1) + r + 12) / HG); j++) for (let i = Math.max(0, ((Math.min(x0, x1) - r + 12) / HG) | 0); i <= Math.min(HN - 1, (Math.max(x0, x1) + r + 12) / HG); i++) { const px = (i + .5) * HG - 12 - x0, pz = (j + .5) * HG - 12 - z0, q = (px * dx + pz * dz) / l2; if (q < -.25 || q > 1.25) continue; const t = Math.max(0, Math.min(1, q)); if (Math.hypot(px - t * dx, pz - t * dz) > hw + .7) continue; const y = y0 + (y1 - y0) * t, k = j * HN + i; if (y < 3.2) { if (this.h[k] < y) this.h[k] = y; } else { const D = this.dk, k2 = k + HN * HN, l = D[k]; if (!l) D[k] = y; else if (Math.abs(l - y) < 2.2) D[k] = Math.max(l, y); else if (y > l) D[k2] = Math.max(D[k2], y); else { D[k2] = Math.max(D[k2], l); D[k] = y; } } // two levels, for flyovers over flyovers
      } }
  // A frame puts everything that follows into a rotated, scaled local space: one real footprint, or one landmark.
  frame(x, z, yaw = 0, kx = 1, kz = 1, ky = 1) { this.f = { x, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), kx, kz, ky, k: Math.min(kx, kz) }; }
  px(x, z) { const f = this.f; return f ? f.x + x * f.kx * f.c + z * f.kz * f.s + this.ox : x + this.ox; }
  pz(x, z) { const f = this.f; return f ? f.z - x * f.kx * f.s + z * f.kz * f.c + this.oz : z + this.oz; }
  // wall panel. dir 0 +x, 1 +z, 2 -x, 3 -z (origin = bottom middle), 4 = facing up (origin = middle)
  wall(x, y, z, w, h, dir, layer, col, ru = 1, rv = 1, seed = 0) { const c = rgb(col), b = this.walls, f = this.f; let a = dir === 4 ? 10 : ANG[dir]; if (f) { a += dir === 4 ? ((f.yaw % 6.2832) + 6.2832) % 6.2832 : f.yaw; if (dir === 4) { w *= f.kx; h *= f.kz; } else { w *= dir % 2 ? f.kx : f.kz; h *= f.ky; } } b.room(WALL); b.a.set([this.px(x, z), f ? y * f.ky : y, this.pz(x, z), w, h, a, layer, ru, rv, c[0], c[1], c[2], seed, 0], b.n); b.n += WALL; }
  inst(kind, x, y, z, sx, sy, sz, col, yaw = 0, tilt = 0, taper = 1, em = 0) { const c = rgb(col), s = this.isFar ? this.far : this.near, b = s[kind] || (s[kind] = new Buf(256)), f = this.f, X = this.px(x, z), Z = this.pz(x, z); if (f) { y *= f.ky; if (!KEEP.has(kind)) { if (BOXY.has(kind)) { const t = Math.abs(Math.cos(yaw)) < .7; sx *= t ? f.kz : f.kx; sz *= t ? f.kx : f.kz; } else { sx *= f.k; sz *= f.k; } sy *= f.ky; } yaw += f.yaw; } b.room(INST); b.a.set([X, y, Z, sx, sy, sz, yaw, tilt, taper, em, c[0], c[1], c[2], 0], b.n); b.n += INST; if (em >= 4 && y > 2.4) this.lamps.push([X, Z, y < 10.5 ? 1 : y < 17 ? .35 : .15, y > 8.5 ? 12 : 8, y > 8.5 ? .85 : .15]); }
  roof(x, y, z) { this.roofs.push(this.px(x, z), y, this.pz(x, z)); }
  box(x, y, z, w, h, d, c, o) { const thin = !this.isFar && (w < .13) + (h < .13) + (d < .13) > 1; this.inst(thin ? 'slim' : 'box', x, y, z, w, h, d, c, o?.yaw, o?.tilt, o?.taper, o?.em); }
  cyl(x, y, z, r, h, c, o) { this.inst('cyl', x, y, z, r * 2, h, r * 2, c, o?.yaw, o?.tilt, o?.taper, o?.em); }
  dome(x, y, z, r, h, c, onion) { this.inst(onion ? 'onion' : 'dome', x, y, z, r * 2, h, r * 2, c); }
  arch(x, y, z, w, h, d, c, dir, tilt = 0) { this.inst('arch', x, y, z, w, h, d, c, [Math.PI / 2, 0, -Math.PI / 2, Math.PI][dir], tilt); }
  // textured block: four walls and a roof
  block(x, y, z, w, h, d, layer, col, o = {}) {
    const uw = o.u || M, vh = o.v || F, rv = Math.max(1, Math.round(h / vh)), rw = Math.max(1, Math.round(w / uw)), rd = Math.max(1, Math.round(d / uw)), s = o.seed || 0;
    this.wall(x + w / 2, y, z, d, h, 0, layer, col, rd, rv, s); this.wall(x, y, z + d / 2, w, h, 1, layer, col, rw, rv, s + .2);
    this.wall(x - w / 2, y, z, d, h, 2, layer, col, rd, rv, s + .4); this.wall(x, y, z - d / 2, w, h, 3, layer, col, rw, rv, s + .6);
    this.wall(x, y + h, z, w, d, 4, o.roof ?? 27, o.roofc || '#b9b2a4', Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(d / 4)), s);
    this.solid(x, z, w, d, y + h);
  }
  solid(x, z, w, d, top) {
    if (this.f) return this.turned(x, z, w, d, top);
    x += this.ox + 12; z += this.oz + 12;
    const a = Math.max(0, Math.ceil((x - w / 2) / HG - .5)), b = Math.min(HN - 1, Math.floor((x + w / 2) / HG - .5)), c = Math.max(0, Math.ceil((z - d / 2) / HG - .5)), e = Math.min(HN - 1, Math.floor((z + d / 2) / HG - .5));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) if (this.h[j * HN + i] < top) this.h[j * HN + i] = top;
  }
  turned(x, z, w, d, top) { const f = this.f, X = this.px(x, z) + 12, Z = this.pz(x, z) + 12, W = w * f.kx / 2, D = d * f.kz / 2, r = Math.hypot(W, D); top *= f.ky; for (let j = Math.max(0, ((Z - r) / HG) | 0); j <= Math.min(HN - 1, (Z + r) / HG); j++) for (let i = Math.max(0, ((X - r) / HG) | 0); i <= Math.min(HN - 1, (X + r) / HG); i++) { const a = (i + .5) * HG - X, b = (j + .5) * HG - Z; if (Math.abs(a * f.c - b * f.s) <= W + .3 && Math.abs(a * f.s + b * f.c) <= D + .3 && this.h[j * HN + i] < top) this.h[j * HN + i] = top; } }
  round(x, z, r, top, fall = 0) { const f = this.f; if (f) { const X = this.px(x, z), Z = this.pz(x, z); r *= f.k; top *= f.ky; fall *= f.ky; x = X + 12; z = Z + 12; } else { x += this.ox + 12; z += this.oz + 12; } for (let j = Math.max(0, ((z - r) / HG) | 0); j <= Math.min(HN - 1, (z + r) / HG); j++) for (let i = Math.max(0, ((x - r) / HG) | 0); i <= Math.min(HN - 1, (x + r) / HG); i++) { const q = Math.hypot((i + .5) * HG - x, (j + .5) * HG - z) / r; if (q < 1) { const t = top - fall * (1 - Math.sqrt(1 - q * q)); if (this.h[j * HN + i] < t) this.h[j * HN + i] = t; } } }
  wire(x0, y0, z0, x1, y1, z1, sag) { if (this.f) { const a = this.px(x0, z0) - this.ox, b = this.pz(x0, z0) - this.oz, c = this.px(x1, z1) - this.ox, d = this.pz(x1, z1) - this.oz; x0 = a; z0 = b; x1 = c; z1 = d; } const b = this.wires, n = 5; b.room(n * 6); let p = [x0, y0, z0]; for (let i = 1; i <= n; i++) { const t = i / n, q = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t]; b.a.set([p[0] + this.ox, p[1], p[2] + this.oz, q[0] + this.ox, q[1], q[2] + this.oz], b.n); b.n += 6; p = q; } }
  light() { // splat every lamp into a coarse grid, then store the result on each panel and prop
    const I = new Float32Array(LN * LN), Wt = new Float32Array(LN * LN); for (const [x, z, p, r, w] of this.lamps) { const R = r * 2.6; for (let j = Math.max(0, ((z - R + 12) / LC) | 0); j <= Math.min(LN - 1, (z + R + 12) / LC); j++) for (let i = Math.max(0, ((x - R + 12) / LC) | 0); i <= Math.min(LN - 1, (x + R + 12) / LC); i++) { const d = (((i + .5) * LC - 12 - x) ** 2 + ((j + .5) * LC - 12 - z) ** 2) / (r * r), v = p / ((1 + d) * (1 + d)); if (v > .02) { I[j * LN + i] += v; Wt[j * LN + i] += v * w; } } }
    const at = (x, z) => { const i = ((x + 12) / LC) | 0, j = ((z + 12) / LC) | 0; if (i < 0 || j < 0 || i >= LN || j >= LN) return 0; const v = I[j * LN + i]; return v < .03 ? 0 : Math.min(1.95, v) + 2 * Math.round(Wt[j * LN + i] / v * 7); };
    const w = this.walls; for (let k = 0; k < w.n; k += WALL) { const a = w.a[k + 5]; w.a[k + 13] = a > 9 ? (w.a[k + 1] < 9 ? at(w.a[k], w.a[k + 2]) : 0) : at(w.a[k] + Math.sin(a) * 1.8, w.a[k + 2] + Math.cos(a) * 1.8); }
    for (const s of [this.near, this.far]) for (const q in s) { const b = s[q]; for (let k = 0; k < b.n; k += INST) b.a[k + 13] = at(b.a[k], b.a[k + 2]); }
  }
  finish() { this.light(); const f = o => Object.fromEntries(Object.entries(o).map(([k, b]) => [k, b.done()])); return { walls: this.walls.done(), near: f(this.near), far: f(this.far), wires: this.wires.done(), h: this.h, dk: this.dk, roofs: this.roofs }; }
}
