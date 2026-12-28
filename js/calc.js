// 潮汐・太陽・月・時合スコアの計算(画面に依存しない)
import { createTidePredictor } from './tide-predictor.js';
export const H = 36e5, DAY = 864e5, JST = 9 * H;
const R = Math.PI / 180, sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), mod = (x, n) => ((x % n) + n) % n;

// 日付は「日本時間の 0:00」を表す ms で扱う
export const dayStart = t => Math.floor((t + JST) / DAY) * DAY - JST;
export const parts = t => { const d = new Date(t + JST); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: '日月火水木金土'[d.getUTCDay()], wd: d.getUTCDay(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
export const hm = t => { const p = parts(Math.round(t / 6e4) * 6e4); return p.h + ':' + String(p.mi).padStart(2, '0'); };

const T = t => (t / DAY + 2440587.5 + 70 / 86400 - 2451545) / 36525;
export function sunPos(t) {
  const c = T(t), L = 280.46646 + 36000.76983 * c, M = 357.52911 + 35999.05029 * c;
  const lam = L + 1.914602 * sin(M) + .019993 * sin(2 * M) + .000289 * sin(3 * M) - .00569 - .00478 * sin(125.04 - 1934.136 * c);
  return { lam: mod(lam, 360), beta: 0, par: .0024 };
}
const LT = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],[2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665]];
const BT = [[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200]];
export function moonPos(t) {
  const c = T(t), L = 218.3164477 + 481267.88123421 * c, D = 297.8501921 + 445267.1114034 * c, M = 357.5291092 + 35999.0502909 * c, N = 134.9633964 + 477198.8675055 * c, F = 93.272095 + 483202.0175233 * c;
  const E = 1 - .002516 * c, sum = a => a.reduce((s, [d, m, n, f, k]) => s + k * (m ? E : 1) * sin(d * D + m * M + n * N + f * F), 0) / 1e6;
  return { lam: mod(L + sum(LT) - .0048 * sin(125.04 - 1934.136 * c), 360), beta: sum(BT), par: .9508 + .0518 * cos(N) + .0095 * cos(2 * D - N) + .0078 * cos(2 * D) + .0028 * cos(2 * N) };
}
export const elong = t => mod(moonPos(t).lam - sunPos(t).lam, 360);
function altitude(pos, t, lat, lon) {
  const e = 23.4393 - .013 * T(t), { lam, beta } = pos(t);
  const x = cos(beta) * cos(lam), y = cos(beta) * sin(lam) * cos(e) - sin(beta) * sin(e), z = cos(beta) * sin(lam) * sin(e) + sin(beta) * cos(e);
  const ra = Math.atan2(y, x) / R, ha = 280.46061837 + 360.98564736629 * (t / DAY + 2440587.5 - 2451545) + lon - ra;
  return { alt: Math.asin(sin(lat) * z + cos(lat) * Math.sqrt(1 - z * z) * cos(ha)) / R, ha: mod(ha + 180, 360) - 180 };
}
// その日の出・入・南中・(月のみ)北中
export function riseSet(body, day, lat, lon) {
  const pos = body === 'moon' ? moonPos : sunPos, out = { rise: null, set: null, transit: null, anti: null, up0: false };
  const f = t => altitude(pos, t, lat, lon).alt - (body === 'moon' ? .7275 * pos(t).par - .5667 : -.8333);
  const root = (g, a, b) => { const s = g(a) > 0; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; (g(m) > 0) === s ? a = m : b = m; } return (a + b) / 2; };
  out.up0 = f(day) > 0;
  const ha = t => altitude(pos, t, lat, lon).ha;
  for (let t = day; t < day + DAY; t += H / 3) {
    const u = t + H / 3, a = f(t), b = f(u);
    if (a <= 0 && b > 0) out.rise = root(f, t, u);
    if (a > 0 && b <= 0) out.set = root(f, t, u);
    const p = ha(t), q = ha(u);
    if (p <= 0 && q > 0) out.transit = root(ha, t, u);
    if (p > 90 && q < -90) out.anti = root(x => mod(ha(x), 360) - 180, t, u);
  }
  return out;
}
export function lastNewMoon(t) {
  let a = t - elong(t) / 360 * 29.530588 * DAY;
  for (let i = 0; i < 6; i++) a -= (mod(elong(a) + 180, 360) - 180) / 360 * 29.530588 * DAY;
  return a > t ? lastNewMoon(t - 2 * DAY) : a;
}
const lunarMonth = (() => { try { const f = new Intl.DateTimeFormat('en-US-u-ca-chinese', { month: 'numeric', timeZone: 'Asia/Tokyo' }); return t => f.formatToParts(t).find(p => p.type === 'month').value; } catch { return () => ''; } })();
export function moonInfo(day) {
  const noon = day + DAY / 2, el = elong(noon), nm = lastNewMoon(day + DAY - 1), ld = Math.round((day - dayStart(nm)) / DAY) + 1;
  const raw = lunarMonth(dayStart(nm) + 14 * DAY + DAY / 2);
  const month = /^\d+$/.test(raw) ? raw : /bis/.test(raw) ? '閏' + parseInt(raw) : raw;
  // 潮名は旧暦の日付で分ける(国内の釣り用潮見表で一般的な区分)
  const tide = ld >= 29 || ld <= 2 || ld >= 14 && ld <= 17 ? '大潮' : ld === 10 || ld === 25 ? '長潮' : ld === 11 || ld === 26 ? '若潮' : ld >= 7 && ld <= 9 || ld >= 22 && ld <= 24 ? '小潮' : '中潮';
  return { elong: el, age: (noon - lastNewMoon(noon)) / DAY, lunar: month ? `${month}月${ld}日` : `${ld}日`, tide };
}

