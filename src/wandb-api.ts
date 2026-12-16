// The W&B GraphQL client: building the request and parsing the answer. No DOM
// and no Minerva API, so it runs in a plain Node test. The widget passes a
// fetcher that goes through Minerva's network proxy, and the tests pass a fake.

export interface HttpResponse {
  ok: boolean;
  status: number;
  statusText: string;
  body: string;
}

export const WANDB_HOST_DEFAULT = 'https://api.wandb.ai';
export const WEB_HOST_DEFAULT = 'https://wandb.ai';

export interface WandbConfig {
  apiKey: string;
  entity: string;
  host: string;
}

export interface WandbRun {
  id: string;
  name: string;
  displayName: string;
  state: string;
  createdAt: string;
  project: string;
  entity: string;
}

export interface WandbProject {
  name: string;
  entity: string;
  runningCount: number;
  lastActiveAt: string | null;
}

export interface WandbFetchResult {
  projects: WandbProject[];
  runs: WandbRun[];
}

// W&B's GraphQL schema calls projects `models` for historical reasons.
// `projects(entityName:…)` exists but returns an empty list — use `models`.
export const RUNS_QUERY = `
  query EntityRecentRuns($entity: String!) {
    models(entityName: $entity, first: 100) {
      edges {
        node {
          name
          entityName
          runs(order: "-created_at", first: 50) {
            edges {
              node {
                id
                name
                displayName
                state
                createdAt
              }
            }
          }
        }
      }
    }
  }
`;

interface GraphQLProjectsResponse {
  data?: {
    models?: {
      edges?: Array<{
        node?: {
          name: string;
          entityName: string;
          runs?: {
            edges?: Array<{
              node?: {
                id: string;
                name: string;
                displayName: string;
                state: string;
                createdAt: string;
              };
            }>;
          };
        };
      }>;
    };
  };
  errors?: Array<{ message: string }>;
}

export function basicAuth(apiKey: string): string {
  // `btoa` exists in Node 16+ as a global, but to keep this file Node-test
  // friendly without polyfills we fall back to Buffer when btoa is absent.
  const raw = `api:${apiKey}`;
  if (typeof btoa === 'function') return `Basic ${btoa(raw)}`;
  return `Basic ${Buffer.from(raw, 'utf8').toString('base64')}`;
}

export function webHostFromApiHost(apiHost: string): string {
  try {
    const u = new URL(apiHost);
    return `${u.protocol}//${u.host.replace(/^api\./, '')}`;
  } catch {
    return WEB_HOST_DEFAULT;
  }
}

export function runUrl(webHost: string, run: WandbRun): string {
  return `${webHost}/${encodeURIComponent(run.entity)}/${encodeURIComponent(run.project)}/runs/${encodeURIComponent(run.name)}`;
}

export function entityUrl(webHost: string, entity: string): string {
  return `${webHost}/${encodeURIComponent(entity)}`;
}

export function projectUrl(
  webHost: string,
  project: Pick<WandbProject, 'name' | 'entity'>,
): string {
  return `${webHost}/${encodeURIComponent(project.entity)}/${encodeURIComponent(project.name)}`;
}

export function formatRelative(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const seconds = Math.max(0, Math.floor((now - t) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Parse + normalise a raw GraphQL response. Exported separately from
// `fetchRunningRuns` so unit tests can exercise it against canned payloads
// without needing a fetcher.
export function parseRunsResponse(json: GraphQLProjectsResponse): WandbFetchResult {
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join('; '));
  }
  const runs: WandbRun[] = [];
  const projects: WandbProject[] = [];
  for (const edge of json.data?.models?.edges ?? []) {
    const project = edge.node;
    if (!project) continue;
    let runningCount = 0;
    let lastActiveAt: string | null = null;
    for (const runEdge of project.runs?.edges ?? []) {
      const r = runEdge.node;
      if (!r) continue;
      if (r.state.toLowerCase() === 'running') runningCount++;
      if (!lastActiveAt || Date.parse(r.createdAt) > Date.parse(lastActiveAt)) {
        lastActiveAt = r.createdAt;
      }
      runs.push({
        id: r.id,
        name: r.name,
        displayName: r.displayName || r.name,
        state: r.state,
        createdAt: r.createdAt,
        project: project.name,
        entity: project.entityName,
      });
    }
    projects.push({
      name: project.name,
      entity: project.entityName,
      runningCount,
      lastActiveAt,
    });
  }
  runs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  projects.sort((a, b) => {
    const at = a.lastActiveAt ? Date.parse(a.lastActiveAt) : 0;
    const bt = b.lastActiveAt ? Date.parse(b.lastActiveAt) : 0;
    if (bt !== at) return bt - at;
    return a.name.localeCompare(b.name);
  });
  return { projects, runs };
}

export type WandbHttpFetcher = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<HttpResponse>;

export async function fetchRunningRuns(
  config: WandbConfig,
  http: WandbHttpFetcher,
): Promise<WandbFetchResult> {
  const url = `${config.host.replace(/\/$/, '')}/graphql`;
  const res = await http(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: basicAuth(config.apiKey),
      'User-Agent': 'minerva-wandb-extension',
    },
    body: JSON.stringify({
      query: RUNS_QUERY,
      variables: { entity: config.entity },
    }),
  });
  if (!res.ok) {
    const detail = res.body.slice(0, 200);
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  return parseRunsResponse(JSON.parse(res.body) as GraphQLProjectsResponse);
}
