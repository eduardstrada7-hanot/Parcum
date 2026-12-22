# Parcum Architecture

Parcum is a cross-platform park activity world: a React + TypeScript + Vite PWA, Capacitor native shells for iOS and Android, a lightweight Node realtime mesh, and Midnight Compact privacy contracts.

## Runtime surfaces

| Surface | Role |
| --- | --- |
| Browser / PWA | Full experience with offline lantern store |
| Capacitor iOS / Android | Same web build, native GPS, haptics, deep links |
| Node mesh (`server/`) | REST + WebSockets for presence and chat, plus the DUST sponsor relayer |
| Midnight adapter (`src/lib/midnight/`) | Device-bound identity, local ZK proofs, sponsored fee handoff |

The client always boots from seeded parks and simulated explorers. If `/api/health` answers, the mesh takes over live presence. If the server is absent, the app remains fully interactive.

## Spatial flow

1. **Globe and map** — MapLibre GL JS with globe projection, Esri satellite or dark topo tiles, and CARTO labels. On launch the app asks for GPS, falls back to `/api/geo/locate`, flies to that city, and loads nearby real parks from `/api/parks/nearby`.
2. **Nearby parks** — OpenStreetMap Overpass results are merged with the curated catalog, deduped, and sorted by distance. Panning the map offers **Search parks in this area**.
3. **ARPG park** — Each park loads real OSM geometry from `/api/parks/:slug/geometry`: boundary, paths, water, greens, trees, and amenities. The avatar follows GPS on those real paths, with a walk simulator and Recenter on Me for remote testing.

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
- `GET /api/parks/search`
- `GET /api/explorers`
- `GET/POST /api/chat`
- `POST /api/midnight/sponsor`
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

## Wallet-free Midnight identity

Everyday park-goers never install Lace, 1AM, or MetaMask. On first open, Parcum silently creates a device-bound Midnight identity with Web Crypto P-256 keys stored in IndexedDB. Optional WebAuthn Passkey backup can lock that identity with Face ID or a platform authenticator.

Private witnesses stay on-device:

- exact GPS coordinates
- full check-in history
- private event invite secrets

## DUST sponsorship

Parcum follows Midnight’s official split:

1. The device proves the Compact circuit locally.
2. The device balances only `tokenKindsToBalance: ['shielded', 'unshielded']`, signs, and binds a `FinalizedTransaction`. The user holds zero NIGHT and zero DUST.
3. `POST /api/midnight/sponsor` verifies the signature and binding, rejects tampered payloads, and attaches a DUST fee offer with `tokenKindsToBalance: ['dust']`.
4. If `MIDNIGHT_SPONSOR_SEED` or `MIDNIGHT_SPONSOR_WALLET` is set, the relayer is ready for a live Midnight.js sponsor wallet. Otherwise it runs in local sponsor mode.
5. If the mesh is offline, the browser still completes a local sponsored receipt so check-ins stay free.

## Midnight contracts

See `contracts/midnight/`:

- `park_presence.compact` — ZK geofence presence + visit stamp
- `private_activity_gate.compact` — invite commitment admission
- `reputation_badges.compact` — selective badge disclosure

The user-facing Privacy Shield speaks in plain language. Developers can expand **Inspect Midnight ZK Proof** to see private witness, disclosed state, and the sponsor receipt.

## Accounts

- `POST /api/auth/guest` starts a guest session with an optional nickname.
- `POST /api/auth/signup` needs email, username, and password, defaults the display name to the username, and signs the user in immediately. No email verification is sent.
- `GET /api/auth/check-username?username=` reports availability. A taken signup returns `suggestions`.
- `POST /api/auth/signin` accepts email or username plus password.
- Google sign-in uses `GET /api/auth/providers`, `POST /api/auth/google` for a Google Identity Services ID token, and `GET /api/auth/google` plus `/api/auth/google/callback` for the OAuth redirect. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. If they are unset, the API returns a setup message instead of failing the rest of the app.
