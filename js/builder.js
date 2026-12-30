// "Apna muhalla": stack blocks on a small island and watch the same solver dress them.
import * as THREE from 'three';
import { M, F, hash, coast } from './base.js';
import { Emit } from './emit.js';
import { STYLE, solve, build, ROOF } from './blocks.js';
import { meshes, drop } from './world.js';
export const STYLES = [['old', 'Old town'], ['colonial', 'Saddar'], ['flats', 'Gulshan'], ['raw', 'Orangi'], ['tower', 'Chundrigar Road'], ['villa', 'Defence'], ['sea', 'Clifton']];
const G = 14, NY = 15, MAXH = 12, KEY = 'infinite-karachi-muhalla';
export class Builder {
  constructor(scene, models, wallMat) {
    Object.assign(this, { scene, models, wallMat }); this.x = 330; this.z = coast(330) + 250; this.x0 = this.x - G * M / 2; this.z0 = this.z - G * M / 2; this.H = new Uint8Array(G * G); this.S = new Uint8Array(G * G); this.seed = .37; this.style = 0; this.undoS = []; this.anim = null; this.g = null;
    this.ghost = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffd873', transparent: true, opacity: .34, depthWrite: false, fog: false }), G * G * NY); this.ghost.count = 0; this.ghost.frustumCulled = false; scene.add(this.ghost);
    this.cur = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(M * 1.02, F * 1.02, M * 1.02)), new THREE.LineBasicMaterial({ color: '#ffffff', fog: false })); this.cur.visible = false; scene.add(this.cur);
    let ok = false; try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.H.length === G * G) { this.H.set(s.H); this.S.set(s.S); this.seed = s.seed; ok = true; } } catch { } if (!ok) this.random(true); else this.rebuild();
  }
  move(x, z) { this.x = x; this.z = z; this.x0 = x - G * M / 2; this.z0 = z - G * M / 2; this.rebuild(); }
  random(quiet) { this.push(); this.seed = Math.random(); const s = (this.seed * 1e6) | 0, a = 4 + (hash(s, 1) * 3 | 0), b = 6 + (hash(s, 2) * 3 | 0), one = hash(s, 3) < .35 ? (hash(s, 4) * 7) | 0 : -1; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i, st = i === a || j === b || i === a + 1 || i === 0 || j === 0 || i === G - 1 || j === G - 1, bi = (i > a ? 1 : 0) + (j > b ? 2 : 0), sty = one >= 0 ? one : (hash(s, 9 + bi) * 7) | 0, h = STYLE[STYLES[sty][0]].h, lot = hash((i >> 1) + s, j / 3 | 0, 5); const top = sty === 4 ? 11 : sty === 6 ? 8 : sty === 2 ? 6 : h[1], low = Math.min(h[0], 3); this.H[k] = st || hash(i, j, s) < .07 ? 0 : low + (lot * lot * (top - low + 1) | 0); this.S[k] = sty * 8 + ((hash(i >> 1, j / 3 | 0, s) * 8) | 0); } if (quiet) this.rebuild(); else this.play(); }
  push() { this.undoS.push([this.H.slice(), this.S.slice(), this.seed]); if (this.undoS.length > 60) this.undoS.shift(); }
  undo() { const u = this.undoS.pop(); if (!u) return; this.H.set(u[0]); this.S.set(u[1]); this.seed = u[2]; this.rebuild(); }
  clear() { this.push(); this.H.fill(0); this.rebuild(); }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ H: [...this.H], S: [...this.S], seed: this.seed })); } catch { } }
  block() { const h = (i, j) => i < 0 || j < 0 || i >= G || j >= G ? 0 : this.H[j * G + i]; return { nx: G, nz: G, ny: NY, col: (i, j) => { const v = h(i, j); return v ? { min: v, max: v, plot: this.S[j * G + i] + 1 } : null; }, side: () => 0, style: p => STYLE[STYLES[(p - 1) >> 3][0]] }; }
  solveAll() { this.b = this.block(); this.w = solve(this.b, this.seed); }
  rebuild() { this.anim = null; this.ghost.count = 0; this.solveAll(); this.show(); this.save(); }
  play() { this.solveAll(); this.save(); this.anim = { k: 0, n: this.w.order.length, last: 0 }; }
  show(step) {
    const E = new Emit(); E.h.fill(0); const cx = Math.floor(this.x0 / 192) * 0; void cx; const ox = 96 - G * M / 2, sh = step === undefined ? undefined : c => this.w.when[c] <= step;
    E.ox = E.oz = 0; E.isFar = false; E.box(96, -6, 96, 68, 6.02, 68, '#cbb68f', { taper: 1 }); E.box(96, -.02, 96, 58, .1, 58, '#8f8674'); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = 31.5; E.inst(i % 3 ? 'tree' : 'palm', 96 + Math.max(-q, Math.min(q, Math.cos(a) * 45)), 0, 96 + Math.max(-q, Math.min(q, Math.sin(a) * 45)), 4, i % 3 ? 4 : 6.4, 4, '#6b8c42', i); }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (!this.H[j * G + i]) { const r = hash(i, j, 77), x = ox + (i + .5) * M, z = ox + (j + .5) * M; if (r < .16) E.inst('man', x, .08, z, 1, 1, 1, ['#ffffff', '#c94f3a', '#2f7f6a', '#6b86a8'][(r * 25) | 0], r * 90); else if (r < .2) { E.inst('stall', x, .08, z, 1, 1, 1, '#e98a1f', r * 90); E.inst('umbrella', x, .08, z, 2.6, 2.7, 2.6, '#1f8d8a'); } else if (r < .24) E.inst('rick', x, .08, z, 1, 1, 1, '#fff', r * 90); else if (r < .29) E.inst('bike', x, .08, z, 1, 1, 1, '#c22b2b', r * 90); }
    build(E, this.b, this.w, ox, ox, this.seed, sh); const o = E.finish(); if (this.g) drop(this.g); this.g = meshes(o, this.models, this.wallMat, this.x - 96, this.z - 96); this.scene.add(this.g); for (const m of this.g.userData.all) m.castShadow = true; this.h = o.h;
  }
  update(t) {
    const a = this.anim; if (!a) return; if (t - a.last < .07) return; a.last = t; a.k += Math.max(2, a.n / 60); const k = Math.min(a.n, a.k | 0); this.show(k); let c = 0; const m = new THREE.Matrix4(), w = this.w;
    for (let y = 0; y < NY; y++) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const h = this.H[j * G + i]; if (y >= h) continue; const q = w.idx(i, y, j); if (w.when[q] <= k) continue; const s = .25 + .5 * hash(q, (t * 9) | 0, 3); m.makeScale(M * s, F * s, M * s).setPosition(this.x0 + (i + .5) * M, (y + .5) * F, this.z0 + (j + .5) * M); this.ghost.setMatrixAt(c++, m); } this.ghost.count = c; this.ghost.instanceMatrix.needsUpdate = true; if (k >= a.n) { this.rebuild(); return true; }
  }
  height(x, z) { const lx = x - this.x, lz = z - this.z; if (Math.abs(lx) > 34 || Math.abs(lz) > 34) return 0; const i = Math.floor((x - this.x0) / M), j = Math.floor((z - this.z0) / M); return i < 0 || j < 0 || i >= G || j >= G ? .1 : this.H[j * G + i] * F + .1; }
  pick(ray) { // walk the ray until it dips into a column
    const o = ray.origin, d = ray.direction; let pi = -1, pj = -1; for (let s = 0; s < 420; s += .35) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y < -1) break; const i = Math.floor((x - this.x0) / M), j = Math.floor((z - this.z0) / M); if (i < 0 || j < 0 || i >= G || j >= G) { pi = -1; continue; } const h = this.H[j * G + i] * F; if (y <= h + .05) { if (pi >= 0 && (pi !== i || pj !== j) && y < h - .6) return { hit: [i, j], add: [pi, pj] }; return { hit: [i, j], add: [i, j] }; } pi = i; pj = j; } return null;
  }
  hover(ray, del) { const p = ray && this.pick(ray); this.cur.visible = !!p; if (!p) return; const [i, j] = del ? p.hit : p.add, h = this.H[j * G + i]; this.cur.position.set(this.x0 + (i + .5) * M, ((del ? Math.max(0, h - 1) : h) + .5) * F, this.z0 + (j + .5) * M); this.cur.material.color.set(del ? '#ff4a3a' : '#ffffff'); }
  click(ray, del) { const p = this.pick(ray); if (!p) return false; const [i, j] = del ? p.hit : p.add, k = j * G + i; if (del ? !this.H[k] : this.H[k] >= MAXH) return false; this.push(); if (del) this.H[k]--; else { this.H[k]++; if (this.H[k] === 1 || (this.S[k] >> 3) !== this.style) { let c = -1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + b) * G + i + a; if (i + a >= 0 && i + a < G && j + b >= 0 && j + b < G && this.H[q] && (this.S[q] >> 3) === this.style && hash(k, q, 5) < .55) c = this.S[q]; } this.S[k] = c >= 0 ? c : this.style * 8 + (Math.random() * 8 | 0); } } this.rebuild(); return true; }
}
