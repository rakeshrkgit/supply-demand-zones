import { useEffect, useState } from 'react';
import { buildSignalTrades, buildTradeComparison, getEmaCrossover } from '../shared/trades.js';
import { clampCandleIndex } from '../shared/chart.js';

const WIDTH = 1100;
const HEIGHT = 560;
const PADDING = { top: 28, right: 72, bottom: 54, left: 12 };

function formatPrice(value) {
  return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatCurrency(value) {
  return value.toLocaleString('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function getCPRContext(index, price, centralPivotRanges) {
  const range = centralPivotRanges.find((item) => item.index === index);
  if (!range) return null;

  const width = range.top - range.bottom;
  const previousWidths = centralPivotRanges
    .filter((item) => item.index < index)
    .slice(-20)
    .map((item) => item.top - item.bottom)
    .sort((a, b) => a - b);
  const medianWidth = previousWidths.length ? previousWidths[Math.floor(previousWidths.length / 2)] : null;
  const widthLabel = medianWidth === null ? 'Baseline unavailable' : width <= medianWidth ? 'Tighter than recent median' : 'Wider than recent median';
  const location = price > range.top ? 'above' : price < range.bottom ? 'below' : 'inside';
  const locationAdvice = location === 'above'
    ? 'Price is above the CPR. Watch whether the top boundary holds on a retest.'
    : location === 'below'
      ? 'Price is below the CPR. Watch whether the bottom boundary caps a retest.'
      : 'Price is inside the CPR. Wait for a move beyond either boundary for clearer direction.';
  const widthAdvice = medianWidth === null
    ? 'There is not enough earlier CPR history to compare its width yet.'
    : width <= medianWidth
      ? 'The CPR is tighter than its trailing baseline, so watch for a range expansion.'
      : 'The CPR is wider than its trailing baseline; allow price to establish direction around its boundaries.';

  return { range, width, location, locationAdvice, widthAdvice, widthLabel };
}

function Chart({ candles, swings, zones, centralPivotRanges, ema9, ema25, signals, timeframe }) {
  const [hoverPoint, setHoverPoint] = useState(null);
  const plotWidth = WIDTH - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const prices = candles.flatMap(({ high, low }) => [high, low]);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const pricePadding = (maxPrice - minPrice) * 0.04;
  const rangeMin = minPrice - pricePadding;
  const rangeMax = maxPrice + pricePadding;
  const xAt = (index) => PADDING.left + (index / Math.max(candles.length - 1, 1)) * plotWidth;
  const yAt = (price) => PADDING.top + ((rangeMax - price) / (rangeMax - rangeMin)) * plotHeight;
  const step = plotWidth / candles.length;
  const swingByIndex = new Map(swings.map((swing) => [`${swing.index}-${swing.type}`, swing]));
  const ema9Points = ema9.map((value, index) => value === null ? null : `${xAt(index)},${yAt(value)}`).filter(Boolean).join(' ');
  const ema25Points = ema25.map((value, index) => value === null ? null : `${xAt(index)},${yAt(value)}`).filter(Boolean).join(' ');
  const tickCount = 5;
  const activeIndex = clampCandleIndex(hoverPoint?.index ?? candles.length - 1, candles.length);
  const hasActiveHover = Boolean(hoverPoint && hoverPoint.index === activeIndex);
  const activePrice = hasActiveHover ? hoverPoint.price : candles[activeIndex].close;
  const context = getCPRContext(activeIndex, activePrice, centralPivotRanges);
  useEffect(() => setHoverPoint(null), [timeframe, candles.length, candles[0]?.time, candles.at(-1)?.time]);
  const onPointerMove = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    if (x < PADDING.left || x > WIDTH - PADDING.right || y < PADDING.top || y > HEIGHT - PADDING.bottom) {
      setHoverPoint(null);
      return;
    }
    const rawIndex = ((x - PADDING.left) / plotWidth) * Math.max(candles.length - 1, 1);
    const index = clampCandleIndex(Math.round(rawIndex), candles.length);
    const price = rangeMax - ((y - PADDING.top) / plotHeight) * (rangeMax - rangeMin);
    setHoverPoint({ index, price });
  };

  return (
    <>
    <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} onPointerMove={onPointerMove} onPointerLeave={() => setHoverPoint(null)} role="img" aria-label={`NIFTY 50 ${timeframe} candlestick chart with swing markers, 9 and 25 EMA signals, supply and demand zones, and central pivot ranges`}>
      {Array.from({ length: tickCount + 1 }, (_, index) => {
        const price = rangeMin + ((rangeMax - rangeMin) * index) / tickCount;
        const y = yAt(price);
        return (
          <g key={index}>
            <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={y} y2={y} className="grid-line" />
            <text x={WIDTH - PADDING.right + 12} y={y + 4} className="axis-label">{formatPrice(price)}</text>
          </g>
        );
      })}
      {zones.map((zone, index) => {
        const x = xAt(zone.startIndex);
        const top = yAt(zone.top);
        const bottom = yAt(zone.bottom);
        return (
          <g key={`${zone.type}-${zone.startIndex}-${index}`}>
            <rect x={x} y={top} width={WIDTH - PADDING.right - x} height={Math.max(bottom - top, 1)} className={`zone zone-${zone.type}`} />
            <title>{`${zone.type === 'supply' ? 'Supply' : 'Demand'} zone from ${candles[zone.startIndex].time}: ${formatPrice(zone.bottom)}–${formatPrice(zone.top)}`}</title>
          </g>
        );
      })}
      {centralPivotRanges.map((range) => {
        const x = xAt(range.index);
        const endX = range.index === candles.length - 1 ? WIDTH - PADDING.right : xAt(range.index + 1);
        return (
          <g key={`cpr-${range.index}`}>
            <rect x={x} y={yAt(range.top)} width={Math.max(endX - x, 1)} height={Math.max(yAt(range.bottom) - yAt(range.top), 1)} className="cpr-band" />
            <line x1={x} x2={endX} y1={yAt(range.pivot)} y2={yAt(range.pivot)} className="cpr-pivot" />
            <line x1={x} x2={endX} y1={yAt(range.top)} y2={yAt(range.top)} className="cpr-boundary" />
            <line x1={x} x2={endX} y1={yAt(range.bottom)} y2={yAt(range.bottom)} className="cpr-boundary" />
            <title>{`CPR for ${candles[range.index].time}, calculated from prior candle: top ${formatPrice(range.top)}, pivot ${formatPrice(range.pivot)}, bottom ${formatPrice(range.bottom)}`}</title>
          </g>
        );
      })}
      {candles.map((candle, index) => {
        const x = xAt(index);
        const bullish = candle.close >= candle.open;
        const bodyTop = yAt(Math.max(candle.open, candle.close));
        const bodyBottom = yAt(Math.min(candle.open, candle.close));
        const swingHigh = swingByIndex.has(`${index}-high`);
        const swingLow = swingByIndex.has(`${index}-low`);
        return (
          <g key={candle.time}>
            <line x1={x} x2={x} y1={yAt(candle.high)} y2={yAt(candle.low)} className={`wick ${bullish ? 'bullish' : 'bearish'}`} />
            <rect x={x - Math.max(step * 0.31, 0.7)} y={bodyTop} width={Math.max(step * 0.62, 1.2)} height={Math.max(bodyBottom - bodyTop, 1)} className={`candle ${bullish ? 'bullish' : 'bearish'}`} />
            {swingHigh && <path d={`M ${x - 4} ${yAt(candle.high) - 7} l 8 0 l -4 5 Z`} className="swing-high" />}
            {swingLow && <path d={`M ${x - 4} ${yAt(candle.low) + 7} l 8 0 l -4 -5 Z`} className="swing-low" />}
            <title>{`${candle.time} · O ${formatPrice(candle.open)} H ${formatPrice(candle.high)} L ${formatPrice(candle.low)} C ${formatPrice(candle.close)}`}</title>
          </g>
        );
      })}
      {ema9Points && <polyline points={ema9Points} className="ema-line" aria-label="9-period exponential moving average" />}
      {ema25Points && <polyline points={ema25Points} className="ema-line ema-long-line" aria-label="25-period exponential moving average" />}
      {signals.map((signal) => {
        const candle = candles[signal.index];
        const x = xAt(signal.index);
        const { fraction: crossoverFraction, price: crossoverPrice } = getEmaCrossover(ema9, ema25, signal.index);
        const crossoverX = xAt(signal.index - 1) + crossoverFraction * (x - xAt(signal.index - 1));
        const y = signal.type === 'buy'
          ? Math.min(yAt(candle.low) + 18, HEIGHT - PADDING.bottom - 10)
          : Math.max(yAt(candle.high) - 18, PADDING.top + 10);
        return (
          <g key={`${signal.type}-${signal.index}`} className={`trade-signal signal-${signal.type}`}>
            <circle cx={crossoverX} cy={yAt(crossoverPrice)} r="4" className="ema-cross-point" />
            <title>{`${signal.type.toUpperCase()} EMA crossover on ${candle.time} · Crossover level: ${formatPrice(crossoverPrice)} · Market price at signal candle close: ${formatPrice(candle.close)} · 9 EMA crossed ${signal.type === 'buy' ? 'above' : 'below'} the 25 EMA after the ${signal.type === 'buy' ? 'swing low' : 'swing high'} on ${candles[signal.swingIndex].time}`}</title>
            <rect x={x - 14} y={y - 8} width="28" height="16" rx="4" />
            <text x={x} y={y + 3} textAnchor="middle">{signal.type.toUpperCase()}</text>
          </g>
        );
      })}
      {hasActiveHover && <g className="chart-crosshair" aria-hidden="true"><line x1={xAt(activeIndex)} x2={xAt(activeIndex)} y1={PADDING.top} y2={HEIGHT - PADDING.bottom} /><line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={yAt(hoverPoint.price)} y2={yAt(hoverPoint.price)} /></g>}
      <text x={PADDING.left} y={HEIGHT - 15} className="axis-label">{candles[0].time}</text>
      <text x={WIDTH - PADDING.right} y={HEIGHT - 15} textAnchor="end" className="axis-label">{candles.at(-1).time}</text>
    </svg>
    <div className="cpr-insight" aria-live="polite">
      <div className="cpr-insight-price"><span>{hasActiveHover ? 'HOVER PRICE' : 'LATEST CLOSE'}</span><strong>{formatPrice(activePrice)}</strong><small>{candles[activeIndex].time}</small></div>
      {context ? (
        <>
          <div className="cpr-insight-range"><span>CPR {context.location.toUpperCase()}</span><strong>{formatPrice(context.range.bottom)} – {formatPrice(context.range.top)}</strong><small>Width {formatPrice(context.width)} · {context.widthLabel}</small></div>
          <p><strong>Read:</strong> {context.locationAdvice} {context.widthAdvice}</p>
        </>
      ) : <p>CPR context is unavailable for the first candle because no prior candle exists.</p>}
    </div>
    </>
  );
}

