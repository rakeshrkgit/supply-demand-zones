import { buildSignalTrades } from '../shared/trades.js';

const MONTHS = new Map([
  ['JAN', '01'], ['FEB', '02'], ['MAR', '03'], ['APR', '04'],
  ['MAY', '05'], ['JUN', '06'], ['JUL', '07'], ['AUG', '08'],
  ['SEP', '09'], ['OCT', '10'], ['NOV', '11'], ['DEC', '12'],
]);

const REQUIRED_COLUMNS = ['date', 'open', 'high', 'low', 'close'];

function parseDate(value, rowNumber) {
  const normalized = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    const timestamp = Date.parse(`${normalized}T00:00:00Z`);
    if (Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === normalized) return normalized;
    throw new Error(`CSV row ${rowNumber} has an invalid date.`);
  }

  const match = normalized.match(/^(\d{2})-([A-Z]{3})-(\d{4})$/i);
  if (!match || !MONTHS.has(match[2].toUpperCase())) {
    throw new Error(`CSV row ${rowNumber} has an invalid date.`);
  }

  const [, day, monthName, year] = match;
  const month = MONTHS.get(monthName.toUpperCase());
  const isoDate = `${year}-${month}-${day}`;
  const timestamp = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== isoDate) {
    throw new Error(`CSV row ${rowNumber} has an invalid date.`);
  }
  return `${year}-${month}-${day}`;
}

function parseNumber(value, field, rowNumber) {
  if (!value.trim()) throw new Error(`CSV row ${rowNumber} has an empty ${field}.`);
  const parsed = Number(value.trim());
  if (!Number.isFinite(parsed)) {
    throw new Error(`CSV row ${rowNumber} has an invalid ${field}.`);
  }
  return parsed;
}

export function parseCandles(csvText) {
  const rows = csvText.replace(/^\uFEFF/, '').split(/\r?\n/).filter((row) => row.trim());
  if (rows.length < 2) throw new Error('CSV must include a header and at least one candle.');

  const headers = rows[0].split(',').map((header) => header.trim().toLowerCase());
  const indexes = Object.fromEntries(REQUIRED_COLUMNS.map((column) => [column, headers.indexOf(column)]));
  if (REQUIRED_COLUMNS.some((column) => indexes[column] < 0)) {
    throw new Error(`CSV is missing a required column: ${REQUIRED_COLUMNS.filter((column) => indexes[column] < 0).join(', ')}.`);
  }

  const candles = [];
  for (const [index, row] of rows.slice(1).entries()) {
    const rowNumber = index + 2;
    const cells = row.split(',');
    if (cells.length !== headers.length) throw new Error(`CSV row ${rowNumber} has an unexpected number of columns.`);

    const candle = {
      time: parseDate(cells[indexes.date], rowNumber),
      open: parseNumber(cells[indexes.open], 'open', rowNumber),
      high: parseNumber(cells[indexes.high], 'high', rowNumber),
      low: parseNumber(cells[indexes.low], 'low', rowNumber),
      close: parseNumber(cells[indexes.close], 'close', rowNumber),
    };
    if (candle.high < Math.max(candle.open, candle.close, candle.low)
        || candle.low > Math.min(candle.open, candle.close)) {
      throw new Error(`CSV row ${rowNumber} violates OHLC price relationships.`);
    }
    if (index > 0 && candle.time <= candles[index - 1].time) {
      throw new Error(`CSV row ${rowNumber} is not later than the previous date.`);
    }
    candles.push(candle);
  }

  return candles;
}

function isSwingHigh(candles, index, leftDepth, rightDepth = leftDepth) {
  const high = candles[index].high;
  for (let offset = 1; offset <= leftDepth; offset += 1) {
    if (high <= candles[index - offset].high) return false;
  }
  for (let offset = 1; offset <= rightDepth; offset += 1) {
    if (high <= candles[index + offset].high) return false;
  }
  return true;
}

function isSwingLow(candles, index, leftDepth, rightDepth = leftDepth) {
  const low = candles[index].low;
  for (let offset = 1; offset <= leftDepth; offset += 1) {
    if (low >= candles[index - offset].low) return false;
  }
  for (let offset = 1; offset <= rightDepth; offset += 1) {
    if (low >= candles[index + offset].low) return false;
  }
  return true;
}

export function findSwings(candles, depth = 3) {
  if (!Number.isInteger(depth) || depth < 1) throw new Error('Swing depth must be a positive integer.');
  const leftDepth = depth * 3;
  const swings = [];
  for (let index = leftDepth; index < candles.length - depth; index += 1) {
    if (isSwingHigh(candles, index, leftDepth, depth)) swings.push({ type: 'high', index, confirmationIndex: index + depth });
    if (isSwingLow(candles, index, leftDepth, depth)) swings.push({ type: 'low', index, confirmationIndex: index + depth });
  }
  return swings;
}

