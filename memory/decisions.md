# Project memory

## Confirmed requirements

- Use React for the web app and Node.js for analysis logic and API.
- Use only the supplied NIFTY 50 daily CSV in the first version.
- Derive weekly and monthly candles from the supplied daily CSV; timeframe selection switches the displayed analysis.
- Swing pivots use a selectable one-to-twenty candle count on the right, with three times that count on the left; the default is three right-side candles.
- EMA9/EMA25 crossover signals are armed by the latest confirmed swing: EMA9 crossing above EMA25 after a low marks BUY, and EMA9 crossing below EMA25 after a high marks SELL.
- Supply and demand zone boundaries use the full high-to-low range of the corresponding swing candle.
- Requirements and system knowledge live in the `knowledge/` folder as an OKF Markdown bundle.

## Implementation decisions

- Keep analysis as dependency-free, deterministic functions in `server/analysis.js`.
- Use Node's built-in HTTP server and test runner; keep the runtime API dependency-free.
- Draw the chart with SVG to avoid adding a chart dependency for this fixed historical dataset.
- A swing is not confirmed until the selected number of candles to its right exist. Zone retests and invalidation are outside the current scope.
- EMA9 and EMA25 are seeded with their respective initial close averages; EMA crossover signals are candle-close-confirmed and cannot precede swing confirmation.
- CPR hover context uses the cursor's chart price against the nearest candle's prior-period CPR. Width is compared with the median of up to twenty earlier CPR widths; recommendations describe level behavior to watch and are not trade instructions.

## Dataset observations

- The bundled CSV is copied from the user's cleaned NIFTY 50 history and spans 2007-09-17 through 2026-05-29 (4,585 daily rows).
- It has `Date`, `Close`, `High`, `Low`, `Open`, and `Volume` columns, with ISO `YYYY-MM-DD` dates. Volume is ignored by analysis.
