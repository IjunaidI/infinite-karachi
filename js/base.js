// Shared constants, hashing, and the big map: coast, districts, landmark plots.
export const T = 24, N = 8, C = T * N, M = 4, F = 3.4;   // tile, tiles per chunk, chunk, module, floor height (metres)
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 7, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function rng(a) { a = (a * 4294967296) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const mod = (a, n) => ((a % n) + n) % n;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export function noise(x, y, s) { const X = Math.floor(x), Y = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y); return lerp(lerp(hash(X, Y, s), hash(X + 1, Y, s), u), lerp(hash(X, Y + 1, s), hash(X + 1, Y + 1, s), u), v); }
// The same formula is written in GLSL in render.js, for the sea.
export const coast = x => 1100 + 46 * Math.sin(x * .0021 + 1.3) + 20 * Math.sin(x * .0073) + 7 * Math.sin(x * .021);
export const BEACH = 74;
export const isLand = (tx, tz) => (tz + 1) * T < coast((tx + .5) * T) - BEACH;

export const D = { SADDAR: 0, OLD: 1, FIN: 2, GUL: 3, DHA: 4, KATCHI: 5, IND: 6, CLIF: 7 };
export const DNAME = ['Saddar', 'Old town', 'Chundrigar Road', 'Gulshan', 'Defence', 'Orangi', 'Port and mills', 'Clifton'];
export function district(tx, tz) {
  const x = tx / N + (hash(tx, tz, 31) - .5) * .25, z = tz / N + (hash(tx, tz, 32) - .5) * .25, near = (a, b, r) => Math.hypot(x - a, z - b) < r;
  if (z > 4.1) return x < -3 ? D.IND : x > 5 ? D.DHA : D.CLIF;
  if (near(-3.8, 1.9, 1.15)) return D.FIN;
  if (near(-1.9, 1.9, 1.9)) return D.SADDAR;
  if (near(-5.4, .4, 2.5)) return D.OLD;
  if (x < -3 && z > 2.9) return D.IND;
  if (z > 2.3 && x > .4 && x < 9) return D.DHA;
  const a = noise(x * .27, z * .27, 5), b = noise(x * .22 + 40, z * .22, 6);
  if (Math.hypot(x, z) > 2.2) {
    if (a > .74) return D.IND; if (a < .29) return D.KATCHI; if (b > .72) return D.OLD; if (b < .24) return D.DHA; if (b > .6 && a > .55) return D.FIN;
  }
  return D.GUL;
}
// Landmark plots: chunk, first tile and size in tiles. x/z are filled in below.
export const LAND = [
  { id: 'mazar', o: [0, -4.6], name: 'Mazar-e-Quaid', ur: 'مزارِ قائد', cx: 0, cz: 0, t: [2, 2, 6, 6], g: 1, top: 46, fact: 'White marble tomb of Muhammad Ali Jinnah, the founder of Pakistan.' },
  { id: 'empress', o: [3, 4.6], name: 'Empress Market', ur: 'ایمپریس مارکیٹ', cx: -2, cz: 1, t: [2, 2, 5, 4], g: 4, top: 46, fact: 'Saddar\'s Victorian market hall, opened in 1889.' },
  { id: 'frere', o: [-6.5, 0], name: 'Frere Hall', ur: 'فریئر ہال', cx: -1, cz: 3, t: [2, 2, 5, 5], g: 1, top: 46, fact: 'Venetian Gothic hall from 1865, with a library inside.' },
  { id: 'tower', o: [-6, 0], name: 'Merewether Tower', ur: 'میری ویدر ٹاور', cx: -5, cz: 2, t: [2, 2, 2, 2], g: 3, top: 34, fact: 'Gothic clock tower from 1892. Bus conductors just shout "Tower".' },
  { id: 'plaza', o: [-9, -5], name: 'The round bank tower', ur: 'بینک پلازہ', cx: -4, cz: 1, t: [3, 3, 3, 3], g: 3, top: 104, fact: 'A nod to the round concrete bank headquarters on Chundrigar Road.' },
  { id: 'mohatta', j: [66, 44], o: [7, .5], name: 'Mohatta Palace', ur: 'موہٹہ پیلس', cx: 1, cz: 4, t: [2, 2, 4, 3], g: 1, top: 30, fact: 'Pink Jodhpur stone and yellow Gizri stone, built in the 1920s.' },
  { id: 'talwar', o: [1, -4.6], name: 'Teen Talwar', ur: 'تین تلوار', cx: 0, cz: 3, t: [3, 3, 2, 2], g: 3, top: 26, fact: 'Three marble swords, for unity, faith and discipline.' },
  { id: 'tooba', o: [0, -4.6], name: 'Masjid-e-Tooba', ur: 'مسجدِ طوبیٰ', cx: 4, cz: 3, t: [2, 2, 5, 5], g: 1, top: 44, fact: 'One huge shallow dome from 1969, with no pillars holding it up.' },
  { id: 'stadium', o: [0, -4.6], name: 'The cricket stadium', ur: 'کرکٹ اسٹیڈیم', cx: 3, cz: -2, t: [2, 2, 6, 6], g: 1, top: 48, fact: 'Land on the pitch. Nobody will stop you.' },
  { id: 'port', o: [0, -4.6], name: 'Karachi port', ur: 'کراچی بندرگاہ', cx: -5, cz: 4, t: [2, 2, 6, 5], g: 4, top: 60, fact: 'Cranes, containers and the smell of the harbour.' }
];
for (const l of LAND) { l.x = l.cx * C + (l.t[0] + l.t[2] / 2) * T; l.z = l.cz * C + (l.t[1] + l.t[3] / 2) * T; }
export const EXTRA = [
  { id: 'wheel', o: [0, -4.6], name: 'Sea View', ur: 'سی ویو', x: 60, z: coast(60) - 44, top: 44, fact: 'Camels, corn on the cob and a big wheel.' },
  { id: 'manora', o: [0, -4.6], name: 'Manora lighthouse', ur: 'منوڑہ لائٹ ہاؤس', x: -1120, z: 1420, top: 46, fact: 'The light at the harbour mouth. It sweeps after dark.' }
];
const res = new Map();
LAND.forEach((l, i) => { for (let a = 0; a < l.t[2]; a++) for (let b = 0; b < l.t[3]; b++) res.set((l.cx * N + l.t[0] + a) + ',' + (l.cz * N + l.t[1] + b), i); });
export const reserved = (tx, tz) => { const v = res.get(tx + ',' + tz); return v === undefined ? -1 : v; };
// Avenues run dead straight for ever: one per chunk column and row, a few left out.
const must = new Set([0, -5, -2, -1, 1, 3, 4]);
export const aveCol = cx => must.has(cx) || hash(cx, 0, 71) > .2 ? cx * N + (hash(cx, 0, 72) < .5 ? 0 : 1) : null;
export const aveRow = cz => must.has(cz) || hash(cz, 0, 73) > .2 ? cz * N + (hash(cz, 0, 74) < .5 ? 0 : 1) : null;
export const isAveCol = tx => aveCol(Math.floor(tx / N)) === tx, isAveRow = tz => aveRow(Math.floor(tz / N)) === tz;
