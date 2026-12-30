// Wave Function Collapse on a 3D grid, with bitset domains.
// Directions: 0 +x, 1 +z, 2 -x, 3 -z, 4 up, 5 down.
export const DX = [1, 0, -1, 0, 0, 0], DZ = [0, 1, 0, -1, 0, 0], DY = [0, 0, 0, 0, 1, -1];
export const OPP = [2, 3, 0, 1, 5, 4];

const pop = v => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

// rule(a, dir, b) -> may module b sit next to module a in direction dir?
export function compile(n, dirs, rule) {
  const W = Math.ceil(n / 32), allow = [];
  for (let d = 0; d < 6; d++) {
    const t = new Uint32Array(n * W);
    if (dirs.includes(d)) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (rule(a, d, b)) t[a * W + (b >> 5)] |= 1 << (b & 31);
    allow.push(t);
  }
  return { n, W, allow, dirs };
}

export class WFC {
  constructor(set, nx, ny, nz) {
    Object.assign(this, { set, nx, ny, nz });
    this.size = nx * ny * nz;
    this.dom = new Uint32Array(this.size * set.W);
    this.count = new Uint16Array(this.size);
    this.out = new Uint8Array(this.size);
    this.stack = new Int32Array(this.size * 8);
    this.queued = new Uint8Array(this.size);
    this.order = []; this.when = new Uint16Array(this.size); // when[c]: step at which the cell was settled
  }
  idx(x, y, z) { return x + this.nx * (z + this.nz * y); }
  has(c, m) { return (this.dom[c * this.set.W + (m >> 5)] >>> (m & 31)) & 1; }
  // superposition: every cell starts with the modules that `may` permits there
  init(may) {
    const { W, n } = this.set; this.order.length = 0; this.sp = 0; this.queued.fill(0); this.dom.fill(0);
    let c = 0;
    for (let y = 0; y < this.ny; y++) for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++, c++) {
      let k = 0;
      for (let m = 0; m < n; m++) if (may(x, y, z, m)) { this.dom[c * W + (m >> 5)] |= 1 << (m & 31); k++; }
      if (!k) return false;
      this.count[c] = k; this.when[c] = 0;
      if (k < n) this.push(c);
    }
    return this.propagate();
  }
  push(c) { if (!this.queued[c]) { this.queued[c] = 1; this.stack[this.sp++] = c; } }
  propagate() {
    const { W, n, allow, dirs } = this.set, { nx, ny, nz, dom } = this, u = new Uint32Array(W);
    while (this.sp) {
      const c = this.stack[--this.sp]; this.queued[c] = 0;
      const x = c % nx, z = ((c / nx) | 0) % nz, y = (c / (nx * nz)) | 0;
      for (const d of dirs) {
        const X = x + DX[d], Y = y + DY[d], Z = z + DZ[d];
        if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
        const b = X + nx * (Z + nz * Y), al = allow[d];
        u.fill(0);
        for (let w = 0; w < W; w++) { let v = dom[c * W + w]; while (v) { const m = w * 32 + (31 - Math.clz32(v & -v)); v &= v - 1; for (let q = 0; q < W; q++) u[q] |= al[m * W + q]; } }
        let ch = false, k = 0;
        for (let q = 0; q < W; q++) { const o = dom[b * W + q], v = (o & u[q]) >>> 0; if (v !== o) { dom[b * W + q] = v; ch = true; } k += pop(v); }
        if (ch) { if (!k) { this.sp = 0; this.queued.fill(0); return false; } this.count[b] = k; if (k === 1) this.when[b] = this.order.length; this.push(b); }
      }
    }
    return true;
  }
  // collapse until done. rnd(cell, salt) -> 0..1, weight(cell, module) -> number
  run(rnd, weight) {
    const { W, n } = this.set, live = [];
    for (let c = 0; c < this.size; c++) if (this.count[c] > 1) live.push(c);
    const noise = new Float32Array(this.size); for (const c of live) noise[c] = rnd(c, 1) * .9;
    while (live.length) {
      let bi = -1, best = 1e9;
      for (let i = 0; i < live.length; i++) { const c = live[i], k = this.count[c]; if (k < 2) { live[i] = live[live.length - 1]; live.pop(); i--; continue; } const e = k + noise[c]; if (e < best) { best = e; bi = i; } }
      if (bi < 0) break;
      const c = live[bi]; let sum = 0; const opt = [];
      for (let m = 0; m < n; m++) if (this.has(c, m)) { const w = Math.max(1e-5, weight(c, m)); opt.push(m, w); sum += w; }
      let r = rnd(c, 2) * sum, pick = opt[0];
      for (let i = 0; i < opt.length; i += 2) { pick = opt[i]; if ((r -= opt[i + 1]) <= 0) break; }
      for (let q = 0; q < W; q++) this.dom[c * W + q] = 0;
      this.dom[c * W + (pick >> 5)] = (1 << (pick & 31)) >>> 0; this.count[c] = 1; this.order.push(c); this.when[c] = this.order.length; this.push(c);
      if (!this.propagate()) return false; // contradiction: caller retries with a new seed
    }
    for (let c = 0; c < this.size; c++) for (let q = 0; q < W; q++) { const v = this.dom[c * W + q]; if (v) this.out[c] = q * 32 + (31 - Math.clz32(v & -v)); }
    return true;
  }
}
