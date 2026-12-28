import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { DrawnTrack } from './data.ts';
import type { Peak } from './types.ts';

maplibregl.setWorkerUrl(workerUrl);

const toGeoJson = (peaks: Peak[]) => ({
  type: 'FeatureCollection' as const,
  features: peaks.map((p) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    properties: { id: p.id, label: p.elevation ? `${p.name} (${p.elevation} m)` : p.name },
  })),
});

export function createMap(container: HTMLElement, peaks: Peak[], onSelect: (id: number) => void) {
  const map = new maplibregl.Map({
    container,
    bounds: [[166.3, -47.4], [178.7, -34.3]],
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles: ['a', 'b', 'c'].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),
          tileSize: 256,
          maxzoom: 16,
          attribution:
            'Map: © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA), SRTM. ' +
            'Peaks and map data: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        },
      },
      layers: [{ id: 'base', type: 'raster', source: 'base' }],
    },
  });
  map.addControl(new maplibregl.AttributionControl(), 'bottom-left');
  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');

  let shown: DrawnTrack[] = [];
  const trackData = () => ({
    type: 'FeatureCollection' as const,
    features: shown.map((t) => ({
      type: 'Feature' as const,
      geometry: { type: 'MultiLineString' as const, coordinates: t.lines },
      properties: { source: t.source },
    })),
  });

  // 'style.load' rather than 'load', so slow background tiles do not hold back the overlays.
  map.once('style.load', () => {
    // Added first so the peak markers sit on top of the lines.
    map.addSource('tracks', { type: 'geojson', data: trackData() });
    map.addLayer({
      id: 'track-casing',
      type: 'line',
      source: 'tracks',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 7 },
    });
    map.addLayer({
      id: 'track',
      type: 'line',
      source: 'tracks',
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'source'], 'gpx', '#1d4ed8', '#d9480f'],
        'line-width': 4,
        'line-dasharray': [2, 1],
      },
    });

    map.addSource('other', {
      type: 'geojson',
      data: toGeoJson(peaks.filter((p) => !p.hasRoutes)),
      cluster: true,
      clusterMaxZoom: 9,
      clusterRadius: 40,
    });
    map.addSource('routed', { type: 'geojson', data: toGeoJson(peaks.filter((p) => p.hasRoutes)) });

    const dot = (id: string, source: string, color: string, radius: number) =>
      map.addLayer({
        id,
        type: 'circle',
        source,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': color,
          'circle-radius': radius,
          'circle-stroke-color': '#fff',
          'circle-stroke-width': 2,
        },
      });

    map.addLayer({
      id: 'clusters',
      type: 'circle',
      source: 'other',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#4a5a6a',
        'circle-opacity': 0.75,
        'circle-radius': ['step', ['get', 'point_count'], 9, 20, 13, 100, 18],
      },
    });
    dot('other-peaks', 'other', '#4a5a6a', 5);
    dot('routed-peaks', 'routed', '#d9480f', 8);

    const popup = new maplibregl.Popup({ closeButton: false, offset: 10 });
    for (const layer of ['other-peaks', 'routed-peaks']) {
      map.on('click', layer, (e) => onSelect(Number(e.features![0].properties.id)));
      map.on('mouseenter', layer, (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const feature = e.features![0];
        popup
          .setLngLat((feature.geometry as any).coordinates)
          .setText(String(feature.properties.label))
          .addTo(map);
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
        popup.remove();
      });
    }
    map.on('click', 'clusters', (e) => {
      map.easeTo({ center: (e.features![0].geometry as any).coordinates, zoom: map.getZoom() + 2 });
    });
  });

  return {
    /** Draws the lines, replacing any already shown, and zooms to fit them. */
    showTracks(tracks: DrawnTrack[], panelWidth: number) {
      shown = tracks;
      (map.getSource('tracks') as maplibregl.GeoJSONSource | undefined)?.setData(trackData());
      const points = tracks.flatMap((t) => t.lines.flat());
      if (!points.length) return;
      const bounds = points.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(points[0], points[0]));
      const narrow = window.innerWidth < 700;
      map.fitBounds(bounds, {
        padding: narrow
          ? { top: 70, left: 30, right: 30, bottom: Math.round(window.innerHeight * 0.6) + 20 }
          : { top: 80, left: 40, bottom: 50, right: panelWidth + 40 },
        maxZoom: 14,
      });
    },
    focus(peak: Peak) {
      const narrow = window.innerWidth < 700;
      map.easeTo({
        center: [peak.lon, peak.lat],
        zoom: Math.max(map.getZoom(), 11),
        offset: narrow ? [0, -window.innerHeight * 0.25] : [-190, 0],
      });
    },
  };
}
