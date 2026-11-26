---
type: Requirements
title: Product requirements
description: Observable requirements for the NIFTY 50 swing and zone application.
tags: [ears, product]
---
# Product requirements

## Functional requirements

- **When** the application starts, **the system shall** load the bundled NIFTY 50 daily CSV through the Node.js API.
- **When** valid candle data is loaded, **the system shall** identify swing highs and swing lows using three complete candles before and after each candidate candle.
- **When** a swing is identified, **the system shall** create a supply zone for a swing high or a demand zone for a swing low, using the swing candle's full high-to-low range.
- **When** analysis is displayed, **the system shall** render the daily candles, swing markers, and zones that extend from each swing candle to the latest candle.
- **When** a data row has invalid dates, numeric values, ordering, or OHLC relationships, **the API shall** reject the dataset with an error that identifies the invalid row where possible.
- **When** the API is unavailable or returns an error, **the application shall** show an understandable error state.

## Scope

The first version is for the supplied NIFTY 50 file only. It does not include live prices, other symbols, CSV upload, accounts, persistence, alerts, or trade execution.
