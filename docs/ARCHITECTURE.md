# Parcum Architecture

Parcum is a cross-platform park activity world: a React + TypeScript + Vite PWA, Capacitor native shells for iOS and Android, a lightweight Node realtime mesh, and Midnight Compact privacy contracts.

## Runtime surfaces

| Surface | Role |
| --- | --- |
| Browser / PWA | Full experience with offline lantern store |
| Capacitor iOS / Android | Same web build, native GPS, haptics, deep links |
| Node mesh (`server/`) | REST + WebSockets for presence and chat |
| Midnight adapter (`src/lib/midnight/`) | Lace wallet + local ZK simulator |

The client always boots from seeded parks and simulated explorers. If `/api/health` answers, the mesh takes over live presence. If the server is absent, the app remains fully interactive.

## Spatial flow

1. **Globe** — Three.js Earth with gold park beacons. Auto-zooms toward North America, or tap to descend.
2. **USA map** — Zoom/pan the national map, cluster city beacons, and search any US park. Curated catalog covers 70+ iconic city parks, including Rittenhouse Square. Queries of 3+ characters also search OpenStreetMap Nominatim (`countrycodes=us`) through `/api/parks/search`, with debounce, cache, and offline fallback.
3. **ARPG park** — Canvas 2.5D world generated from each park’s layout seed: plaza squares, lakefronts, linear promenades, forests, and meadows.

Deep links: `/park/:parkSlug` and `parcum://park/:parkSlug`.

## Walking

- **GPS:** `navigator.geolocation.watchPosition`, with Capacitor Geolocation on native builds. Coordinates map into park bounds and move the avatar.
- **Simulator:** tap-to-walk, on-screen joystick, WASD / arrow keys.

## Social systems

- Guest check-in with a display name
- Explorer profiles, archetypes, XP, badges
- Public and private activities (invite code + optional ZK gate)
- Global chat, per-park chat, 1:1 DMs, kudos, invite cards
- Per-park QR share kit (PNG/SVG + printable flyer) and QR link simulator

## Backend

`server/index.ts` serves:

- `GET /api/health`
- `GET /api/parks`
- `GET /api/explorers`
- `GET/POST /api/chat`
- `WS /ws` for presence ticks and chat fan-out

Vite proxies `/api` and `/ws` to `127.0.0.1:8787`.

## Capacitor / store packaging

```bash
npm install
npm run build
npx cap add ios
npx cap add android
npx cap sync
npx cap open ios      # Xcode → Archive → App Store
npx cap open android  # Android Studio → Generate signed bundle
```

Configure URL schemes:

- iOS: `parcum` in `Info.plist` `CFBundleURLTypes`
- Android: intent filter for `parcum://park/...` and App Links for `https://<host>/park/...`

Bundle id: `network.parcum.app`.

## Midnight contracts

See `contracts/midnight/`:

- `park_presence.compact` — ZK geofence presence + nullifier
- `private_activity_gate.compact` — invite commitment admission
- `reputation_badges.compact` — selective badge disclosure

The TypeScript adapter detects Lace via `window.midnight` (`rdns: io.lace.wallet`) and otherwise runs a transparent simulator that shows private witness vs public ledger fields.
