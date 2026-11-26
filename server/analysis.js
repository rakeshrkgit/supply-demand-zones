const MONTHS = new Map([
  ['JAN', '01'], ['FEB', '02'], ['MAR', '03'], ['APR', '04'],
  ['MAY', '05'], ['JUN', '06'], ['JUL', '07'], ['AUG', '08'],
  ['SEP', '09'], ['OCT', '10'], ['NOV', '11'], ['DEC', '12'],
]);

const REQUIRED_COLUMNS = ['date', 'open', 'high', 'low', 'close'];

function parseDate(value, rowNumber) {
  const match = value.trim().match(/^(\d{2})-([A-Z]{3})-(\d{4})$/i);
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

function isSwingHigh(candles, index, depth) {
  const high = candles[index].high;
  for (let offset = 1; offset <= depth; offset += 1) {
    if (high <= candles[index - offset].high || high <= candles[index + offset].high) return false;
  }
  return true;
}

function isSwingLow(candles, index, depth) {
  const low = candles[index].low;
  for (let offset = 1; offset <= depth; offset += 1) {
    if (low >= candles[index - offset].low || low >= candles[index + offset].low) return false;
  }
  return true;
}

export function findSwings(candles, depth = 3) {
  if (!Number.isInteger(depth) || depth < 1) throw new Error('Swing depth must be a positive integer.');
  const swings = [];
  for (let index = depth; index < candles.length - depth; index += 1) {
    if (isSwingHigh(candles, index, depth)) swings.push({ type: 'high', index });
    if (isSwingLow(candles, index, depth)) swings.push({ type: 'low', index });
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

export function analyzeCandles(candles) {
  const swings = findSwings(candles);
  return { candles, swings, zones: buildZones(candles, swings) };
}
