import { audio } from '../audio'
import { useGame } from '../store'
import type { ShotResult, Vec3 } from '../types'

/**
 * Client for the realtime 1v1 server (server/realtime.mjs) — one lazy
 * WebSocket plus a store subscription that turns local game events into
 * protocol messages:
 *
 *   dive-pick locked  → dive   (held secret server-side)
 *   shot fired        → shot   (forwarded to the keeper)
 *   own kick resolved → result (this client is authoritative for its kicks)
 *
 * Inbound messages land in dedicated store actions, so the game logic never
 * touches the socket.
 */

let ws: WebSocket | null = null
let onOpen: (() => void) | null = null

function wsUrl() {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${proto}://${location.hostname}:3301`
}

function profile() {
  const s = useGame.getState()
  return {
    name: s.playerName.trim() || 'Player',
    strikerId: s.playerStrikerId,
    keeperId: s.playerKeeperId,
  }
}

function send(msg: Record<string, unknown>) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

// The relay forwards the opponent's messages verbatim, so everything that
// feeds the simulation gets clamped to finite, plausible values here — a
// hostile peer must not be able to NaN the physics or teleport the ball.
function clamp(v: unknown, lim: number): number | null {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, n)) : null
}

function vec3(v: unknown, lim: number): Vec3 | null {
  if (!Array.isArray(v)) return null
  const x = clamp(v[0], lim)
  const y = clamp(v[1], lim)
  const z = clamp(v[2], lim)
  return x === null || y === null || z === null ? null : [x, y, z]
}

/* eslint-disable @typescript-eslint/no-explicit-any -- wire messages are untyped JSON */
function handleMessage(msg: any) {
  const g = useGame.getState()
  switch (msg.t) {
    case 'queued':
      g.patchOnline({ status: 'queue', error: null })
      break
    case 'room':
      g.patchOnline({ status: 'hosting', roomCode: String(msg.code), error: null })
      break
    case 'matched':
      // The AudioContext was unlocked by the matchmaking clicks earlier.
      audio.ensure()
      audio.setMuted(!g.soundOn)
      audio.startCrowd()
      g.startOnlineMatch({
        youShootFirst: !!msg.youShootFirst,
        kicks: [3, 5, 10].includes(msg.kicks) ? msg.kicks : 5,
        oppName: String(msg.opponent?.name ?? 'Opponent'),
        oppStrikerId: String(msg.opponent?.strikerId ?? ''),
        oppKeeperId: String(msg.opponent?.keeperId ?? ''),
      })
      break
    case 'dive-ready':
      g.patchOnline({ oppDiveReady: true })
      break
    case 'shot': {
      // Bounds sit above anything the shot model can produce (max launch
      // ~32 m/s, max spin ~48 rad/s) — they only reject forged extremes.
      const target = vec3(msg.shot?.target, 20)
      const velocity = vec3(msg.shot?.velocity, 50)
      const spin = vec3(msg.shot?.spin, 100)
      if (!target || !velocity || !spin) break
      g.receiveRemoteShot({
        target,
        velocity,
        spin,
        power: Math.max(0, clamp(msg.shot?.power, 1) ?? 0.5),
      })
      break
    }
    case 'dive':
      g.receiveRemoteDive(clamp(msg.x, 5) ?? 0, Math.max(0, clamp(msg.y, 4) ?? 1))
      break
    case 'result': {
      const r = msg.result as ShotResult
      if (r === 'goal' || r === 'save' || r === 'miss') g.resolveRemoteKick(r, !!msg.tight)
      break
    }
    case 'rematch-wanted':
      g.patchOnline({ oppRematch: true })
      break
    case 'opp-left': {
      const s = useGame.getState()
      if (s.mode === 'online' && s.phase !== 'intro' && s.phase !== 'match-over') {
        s.winByWalkover()
      } else {
        s.patchOnline({
          oppLeft: true,
          myRematch: false,
          oppRematch: false,
          status: s.phase === 'intro' ? 'error' : s.online.status,
          error: s.phase === 'intro' ? 'The other player left.' : s.online.error,
        })
      }
      break
    }
    case 'error':
      g.patchOnline({ status: 'error', error: String(msg.message ?? 'Something went wrong.') })
      break
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function connect(action: () => void) {
  if (ws?.readyState === WebSocket.OPEN) {
    action()
    return
  }
  onOpen = action
  if (ws?.readyState === WebSocket.CONNECTING) return

  useGame.getState().patchOnline({ status: 'connecting', error: null })
  let socket: WebSocket
  try {
    socket = new WebSocket(wsUrl())
  } catch {
    useGame
      .getState()
      .patchOnline({ status: 'error', error: 'Could not reach the match server.' })
    return
  }
  ws = socket
  socket.onopen = () => {
    onOpen?.()
    onOpen = null
  }
  socket.onmessage = (e) => {
    try {
      handleMessage(JSON.parse(String(e.data)))
    } catch {
      // malformed frame — ignore
    }
  }
  socket.onerror = () => {
    useGame.getState().patchOnline({
      status: 'error',
      error:
        process.env.NODE_ENV === 'development'
          ? 'Could not reach the match server. Is it running? (npm run server)'
          : 'Could not reach the match server — try again in a moment.',
    })
  }
  socket.onclose = () => {
    ws = null
    const s = useGame.getState()
    if (s.mode === 'online' && s.phase !== 'intro' && s.phase !== 'match-over') {
      // Our own link dropped mid-match — bail out cleanly.
      s.patchOnline({ status: 'error', error: 'Connection to the match server was lost.' })
      s.toMenu()
    }
  }
}

// Translate local game-state transitions into protocol messages. Module-level
// so it wires up exactly once for the app's lifetime.
useGame.subscribe((s, prev) => {
  if (s.mode !== 'online' || s.phase === prev.phase) return

  if (prev.phase === 'dive-pick' && s.phase === 'keep-ready' && s.pendingDive) {
    send({ t: 'dive', x: s.pendingDive.x, y: s.pendingDive.y })
  }
  if (s.phase === 'shoot-flight' && s.taker === 'player' && s.shot) {
    const { target, velocity, spin, power } = s.shot
    send({ t: 'shot', shot: { target, velocity, spin, power } })
  }
  if (s.phase === 'kick-result' && s.taker === 'player' && s.lastResult) {
    send({ t: 'result', result: s.lastResult, tight: s.lastCallTight })
  }
})

export const online = {
  quickMatch() {
    connect(() => {
      useGame.getState().patchOnline({ status: 'queue', error: null, oppLeft: false })
      send({ t: 'queue', profile: profile() })
    })
  },

  createRoom() {
    connect(() => {
      useGame.getState().patchOnline({ error: null, oppLeft: false })
      send({ t: 'create', profile: profile(), kicks: useGame.getState().kicks })
    })
  },

  joinRoom(code: string) {
    connect(() => {
      useGame.getState().patchOnline({ error: null, oppLeft: false })
      send({ t: 'join', code: code.trim().toUpperCase(), profile: profile() })
    })
  },

  requestRematch() {
    useGame.getState().patchOnline({ myRematch: true })
    send({ t: 'rematch' })
  },

  /** Leave the queue, room, or match (the server hands the peer a walkover). */
  leave() {
    send({ t: 'cancel' })
    useGame.getState().patchOnline({
      status: 'idle',
      roomCode: null,
      myRematch: false,
      oppRematch: false,
      oppDiveReady: false,
    })
  },
}
