# NZ Mountains

A map of New Zealand peaks with route grades, summit forecasts and a climb planner. For personal, non-commercial use.

    npm install          # app and documentation
    npm run dev          # development server
    npm test
    npm run build        # static site in dist/
    npm run fetch-peaks  # refresh peaks from OpenStreetMap
    npm run fetch-tracks # refresh walking tracks from OpenStreetMap

The **Docs** button in the app opens the documentation (Docusaurus, in `website/`), built into `/docs/`. Use `npm run docs:dev` while editing it.

## Data

- **Peaks:** OpenStreetMap (ODbL). Named peaks of 1500 m or more, plus curated ones. "Climbable" is not something the data records.
- **Routes:** `public/data/routes.json`, hand-compiled, with source links. `verified` means the source page was read, not that the information is correct or current. Re-run `fetch-peaks` after adding a peak.
- **Tracks:** walking tracks for four routes from OpenStreetMap (ODbL). Other routes have none; you can import a GPX file, which stays in your browser. Lines are indicative, not for navigation.
- **History:** `public/data/history.json`, summarised from Wikipedia (CC BY-SA 4.0).
- **Map tiles:** OpenTopoMap (CC-BY-SA).
- **Weather:** Open-Meteo (CC BY 4.0, free tier is non-commercial only).
- **Avalanche:** linked, not reproduced.

This is a planning aid. It is not a substitute for training, a guidebook, a guide or local advice.
