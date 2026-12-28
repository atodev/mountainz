import { gradeText, type Data } from './data.ts';
import { loadTrack, MAX_GPX_BYTES, parseGpx, saveTrack } from './gpx.ts';
import { h, link, list } from './dom.ts';
import type { Peak, Route } from './types.ts';
import { renderNotes } from './notesTab.ts';
import { getForecast, type Forecast } from './weather.ts';

export type Tab = 'routes' | 'conditions' | 'history' | 'notes';

const climbNzSearch = (name: string) =>
  `https://climbnz.org.nz/search?search_api_fulltext=${encodeURIComponent(name.split(' / ').at(-1)!)}`;

/** Track details and GPX import, shown for the selected route. */
function trackControls(data: Data, route: Route, refresh: () => void) {
  const osm = data.tracks.get(route.id);
  const gpx = loadTrack(route.id);
  const error = h('p', { class: 'error', role: 'alert' });
  const file = h('input', { type: 'file', accept: '.gpx,application/gpx+xml' });
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      if (chosen.size > MAX_GPX_BYTES) throw new Error('That file is larger than 10 MB.');
      if (!saveTrack(route.id, parseGpx(await chosen.text(), chosen.name))) {
        throw new Error('Could not save the track: browser storage is full or unavailable.');
      }
      refresh();
    } catch (e) {
      error.textContent = (e as Error).message;
      file.value = '';
    }
  });

  return h(
    'div',
    { class: 'track' },
    osm && h('p', {}, h('span', { class: 'swatch osm' }), `OpenStreetMap track, ${osm.km} km one way`),
    gpx &&
      h(
        'p',
        {},
        h('span', { class: 'swatch gpx' }),
        `Your GPX: ${gpx.name} `,
        h('button', { type: 'button', onclick: () => (saveTrack(route.id, null), refresh()) }, 'Remove'),
      ),
    !osm && !gpx && h('p', { class: 'muted' }, 'No mapped track for this route. You can import your own.'),
    h('label', {}, gpx ? 'Replace GPX ' : 'Import GPX ', file),
    error,
    (osm || gpx) && h('p', { class: 'muted' }, 'Lines are indicative only. Do not navigate by them.'),
  );
}

function routeCard(data: Data, peak: Peak, route: Route, selected: boolean, refresh: () => void) {
  const href = `#/peak/${peak.id}/route/${route.id}`;
  const rows: [string, string | null][] = [
    ['Time', route.time],
    ['Hut', route.hut],
    ['Approach', route.approach],
    ['Season', route.months.length ? route.months.map(monthName).join(', ') : null],
  ];
  return h(
    'article',
    {
      class: selected ? 'route selected' : 'route',
      onclick: (e) => {
        // Links and controls inside the card keep their own behaviour.
        if (!selected && !(e.target as Element).closest('a, button, input, label')) location.hash = href;
      },
    },
    h('h3', {}, h('a', { href, 'aria-current': selected ? 'true' : 'false' }, route.name)),
    h('p', { class: 'grade' }, gradeText(route)),
    !route.verified && h('p', { class: 'badge' }, 'Unverified: taken from a search summary, not the source page'),
    h('dl', {}, rows.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v!)])),
    route.hazards.length > 0 && list(route.hazards),
    h('p', { class: 'sources' }, 'Source: ', route.sources.flatMap((url, i) => [i ? ', ' : '', link(url, new URL(url).hostname.replace('www.', ''))])),
    selected && trackControls(data, route, refresh),
    !selected && h('a', { class: 'button', href }, 'Show on map'),
    ' ',
    h('a', { class: 'button', href: `#/plan/${route.id}` }, 'Plan this climb'),
  );
}

const monthName = (m: number) =>
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];

const dayName = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const metres = (v: number | null) => (v === null ? '–' : `${Math.round(v / 50) * 50} m`);

