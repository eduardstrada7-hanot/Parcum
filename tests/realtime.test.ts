import { describe, expect, it } from 'vitest';
import { canReceiveChat, chatRecipients } from '../server/realtime.ts';

describe('realtime chat audience', () => {
  it('keeps direct messages between the two participants', () => {
    expect(chatRecipients('dm:user_a:user_b')).toEqual(['user_a', 'user_b']);
    expect(canReceiveChat('dm:user_a:user_b', 'user_a')).toBe(true);
    expect(canReceiveChat('dm:user_a:user_b', 'user_b')).toBe(true);
    expect(canReceiveChat('dm:user_a:user_b', 'user_c')).toBe(false);
    expect(canReceiveChat('dm:user_a:user_b', null)).toBe(false);
  });

  it('still delivers public park and global chat', () => {
    expect(chatRecipients('global')).toBe('public');
    expect(canReceiveChat('park:rittenhouse-square', null)).toBe(true);
  });
});
