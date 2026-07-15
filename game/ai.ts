import {
  BALL_ORIGIN,
  DIFFICULTY,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  KEEPER,
  MAX_AIM_X,
  MAX_AIM_Y,
  MIND_GAME,
  PHYSICS,
  PLAYER_KEEPER,
  SHOT_ERROR,
} from './constants'
import type { Aim, Difficulty, Keeper, Shot, Striker, Vec3 } from './types'

const DEG = Math.PI / 180

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/** Approximate standard gaussian (mean 0, sd ~1) — sum of four uniforms. */
function gauss() {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 0.577
}

/** World-space point on the goal plane the player is *aiming* at. */
export function aimToTarget(aim: Aim): Vec3 {
  return [aim.nx * MAX_AIM_X, Math.max(0.05, aim.ny * MAX_AIM_Y), GOAL_LINE_Z]
}

/**
 * Execution error sigma (meters on the goal plane) for a striker hitting at
 * `power` under `pressure` (0 = routine, 1 = the kick of their life).
 * Worse accuracy, harder strikes, and low composure all widen the spread.
 */
export function shotSigma(striker: Striker, power: number, pressure: number) {
  const acc = striker.stats.accuracy / 100
  const comp = striker.stats.composure / 100
  const base = SHOT_ERROR.baseSigma + (1 - acc) * SHOT_ERROR.accuracySigma
  const powerStress = lerp(SHOT_ERROR.powerStressMin, SHOT_ERROR.powerStressMax, power * power)
  const nerves = 1 + pressure * (1.15 - comp)
  return base * powerStress * nerves
}

/**
 * Derive launch velocity + spin from an aim, through the striker's boots:
 * power sets the speed ceiling, curve scales the bend, and accuracy/composure
 * decide how close to the aim point the ball actually goes.
 */
export function computeShot(aim: Aim, striker: Striker, pressure: number): Shot {
  const intended = aimToTarget(aim)

  // Execution error — where the ball is really going.
  const sigma = shotSigma(striker, aim.power, pressure)
  const target: Vec3 = [
    intended[0] + gauss() * sigma,
    Math.max(0.04, intended[1] + gauss() * sigma * SHOT_ERROR.verticalRatio),
    intended[2],
  ]

  const powerCeil = lerp(0.82, 1.0, striker.stats.power / 100)
  const speed =
    PHYSICS.minSpeed + (PHYSICS.maxSpeed - PHYSICS.minSpeed) * aim.power * powerCeil

  const dx = target[0] - BALL_ORIGIN[0]
  const dz = target[2] - BALL_ORIGIN[2] // negative (goal is down -Z)
  const hlen = Math.hypot(dx, dz) || 1
  const hx = dx / hlen
  const hz = dz / hlen

  // Elevation follows the *actual* target height so the errored shot still
  // arrives near it (a skied shot really sails over the bar).
  const ny = clamp(target[1] / MAX_AIM_Y, 0, 1.15)
  const elevation =
    (PHYSICS.minElevationDeg + (PHYSICS.maxElevationDeg - PHYSICS.minElevationDeg) * ny) * DEG
  const vHoriz = speed * Math.cos(elevation)
  const vy = speed * Math.sin(elevation)
  const velocity: Vec3 = [hx * vHoriz, vy, hz * vHoriz]

  const curveGain = lerp(0.35, 1.25, striker.stats.curve / 100)
  const spinY = -PHYSICS.spinGain * curveGain * aim.nx // curls toward the aimed side
  const back = PHYSICS.backspinGain * aim.ny
  const spin: Vec3 = [-hz * back, spinY, hx * back]

  return { target, velocity, spin, power: aim.power, startedAt: performance.now() / 1000 }
}

/** Reaction delay + dive duration for a keeper, from their reflexes rating. */
export function keeperTiming(keeper: Keeper) {
  const r = keeper.stats.reflexes / 100
  return {
    reactionDelay: lerp(KEEPER.reactionDelaySlow, KEEPER.reactionDelayFast, r),
    diveDuration: lerp(KEEPER.diveSlow, KEEPER.diveFast, r),
  }
}

/** The human keeper's dive envelope, scaled by their reach rating. */
export function diveEnvelope(keeper: Keeper) {
  const r = keeper.stats.reach / 100
  return {
    reachX: lerp(PLAYER_KEEPER.reachXMin, PLAYER_KEEPER.reachXMax, r),
    reachY: lerp(PLAYER_KEEPER.reachYMin, PLAYER_KEEPER.reachYMax, r),
  }
}

