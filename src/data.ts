import type { CuratedPeak, Peak, Route } from './types.ts';

export interface Data {
  peaks: Map<number, Peak>;
  curated: Map<number, CuratedPeak>;
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return res.json();
}

export async function loadData(): Promise<Data> {
  const [geo, routes] = await Promise.all([getJson('data/peaks.geojson'), getJson('data/routes.json')]);
  const peaks = new Map<number, Peak>(
    geo.features.map((f: any) => [
      f.properties.id,
      { ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] },
    ]),
  );
  const curated = new Map<number, CuratedPeak>((routes.peaks as CuratedPeak[]).map((p) => [p.id, p]));
  return { peaks, curated };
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
