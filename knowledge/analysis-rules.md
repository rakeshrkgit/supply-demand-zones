---
type: Analysis Method
title: Swing and zone calculation
description: Deterministic pivot rules used by the Node.js analysis module.
tags: [swing-high, swing-low, supply-zone, demand-zone]
---
# Swing and zone calculation

## Input

The bundled source file is `data/nifty-50.csv`, copied from the cleaned NIFTY 50 history supplied by the user. It contains ISO dates spanning 2007-09-17 through 2026-05-29. Required columns are `Date`, `Open`, `High`, `Low`, and `Close`. Dates may use `YYYY-MM-DD` or `DD-MMM-YYYY`; extra columns are accepted and ignored. Dates must be strictly increasing. Each candle must satisfy `High >= max(Open, Close, Low)` and `Low <= min(Open, Close)`.

## Swing rule

For a candidate candle at index `i`, the selected right-side count ranges from one to twenty and defaults to three. The candle is a swing high only when its high is strictly greater than the highs of three times that count on the left and that count on the right. A swing low uses the corresponding strict low comparisons. Equal highs or lows do not create duplicate pivots. A swing is confirmed only after the selected right-side candles exist.

## EMA signal rule

Calculate 9-period and 25-period EMAs from the selected timeframe's closes, each seeded with the simple average of its first period closes and then updated with multiplier `2 / (period + 1)`. After a swing is confirmed, the first 9 EMA crossover above the 25 EMA after a swing low creates a BUY signal; the first 9 EMA crossover below the 25 EMA after a swing high creates a SELL signal. Crosses are confirmed when the candle closes. A newer confirmed swing replaces the previous pending swing, and each pending swing can produce at most one signal. Signals are plotted on their crossover candles.

## Timeframe rule

Daily candles can be grouped into calendar weeks (Monday start) or calendar months. Each aggregate uses the first candle's open, the maximum high, the minimum low, and the last candle's close. Swing detection and zones are calculated from the selected timeframe's candles.

## Zone rule

A swing high maps to a supply zone and a swing low maps to a demand zone. Both zone boundaries are the swing candle's low and high. The chart draws each zone from its swing candle through the latest candle. An outside candle can qualify as both a high and a low; the current method records both events.

## Central pivot range rule

For each candle after the first in the selected timeframe, calculate CPR from the preceding candle: pivot = (high + low + close) / 3, midpoint = (high + low) / 2, and the two range boundaries are midpoint and 2 × pivot − midpoint (ordered as bottom and top). Display these levels across the current candle's span. The first candle has no CPR because no prior candle is available.

## Hover context

On chart hover, use the cursor's price and nearest candle to describe whether price is above, inside, or below that candle's CPR. Compare CPR width with the median width of up to twenty earlier CPRs; if there is no earlier range, report that the width baseline is unavailable. Recommendations are chart context: above CPR suggests watching whether its top holds on a retest, below suggests watching whether its bottom caps a retest, and inside suggests waiting for a boundary break. Narrow CPRs prompt attention to possible expansion; wider CPRs prompt waiting for price to establish direction. These observations are not trade instructions.

## Limitation

This is a mechanical pivot and candle-range method. It does not model order flow, volume profiles, or whether a zone has been retested or invalidated.
