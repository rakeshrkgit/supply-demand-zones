import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCandles, findSwings, buildZones } from '../analysis.js';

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

test('rejects rows with invalid OHLC relationships and reports the row', () => {
  const invalid = csv.replace('01-OCT-2024,10,11,9,10', '01-OCT-2024,10,8,9,10');
  assert.throws(() => parseCandles(invalid), /row 2.*OHLC/i);
});

test('rejects invalid dates and blank prices with the source row number', () => {
  assert.throws(() => parseCandles(csv.replace('01-OCT-2024', '32-OCT-2024')), /row 2.*date/i);
  assert.throws(() => parseCandles(csv.replace('01-OCT-2024,10,11', '01-OCT-2024,,11')), /row 2.*empty open/i);
});

test('finds only pivots with three complete candles on each side', () => {
  const candles = parseCandles(csv).slice(0, 6);
  const swings = findSwings(candles, 3);
  assert.deepEqual(swings, []);

  const fullCandles = parseCandles(csv);
  const extended = [...fullCandles, ...fullCandles.slice(0, 3).map((candle, index) => ({
    ...candle,
    time: `2024-10-${String(10 + index).padStart(2, '0')}`,
    high: [13, 12, 11][index],
    low: [7, 8, 9][index],
  }))];
  const confirmed = findSwings(extended, 3);
  assert.deepEqual(confirmed.map(({ type, index }) => ({ type, index })), [
    { type: 'high', index: 3 },
    { type: 'low', index: 3 },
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
