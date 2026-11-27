export function clampCandleIndex(index, candleCount) {
  if (!Number.isInteger(candleCount) || candleCount < 1) return null;
  return Math.max(0, Math.min(index, candleCount - 1));
}
