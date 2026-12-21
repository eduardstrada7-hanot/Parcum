# Parcum

Parcum turns real US parks into a live ARPG activity world. Launch on a glowing Earth, descend into a zoomable United States map of 70+ curated city parks — including Rittenhouse Square — search any US park, then walk it as an explorer with guest check-in, loyalty badges, chat, QR park kits, and Midnight Network privacy.

## Run

```bash
npm install
npm run dev
```

- Client: http://127.0.0.1:5173
- Mesh: http://127.0.0.1:8787

The web build also runs without the server. Seeded parks, simulated explorers, chat, and the ZK simulator stay available offline.

```bash
npm run build
npm run typecheck
npm test
npm run preview
```

## Native apps

```bash
npm run build
npx cap add ios
npx cap add android
npx cap sync
```

See `docs/ARCHITECTURE.md` and `docs/MIDNIGHT_PRIVACY_VISION.md`.

## Stack

React, TypeScript, Vite, Tailwind CSS, PWA, Capacitor, Three.js, Node, Express, WebSockets, Compact contracts.
