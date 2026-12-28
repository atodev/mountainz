import { describe, expect, it } from 'vitest';
import { buildPlan, gradeLevel, type PlanInput } from '../src/planner/rules.ts';
import type { Peak, Route } from '../src/types.ts';
import type { Day, Forecast } from '../src/weather.ts';

const peak: Peak = { id: 1, name: 'Test Peak', elevation: 3000, lat: -43.6, lon: 170.1, hasRoutes: true };

const route: Route = {
  id: 'r', name: 'Ridge', grade: '3+', system: 'nz-alpine', time: '10-12 hours', hours: 12,
  months: [11, 12, 1, 2], hut: 'Test Hut', approach: null, hazards: [], sources: ['https://example.org'],
  verified: true, glacier: true,
};

const day: Day = {
  date: '2027-01-10', tempMax: 8, tempMin: 2, precipitation: 0, windMax: 15, gustMax: 25,
  sunrise: '2027-01-10T06:00', sunset: '2027-01-10T21:00', freezingMin: 3200, freezingMax: 3600,
};

const forecast = (over: Partial<Day> = {}): Forecast => ({
  fetchedAt: 0,
  current: { time: '2027-01-01T12:00', temperature: 0, wind: 0, gust: 0, precipitation: 0, freezingLevel: null },
  days: [{ ...day, ...over }],
});

const input: PlanInput = {
  peak, route, date: '2027-01-10', partySize: 2, experience: 'experienced',
  startTime: '03:00', forecast: forecast(),
};

const plan = (over: Partial<PlanInput> = {}) => buildPlan({ ...input, ...over });
const warns = (over: Partial<PlanInput>, pattern: RegExp) =>
  plan(over).warnings.some((w) => pattern.test(w));

describe('gradeLevel', () => {
  it('reads plus and minus grades', () => {
    expect(gradeLevel('3+')).toBeCloseTo(3.3);
    expect(gradeLevel('4-')).toBeCloseTo(3.7);
    expect(gradeLevel(null)).toBeNull();
  });
});

describe('gear', () => {
  it('asks for glacier and technical gear on a glaciated grade 3', () => {
    const gear = plan().gear.join(' ');
    expect(gear).toMatch(/crevasse rescue/i);
    expect(gear).toMatch(/rock protection/i);
    expect(gear).toMatch(/two ice tools/i);
  });

  it('does not ask for climbing gear on a summer walking route', () => {
    const walk = { ...route, system: 'walk' as const, grade: null, glacier: false };
    const gear = plan({ route: walk, forecast: forecast({ freezingMin: 3500 }) }).gear.join(' ');
    expect(gear).not.toMatch(/rope|crampons|ice axe/i);
  });

  it('adds axe and crampons to a walking route when it is freezing below the summit', () => {
    const walk = { ...route, system: 'walk' as const, grade: null, glacier: false };
    const gear = plan({ route: walk, forecast: forecast({ freezingMin: 1800 }) }).gear.join(' ');
    expect(gear).toMatch(/ice axe/i);
  });

  it('treats a walking route in winter as needing axe and crampons without a forecast', () => {
    const walk = { ...route, system: 'walk' as const, grade: null, glacier: false };
    const gear = plan({ route: walk, date: '2027-07-10', forecast: null }).gear.join(' ');
    expect(gear).toMatch(/crampons/i);
  });
});

describe('timing', () => {
  it('works out the finish, turnaround and daylight margin', () => {
    const { timing } = plan();
    expect(timing).toMatchObject({ hours: 12, finish: '15:00', turnaround: '10:12', daylightMargin: 6 });
  });

  it('warns when the finish is after sunset', () => {
    expect(warns({ startTime: '11:00' }, /after sunset/i)).toBe(true);
  });

  it('has no timing when the source gives no hours', () => {
    expect(plan({ route: { ...route, hours: null } }).timing).toBeNull();
  });
});

describe('warnings', () => {
  it('is quiet for a calm day in season with an experienced pair', () => {
    expect(plan().warnings).toEqual([]);
  });

  it('flags wind, rain, solo travel, season and experience', () => {
    expect(warns({ forecast: forecast({ gustMax: 80 }) }, /gusts/i)).toBe(true);
    expect(warns({ forecast: forecast({ precipitation: 20 }) }, /precipitation/i)).toBe(true);
    expect(warns({ partySize: 1 }, /alone/i)).toBe(true);
    expect(warns({ date: '2027-07-10' }, /outside the season/i)).toBe(true);
    expect(warns({ experience: 'beginner' }, /guide/i)).toBe(true);
  });

  it('flags a freezing summit even when the freezing level is above it', () => {
    expect(warns({ forecast: forecast({ tempMin: -4, freezingMin: 4100 }) }, /expect ice/i)).toBe(true);
  });

  it('says when the date is beyond the forecast', () => {
    expect(warns({ date: '2027-03-01' }, /no forecast/i)).toBe(true);
  });

  it('says when the forecast could not be loaded', () => {
    expect(warns({ forecast: null }, /could not be loaded/i)).toBe(true);
  });
});
