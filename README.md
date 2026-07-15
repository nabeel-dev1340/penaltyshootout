# ⚽ Penalty Shootout Arena

A physics-driven 3D penalty shootout that runs entirely in the browser — no
assets to download, no backend. Pick a legendary taker and keeper, choose a
venue, and hold your nerve when the kick is decisive.

Built with **Next.js 16**, **React Three Fiber**, **Rapier** physics, and
**Zustand**. Every visual — players, faces, crowd, stadium, ball — is generated
procedurally at runtime (canvas textures, merged geometry, GPU-instanced crowd),
so the whole game ships as code.

## Modes

- **Vs AI** — the classic shootout: take your kicks, then guard the net
  against the machine. Three difficulties, 3/5/10-kick formats, sudden death.
- **Online 1v1** — live multiplayer across devices via the bundled realtime
  server: quick-match against whoever's in the queue, or host a private room
  and send a friend the 4-letter code. Each kick, the keeper secretly commits
  a dive spot (held server-side until the shot is away), then the shooter
  takes a real drag-to-shoot penalty against it. Rematch handshake, walkover
  on disconnect.
- **Local Duel** — the same secret-dive 1v1 as pass-and-play on one device
  (keeper picks, shooter looks away, hand it over).
- **Custom Match** — your rules vs the AI: match length (1/3/5/10), sudden
  death on/off (draws stand when off), who kicks first, and the exact opponent
  striker *and* keeper — or switch format entirely to a **shooting drill**
  ("score at least X of N") or a **keeping drill** ("keep out X of N").

Career totals (wins, goals, saves, 1v1s) persist between visits, alongside
your squad and rule preferences.

## Play

- **Shooting** — drag from anywhere: direction sets placement, distance sets
  power. Harder shots are harder to place; your taker's ratings (power,
  accuracy, curve, composure) shape every kick, and decisive kicks add
  pressure that low-composure players feel.
- **Defending** — point at the goal to aim your dive (a marker tracks your
  pointer), tap/click to commit. Your keeper's reach and reflexes set the
  dive envelope and speed. Keeper contact *parries* the ball — steered wide
  of the posts or tipped over the bar on good saves, but a fingertip touch
  can still spill in.
- **The mind-game** — before your kick the AI keeper may take a visible
  half-step to shade a side: shoot into it and they're ready, go the other
  way and you usually win — unless the shade was an invitation (harder
  difficulties bluff more). When you keep, the AI shooter reads where you're
  shading the line and attacks the open side — so stand off-center to bait
  the corner you're ready to spring into. Keepers take a loaded set-step
  before exploding into the dive, stand big on central shots, and pick
  themselves up off the turf.
- **Setup** — 8 takers and 6 keepers with distinct ratings on FUT-style
  selection cards (gold/silver/bronze overalls, kit-tinted). Takers use their
  real strong foot — lefties like Messi and Haaland take a mirrored run-up.
  3 venues (night final, sunset league, day classic), choosable opponent.
- **Audio** — fully procedural, zero audio files: a sequenced synth anthem on
  the menus, a layered living crowd that surges with every kick, referee
  whistle with real pea-flutter, and full-time win/lose stingers. Separate
  music and SFX toggles.
- **Broadcast presentation** — goals and saves get a slow-motion replay from a
  goal-side rail camera; the back net is a live cloth that bulges and ripples
  when the ball goes in; scorers celebrate with a knee slide; decisive kicks
  play under a heartbeat; mobile gets haptic taps on contact and results.
- **Real rules** — a goal only counts once the *whole* ball crosses the line
  (Law 10), and millimeter decisions get the goal-line-technology treatment
  with a confirmed/no-goal call.

## Develop

```bash
npm install
npm run dev      # http://localhost:3000
npm run server   # realtime 1v1 match server on ws://localhost:3301
```

Online 1v1 needs the match server running; every other mode works without it.

## Production

```bash
npm run build
npm run start    # the app
npm run server   # the match server (WS_PORT to change the port)
```

The app build is static-friendly and self-contained — deploy anywhere that
runs Next.js. The match server is a single-file Node WebSocket relay
(`server/realtime.mjs`); point clients at it with `NEXT_PUBLIC_WS_URL`
(defaults to `ws(s)://<host>:3301`). Put it behind TLS (wss) in production —
browsers block plain `ws:` from an `https:` page.

Match server env:

- `WS_PORT` — listen port (default `3301`)
- `WS_ALLOWED_ORIGINS` — comma-separated origins allowed to connect
  (e.g. `https://yourgame.com`); unset allows all
- `WS_MAX_ROOMS` — cap on simultaneous private rooms (default `1000`)

## Project layout

```
app/          Next.js shell (layout, page, icon, manifest)
server/       realtime.mjs — WebSocket matchmaking + turn relay for online 1v1
game/
  net/          online.ts — client for the realtime server
  players.ts    roster: ratings + appearance that drive simulation & visuals
  venues.ts     the three stadium/atmosphere configs
  ai.ts         shot model (execution error, curve, pressure) + keeper AI
  store.ts      zustand match state: modes, rules, flow (persisted prefs + career)
  scene/        R3F scene: ball physics, actors, stadium, crowd, camera
  hud/          DOM overlay: menus & mode setup, duel handoff, scoreboard, banners
```
