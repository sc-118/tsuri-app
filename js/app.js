import * as C from './calc.js';
import { fetchWx, cachedWx, wxAt, rain3, wxKey } from './wx.js';
const { H, DAY, hm, parts } = C, $ = (q, r = document) => r.querySelector(q), view = $('#view'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const f1 = v => v == null ? '–' : v.toFixed(1), f0 = v => v == null ? '–' : String(Math.round(v) || 0);
const DIR = '北,北北東,北東,東北東,東,東南東,南東,南南東,南,南南西,南西,西南西,西,西北西,北西,北北西'.split(','), dir = d => d == null ? '–' : DIR[Math.round(d / 22.5) % 16];

const P = {
  home: '<path d="M3 11 12 4l9 7M6 9v11h12V9"/>', pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>', heart: '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 11.500 19 15 12 20Z"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2ZM9 4v14M15 6v14"/>', fish: '<path d="M2 12c4-6 11-6 15 0-4 6-11 6-15 0Zm15 0 5-4v8Z"/><path d="M6.500 11v.1"/>', info: '<path d="M12 3 2 20h20ZM12 10v4M12 17v.1"/>',
  cal: '<path d="M4 6h16v15H4ZM4 10h16M8 3v4M16 3v4"/>', gps: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', l: '<path d="m15 5-7 7 7 7"/>', r: '<path d="m9 5 7 7-7 7"/>', del: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
};
const ic = (n, a = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" ${a}>${P[n]}</svg>`;
const cloud = '<path d="M6 17a4 4 0 0 1 .5-8 5.500 5.500 0 0 1 10.500 1 3.500 3.500 0 0 1 0 7Z" fill="#dce9eb" stroke="#dce9eb"/>', sunG = (x, y, r) => `<g stroke="#ffab4a"><circle cx="${x}" cy="${y}" r="${r}" fill="#ffab4a"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M${x} ${y - r - 2}v-2" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g>`;
const drops = c => `<g stroke="${c}"><path d="m8 19-1 3M12.500 19l-1 3M17 19l-1 3"/></g>`;
function wic(code, night) {
  if (code == null) return '–';
  const [n, g] = code <= 1 ? ['晴れ', night ? '<path d="M19 15A8 8 0 1 1 10 4a6.500 6.500 0 0 0 9 11Z" fill="#f3e3a0" stroke="#f3e3a0"/>' : sunG(12, 12, 4.5)] : code === 2 ? ['晴れ時々くもり', sunG(8, 7, 3) + cloud] : code === 3 ? ['くもり', cloud] : code <= 48 ? ['霧', '<path stroke="#dce9eb" d="M4 8h16M6 12h12M4 16h16"/>']
    : code >= 95 ? ['雷雨', cloud + '<path d="m13 14-3 5h4l-2 4" stroke="#ffe45c"/>'] : (code >= 71 && code <= 77) || code === 85 || code === 86 ? ['雪', cloud + '<g stroke="#fff" stroke-width="3"><path d="M8 20v.1M12 22v.1M16 20v.1"/></g>'] : code <= 57 ? ['霧雨', cloud + '<path stroke="#6cc3ff" d="M9 20v1M14 20v1"/>'] : ['雨', cloud + drops('#6cc3ff')];
  return `<svg class="ic" viewBox="0 0 24 24" role="img" aria-label="${n}"><title>${n}</title>${g}</svg>`;
}
function moonSvg(el, s) { // el: 0新月 90上弦 180満月 270下弦
  const k = Math.cos(el * Math.PI / 180), wax = el < 180, r = 46;
  return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="#0d4358"/><path fill="#f3e3a0" d="M50 ${50 - r}A${r} ${r} 0 0 ${wax ? 1 : 0} 50 ${50 + r}A${Math.abs(k) * r} ${r} 0 0 ${(k > 0) === wax ? 0 : 1} 50 ${50 - r}Z"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="#6b9aa6" stroke-width="2"/></svg>`;
}

// ---- 状態 ----
const [stations, coast] = await Promise.all(['data/stations.json', 'data/coast.json'].map(u => fetch(u).then(r => r.json())));
const presets = [{ id: 'iyo', name: '伊予港', pref: '愛媛', lat: 33.755, lon: 132.700 }, ...stations.map(s => ({ id: s.id, name: s.n, pref: s.p, lat: s.lat, lon: s.lon }))];
let mine = store.get('mine', []), favs = store.get('favs', ['iyo']), log = store.get('log', []), follow = store.get('follow', false), gps = store.get('gps', null);
const gpsSpot = () => gps && { id: 'gps', name: '現在地', lat: gps.lat, lon: gps.lon };
const find = id => id === 'gps' ? gpsSpot() : [...mine, ...presets].find(s => s.id === id);
let spot = find(store.get('spot', 'iyo')) || presets[0], day = C.dayStart(Date.now()), sel = null, wx = cachedWx(spot), wxState = 'load', month = null, pick = null, query = '';
// 検潮所の選択:直線で近くても陸を挟む(別の海域の)検潮所は後回しにする
const boxed = coast.map(o => { const xs = o.p.map(q => q[0]), ys = o.p.map(q => q[1]); return { p: o.p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
const onLand = (x, y) => boxed.some(o => { if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) return false; let k = false; for (let i = 0, j = o.p.length - 1; i < o.p.length; j = i++) { const [a, b] = o.p[i], [c, d] = o.p[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) k = !k; } return k; });
let stSel = store.get('stSel', {}); const nearMemo = new Map();
function ranked(s) {
  const k = s.lat.toFixed(3) + ',' + s.lon.toFixed(3); if (nearMemo.has(k)) return nearMemo.get(k);
  const l = stations.map(t => ({ s: t, km: C.nearest([t], s.lat, s.lon).km })).sort((a, b) => a.km - b.km).slice(0, 10);
  for (const o of l) { let n = 0; for (let i = 1; i < 30; i++) if (onLand(s.lon + (o.s.lon - s.lon) * i / 30, s.lat + (o.s.lat - s.lat) * i / 30)) n++; o.cost = o.km * (1 + 2 * n / 29); }
  l.sort((a, b) => a.cost - b.cost); if (nearMemo.size > 200) nearMemo.clear(); nearMemo.set(k, l); return l;
}
const near = s => { const f = s.id !== 'gps' && s.id !== 'tmp' && stSel[s.id], t = f && stations.find(x => x.id === f); return t ? C.nearest([t], s.lat, s.lon) : ranked(s)[0]; }, at = t => wxAt(wx, t), today = () => C.dayStart(Date.now());
let fish = store.get('fish', ''); if (!C.FISH[fish]) fish = '';
// 水温は変化がゆるやかなので、予報のない日も前後30日は手元の平均値で代用する
const meanSst = () => { const a = (wx?.m?.sea_surface_temperature || []).filter(v => v != null); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
function score(d, f = fish) {
  const m = Math.abs(d - today()) < 30 * DAY ? meanSst() : null;
  return C.scoreDay(near(spot).s, d, spot.lat, spot.lon, t => { const w = at(t); return w ? { ...w, sst: w.sst ?? m } : m == null ? null : { sst: m }; }, f);
}
const setFish = f => { fish = f; store.set('fish', f); render(); };
const chips = () => `<div class="fish" role="group" aria-label="狙う魚">${[['', '指定なし'], ...Object.entries(C.FISH).map(([k, p]) => [k, p.n])].map(([k, n]) => `<button data-fish="${k}" aria-pressed="${k === fish}">${n}</button>`).join('')}</div>`;
const bindFish = () => { for (const b of view.querySelectorAll('[data-fish]')) b.onclick = () => setFish(b.dataset.fish); };
const tab = () => ({ home: 1, points: 1, map: 1, log: 1, info: 1, calendar: 1 })[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
const go = h => { if (tab() === h) render(); else location.hash = h; };

let toastT; function toast(m, act) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>` + (act ? '<button>元に戻す</button>' : ''); if (act) $('button', t).onclick = () => { act(); t.innerHTML = ''; };
  clearTimeout(toastT); toastT = setTimeout(() => t.innerHTML = '', act ? 8000 : 4500);
}
let wxSeq = 0;
async function loadWx(force) {
  const n = ++wxSeq, s = spot; wx = cachedWx(s);
  if (!force && wx?.f && wx?.m && Date.now() - wx.at < 30 * 6e4) { wxState = 'ok'; return; }
  wxState = 'load';
  try { const d = await fetchWx(s); if (n !== wxSeq) return; wx = d; wxState = 'ok'; } catch { if (n !== wxSeq) return; wxState = 'err'; }
  if (['home', 'calendar'].includes(tab())) render();
}
function setSpot(s, show = true) { spot = s; store.set('spot', s.id); sel = null; loadWx(); if (show) go('home'); else render(); }

// ---- GPS ----
const inClaude = !!self.claude || /claude/.test(location.hostname); // Claude内の表示では外部通信とGPSが使えない
let watch = null, gpsMsg = '';
const gpsErr = e => inClaude ? 'Claude内の表示ではGPSを使えません。サイトとして公開すると使えます' : e.code === 1 ? '位置情報が許可されていません。スマホの設定でブラウザの位置情報を許可してください' : e.code === 3 ? 'GPSの測位が時間切れになりました。空の見える場所で再度お試しください' : '現在地を取得できませんでした';
const km = (a, b) => 111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
function gotPos(p, use) {
  const n = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }, moved = !gps || spot.id !== 'gps' || km(n, spot) > .5;
  gps = n; store.set('gps', gps); gpsMsg = '';
  if (n.lat < 20 || n.lat > 47 || n.lon < 122 || n.lon > 155) { gpsMsg = '現在地が日本の範囲外のため、潮汐を計算できません'; toast(gpsMsg); return; }
  if (use && moved) setSpot(gpsSpot(), false); else if (tab() === 'map') drawMap();
}
function locate(use = true, show) {
  if (!navigator.geolocation) { toast('このブラウザはGPSに対応していません'); return; }
  toast('現在地を測位しています…');
  navigator.geolocation.getCurrentPosition(p => { gotPos(p, use); if (gpsMsg) return; toast(`現在地に合わせました(誤差 約${Math.round(p.coords.accuracy)}m)`); if (show) go('home'); }, e => { gpsMsg = gpsErr(e); toast(gpsMsg); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}
function setFollow(on) {
  follow = on; store.set('follow', on); if (watch != null) navigator.geolocation.clearWatch(watch); watch = null;
  if (on && navigator.geolocation) watch = navigator.geolocation.watchPosition(p => gotPos(p, true), e => { gpsMsg = gpsErr(e); toast(gpsMsg); if (e.code === 1) { setFollow(false); if (tab() !== 'log') render(); } }, { enableHighAccuracy: true, timeout: 30000, maximumAge: 60000 });
}

// ---- 画面 ----
const TABS = [['home', 'home', 'ホーム'], ['points', 'heart', 'ポイント'], ['map', 'map', '地図'], ['log', 'fish', '釣果'], ['info', 'info', '警報・設定']];
function render() {
  const t = tab(); $('#tabs').innerHTML = TABS.map(([h, i, n]) => `<a href="#${h}" ${h === t || (h === 'home' && t === 'calendar') ? 'aria-current="page"' : ''}>${ic(i)}${n}</a>`).join('');
  const y = scrollY, wk = $('.week')?.scrollLeft; ({ home, points, map, log: logView, info, calendar })[t](); scrollTo(0, render.last === t ? y : 0); if (wk && $('.week')) $('.week').scrollLeft = wk; render.last = t;
}
const label = d => { const p = parts(d); return `${p.m}月${p.d}日(${p.w})`; };
const isFav = s => favs.includes(s.id);
function toggleFav(s) {
  if (s.id === 'gps') return addPoint(s.lat, s.lon);
  favs = isFav(s) ? favs.filter(x => x !== s.id) : [...favs, s.id]; store.set('favs', favs); render();
}
const selTime = () => sel ?? (day === today() ? Date.now() : day + DAY / 2);

function home() {
  const { s: st, km: dist } = near(spot), sc = score(day), mi = C.moonInfo(day), hrs = [0, 3, 6, 9, 12, 15, 18, 21].map(h => day + h * H), W = hrs.map(t => at(t + 1.5 * H) && at(t));
  const row = (n, f, o) => `<div class="l ${o ? 'o' : ''}">${n}</div>${W.map((w, i) => `<div class="${o ? 'o' : ''}">${w ? f(w, hrs[i]) : '–'}</div>`).join('')}<div class="${o ? 'o' : ''}"></div>`;
  const flag = (v, lim, s) => v != null && v >= lim ? `<em>${s}</em>` : s;
  const arrow = d => d == null ? '' : `<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${d + 180} 12 12)" d="m12 2 7 20-7-5-7 5Z"/></svg>`;
  let mw = 0, mg = 0, mv = 0; for (let h = 0; h < 24; h++) { const w = at(day + h * H); if (w) { mw = Math.max(mw, w.wind || 0); mg = Math.max(mg, w.gust || 0); mv = Math.max(mv, w.wave || 0); } }
  const danger = mw >= 10 || mg >= 15 || mv >= 1.5;
  const why = b => [b.mazume > .4 ? (b.h < 12 ? '朝まずめ' : '夕まずめ') : b.night && C.FISH[fish]?.night && '夜の時間帯', C.FISH[fish]?.best < 1 ? b.flow > .3 && b.flow < .85 && '潮がほどよく動く' : b.flow > .5 && '潮がよく動く', b.lunar > .5 && '月の時合'].filter(Boolean).join('、') || '一日の中では比較的よい時間';
  view.innerHTML = `<div class="head"><div class="t"><h1><button id="spotBtn">${esc(spot.name)}</button></h1><small>潮位:${esc(st.n)}検潮所${dist > 2 ? `(${dist.toFixed(0)}km)` : ''}で計算 <button id="stBtn" class="lk">変更</button></small></div>
    <button class="sq" id="gpsBtn" aria-label="GPSで現在地に合わせる" aria-pressed="${spot.id === 'gps'}">${ic('gps')}</button><button class="sq ghost ${isFav(spot) ? 'on' : ''}" id="fav" aria-label="マイポイントに登録">${ic('heart')}</button></div>
  <div class="dates"><button class="sq" id="prev" aria-label="前の日">${ic('l')}</button><div class="d">${label(day)}<span class="tn">${mi.tide}</span></div><button class="sq" id="next" aria-label="次の日">${ic('r')}</button><button class="sq" id="calBtn" aria-label="カレンダー">${ic('cal')}</button></div>${chips()}
  <div class="read" id="read"></div><svg id="chart" tabindex="0" role="img" aria-label="潮位グラフ。左右キーで時刻を移動"></svg>
  ${wxState === 'err' && !W.some(Boolean) ? '' : `<div class="wx">${row('天気', (w, t) => wic(w.code, !(t >= (sc.sun.rise ?? 0) - H && t < sc.sun.set)))}${row('気温℃', w => f0(w.temp), 1)}${row('雨mm', (w, t) => f1(rain3(wx, t)))}${row('降水%', w => f0(w.pop), 1)}
  ${row('風向', w => arrow(w.dir) + `<span class="dir">${dir(w.dir)}</span>`)}${row('風m/s', w => flag(w.wind, 10, f1(w.wind)), 1)}${row('突風', w => flag(w.gust, 15, f1(w.gust)))}
  ${row('波高m', w => flag(w.wave, 1.5, f1(w.wave)), 1)}${row('波向', w => arrow(w.wdir) + `<span class="dir">${dir(w.wdir)}</span>`)}${row('周期秒', w => f0(w.per), 1)}${row('うねりm', w => f1(w.swell))}${row('水温℃', w => f1(w.sst), 1)}${row('気圧', w => f0(w.hpa))}</div>`}
  ${wxState === 'err' ? `<div class="note"><p><b>${inClaude ? 'Claude内の表示では、天気・風・波を読み込めません。' : '天気・風・波を取得できませんでした。'}</b>${wx ? `${label(C.dayStart(wx.at))} ${hm(wx.at)} に取得した予報を表示しています。` : '潮汐・日の出入・月は端末内で計算しているため、そのまま使えます。'}</p>${inClaude ? '<p>サイトとして公開すると表示されます。</p>' : '<div class="row"><button id="retry">もう一度取得</button></div>'}</div>`
    : `<p class="pad"><small>${wxState === 'load' ? '予報を取得しています…' : `予報 ${hm(wx.at)} 取得${wx.part ? `(${wx.part}は取得できず)` : ''} / 矢印は風・波の進む向き / 雨は3時間の合計`}</small></p>`}
  ${danger ? `<div class="note warn"><b>荒れる予報です</b><p>最大 風速${f1(mw)}m/s・突風${f1(mg)}m/s・波高${f1(mv)}m。釣行の前に気象庁の警報・注意報を確認してください。</p></div>` : ''}
  <h2 class="pad">この日の${fish ? C.FISH[fish].n + 'の' : ''}狙い目</h2><div class="best">${sc.best.map(b => `<div><b>${b.h}:00–${b.h + 2}:00</b>${why(b)}</div>`).join('')}<div><b class="sc">${sc.day.toFixed(1)}<small> / 10</small></b>時合スコア</div></div>${tempNote()}
  <h2 class="pad">この日の魚くらべ</h2><div class="cmp">${Object.entries(C.FISH).map(([k, p]) => ({ k, p, s: k === fish ? sc : score(day, k) })).sort((a, b) => b.s.day - a.s.day).map(({ k, p, s }) => `<button data-fish="${k}" aria-pressed="${k === fish}"><span>${p.n}</span><i><u style="width:${s.day * 10}%"></u></i><b>${s.day.toFixed(1)}</b><small>${s.best[0].h}–${s.best[0].h + 2}時</small></button>`).join('')}</div>
  <h2 class="pad">今後8日間</h2><div class="week">${Array.from({ length: 8 }, (_, i) => { const d = today() + i * DAY, p = parts(d), w = at(d + 12 * H); return `<button data-d="${d}" aria-pressed="${d === day}"><span class="${p.wd === 0 ? 'su' : p.wd === 6 ? 'sa' : ''}">${p.d}日(${p.w})</span><small>${C.moonInfo(d).tide}</small>${w ? wic(w.code) : ''}<span class="sc">${score(d).day.toFixed(1)}</span></button>`; }).join('')}</div>
  <h2 class="pad">月と太陽</h2><div class="moon">${moonSvg(mi.elong, 104)}<dl><dt>月齢</dt><dd>${mi.age.toFixed(1)}</dd><dt>旧暦</dt><dd>${mi.lunar}</dd><dt>月の出・入</dt><dd>${sc.moon.rise ? hm(sc.moon.rise) : 'なし'}・${sc.moon.set ? hm(sc.moon.set) : 'なし'}</dd><dt>日の出・入</dt><dd>${hm(sc.sun.rise)}・${hm(sc.sun.set)}</dd></dl></div>`;
  bindFish();
  const mv1 = n => { day += n * DAY; sel = null; render(); };
  $('#prev').onclick = () => mv1(-1); $('#next').onclick = () => mv1(1); $('#calBtn').onclick = () => { month = null; go('calendar'); }; $('#spotBtn').onclick = () => go('points'); $('#gpsBtn').onclick = () => locate(); $('#fav').onclick = () => toggleFav(spot); $('#stBtn').onclick = chooseStation;
  if ($('#retry')) $('#retry').onclick = () => { loadWx(true); render(); };
  for (const b of view.querySelectorAll('.week button')) b.onclick = () => { day = +b.dataset.d; sel = null; render(); };
  const c = $('#chart'); chart(sc); chartRO.disconnect(); chartRO.observe(c); chartRO.sc = sc;
  const scrub = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left - 48) / (r.width - 56); sel = day + Math.max(0, Math.min(.9999, x)) * DAY; chart(sc); };
  c.onpointerdown = scrub; c.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) scrub(e); }; c.onpointerleave = e => { if (e.pointerType === 'mouse') { sel = null; chart(sc); } };
  c.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); sel = Math.max(day, Math.min(day + DAY - 6e4, selTime() + n * H / 2)); chart(sc); } };
}
const chartRO = new ResizeObserver(() => { const c = $('#chart'); if (c && c.clientWidth !== chart.w) chart(chartRO.sc); });
function chart(sc) {
  const c = $('#chart'), W = chart.w = c.clientWidth, ht = 330, L = 48, X = t => L + (t - day) / DAY * (W - 56), td = sc.td;
  const vs = td.day.map(p => p.v), lo = Math.min(0, ...vs), hi = Math.max(20, ...vs), top = 96, bot = 238, Y = v => bot - (v - lo) / (hi - lo) * (bot - top);
  const step = [5, 10, 20, 50, 100].find(s => (hi - lo) / s <= 5) || 200; let g = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) g += `<path d="M${L} ${Y(v)}H${W - 8}" stroke="#fff" stroke-opacity="${v ? .13 : .4}"/><text class="ax" x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let h = 0; h <= 24; h += 3) g += `<path d="M${X(day + h * H)} 58V318" stroke="#fff" stroke-opacity=".13"/><text class="ax" x="${X(day + h * H)}" y="272" text-anchor="middle">${h}</text>`;
  const band = (y, col, a, b, l1, l2) => { const x1 = X(a), x2 = X(b); return `<rect x="${x1}" y="${y}" width="${Math.max(0, x2 - x1)}" height="20" fill="${col}"/>` + (l1 ? x2 - x1 > 48 ? `<text x="${x1 + 4}" y="${y + 15}" style="fill:#04212a">${l1}</text>` : `<text x="${x1 - 4}" y="${y + 15}" text-anchor="end">${l1}</text>` : '') + (l2 ? x2 - x1 > (l1 ? 92 : 48) ? `<text x="${x2 - 4}" y="${y + 15}" text-anchor="end" style="fill:#04212a">${l2}</text>` : `<text x="${x2 + 4}" y="${y + 15}">${l2}</text>` : ''); };
  const { sun, moon } = sc, e = day + DAY; let b = `<text class="ax" x="8" y="23">月</text><text class="ax" x="8" y="47">太陽</text>` + band(32, 'var(--sun)', sun.rise, sun.set, hm(sun.rise), hm(sun.set));
  if (moon.up0) { b += band(8, 'var(--moon)', day, moon.set ?? e, '', moon.set && hm(moon.set)); if (moon.rise && moon.set) b += band(8, 'var(--moon)', moon.rise, e, hm(moon.rise), ''); }
  else if (moon.rise) b += band(8, 'var(--moon)', moon.rise, moon.set ?? e, hm(moon.rise), moon.set && hm(moon.set));
  const d = td.day.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  const ex = td.ext.map(x => { const px = Math.max(L + 24, Math.min(W - 30, X(x.t))), y = x.hi ? Y(x.v) - 24 : Y(x.v) - 26; return `<circle cx="${X(x.t)}" cy="${Y(x.v)}" r="4" fill="var(--tide)"/><text x="${px}" y="${y}" text-anchor="middle" style="font-weight:700;paint-order:stroke;stroke:#07303f;stroke-width:4px">${hm(x.t)}<tspan x="${px}" dy="15">${f0(x.v)}cm</tspan></text>`; }).join('');
  const bw = (W - 56) / 24, best = new Set(sc.best.flatMap(z => [z.h, z.h + 1]));
  const bars = sc.hours.map(h => `<rect x="${L + h.h * bw + 1}" y="${318 - h.v * 3.6}" width="${bw - 2}" height="${h.v * 3.6}" rx="2" fill="${best.has(h.h) ? 'var(--tide)' : '#4b8797'}"/>`).join('') + '<text class="ax" x="8" y="308">時合</text>';
  const t = selTime(), a = C.tideAt(td, t), w = at(t), isNow = sel == null && day === today(), sx = X(t);
  c.setAttribute('viewBox', `0 0 ${W} ${ht}`);
  c.innerHTML = g + b + `<path d="${d}L${X(e)} ${bot}L${L} ${bot}Z" fill="#fff" fill-opacity=".07"/><path d="${d}" fill="none" stroke="var(--tide)" stroke-width="3" stroke-linejoin="round"/>` + bars + `<path d="M${sx} 58V318" stroke="${isNow ? 'var(--now)' : '#fff'}" stroke-width="1.5"/>` + ex + `<circle cx="${sx}" cy="${Y(a.v)}" r="7" fill="var(--now)" stroke="#fff" stroke-width="2.500"/>`;
  $('#read').innerHTML = `<div><small>${isNow ? '現在 ' : ''}${hm(Math.min(t, e - 6e4))}</small><br><b>${f0(a.v)}<i>cm</i></b></div><div><strong>${a.phase}${a.bu == null ? '' : a.bu.toFixed(1) + '分'}</strong><br><small>${a.next ? `次の${a.next.hi ? '満潮' : '干潮'} ${hm(a.next.t)}` : ''}</small></div><div class="r">${w ? `<strong>${dir(w.dir)} ${f1(w.wind)}<small>m/s</small></strong><br><small>波 ${f1(w.wave)}m・${f0(w.temp)}℃</small>` : '<small>風・波<br>データなし</small>'}</div>`;
}

function tempNote() {
  const p = C.FISH[fish], m = at(day + DAY / 2)?.sst ?? (Math.abs(day - today()) < 30 * DAY ? meanSst() : null), g = C.tempGap(p, m); if (!p || m == null) return '';
  return `<p class="pad">水温 約${f1(m)}℃。${p.n}の目安(${p.temp[0]}〜${p.temp[1]}℃)${g ? `より${g < 0 ? '低い' : '高い'}ため減点しています。` : 'の範囲内です。'}</p>`;
}
function chooseStation() {
  const cur = near(spot).s.id;
  dlg.innerHTML = `<form method="dialog"><h1>潮位の検潮所</h1><p class="sub">同じ湾・同じ海に面した検潮所を選ぶと、実際の潮に近づきます。</p>${ranked(spot).slice(0, 6).map(o => `<button value="${o.s.id}" style="width:100%;margin-top:8px;justify-content:space-between" aria-pressed="${o.s.id === cur}"><span>${esc(o.s.n)}</span><span>${o.km.toFixed(0)}km</span></button>`).join('')}<div class="row"><button value="no" class="ghost">閉じる</button></div></form>`;
  dlg.oninput = null; dlg.onclose = () => { const v = dlg.returnValue; if (!stations.some(s => s.id === v)) return; if (spot.id === 'gps' || spot.id === 'tmp') return toast('現在地は自動選択です。地点を登録すると検潮所を固定できます'); stSel = { ...stSel, [spot.id]: v }; store.set('stSel', stSel); render(); };
  dlg.returnValue = ''; dlg.showModal();
}
function calendar() {
  if (!month) { const p = parts(day); month = [p.y, p.m]; }
  const [y, m] = month, first = Date.UTC(y, m - 1, 1) - C.JST, n = new Date(Date.UTC(y, m, 0)).getUTCDate(), wd = parts(first).wd;
  view.innerHTML = `<div class="head"><button id="back" class="sq" aria-label="潮見に戻る">${ic('l')}</button><div class="t"><h1>${esc(spot.name)}</h1></div></div><div class="dates"><button id="pm" class="sq" aria-label="前の月">${ic('l')}</button><div class="d">${y}年${m}月</div><button id="nm" class="sq" aria-label="次の月">${ic('r')}</button><button id="tm">今日</button></div>${chips()}
  <div class="cal">${[...'日月火水木金土'].map((w, i) => `<span class="w ${i ? i === 6 ? 'sa' : '' : 'su'}">${w}</span>`).join('')}${'<span></span>'.repeat(wd)}${Array.from({ length: n }, (_, i) => { const d = first + i * DAY, mi = C.moonInfo(d), k = (wd + i) % 7; return `<button data-d="${d}" aria-pressed="${d === day}"><span class="n ${k ? k === 6 ? 'sa' : '' : 'su'}">${i + 1}</span><span class="k ${mi.tide === '大潮' ? 'big' : ''}">${mi.tide}</span>${moonSvg(mi.elong, 30)}<span class="sc">${score(d).day.toFixed(1)}</span></button>`; }).join('')}</div>
  <p class="pad"><small>黄色の数字は${fish ? C.FISH[fish].n + 'の' : ''}時合スコア(10点満点)。予報のある日は風・波・雨で減点しています。</small></p>`;
  const mv = k => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); month = [d.getUTCFullYear(), d.getUTCMonth() + 1]; render(); };
  bindFish(); $('#back').onclick = () => go('home'); $('#pm').onclick = () => mv(-1); $('#nm').onclick = () => mv(1); $('#tm').onclick = () => { day = today(); month = null; render(); };
  for (const b of view.querySelectorAll('.cal button')) b.onclick = () => { day = +b.dataset.d; sel = null; go('home'); };
}

function points() {
  view.innerHTML = `<div class="head"><h1 class="t">ポイント</h1><button id="here">${ic('gps')}現在地の潮を見る</button></div><div class="pad"><input id="q" type="search" placeholder="港名・都道府県で検索" aria-label="ポイント検索" value="${esc(query)}"></div><div id="pl"></div>`;
  const li = s => `<li><button class="go" data-id="${esc(s.id)}"><span>${esc(s.name)}<small>${esc(s.pref || '自分で登録')}</small></span><small>${gps ? km(gps, s).toFixed(0) + 'km' : ''}</small></button><button class="sq ghost ${isFav(s) ? 'on' : ''}" data-f="${esc(s.id)}" aria-label="マイポイント切替">${ic('heart')}</button>${s.id.startsWith('u') ? `<button class="sq ghost" data-x="${esc(s.id)}" aria-label="削除">${ic('del')}</button>` : ''}</li>`;
  const draw = () => {
    const all = [...mine, ...presets], q = query.trim(), my = all.filter(isFav); let rest = all.filter(s => !q || (s.name + (s.pref || '')).includes(q)); if (gps) rest = [...rest].sort((a, b) => km(gps, a) - km(gps, b));
    $('#pl').innerHTML = (q ? '' : `<h2 class="pad">マイポイント</h2>${my.length ? `<ul class="list">${my.map(li).join('')}</ul>` : '<p class="pad sub">ハートを押すとここに並びます。地図をタップすれば好きな場所も登録できます。</p>'}`) + `<h2 class="pad">${q ? '検索結果' : gps ? '近い順' : '全国のポイント'}</h2>${rest.length ? `<ul class="list">${rest.map(li).join('')}</ul>` : '<p class="pad">見つかりませんでした。地図から場所を選んで登録できます。</p>'}`;
  };
  draw(); $('#q').oninput = e => { query = e.target.value; draw(); }; $('#here').onclick = () => locate(true, true);
  $('#pl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const { id, f, x } = b.dataset; if (id) { if (follow) { setFollow(false); toast('ポイントを選んだため、GPS追従を止めました'); } setSpot(find(id)); } if (f) toggleFav(find(f)); if (x) { const old = mine, of = favs; mine = mine.filter(s => s.id !== x); favs = favs.filter(i => i !== x); const save = () => { store.set('mine', mine); store.set('favs', favs); render(); }; if (spot.id === x) setSpot(presets[0], false); save(); toast('ポイントを削除しました', () => { mine = old; favs = of; save(); }); } };
}
function addPoint(lat, lon) {
  dlg.innerHTML = `<form method="dialog"><h1>ポイントを登録</h1><label>名前<input id="pn" required maxlength="30" placeholder="例:いつもの堤防"></label><p class="sub">北緯${lat.toFixed(4)} 東経${lon.toFixed(4)}</p><div class="row"><button class="main" value="ok">登録する</button><button value="no" formnovalidate>やめる</button></div></form>`;
  dlg.oninput = null; dlg.onclose = () => { const n = dlg.returnValue === 'ok' && $('#pn').value.trim(); if (!n) return; const s = { id: 'u' + Date.now(), name: n, lat, lon }; mine = [s, ...mine]; favs = [...favs, s.id]; store.set('favs', favs); store.set('mine', mine) || toast('この端末には保存できませんでした'); pick = null; setSpot(s); };
  dlg.returnValue = ''; dlg.showModal();
}

// ---- 地図(メルカトル図法) ----
const MX = lon => lon, MY = lat => -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI, invY = y => (Math.atan(Math.exp(-y * Math.PI / 180)) - Math.PI / 4) * 360 / Math.PI;
let mv = null; const landPath = k => coast.filter(o => o.jp === k).map(o => 'M' + o.p.map(([x, y]) => x + ' ' + MY(y).toFixed(3)).join('L') + 'Z').join('');
const land = [landPath(0), landPath(1)];
function map() {
  if (!mv || mv.id !== spot.id) mv = { id: spot.id, x: MX(spot.lon), y: MY(spot.lat), w: 1.6 };
  view.innerHTML = `<div class="head"><h1 class="t">地図</h1></div><div style="position:relative"><svg id="map" role="application" aria-label="日本の海岸線の地図。タップで地点を選択"><path d="${land[0]}" fill="#1b3c47"/><path d="${land[1]}" fill="#42705f" stroke="#9cc4ae" stroke-width="1" vector-effect="non-scaling-stroke"/><g id="pts"></g></svg><div class="zoom"><button class="sq" id="zi" aria-label="拡大">${ic('plus')}</button><button class="sq" id="zo" aria-label="縮小">${ic('minus')}</button><button class="sq" id="mg" aria-label="現在地へ移動">${ic('gps')}</button></div></div><div class="pad" id="mp"></div>`;
  const m = $('#map'), ptr = new Map(); let start = null, dist = 0;
  const zoom = k => { mv.w = Math.max(.08, Math.min(34, mv.w * k)); drawMap(); }, geo = e => { const r = m.getBoundingClientRect(), u = mv.w / r.width; return [mv.x + (e.clientX - r.left - r.width / 2) * u, mv.y + (e.clientY - r.top - r.height / 2) * u, u]; };
  $('#zi').onclick = () => zoom(.5); $('#zo').onclick = () => zoom(2); $('#mg').onclick = () => { mv.wait = 1; locate(false); };
  m.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2); };
  m.onpointerdown = e => { m.setPointerCapture(e.pointerId); ptr.set(e.pointerId, e); if (ptr.size === 1) start = e; else start = null; dist = 0; };
  m.onpointermove = e => { const o = ptr.get(e.pointerId); if (!o) return; const u = mv.w / m.clientWidth; ptr.set(e.pointerId, e); if (ptr.size === 1) { mv.x -= (e.clientX - o.clientX) * u; mv.y -= (e.clientY - o.clientY) * u; } else { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (dist) mv.w = Math.max(.08, Math.min(34, mv.w * dist / d)); dist = d; } drawMap(); };
  m.onpointercancel = e => { ptr.delete(e.pointerId); start = null; };
  m.onpointerup = e => { ptr.delete(e.pointerId); dist = 0; if (!start || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 8) return; const [x, y, u] = geo(e); let b = null, bd = 20 * u; for (const s of [...mine, ...presets]) { const d = Math.hypot(MX(s.lon) - x, MY(s.lat) - y); if (d < bd) { bd = d; b = s; } } pick = b || { name: '選んだ地点', lat: invY(y), lon: x, raw: 1 }; drawMap(); };
  drawMap();
}
function drawMap() {
  const m = $('#map'); if (!m) return; if (mv.wait && gps && Date.now() - gps.t < 3000) { mv = { ...mv, x: MX(gps.lon), y: MY(gps.lat), w: .5, wait: 0 }; }
  const W = m.clientWidth, u = mv.w / W, h = mv.w * m.clientHeight / W; m.setAttribute('viewBox', `${mv.x - mv.w / 2} ${mv.y - h / 2} ${mv.w} ${h}`);
  const boxes = [], vis = s => Math.abs(MX(s.lon) - mv.x) < mv.w / 2 && Math.abs(MY(s.lat) - mv.y) < h / 2, cur = pick || spot;
  const all = [...mine, ...presets].filter(vis).sort((a, b) => (isFav(b) ? 1 : 0) - (isFav(a) ? 1 : 0));
  $('#pts').innerHTML = all.map(s => { const x = MX(s.lon), y = MY(s.lat), px = x / u, py = y / u, w = s.name.length * 13 + 14, ok = mv.w < 9 && !boxes.some(b => Math.abs(b[1] - py) < 16 && px < b[0] + b[2] && b[0] < px + w); if (ok) boxes.push([px, py, w]); return `<circle cx="${x}" cy="${y}" r="${5 * u}" fill="${isFav(s) ? 'var(--now)' : 'var(--tide)'}"/>` + (ok ? `<text x="${x + 8 * u}" y="${y + 4.5 * u}" font-size="${13 * u}" fill="#fff" stroke="#07303f" stroke-width="${3 * u}" paint-order="stroke">${esc(s.name)}</text>` : ''); }).join('')
    + (gps ? `<circle cx="${MX(gps.lon)}" cy="${MY(gps.lat)}" r="${8 * u}" fill="#3aa0ff" stroke="#fff" stroke-width="${3 * u}"/>` : '') + `<circle cx="${MX(cur.lon)}" cy="${MY(cur.lat)}" r="${13 * u}" fill="none" stroke="#fff" stroke-width="${3 * u}"/>`;
  const n = near(cur); $('#mp').innerHTML = `<p><b>${esc(cur.name)}</b> <small>${n.km < 1 ? '検潮所のある地点' : `潮位は${esc(n.s.n)}検潮所(${n.km.toFixed(0)}km)で計算`}</small></p><div class="row"><button class="main" id="use">この地点の潮を見る</button>${cur.raw || cur.id === 'gps' ? '<button id="addp">名前を付けて登録</button>' : ''}</div>`;
  $('#use').onclick = () => { const s = cur.raw ? { ...cur, id: 'tmp' } : cur; if (follow && s.id !== 'gps') setFollow(false); pick = null; setSpot(s); }; if ($('#addp')) $('#addp').onclick = () => addPoint(cur.lat, cur.lon);
}

// ---- 釣果 ----
const saveLog = () => store.set('log', log) || toast('この端末には保存できませんでした');
function logView() {
  const s = [...log].sort((a, b) => b.t - a.t);
  view.innerHTML = `<div class="head"><h1 class="t">釣果</h1><button class="main" id="add">${ic('plus')}記録する</button></div>${s.length ? `<ul class="list">${s.map(x => { const p = parts(x.t); return `<li><button class="go" data-e="${x.id}"><span>${esc(x.fish)}${x.size ? ` ${esc(x.size)}cm` : ''}${x.n > 1 ? ` × ${esc(x.n)}` : ''}<small>${p.y}/${p.m}/${p.d} ${hm(x.t)} ${esc(x.place)}</small><small>${esc(x.env)}</small>${x.memo ? `<small>${esc(x.memo)}</small>` : ''}</span></button><button class="sq ghost" data-x="${x.id}" aria-label="削除">${ic('del')}</button></li>`; }).join('')}</ul><div class="pad row"><button id="cp">CSVをコピー</button></div>` : `<div class="pad"><p>まだ記録がありません。釣れた時刻を入れると、その時の潮位・潮名・風・波を自動で添えて残します。</p></div>`}<p class="pad"><small>記録はこの端末のブラウザ内だけに保存されます。機種変更の前にCSVをコピーして控えてください。</small></p>`;
  $('#add').onclick = () => editLog(); if ($('#cp')) $('#cp').onclick = () => navigator.clipboard.writeText('日時,場所,魚,サイズcm,数,潮・天候,メモ\n' + s.map(x => { const p = parts(x.t); return [`${p.y}/${p.m}/${p.d} ${hm(x.t)}`, x.place, x.fish, x.size, x.n, x.env, x.memo].map(v => { v = String(v ?? ''); return `"${(/^[=+\-@]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`; }).join(); }).join('\n')).then(() => toast('コピーしました'), () => toast('コピーできませんでした'));
  view.onclick = e => { const b = e.target.closest('[data-e],[data-x]'); if (!b) return; if (b.dataset.e) editLog(log.find(x => x.id == b.dataset.e)); else { const old = log; log = log.filter(x => x.id != b.dataset.x); saveLog(); render(); toast('記録を削除しました', () => { log = old; saveLog(); render(); }); } };
}
function envAt(s, t) {
  const d = C.dayStart(t), a = C.tideAt(C.tideDay(near(s).s, d), t), w = wxAt(cachedWx(s), t);
  return `${C.moonInfo(d).tide} ${a.phase}${a.bu == null ? '' : a.bu.toFixed(0) + '分'} ${f0(a.v)}cm` + (w ? ` / ${dir(w.dir)} ${f1(w.wind)}m/s 波${f1(w.wave)}m ${f0(w.temp)}℃` : '');
}
function editLog(x) {
  const loc = t => new Date(t + C.JST).toISOString().slice(0, 16), dr = x ? {} : { fish: C.FISH[fish] && fish !== 'ika' ? C.FISH[fish].n : fish ? 'アオリイカ' : '', ...store.get('draft', {}) }, v = x || { t: Date.now(), n: 1, ...dr }, s = x ? find(x.sid) || spot : spot, init = loc(v.t);
  dlg.innerHTML = `<form method="dialog"><h1>${x ? '記録を直す' : '釣果を記録'}</h1><p class="sub">${esc(x ? x.place : s.name)}</p><label>魚<input id="fi" required list="fl" value="${esc(v.fish)}"></label><datalist id="fl">${'ハマチ,アジ,アオリイカ,サバ,イワシ,メバル,カサゴ,クロダイ,メジナ,マダイ,スズキ,ブリ,サワラ,タチウオ,ヒラメ,マゴチ,シロギス,カレイ,マダコ,ヤリイカ,ケンサキイカ'.split(',').map(f => `<option>${f}`).join('')}</datalist><div class="two"><label>サイズ(cm)<input id="si" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(v.size)}"></label><label>数<input id="nu" type="number" inputmode="numeric" min="1" value="${esc(v.n)}"></label></div><label>日時<input id="ti" type="datetime-local" required value="${init}"></label><label>仕掛け・メモ<textarea id="me" rows="2">${esc(v.memo)}</textarea></label><div class="row"><button class="main" value="ok">保存する</button><button value="no" formnovalidate>やめる</button></div></form>`;
  const read = () => ({ fish: $('#fi').value.trim(), size: $('#si').value, n: +$('#nu').value || 1, memo: $('#me').value.trim() });
  if (!x) dlg.oninput = () => store.set('draft', read()); else dlg.oninput = null;
  dlg.onclose = () => { if (dlg.returnValue !== 'ok') return; const r = read(), raw = $('#ti').value, t = raw === init ? (x ? x.t : Date.now()) : Date.parse(raw + '+09:00'); if (!r.fish || !isFinite(t)) return;
    const o = { ...x, ...r, t, id: x?.id || Date.now(), sid: x?.sid || s.id, place: x?.place || s.name, lat: x?.lat ?? s.lat, lon: x?.lon ?? s.lon }; o.env = x && x.t === t ? x.env : envAt(o, t); log = [...log.filter(l => l.id !== o.id), o]; saveLog(); store.set('draft', {}); render(); };
  dlg.returnValue = ''; dlg.showModal();
}

