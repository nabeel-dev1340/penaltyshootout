'use client'

import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

import { BODY, STRIKE_DELAY } from '../constants'
import { strikerById } from '../players'
import { useGame } from '../store'
import { Humanoid, useHumanoidRefs } from './Humanoid'

// Real takers approach at an angle: start off to the side and arc into the plant.
const START = { x: 0.95, z: 1.75 }
const ARC = { x: 0.75, z: 1.0 } // bezier control point of the approach
const PLANT = { x: 0.16, z: 0.48 }

const lerp = THREE.MathUtils.lerp
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
function damp(euler: THREE.Euler, axis: 'x' | 'y' | 'z', target: number, dt: number, speed: number) {
  euler[axis] += (target - euler[axis]) * (1 - Math.exp(-speed * dt))
}

type Rig = ReturnType<typeof useHumanoidRefs>

interface Pose {
  legLx: number
  legRx: number
  shinLx: number
  shinRx: number
  torsoX: number
  torsoY: number
  armLx: number
  armRx: number
  armLz: number
  armRz: number
  foreLx: number
  foreRx: number
  hipsY: number
  yOff: number
  speed: number // damp rate — high during the whip, low while settling
}

/**
 * Target joint angles through the strike. st: <0 idle · 0–0.62 run-up ·
 * 0.62–0.86 plant + cock · 0.86–1.0 leg whip (contact exactly at 1) ·
 * 1.0–1.55 follow-through · then settle and watch.
 */
function poseTargets(st: number | null): Pose {
  // Athletic idle at the mark.
  if (st === null || st < 0) {
    return {
      legLx: 0.08, legRx: 0.08, shinLx: -0.16, shinRx: -0.16,
      torsoX: 0.05, torsoY: 0, armLx: -0.15, armRx: -0.15,
      armLz: 0.22, armRz: -0.22, foreLx: -0.35, foreRx: -0.35,
      hipsY: 0, yOff: 0, speed: 8,
    }
  }

  // Run-up: stride cycle whose amplitude ramps as the taker accelerates.
  if (st < 0.62) {
    const k = st / 0.62
    const c = Math.sin(st * 34)
    const amp = 0.35 + 0.35 * k
    return {
      legLx: c * amp, legRx: -c * amp,
      shinLx: -0.4 - 0.35 * Math.max(0, -c), shinRx: -0.4 - 0.35 * Math.max(0, c),
      torsoX: 0.13, torsoY: 0,
      armLx: -c * 0.5, armRx: c * 0.5, armLz: 0.18, armRz: -0.18,
      foreLx: -0.5, foreRx: -0.5,
      hipsY: 0, yOff: Math.abs(c) * 0.018, speed: 16,
    }
  }

  // Plant + load: left foot plants by the ball, right leg cocks deep,
  // hips/torso twist open, left arm flies up for balance.
  if (st < 0.86) {
    const u = (st - 0.62) / 0.24
    return {
      legLx: lerp(0.5, 0.3, u), legRx: lerp(-0.4, -1.15, u),
      shinLx: -0.35, shinRx: lerp(-0.6, -1.9, u),
      torsoX: 0.18, torsoY: lerp(0.05, 0.38, u),
      armLx: lerp(-0.5, -1.35, u), armRx: lerp(0.2, 0.55, u),
      armLz: 0.35, armRz: -0.3, foreLx: -0.35, foreRx: -0.55,
      hipsY: lerp(0, 0.26, u), yOff: lerp(0, -0.06, u), speed: 18,
    }
  }

  // The whip: hip fires the thigh through, knee snaps straight into contact.
  if (st < 1.0) {
    const w = (st - 0.86) / 0.14
    return {
      legLx: 0.28, legRx: lerp(-1.15, 0.55, w),
      shinLx: -0.3, shinRx: lerp(-1.9, -0.12, w),
      torsoX: 0.2, torsoY: lerp(0.38, -0.12, w),
      armLx: lerp(-1.35, -0.7, w), armRx: lerp(0.55, 0.1, w),
      armLz: 0.45, armRz: -0.35, foreLx: -0.3, foreRx: -0.45,
      hipsY: lerp(0.26, -0.12, w), yOff: lerp(-0.06, -0.035, w), speed: 30,
    }
  }

  // Follow-through: leg wraps up and across, torso crunches over the ball.
  if (st < 1.55) {
    const f = (st - 1.0) / 0.55
    return {
      legLx: lerp(0.28, 0.05, f), legRx: lerp(0.55, 1.5, f),
      shinLx: -0.25, shinRx: lerp(-0.12, -0.4, f),
      torsoX: lerp(0.2, 0.3, f), torsoY: lerp(-0.12, -0.32, f),
      armLx: lerp(-0.7, -0.45, f), armRx: lerp(0.1, -0.55, f),
      armLz: 0.5, armRz: -0.55, foreLx: -0.4, foreRx: -0.35,
      hipsY: lerp(-0.12, -0.24, f), yOff: lerp(-0.035, 0.01, f), speed: 14,
    }
  }

  // Settle and watch the flight.
  return {
    legLx: 0.06, legRx: 0.14, shinLx: -0.12, shinRx: -0.2,
    torsoX: 0.06, torsoY: -0.05, armLx: -0.2, armRx: -0.2,
    armLz: 0.25, armRz: -0.25, foreLx: -0.3, foreRx: -0.3,
    hipsY: -0.02, yOff: 0, speed: 5,
  }
}

