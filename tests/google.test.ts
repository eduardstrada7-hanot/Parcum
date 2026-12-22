import { describe, expect, it } from 'vitest';
import { googleConfigured, googleSetupMessage, usernameFromGoogle } from '../server/google.ts';

describe('google auth helpers', () => {
  it('builds a unique username stem and explains missing setup', () => {
    expect(usernameFromGoogle('Eddie.Park@example.com')).toBe('eddiepark');
    expect(usernameFromGoogle('Eddie.Park@example.com', 2)).toBe('eddiepark2');
    expect(googleSetupMessage()).toMatch(/GOOGLE_CLIENT_ID/);
    expect(typeof googleConfigured()).toBe('boolean');
  });
});
