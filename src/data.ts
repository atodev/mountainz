import { loadTrack, type Line } from './gpx.ts';
import type { CuratedPeak, Peak, Route } from './types.ts';

export interface Data {
  peaks: Map<number, Peak>;
  curated: Map<number, CuratedPeak>;
  /** Short history of peaks with routes, by peak id. */
  history: Map<number, { items: string[]; sources: string[] }>;
  /** OpenStreetMap tracks by route id. */
  tracks: Map<string, { km: number; lines: Line[] }>;
}

export interface DrawnTrack {
  source: 'osm' | 'gpx';
  lines: Line[];
}

/** Every line to draw for a route: the OpenStreetMap track and any imported GPX. */
export function tracksFor(data: Data, routeId: string): DrawnTrack[] {
  const osm = data.tracks.get(routeId);
  const gpx = loadTrack(routeId);
  return [
    ...(osm ? [{ source: 'osm' as const, lines: osm.lines }] : []),
    ...(gpx ? [{ source: 'gpx' as const, lines: gpx.lines }] : []),
  ];
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return res.json();
}

export async function loadData(): Promise<Data> {
  const [geo, routes, lines, past] = await Promise.all([
    getJson('data/peaks.geojson'),
    getJson('data/routes.json'),
    getJson('data/tracks.geojson'),
    getJson('data/history.json'),
  ]);
  const peaks = new Map<number, Peak>(
    geo.features.map((f: any) => [
      f.properties.id,
      { ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] },
    ]),
  );
  const curated = new Map<number, CuratedPeak>((routes.peaks as CuratedPeak[]).map((p) => [p.id, p]));
  const tracks: Data['tracks'] = new Map(
    lines.features.map((f: any) => [f.properties.routeId, { km: f.properties.km, lines: f.geometry.coordinates }]),
  );
  const history: Data['history'] = new Map(Object.entries(past).map(([id, entry]: [string, any]) => [Number(id), entry]));
  return { peaks, curated, tracks, history };
}

export function findRoute(data: Data, routeId: string): { peak: Peak; route: Route } | null {
  for (const entry of data.curated.values()) {
    const route = entry.routes.find((r) => r.id === routeId);
    const peak = data.peaks.get(entry.id);
    if (route && peak) return { peak, route };
  }
  return null;
}

export const gradeText = (route: Route) =>
  route.grade ? `NZ alpine grade ${route.grade}` : route.system === 'walk' ? 'No alpine grade (summer walking route)' : 'Grade not stated';
