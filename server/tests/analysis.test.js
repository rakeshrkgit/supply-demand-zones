import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCandles, findSwings, buildZones, calculateEma, buildSwingSignals, buildSignalTrades } from '../analysis.js';
import { clampCandleIndex } from '../../shared/chart.js';
import { buildTradeComparison } from '../../shared/trades.js';

const csv = `Date ,Open ,High ,Low ,Close ,Shares Traded ,Turnover (₹ Cr)
01-OCT-2024,10,11,9,10,100,1
02-OCT-2024,10,12,8,11,100,1
03-OCT-2024,11,13,7,12,100,1
04-OCT-2024,12,20,5,15,100,1
07-OCT-2024,15,16,6,8,100,1
08-OCT-2024,8,13,7,9,100,1
09-OCT-2024,9,12,8,10,100,1`;

test('parses the supplied CSV format into ordered OHLC candles', () => {
  const candles = parseCandles(csv);
  assert.equal(candles.length, 7);
  assert.deepEqual(candles[0], {
    time: '2024-10-01', open: 10, high: 11, low: 9, close: 10,
  });
});

test('parses ISO dates used by the cleaned historical dataset', () => {
  const candles = parseCandles('Date,Close,High,Low,Open,Volume\n2007-09-17,4494.65,4549.05,4482.85,4518.45,0');
  assert.equal(candles[0].time, '2007-09-17');
});

test('clamps a stale chart hover index to the current candle range', () => {
  assert.equal(clampCandleIndex(4000, 225), 224);
  assert.equal(clampCandleIndex(-3, 225), 0);
  assert.equal(clampCandleIndex(3, 0), null);
});

test('rejects rows with invalid OHLC relationships and reports the row', () => {
  const invalid = csv.replace('01-OCT-2024,10,11,9,10', '01-OCT-2024,10,8,9,10');
  assert.throws(() => parseCandles(invalid), /row 2.*OHLC/i);
});

test('rejects invalid dates and blank prices with the source row number', () => {
  assert.throws(() => parseCandles(csv.replace('01-OCT-2024', '32-OCT-2024')), /row 2.*date/i);
  assert.throws(() => parseCandles(csv.replace('01-OCT-2024,10,11', '01-OCT-2024,,11')), /row 2.*empty open/i);
});

test('uses three times as many left candles as right candles for confirmed swings', () => {
  const candles = Array.from({ length: 9 }, (_, index) => ({
    time: `2024-10-${String(index + 1).padStart(2, '0')}`,
    open: 10,
    high: index === 6 ? 20 : 15,
    low: index === 6 ? 5 : 8,
    close: 10,
  }));
  const swings = findSwings(candles, 2);
  assert.deepEqual(swings, [
    { type: 'high', index: 6, confirmationIndex: 8 },
    { type: 'low', index: 6, confirmationIndex: 8 },
  ]);

  candles[0].high = 21;
  assert.equal(findSwings(candles, 2).some(({ type }) => type === 'high'), false);
});

test('seeds EMA from the period average and builds one EMA crossover signal per confirmed swing', () => {
  const candles = [10, 12, 14, 10, 16].map((close, index) => ({
    time: `2024-10-${String(index + 1).padStart(2, '0')}`,
    open: close, high: close + 1, low: close - 1, close,
  }));
  assert.deepEqual(calculateEma(candles, 3), [null, null, 12, 11, 13.5]);

  const signalCandles = [9, 9, 11, 11, 9].map((close, index) => ({
    time: `2024-10-${String(index + 1).padStart(2, '0')}`,
    open: close, high: close + 1, low: close - 1, close,
  }));
  const swings = [
    { type: 'low', index: 0, confirmationIndex: 1 },
    { type: 'high', index: 3, confirmationIndex: 3 },
  ];
  assert.deepEqual(buildSwingSignals(signalCandles, swings, [9, 9, 11, 11, 9], [10, 10, 10, 10, 10]), [
    { type: 'buy', index: 2, swingIndex: 0 },
    { type: 'sell', index: 4, swingIndex: 3 },
  ]);
});

test('calculates fixed-capital trade P&L at EMA crossover prices and marks open trades at latest close', () => {
  const candles = [100, 110, 105, 115].map((close, index) => ({
    time: `2024-10-${String(index + 1).padStart(2, '0')}`,
    open: close, high: close + 1, low: close - 1, close,
  }));
  const signals = [
    { type: 'buy', index: 1 },
    { type: 'sell', index: 2 },
    { type: 'buy', index: 3 },
  ];
  const ema9 = [98, 102, 100, 108];
  const ema25 = [100, 100, 105, 105];

  const trades = buildSignalTrades(candles, signals, ema9, ema25);
  assert.deepEqual(trades, [
    { direction: 1, entryIndex: 1, entryPrice: 100, exitIndex: 2, exitPrice: 101.43, status: 'Closed', pnl: 1430 },
    { direction: -1, entryIndex: 2, entryPrice: 101.43, exitIndex: 3, exitPrice: 105, status: 'Closed', pnl: -3519.67 },
    { direction: 1, entryIndex: 3, entryPrice: 105, exitIndex: 3, exitPrice: 115, status: 'Open', pnl: 9523.81 },
  ]);
  const totalPnl = Math.round((trades.reduce((total, trade) => total + trade.pnl, 0) + Number.EPSILON) * 100) / 100;
  assert.equal(totalPnl, 7434.14);
  assert.deepEqual(buildTradeComparison(candles, trades), [
    { cumulativePnl: 1430, buyHoldPnl: 1430 },
    { cumulativePnl: -2089.67, buyHoldPnl: 5000 },
    { cumulativePnl: 7434.14, buyHoldPnl: 15000 },
  ]);
});

test('creates full-range supply and demand zones anchored to swing candles', () => {
  const candles = parseCandles(csv);
  const swings = [{ type: 'high', index: 3 }, { type: 'low', index: 3 }];
  assert.deepEqual(buildZones(candles, swings), [
    { type: 'supply', startIndex: 3, top: 20, bottom: 5 },
    { type: 'demand', startIndex: 3, top: 20, bottom: 5 },
  ]);
});
