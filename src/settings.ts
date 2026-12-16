// The extension's settings page: the API key, kept in this device's keychain,
// and the server, for self-hosted W&B.

import { API_KEY_SECRET, HOST_SETTING, loadConnection, minervaFetcher } from './connection';
import { h, message, mount } from './dom';
import { STYLES } from './styles';
import { fetchViewer, WANDB_HOST_DEFAULT } from './wandb-api';

const root = mount(STYLES);

let hasKey = false;
let host = WANDB_HOST_DEFAULT;
let status: { text: string; error?: boolean } | null = null;
let replacingKey = false;

async function load() {
  const conn = await loadConnection();
  hasKey = !!conn.apiKey;
  host = conn.host;
  render();
}

function setStatus(text: string, error = false) {
  status = { text, error };
  render();
}

function keySection(): HTMLElement {
  const section = h('div', { class: 'section' }, h('h2', {}, 'API key'));
  if (hasKey && !replacingKey) {
    section.append(
      h('p', {}, 'A key is saved in this device’s keychain.'),
      h(
        'div',
        { class: 'actions', style: 'justify-content: flex-start' },
        h(
          'button',
          {
            onclick: () => {
              replacingKey = true;
              render();
            },
          },
          'Replace',
        ),
        h('button', { onclick: () => void check() }, 'Check'),
        h(
          'button',
          {
            onclick: async () => {
              const ok = await minerva.ui.confirm({
                title: 'Remove the API key?',
                message: 'The W&B widgets on this device stop showing runs.',
                confirmLabel: 'Remove',
              });
              if (!ok) return;
              await minerva.secrets.delete(API_KEY_SECRET);
              hasKey = false;
              status = null;
              render();
            },
          },
          'Remove',
        ),
      ),
    );
    return section;
  }
  const input = h('input', {
    type: 'password',
    name: 'api-key',
    placeholder: 'Paste your key from wandb.ai/authorize',
    autocomplete: 'off',
    required: true,
  });
  const save = async (event: Event) => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    await minerva.secrets.set(API_KEY_SECRET, key);
    hasKey = true;
    replacingKey = false;
    await check();
  };
  section.append(
    h(
      'form',
      { onsubmit: (e) => void save(e) },
      input,
      h(
        'div',
        { class: 'actions', style: 'justify-content: flex-start' },
        h('button', { type: 'submit', class: 'primary' }, 'Save'),
        replacingKey
          ? h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  replacingKey = false;
                  render();
                },
              },
              'Cancel',
            )
          : null,
      ),
    ),
  );
  return section;
}

function serverSection(): HTMLElement {
  const input = h('input', {
    type: 'url',
    name: 'host',
    value: host,
    placeholder: WANDB_HOST_DEFAULT,
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const save = async (event: Event) => {
    event.preventDefault();
    let origin: string;
    try {
      origin = new URL(input.value.trim() || WANDB_HOST_DEFAULT).origin;
    } catch {
      setStatus('Enter the server’s address, like https://wandb.example.com.', true);
      return;
    }
    if (origin !== WANDB_HOST_DEFAULT && !(await minerva.net.requestOrigin(origin))) {
      setStatus(`The extension can’t connect to ${new URL(origin).host}.`, true);
      return;
    }
    await minerva.storage.device.set(HOST_SETTING, origin);
    host = origin;
    setStatus(`Using ${new URL(origin).host}.`);
  };
  return h(
    'div',
    { class: 'section' },
    h('h2', {}, 'Server'),
    h(
      'form',
      { onsubmit: (e) => void save(e) },
      input,
      h(
        'div',
        { class: 'actions', style: 'justify-content: flex-start' },
        h('button', { type: 'submit' }, 'Save'),
      ),
    ),
  );
}

async function check() {
  setStatus('Checking…');
  try {
    const conn = await loadConnection();
    if (!conn.apiKey) return setStatus('No key is saved.', true);
    const viewer = await fetchViewer({ apiKey: conn.apiKey, host: conn.host }, minervaFetcher);
    setStatus(viewer.username ? `Signed in as ${viewer.username}.` : 'The key works.');
  } catch (err) {
    setStatus(`The key didn’t work. ${message(err)}`, true);
  }
}

function render() {
  root.replaceChildren(
    keySection(),
    serverSection(),
    status ? h('div', { class: status.error ? 'error' : 'status', role: 'status' }, status.text) : '',
  );
}

void load();
