/**
 * World constants for the penalty arena. Units are meters, matching real
 * penalty-kick dimensions so physics tuning in Phase 2 stays grounded in reality.
 *
 * Coordinate system:
 *   +X = right (from the shooter's view)
 *   +Y = up
 *   +Z = toward the shooter / camera. The goal sits at negative Z.
 */

// Regulation dimensions
export const GOAL_WIDTH = 7.32 // distance between the posts
export const GOAL_HEIGHT = 2.44 // ground to underside of crossbar
export const POST_RADIUS = 0.06
export const BALL_RADIUS = 0.11
export const PENALTY_DISTANCE = 11 // spot to goal line

// Placement along Z
export const GOAL_LINE_Z = -PENALTY_DISTANCE // goal mouth
export const SPOT_Z = 0 // penalty spot (ball origin)
export const NET_DEPTH = 1.8 // how far the net extends behind the goal line

// Derived helpers
export const GOAL_HALF_WIDTH = GOAL_WIDTH / 2
export const BALL_ORIGIN: [number, number, number] = [0, BALL_RADIUS, SPOT_Z]

// How far outside the frame a shot is still "on target" before we call it wide/over.
export const AIM_MARGIN_X = 0.9
export const AIM_MARGIN_Y = 0.6

// Drag-to-aim reach: the furthest the reticle can travel from goal center.
export const MAX_AIM_X = GOAL_HALF_WIDTH + AIM_MARGIN_X
export const MAX_AIM_Y = GOAL_HEIGHT + AIM_MARGIN_Y

// Colors — a floodlit night match: deep dusk sky, saturated pitch under the lights.
export const COLORS = {
  grass: '#2f8a3c',
  grassStripe: '#287933',
  line: '#f4f7f2',
  post: '#f5f5f5',
  net: '#e9eef2',
  ball: '#fbfbfb',
  ballAccent: '#161616',
  sky: '#0a1526',
  fog: '#0c1728',
  // stadium
  standStructure: '#2e3340',
  standFront: '#232732',
  roof: '#191d26',
  seat: '#4a5160',
  adBoard: '#0c0f16',
  concrete: '#565b66',
  floodPole: '#2a2d33',
  floodPanel: '#fff8e0',
  skin: '#e8b58f',
  skinDark: '#c98b62',
  glove: '#1f1f24',
} as const

/** Crowd shirt palettes — home end leans player colors, away end AI colors. */
export const CROWD_PALETTE = {
  home: ['#e63946', '#f1a7ad', '#ffffff', '#c1121f', '#e0e0e0', '#b52a35'],
  away: ['#1d3fb0', '#7d93d8', '#ffffff', '#12277a', '#d6dcf2', '#2f52c9'],
  neutral: ['#d9d9d9', '#8a8f98', '#3a3f4b', '#c8b18a', '#5b6470', '#e8e8e8'],
} as const

// ---------------------------------------------------------------------------
// Physics tuning (Phase 2, Rapier). These are the numbers to nudge when tuning
// "feel" against real penalty footage — speed, hang time, curl, bounce.
// ---------------------------------------------------------------------------
export const GRAVITY: [number, number, number] = [0, -9.81, 0]
export const BALL_MASS = 0.43 // kg, regulation

export const PHYSICS = {
  ballRestitution: 0.48,
  ballFriction: 0.4,
  ballLinearDamping: 0.02, // near-zero — real drag is the quadratic term below
  ballAngularDamping: 0.28,

  // Quadratic air drag: F = -drag · |v| · v. 0.0056 ≈ ½·ρ·Cd·A for a size-5
  // ball, so hard shots shed speed noticeably more than soft ones.
  drag: 0.0056,

  // Power → launch speed (m/s), further scaled by the striker's power rating.
  // ~24 m/s crosses 11 m in ~0.46 s.
  minSpeed: 15,
  maxSpeed: 32,

  // Vertical aim (ny) → launch elevation angle.
  minElevationDeg: 3,
  maxElevationDeg: 19,

  // Spin (rad/s) at full deflection (scaled by the striker's curve rating), and
  // the Magnus force coefficient.
  spinGain: 48, // sidespin from horizontal aim
  backspinGain: 16, // backspin from vertical aim, adds a little float
  magnus: 0.0026, // N per (rad/s · m/s); bump up for more banana

  maxFlight: 2.6, // seconds before an unresolved shot is called a miss
  restSpeed: 0.6, // below this the ball is "stopped"
} as const

// Execution error: shots stray from the aim point by a gaussian whose sigma
// grows with poor accuracy, raw power, and pressure (see ai.ts/computeShot).
export const SHOT_ERROR = {
  baseSigma: 0.05, // meters, a 100-rated finisher at a walking pace
  accuracySigma: 0.72, // extra sigma at accuracy 0
  powerStressMin: 0.55, // sigma multiplier for a side-foot placement
  powerStressMax: 1.45, // sigma multiplier for a full-blooded blast
  verticalRatio: 0.85, // vertical error is slightly tighter than horizontal
} as const

// Keeper parry: what happens when the keeper gets a hand to the ball.
export const PARRY = {
  cleanKill: 0.16, // fraction of ball speed kept on a chest-center save
  glancingKill: 0.62, // fraction kept on a fingertip touch — can still spill in
  cleanDist: 0.32, // contact within this of the body center = clean
  glanceDist: 0.95, // contact out here = pure fingertips
  settleTime: 1.15, // s after a touch before we call it a save (unless it goes in)
} as const