function conditions(peak: Peak, forecast: Forecast) {
  const { current } = forecast;
  const stats: [string, string][] = [
    ['Temperature', `${Math.round(current.temperature)} °C`],
    ['Wind (10 m)', `${Math.round(current.wind)} km/h`],
    ['Gusts', `${Math.round(current.gust)} km/h`],
    ['Precipitation', `${current.precipitation} mm`],
    ['Freezing level', metres(current.freezingLevel)],
    ['Summit', peak.elevation ? `${peak.elevation} m` : '–'],
  ];
  return [
    h('p', { class: 'muted' }, `Model forecast for the summit, not observed conditions. Fetched ${new Date(forecast.fetchedAt).toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' })}. Summit winds can be much stronger than modelled. Temperature and freezing level are modelled separately and can disagree; assume the colder one.`),
    h('dl', { class: 'stats' }, stats.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    h('h3', {}, 'Next 7 days'),
    h(
      'div',
      { class: 'scroll' },
      h(
        'table',
        {},
        h('tr', {}, ['Day', '°C', 'Gust km/h', 'Rain mm', 'Freezing', 'Sun'].map((t) => h('th', {}, t))),
        forecast.days.slice(0, 7).map((d) =>
          h(
            'tr',
            {},
            [
              dayName(d.date),
              `${Math.round(d.tempMin)} to ${Math.round(d.tempMax)}`,
              String(Math.round(d.gustMax)),
              d.precipitation.toFixed(0),
              metres(d.freezingMin),
              `${d.sunrise.slice(11, 16)}–${d.sunset.slice(11, 16)}`,
            ].map((t) => h('td', {}, t)),
          ),
        ),
      ),
    ),
    h('p', { class: 'sources' }, link('https://open-meteo.com/', 'Weather data by Open-Meteo.com'), ' (CC BY 4.0)'),
  ];
}

export function renderPanel(
  el: HTMLElement,
  data: Data,
  peak: Peak,
  tab: Tab,
  routeId: string | null,
  refresh: () => void,
) {
  const curated = data.curated.get(peak.id);
  const body = h('div', { class: 'panel-body' });
  const tabLink = (id: Tab, label: string) =>
    h('a', { href: `#/peak/${peak.id}${id === 'routes' ? '' : `/${id}`}`, class: tab === id ? 'active' : '' }, label);

  el.replaceChildren(
    h('a', { class: 'close', href: '#/', 'aria-label': 'Close' }, '×'),
    h('h2', {}, peak.name),
    h('p', { class: 'muted' }, peak.elevation ? `${peak.elevation} m` : 'Height not recorded'),
    h(
      'nav',
      { class: 'tabs' },
      tabLink('routes', 'Routes'),
      tabLink('conditions', 'Conditions'),
      peak.hasRoutes && tabLink('history', 'History'),
      tabLink('notes', 'Notes'),
    ),
    body,
  );
  el.hidden = false;

  if (tab === 'notes') return renderNotes(body, peak);

  if (tab === 'history') {
    const entry = data.history.get(peak.id);
    if (!entry) {
      body.append(h('p', {}, 'No history has been compiled for this peak yet.'));
      return;
    }
    body.append(
      list(entry.items),
      h('p', { class: 'sources' }, 'Summarised from ', ...entry.sources.map((url) => link(url, 'Wikipedia')), ' (CC BY-SA 4.0).'),
    );
    return;
  }

  if (tab === 'routes') {
    body.append(
      ...(curated?.note ? [h('p', { class: 'note' }, curated.note)] : []),
      ...(curated?.routes.length
        ? curated.routes.map((r) => routeCard(data, peak, r, r.id === routeId, refresh))
        : [h('p', {}, 'No routes are stored for this peak.')]),
      h('p', {}, link(climbNzSearch(peak.name), 'Search ClimbNZ for this peak')),
    );
    el.querySelector('.route.selected')?.scrollIntoView({ block: 'nearest' });
    return;
  }

  const avalanche = h(
    'p',
    {},
    'Check before you go: ',
    link('https://www.avalanche.net.nz/', 'NZ Avalanche Advisory'),
    ' (choose your region) and ',
    link('https://www.metservice.com/mountain', 'MetService mountain forecasts'),
    '.',
  );
  const status = h('div', {}, h('p', {}, 'Loading forecast…'));
  body.append(avalanche, status);

  const load = () =>
    getForecast(peak.lat, peak.lon, peak.elevation).then(
      (forecast) => status.replaceChildren(...conditions(peak, forecast)),
      (error: Error) =>
        status.replaceChildren(
          h('p', { class: 'error' }, `The forecast could not be loaded. ${error.message}`),
          h('button', { onclick: () => void load() }, 'Try again'),
        ),
    );
  void load();
}
