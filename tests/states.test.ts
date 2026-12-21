import { describe, expect, it } from 'vitest';
import { resolveStateQuery, shouldIgnoreLaunchLocation, stateByCode } from '../shared/states.ts';

describe('state search', () => {
  it('resolves state names and codes without treating them as Washington DC', () => {
    expect(resolveStateQuery('Pennsylvania')?.code).toBe('PA');
    expect(resolveStateQuery('PA')?.code).toBe('PA');
    expect(resolveStateQuery('Florida')?.code).toBe('FL');
    expect(resolveStateQuery('Texas')?.code).toBe('TX');
    expect(resolveStateQuery('California')?.code).toBe('CA');
    expect(resolveStateQuery('New York')?.code).toBe('NY');
    expect(resolveStateQuery('Ohio')?.code).toBe('OH');
    expect(resolveStateQuery('Washington')?.code).toBe('WA');
    expect(resolveStateQuery('Washington, DC')?.code).toBe('DC');
    expect(resolveStateQuery('Washington')?.lat).not.toBe(stateByCode('DC')?.lat);
  });

  it('keeps a chosen state from being overwritten by the launch location', () => {
    expect(shouldIgnoreLaunchLocation(true)).toBe(true);
    expect(shouldIgnoreLaunchLocation(false)).toBe(false);
  });
});
