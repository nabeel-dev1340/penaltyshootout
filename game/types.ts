import type { Difficulty } from './constants'

export type { Difficulty }

export type ShotResult = 'goal' | 'save' | 'miss'
export type Taker = 'player' | 'ai'

/**
 * Game modes.
 *   solo   — the classic shootout vs the AI (you shoot and you keep).
 *   duel   — local 1v1 pass-and-play: the defender secretly commits a dive,
 *            then hands the device to the shooter. `player` is P1, `ai` is P2.
 *   online — 1v1 across devices via the realtime server. `player` is always
 *            the local user; `ai` holds the remote opponent's squad.
 *   custom — vs AI with full rule control, including one-sided drills.
 */
export type Mode = 'solo' | 'duel' | 'online' | 'custom'

/** Connection/matchmaking state for online 1v1. */
export interface OnlineState {
  status: 'idle' | 'connecting' | 'queue' | 'hosting' | 'error'
  roomCode: string | null
  error: string | null
  oppName: string
  oppDiveReady: boolean // their keeper committed; you may shoot
  myRematch: boolean
  oppRematch: boolean
  oppLeft: boolean
}

/** Which halves of each round get played (custom mode drills). */
export type Roles = 'both' | 'shoot' | 'keep'

/** A finished match's outcome. Draws only occur with sudden death off. */
export type Winner = Taker | 'draw'

/** The rule set a match is played under, snapshotted at kickoff. */
export interface MatchRules {
  kicks: number // kicks per side (or total kicks for a drill)
  suddenDeath: boolean // false → a tied regulation ends in a draw
  firstKick: Taker
  roles: Roles
  target: number // drills only: goals to score / shots to stop
}

/** Lifetime totals, persisted across sessions. */
export interface Career {
  soloPlayed: number
  soloWon: number
  customPlayed: number
  customWon: number
  duels: number
  goals: number // penalties you scored vs the AI
  saves: number // saves you made vs the AI
}

/** Team kit (jersey + shorts + socks). */
export interface Kit {
  jersey: string
  shorts: string
  socks: string
}

export type HairStyle = 'short' | 'buzz' | 'crop' | 'curly' | 'long' | 'bun' | 'bald'
export type BeardStyle = 'none' | 'stubble' | 'full'

/** Drives both the SVG headshot and the 3D figure's face/hair/back print. */
export interface Appearance {
  hair: HairStyle
  hairColor: string
  beard: BeardStyle
  number: number
  boots: string
}

/** Outfield penalty-taker ratings, 0–100. */
export interface StrikerStats {
  power: number // raw striking power → launch speed ceiling
  accuracy: number // placement — low accuracy sprays the shot off the aim point
  curve: number // how much bend the shooter can put on the ball
  composure: number // resistance to pressure on decisive / sudden-death kicks
}

/** Goalkeeper ratings, 0–100. */
export interface KeeperStats {
  reflexes: number // dive speed / reaction time
  reach: number // dive envelope (how far they can get)
  positioning: number // how well they read the shot (AI keeper guess quality)
}

export type Foot = 'left' | 'right'

export interface Striker {
  id: string
  name: string
  short: string // surname for compact HUD use
  country: string
  flag: string // emoji
  foot: Foot // strong foot — mirrors the run-up and strike animation
  kit: Kit
  skin: string
  appearance: Appearance
  stats: StrikerStats
}

export interface Keeper {
  id: string
  name: string
  short: string
  country: string
  flag: string
  kit: Kit
  skin: string
  appearance: Appearance
  stats: KeeperStats
}

export type MatchPhase =
  | 'intro' // menu: mode select + per-mode setup
  | 'dive-pick' // duel only: the defender secretly commits a dive spot
  | 'shoot-ready' // a human's kick, awaiting aim (P1, or P2 in a duel)
  | 'shoot-aiming' // dragging to aim
  | 'shoot-flight' // a human's ball in flight vs the committed keeper
  | 'keep-ready' // AI about to shoot, the human keeper may commit a dive
  | 'keep-flight' // AI's ball in flight vs the human keeper
  | 'kick-result' // showing the outcome of a kick
  | 'match-over'

export type Vec3 = [number, number, number]

/** Normalized aim input (from a drag, or chosen by the AI). */
export interface Aim {
  nx: number // -1 left .. 1 right
  ny: number // 0 ground .. 1 top reach
  power: number // 0 .. 1
}

/** A launched shot the ball's RigidBody consumes. */
export interface Shot {
  target: Vec3
  velocity: Vec3
  spin: Vec3
  power: number
  startedAt: number
}

/** A committed keeper dive (world point + when it was committed). */
export interface Dive {
  x: number
  y: number
  at: number
}

export interface Kick {
  taker: Taker
  result: ShotResult
}