/**
 * Reaction while the result banner shows: the classic knee-slide with arms
 * spread on a goal, or hands on head after a miss/save.
 */
function reactionTargets(scored: boolean, now: number): Pose {
  if (scored) {
    return {
      // Kneeling: thighs vertical-ish, shins folded flat under, torso arched
      // back with both arms flung wide.
      legLx: 0.55, legRx: 0.55, shinLx: -2.15, shinRx: -2.15,
      torsoX: -0.42, torsoY: 0, armLx: -1.5, armRx: -1.5,
      armLz: 1.25, armRz: -1.25, foreLx: -0.15, foreRx: -0.15,
      hipsY: 0, yOff: -0.42 + Math.sin(now * 2.5) * 0.01, speed: 9,
    }
  }
  return {
    legLx: 0.05, legRx: 0.05, shinLx: -0.1, shinRx: -0.1,
    torsoX: 0.3, torsoY: 0, armLx: -2.5, armRx: -2.5,
    armLz: 0.9, armRz: -0.9, foreLx: -2.1, foreRx: -2.1,
    hipsY: 0, yOff: -0.03, speed: 7,
  }
}

/**
 * Swap a right-footed pose to its left-footed twin: legs/arms trade targets
 * and every lateral rotation flips sign. The approach path and body yaw are
 * mirrored by the caller.
 */
function mirrorPose(p: Pose): Pose {
  return {
    legLx: p.legRx, legRx: p.legLx,
    shinLx: p.shinRx, shinRx: p.shinLx,
    torsoX: p.torsoX, torsoY: -p.torsoY,
    armLx: p.armRx, armRx: p.armLx,
    armLz: -p.armRz, armRz: -p.armLz,
    foreLx: p.foreRx, foreRx: p.foreLx,
    hipsY: -p.hipsY, yOff: p.yOff, speed: p.speed,
  }
}

function applyPose(rig: Rig, t: Pose, dt: number) {
  const s = t.speed
  if (rig.hips.current) damp(rig.hips.current.rotation, 'y', t.hipsY, dt, s)
  if (rig.torso.current) {
    damp(rig.torso.current.rotation, 'x', t.torsoX, dt, s)
    damp(rig.torso.current.rotation, 'y', t.torsoY, dt, s)
  }
  if (rig.legL.current) damp(rig.legL.current.rotation, 'x', t.legLx, dt, s)
  if (rig.legR.current) damp(rig.legR.current.rotation, 'x', t.legRx, dt, s)
  if (rig.shinL.current) damp(rig.shinL.current.rotation, 'x', t.shinLx, dt, s)
  if (rig.shinR.current) damp(rig.shinR.current.rotation, 'x', t.shinRx, dt, s)
  if (rig.armL.current) {
    damp(rig.armL.current.rotation, 'x', t.armLx, dt, s)
    damp(rig.armL.current.rotation, 'z', t.armLz, dt, s)
  }
  if (rig.armR.current) {
    damp(rig.armR.current.rotation, 'x', t.armRx, dt, s)
    damp(rig.armR.current.rotation, 'z', t.armRz, dt, s)
  }
  if (rig.foreArmL.current) damp(rig.foreArmL.current.rotation, 'x', t.foreLx, dt, s)
  if (rig.foreArmR.current) damp(rig.foreArmR.current.rotation, 'x', t.foreRx, dt, s)
}

