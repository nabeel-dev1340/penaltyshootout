/**
 * Realtime match server for online 1v1 — a small WebSocket relay.
 *
 *   node server/realtime.mjs        # listens on ws://0.0.0.0:3301 (WS_PORT)
 *
 * Matchmaking: a quick-match queue (FIFO pairing) plus private rooms joined by
 * a 4-letter code. Gameplay is a turn-based relay that keeps the keeper's dive
 * secret until the shot is away:
 *
 *   keeper  → {t:'dive', x, y}   server holds the coords
 *   server  → shooter {t:'dive-ready'}            (may aim now)
 *   shooter → {t:'shot', shot}   server forwards it to the keeper
 *   server  → shooter {t:'dive', x, y}            (revealed only after firing)
 *   shooter → {t:'result', result}                (shooter is authoritative)
 *
 * Rematch needs both sides to ask; a disconnect hands the peer a walkover.
 */
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.WS_PORT || 3301)
const MAX_ROOMS = Number(process.env.WS_MAX_ROOMS || 1000)
// Comma-separated origins (e.g. "https://game.example.com"). Empty = allow all.
const ALLOWED_ORIGINS = (process.env.WS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

/** @typedef {{ name: string, strikerId: string, keeperId: string }} Profile */

let queue = [] // sockets waiting for a quick match
const rooms = new Map() // code → { host, guest?, kicks, started }
let nextId = 1

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ' // no I/L/O — unambiguous

function makeCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = ''
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[(Math.random() * CODE_ALPHABET.length) | 0]
    }
    if (!rooms.has(code)) return code
  }
  return String(Date.now()).slice(-6)
}

function send(ws, msg) {
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg))
}

function sanitizeProfile(p) {
  return {
    name: String(p?.name ?? 'Player').slice(0, 16) || 'Player',
    strikerId: String(p?.strikerId ?? ''),
    keeperId: String(p?.keeperId ?? ''),
  }
}

/** Pair two sockets into a live match. `first` takes the opening kick. */
function startMatch(first, second, kicks, code) {
  const match = {
    code,
    kicks,
    players: [first, second],
    pendingDive: null, // the keeper's held dive for the current kick
    rematch: new Set(),
  }
  first.match = match
  second.match = match
  for (const [me, opp] of [
    [first, second],
    [second, first],
  ]) {
    send(me, {
      t: 'matched',
      youShootFirst: me === first,
      kicks,
      opponent: opp.profile,
    })
  }
}

function other(ws) {
  const m = ws.match
  if (!m) return null
  return m.players[0] === ws ? m.players[1] : m.players[0]
}

function leaveEverything(ws, notifyPeer = true) {
  queue = queue.filter((q) => q !== ws)
  for (const [code, room] of rooms) {
    if (room.host === ws || room.guest === ws) rooms.delete(code)
  }
  const opp = other(ws)
  if (opp) {
    opp.match = null
    if (notifyPeer) send(opp, { t: 'opp-left' })
  }
  ws.match = null
}

// Every legit message is well under 1 KB; anything bigger is abuse.
const wss = new WebSocketServer({ port: PORT, maxPayload: 2048 })

wss.on('connection', (ws, req) => {
  if (ALLOWED_ORIGINS.length && !ALLOWED_ORIGINS.includes(req.headers.origin)) {
    ws.close(1008, 'origin not allowed')
    return
  }
  ws.id = nextId++
  ws.isAlive = true
  ws.profile = sanitizeProfile(null)
  ws.on('pong', () => {
    ws.isAlive = true
  })

  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(String(raw))
    } catch {
      return
    }

    switch (msg.t) {
      case 'queue': {
        ws.profile = sanitizeProfile(msg.profile)
        leaveEverything(ws, false)
        const peer = queue.shift()
        if (peer && peer.readyState === peer.OPEN) {
          startMatch(peer, ws, 5, null)
        } else {
          queue.push(ws)
          send(ws, { t: 'queued' })
        }
        break
      }

      case 'create': {
        ws.profile = sanitizeProfile(msg.profile)
        leaveEverything(ws, false)
        if (rooms.size >= MAX_ROOMS) {
          send(ws, { t: 'error', message: 'The server is full — try again in a minute.' })
          break
        }
        const code = makeCode()
        const kicks = [3, 5, 10].includes(msg.kicks) ? msg.kicks : 5
        rooms.set(code, { host: ws, kicks })
        send(ws, { t: 'room', code })
        break
      }

      case 'join': {
        ws.profile = sanitizeProfile(msg.profile)
        const code = String(msg.code ?? '').toUpperCase()
        const room = rooms.get(code)
        if (!room || room.host.readyState !== room.host.OPEN) {
          send(ws, { t: 'error', message: 'Room not found — check the code.' })
          break
        }
        leaveEverything(ws, false)
        rooms.delete(code)
        startMatch(room.host, ws, room.kicks, code)
        break
      }

      case 'cancel': {
        leaveEverything(ws, true)
        break
      }

      // ---- in-match relay ------------------------------------------------
      case 'dive': {
        const m = ws.match
        if (!m) break
        m.pendingDive = { x: Number(msg.x) || 0, y: Number(msg.y) || 1 }
        send(other(ws), { t: 'dive-ready' })
        break
      }

      case 'shot': {
        const m = ws.match
        if (!m) break
        send(other(ws), { t: 'shot', shot: msg.shot })
        if (m.pendingDive) {
          send(ws, { t: 'dive', ...m.pendingDive })
          m.pendingDive = null
        }
        break
      }

      case 'result': {
        send(other(ws), { t: 'result', result: msg.result, tight: !!msg.tight })
        break
      }

      case 'rematch': {
        const m = ws.match
        if (!m) break
        m.rematch.add(ws)
        const opp = other(ws)
        if (m.rematch.size === 2) {
          m.rematch.clear()
          m.pendingDive = null
          // Loser of the coin toss last time shoots first now: just swap.
          m.players.reverse()
          startMatch(m.players[0], m.players[1], m.kicks, m.code)
        } else {
          send(opp, { t: 'rematch-wanted' })
        }
        break
      }
    }
  })

  ws.on('close', () => leaveEverything(ws))
  ws.on('error', () => leaveEverything(ws))
})

// Reap dead connections so queues and rooms don't fill with ghosts.
const reaper = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      leaveEverything(ws)
      ws.terminate()
      continue
    }
    ws.isAlive = false
    ws.ping()
  }
}, 30_000)
wss.on('close', () => clearInterval(reaper))

console.log(`[realtime] penalty shootout match server on ws://0.0.0.0:${PORT}`)
