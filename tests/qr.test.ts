import { describe, expect, it } from 'vitest';
import { parkNativeUri, parkPath } from '../src/lib/qr.ts';

describe('park deep links', () => {
  it('builds web and native park routes', () => {
    expect(parkPath('central-park')).toBe('/park/central-park');
    expect(parkNativeUri('zilker-park')).toBe('parcum://park/zilker-park');
  });
});
