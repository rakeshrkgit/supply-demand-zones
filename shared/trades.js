export function getEmaCrossover(ema9, ema25, index) {
  if (index < 1 || ema9[index - 1] === null || ema9[index] === null
      || ema25[index - 1] === null || ema25[index] === null) {
    throw new Error('Trade signal must have EMA values on both sides of its crossover.');
  }
  const previousGap = ema9[index - 1] - ema25[index - 1];
  const currentGap = ema9[index] - ema25[index];
  const fraction = previousGap / (previousGap - currentGap);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    throw new Error('Trade signal does not match an EMA crossover.');
  }
  return {
    fraction,
    price: ema9[index - 1] + fraction * (ema9[index] - ema9[index - 1]),
  };
}

export function buildSignalTrades(candles, signals, ema9, ema25, capital = 100000) {
  if (!Number.isFinite(capital) || capital <= 0) throw new Error('Trade capital must be a positive number.');
  const trades = [];
  let position = null;

  const closePosition = (exitIndex, exitPrice, status) => {
    const pnl = capital * position.direction * (exitPrice - position.entryPrice) / position.entryPrice;
    trades.push({ ...position, exitIndex, exitPrice, status, pnl: Math.round((pnl + Number.EPSILON) * 100) / 100 });
    position = null;
  };

  for (const signal of signals) {
    const direction = signal.type === 'buy' ? 1 : signal.type === 'sell' ? -1 : 0;
    if (!direction || !Number.isInteger(signal.index) || !candles[signal.index]) {
      throw new Error('Trade signal must have a valid type and candle index.');
    }
    const crossoverPrice = getEmaCrossover(ema9, ema25, signal.index).price;
    const entryPrice = Math.round((crossoverPrice + Number.EPSILON) * 100) / 100;
    if (position && position.direction !== direction) closePosition(signal.index, entryPrice, 'Closed');
    if (!position) position = { direction, entryIndex: signal.index, entryPrice };
  }

  if (position) closePosition(candles.length - 1, candles.at(-1).close, 'Open');
  return trades;
}

export function buildTradeComparison(candles, trades, capital = 100000) {
  if (!Number.isFinite(capital) || capital <= 0) throw new Error('Trade capital must be a positive number.');
  if (!candles.length || candles[0].close <= 0) return [];

  let cumulativePnl = 0;
  return trades.map((trade) => {
    cumulativePnl = Math.round((cumulativePnl + trade.pnl + Number.EPSILON) * 100) / 100;
    const buyHoldPnl = capital * (trade.exitPrice - candles[0].close) / candles[0].close;
    return {
      cumulativePnl,
      buyHoldPnl: Math.round((buyHoldPnl + Number.EPSILON) * 100) / 100,
    };
  });
}
