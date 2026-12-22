import QRCode from 'qrcode';

export function parkPath(slug: string): string {
  return `/park/${slug}`;
}

export function parkWebUrl(slug: string, origin = window.location.origin): string {
  return `${origin}${parkPath(slug)}`;
}

export function parkNativeUri(slug: string): string {
  return `parcum://park/${slug}`;
}

export async function parkQrDataUrl(slug: string, origin?: string): Promise<string> {
  return QRCode.toDataURL(parkWebUrl(slug, origin), {
    margin: 1,
    width: 512,
    color: { dark: '#0b1c16', light: '#f4efe4' },
  });
}

export async function parkQrSvg(slug: string, origin?: string): Promise<string> {
  return QRCode.toString(parkWebUrl(slug, origin), {
    type: 'svg',
    margin: 1,
    color: { dark: '#0b1c16', light: '#f4efe4' },
  });
}

export function parseParkTarget(raw: string): string | null {
  const text = raw.trim();
  const native = text.match(/^parcum:\/\/park\/([a-z0-9-]+)/i);
  if (native) return native[1];
  try {
    const url = new URL(text, window.location.origin);
    const match = url.pathname.match(/\/park\/([a-z0-9-]+)/i);
    if (match) return match[1];
  } catch {
    // not a URL
  }
  if (/^[a-z0-9-]+$/i.test(text)) return text.toLowerCase();
  return null;
}
