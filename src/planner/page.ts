import { findRoute, gradeText, type Data } from '../data.ts';
import { h, link, list } from '../dom.ts';
import { getForecast } from '../weather.ts';
import { buildPlan, type Experience, type Plan } from './rules.ts';
import { loadPlans, removePlan, savePlan, type SavedPlan } from './store.ts';

/** Today's date in New Zealand as YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(new Date());

const field = (label: string, control: HTMLElement) => h('label', {}, h('span', {}, label), control);

export function renderPlanner(el: HTMLElement, data: Data, routeId: string | null, savedId: string | null) {
  el.hidden = false;
  const saved = loadPlans().find((p) => p.id === savedId) ?? null;
  const found = findRoute(data, saved?.routeId ?? routeId ?? '');

  const header = [h('a', { class: 'close', href: '#/', 'aria-label': 'Close' }, '×'), h('h2', {}, 'Climb planner')];
  if (!found) {
    el.replaceChildren(
      ...header,
      h('p', {}, 'Choose a route from a mountain on the map (orange dots have routes), or pick one here.'),
      routePicker(data, ''),
      savedList(data, () => renderPlanner(el, data, routeId, savedId)),
    );
    return;
  }
  const { peak, route } = found;
  const id = saved?.id ?? crypto.randomUUID();

  const date = h('input', { type: 'date', name: 'date', min: today(), required: true });
  date.value = saved?.date ?? today();
  const party = h('input', { type: 'number', name: 'party', min: '1', max: '20', required: true });
  party.value = String(saved?.partySize ?? 2);
  const experience = h('select', { name: 'experience' }, (['beginner', 'intermediate', 'experienced'] as const).map((v) => h('option', { value: v }, v)));
  experience.value = saved?.experience ?? 'intermediate';
  const start = h('input', { type: 'time', name: 'start', required: true });
  start.value = saved?.startTime ?? (route.system === 'walk' ? '07:00' : '03:00');
  const contact = h('input', { type: 'text', name: 'contact', placeholder: 'Name and phone' });
  contact.value = saved?.contact ?? '';
  const members = h('textarea', { name: 'members', rows: '2', placeholder: 'Names and phones of everyone going' });
  members.value = saved?.members ?? '';

  const output = h('div', {});
  const status = h('p', { class: 'muted', role: 'status' });
  const current = (): SavedPlan => ({
    id,
    routeId: route.id,
    date: date.value,
    partySize: Number(party.value),
    experience: experience.value as Experience,
    startTime: start.value,
    contact: contact.value,
    members: members.value,
  });

  let latest = 0;
  const update = async () => {
    const run = ++latest;
    const input = current();
    if (!input.date || !input.startTime || !(input.partySize >= 1)) {
      output.replaceChildren(h('p', { class: 'error' }, 'Enter a date, start time and party size.'));
      return;
    }
    const forecast = await getForecast(peak.lat, peak.lon, peak.elevation).catch(() => null);
    if (run !== latest) return;
    const plan = buildPlan({ ...input, peak, route, forecast });
    output.replaceChildren(...results(plan), intentions(peak.name, route.name, input, plan));
  };

  const form = h(
    'form',
    {
      onchange: () => {
        status.textContent = '';
        void update();
      },
      onsubmit: (e) => {
        e.preventDefault();
        const ok = savePlan(current());
        status.textContent = ok ? 'Saved on this device.' : 'Could not save: browser storage is unavailable.';
        // Point the address at the saved plan so a reload reopens it. This does not re-render.
        if (ok) history.replaceState(null, '', `#/saved/${id}`);
      },
    },
    field('Date', date),
    field('Start time', start),
    field('Party size', party),
    field('Least experienced member', experience),
    field('Emergency contact', contact),
    field('Party members', members),
    h('button', { type: 'submit' }, 'Save plan'),
    h('button', { type: 'button', onclick: () => window.print() }, 'Print intentions sheet'),
    status,
  );

  el.replaceChildren(
    ...header,
    h('h3', {}, `${peak.name}: ${route.name}`),
    h('p', {}, gradeText(route), ' · ', h('a', { href: `#/peak/${peak.id}` }, 'Route details')),
    h('p', { class: 'note' }, 'A planning aid only. It does not replace training, a guide, local advice or your own judgement.'),
    ...(data.curated.get(peak.id)?.note ? [h('p', { class: 'note' }, data.curated.get(peak.id)!.note!)] : []),
    form,
    output,
    savedList(data, () => renderPlanner(el, data, routeId, savedId)),
  );
  void update();
}

function results(plan: Plan) {
  const { timing, warnings, gear, skills } = plan;
  return [
    h('h3', {}, 'Warnings'),
    warnings.length ? h('div', { class: 'warnings' }, list(warnings)) : h('p', {}, 'No warnings from these checks. That does not mean the climb is safe.'),
    h('h3', {}, 'Timing'),
    timing
      ? list([
          `Published time: up to ${timing.hours} hours`,
          `Expected finish: ${timing.finish}`,
          `Turn around by: ${timing.turnaround}, wherever you are`,
          timing.daylightMargin === null ? 'Sunset: no forecast for this date' : `Daylight left at finish: ${timing.daylightMargin} hours`,
        ])
      : h('p', {}, 'The source gives no summit-day time. Get one from a guidebook and set your own turnaround time.'),
    h('h3', {}, 'Gear checklist'),
    h('ul', { class: 'checklist' }, gear.map((g) => h('li', {}, h('label', {}, h('input', { type: 'checkbox' }), g)))),
    h('h3', {}, 'Skills you should have'),
    list(skills),
    h('p', {}, 'Lodge your intentions: ', link('https://www.adventuresmart.nz/', 'AdventureSmart')),
  ];
}

function intentions(peak: string, route: string, p: SavedPlan, plan: Plan) {
  const rows: [string, string][] = [
    ['Mountain', peak],
    ['Route', route],
    ['Date', p.date],
    ['Start time', p.startTime],
    ['Turnaround time', plan.timing?.turnaround ?? '________'],
    ['Expected back', plan.timing?.finish ?? '________'],
    ['Party size', String(p.partySize)],
    ['Party members', p.members || '________'],
    ['Emergency contact', p.contact || '________'],
  ];
  return h(
    'section',
    { id: 'intentions' },
    h('h3', {}, 'Trip intentions'),
    h('table', {}, rows.map(([k, v]) => h('tr', {}, h('th', {}, k), h('td', {}, v)))),
    h('p', {}, 'If we have not been in contact by ________, call 111, ask for Police, and say a climbing party is overdue.'),
  );
}

function routePicker(data: Data, selected: string) {
  const options = [...data.curated.values()].flatMap((entry) =>
    entry.routes.map((r) => h('option', { value: r.id }, `${entry.name}: ${r.name}`)),
  );
  const select = h('select', { onchange: () => (location.hash = `#/plan/${select.value}`) }, h('option', { value: '' }, 'Choose a route…'), options);
  select.value = selected;
  return select;
}

function savedList(data: Data, refresh: () => void) {
  const plans = loadPlans();
  if (!plans.length) return h('div', {});
  return h(
    'section',
    { class: 'saved' },
    h('h3', {}, 'Saved plans'),
    h(
      'ul',
      {},
      plans.map((p) => {
        const found = findRoute(data, p.routeId);
        return h(
          'li',
          {},
          h('a', { href: `#/saved/${p.id}` }, `${p.date}: ${found ? `${found.peak.name}, ${found.route.name}` : 'route no longer listed'}`),
          ' ',
          h('button', { type: 'button', onclick: () => (removePlan(p.id), refresh()) }, 'Delete'),
        );
      }),
    ),
  );
}
