---
name: verify
description: Build, launch, and drive the penalty-shooter game end-to-end to verify changes at the real surface (browser + WebGL).
---

# Verifying penaltyshooter

## Build / lint
```bash
npm run lint        # eslint (react-hooks v6 rules are strict about refs)
npm run build       # next build — also runs TypeScript
```

## Launch
The user usually has their own `next dev` running on **port 3000** — Next 16
refuses a second dev server for the same directory, so check
`curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` first and
drive that one (it hot-reloads your edits). Only if nothing is running:
```bash
npm run dev -- --port 3177   # background it; ready when / returns 200
```
For release checks, `npx next start -p 3311` after `npm run build` works
alongside the user's dev server (the single-dev-server guard is dev-only).
Note: menu headers use CSS `text-transform: uppercase`, and Playwright's
`inner_text` returns the *transformed* text — match case-insensitively.

## Drive (headless browser)
No JS Playwright in the repo; use the Python one at
`/Library/Frameworks/Python.framework/Versions/3.13/bin/python3` with
`playwright.sync_api` (Chromium is cached). WebGL needs:
`chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])`.

Flows worth driving:
- Intro: pick striker/keeper cards (`get_by_role("button", name=re.compile("Kane"))`), difficulty, then "Kick Off".
- Shoot: mouse-drag from ~(w/2, h*0.62) toward a corner; release fires. Drag distance sets power (unit = min(w,h)*0.35 px).
- Defend: wait for "tap where to dive", click a goal-side point. The
  keep-ready window is only ~1 s — poll for it immediately and fast (0.15 s)
  right after your own kick resolves, or you'll miss it and the round stalls
  waiting for a kick that never comes.
- Result banners to assert on: GOAL! / SAVED / MISS / THEY SCORE / YOU SAVE IT! / THEY MISS!  (banner holds ~1.7 s — poll every ~0.35 s).
- A full easy-mode match takes ~2–3 min; budget ~70 loop iterations.

## Gotchas
- SwiftShader screenshots take ~1–2 s each — a frame you capture is that much
  later than the sleep suggests. Anchor timing on the result banner appearing
  (poll `inner_text` for GOAL!/SAVED/MISS) instead of absolute sleeps.
- Console noise from THREE.Clock / rapier init is benign — filter it.
- Turbopack's JSX transform trims the leading space of plain text following
  a `{expr}` — use explicit `{' — '}` style spacing in HUD strings, and check
  rendered `textContent` when adding text next to expressions.
- Menu buttons render CSS-uppercase and Chromium's accessible names reflect
  `text-transform`, so `get_by_role(name=re.compile(...))` needs `re.I`
  (string names are case-insensitive already).
- Online 1v1 tests need `npm run server` (ws://localhost:3301) plus TWO
  browser contexts. Two SwiftShader WebGL pages starve each other — clicks
  hang on the "stable" actionability check and even locator resolution stalls.
  For matchmaking/menu flows launch with `--disable-3d-apis` (menus, netcode,
  and phase prompts are pure DOM; ErrorBoundary swallows the dead canvas). Only
  gameplay checks (shot resolution) need WebGL — keep those single-page, or
  accept long timeouts + `force=True`/`dispatch_event("click")` fallbacks.
- Duel/online flows: the dive-pick overlay is full-screen; the quit ✕ and
  scoreboard sit above it via z-10 on the HUD top bar — don't remove that.
