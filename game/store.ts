import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { chooseAiShot, clampDive, computeShot, decideKeeperDive, keeperTiming } from './ai'
import { MATCH, MIND_GAME, STRIKE_DELAY } from './constants'
import { hoverDive } from './refs'
import { keeperById, KEEPERS, pickAiPair, strikerById } from './players'
import type {
  Aim,
  Career,
  Difficulty,
  Dive,
  Kick,
  MatchPhase,
  MatchRules,
  Mode,
  OnlineState,
  Roles,
  Shot,
  ShotResult,
  Taker,
  Winner,
} from './types'

// power 0 so a bare tap (no drag) cancels instead of firing a default shot.
const ZERO_AIM: Aim = { nx: 0, ny: 0.4, power: 0 }

const EMPTY_CAREER: Career = {
  soloPlayed: 0,
  soloWon: 0,
  customPlayed: 0,
  customWon: 0,
  duels: 0,
  goals: 0,
  saves: 0,
}

const IDLE_ONLINE: OnlineState = {
  status: 'idle',
  roomCode: null,
  error: null,
  oppName: '',
  oppDiveReady: false,
  myRematch: false,
  oppRematch: false,
  oppLeft: false,
}

/** Persisted custom-mode rule choices (turned into MatchRules at kickoff). */
export interface CustomSetup {
  kicks: number
  suddenDeath: boolean
  firstKick: Taker
  roles: Roles
  target: number
  keeperId: string // opponent keeper id, or 'random'
}

interface GameState {
  phase: MatchPhase
  mode: Mode
  difficulty: Difficulty
  soundOn: boolean
  musicOn: boolean

  // squads & venue
  playerStrikerId: string
  playerKeeperId: string
  aiStrikerId: string // the away side — the AI's pick, or P2's in a duel
  aiKeeperId: string
  p2StrikerId: string // duel: Player 2's persisted squad
  p2KeeperId: string
  venueId: string
  opponentId: string // striker id, or 'random'
  kicks: number // kicks per side (3 / 5 / 10)
  custom: CustomSetup
  career: Career
  playerName: string // shown to online opponents
  online: OnlineState

  // match
  rules: MatchRules // active rules, snapshotted by startMatch
  taker: Taker // who is taking the current kick
  round: number // 1-based
  suddenDeath: boolean
  playerGoals: number
  aiGoals: number
  playerKicks: number
  aiKicks: number
  history: Kick[]
  winner: Winner | null
  lastResult: ShotResult | null
  lastCallTight: boolean // the goal-line call was millimeters either way
  replaying: boolean // slow-mo broadcast replay is on screen

  // live kick data (consumed by the scene)
  aim: Aim
  shot: Shot | null
  dive: Dive | null
  touchAt: number | null // when the keeper got a hand to the live shot
  pendingDive: { x: number; y: number } | null // duel: the defender's secret pick
  aiShade: number // AI keeper's visible pre-kick half-step (vs-AI kicks only)

  // setup
  setDifficulty: (d: Difficulty) => void
  setStriker: (id: string) => void
  setKeeper: (id: string) => void
  setP2Striker: (id: string) => void
  setP2Keeper: (id: string) => void
  setVenue: (id: string) => void
  setOpponent: (id: string) => void
  setKicks: (n: number) => void
  setCustom: (patch: Partial<CustomSetup>) => void
  toggleSound: () => void
  toggleMusic: () => void
  startMatch: (mode: Mode) => void
  toMenu: () => void

  // player shooting
  beginAim: () => void
  updateAim: (aim: Aim) => void
  cancelAim: () => void
  fireShot: () => void

  // player keeping
  commitDive: (x: number, y: number) => void
  aiShoot: () => void // triggered by the match controller after a windup
  keeperTouch: () => void // the keeper deflected the live shot

  // duel/online dive pick (secret, before the shooter takes over)
  pickDive: (x: number, y: number) => void
  confirmDivePick: () => void

  // resolution / flow
  resolveKick: (result: ShotResult, tight?: boolean) => void
  setReplaying: (on: boolean) => void
  nextKick: () => void

