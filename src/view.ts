// What the runs widget shows, worked out from the W&B data. No DOM and no
// Minerva API, so it's tested in plain Node.

import type { WandbFetchResult, WandbRun } from './wandb-api';

export interface RunsConfig {
  // The W&B team or user whose runs to show.
  entity: string;
  // One project, or every project when empty.
  project: string;
  refreshSeconds: number;
}

export const DEFAULT_CONFIG: RunsConfig = { entity: '', project: '', refreshSeconds: 60 };
export const REFRESH_CHOICES = [30, 60, 300, 900] as const;
const MIN_REFRESH = 15;
const MAX_RUNS = 25;

// The saved config, made safe to use: a widget's config is saved in the space
// and may have been edited by hand or by an older version.
export function normalizeConfig(raw: unknown): RunsConfig {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const seconds = Number(c.refreshSeconds);
  return {
    entity: text(c.entity),
    project: text(c.project),
    refreshSeconds:
      Number.isFinite(seconds) && seconds > 0
        ? Math.max(MIN_REFRESH, Math.round(seconds))
        : DEFAULT_CONFIG.refreshSeconds,
  };
}

export function isRunning(run: Pick<WandbRun, 'state'>): boolean {
  return run.state.toLowerCase() === 'running';
}

export interface RunsView {
  // Running runs first, then newest first.
  runs: WandbRun[];
  running: number;
  total: number;
}

export function runsView(result: WandbFetchResult, project: string, limit = MAX_RUNS): RunsView {
  const all = project ? result.runs.filter((r) => r.project === project) : result.runs;
  const sorted = [...all].sort(
    (a, b) =>
      Number(isRunning(b)) - Number(isRunning(a)) ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  return {
    runs: sorted.slice(0, limit),
    running: all.filter(isRunning).length,
    total: all.length,
  };
}

export type StateTone = 'running' | 'finished' | 'failed' | 'other';

export function stateTone(state: string): StateTone {
  switch (state.toLowerCase()) {
    case 'running':
      return 'running';
    case 'finished':
      return 'finished';
    case 'failed':
    case 'crashed':
    case 'killed':
      return 'failed';
    default:
      return 'other';
  }
}

export function stateLabel(state: string): string {
  const s = state.trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : 'Unknown';
}

// The tile's subtitle: entity/project, or just the entity.
export function subtitle(config: RunsConfig): string | null {
  if (!config.entity) return null;
  return config.project ? `${config.entity}/${config.project}` : config.entity;
}

export function summaryLine(view: RunsView): string {
  if (view.total === 0) return 'No runs yet';
  return view.running > 0 ? `${view.running} running` : 'Nothing running';
}

export function refreshLabel(seconds: number): string {
  return seconds < 60 ? `${seconds} seconds` : seconds === 60 ? '1 minute' : `${seconds / 60} minutes`;
}
