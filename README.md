# 釣り潮見ナビ
海釣り向けの潮汐・天気・風・波アプリ(PWA)。ビルド不要の静的サイトです。

- 起動: `npm start`(またはこのフォルダを静的配信)。GPSとオフライン保存には HTTPS(または localhost)が必要です。
- 公開: フォルダ一式を GitHub Pages / Cloudflare Pages などに置くだけ。スマホで開き「ホーム画面に追加」。
- テスト: `npm test`(伊予港 2026-12-28 と 2026年12月の潮名を照合)

| 場所 | 内容 |
|---|---|
| js/calc.js | 潮汐・太陽・月・潮名・時合スコア |
| js/wx.js | Open-Meteo の予報取得(無料枠は非商用。商用公開は有料契約が必要) |
| js/app.js | 画面・GPS・地図・釣果 |
| data/ | 検潮所の調和定数、海岸線(scripts/ で再生成) |

出典: TICON-4 (CC BY 4.0)、@neaps/tide-database・tide-predictor (MIT)、Open-Meteo (CC BY 4.0)、Natural Earth