/**
 * The kicker — dressed as whichever striker is taking this penalty. Waits at
 * the mark, arcs in on an angled multi-stride run, plants, and whips the boot
 * through so contact lands exactly at `shot.startedAt` (= ball launch).
 */
export function Shooter() {
  const outer = useRef<THREE.Group>(null)
  const rig = useHumanoidRefs()
  const strikerId = useGame((s) => (s.taker === 'ai' ? s.aiStrikerId : s.playerStrikerId))
  const striker = strikerById(strikerId)
  // Left-footers approach from the other side and strike with the other boot.
  const dir = striker.foot === 'left' ? -1 : 1
  const slide = useRef(0) // knee-slide travel during a goal celebration

  useFrame((_, dt) => {
    const g = outer.current
    if (!g) return
    const { phase, shot, lastResult } = useGame.getState()
    const visible = phase !== 'intro' && phase !== 'match-over'
    g.visible = visible
    if (!visible) return

    const now = performance.now() / 1000
    let st: number | null = null
    if (shot && (phase === 'shoot-flight' || phase === 'keep-flight')) {
      st = (now - (shot.startedAt - STRIKE_DELAY)) / STRIKE_DELAY
    }

    // Approach path: quadratic bezier from the mark into the plant, mirrored
    // for left-footers. After the kick the taker stays at the plant to react.
    const run =
      phase === 'kick-result' ? 1 : st !== null && st > 0 ? clamp(st / 0.62, 0, 1) : 0
    const m = 1 - run
    g.position.x = dir * (m * m * START.x + 2 * m * run * ARC.x + run * run * PLANT.x)
    g.position.z = m * m * START.z + 2 * m * run * ARC.z + run * run * PLANT.z

    // React to the outcome while the banner shows; otherwise play the strike.
    const base =
      phase === 'kick-result' && lastResult
        ? reactionTargets(lastResult === 'goal', now)
        : poseTargets(st)
    const pose = dir === -1 ? mirrorPose(base) : base
    g.position.y = BODY.hipY + pose.yOff

    // Goal: slide on the knees toward the corner flag, easing out like turf
    // friction. Any other state pulls the slide back to zero.
    const sliding = phase === 'kick-result' && lastResult === 'goal'
    slide.current = sliding
      ? Math.min(2.6, slide.current + (2.6 - slide.current) * 1.6 * dt)
      : 0
    g.position.z -= slide.current
    g.position.x += slide.current * 0.45 * dir // veer off toward the fans

    // Face along the approach early, square up to goal through the strike.
    g.rotation.y = Math.PI + lerp(0.5, 0, run) * dir

    applyPose(rig, pose, dt)

    // Head: eyes down on the ball through the run and strike, up to follow the
    // flight, thrown back in celebration or dropped in dejection.
    if (rig.head.current) {
      let hx = 0.24
      if (phase === 'kick-result' && lastResult) hx = lastResult === 'goal' ? -0.4 : 0.5
      else if (st !== null && st > 1.05) hx = -0.08
      damp(rig.head.current.rotation, 'x', hx, dt, 8)
    }
  })

  return (
    <group ref={outer} visible={false}>
      <Humanoid
        refs={rig}
        kit={striker.kit}
        skin={striker.skin}
        appearance={striker.appearance}
        backName={striker.short}
      />
    </group>
  )
}
