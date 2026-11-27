import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { analyzeCandles, parseCandles } from '../analysis.js';

const datasetPath = new URL('../../data/nifty-50.csv', import.meta.url);

test('analyzes the supplied NIFTY 50 dataset', async () => {
  const csv = await readFile(fileURLToPath(datasetPath), 'utf8');
  const analysis = analyzeCandles(parseCandles(csv));

  assert.equal(analysis.candles.length, 4585);
  assert.equal(analysis.candles[0].time, '2007-09-17');
  assert.equal(analysis.candles.at(-1).time, '2026-05-29');
  assert.equal(analysis.swings.length, 508);
  assert.equal(analysis.zones.length, analysis.swings.length);
  assert.equal(analysis.ema.length, analysis.candles.length);
  assert.equal(analysis.timeframe, 'daily');
});
