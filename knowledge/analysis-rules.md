---
type: Analysis Method
title: Swing and zone calculation
description: Deterministic pivot rules used by the Node.js analysis module.
tags: [swing-high, swing-low, supply-zone, demand-zone]
---
# Swing and zone calculation

## Input

The source file is `data/nifty-50.csv`. Required columns are `Date`, `Open`, `High`, `Low`, and `Close`. Extra columns are accepted and ignored by the calculation. Dates must be strictly increasing. Each candle must satisfy `High >= max(Open, Close, Low)` and `Low <= min(Open, Close)`.

## Swing rule

For a candidate candle at index `i`, the candle is a swing high only when its high is strictly greater than the highs of the three candles before it and the three candles after it. It is a swing low only when its low is strictly lower than the corresponding six lows. Equal highs or lows do not create duplicate pivots. The latest three candles cannot confirm a swing because they lack three candles to their right.

## Zone rule

A swing high maps to a supply zone and a swing low maps to a demand zone. Both zone boundaries are the swing candle's low and high. The chart draws each zone from its swing candle through the latest candle. An outside candle can qualify as both a high and a low; the current method records both events.

## Limitation

This is a mechanical pivot and candle-range method. It does not model order flow, volume profiles, or whether a zone has been retested or invalidated.
