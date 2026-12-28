import { gradeText, type Data } from './data.ts';
import { h, link, list } from './dom.ts';
import type { Peak, Route } from './types.ts';
import { getForecast, type Forecast } from './weather.ts';

export type Tab = 'routes' | 'conditions';

const climbNzSearch = (name: string) =>
  `https://climbnz.org.nz/search?search_api_fulltext=${encodeURIComponent(name.split(' / ').at(-1)!)}`;

function routeCard(route: Route) {
  const rows: [string, string | null][] = [
    ['Time', route.time],
    ['Hut', route.hut],
    ['Approach', route.approach],
    ['Season', route.months.length ? route.months.map(monthName).join(', ') : null],
  ];
  return h(
    'article',
    { class: 'route' },
    h('h3', {}, route.name),
    h('p', { class: 'grade' }, gradeText(route)),
    !route.verified && h('p', { class: 'badge' }, 'Unverified: taken from a search summary, not the source page'),
    h('dl', {}, rows.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v!)])),
    route.hazards.length > 0 && list(route.hazards),
    h('p', { class: 'sources' }, 'Source: ', route.sources.flatMap((url, i) => [i ? ', ' : '', link(url, new URL(url).hostname.replace('www.', ''))])),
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

export function renderPanel(el: HTMLElement, data: Data, peak: Peak, tab: Tab) {
  const curated = data.curated.get(peak.id);
  const body = h('div', { class: 'panel-body' });
  const tabLink = (id: Tab, label: string) =>
    h('a', { href: `#/peak/${peak.id}${id === 'routes' ? '' : '/conditions'}`, class: tab === id ? 'active' : '' }, label);

  el.replaceChildren(
    h('a', { class: 'close', href: '#/', 'aria-label': 'Close' }, '×'),
    h('h2', {}, peak.name),
    h('p', { class: 'muted' }, peak.elevation ? `${peak.elevation} m` : 'Height not recorded'),
    h('nav', { class: 'tabs' }, tabLink('routes', 'Routes'), tabLink('conditions', 'Conditions')),
    body,
  );
  el.hidden = false;

  if (tab === 'routes') {
    body.append(
      ...(curated?.note ? [h('p', { class: 'note' }, curated.note)] : []),
      ...(curated?.routes.length
        ? curated.routes.map(routeCard)
        : [h('p', {}, 'No routes are stored for this peak.')]),
      h('p', {}, link(climbNzSearch(peak.name), 'Search ClimbNZ for this peak')),
    );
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
