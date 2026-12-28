import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadPlans, removePlan, savePlan, type SavedPlan } from '../src/planner/store.ts';
import { forecastUrl, parseForecast } from '../src/weather.ts';
import type { CuratedPeak } from '../src/types.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'));

describe('data files', () => {
  const peaks = new Map<number, any>(read('peaks.geojson').features.map((f: any) => [f.properties.id, f.properties]));
  const curated: CuratedPeak[] = read('routes.json').peaks;

  it('matches every curated entry to a peak with a similar name', () => {
    const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    for (const entry of curated) {
      const name = fold(peaks.get(entry.id)?.name ?? '');
      expect(fold(entry.name).split(/[ /()-]+/).some((word) => word.length > 3 && name.includes(word)), entry.name).toBe(true);
    }
  });

  it('has unique route ids, sources and sane values', () => {
    const routes = curated.flatMap((p) => p.routes);
    expect(new Set(routes.map((r) => r.id)).size).toBe(routes.length);
    for (const route of routes) {
      expect(route.sources.length, route.id).toBeGreaterThan(0);
      expect(route.months.every((m) => m >= 1 && m <= 12), route.id).toBe(true);
      if (route.system === 'walk') expect(route.grade).toBeNull();
    }
  });
});

describe('weather', () => {
  const response = {
    current: { time: '2027-01-01T12:15', temperature_2m: -2, wind_speed_10m: 20, wind_gusts_10m: 40, precipitation: 0 },
    hourly: { time: ['2027-01-01T11:00', '2027-01-01T12:00'], freezing_level_height: [2800, 3000] },
    daily: {
      time: ['2027-01-01', '2027-01-02'],
      temperature_2m_max: [1, null], temperature_2m_min: [-5, -6], precipitation_sum: [0, 1],
      wind_speed_10m_max: [30, 30], wind_gusts_10m_max: [50, 50],
      sunrise: ['2027-01-01T05:50', '2027-01-02T05:51'], sunset: ['2027-01-01T21:25', '2027-01-02T21:25'],
    },
  };

  it('sends the summit elevation', () => {
    expect(forecastUrl(-43.6, 170.1, 3724)).toContain('elevation=3724');
    expect(forecastUrl(-43.6, 170.1, null)).not.toContain('elevation');
  });

  it('parses a response and drops incomplete days', () => {
    const forecast = parseForecast(response, 0);
    expect(forecast.current.freezingLevel).toBe(3000);
    expect(forecast.days).toHaveLength(1);
    expect(forecast.days[0]).toMatchObject({ freezingMin: 2800, freezingMax: 3000 });
  });

  it('rejects a response with missing values', () => {
    expect(() => parseForecast({}, 0)).toThrow(/missing/);
    expect(() => parseForecast({ ...response, current: { ...response.current, temperature_2m: null } }, 0)).toThrow(/temperature/);
  });
});

describe('saved plans', () => {
  const memory = () => {
    const items = new Map<string, string>();
    return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) } as Storage;
  };
  const plan: SavedPlan = { id: 'a', routeId: 'r', date: '2027-01-02', partySize: 2, experience: 'experienced', startTime: '03:00', contact: '', members: '' };

  it('saves, replaces and removes', () => {
    const storage = memory();
    savePlan(plan, storage);
    savePlan({ ...plan, partySize: 3 }, storage);
    expect(loadPlans(storage)).toEqual([{ ...plan, partySize: 3 }]);
    removePlan('a', storage);
    expect(loadPlans(storage)).toEqual([]);
  });

  it('survives corrupt storage', () => {
    const storage = memory();
    storage.setItem('mountainz.plans', '{nope');
    expect(loadPlans(storage)).toEqual([]);
  });
});
