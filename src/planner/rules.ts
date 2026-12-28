/** Pure planning rules. They are rules of thumb for a checklist, not a safety assessment. */
import type { Peak, Route } from '../types.ts';
import type { Day, Forecast } from '../weather.ts';

export type Experience = 'beginner' | 'intermediate' | 'experienced';

export interface PlanInput {
  peak: Peak;
  route: Route;
  date: string;
  partySize: number;
  experience: Experience;
  startTime: string;
  forecast: Forecast | null;
}

export interface Timing {
  hours: number;
  finish: string;
  turnaround: string;
  /** Hours between the expected finish and sunset; null without a forecast. */
  daylightMargin: number | null;
}

export interface Plan {
  gear: string[];
  skills: string[];
  warnings: string[];
  timing: Timing | null;
  day: Day | null;
}

/** "3" is 3, "3+" is 3.3, "4-" is 3.7. */
export function gradeLevel(grade: string | null): number | null {
  const match = grade?.match(/(\d)\s*([+-])?/);
  if (!match) return null;
  return Number(match[1]) + (match[2] === '+' ? 0.3 : match[2] === '-' ? -0.3 : 0);
}

const WINTER = [5, 6, 7, 8, 9, 10];

const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

export function clock(minutes: number): string {
  const m = Math.round(minutes) % 1440;
  const text = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return minutes >= 1440 ? `${text} (next day)` : text;
}

export function buildPlan(input: PlanInput): Plan {
  const { peak, route, date, partySize, experience, startTime, forecast } = input;
  const month = Number(date.slice(5, 7));
  const day = forecast?.days.find((d) => d.date === date) ?? null;
  const level = gradeLevel(route.grade);
  const alpine = route.system !== 'walk';

  // Summit temperature and freezing level come from the model separately and can disagree,
  // so either one is enough to treat the summit as freezing.
  const freezingLevelBelow =
    day?.freezingMin != null && peak.elevation !== null && day.freezingMin < peak.elevation;
  const freezingBelowSummit = freezingLevelBelow || (day !== null && day.tempMin <= 0);
  const snow = alpine || WINTER.includes(month) || freezingBelowSummit;

  const gear = [
    'Waterproof shell jacket and trousers',
    'Warm insulating layers, hat and gloves',
    'Mountain boots',
    'Map, compass and GPS or phone with offline maps',
    'Head torch with spare batteries',
    'Personal locator beacon',
    'First aid kit and emergency shelter',
    'Food and water for longer than planned',
    'Sunglasses and sunscreen',
  ];
  const skills = ['Navigation in poor visibility', 'Reading mountain weather'];

  if (snow) {
    gear.push('Ice axe', 'Crampons');
    skills.push('Snow travel and self-arrest', 'Avalanche awareness; check the avalanche advisory');
    gear.push('Avalanche transceiver, probe and shovel');
  }
  if (alpine) {
    gear.push('Helmet', 'Harness', 'Rope and belay device');
    skills.push('Roped climbing and anchor building');
  }
  if (route.glacier) {
    gear.push('Crevasse rescue kit (prusiks, pulleys, ice screws, snow stakes)');
    skills.push('Glacier travel and crevasse rescue');
  }
  if (level !== null && level >= 3) {
    gear.push('Two ice tools', 'Rock protection, slings and quickdraws');
    skills.push('Multi-pitch leading on snow, ice and rock, and abseil descents');
  }

  const warnings: string[] = [];

  if (!forecast) {
    warnings.push('The forecast could not be loaded. Check the weather before you go.');
  } else if (!day) {
    warnings.push('There is no forecast for this date yet. Check again closer to the trip.');
  } else {
    if (day.gustMax >= 60) warnings.push(`Strong gusts forecast (${Math.round(day.gustMax)} km/h).`);
    if (day.precipitation >= 5) {
      warnings.push(`Significant precipitation forecast (${day.precipitation.toFixed(0)} mm).`);
    }
    if (freezingBelowSummit) {
      warnings.push(
        freezingLevelBelow
          ? `Freezing level drops to ${Math.round(day.freezingMin!)} m, below the summit.`
          : `Summit temperature drops to ${Math.round(day.tempMin)} °C. Expect ice.`,
      );
    }
  }

  if (partySize < 2) warnings.push('Travelling alone: nobody can help or raise the alarm for you.');
  if (route.glacier && partySize < 2) warnings.push('Glacier travel alone is not recommended.');
  if (route.months.length && !route.months.includes(month)) {
    warnings.push('This date is outside the season the source gives for this route.');
  }
  if (alpine && experience === 'beginner') {
    warnings.push('This is a mountaineering route. Go with a qualified guide.');
  } else if (level !== null && level >= 3 && experience === 'intermediate') {
    warnings.push('This grade is a step up. Consider a guide or a more experienced leader.');
  }
  if (!route.verified) warnings.push('Route details are unverified. Confirm them with a current guidebook.');

  let timing: Timing | null = null;
  if (route.hours !== null) {
    const start = toMinutes(startTime);
    const finish = start + route.hours * 60;
    const margin = day ? (toMinutes(day.sunset.slice(11, 16)) - finish) / 60 : null;
    timing = {
      hours: route.hours,
      finish: clock(finish),
      // Turn around at 60% of the round trip, leaving the slower part of the descent in hand.
      turnaround: clock(start + route.hours * 60 * 0.6),
      daylightMargin: margin === null ? null : Math.round(margin * 10) / 10,
    };
    if (margin !== null && margin < 0) warnings.push('The expected finish is after sunset.');
    else if (margin !== null && margin < 2) warnings.push('Less than two hours of spare daylight.');
  }

  return { gear, skills, warnings, timing, day };
}
