/** GPX import. Imported tracks stay in this browser. */
export type Line = [lon: number, lat: number][];

export interface Track {
  name: string;
  lines: Line[];
}

export const MAX_GPX_BYTES = 10 * 1024 * 1024;
const KEY = 'mountainz.gpx';

function readPoints(elements: ArrayLike<Element>): Line {
  return Array.from(elements).flatMap((el): Line => {
    const lat = Number.parseFloat(el.getAttribute('lat') ?? '');
    const lon = Number.parseFloat(el.getAttribute('lon') ?? '');
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return [];
    return [[Math.round(lon * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6]];
  });
}

/** Reads track segments, or route points when a file has no track. */
export function parseGpx(text: string, fileName: string): Track {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || !doc.getElementsByTagName('gpx').length) {
    throw new Error('That is not a GPX file.');
  }
  const all = (parent: Document | Element, tag: string) => Array.from(parent.getElementsByTagName(tag));
  let lines = all(doc, 'trkseg').map((segment) => readPoints(all(segment, 'trkpt')));
  if (!lines.some((l) => l.length > 1)) lines = all(doc, 'rte').map((r) => readPoints(all(r, 'rtept')));
  lines = lines.filter((l) => l.length > 1);
  if (!lines.length) throw new Error('No track or route was found in that file.');
  return { name: fileName, lines };
}

function loadAll(storage: Storage): Record<string, Track> {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export const loadTrack = (routeId: string, storage: Storage = localStorage): Track | null =>
  loadAll(storage)[routeId] ?? null;

/** Saves or, with null, removes the imported track for a route. False if storage refused. */
export function saveTrack(routeId: string, track: Track | null, storage: Storage = localStorage): boolean {
  const all = loadAll(storage);
  if (track) all[routeId] = track;
  else delete all[routeId];
  try {
    storage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
