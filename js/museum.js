// Every building type side by side on one island, so you can fly along the shelves and compare them.
import * as THREE from 'three';
import { M, F, hash, rng } from './base.js';
import { Emit, HG, HN } from './emit.js';
import { STYLE, solve, build } from './blocks.js';
import { TYPES, SPECIAL, KITOF, topper } from './types.js';
import { mosque } from './real.js';
import { meshes, drop } from './world.js';
import { patch } from './render.js';
export const LABEL = { raw: 'Katchi abadi house', old: 'Old city house', colonial: 'Saddar sandstone', flats: 'Apartment block', tower: 'Office tower', villa: 'Bungalow', sea: 'Sea View flats', shed: 'Industrial shed', mosque: 'Mosque', house: 'Family house', shack: 'Jhuggi', goth: 'Goth mud house', rawtall: 'Narrow walk-up', rawshop: 'Painted shop house', portions: 'Portions', villa70: 'Seventies bungalow', villatile: 'Tiled-roof villa', villaglass: 'Glass and wood villa', quarters: 'Government quarters', walkup: 'KDA walk-up', plotapt: 'Caged-balcony flats', highrise: 'High-rise', deco: 'Art Deco corner', timber: 'Timber balconies', godown: 'Godown', plaza: 'Commercial plaza', mall: 'Shopping mall', glass: 'Glass tower', brutal: 'Concrete office', hotel: 'Hotel', market: 'Bazaar hall', school: 'School', hospital: 'Hospital', church: 'Church', temple: 'Mandir', shrine: 'Dargah', shopmosque: 'Mosque over shops', pump: 'Petrol pump', shaadi: 'Shaadi hall', cinema: 'Cinema', govt: 'Government office', factory: 'Factory', mill: 'Textile mill', tanks: 'Oil tank', coldstore: 'Cold store', clinic: 'Clinic', frame: 'Under construction', watertower: 'Water tower', college: 'College', station: 'Railway station' };
const FL = { raw: 2, old: 4, colonial: 3, flats: 6, tower: 12, villa: 2, sea: 10, house: 2, rawtall: 5, rawshop: 2, portions: 3, villa70: 2, villatile: 2, villaglass: 2, quarters: 1, walkup: 4, plotapt: 6, highrise: 14, deco: 4, timber: 3, plaza: 4, glass: 14, brutal: 8, hotel: 6, school: 2, hospital: 4, govt: 2, frame: 4, clinic: 2, college: 3, station: 1, mall: 3 };
const W = { shack: 4.5, raw: 8, rawtall: 6, rawshop: 8, goth: 13, shopmosque: 11, tanks: 13, house: 10, quarters: 12, clinic: 9, portions: 9, old: 9, timber: 11, walkup: 17 }, COLS = 9, PX = 21, PZ = 29;
export class Museum {
  constructor(scene, models, wallMat) { Object.assign(this, { scene, models, wallMat }); this.x = this.z = 0; this.g = null; }
  place(x, z) { this.x = x; this.z = z; if (this.g) { this.g.position.set(x - 96, 0, z - 96); this.lab.position.set(x, 0, z); } }
  make() {
    if (this.g) return; const E = new Emit(); E.box(96, -6, 96, 206, 6.02, 190, '#cbb68f'); E.box(96, -.02, 96, 198, .1, 182, '#a59b88');
    const rows = Math.ceil(TYPES.length / COLS), cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const c = cv.getContext('2d'), pos = [], uv = [], ix = [];
    TYPES.forEach((k, i) => {
      const a = i % COLS, b = i / COLS | 0, x = 96 + (a - (COLS - 1) / 2) * PX, z = 96 + (b - (rows - 1) / 2) * PZ, w = W[k] || 15, d = Math.min(w, 13), R = rng(hash(i, 5, 9)), h = FL[k] || 2, st = STYLE[KITOF[k] || k]; E.frame(x, z, 0);
      if (SPECIAL[k]) SPECIAL[k](E, R, w, k === 'tanks' ? w : d, h); else if (k === 'mosque') mosque(E, R, 14, 13); else if (k === 'shed') E.block(0, 0, 0, w, 7, d, 44, '#c08a5e', { roof: 44, roofc: '#c08a5e' });
      else { const nx = Math.max(1, Math.round(w / 4)), nz = Math.max(1, Math.round(d / 4)), bk = { nx, nz, ny: h + 3, col: (p, q) => p < 0 || q < 0 || p >= nx || q >= nz ? null : { min: h, max: h, plot: i + 1 }, side: (p, q, s) => s === 1 ? 0 : 2, style: () => st }; E.frame(x, z, 0, w / nx / M, d / nz / M); build(E, bk, solve(bk, .31 + i * .01), -nx * 2, -nz * 2, .31 + i * .01); E.frame(x, z, 0); topper(k, E, R, w, d, h * F); }
      E.f = null; const u = (i % 8) * 256, v = (i / 8 | 0) * 128; c.fillStyle = '#b80f56'; c.beginPath(); c.roundRect(u + 6, v + 30, 244, 68, 18); c.fill(); c.fillStyle = '#fff8ea'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '30px Lalezar,Impact,sans-serif'; c.fillText(LABEL[k] || k, u + 128, v + 67, 224); c.fillStyle = '#f6bd2c'; c.fillRect(u + 24, v + 94, 208, 5);
      const o = pos.length / 3, lx = x - 96, lz = z - 96 + 11.2; pos.push(lx - 5.2, .3, lz, lx + 5.2, .3, lz, lx + 5.2, 2.9, lz, lx - 5.2, 2.9, lz); uv.push(u / 2048, 1 - (v + 100) / 1024, (u + 256) / 2048, 1 - (v + 100) / 1024, (u + 256) / 2048, 1 - (v + 28) / 1024, u / 2048, 1 - (v + 28) / 1024); ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      if (i % 2) E.box(x + PX / 2, 6.6, z + 10, .8, .14, .5, '#fff0d2', { em: 5 }), E.cyl(x + PX / 2, 0, z + 10, .1, 6.6, '#8b9296');
    });
    const o = E.finish(); this.h = o.h; this.g = meshes(o, this.models, this.wallMat, this.x - 96, this.z - 96); for (const m of this.g.userData.all) m.castShadow = true; this.scene.add(this.g);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.lab = new THREE.Mesh(g, patch(new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }), 'label')); this.lab.position.set(this.x, 0, this.z); this.scene.add(this.lab);
  }
  show(p) { const near = Math.hypot(p.x - this.x, p.z - this.z) < 900; if (near && !this.g) this.make(); if (this.g) this.g.visible = this.lab.visible = near; }
  height(x, z) { if (!this.g) return 0; const a = x - this.x + 96 + 12, b = z - this.z + 96 + 12; if (a < 0 || b < 0 || a >= HN * HG || b >= HN * HG) return 0; return Math.max(.08, this.h[(b / HG | 0) * HN + (a / HG | 0)]); }
}
