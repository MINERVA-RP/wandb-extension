import { describe, expect, it } from 'vitest';
import {
  normalizeConfig,
  refreshLabel,
  runsView,
  stateLabel,
  stateTone,
  subtitle,
  summaryLine,
} from '../src/view';
import type { WandbFetchResult, WandbRun } from '../src/wandb-api';

function run(name: string, state: string, createdAt: string, project = 'p1'): WandbRun {
  return { id: name, name, displayName: name, state, createdAt, project, entity: 'team' };
}

const result: WandbFetchResult = {
  projects: [],
  runs: [
    run('old-running', 'running', '2026-12-01T00:00:00Z'),
    run('new-finished', 'finished', '2026-12-10T00:00:00Z'),
    run('newest-crashed', 'crashed', '2026-12-11T00:00:00Z', 'p2'),
    run('new-running', 'running', '2026-12-09T00:00:00Z', 'p2'),
  ],
};

describe('normalizeConfig', () => {
  it('fills in defaults and trims', () => {
    expect(normalizeConfig(undefined)).toEqual({ entity: '', project: '', refreshSeconds: 60 });
    expect(normalizeConfig({ entity: ' team ', project: ' p1', refreshSeconds: 300 })).toEqual({
      entity: 'team',
      project: 'p1',
      refreshSeconds: 300,
    });
  });

  it('keeps the refresh interval sane', () => {
    expect(normalizeConfig({ refreshSeconds: 1 }).refreshSeconds).toBe(15);
    expect(normalizeConfig({ refreshSeconds: 'often' }).refreshSeconds).toBe(60);
    expect(normalizeConfig({ refreshSeconds: -5 }).refreshSeconds).toBe(60);
    expect(normalizeConfig({ entity: 42 }).entity).toBe('');
  });
});

describe('runsView', () => {
  it('puts running runs first, then the newest', () => {
    const view = runsView(result, '');
    expect(view.runs.map((r) => r.name)).toEqual([
      'new-running',
      'old-running',
      'newest-crashed',
      'new-finished',
    ]);
    expect(view.running).toBe(2);
    expect(view.total).toBe(4);
  });

  it('filters to one project and caps the list', () => {
    const view = runsView(result, 'p2', 1);
    expect(view.runs.map((r) => r.name)).toEqual(['new-running']);
    expect(view.total).toBe(2);
    expect(view.running).toBe(1);
  });
});

describe('labels', () => {
  it('maps states to tones and labels', () => {
    expect(stateTone('RUNNING')).toBe('running');
    expect(stateTone('finished')).toBe('finished');
    expect(stateTone('killed')).toBe('failed');
    expect(stateTone('pending')).toBe('other');
    expect(stateLabel('crashed')).toBe('Crashed');
    expect(stateLabel('')).toBe('Unknown');
  });

  it('builds the subtitle and summary', () => {
    expect(subtitle(normalizeConfig({}))).toBeNull();
    expect(subtitle(normalizeConfig({ entity: 'team' }))).toBe('team');
    expect(subtitle(normalizeConfig({ entity: 'team', project: 'p1' }))).toBe('team/p1');
    expect(summaryLine(runsView(result, ''))).toBe('2 running');
    expect(summaryLine(runsView(result, 'none'))).toBe('No runs yet');
    expect(summaryLine(runsView({ projects: [], runs: [result.runs[1]] }, ''))).toBe(
      'Nothing running',
    );
    expect(refreshLabel(30)).toBe('30 seconds');
    expect(refreshLabel(60)).toBe('1 minute');
    expect(refreshLabel(900)).toBe('15 minutes');
  });
});
