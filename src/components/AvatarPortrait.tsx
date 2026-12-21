import { avatarSvg } from '../../shared/avatars.ts';

export function AvatarPortrait({ id, size = 40, title }: { id?: string | null; size?: number; title?: string }) {
  return (
    <span
      className="avatar-portrait"
      title={title}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: avatarSvg(id) }}
    />
  );
}