// ---- 潮汐 ----
const cache = new Map();
const predictor = s => { if (!cache.has(s.id)) cache.set(s.id, createTidePredictor(s.c.map(([name, amplitude, phase]) => ({ name, amplitude, phase })), { offset: s.z })); return cache.get(s.id); };
const memo = new Map();
export function tideDay(s, day) { // cm。10分間隔 145点と、前後を含む満干
  const k = s.id + day; if (memo.has(k)) return memo.get(k);
  const p = predictor(s), pts = [];
  for (const x of p.getTimelinePrediction({ start: new Date(day - 9 * H), end: new Date(day + 33 * H), timeFidelity: 600 })) pts.push({ t: +x.time, v: x.level * 100 });
  const all = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1].v, b = pts[i].v, c = pts[i + 1].v, hi = b > a && b >= c, lo = b < a && b <= c;
    if (hi || lo) { const o = (a - c) / (2 * (a - 2 * b + c)); all.push({ t: pts[i].t + o * 6e5, v: b - (a - c) * o / 4, hi }); }
  }
  const r = { pts, all, ext: all.filter(e => e.t >= day && e.t < day + DAY), day: pts.filter(q => q.t >= day && q.t <= day + DAY) };
  if (memo.size > 300) memo.clear(); memo.set(k, r); return r;
}
export function tideAt(td, t) {
  const i = Math.max(0, Math.min(td.pts.length - 2, Math.floor((t - td.pts[0].t) / 6e5))), a = td.pts[i], b = td.pts[i + 1];
  const v = a.v + (b.v - a.v) * (t - a.t) / 6e5;
  const prev = td.all.filter(e => e.t <= t).pop(), next = td.all.find(e => e.t > t);
  let phase = b.v >= a.v ? '上げ' : '下げ', bu = null;
  if (prev && next && Math.abs(next.v - prev.v) > .5) bu = Math.max(0, Math.min(10, (v - prev.v) / (next.v - prev.v) * 10));
  return { v, phase, bu, rate: (b.v - a.v) * 6, next }; // rate: cm/時
}

// 魚種ごとの配点(基礎1点+合計9点=10点)。経験則による目安で、釣果データでの検証はしていない
// flow:潮の動き(best=好む速さ、最大流速比) am/pm:朝夕まずめ night/day:夜・日中 lunar:月 spring:大潮寄り temp:好む水温℃
export const FISH = {
  hamachi: { n: 'ハマチ', flow: 3.6, best: 1, am: 3, pm: 2, night: 0, day: .6, lunar: .8, spring: 1, temp: [15, 25], memo: '朝まずめと、潮がよく動く時間を重視。夜は低めにします' },
  aji: { n: 'アジ', flow: 2.4, best: .6, am: 2.6, pm: 3.4, night: 1.6, day: 0, lunar: .8, spring: .8, temp: [14, 25], memo: '夕まずめから夜を重視。潮は速すぎない流れを好むとします' },
  ika: { n: 'イカ', flow: 2.4, best: .5, am: 2.8, pm: 3.4, night: 1.6, day: 0, lunar: .8, spring: .8, temp: [15, 25], memo: 'アオリイカ向け。夕まずめから夜と、ゆるやかに動く潮を重視します' },
};
export const tempGap = (p, sst) => !p || sst == null ? 0 : sst < p.temp[0] ? sst - p.temp[0] : sst > p.temp[1] ? sst - p.temp[1] : 0;

