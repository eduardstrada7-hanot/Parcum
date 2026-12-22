export function chatRecipients(channel: string): 'public' | string[] {
  if (!channel.startsWith('dm:')) return 'public';
  const parts = channel.split(':');
  if (parts.length !== 3 || !parts[1] || !parts[2] || parts[1] === parts[2]) return [];
  return [parts[1], parts[2]];
}

export function canReceiveChat(channel: string, userId: string | null): boolean {
  const recipients = chatRecipients(channel);
  if (recipients === 'public') return true;
  return Boolean(userId && recipients.includes(userId));
}
