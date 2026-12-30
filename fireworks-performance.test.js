import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./src/components/FireworksCanvas.jsx', import.meta.url), 'utf8');
const extract = (pattern) => {
  const match = source.match(pattern);
  assert.ok(match, `Kode tidak ditemukan: ${pattern}`);
  return match[0];
};

const pushRingPoint = runInNewContext(`(${extract(/function pushRingPoint\(p, x, y\) \{[\s\S]*?\n\}/)})`);
const strokeRing = runInNewContext(`(${extract(/function strokeRing\(ctx, p, startOffset\) \{[\s\S]*?\n\}/)})`);
const particle = { hx: new Float32Array(3), hy: new Float32Array(3), hHead: 0, hCount: 0, historyLen: 3 };
for (let i = 1; i <= 4; i++) pushRingPoint(particle, i, i * 2);
const points = [];
const ctx = {
  beginPath() {},
  moveTo(x, y) { points.push([x, y]); },
  lineTo(x, y) { points.push([x, y]); },
  stroke() {},
};
strokeRing(ctx, particle, 1);
assert.deepEqual(points, [[3, 6], [4, 8]]);

for (const name of ['particles', 'strobes', 'flashes']) {
  const code = extract(new RegExp(`${name}\\[i\\] = ${name}\\[${name}\\.length - 1\\];\\s*${name}\\.pop\\(\\);`));
  const values = [1, 2, 3, 4];
  runInNewContext(code, { [name]: values, i: 1 });
  assert.deepEqual(values, [1, 4, 3]);
}

console.log('Pemeriksaan ring buffer dan swap-remove lulus.');
