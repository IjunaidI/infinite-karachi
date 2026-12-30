// Streams chunks from the workers and turns them into a few instanced meshes each.
import * as THREE from 'three';
import { C } from './base.js';
import { TILES } from './places.js';
import { WALL, INST, HG, HN } from './emit.js';
import { propMat, propDepth, wallDepth, groundMat, patch, realMat, realGround } from './render.js';
export const DETAIL = new Set(['slim', 'man', 'bike', 'stall', 'umbrella', 'dish']); // hidden first as you move away
const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, .5, 0);
const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
export function instGeo(base, arr, stride, layout, sphere, dyn) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv', 'aCol']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]);
  const b = new THREE.InstancedInterleavedBuffer(arr, stride); if (dyn) b.setUsage(THREE.DynamicDrawUsage); let o = 0; for (const [n, s] of layout) { g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, s, o)); o += s; }
  g.instanceCount = arr.length / stride; g.boundingSphere = sphere; g.userData = { b }; return g;
}
const plate = new THREE.PlaneGeometry(C, C); plate.rotateX(-Math.PI / 2); plate.translate(C / 2, 0, C / 2);
const LW = [['iP', 3], ['iA', 4], ['iB', 2], ['iC', 3], ['sd', 1]], LI = [['iP', 3], ['iS', 3], ['iR', 4], ['iC', 3], ['iL', 1]], LG = [['iP', 2], ['iA', 4], ['iB', 3]];
// pack panels as pos3, (w h dir layer), (ru rv seed), colour
function packWalls(a) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += WALL) { o[i] = a[i]; o[i + 1] = a[i + 1]; o[i + 2] = a[i + 2]; o[i + 3] = a[i + 3]; o[i + 4] = a[i + 4]; o[i + 5] = a[i + 5]; o[i + 6] = a[i + 6]; o[i + 7] = a[i + 7]; o[i + 8] = a[i + 8]; o[i + 9] = a[i + 12]; o[i + 10] = a[i + 9]; o[i + 11] = a[i + 10]; o[i + 12] = a[i + 11]; o[i + 13] = a[i + 13]; } return o; }
const LW2 = [['iP', 3], ['iA', 4], ['iB', 3], ['iC', 3], ['iL', 1]]; void LW;
const wireMat = patch(new THREE.LineBasicMaterial({ color: '#17181a' }), 'wire');
// a note for the upscaler: which way a moving thing is heading (64 directions) and how fast (m/s). Speed 0 means "moving, but no telling how"
export const note = (yaw, v) => 100 * (1 + (((Math.round(yaw / 6.2831853 * 64) % 64) + 64) % 64) * 31 + Math.min(30, Math.round(v)));
export class DynSet { // a pool of moving instances
  constructor(scene, geo, cap, shadow = true, mat = propMat, lit = .35) { this.lit = lit; this.a = new Float32Array(cap * INST); this.cap = cap; this.n = 0; this.g = instGeo(geo, this.a, INST, LI, new THREE.Sphere(new THREE.Vector3(), 1e6), true); this.m = new THREE.Mesh(this.g, mat); this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.receiveShadow = mat === propMat; this.m.customDepthMaterial = propDepth; scene.add(this.m); this.far = new Float32Array(cap * INST); this.nf = 0; this.sh = 0; this.m.onBeforeShadow = () => { this.g.instanceCount = this.sh; }; this.m.onAfterShadow = () => { this.g.instanceCount = this.n; }; }
  begin() { this.n = 0; this.nf = 0; }
  put(x, y, z, sx, sy, sz, yaw, tilt, taper, em, r, g, b, far, mv = 100) { if (this.n + this.nf >= this.cap) return; const a = far ? this.far : this.a, o = (far ? this.nf++ : this.n++) * INST; // far ones go last and cast no shadow
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = sx; a[o + 4] = sy; a[o + 5] = sz; a[o + 6] = yaw; a[o + 7] = tilt; a[o + 8] = taper; a[o + 9] = em; a[o + 10] = r; a[o + 11] = g; a[o + 12] = b; a[o + 13] = this.lit + mv; }
  end() { this.sh = this.n; if (this.nf) { this.a.set(this.far.subarray(0, this.nf * INST), this.n * INST); this.n += this.nf; } this.g.instanceCount = this.n; this.m.visible = this.n > 0; const b = this.g.userData.b; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * INST); b.needsUpdate = true; }
}
export function meshes(o, models, wallMat, x, z) { // o: result of Emit.finish()
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData = { near: [], det: [], all: [] }; let mh = 12; const h = o.h; for (let i = 0; i < h.length; i += 3) if (h[i] > mh) mh = h[i]; mh += 24; const sp = new THREE.Sphere(new THREE.Vector3(C / 2, mh / 2, C / 2), Math.hypot(C / 2 + 12, C / 2 + 12, mh / 2));
  const add = (geo, mat, dep, bucket) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.customDepthMaterial = dep; g.add(m); g.userData.all.push(m); if (bucket) g.userData[bucket].push(m); return m; };
  if (o.walls.length) add(instGeo(quad, packWalls(o.walls), WALL, LW2, sp), wallMat, wallDepth);
  if (o.ground?.length) { const m = add(instGeo(flat, o.ground, 9, LG, sp), groundMat); m.userData.flat = true; }
  if (o.layer >= 0) { const q = new THREE.BufferGeometry(); q.index = plate.index; q.setAttribute('position', plate.attributes.position); q.setAttribute('normal', plate.attributes.normal); q.setAttribute('iL', new THREE.BufferAttribute(new Float32Array(4).fill(o.layer), 1)); q.boundingSphere = sp; const m = add(q, realMat); m.userData.flat = true; }
  for (const k in o.far) add(instGeo(models[k], o.far[k], INST, LI, sp), propMat, propDepth);
  for (const k in o.near) add(instGeo(models[k], o.near[k], INST, LI, sp), propMat, propDepth, DETAIL.has(k) ? 'det' : 'near').userData.slim = k === 'slim';
  if (o.wires.length) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(o.wires, 3)); b.boundingSphere = sp; const l = new THREE.LineSegments(b, wireMat); g.add(l); g.userData.det.push(l); }
  return g;
}
export function drop(g) { g.parent?.remove(g); g.traverse(m => { if (m.geometry) { const q = m.geometry; for (const k of ['position', 'normal', 'uv', 'aCol']) if (m.isMesh) q.deleteAttribute(k); if (m.isMesh) q.index = null; q.dispose(); } }); }
const GT = 256;
export class World {
  constructor(scene, models, wallMat) {
    Object.assign(this, { scene, models, wallMat }); this.ch = new Map(); this.wait = new Map(); this.done = []; this.R = 5; this.near = 330; this.det = 210; this.sd = 150; this.free = []; this.onchunk = null; this.light = null; this.built = 0; this.ms = 0; this.real = false; this.run = 0; this.txt = new Map(); this.info = null; this.slots = []; this.base = new URL('../map/t/', import.meta.url).href;
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)); this.local = null;
    const url = new URL('./gen.worker.js', import.meta.url).href; let tried = false;
    const spawn = src => { for (let i = 0; i < n; i++) { const w = new Worker(src, { type: 'module' }); w.load = 0; w.tiles = []; w.onmessage = e => { const m = e.data; if (m.ready) { if (!this.local) { this.free.push(w); if (this.info) w.postMessage(this.info); } return; } w.load--; if (m.run !== this.run) return; this.wait.delete(m.id || m.fail); if (m.fail) { console.warn(m.msg); this.bad.add(m.fail); return; } this.done.push(m); }; w.onerror = () => second(); } };
    // a sandboxed page may not start a worker from a file directly; a one-line blob that imports it is the second try
    const second = () => { if (this.free.length) return; if (tried) return this.fallback(); tried = true; try { spawn(URL.createObjectURL(new Blob([`import ${JSON.stringify(url)};`], { type: 'text/javascript' }))); } catch { this.fallback(); } };
    this.bad = new Set(); try { spawn(url); } catch { second(); }
    setTimeout(() => { if (!this.free.length) this.fallback(); }, 6000);
  }
  // no workers here: build on the main thread, one chunk at a time
  async fallback() { if (this.local || this.free.length) return; this.local = {}; this.wait.clear(); const [a, b] = await Promise.all([import('./city.js'), import('./real.js')]), tl = new Map(); let busy = false; this.local = { go: async (i, j, k, key) => { if (busy) return; busy = true; const run = this.run; try { let o; if (this.real) { if (key && !tl.has(key)) { tl.set(key, await b.readTile(this.txt.get(key))); if (tl.size > 6) tl.delete(tl.keys().next().value); } o = b.realChunk(i, j, key ? tl.get(key) : null, this.info.lms); } else o = a.genChunk(i, j); o.id = k; o.roofs = new Float32Array(o.roofs); if (run === this.run) this.done.push(o); } catch (e) { console.warn(e); this.bad.add(k); } busy = false; } }; }
  inform(info) { this.info = info; for (const w of this.free) w.postMessage(info); }
  setReal(on) { this.run++; this.real = on; for (const c of this.ch.values()) { drop(c.g); this.light?.touch(c.cx, c.cz); } this.ch.clear(); this.wait.clear(); this.done.length = 0; this.bad.clear(); this.built = 0; this.layers(on ? this.need() : 0); }
  need() { return Math.ceil(Math.PI * (this.R + 1.7) ** 2) + 12; }
  layers(n) { // one ground picture per chunk, in a shared texture array
    const old = realGround.t.value; if (old) { if (old.image.depth === n) return; old.dispose(); } if (!n) { realGround.t.value = null; this.slots = []; return; }
    const t = new THREE.DataArrayTexture(new Uint8Array(GT * GT * 4 * n), GT, GT, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; realGround.t.value = t; this.slots = Array.from({ length: n }, (_, i) => n - 1 - i); }
  resize() { if (!this.real) return; const n = this.need(); if (realGround.t.value?.image.depth !== n) this.setReal(true); }
  tile(key) { if (!TILES.has(key)) return ''; const v = this.txt.get(key); if (typeof v === 'string') return key; if (!v) { this.txt.set(key, 1); fetch(this.base + key + '.json').then(r => { if (!r.ok) throw r.status; return r.text(); }).then(x => { this.txt.set(key, x); if (this.txt.size > 30) for (const [k, q] of this.txt) if (typeof q === 'string' && k !== key) { this.txt.delete(k); break; } }).catch(e => { console.warn('map tile', key, e); setTimeout(() => this.txt.delete(key), 3000); }); } return null; }
  at(x, z) { return this.ch.get(Math.floor(x / C) + ',' + Math.floor(z / C)); }
  zoneAt(x, z) { const c = this.at(x, z); if (!c?.zone) return 0; return c.zone[(((z % C) + C) % C / 48 | 0) * 4 + (((x % C) + C) % C / 48 | 0)]; }
  // height of whatever you would land on. y: your own height, so a flyover overhead does not count as ground
  look(x, z, fn) { const cx = Math.floor(x / C), cz = Math.floor(z / C); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const lx = x - (cx + a) * C + 12, lz = z - (cz + b) * C + 12; if (lx < 0 || lz < 0 || lx >= C + 24 || lz >= C + 24) continue; const c = this.ch.get((cx + a) + ',' + (cz + b)); if (c) fn(c, (lz / HG | 0) * HN + (lx / HG | 0)); } }
  hAt(x, z, y = 1e9) { let h = 0; this.look(x, z, (c, k) => { h = Math.max(h, c.h[k]); if (c.dk) for (const q of [c.dk[k], c.dk[k + HN * HN]]) if (q > 0 && y > q - 1.7) h = Math.max(h, q); }); return Math.max(h, this.extraH?.(x, z) || 0); }
  roofAt(x, z, y) { let r = 1e9; this.look(x, z, (c, k) => { if (c.dk) for (const q of [c.dk[k], c.dk[k + HN * HN]]) if (q > 0 && y <= q - 1.7) r = Math.min(r, q - 1.1); }); return r; } // underside of a deck above you
  update(p, fwd, dt, quick) {
    const cx = p.x / C - .5, cz = p.z / C - .5, R = this.R, want = [];
    for (let j = Math.floor(cz - R); j <= cz + R + 1; j++) for (let i = Math.floor(cx - R); i <= cx + R + 1; i++) { const d = Math.hypot(i - cx, j - cz); if (d > R) continue; const k = i + ',' + j; if (!this.ch.has(k) && !this.wait.has(k) && !this.bad.has(k)) want.push([d - ((i - cx) * fwd.x + (j - cz) * fwd.z) * .35, i, j, k]); }
    this.missing = want.length + this.wait.size + this.done.length; want.sort((a, b) => a[0] - b[0]); const ready = [];
    if (this.real) { if (this.info) for (const w of want) { const key = this.tile(Math.floor(w[1] / 16) + '_' + Math.floor(w[2] / 16)); if (key !== null) { w[4] = key; ready.push(w); } } } else ready.push(...want);
    for (const w of this.free) while (w.load < 2 && ready.length) { const [, i, j, k, key] = ready.shift(); w.load++; this.wait.set(k, 1); if (key && !w.tiles.includes(key)) { w.postMessage({ tile: key, txt: this.txt.get(key) }); w.tiles.push(key); if (w.tiles.length > 9) w.tiles.shift(); } w.postMessage({ cx: i, cz: j, id: k, run: this.run, real: this.real, key }); }
    if (this.local?.go && ready.length) this.local.go(ready[0][1], ready[0][2], ready[0][3], ready[0][4]);
    for (let q = 0; q < (quick ? 6 : 2) && this.done.length; q++) this.make(this.done.shift());
    for (const [k, c] of this.ch) {
      const dx = Math.max(Math.abs(p.x - c.x) - C / 2, 0), dz = Math.max(Math.abs(p.z - c.z) - C / 2, 0), d = Math.hypot(dx, dz, p.y * .6); if (Math.hypot(c.cx - cx, c.cz - cz) > R + (this.real ? 1 : 1.6)) { this.lose(k, c); continue; }
      if (c.t < 1) { c.t = Math.min(1, c.t + dt * (quick ? 3 : 1.1)); const e = 1 - (1 - c.t) ** 3; c.g.scale.y = Math.max(.001, e); }
      const u = c.g.userData, nr = d < this.near, dt2 = d < this.det, sh = d < this.sd; for (const m of u.near) m.visible = nr; for (const m of u.det) m.visible = dt2; if (c.sh !== sh) { c.sh = sh; for (const m of u.all) m.castShadow = sh && !m.userData.flat && !m.userData.slim; }
    }
  }
  lose(k, c) { drop(c.g); this.ch.delete(k); this.light?.touch(c.cx, c.cz); if (c.layer >= 0) this.slots.push(c.layer); }
  make(o) {
    if (this.ch.has(o.id)) return; const x = o.cx * C, z = o.cz * C; if (o.tex) { if (!this.slots.length) return; o.layer = this.slots.pop(); const t = realGround.t.value; t.image.data.set(o.tex, o.layer * GT * GT * 4); t.addLayerUpdate(o.layer); t.needsUpdate = true; }
    const g = meshes(o, this.models, this.wallMat, x, z); g.scale.y = .001; this.scene.add(g); const c = { g, cx: o.cx, cz: o.cz, x: x + C / 2, z: z + C / 2, h: o.h, dk: o.dk, roofs: o.roofs, t: 0, kind: o.kind, sock: o.sock, layer: o.layer ?? -1, zone: o.zone, nm: o.nm, names: o.names, lanes: o.lanes, rnames: o.rnames, mini: o.mini, nb: o.nb || 0 }; this.ch.set(o.id, c); this.light?.touch(o.cx, o.cz); this.built++; this.ms = o.ms ? this.ms * .9 + o.ms * .1 : this.ms; this.onchunk?.(c); }
}
