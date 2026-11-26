---
type: System Architecture
title: Application architecture
description: Runtime boundaries and local development workflow.
tags: [architecture, api]
---
# Application architecture

## Components

- `server/analysis.js` validates and parses the CSV, finds pivots, and builds zones as pure functions.
- `server/index.js` loads the bundled data once and serves the analysis at `GET /api/analysis` using Node.js built-ins.
- `web/` contains the React interface and SVG chart.
- Vite serves the React app during development and proxies `/api` to the Node.js server. The Node server serves `dist/` after a production build.

## Run locally

Install dependencies with `npm install`, then run `npm run dev:api` and `npm run dev:web` in separate terminals. Open the Vite URL shown in the web terminal. Run `npm test` for the analysis unit tests and `npm run build` to create production assets.