/** Clamp a goal-plane point into the keeper's dive envelope. */
export function clampDive(keeper: Keeper, x: number, y: number) {
  const { reachX, reachY } = diveEnvelope(keeper)
  return { x: clamp(x, -reachX, reachX), y: clamp(y, 0.25, reachY) }
}

/**
 * Where the AI keeper commits when the player shoots. Positioning (blended
 * with difficulty) sets the chance it reads the correct side; reach sets how
 * far it can actually get.
 *
 * `shadeX` is the pre-kick half-step the shooter could see (0 = square).
 * Shots into the shaded side meet a keeper who's set for them; shots away
 * usually win the gamble — unless the shade was a bluff, in which case the
 * keeper was inviting exactly that and springs across.
 */
export function decideKeeperDive(
  target: Vec3,
  keeper: Keeper,
  difficulty: Difficulty,
  shadeX = 0,
): { x: number; y: number } {
  const cfg = DIFFICULTY[difficulty]
  let accuracy = clamp(cfg.keeperAccuracy * lerp(0.8, 1.15, keeper.stats.positioning / 100), 0.05, 0.92)
  const reachX = cfg.keeperReachX * lerp(0.85, 1.12, keeper.stats.reach / 100)

  const [tx, ty] = target
  if (shadeX !== 0 && Math.abs(tx) > 0.3) {
    const bluffing = Math.random() < MIND_GAME.bluff[difficulty]
    // The side the keeper is genuinely ready for.
    const readySide = bluffing ? -Math.sign(shadeX) : Math.sign(shadeX)
    accuracy = clamp(
      accuracy * (Math.sign(tx) === readySide ? MIND_GAME.shadeReadBoost : MIND_GAME.shadeAwayFactor),
      0.05,
      0.95,
    )
  }

  if (Math.random() < accuracy) {
    return {
      x: clamp(tx + (Math.random() - 0.5) * 0.5, -reachX, reachX),
      y: clamp(ty + (Math.random() - 0.5) * 0.4, 0.35, KEEPER.reachY),
    }
  }
  const wrongSide = tx === 0 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(tx)
  return {
    x: wrongSide * (0.6 + Math.random() * (reachX - 0.6)),
    y: 0.4 + Math.random() * 1.3,
  }
}

/**
 * The AI's penalty against the human keeper. The difficulty picks how ambitious
 * the placement is; the striker's own ratings decide execution, so a Haaland
 * blast behaves differently from a Messi placement.
 *
 * `keeperShadeX`: where the human keeper is shading the line as the shooter
 * strikes. Good AI shooters exploit it and go for the open side — which means
 * standing off-center can bait the corner you're ready to dive into.
 */
export function chooseAiShot(
  striker: Striker,
  difficulty: Difficulty,
  pressure: number,
  keeperShadeX = 0,
): Shot {
  const cfg = DIFFICULTY[difficulty]
  let nx: number
  let ny: number
  const shading = Math.abs(keeperShadeX) > MIND_GAME.minShadeSignal
  if (shading && Math.random() < MIND_GAME.readShade[difficulty]) {
    // Punish the shade: a firm shot into the open half.
    const open = -Math.sign(keeperShadeX)
    nx = open * (0.5 + Math.random() * 0.4)
    ny = Math.random() < 0.5 ? 0.1 + Math.random() * 0.3 : 0.45 + Math.random() * 0.35
  } else if (Math.random() < cfg.cornerBias) {
    nx = (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.35)
    ny = Math.random() < 0.5 ? 0.1 + Math.random() * 0.25 : 0.5 + Math.random() * 0.35
  } else {
    nx = (Math.random() - 0.5) * 0.7 // fairly central
    ny = 0.15 + Math.random() * 0.5
  }
  // Keep the intent inside the frame — error can still spray it wide.
  nx = clamp(nx, -(GOAL_HALF_WIDTH - 0.35) / MAX_AIM_X, (GOAL_HALF_WIDTH - 0.35) / MAX_AIM_X)
  ny = clamp(ny, 0.05, (GOAL_HEIGHT - 0.25) / MAX_AIM_Y)

  const power = cfg.power[0] + Math.random() * (cfg.power[1] - cfg.power[0])
  return computeShot({ nx, ny, power }, striker, pressure)
}