export function buildZones(candles, swings) {
  return swings.map(({ type, index }) => ({
    type: type === 'high' ? 'supply' : 'demand',
    startIndex: index,
    top: candles[index].high,
    bottom: candles[index].low,
  }));
}

export function buildCentralPivotRanges(candles) {
  return candles.slice(1).map((candle, index) => {
    const previous = candles[index];
    const pivot = (previous.high + previous.low + previous.close) / 3;
    const midpoint = (previous.high + previous.low) / 2;
    return {
      index: index + 1,
      pivot,
      bottom: Math.min(midpoint, 2 * pivot - midpoint),
      top: Math.max(midpoint, 2 * pivot - midpoint),
    };
  });
}

export function calculateEma(candles, period = 9) {
  const ema = Array(candles.length).fill(null);
  if (!Number.isInteger(period) || period < 1) throw new Error('EMA period must be a positive integer.');
  if (candles.length < period) return ema;

  const seedIndex = period - 1;
  const seedClose = candles.slice(0, period).reduce((total, candle) => total + candle.close, 0) / period;
  const multiplier = 2 / (period + 1);
  ema[seedIndex] = seedClose;
  for (let index = period; index < candles.length; index += 1) {
    ema[index] = (candles[index].close - ema[index - 1]) * multiplier + ema[index - 1];
  }
  return ema;
}

export function buildSwingSignals(candles, swings, ema9, ema25) {
  const confirmedSwings = new Map();
  for (const swing of swings) {
    const current = confirmedSwings.get(swing.confirmationIndex) ?? [];
    current.push(swing);
    confirmedSwings.set(swing.confirmationIndex, current);
  }

  const signals = [];
  let activeSwings = [];
  for (let index = 1; index < candles.length; index += 1) {
    if (confirmedSwings.has(index)) {
      activeSwings = confirmedSwings.get(index);
      continue;
    }
    if (ema9[index - 1] === null || ema9[index] === null
        || ema25[index - 1] === null || ema25[index] === null) continue;

    const crossedUp = ema9[index - 1] <= ema25[index - 1] && ema9[index] > ema25[index];
    const crossedDown = ema9[index - 1] >= ema25[index - 1] && ema9[index] < ema25[index];
    const swing = crossedUp
      ? activeSwings.find(({ type }) => type === 'low')
      : crossedDown
        ? activeSwings.find(({ type }) => type === 'high')
        : null;

    if (swing) {
      signals.push({ type: swing.type === 'low' ? 'buy' : 'sell', index, swingIndex: swing.index });
      activeSwings = [];
    }
  }
  return signals;
}

export { buildSignalTrades };

export function aggregateCandles(candles, timeframe = 'daily') {
  if (timeframe === 'daily') return candles;
  if (timeframe !== 'weekly' && timeframe !== 'monthly') {
    throw new Error('Timeframe must be daily, weekly, or monthly.');
  }

  const periods = new Map();
  for (const candle of candles) {
    const date = new Date(`${candle.time}T00:00:00Z`);
    let periodStart;
    if (timeframe === 'weekly') {
      const day = date.getUTCDay();
      date.setUTCDate(date.getUTCDate() - ((day + 6) % 7));
      periodStart = date.toISOString().slice(0, 10);
    } else {
      periodStart = candle.time.slice(0, 7);
    }

    const period = periods.get(periodStart);
    if (period) {
      period.high = Math.max(period.high, candle.high);
      period.low = Math.min(period.low, candle.low);
      period.close = candle.close;
    } else {
      periods.set(periodStart, { ...candle, time: periodStart });
    }
  }
  return [...periods.values()];
}

export function analyzeCandles(candles, depth = 3, timeframe = 'daily') {
  const timeframeCandles = aggregateCandles(candles, timeframe);
  const swings = findSwings(timeframeCandles, depth);
  const ema9 = calculateEma(timeframeCandles, 9);
  const ema25 = calculateEma(timeframeCandles, 25);
  const signals = buildSwingSignals(timeframeCandles, swings, ema9, ema25);
  const trades = buildSignalTrades(timeframeCandles, signals, ema9, ema25);
  return {
    candles: timeframeCandles,
    swings,
    zones: buildZones(timeframeCandles, swings),
    centralPivotRanges: buildCentralPivotRanges(timeframeCandles),
    ema: ema9,
    ema9,
    ema25,
    signals,
    trades,
    pnl: Math.round((trades.reduce((total, trade) => total + trade.pnl, 0) + Number.EPSILON) * 100) / 100,
    depth,
    timeframe,
  };
}
