import cors from 'cors';
import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { dedupeDiscoveredParks, parkFromNominatim, nominatimSearchUrl, type NominatimResult } from '../shared/discover';
import { catalogParks, PARKS, registerPark } from '../shared/parks';
import type { ChatMessage, Explorer, Park } from '../shared/types';
import type { FinalizedTransaction } from '../shared/midnightTx';
import { sponsorFinalizedTransaction } from './sponsor';

const PORT = Number(process.env.PORT ?? 8787);
const app = express();
app.use(cors());
app.use(express.json());

const explorers: Explorer[] = PARKS.flatMap((park, parkIndex) =>
  Array.from({ length: 4 }, (_, i) => ({
    id: `live-${park.id}-${i}`,
    name: `${['Willow', 'Reed', 'Sable', 'Juniper'][i]} ${park.city}`,
    archetype: (['Bard', 'Druid', 'Ranger', 'Explorer'] as const)[i],
    bio: `Live park-goer in ${park.name}`,
    avatarHue: (parkIndex * 40 + i * 30) % 360,
    xp: 200 + i * 80,
    badges: ['park-pioneer'],
    parkId: park.id,
    x: 240 + i * 180,
    y: 260 + i * 90,
    privacyShield: i === 0,
    guest: false,
  })),
);

const chat: ChatMessage[] = [
  {
    id: 'boot',
    channel: 'global',
    authorId: 'system',
    authorName: 'Parcum',
    text: 'The live mesh is awake. Parks are listening.',
    kind: 'system',
    ts: Date.now(),
  },
];

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, parks: catalogParks().length, explorers: explorers.length });
});

app.post('/api/midnight/sponsor', async (req, res) => {
  const tx = req.body as FinalizedTransaction;
  if (!tx?.binding || !tx.signature || !tx.disclosed) {
    res.status(400).json({ accepted: false, reason: 'invalid transaction' });
    return;
  }
  const receipt = await sponsorFinalizedTransaction(tx);
  res.status(receipt.accepted ? 200 : 400).json(receipt);
});

app.get('/api/parks', (_req, res) => {
  res.json(catalogParks());
});

const searchCache = new Map<string, { at: number; parks: Park[] }>();
let lastNominatimAt = 0;

app.get('/api/parks/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 3) {
    res.json([]);
    return;
  }
  const key = q.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < 1000 * 60 * 60 * 12) {
    res.json(cached.parks);
    return;
  }
  try {
    const wait = 1100 - (Date.now() - lastNominatimAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastNominatimAt = Date.now();
    const response = await fetch(nominatimSearchUrl(q), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ParcumParkDiscovery/1.0 (https://github.com/eduardstrada7-hanot/Parcum)',
      },
    });
    if (!response.ok) {
      res.status(502).json({ error: 'nominatim unavailable' });
      return;
    }
    const results = (await response.json()) as NominatimResult[];
    const parks = dedupeDiscoveredParks(
      results.map(parkFromNominatim).filter((park): park is Park => Boolean(park)),
      PARKS,
    );
    for (const park of parks) registerPark(park);
    searchCache.set(key, { at: Date.now(), parks });
    res.json(parks);
  } catch {
    res.status(502).json({ error: 'search failed' });
  }
});

app.post('/api/parks/discover', (req, res) => {
  const park = req.body as Park;
  if (!park?.slug || !park.bounds) {
    res.status(400).json({ error: 'invalid park' });
    return;
  }
  const registered = registerPark(park);
  res.json(registered);
});

app.get('/api/explorers', (req, res) => {
  const parkId = typeof req.query.parkId === 'string' ? req.query.parkId : null;
  res.json(parkId ? explorers.filter((item) => item.parkId === parkId) : explorers);
});

app.get('/api/chat', (req, res) => {
  const channel = typeof req.query.channel === 'string' ? req.query.channel : 'global';
  res.json(chat.filter((message) => message.channel === channel).slice(-80));
});

app.post('/api/chat', (req, res) => {
  const message = req.body as ChatMessage;
  if (!message?.text || !message.channel) {
    res.status(400).json({ error: 'invalid message' });
    return;
  }
  chat.push(message);
  broadcast({ type: 'chat', chat: message });
  res.json({ ok: true });
});

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const sockets = new Set<WebSocket>();

function broadcast(payload: unknown) {
  const data = JSON.stringify(payload);
  for (const socket of sockets) {
    if (socket.readyState === socket.OPEN) socket.send(data);
  }
}

wss.on('connection', (socket) => {
  sockets.add(socket);
  socket.send(JSON.stringify({ type: 'presence', explorers }));
  socket.on('message', (raw) => {
    try {
      const data = JSON.parse(String(raw)) as { type?: string; message?: ChatMessage };
      if (data.type === 'chat' && data.message) {
        chat.push(data.message);
        broadcast({ type: 'chat', chat: data.message });
      }
    } catch {
      // ignore
    }
  });
  socket.on('close', () => sockets.delete(socket));
});

setInterval(() => {
  for (const explorer of explorers) {
    explorer.x = Math.min(1560, Math.max(40, explorer.x + (Math.random() - 0.5) * 24));
    explorer.y = Math.min(1160, Math.max(40, explorer.y + (Math.random() - 0.5) * 24));
  }
  broadcast({ type: 'presence', explorers });
}, 1800);

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Parcum mesh listening on http://127.0.0.1:${PORT}`);
});
