// City-wide light, worked out on the graphics card from one small height map of every block in view.
//   shade: for each 2 m of ground, the height below which the sun cannot reach. One lookup tells any wall, roof or
//          road whether it is in shadow, however far away the building casting it is.
//   sky:   how built-up the surroundings are, which darkens narrow lanes and the space under flyovers.
import * as THREE from 'three';
import { C } from './base.js';
import { HG, HN } from './emit.js';
import { U } from './render.js';
const B = C / HG, MG = (HN - B) / 2; // cells per block, and the margin each block carries of its neighbours
export class CityLight {
  constructor(r, chunks) {
    this.r = r; this.ch = chunks; this.n = 0; this.todo = new Set(); this.dirty = true; this.last = new THREE.Vector3(); this.at = 0; this.org = new THREE.Vector2(); this.tmp = new Float32Array(B * B);
    this.src = new THREE.DataTexture(new Uint16Array(B * B), B, B, THREE.RedFormat, THREE.HalfFloatType); this.src.unpackAlignment = 2; this.src.needsUpdate = true; this.pos = new THREE.Vector2();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const mk = (f, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, off: { value: new THREE.Vector2() }, org: { value: this.org }, drop: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float; precision highp sampler2D; varying vec2 v; uniform sampler2D t; uniform vec2 off,org; uniform float drop; void main(){' + f + '}' });
    // each pass doubles how far a shadow can reach: 2 m, 4 m, 8 m ... 1 km in nine passes
    this.sweep = mk('float a=textureLod(t,v,0.).r; vec2 r=fract(v-org)+off; float b=(r.x<0.||r.y<0.||r.x>1.||r.y>1.)?0.:textureLod(t,v+off,0.).r-drop; gl_FragColor=vec4(max(a,b),0.,0.,1.);');
    this.soft = mk('\n#define H(o) min(textureLod(t,v+off*(o),0.).r,18.)\n float s=H(0.)*.227+(H(1.385)+H(-1.385))*.316+(H(3.23)+H(-3.23))*.0703; gl_FragColor=vec4(s,0.,0.,1.);');
  }
  resize(R) { // a wrapping map just big enough for the blocks in view
    const n = Math.ceil(2 * (R + 1.6)) + 1; if (n === this.n) return; this.dispose(); this.n = n; const s = n * B, o = { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.h = new THREE.DataTexture(new Uint16Array(s * s), s, s, THREE.RedFormat, THREE.HalfFloatType); this.h.unpackAlignment = 2; this.h.wrapS = this.h.wrapT = THREE.RepeatWrapping; this.h.minFilter = this.h.magFilter = THREE.LinearFilter; this.h.needsUpdate = true;
    this.sh = [0, 1].map(() => new THREE.WebGLRenderTarget(s, s, o)); this.sk = [0, 1].map(() => new THREE.WebGLRenderTarget(s / 2, s / 2, o)); this.todo.clear(); for (const k of this.ch.keys()) this.todo.add(k); this.dirty = true; this.at = 0; U.tH.value = this.h; U.uSM.value.x = 1 / (n * C);
  }
  dispose() { this.h?.dispose(); this.sh?.forEach(t => t.dispose()); this.sk?.forEach(t => t.dispose()); }
  touch(cx, cz) { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) this.todo.add((cx + a) + ',' + (cz + b)); }
  block(k) { // one block of heights, with whatever its neighbours lean over the edge
    const [cx, cz] = k.split(',').map(Number), T = this.tmp.fill(0), n = this.n; let any = false;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const c = this.ch.get((cx + a) + ',' + (cz + b)); if (!c) continue; any = true; const h = c.h, dk = c.dk, ox = MG - a * B, oz = MG - b * B, i0 = Math.max(0, -ox), i1 = Math.min(B, HN - ox), j0 = Math.max(0, -oz), j1 = Math.min(B, HN - oz);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const q = (j + oz) * HN + i + ox, o = j * B + i; let v = h[q]; if (dk) v = Math.max(v, dk[q], dk[q + HN * HN]); if (v > T[o]) T[o] = v; } }
    const mx = ((cx % n) + n) % n, mz = ((cz % n) + n) % n; if (!any || !this.ch.has(k)) { for (const c of this.ch.values()) if ((((c.cx % n) + n) % n) === mx && (((c.cz % n) + n) % n) === mz) return; } // another block already lives in this slot
    const d = this.src.image.data, f = THREE.DataUtils.toHalfFloat; for (let i = 0; i < d.length; i++) d[i] = T[i] ? f(T[i]) : 0; this.src.needsUpdate = true; this.pos.set(mx * B, mz * B); this.r.copyTextureToTexture(this.src, this.h, null, this.pos); this.dirty = true;
  }
  pass(m, src, dst, x, y, drop = 0) { m.uniforms.t.value = src; m.uniforms.off.value.set(x, y); m.uniforms.drop.value = drop; this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  update(p, now, R) {
    this.resize(R); let q = 0; for (const k of this.todo) { this.todo.delete(k); this.block(k); if (++q >= 5) break; }
    const s = U.uSun.value, hl = Math.hypot(s.x, s.z) || 1e-4, tan = s.y / hl, moved = this.last.distanceToSquared(s) > 1e-7, n = this.n, ox = Math.floor(p.x / C - n / 2 + .5), oz = Math.floor(p.z / C - n / 2 + .5), shift = ox !== this.ox || oz !== this.oz;
    if (!(moved || ((this.dirty || shift) && now - this.at > (this.todo.size ? .5 : .12)))) return; this.at = now; this.last.copy(s); this.ox = ox; this.oz = oz; this.org.set(ox / n - Math.floor(ox / n), oz / n - Math.floor(oz / n));
    const r = this.r, old = r.getRenderTarget(), dx = s.x / hl / (n * C), dz = s.z / hl / (n * C), np = Math.min(9, Math.max(4, Math.ceil(Math.log2(130 / tan / HG)))); let src = this.h, k = 0; const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    for (let i = 0; i < np; i++) { const d = HG * 2 ** i, dst = this.sh[k ^= 1]; this.pass(this.sweep, src, dst, dx * d, dz * d, d * tan); src = dst.texture; this.cur = dst; }
    if (this.dirty) { const e = 2 / (n * B); this.pass(this.soft, this.h, this.sk[1], e, 0); this.pass(this.soft, this.sk[1].texture, this.sk[0], 0, e); }
    r.setRenderTarget(old); r.shadowMap.autoUpdate = auto; this.dirty = false; U.tShade.value = this.cur.texture; U.tSky.value = this.sk[0].texture; U.uSunH.value.set(s.x / hl, s.z / hl, tan); U.uWin.value.set((ox + n / 2) * C, (oz + n / 2) * C, n * C / 2 - 4);
  }
}
