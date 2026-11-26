# Project memory

## Confirmed requirements

- Use React for the web app and Node.js for analysis logic and API.
- Use only the supplied NIFTY 50 daily CSV in the first version.
- Swing pivots require three candles to the left and three candles to the right.
- Supply and demand zone boundaries use the full high-to-low range of the corresponding swing candle.
- Requirements and system knowledge live in the `knowledge/` folder as an OKF Markdown bundle.

## Implementation decisions

- Keep analysis as dependency-free, deterministic functions in `server/analysis.js`.
- Use Node's built-in HTTP server and test runner; keep the runtime API dependency-free.
- Draw the chart with SVG to avoid adding a chart dependency for this fixed historical dataset.
- A swing is not confirmed until three candles to its right exist. Zone retests and invalidation are outside the current scope.

## Dataset observations

- The source CSV has `Date`, `Open`, `High`, `Low`, `Close`, `Shares Traded`, and `Turnover (₹ Cr)` columns.
- Its dates use `DD-MMM-YYYY` and its sample rows are daily NSE trading sessions.
