/**
 * Fetches named New Zealand peaks from OpenStreetMap and writes public/data/peaks.geojson.
 * Keeps peaks of MIN_ELEVATION or more, plus any peak that has a curated route.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const MIN_ELEVATION = 1500;
const OUT = new URL('../public/data/peaks.geojson', import.meta.url);
const ROUTES = new URL('../public/data/routes.json', import.meta.url);

const QUERY = `[out:json][timeout:180];
area["ISO3166-1"="NZ"][admin_level=2]->.nz;
node["natural"~"^(peak|volcano)$"]["name"](area.nz);
out;`;

interface OsmNode {
  id: number;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'nz-climbing-map/0.1' },
  body: new URLSearchParams({ data: QUERY }),
});
if (!res.ok) throw new Error(`Overpass request failed: HTTP ${res.status}`);
const { elements } = (await res.json()) as { elements: OsmNode[] };

const curated = new Map<number, boolean>(
  (JSON.parse(readFileSync(ROUTES, 'utf8')).peaks as { id: number; routes: unknown[] }[]).map(
    (p) => [p.id, p.routes.length > 0],
  ),
);

const features = elements
  .map((n) => ({ node: n, ele: Number.parseFloat(n.tags.ele ?? '') }))
  .filter(({ node, ele }) => curated.has(node.id) || ele >= MIN_ELEVATION)
  .sort((a, b) => (b.ele || 0) - (a.ele || 0))
  .map(({ node, ele }) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [node.lon, node.lat] },
    properties: {
      id: node.id,
      name: node.tags.name,
      elevation: Number.isFinite(ele) ? Math.round(ele) : null,
      hasRoutes: curated.get(node.id) === true,
    },
  }));

const found = new Set(features.map((f) => f.properties.id));
const missing = [...curated.keys()].filter((id) => !found.has(id));
if (missing.length) throw new Error(`Curated peaks missing from OSM: ${missing.join(', ')}`);

writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`Wrote ${features.length} peaks (${[...curated.values()].filter(Boolean).length} with routes)`);
