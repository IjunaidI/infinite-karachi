import { genChunk, buffers } from './city.js';
import { realChunk, realBuffers, readTile, setCoast } from './real.js';
const tiles = new Map(); let lms = [];
onmessage = async e => {
  const m = e.data;
  if (m.coast) { setCoast(m.coast); lms = m.lms; return; }
  if (m.tile) { tiles.set(m.tile, readTile(m.txt)); if (tiles.size > 9) tiles.delete(tiles.keys().next().value); return; }
  const t = performance.now(); let o, b;
  try {
    if (m.real) { o = realChunk(m.cx, m.cz, m.key ? await tiles.get(m.key) : null, lms); b = realBuffers(o); } else { o = genChunk(m.cx, m.cz); o.kind = o.kind.slice(); o.sock = o.sock.slice(); b = buffers(o); }
    o.roofs = new Float32Array(o.roofs); o.ms = performance.now() - t; o.id = m.id; o.run = m.run; postMessage(o, b);
  } catch (err) { postMessage({ fail: m.id, run: m.run, msg: String(err && err.stack || err) }); }
};
postMessage({ ready: 1 });
