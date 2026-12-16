// The W&B runs widget: runs for a team or user, running ones first, refreshed
// on an interval while the tile is visible. A run opens in Minerva's browser,
// or in the system browser from its menu.

import { loadConnection, minervaFetcher } from './connection';
import { h, message, mount } from './dom';
import { STYLES } from './styles';
import {
  normalizeConfig,
  REFRESH_CHOICES,
  type RunsConfig,
  type RunsView,
  refreshLabel,
  runsView,
  stateLabel,
  stateTone,
  subtitle,
  summaryLine,
} from './view';
import { fetchRunningRuns, formatRelative, runUrl, webHostFromApiHost } from './wandb-api';

// While there's no API key, check again this often, since the key is saved
// from the settings page, another frame.
const NO_KEY_RECHECK_MS = 5000;

const root = mount(STYLES);

let config: RunsConfig = normalizeConfig(minerva.widget.config());
let visible = true;
let editing = !config.entity;
let hasKey = true;
let loading = false;
let error: string | null = null;
let last: { view: RunsView; webHost: string } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule() {
  clearTimeout(timer);
  if (!visible) return;
  const ms = hasKey ? config.refreshSeconds * 1000 : NO_KEY_RECHECK_MS;
  timer = setTimeout(() => void refresh(), ms);
}

async function refresh() {
  clearTimeout(timer);
  try {
    const conn = await loadConnection();
    hasKey = !!conn.apiKey;
    if (conn.apiKey && config.entity && !editing) {
      loading = true;
      render();
      const result = await fetchRunningRuns(
        { apiKey: conn.apiKey, entity: config.entity, host: conn.host },
        minervaFetcher,
      );
      last = { view: runsView(result, config.project), webHost: webHostFromApiHost(conn.host) };
      error = null;
    }
  } catch (err) {
    error = message(err);
  } finally {
    loading = false;
    render();
    schedule();
  }
}

function render() {
  root.replaceChildren(...(!hasKey ? noKey() : editing ? setupForm() : runsList()));
}

function noKey(): Node[] {
  return [
    h(
      'div',
      { class: 'empty' },
      'Add your W&B API key to see your runs.',
      h('button', { class: 'primary', onclick: () => void minerva.ui.openSettings() }, 'Open settings'),
    ),
  ];
}

function setupForm(): Node[] {
  const entity = h('input', {
    name: 'entity',
    value: config.entity,
    placeholder: 'Team or user name',
    required: true,
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const project = h('input', {
    name: 'project',
    value: config.project,
    placeholder: 'All projects',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const every = h(
    'select',
    { name: 'refresh' },
    ...REFRESH_CHOICES.map((s) =>
      h('option', { value: String(s), selected: s === config.refreshSeconds }, refreshLabel(s)),
    ),
  );
  const save = async (event: Event) => {
    event.preventDefault();
    const next = normalizeConfig({
      entity: entity.value,
      project: project.value,
      refreshSeconds: Number(every.value),
    });
    if (!next.entity) return;
    await minerva.widget.setConfig(next);
    applyConfig(next);
    editing = false;
    last = null;
    void refresh();
  };
  return [
    h(
      'form',
      { onsubmit: (e) => void save(e) },
      h('label', {}, 'Team or user', entity),
      h('label', {}, 'Project', project),
      h('label', {}, 'Refresh every', every),
      h(
        'div',
        { class: 'actions' },
        config.entity
          ? h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  editing = false;
                  render();
                },
              },
              'Cancel',
            )
          : null,
        h('button', { type: 'submit', class: 'primary' }, 'Show runs'),
      ),
    ),
  ];
}

function runsList(): Node[] {
  const bar = h(
    'div',
    { class: 'bar' },
    h('span', { class: 'summary' }, loading && !last ? 'Loading…' : last ? summaryLine(last.view) : ''),
    h(
      'button',
      { class: 'icon', title: 'Refresh', 'aria-label': 'Refresh', onclick: () => void refresh() },
      '↻',
    ),
    h(
      'button',
      {
        class: 'icon',
        title: 'Change',
        'aria-label': 'Change which runs show',
        onclick: () => {
          editing = true;
          render();
        },
      },
      '⋯',
    ),
  );
  const nodes: Node[] = [bar];
  if (error) nodes.push(h('div', { class: 'error' }, `Couldn't load runs. ${error}`));
  if (last) {
    const { view, webHost } = last;
    const showProject = !config.project;
    nodes.push(
      h(
        'ul',
        { class: 'runs' },
        ...view.runs.map((run) => {
          const url = runUrl(webHost, run);
          const open = () => void minerva.ui.openUrl(url);
          const menu = async (event: Event) => {
            event.preventDefault();
            const { clientX: x, clientY: y } = event as MouseEvent;
            const choice = await minerva.ui.menu(
              [
                { id: 'open', label: 'Open' },
                { id: 'browser', label: 'Open in browser' },
              ],
              { x, y },
            );
            if (choice === 'open') open();
            if (choice === 'browser') void minerva.ui.openUrl(url, { external: true });
          };
          return h(
            'li',
            {
              class: 'run',
              tabindex: '0',
              role: 'link',
              title: `${run.displayName}, ${stateLabel(run.state)}`,
              onclick: open,
              onkeydown: (e) => {
                if ((e as KeyboardEvent).key === 'Enter') open();
              },
              oncontextmenu: (e) => void menu(e),
            },
            h('span', { class: `dot ${stateTone(run.state)}`, 'aria-hidden': 'true' }),
            h('span', { class: 'name' }, run.displayName),
            h(
              'span',
              { class: 'meta' },
              [showProject ? run.project : null, formatRelative(run.createdAt)]
                .filter(Boolean)
                .join(', '),
            ),
          );
        }),
      ),
    );
  }
  return nodes;
}

function applyConfig(next: RunsConfig) {
  config = next;
  void minerva.widget.setSubtitle(subtitle(config));
}

minerva.widget.onConfigChange((raw) => {
  applyConfig(normalizeConfig(raw));
  last = null;
  void refresh();
});

minerva.widget.onVisibilityChange((isVisible) => {
  visible = isVisible;
  if (visible) void refresh();
  else clearTimeout(timer);
});

applyConfig(config);
render();
void refresh();
