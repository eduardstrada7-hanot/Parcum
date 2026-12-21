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

## Sign in

Anyone can tap **Continue as Guest** and start walking immediately. A permanent account only needs an email, username, and password. Sign-up signs you in right away, with no email confirmation. You can sign back in later with either the email or the username.

**Continue with Google** is optional. To enable it:

1. Create an OAuth client in Google Cloud Console.
2. Add the authorized redirect URI `https://YOUR_APP_HOST/api/auth/google/callback` and, for local runs, `http://127.0.0.1:4173/api/auth/google/callback`.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the environment or app secrets.

If those values are missing, the Google button stays visible and explains how to add them. Guest and email sign-in keep working.

## Stack

React, TypeScript, Vite, Tailwind CSS, PWA, Capacitor, Three.js, Node, Express, WebSockets, Compact contracts.
