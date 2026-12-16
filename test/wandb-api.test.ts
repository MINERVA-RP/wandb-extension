import { describe, expect, it, vi } from 'vitest';
import {
  basicAuth,
  entityUrl,
  fetchRunningRuns,
  fetchViewer,
  formatRelative,
  parseRunsResponse,
  parseViewerResponse,
  projectUrl,
  runUrl,
  type WandbHttpFetcher,
  webHostFromApiHost,
} from '../src/wandb-api';

describe('webHostFromApiHost', () => {
  it('strips the `api.` subdomain', () => {
    expect(webHostFromApiHost('https://api.wandb.ai')).toBe('https://wandb.ai');
  });

  it('preserves custom hosts that have no `api.` prefix', () => {
    expect(webHostFromApiHost('https://wandb.acme.corp')).toBe('https://wandb.acme.corp');
  });

  it('falls back to the public web host when the URL is malformed', () => {
    expect(webHostFromApiHost('not a url')).toBe('https://wandb.ai');
  });
});

describe('URL builders', () => {
  it('builds entity URLs with encoding', () => {
    expect(entityUrl('https://wandb.ai', 'my team')).toBe('https://wandb.ai/my%20team');
  });

  it('builds project URLs', () => {
    expect(projectUrl('https://wandb.ai', { name: 'p', entity: 'e' })).toBe('https://wandb.ai/e/p');
  });

  it('builds run URLs', () => {
    expect(
      runUrl('https://wandb.ai', {
        id: 'id-1',
        name: 'run-name',
        displayName: 'pretty',
        state: 'running',
        createdAt: '',
        project: 'p',
        entity: 'e',
      }),
    ).toBe('https://wandb.ai/e/p/runs/run-name');
  });
});

describe('basicAuth', () => {
  it('emits the api: prefix base64-encoded', () => {
    expect(basicAuth('topsecret')).toBe(`Basic ${Buffer.from('api:topsecret').toString('base64')}`);
  });
});

describe('formatRelative', () => {
  const NOW = Date.parse('2024-01-01T00:01:00Z');
  it('returns seconds for very recent timestamps', () => {
    expect(formatRelative('2024-01-01T00:00:30Z', NOW)).toBe('30s ago');
  });
  it('returns minutes for timestamps under an hour', () => {
    expect(formatRelative('2024-01-01T00:00:00Z', NOW)).toBe('1m ago');
  });
  it('returns "" for unparseable input', () => {
    expect(formatRelative('not a date', NOW)).toBe('');
  });
});

