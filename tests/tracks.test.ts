// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadTrack, parseGpx, saveTrack } from '../src/gpx.ts';

const gpx = (body: string) => `<?xml version="1.0"?><gpx version="1.1">${body}</gpx>`;
const pt = (tag: string, lat: number | string, lon: number) => `<${tag} lat="${lat}" lon="${lon}"/>`;

describe('parseGpx', () => {
  it('reads each track segment and skips bad points', () => {
    const track = parseGpx(
      gpx(`<trk><trkseg>${pt('trkpt', -43.1, 171.1)}${pt('trkpt', 'x', 171.2)}${pt('trkpt', -43.2, 171.2)}</trkseg>
        <trkseg>${pt('trkpt', -43.3, 171.3)}${pt('trkpt', -43.4, 171.4)}</trkseg></trk>`),
      'a.gpx',
    );
    expect(track.lines).toEqual([[[171.1, -43.1], [171.2, -43.2]], [[171.3, -43.3], [171.4, -43.4]]]);
  });

  it('falls back to route points', () => {
    const track = parseGpx(gpx(`<rte>${pt('rtept', -43.1, 171.1)}${pt('rtept', -43.2, 171.2)}</rte>`), 'r.gpx');
    expect(track.lines).toHaveLength(1);
  });

  it('rejects files with nothing to draw', () => {
    expect(() => parseGpx('<kml></kml>', 'a')).toThrow(/not a GPX/);
    expect(() => parseGpx(gpx('<wpt lat="1" lon="2"/>'), 'a')).toThrow(/No track/);
  });

  it('saves and removes a track per route', () => {
    const track = { name: 'a.gpx', lines: [[[1, 2], [3, 4]] as [number, number][]] };
    const items = new Map<string, string>();
    const storage = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) } as Storage;
    saveTrack('r', track, storage);
    expect(loadTrack('r', storage)).toEqual(track);
    saveTrack('r', null, storage);
    expect(loadTrack('r', storage)).toBeNull();
  });
});

describe('stored OpenStreetMap tracks', () => {
  const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}`, 'utf8'));

  it('each belongs to a route and has a drawable line', () => {
    const ids = read('routes.json').peaks.flatMap((p: any) => p.routes.map((r: any) => r.id));
    for (const f of read('tracks.geojson').features) {
      expect(ids).toContain(f.properties.routeId);
      expect(f.geometry.coordinates.every((line: unknown[]) => line.length > 1)).toBe(true);
    }
  });
});
