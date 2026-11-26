import { useEffect, useState } from 'react';

const WIDTH = 1100;
const HEIGHT = 560;
const PADDING = { top: 28, right: 72, bottom: 54, left: 12 };

function formatPrice(value) {
  return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Chart({ candles, swings, zones }) {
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
  const tickCount = 5;

  return (
    <svg className="chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="NIFTY 50 daily candlestick chart with supply and demand zones">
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
      <text x={PADDING.left} y={HEIGHT - 15} className="axis-label">{candles[0].time}</text>
      <text x={WIDTH - PADDING.right} y={HEIGHT - 15} textAnchor="end" className="axis-label">{candles.at(-1).time}</text>
    </svg>
  );
}

export function App() {
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/analysis')
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status}).`);
        return response.json();
      })
      .then(setAnalysis)
      .catch((requestError) => setError(requestError.message));
  }, []);

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NIFTY zones home"><span className="brand-mark">N</span><span>MARKET<br />STRUCTURE</span></a>
        <div className="topbar-meta"><span className="live-dot" /> HISTORICAL DATA <span className="meta-divider">/</span> NSE</div>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">PRICE ACTION · DAILY</p>
          <h1>NIFTY 50 <span>zones</span></h1>
          <p className="subtitle">Swing structure and price areas, mapped from daily candles.</p>
        </div>
        <div className="method-pill"><span className="method-icon">↗</span> 3-BAR SWING WINDOW</div>
      </section>

      {error ? (
        <section className="message-card" role="alert"><h2>Chart unavailable</h2><p>{error} Check that the API server is running.</p></section>
      ) : !analysis ? (
        <section className="message-card loading-card" aria-live="polite"><span className="loader" />Loading market data…</section>
      ) : (
        <>
          <section className="stats-grid" aria-label="Dataset summary">
            <article className="stat-card"><span className="stat-label">INSTRUMENT</span><strong>NIFTY 50</strong><small>NSE · INDEX</small></article>
            <article className="stat-card"><span className="stat-label">TIMEFRAME</span><strong>1D <span className="stat-unit">Daily</span></strong><small>{analysis.candles.length} TRADING SESSIONS</small></article>
            <article className="stat-card"><span className="stat-label">SWING HIGHS</span><strong className="supply-text">{analysis.swings.filter(({ type }) => type === 'high').length}</strong><small>3 BARS EACH SIDE</small></article>
            <article className="stat-card"><span className="stat-label">SWING LOWS</span><strong className="demand-text">{analysis.swings.filter(({ type }) => type === 'low').length}</strong><small>3 BARS EACH SIDE</small></article>
          </section>
          <section className="chart-card">
            <div className="chart-heading">
              <div><h2>Market structure</h2><p>{analysis.candles[0].time} <span>—</span> {analysis.candles.at(-1).time}</p></div>
              <div className="legend">
                <span><i className="legend-swatch supply-swatch" /> SUPPLY</span>
                <span><i className="legend-swatch demand-swatch" /> DEMAND</span>
                <span><i className="legend-mark high-mark">▼</i> SWING HIGH</span>
                <span><i className="legend-mark low-mark">▲</i> SWING LOW</span>
              </div>
            </div>
            <div className="chart-scroll"><Chart {...analysis} /></div>
            <footer className="chart-footer"><span>Zones use the full high-to-low range of each swing candle.</span><span>{analysis.zones.length} ZONES MAPPED</span></footer>
          </section>
        </>
      )}
      <footer className="page-footer"><span>MARKET STRUCTURE STUDY</span><span>EDUCATIONAL ANALYSIS · NOT FINANCIAL ADVICE</span></footer>
    </main>
  );
}
