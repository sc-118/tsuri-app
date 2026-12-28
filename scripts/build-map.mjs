// 海岸線生成(Natural Earth, パブリックドメイン): npm i world-atlas topojson-client したフォルダで実行
import { createRequire } from 'node:module'; import fs from 'node:fs';
const r = createRequire(process.cwd() + '/x.js'), { feature } = r('topojson-client'), w = JSON.parse(fs.readFileSync(r.resolve('world-atlas/countries-10m.json')));
const out = [];
for (const f of feature(w, w.objects.countries).features) if (['392', '410', '408', '643', '158'].includes(f.id)) {
  for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
    const ring = poly[0]; if (!ring.some(([x, y]) => x > 122 && x < 154.5 && y > 23.5 && y < 46.5)) continue;
    if (f.id !== '392' && !ring.some(([x, y]) => x > 124 && x < 147 && y > 33 && y < 46.5)) continue;
    const q = ring.map(([x, y]) => [Math.min(160, Math.max(118, x)), Math.min(50, y)]);
    out.push({ jp: f.id === '392' ? 1 : 0, p: q.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]).filter((a, i, b) => !i || a[0] !== b[i - 1][0] || a[1] !== b[i - 1][1]) });
  }
}
console.log('[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]');
