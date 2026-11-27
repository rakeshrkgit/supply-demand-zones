# NIFTY 50 Supply and Demand Zones

A small React app that switches between daily, weekly, and monthly NIFTY 50 swing analysis. Weekly and monthly candles are aggregated from the supplied daily data. Swing highs/lows use a configurable 1–20 right-candle window and a left window three times as large. The chart also shows BUY/SELL signals for 9/25 EMA crossovers after confirmed swing lows/highs.

The bundled `data/nifty-50.csv` contains the cleaned historical dataset from 2007-09-17 through 2026-05-29.

## Start

1. Install dependencies: `npm install`
2. Start the API: `npm run dev:api`
3. In another terminal, start the web app: `npm run dev:web`
4. Open the local URL printed by Vite.

Run `npm test` for the analysis tests. Run `npm run build` to create production assets, then `npm start` to serve the built app and API.

See [`knowledge/`](knowledge/index.md) for requirements, analysis rules, and architecture.
