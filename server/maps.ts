import type { Request, Response } from 'express';
import { google3dTilesConfigured } from '../shared/earth';

const TILE_ROOT = 'https://tile.googleapis.com/v1/3dtiles/';

export function mapsConfig() {
  return { google3dTilesEnabled: google3dTilesConfigured(process.env.GOOGLE_MAPS_API_KEY) };
}

function safeTilePath(raw: string): string | null {
  const path = decodeURIComponent(raw).replace(/^\/+/, '');
  if (!path || path.includes('..') || path.includes('\\') || !/^[a-zA-Z0-9._~/-]+$/.test(path)) return null;
  return path;
}

function rewriteTileset(value: unknown): unknown {
  if (typeof value === 'string') {
    if (!value.startsWith(TILE_ROOT)) return value;
    const rest = value.slice(TILE_ROOT.length);
    const [path, query = ''] = rest.split('?');
    const params = new URLSearchParams(query);
    params.delete('key');
    const next = params.toString();
    return `/api/maps/3dtiles/${path}${next ? `?${next}` : ''}`;
  }
  if (Array.isArray(value)) return value.map(rewriteTileset);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteTileset(item)]));
  }
  return value;
}

export async function proxyGoogle3dTiles(req: Request, res: Response): Promise<void> {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim() ?? '';
  if (!google3dTilesConfigured(key)) {
    res.status(503).json({ error: 'Google Photorealistic 3D Tiles needs GOOGLE_MAPS_API_KEY.' });
    return;
  }
  const path = safeTilePath(String(req.params.path ?? req.params[0] ?? ''));
  if (!path) {
    res.status(400).json({ error: 'That tile path is not available.' });
    return;
  }
  const target = new URL(TILE_ROOT + path);
  const incoming = new URLSearchParams(typeof req.url === 'string' && req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '');
  incoming.delete('key');
  for (const [name, value] of incoming) target.searchParams.set(name, value);
  target.searchParams.set('key', key);
  const response = await fetch(target, { headers: { Accept: req.headers.accept ?? '*/*' }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    res.status(response.status).json({ error: 'Google 3D Tiles did not return this tile.' });
    return;
  }
  const type = response.headers.get('content-type') ?? 'application/octet-stream';
  if (type.includes('json') || path.endsWith('.json')) {
    const payload = rewriteTileset(await response.json());
    res.setHeader('Content-Type', 'application/json');
    res.json(payload);
    return;
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.send(bytes);
}
