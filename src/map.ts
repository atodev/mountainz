import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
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

  map.on('load', () => {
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
