---
title: Adding routes and tracks
---

## A route

Edit `public/data/routes.json`. Each peak is identified by its OpenStreetMap node id.

```json
{
  "id": 123456789,
  "name": "Example Peak",
  "note": "Optional access or cultural guidance",
  "routes": [
    {
      "id": "example-ridge",
      "name": "North Ridge",
      "grade": "2+",
      "system": "nz-alpine",
      "time": "8–10 hours return",
      "hours": 10,
      "months": [12, 1, 2],
      "hut": "Example Hut",
      "approach": null,
      "hazards": ["Loose rock"],
      "sources": ["https://example.org/page"],
      "verified": true,
      "glacier": false
    }
  ]
}
```

- `system` is `nz-alpine`, `walk` or `unknown`. A `walk` route has a `null` grade. `unknown` is treated as alpine by the planner.
- `hours` is the upper summit-day time, or `null`.
- Set `verified` to `true` only if you read the source page.
- Do not copy guidebook text.

Then run `npm run fetch-peaks` and `npm test`.

## A track

Add an entry to `SPECS` in `scripts/fetch-tracks.ts` with the route id, peak id, search radius and OpenStreetMap way names, then run `npm run fetch-tracks`. The script fails if the line stops more than 100 m short of the summit, or of the `to` point you give.
