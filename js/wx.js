// Open-Meteo から天気・風・波を取得する(APIキー不要)
import { H } from './calc.js';
const F = ['temperature_2m', 'precipitation', 'precipitation_probability', 'weather_code', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m'];
const M = ['wave_height', 'wave_direction', 'wave_period', 'swell_wave_height', 'sea_surface_temperature'];
export const wxKey = s => s.lat.toFixed(2) + ',' + s.lon.toFixed(2); // 約1kmに丸めて送る
const mem = {};
const load = k => { if (!mem[k]) try { mem[k] = JSON.parse(localStorage.getItem('wx:' + k)); } catch {} return mem[k]; };
async function get(host, path, s, vars, extra = '') {
  const u = `https://${host}/v1/${path}?latitude=${s.lat.toFixed(2)}&longitude=${s.lon.toFixed(2)}&hourly=${vars.join()}&timeformat=unixtime&timezone=GMT&past_days=1&forecast_days=8${extra}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (!j.hourly?.time) throw new Error('形式が不正'); return j.hourly;
}
export async function fetchWx(s) {
  const k = wxKey(s), old = load(k), [a, b] = await Promise.allSettled([get('api.open-meteo.com', 'forecast', s, F, '&wind_speed_unit=ms'), get('marine-api.open-meteo.com', 'marine', s, M)]);
  if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
  const d = { at: Date.now(), f: a.value || old?.f || null, m: b.value || old?.m || null, part: a.status === 'rejected' ? '天気・風' : b.status === 'rejected' ? '波' : '' };
  mem[k] = d;
  try { const ks = Object.keys(localStorage).filter(x => x.startsWith('wx:')); if (ks.length > 12) ks.forEach(x => localStorage.removeItem(x)); localStorage.setItem('wx:' + k, JSON.stringify(d)); } catch {}
  return d;
}
export const cachedWx = s => load(wxKey(s));
export function wxAt(d, t) { // 最も近い正時の値。範囲外は null
  if (!d) return null;
  const at = (h, n) => { if (!h) return null; const i = Math.round((t / 1000 - h.time[0]) / 3600); return h[n]?.[i] ?? null; }, f = n => at(d.f, n), m = n => at(d.m, n);
  const w = { temp: f(F[0]), rain: f(F[1]), pop: f(F[2]), code: f(F[3]), hpa: f(F[4]), wind: f(F[5]), dir: f(F[6]), gust: f(F[7]), wave: m(M[0]), wdir: m(M[1]), per: m(M[2]), swell: m(M[3]), sst: m(M[4]) };
  return Object.values(w).every(v => v == null) ? null : w;
}
export function rain3(d, t) { let s = 0, n = 0; for (let i = 1; i <= 3; i++) { const v = wxAt(d, t + i * H)?.rain; if (v != null) { s += v; n++; } } return n ? s : null; } // 前1時間値なので t〜t+3h