export const KEEPER = {
  // Reaction delay range, mapped from the keeper's reflexes rating (100 → fast).
  reactionDelayFast: 0.09,
  reactionDelaySlow: 0.2,
  // Dive duration range, also mapped from reflexes.
  diveFast: 0.36,
  diveSlow: 0.52,
  reachY: 2.05, // max vertical reach when springing
  standY: 1.05, // body-center height while standing
} as const

// The human keeper's dive envelope when defending (tap-to-dive), scaled by the
// selected keeper's reach rating. Generous, so difficulty comes from reading
// the shot + timing rather than raw range.
export const PLAYER_KEEPER = {
  reachXMin: 2.3,
  reachXMax: 3.0,
  reachYMin: 1.95,
  reachYMax: 2.35,
} as const

/**
 * The penalty mind-game (vs-AI modes only).
 *
 * Shooting: the AI keeper takes a visible half-step to shade one side before
 * your kick. Shooting into the shaded side meets a keeper who's ready;
 * shooting away usually beats them — but good keepers sometimes shade as an
 * *invitation* and spring the other way.
 *
 * Keeping: the AI shooter reads where your pointer is shading the line and
 * tends to aim away from it — so standing off-center can bait a corner.
 */
export const MIND_GAME = {
  shadeX: 0.55, // how far (m) the keeper steps to shade a side
  shadeChance: 0.75, // kicks where the AI keeper shades at all
  shadeReadBoost: 1.5, // keeper accuracy multiplier on shots into the shade
  shadeAwayFactor: 0.72, // …and on shots away from it (they gambled wrong)
  // Chance the shade is a bluff — an invitation to the "open" side.
  bluff: { easy: 0, normal: 0.25, hard: 0.45 } as Record<Difficulty, number>,
  // Chance the AI shooter exploits your shading and aims at the open side.
  readShade: { easy: 0.35, normal: 0.6, hard: 0.82 } as Record<Difficulty, number>,
  minShadeSignal: 0.45, // pointer must be this far off-center to read as shade
} as const

// Central, reachable shots get a stand-tall star block instead of a dive.
export const BIG_STANCE = { maxX: 0.62, maxY: 1.55 } as const

// Match flow (single-player shootout).
export const MATCH = {
  kicksPerSide: 5,
  resultHold: 1.7, // seconds a kick result shows before advancing
  aiWindup: 1.05, // seconds from keeper-view to the AI's strike
} as const

// Broadcast replay after goals and saves: banner beat, then the final moments
// of the kick again in slow motion from a goal-side camera.
export const REPLAY = {
  banner: 1.15, // s the result banner plays before the replay cut
  window: 1.35, // s of real flight-time replayed (the finish, not the run-up)
  speed: 0.42, // slow-mo factor
  tail: 0.6, // s after the replay ends before the next kick
} as const

export type Difficulty = 'easy' | 'normal' | 'hard'

// Per-difficulty AI behavior: how well the AI keeper reads your shot, and how
// well the AI shooter places its own penalties against you.
export const DIFFICULTY: Record<
  Difficulty,
  {
    label: string
    keeperAccuracy: number // chance the AI keeper dives the correct way
    keeperReachX: number // AI keeper sideways reach
    cornerBias: number // how often the AI shooter goes for a corner
    power: [number, number] // AI shot power range
  }
> = {
  easy: { label: 'Easy', keeperAccuracy: 0.32, keeperReachX: 1.9, cornerBias: 0.3, power: [0.5, 0.7] },
  normal: { label: 'Normal', keeperAccuracy: 0.54, keeperReachX: 2.2, cornerBias: 0.6, power: [0.65, 0.85] },
  hard: { label: 'Hard', keeperAccuracy: 0.72, keeperReachX: 2.5, cornerBias: 0.85, power: [0.8, 1.0] },
}

// Time from the strike input to the ball actually leaving the boot — covers a
// real multi-stride run-up, the plant, and the leg swing, so every kick has
// the anticipation beat of a genuine penalty.
export const STRIKE_DELAY = 0.85

// Articulated humanoid proportions (meters). The rig is centered at the hips
// (local y = 0): torso/head above, legs below, so a parent positions the hips.
export const BODY = {
  hipY: 0.92, // standing hip height (feet ~0)
  hipX: 0.12,
  thigh: 0.44,
  shin: 0.42,
  torso: 0.56, // hips → shoulders
  shoulderX: 0.19,
  shoulderY: 0.5,
  upperArm: 0.3,
  foreArm: 0.28,
  headR: 0.13,
  neck: 0.12,
  limbR: 0.062,
  torsoR: 0.16,
} as const

// Stadium bowl layout. Stands sit on a rectangle around the pitch and rake
// outward from these inner feet.
export const STADIUM = {
  sideX: 15, // side stands at x = ±sideX
  northZ: -15, // stand behind the goal
  southZ: 12, // stand behind the shooter
  rows: 20,
  rowRise: 0.6,
  rowDepth: 0.85,
  wallH: 1.2, // perimeter wall between pitch and stands
} as const

// Penalty-area markings (meters from the goal line).
export const MARKINGS = {
  boxDepth: 16.5, // 18-yard box
  boxHalfWidth: 20.16 / 2,
  sixDepth: 5.5, // 6-yard box
  sixHalfWidth: 18.32 / 2,
  arcRadius: 9.15, // penalty arc (the "D"), centered on the spot
} as const
