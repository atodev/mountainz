/**
 * Fetches walking tracks for some routes from OpenStreetMap and writes public/data/tracks.geojson.
 * Fails rather than writing a line that stops short of where it should end.
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Point = [lon: number, lat: number];

interface Way {
  nodes: number[];
  geometry: { lat: number; lon: number }[];
  tags: Record<string, string>;
}

interface Spec {
  routeId: string;
  peakId: number;
  /** Search radius around the summit, metres. */
  radius: number;
  /** OSM way names that make up the track. */
  names: string[];
  /** Start point. When set, the shortest path to the summit is used, to bridge unnamed gaps. */
  from?: Point;
  /** Where the line should end, if not the summit (Scott's Track joins the other track below it). */
  to?: Point;
}

const SPECS: Spec[] = [
  { routeId: 'avalanche-track', peakId: 165036182, radius: 5000, names: ['Avalanche Peak Track'] },
  { routeId: 'avalanche-scotts', peakId: 165036182, radius: 5000, names: ["Scott's Track"], to: [171.53721, -42.94209] },
  {
    routeId: 'taranaki-summit',
    peakId: 526617446,
    radius: 7000,
    names: ['Translator Road', 'Northern Summit Route'],
    from: [174.0975, -39.2723],
  },
  {
    routeId: 'tapuae-hodder',
    peakId: 4255559578,
    radius: 14000,
    names: ['Hodder Huts Trail (on private property)', 'Hodder Huts Access', 'Hodder Huts to Tapuae-o-Uenuku'],
  },
];

/** Metres between two nearby points. */
const distance = (a: Point, b: Point) =>
  Math.hypot((a[0] - b[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110_540);

const length = (line: Point[]) => line.slice(1).reduce((sum, p, i) => sum + distance(line[i], p), 0);

const points = (way: Way): Point[] => way.geometry.map((g) => [g.lon, g.lat]);

/** Dijkstra over the ways, making ways outside the track's names cost more. */
function shortestPath(ways: Way[], names: string[], from: Point, to: Point): Point[] {
  const at = new Map<number, Point>();
  const edges = new Map<number, [next: number, cost: number][]>();
  for (const way of ways) {
    const line = points(way);
    way.nodes.forEach((id, i) => at.set(id, line[i]));
    const weight = names.includes(way.tags.name) ? 1 : 3;
    for (let i = 1; i < way.nodes.length; i++) {
      const [a, b] = [way.nodes[i - 1], way.nodes[i]];
      const cost = distance(line[i - 1], line[i]) * weight;
      edges.set(a, [...(edges.get(a) ?? []), [b, cost]]);
      edges.set(b, [...(edges.get(b) ?? []), [a, cost]]);
    }
  }
  const nearest = (p: Point) =>
    [...at].reduce((best, node) => (distance(node[1], p) < distance(best[1], p) ? node : best))[0];
  const [start, end] = [nearest(from), nearest(to)];

  const best = new Map([[start, 0]]);
  const previous = new Map<number, number>();
  const open = new Set([start]);
  while (open.size) {
    const node = [...open].reduce((a, b) => (best.get(b)! < best.get(a)! ? b : a));
    open.delete(node);
    if (node === end) break;
    for (const [next, cost] of edges.get(node) ?? []) {
      const total = best.get(node)! + cost;
      if (total < (best.get(next) ?? Infinity)) {
        best.set(next, total);
        previous.set(next, node);
        open.add(next);
      }
    }
  }
  if (!previous.has(end)) throw new Error('No connected path to the end point');
  const path = [end];
  while (path[0] !== start) path.unshift(previous.get(path[0])!);
  return path.map((id) => at.get(id)!);
}

const peaks = new Map<number, Point>(
  JSON.parse(readFileSync(new URL('../public/data/peaks.geojson', import.meta.url), 'utf8')).features.map(
    (f: any) => [f.properties.id, f.geometry.coordinates],
  ),
);

async function fetchWays(peak: Point, radius: number): Promise<Way[]> {
  const query = `[out:json][timeout:180];way(around:${radius},${peak[1]},${peak[0]})["highway"];out body geom;`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': 'nz-climbing-map/0.1' },
      body: new URLSearchParams({ data: query }),
    });
    if (res.ok) return ((await res.json()) as { elements: Way[] }).elements;
    if (attempt === 4) throw new Error(`Overpass request failed: HTTP ${res.status}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 15_000));
  }
}

const features = [];
for (const spec of SPECS) {
  const summit = peaks.get(spec.peakId)!;
  const end = spec.to ?? summit;
  const ways = await fetchWays(summit, spec.radius);
  const named = ways.filter((w) => spec.names.includes(w.tags.name));
  for (const name of spec.names) {
    if (!named.some((w) => w.tags.name === name)) throw new Error(`${spec.routeId}: no way named ${name}`);
  }
  const lines = spec.from ? [shortestPath(ways, spec.names, spec.from, end)] : named.map(points);
  const gap = Math.min(...lines.flat().map((p) => distance(p, end)));
  if (gap > 100) throw new Error(`${spec.routeId}: line stops ${Math.round(gap)} m short`);

  const km = Math.round(lines.reduce((sum, line) => sum + length(line), 0) / 100) / 10;
  features.push({
    type: 'Feature',
    properties: { routeId: spec.routeId, km },
    geometry: { type: 'MultiLineString', coordinates: lines },
  });
  console.log(`${spec.routeId}: ${km} km, ${lines.length} segment(s), ${Math.round(gap)} m from end point`);
}

writeFileSync(
  new URL('../public/data/tracks.geojson', import.meta.url),
  JSON.stringify({ type: 'FeatureCollection', features }),
);