describe('parseRunsResponse', () => {
  it('flattens projects and runs and sorts projects by last activity', () => {
    const result = parseRunsResponse({
      data: {
        models: {
          edges: [
            {
              node: {
                name: 'stale',
                entityName: 'e',
                runs: {
                  edges: [
                    {
                      node: {
                        id: 'r1',
                        name: 'r1',
                        displayName: '',
                        state: 'finished',
                        createdAt: '2024-01-01T00:00:00Z',
                      },
                    },
                  ],
                },
              },
            },
            {
              node: {
                name: 'recent',
                entityName: 'e',
                runs: {
                  edges: [
                    {
                      node: {
                        id: 'r4',
                        name: 'r4',
                        displayName: '',
                        state: 'crashed',
                        createdAt: '2024-02-15T00:00:00Z',
                      },
                    },
                  ],
                },
              },
            },
            {
              node: {
                name: 'empty',
                entityName: 'e',
                runs: { edges: [] },
              },
            },
            {
              node: {
                name: 'active',
                entityName: 'e',
                runs: {
                  edges: [
                    {
                      node: {
                        id: 'r3',
                        name: 'r3',
                        displayName: '',
                        state: 'running',
                        createdAt: '2024-03-10T00:00:00Z',
                      },
                    },
                    {
                      node: {
                        id: 'r2',
                        name: 'r2',
                        displayName: 'Run Two',
                        state: 'running',
                        createdAt: '2024-01-02T00:00:00Z',
                      },
                    },
                    {
                      node: {
                        id: 'r5',
                        name: 'r5',
                        displayName: '',
                        state: 'finished',
                        createdAt: '2024-02-20T00:00:00Z',
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
      },
    });

    // Sorted by lastActiveAt desc; projects with no activity sink to the bottom (alpha tiebreak).
    expect(result.projects.map((p) => p.name)).toEqual(['active', 'recent', 'stale', 'empty']);
    // runningCount counts only runs with state === 'running' (case-insensitive).
    expect(result.projects.find((p) => p.name === 'active')?.runningCount).toBe(2);
    expect(result.projects.find((p) => p.name === 'recent')?.runningCount).toBe(0);
    expect(result.projects.find((p) => p.name === 'empty')?.lastActiveAt).toBeNull();
    // lastActiveAt is the createdAt of the project's most-recent run.
    expect(result.projects.find((p) => p.name === 'active')?.lastActiveAt).toBe(
      '2024-03-10T00:00:00Z',
    );
    // Runs sorted newest-first across all projects, regardless of state.
    expect(result.runs.map((r) => r.id)).toEqual(['r3', 'r5', 'r4', 'r2', 'r1']);
    // Falls back to `name` when displayName is empty.
    expect(result.runs.find((r) => r.id === 'r1')?.displayName).toBe('r1');
    expect(result.runs.find((r) => r.id === 'r2')?.displayName).toBe('Run Two');
  });

  it('throws when GraphQL returns errors', () => {
    expect(() =>
      parseRunsResponse({ errors: [{ message: 'unauthorized' }, { message: 'rate limit' }] }),
    ).toThrow(/unauthorized; rate limit/);
  });

  it('handles empty responses gracefully', () => {
    expect(parseRunsResponse({})).toEqual({ projects: [], runs: [] });
  });
});

describe('fetchRunningRuns', () => {
  it('POSTs to /graphql with auth + GraphQL body', async () => {
    const http: WandbHttpFetcher = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      body: JSON.stringify({ data: { models: { edges: [] } } }),
    }));

    await fetchRunningRuns({ apiKey: 'k', entity: 'e', host: 'https://api.wandb.ai' }, http);

    expect(http).toHaveBeenCalledTimes(1);
    const [url, init] = (http as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://api.wandb.ai/graphql');
    expect(init?.method).toBe('POST');
    expect(init?.headers?.Authorization).toMatch(/^Basic /);
    const body = JSON.parse(init?.body ?? '{}');
    expect(body.variables).toEqual({ entity: 'e' });
    expect(body.query).toContain('EntityRecentRuns');
  });

  it('throws on non-OK HTTP responses with status + body excerpt', async () => {
    const http: WandbHttpFetcher = async () => ({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      body: 'invalid api key',
    });

    await expect(
      fetchRunningRuns({ apiKey: 'k', entity: 'e', host: 'https://api.wandb.ai' }, http),
    ).rejects.toThrow(/HTTP 401: invalid api key/);
  });

  it('strips a trailing slash on the host before appending /graphql', async () => {
    const http: WandbHttpFetcher = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      body: '{}',
    }));

    await fetchRunningRuns({ apiKey: 'k', entity: 'e', host: 'https://api.wandb.ai/' }, http);

    expect((http as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe(
      'https://api.wandb.ai/graphql',
    );
  });
});

describe('fetchViewer', () => {
  it('asks who the key belongs to', async () => {
    const http: WandbHttpFetcher = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      body: JSON.stringify({ data: { viewer: { username: 'ada', entity: 'ada-lab' } } }),
    }));
    const viewer = await fetchViewer({ apiKey: 'k', host: 'https://api.wandb.ai' }, http);
    expect(viewer).toEqual({ username: 'ada', entity: 'ada-lab' });
    const body = JSON.parse((http as ReturnType<typeof vi.fn>).mock.calls[0][1]?.body ?? '{}');
    expect(body.query).toContain('viewer');
  });

  it('fails for a key W&B does not recognize', () => {
    expect(() => parseViewerResponse({ data: { viewer: null } })).toThrow(/recognize/);
    expect(() => parseViewerResponse({ errors: [{ message: 'bad' }] })).toThrow('bad');
  });
});