export function App() {
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');
  const [depth, setDepth] = useState(3);
  const [timeframe, setTimeframe] = useState('daily');
  const trades = analysis ? analysis.trades ?? buildSignalTrades(analysis.candles, analysis.signals, analysis.ema9, analysis.ema25) : [];
  const tradeComparisons = analysis ? buildTradeComparison(analysis.candles, trades) : [];
  const pnl = analysis?.pnl ?? Math.round((trades.reduce((total, trade) => total + trade.pnl, 0) + Number.EPSILON) * 100) / 100;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch(`/api/analysis?depth=${depth}&timeframe=${timeframe}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status}).`);
        return response.json();
      })
      .then(setAnalysis)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      });
    return () => controller.abort();
  }, [depth, timeframe]);

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NIFTY zones home"><span className="brand-mark">N</span><span>MARKET<br />STRUCTURE</span></a>
        <div className="topbar-meta"><span className="live-dot" /> HISTORICAL DATA <span className="meta-divider">/</span> NSE</div>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">PRICE ACTION · {timeframe.toUpperCase()}</p>
          <h1>NIFTY 50 <span>zones</span></h1>
          <p className="subtitle">Swing structure and price areas, mapped from selected timeframe candles.</p>
        </div>
        <div className="analysis-controls">
          <label className="method-pill">TIMEFRAME
            <select value={timeframe} onChange={(event) => setTimeframe(event.target.value)} aria-label="Analysis timeframe">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label className="method-pill">RIGHT BARS TO CONFIRM
            <select value={depth} onChange={(event) => setDepth(Number(event.target.value))} aria-label="Swing candles to the right">
              {Array.from({ length: 20 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
          </label>
        </div>
      </section>

      {error ? (
        <section className="message-card" role="alert"><h2>Chart unavailable</h2><p>{error} Check that the API server is running.</p></section>
      ) : !analysis ? (
        <section className="message-card loading-card" aria-live="polite"><span className="loader" />Loading market data…</section>
      ) : (
        <>
          <section className="stats-grid" aria-label="Dataset summary">
            <article className="stat-card"><span className="stat-label">INSTRUMENT</span><strong>NIFTY 50</strong><small>NSE · INDEX</small></article>
            <article className="stat-card"><span className="stat-label">TIMEFRAME</span><strong>{analysis.timeframe === 'daily' ? '1D' : analysis.timeframe === 'weekly' ? '1W' : '1M'} <span className="stat-unit">{analysis.timeframe[0].toUpperCase() + analysis.timeframe.slice(1)}</span></strong><small>{analysis.candles.length} CANDLES</small></article>
            <article className="stat-card"><span className="stat-label">SWING HIGHS</span><strong className="supply-text">{analysis.swings.filter(({ type }) => type === 'high').length}</strong><small>{analysis.depth * 3} LEFT · {analysis.depth} RIGHT</small></article>
            <article className="stat-card"><span className="stat-label">SWING LOWS</span><strong className="demand-text">{analysis.swings.filter(({ type }) => type === 'low').length}</strong><small>{analysis.depth * 3} LEFT · {analysis.depth} RIGHT</small></article>
          </section>
          <section className="chart-card">
            <div className="chart-heading">
              <div><h2>Market structure</h2><p>{analysis.candles[0].time} <span>—</span> {analysis.candles.at(-1).time}</p></div>
              <div className={`pnl-chip ${pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}`}><span>PNL · ₹1,00,000 PER TRADE</span><strong>{formatCurrency(pnl)}</strong><small>Open position marked to latest close · before fees</small></div>
              <div className="legend">
                <span><i className="legend-swatch supply-swatch" /> SUPPLY</span>
                <span><i className="legend-swatch demand-swatch" /> DEMAND</span>
                <span><i className="legend-swatch cpr-swatch" /> CPR</span>
                <span><i className="legend-swatch ema-swatch" /> 9 EMA</span>
                <span><i className="legend-swatch ema25-swatch" /> 25 EMA</span>
                <span><i className="signal-key buy-key">B</i> BUY</span>
                <span><i className="signal-key sell-key">S</i> SELL</span>
                <span><i className="legend-mark high-mark">▼</i> SWING HIGH</span>
                <span><i className="legend-mark low-mark">▲</i> SWING LOW</span>
              </div>
            </div>
            <div className="chart-scroll"><Chart {...analysis} /></div>
            <section className="trades-section" aria-label="Signal trades">
              <h3>Trades</h3>
              {trades.length ? (
                <div className="trades-table-wrap">
                  <table className="trades-table">
                    <thead><tr><th>#</th><th>Side</th><th>Entry crossover</th><th>Exit crossover / Mark</th><th>Status</th><th>Trade P&L</th><th>Cumulative P&L</th><th>Buy &amp; Hold P&amp;L</th></tr></thead>
                    <tbody>{trades.map((trade, index) => (
                      <tr key={`${trade.entryIndex}-${index}`}>
                        <td>{index + 1}</td>
                        <td className={trade.direction === 1 ? 'demand-text' : 'supply-text'}>{trade.direction === 1 ? 'LONG' : 'SHORT'}</td>
                        <td>{analysis.candles[trade.entryIndex].time} · {formatPrice(trade.entryPrice)}</td>
                        <td>{analysis.candles[trade.exitIndex].time} · {formatPrice(trade.exitPrice)}</td>
                        <td>{trade.status}</td>
                        <td className={trade.pnl >= 0 ? 'demand-text' : 'supply-text'}>{formatCurrency(trade.pnl)}</td>
                        <td className={tradeComparisons[index].cumulativePnl >= 0 ? 'demand-text' : 'supply-text'}>{formatCurrency(tradeComparisons[index].cumulativePnl)}</td>
                        <td className={tradeComparisons[index].buyHoldPnl >= 0 ? 'demand-text' : 'supply-text'}>{formatCurrency(tradeComparisons[index].buyHoldPnl)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="trades-empty">No signals have triggered a trade for the selected timeframe and swing setting.</p>}
            </section>
            <footer className="chart-footer"><span>Cumulative strategy P&L includes open trade mark-to-market. Buy &amp; hold assumes ₹1,00,000 invested at the first candle close, marked at each trade exit/mark date. Fees and taxes excluded.</span><span>{analysis.signals.length} SIGNALS · {analysis.zones.length} ZONES</span></footer>
          </section>
        </>
      )}
      <footer className="page-footer"><span>MARKET STRUCTURE STUDY</span><span>EDUCATIONAL ANALYSIS · NOT FINANCIAL ADVICE</span></footer>
    </main>
  );
}
