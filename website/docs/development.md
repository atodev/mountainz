---
title: Setup and structure
---

The app is Vite, TypeScript and MapLibre GL with no UI framework. This documentation is Docusaurus, in `website/`.

## Commands

```bash
npm install          # app and documentation dependencies
npm run dev          # builds the docs, then starts the app
npm test
npm run build        # docs and app, into dist/
npm run docs:dev     # live-reloading documentation
npm run fetch-peaks  # refresh peaks from OpenStreetMap
npm run fetch-tracks # refresh walking tracks
```

The docs are served at `/docs/`. Under `npm run dev` they are built once at start, so use `npm run docs:dev` while editing them. If you host the app below a sub-path, change `baseUrl` in `website/docusaurus.config.js`.

## Source layout

| Path | Contents |
|---|---|
| `src/map.ts` | Map, markers and track lines |
| `src/panel.ts` | Side panel: routes and conditions |
| `src/planner/` | Planning rules, planner page and saved plans |
| `src/weather.ts` | Open-Meteo client |
| `src/gpx.ts` | GPX parsing and storage |
| `public/data/` | Peaks, routes and tracks |
| `scripts/` | Data fetch scripts |

Planning rules are pure functions in `src/planner/rules.ts`, covered by `tests/rules.test.ts`.