// ---- 時合スコア(0–10)。根拠は「情報」画面に明記 ----
export function scoreDay(s, day, lat, lon, wx, fish) {
  const p = FISH[fish];
  const td = tideDay(s, day), sun = riseSet('sun', day, lat, lon), moon = riseSet('moon', day, lat, lon);
  const near = (t, c, w) => c == null ? 0 : Math.max(0, 1 - Math.abs(t - c) / w);
  const spring = { 大潮: 1, 中潮: .85, 小潮: .55, 長潮: .4, 若潮: .55 }[moonInfo(day).tide];
  // 潮の動きは、その地点の大潮時の平均的な最大流速(M2+S2)を1として比べる
  const amp = n => s.c.find(c => c[0] === n)?.[1] || 0, full = Math.max(3, (amp('M2') + amp('S2') + amp('K1') / 2 + amp('O1') / 2) * 100 * .506);
  const hours = Array.from({ length: 24 }, (_, h) => {
    const t = day + (h + .5) * H, flow = Math.min(1, Math.abs(tideAt(td, t).rate) / full);
    const mazume = Math.max(near(t, sun.rise, 1.75 * H), near(t, sun.set, 1.75 * H));
    const lunar = Math.max(near(t, moon.transit, 1.5 * H), near(t, moon.anti, 1.5 * H), .7 * near(t, moon.rise, H), .7 * near(t, moon.set, H));
    let v = 1 + 3.8 * flow + 3 * mazume + 1.2 * lunar + spring;
    const light = Math.max(0, Math.min(1, Math.min(t - sun.rise, sun.set - t) / H + .5)); // 0=夜 1=日中
    if (p) {
      const fit = Math.max(0, 1 - Math.abs(flow - p.best) / Math.max(p.best, 1 - p.best));
      // まずめと夜・日中は、足し合わせず高い方を採る
      v = 1 + p.flow * fit + Math.max(p.am * near(t, sun.rise, 1.75 * H), p.pm * near(t, sun.set, 1.75 * H), p.night * (1 - light), p.day * light) + p.lunar * lunar + p.spring * spring;
      v = 1 + (v - 1) * 9 / (p.flow + Math.max(p.am, p.pm) + p.lunar + p.spring);
    }
    const w = wx?.(t); let bad = 0;
    if (w) { if (w.wind != null) bad += Math.max(0, w.wind - 5) * .5; if (w.wave != null) bad += Math.max(0, w.wave - 1) * 1.5; if (w.rain != null) bad += Math.min(2, w.rain * .3); bad += Math.min(3, Math.abs(tempGap(p, w.sst)) * .5); }
    return { h, v: Math.max(0, Math.min(10, v - bad)), flow, mazume, lunar, bad, night: light < .3 };
  });
  // 1日の値は、良い4時間の平均
  const top = [...hours].sort((a, b) => b.v - a.v);
  return { hours, day: top.slice(0, 4).reduce((a, x) => a + x.v, 0) / 4, best: windows(hours), sun, moon, td };
}
function windows(hs) { // 重ならない上位2つの2時間枠
  const w = hs.slice(0, 23).map((x, i) => ({ h: i, v: (x.v + hs[i + 1].v) / 2, mazume: Math.max(x.mazume, hs[i + 1].mazume), flow: Math.max(x.flow, hs[i + 1].flow), lunar: Math.max(x.lunar, hs[i + 1].lunar), night: x.night && hs[i + 1].night })).sort((a, b) => b.v - a.v);
  return [w[0], w.find(x => Math.abs(x.h - w[0].h) > 3)].filter(Boolean);
}
export function nearest(list, lat, lon) {
  let b, bd = 1e9; for (const s of list) { const d = 111.2 * Math.hypot(s.lat - lat, (s.lon - lon) * cos(lat)); if (d < bd) { bd = d; b = s; } } return { s: b, km: bd };
}