  // online 1v1 (driven by game/net/online.ts)
  setPlayerName: (name: string) => void
  patchOnline: (patch: Partial<OnlineState>) => void
  startOnlineMatch: (m: {
    youShootFirst: boolean
    kicks: number
    oppName: string
    oppStrikerId: string
    oppKeeperId: string
  }) => void
  receiveRemoteShot: (shot: Pick<Shot, 'target' | 'velocity' | 'spin' | 'power'>) => void
  receiveRemoteDive: (x: number, y: number) => void
  resolveRemoteKick: (result: ShotResult, tight?: boolean) => void
  winByWalkover: () => void
}

const isFlight = (p: MatchPhase) => p === 'shoot-flight' || p === 'keep-flight'

/** The AI keeper's pre-kick shade: none, or a visible half-step either way. */
const rollShade = () =>
  Math.random() < MIND_GAME.shadeChance
    ? (Math.random() < 0.5 ? -1 : 1) * MIND_GAME.shadeX
    : 0

const DEFAULT_RULES: MatchRules = {
  kicks: MATCH.kicksPerSide,
  suddenDeath: true,
  firstKick: 'player',
  roles: 'both',
  target: 3,
}

/** Decide whether the match is already over given the current tallies. */
function evaluateWinner(s: {
  playerGoals: number
  aiGoals: number
  playerKicks: number
  aiKicks: number
  suddenDeath: boolean
  rules: MatchRules
}): Winner | null {
  const { playerGoals, aiGoals, playerKicks, aiKicks, suddenDeath, rules } = s
  const K = rules.kicks

  // Shooting drill: score at least `target` of K. Ends the moment it's decided.
  if (rules.roles === 'shoot') {
    if (playerGoals >= rules.target) return 'player'
    if (playerGoals + Math.max(0, K - playerKicks) < rules.target) return 'ai'
    return null
  }

  // Keeping drill: stop (save or force wide) at least `target` of K.
  if (rules.roles === 'keep') {
    const stops = aiKicks - aiGoals
    if (stops >= rules.target) return 'player'
    if (stops + Math.max(0, K - aiKicks) < rules.target) return 'ai'
    return null
  }

  if (!suddenDeath) {
    const remP = Math.max(0, K - playerKicks)
    const remA = Math.max(0, K - aiKicks)
    if (playerGoals > aiGoals + remA) return 'player'
    if (aiGoals > playerGoals + remP) return 'ai'
    if (playerKicks >= K && aiKicks >= K) {
      if (playerGoals !== aiGoals) return playerGoals > aiGoals ? 'player' : 'ai'
      if (!rules.suddenDeath) return 'draw' // ties stand when sudden death is off
    }
    return null
  }

  // Sudden death: decide only once both sides have taken an equal number.
  if (playerKicks === aiKicks && playerGoals !== aiGoals) {
    return playerGoals > aiGoals ? 'player' : 'ai'
  }
  return null
}

/**
 * Is the upcoming/current kick decisive — could scoring or missing it end the
 * match right here? Used for pressure (composure) and the HUD tag.
 */
export function kickIsDecisive(s: GameState): boolean {
  const after = (scored: boolean) => {
    const t = s.taker
    return evaluateWinner({
      playerGoals: s.playerGoals + (t === 'player' && scored ? 1 : 0),
      aiGoals: s.aiGoals + (t === 'ai' && scored ? 1 : 0),
      playerKicks: s.playerKicks + (t === 'player' ? 1 : 0),
      aiKicks: s.aiKicks + (t === 'ai' ? 1 : 0),
      suddenDeath: s.suddenDeath,
      rules: s.rules,
    })
  }
  return after(true) !== null || after(false) !== null
}

/** Pressure on the current kick, 0..1 — feeds the composure model. */
export function kickPressure(s: GameState): number {
  let p = 0
  if (s.suddenDeath) p += 0.45
  if (kickIsDecisive(s)) p += 0.55
  else if (s.round >= s.rules.kicks - 1) p += 0.15
  return Math.min(1, p)
}