function info() {
  const z = `#zoom:9/lat:${spot.lat.toFixed(3)}/lon:${spot.lon.toFixed(3)}/`;
  view.innerHTML = `<div class="head"><h1 class="t">警報・設定</h1></div><div class="pad"><h2>気象庁の最新情報を開く</h2><div class="links">${[['雨雲の動き(雨レーダー)', 'https://www.jma.go.jp/bosai/nowc/' + z], ['気象警報・注意報', 'https://www.jma.go.jp/bosai/warning/'], ['津波情報', 'https://www.jma.go.jp/bosai/map.html#contents=tsunami'], ['海上警報', 'https://www.jma.go.jp/bosai/seawarning/']].map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}${ic('r')}</a>`).join('')}</div>
  <p>海の事故は<a href="tel:118" style="color:var(--tide)"><b>118番</b></a>(海上保安庁)</p>
  <h2>GPS</h2><label class="sw"><input type="checkbox" id="fo" ${follow ? 'checked' : ''}>アプリを開いている間、現在地に自動で追従する</label><p class="sub">${esc(gpsMsg) || (gps ? `前回の測位:${hm(gps.t)}(誤差 約${Math.round(gps.acc)}m)` : 'まだ測位していません。')}移動すると、最寄りの検潮所と予報の地点が自動で切り替わります。</p>
  <h2>時合スコアの決め方</h2><p>魚を選ばない時は、1時間ごとに次を足し、10点満点にしています。1日の点は、よい4時間の平均です。</p><ul><li>潮の動く速さ:最大3.8点</li><li>日の出・日の入の前後(まずめ):最大3点</li><li>月の南中・真裏・出入り:最大1.2点</li><li>大潮〜長潮の区分:0.4〜1点、基礎点1点</li><li>風5m/s超、波1m超、雨は減点</li></ul><p class="sub">一般的な釣りの経験則を点数にした目安で、釣果データで検証したものではありません。</p>
  <h2>魚種別スコアの決め方</h2><p>魚ごとに、潮・まずめ・昼夜・月の配点を変えています。水温が目安から外れると、1℃につき0.5点(最大3点)減点します。</p><ul>${Object.values(C.FISH).map(p => `<li><b>${p.n}</b>(目安水温 ${p.temp[0]}〜${p.temp[1]}℃):${p.memo}</li>`).join('')}</ul><p class="sub">これも経験則による目安です。魚の回遊や地域差は反映していません。</p>
  <h2>データについて</h2><p class="sub">潮位は検潮所の調和定数から計算した天文潮位で、最低水面からの高さです。気圧や風による変動は含まず、気象庁の2026年潮汐表と比べると、松山・東京・大阪・博多・高知・那覇で毎時潮位の差は平均的に3〜6cm(最大17cm)でした。航海には使わないでください。検潮所から離れた場所や湾の奥では、時刻と高さがずれます。</p><p class="sub">波の予報は沖合の格子の値です。港内や磯際の波とは異なります。予報の取得時に、地点の緯度経度を約1km単位に丸めてOpen-Meteoへ送ります。</p><p class="sub">出典:TICON-4 (CC BY 4.0)、@neaps/tide-database・tide-predictor (MIT)、天気と波 <a href="https://open-meteo.com/" style="color:inherit">Open-Meteo</a> (CC BY 4.0)、海岸線 Natural Earth</p></div>`;
  $('#fo').onchange = e => { setFollow(e.target.checked); if (e.target.checked) toast('GPS追従を始めました'); };
}

addEventListener('hashchange', () => { view.onclick = null; render(); });
let shownDay = today(); setInterval(() => { if (today() !== shownDay) { if (day === shownDay) day = today(); shownDay = today(); if (tab() === 'home') render(); } else if (tab() === 'home' && sel == null && day === shownDay && chartRO.sc) chart(chartRO.sc); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadWx(); });
render(); loadWx().then(() => { if (tab() === 'home') render(); }); if (follow) setFollow(true);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
