// 既存アプリ(伊予港 2026-12-28)の表示値との照合
import fs from 'node:fs'; import assert from 'node:assert';
import * as C from '../js/calc.js';
const st = JSON.parse(fs.readFileSync(new URL('../data/stations.json', import.meta.url)));
const day = Date.parse('2026-12-28T00:00+09:00'), m = st.find(s => s.n === '松山'), td = C.tideDay(m, day), [la, lo] = [33.755, 132.70];
const sun = C.riseSet('sun', day, la, lo), moon = C.riseSet('moon', day, la, lo), mi = C.moonInfo(day);
const min = s => { const [h, n] = s.split(':'); return h * 60 + +n; }, near = (l, t, ref, tol) => { console.log(l, C.hm(t), '基準', ref); assert(Math.abs(min(C.hm(t)) - min(ref)) <= tol, l); };
[['5:40', -1], ['12:29', 314], ['18:30', 90]].forEach(([t, v], i) => { near('満干', td.ext[i].t, t, 10); console.log('   潮位', td.ext[i].v.toFixed(0), '基準', v); assert(Math.abs(td.ext[i].v - v) <= 25); });
const n = C.tideAt(td, day + 23.4 * C.H); console.log('23:24', n.v.toFixed(0), n.phase, n.bu.toFixed(1), '基準 252 上げ8.6');
near('日出', sun.rise, '7:13', 2); near('日入', sun.set, '17:08', 2); near('月入', moon.set, '10:23', 3); near('月出', moon.rise, '22:02', 3);
console.log(mi.age.toFixed(1), mi.lunar); assert.equal(mi.age.toFixed(1), '19.1'); assert.equal(mi.lunar, '11月20日');
const names = [0, 1, 2, 3].map(i => C.moonInfo(day + i * C.DAY).tide); console.log(names.join()); assert.deepEqual(names, ['中潮', '中潮', '小潮', '小潮']);
for (const s of st) { const d = C.tideDay(s, day); assert(d.day.length === 145 && d.pts.every(p => isFinite(p.v)), s.n); }
const ref = '小小長若中中大大大大中中中中小小小長若中中大大大大中中中中小小'; // 2026年12月の潮名
[...ref].forEach((r, i) => assert.equal(C.moonInfo(Date.parse('2026-12-01T00:00+09:00') + i * C.DAY).tide[0], r, `12/${i + 1}`));
let prev; for (let i = 0; i < 60; i++) { const x = C.moonInfo(day + i * C.DAY); if (x.tide !== prev) process.stdout.write(x.tide + '@' + x.lunar + ' '); prev = x.tide; }
const sc = C.scoreDay(m, day, la, lo); console.log('\nscore', sc.day.toFixed(1), sc.hours.map(h => h.v.toFixed(1)).join(' '), sc.best.map(b => b.h));
for (const f of Object.keys(C.FISH)) {
  const a = C.scoreDay(m, day, la, lo, null, f), cold = C.scoreDay(m, day, la, lo, () => ({ sst: 11 }), f), warm = C.scoreDay(m, day, la, lo, () => ({ sst: 18 }), f);
  console.log(C.FISH[f].n, a.day.toFixed(1), a.hours.map(h => h.v.toFixed(1)).join(' '), a.best.map(b => b.h + '時'));
  assert(a.hours.every(h => h.v >= 0 && h.v <= 10)); assert(cold.day < warm.day); assert.equal(warm.day, a.day);
}
console.log('OK', st.length, '地点');