/** Fold a finished match into the lifetime career totals. */
function recordCareer(s: GameState, winner: Winner): Career {
  // Spread over the empty shape so careers persisted by older builds
  // (missing newer fields) can't produce NaN tallies.
  const c = { ...EMPTY_CAREER, ...s.career }
  if (s.mode === 'duel' || s.mode === 'online') {
    c.duels += 1
    return c
  }
  // Solo/custom: tally your goals and your saves from the kick history.
  c.goals += s.history.filter((k) => k.taker === 'player' && k.result === 'goal').length
  c.saves += s.history.filter((k) => k.taker === 'ai' && k.result === 'save').length
  if (s.mode === 'solo') {
    c.soloPlayed += 1
    if (winner === 'player') c.soloWon += 1
  } else {
    c.customPlayed += 1
    if (winner === 'player') c.customWon += 1
  }
  return c
}

/** The keeper defending the current kick (the side NOT taking it). */
export function defendingKeeperId(s: Pick<GameState, 'taker' | 'playerKeeperId' | 'aiKeeperId'>) {
  return s.taker === 'player' ? s.aiKeeperId : s.playerKeeperId
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
  phase: 'intro',
  mode: 'solo',
  difficulty: 'normal',
  soundOn: true,
  musicOn: true,

  playerStrikerId: 'messi',
  playerKeeperId: 'martinez',
  aiStrikerId: 'ronaldo',
  aiKeeperId: 'courtois',
  p2StrikerId: 'ronaldo',
  p2KeeperId: 'courtois',
  venueId: 'night',
  opponentId: 'random',
  kicks: MATCH.kicksPerSide,
  custom: {
    kicks: MATCH.kicksPerSide,
    suddenDeath: true,
    firstKick: 'player',
    roles: 'both',
    target: 3,
    keeperId: 'random',
  },
  career: EMPTY_CAREER,
  playerName: 'Player',
  online: IDLE_ONLINE,

  rules: DEFAULT_RULES,
  taker: 'player',
  round: 1,
  suddenDeath: false,
  playerGoals: 0,
  aiGoals: 0,
  playerKicks: 0,
  aiKicks: 0,
  history: [],
  winner: null,
  lastResult: null,
  lastCallTight: false,
  replaying: false,

  aim: ZERO_AIM,
  shot: null,
  dive: null,
  touchAt: null,
  pendingDive: null,
  aiShade: 0,

  setDifficulty: (d) => set({ difficulty: d }),
  setStriker: (id) =>
    set((s) => ({
      playerStrikerId: id,
      // your opponent can't be yourself — kick a clashing pick back to random
      opponentId: s.opponentId === id ? 'random' : s.opponentId,
    })),
  setKeeper: (id) => set({ playerKeeperId: id }),
  setP2Striker: (id) => set({ p2StrikerId: id }),
  setP2Keeper: (id) => set({ p2KeeperId: id }),
  setVenue: (id) => set({ venueId: id }),
  setOpponent: (id) => set({ opponentId: id }),
  setKicks: (n) => set({ kicks: n }),
  setCustom: (patch) =>
    set((s) => {
      const custom = { ...s.custom, ...patch }
      // Keep the drill target reachable whenever kicks shrink.
      custom.target = Math.min(Math.max(1, custom.target), custom.kicks)
      return { custom }
    }),
  toggleSound: () => set((s) => ({ soundOn: !s.soundOn })),
  toggleMusic: () => set((s) => ({ musicOn: !s.musicOn })),
  toMenu: () => set({ phase: 'intro', shot: null, dive: null, touchAt: null, pendingDive: null }),

  startMatch: (mode) => {
    const s = get()
    const ai = pickAiPair(s.playerStrikerId, s.playerKeeperId)

    let rules: MatchRules
    let aiStrikerId: string
    let aiKeeperId: string
    if (mode === 'duel') {
      rules = { kicks: s.kicks, suddenDeath: true, firstKick: 'player', roles: 'both', target: 0 }
      aiStrikerId = s.p2StrikerId
      aiKeeperId = s.p2KeeperId
    } else if (mode === 'custom') {
      const c = s.custom
      rules = {
        kicks: c.kicks,
        suddenDeath: c.roles === 'both' ? c.suddenDeath : false,
        firstKick: c.roles === 'keep' ? 'ai' : c.roles === 'shoot' ? 'player' : c.firstKick,
        roles: c.roles,
        target: Math.min(Math.max(1, c.target), c.kicks),
      }
      aiStrikerId = s.opponentId !== 'random' ? s.opponentId : ai.strikerId
      aiKeeperId =
        c.keeperId !== 'random' && KEEPERS.some((k) => k.id === c.keeperId)
          ? c.keeperId
          : ai.keeperId
    } else {
      rules = { kicks: s.kicks, suddenDeath: true, firstKick: 'player', roles: 'both', target: 0 }
      aiStrikerId = s.opponentId !== 'random' ? s.opponentId : ai.strikerId
      aiKeeperId = ai.keeperId
    }

    const taker = rules.firstKick
    const phase: MatchPhase =
      mode === 'duel' ? 'dive-pick' : taker === 'player' ? 'shoot-ready' : 'keep-ready'

    set({
      phase,
      mode,
      rules,
      aiStrikerId,
      aiKeeperId,
      taker,
      aiShade: mode !== 'duel' && taker === 'player' ? rollShade() : 0,
      round: 1,
      suddenDeath: false,
      playerGoals: 0,
      aiGoals: 0,
      playerKicks: 0,
      aiKicks: 0,
      history: [],
      winner: null,
      lastResult: null,
      aim: ZERO_AIM,
      shot: null,
      dive: null,
      touchAt: null,
      pendingDive: null,
    })
  },

  beginAim: () => {
    const s = get()
    if (s.phase !== 'shoot-ready') return
    // Online: the kick waits until the opponent's keeper has committed.
    if (s.mode === 'online' && !s.online.oppDiveReady) return
    set({ phase: 'shoot-aiming', aim: ZERO_AIM })
  },

  updateAim: (aim) => {
    if (get().phase !== 'shoot-aiming') return
    set({ aim })
  },

  cancelAim: () => {
    if (get().phase !== 'shoot-aiming') return
    set({ phase: 'shoot-ready', aim: ZERO_AIM })
  },

  fireShot: () => {
    const s = get()
    if (s.phase !== 'shoot-aiming') return
    // Whoever is taking strikes: P1, or P2 in a duel.
    const striker = strikerById(s.taker === 'ai' ? s.aiStrikerId : s.playerStrikerId)
    const shot = computeShot(s.aim, striker, kickPressure(s))
    // The ball leaves the boot after the run-up/kick windup.
    shot.startedAt = performance.now() / 1000 + STRIKE_DELAY
    const keeper = keeperById(defendingKeeperId(s))
    // Online: the opponent's dive is revealed by the server only after the
    // shot is away — receiveRemoteDive fills it in mid-flight.
    if (s.mode === 'online') {
      set({ phase: 'shoot-flight', shot, touchAt: null, dive: null, pendingDive: null })
      return
    }
    // Duel: the defender committed their spot before the shooter took over.
    const d =
      s.mode === 'duel' && s.pendingDive
        ? s.pendingDive
        : decideKeeperDive(shot.target, keeper, s.difficulty, s.aiShade)
    set({
      phase: 'shoot-flight',
      shot,
      touchAt: null,
      dive: { x: d.x, y: d.y, at: shot.startedAt + keeperTiming(keeper).reactionDelay },
      pendingDive: null,
    })
  },

  commitDive: (x, y) => {
    const s = get()
    // Online dives are pre-committed via the dive-pick phase, never live.
    if (s.mode === 'online') return
    if ((s.phase !== 'keep-ready' && s.phase !== 'keep-flight') || s.dive) return
    set({ dive: { x, y, at: performance.now() / 1000 } })
  },

  aiShoot: () => {
    const s = get()
    if (s.phase !== 'keep-ready' || s.mode === 'online') return
    const shot = chooseAiShot(
      strikerById(s.aiStrikerId),
      s.difficulty,
      kickPressure(s),
      hoverDive.active ? hoverDive.x : 0,
    )
    shot.startedAt = performance.now() / 1000 + STRIKE_DELAY // run-up before the strike
    set({ phase: 'keep-flight', shot, touchAt: null })
  },

  keeperTouch: () => {
    const s = get()
    if (!isFlight(s.phase) || s.touchAt !== null) return
    set({ touchAt: performance.now() / 1000 })
  },

  pickDive: (x, y) => {
    const s = get()
    if (s.phase !== 'dive-pick') return
    set({ pendingDive: clampDive(keeperById(defendingKeeperId(s)), x, y) })
  },

  confirmDivePick: () => {
    const s = get()
    if (s.phase !== 'dive-pick' || !s.pendingDive) return
    // Duel: hand the device to the shooter. Online: wait for their shot —
    // pendingDive survives until receiveRemoteShot turns it into the dive.
    set({ phase: s.mode === 'online' ? 'keep-ready' : 'shoot-ready', aim: ZERO_AIM })
  },

  resolveKick: (result, tight = false) => {
    const s = get()
    if (!isFlight(s.phase)) return
    // Online: the shooter's client is authoritative. For the opponent's kicks
    // our local sim is display-only — the real result arrives over the wire.
    if (s.mode === 'online' && s.taker === 'ai') return
    const scored = result === 'goal'
    set({
      phase: 'kick-result',
      lastResult: result,
      lastCallTight: tight,
      history: [...s.history, { taker: s.taker, result }],
      playerGoals: s.playerGoals + (s.taker === 'player' && scored ? 1 : 0),
      aiGoals: s.aiGoals + (s.taker === 'ai' && scored ? 1 : 0),
      playerKicks: s.playerKicks + (s.taker === 'player' ? 1 : 0),
      aiKicks: s.aiKicks + (s.taker === 'ai' ? 1 : 0),
    })
  },

  setReplaying: (on) => {
    if (get().replaying !== on) set({ replaying: on })
  },

  nextKick: () => {
    const s = get()
    if (s.phase !== 'kick-result') return

    const winner = evaluateWinner(s)
    if (winner) {
      set({ phase: 'match-over', winner, career: recordCareer(s, winner), replaying: false })
      return
    }

    const clear = {
      shot: null,
      dive: null,
      touchAt: null,
      pendingDive: null,
      aim: ZERO_AIM,
      replaying: false,
      lastCallTight: false,
      // Each kick needs a fresh keeper commitment from the opponent.
      online: { ...s.online, oppDiveReady: false },
    }

    // Drills: the same side just keeps taking kicks.
    if (s.rules.roles === 'shoot') {
      set({ phase: 'shoot-ready', taker: 'player', round: s.playerKicks + 1, aiShade: rollShade(), ...clear })
      return
    }
    if (s.rules.roles === 'keep') {
      set({ phase: 'keep-ready', taker: 'ai', round: s.aiKicks + 1, aiShade: 0, ...clear })
      return
    }

    const phaseFor = (taker: Taker): MatchPhase => {
      if (s.mode === 'duel') return 'dive-pick' // defender picks first, every kick
      if (s.mode === 'online') return taker === 'player' ? 'shoot-ready' : 'dive-pick'
      return taker === 'player' ? 'shoot-ready' : 'keep-ready'
    }

    const shadeFor = (taker: Taker) =>
      s.mode !== 'duel' && s.mode !== 'online' && taker === 'player' ? rollShade() : 0

    if (s.taker === s.rules.firstKick) {
      // Second half of the round: the other side takes.
      const taker: Taker = s.taker === 'player' ? 'ai' : 'player'
      set({ phase: phaseFor(taker), taker, aiShade: shadeFor(taker), ...clear })
    } else {
      // Round complete — advance; enter sudden death once regulation is tied out.
      const round = s.round + 1
      set({
        phase: phaseFor(s.rules.firstKick),
        taker: s.rules.firstKick,
        round,
        suddenDeath: s.suddenDeath || (s.rules.suddenDeath && round > s.rules.kicks),
        aiShade: shadeFor(s.rules.firstKick),
        ...clear,
      })
    }
  },

  setPlayerName: (name) => set({ playerName: name.slice(0, 16) }),

  patchOnline: (patch) => set((s) => ({ online: { ...s.online, ...patch } })),

  startOnlineMatch: ({ youShootFirst, kicks, oppName, oppStrikerId, oppKeeperId }) => {
    const firstKick: Taker = youShootFirst ? 'player' : 'ai'
    set((s) => ({
      phase: youShootFirst ? 'shoot-ready' : 'dive-pick',
      mode: 'online',
      rules: { kicks, suddenDeath: true, firstKick, roles: 'both', target: 0 },
      aiStrikerId: oppStrikerId,
      aiKeeperId: oppKeeperId,
      taker: firstKick,
      round: 1,
      suddenDeath: false,
      playerGoals: 0,
      aiGoals: 0,
      playerKicks: 0,
      aiKicks: 0,
      history: [],
      winner: null,
      lastResult: null,
      aim: ZERO_AIM,
      shot: null,
      dive: null,
      touchAt: null,
      pendingDive: null,
      aiShade: 0,
      online: {
        ...s.online,
        status: 'idle',
        roomCode: null,
        error: null,
        oppName,
        oppDiveReady: false,
        myRematch: false,
        oppRematch: false,
        oppLeft: false,
      },
    }))
  },

  receiveRemoteShot: (raw) => {
    const s = get()
    if (s.mode !== 'online' || s.taker !== 'ai') return
    if (s.phase !== 'keep-ready' && s.phase !== 'dive-pick') return
    const startedAt = performance.now() / 1000 + STRIKE_DELAY
    const shot: Shot = { ...raw, startedAt }
    const keeper = keeperById(s.playerKeeperId)
    // Your pre-committed spot becomes the live dive, timed off the strike.
    const d = s.pendingDive ?? { x: 0, y: 1 }
    set({
      phase: 'keep-flight',
      shot,
      touchAt: null,
      dive: { x: d.x, y: d.y, at: startedAt + keeperTiming(keeper).reactionDelay },
      pendingDive: null,
    })
  },

  receiveRemoteDive: (x, y) => {
    const s = get()
    if (s.mode !== 'online' || s.taker !== 'player' || !s.shot || s.dive) return
    const keeper = keeperById(s.aiKeeperId)
    const at = Math.max(
      s.shot.startedAt + keeperTiming(keeper).reactionDelay,
      performance.now() / 1000 + 0.05,
    )
    set({ dive: { x, y, at } })
  },

  resolveRemoteKick: (result, tight = false) => {
    const s = get()
    if (s.mode !== 'online' || s.taker !== 'ai' || !isFlight(s.phase)) return
    const scored = result === 'goal'
    set({
      phase: 'kick-result',
      lastResult: result,
      lastCallTight: tight,
      history: [...s.history, { taker: 'ai', result }],
      aiGoals: s.aiGoals + (scored ? 1 : 0),
      aiKicks: s.aiKicks + 1,
    })
  },

  winByWalkover: () => {
    const s = get()
    if (s.mode !== 'online' || s.phase === 'intro' || s.phase === 'match-over') return
    set({
      phase: 'match-over',
      winner: 'player',
      career: recordCareer(s, 'player'),
      online: { ...s.online, oppLeft: true },
    })
  },
    }),
    {
      name: 'penaltyshooter-prefs',
      // Persist only setup choices + career — never live match state.
      partialize: (s) => ({
        playerStrikerId: s.playerStrikerId,
        playerKeeperId: s.playerKeeperId,
        p2StrikerId: s.p2StrikerId,
        p2KeeperId: s.p2KeeperId,
        venueId: s.venueId,
        opponentId: s.opponentId,
        difficulty: s.difficulty,
        kicks: s.kicks,
        custom: s.custom,
        career: s.career,
        playerName: s.playerName,
        soundOn: s.soundOn,
        musicOn: s.musicOn,
      }),
    },
  ),
)
