import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../server/auth.ts';

describe('account passwords', () => {
  it('hashes with scrypt and verifies the same password only', () => {
    const { hash, salt } = hashPassword('park-light-22');
    expect(hash).not.toContain('park-light-22');
    expect(verifyPassword('park-light-22', salt, hash)).toBe(true);
    expect(verifyPassword('wrong-password', salt, hash)).toBe(false);
  });
});
