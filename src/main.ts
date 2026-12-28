import { findRoute, loadData, tracksFor } from './data.ts';
import { h } from './dom.ts';
import { createMap } from './map.ts';
import { renderPanel } from './panel.ts';
import { renderPlanner } from './planner/page.ts';
import { loadPlans } from './planner/store.ts';
import './style.css';

const panel = document.getElementById('panel')!;
const search = document.getElementById('search') as HTMLInputElement;
const results = document.getElementById('results')!;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

async function start() {
  const data = await loadData();
  const peaks = [...data.peaks.values()];
  const map = createMap(document.getElementById('map')!, peaks, (id) => (location.hash = `#/peak/${id}`));

  const route = () => {
    const [, view, id, sub, routeId] = location.hash.split('/');
    panel.classList.toggle('wide', view === 'plan' || view === 'saved');
    // The planner draws the line for its own route.
    const planned =
      view === 'plan' ? id : view === 'saved' ? loadPlans().find((p) => p.id === id)?.routeId : undefined;
    const selected = view === 'peak' && sub === 'route' ? routeId : planned;
    const tracks = selected && findRoute(data, selected) ? tracksFor(data, selected) : [];
    map.showTracks(tracks, panel.classList.contains('wide') ? 520 : 380);
    if (view === 'peak') {
      const peak = data.peaks.get(Number(id));
      if (peak) {
        const tab =
          sub === 'conditions' || sub === 'notes' || (sub === 'history' && peak.hasRoutes) ? sub : 'routes';
        renderPanel(panel, data, peak, tab, sub === 'route' ? routeId : null, route);
        if (!tracks.length) map.focus(peak);
        return;
      }
    }
    if (view === 'plan') return renderPlanner(panel, data, id ?? null, null);
    if (view === 'saved') return renderPlanner(panel, data, null, id);
    panel.hidden = true;
  };
  window.addEventListener('hashchange', route);
  route();

  search.addEventListener('input', () => {
    const q = fold(search.value.trim());
    const matches = q.length < 2 ? [] : peaks.filter((p) => fold(p.name).includes(q)).slice(0, 8);
    results.replaceChildren(
      ...matches.map((p) =>
        h(
          'li',
          {},
          h(
            'a',
            {
              href: `#/peak/${p.id}`,
              onclick: () => {
                results.replaceChildren();
                search.value = '';
              },
            },
            `${p.name} · ${p.elevation ?? '?'} m${p.hasRoutes ? ' · routes' : ''}`,
          ),
        ),
      ),
    );
  });
}

start().catch((error: Error) => {
  panel.hidden = false;
  panel.replaceChildren(h('p', { class: 'error' }, `The app could not start. ${error.message}`));
});
