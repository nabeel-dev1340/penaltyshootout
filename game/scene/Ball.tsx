'use client'

import { useFrame } from '@react-three/fiber'
import { BallCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import {
  BALL_MASS,
  BALL_ORIGIN,
  BALL_RADIUS,
  COLORS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  PARRY,
  PHYSICS,
  REPLAY,
} from '../constants'
import { ballWorld, kickRec, punchShake, replay } from '../refs'
import { useGame } from '../store'

// The Laws of the Game: it's only a goal once the WHOLE ball crosses the line.
const FULL_CROSS_Z = GOAL_LINE_Z - BALL_RADIUS

/**
 * A classic-panel texture so the ball's spin and curl read clearly in flight —
 * pentagon-ish dark patches on white, denser than the old four spots.
 */
function useBallTexture() {
  return useMemo(() => {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = COLORS.ball
    ctx.fillRect(0, 0, size, size)

    const pent = (cx: number, cy: number, r: number, rot: number) => {
      ctx.beginPath()
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    }

    ctx.fillStyle = COLORS.ballAccent
    const cells = 4
    for (let i = 0; i < cells; i++) {
      for (let j = 0; j < cells; j++) {
        const cx = ((i + 0.5 + (j % 2) * 0.5) / cells) * size
        const cy = ((j + 0.5) / cells) * size
        pent(cx % size, cy, size * 0.055, i * 1.3 + j * 0.7)
      }
    }
    // faint seam lines
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = 2
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath()
      ctx.moveTo(0, (i / cells) * size)
      ctx.lineTo(size, (i / cells) * size)
      ctx.stroke()
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.anisotropy = 4
    return tex
  }, [])
}

const ORIGIN = { x: BALL_ORIGIN[0], y: BALL_ORIGIN[1], z: BALL_ORIGIN[2] }
const ZERO = { x: 0, y: 0, z: 0 }

export function Ball() {
  const body = useRef<RapierRigidBody>(null)
  const texture = useBallTexture()
  const launchedFor = useRef<number | null>(null)
  const prevZ = useRef(BALL_ORIGIN[2])
  const playIdx = useRef(0) // playback cursor into kickRec.frames

  useFrame((_, dt) => {
    const b = body.current
    if (!b) return
    const { phase, shot, touchAt, resolveKick, replaying } = useGame.getState()

    const t0 = b.translation()
    ballWorld.set(t0.x, t0.y, t0.z)

    const record = () => {
      if (!shot || kickRec.frames.length >= 900) return
      const t = performance.now() / 1000 - shot.startedAt
      if (t < 0) return
      const p = b.translation()
      const q = b.rotation()
      kickRec.frames.push({ t, x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w })
    }

    // Result showing: keep rolling the tape briefly past the decisive moment
    // (net bulge, parry bounce), then scrub it back through in slow motion.
    if (phase === 'kick-result' && shot) {
      if (!replaying) {
        const elapsed = performance.now() / 1000 - shot.startedAt
        if (elapsed < kickRec.actionT + 0.7) record()
        playIdx.current = 0
        return // physics keeps settling the ball naturally
      }
      const frames = kickRec.frames
      if (frames.length < 2) return
      const now = performance.now() / 1000
      const tp = Math.min(replay.t0 + (now - replay.start) * REPLAY.speed, replay.t0 + replay.dur)
      while (playIdx.current < frames.length - 2 && frames[playIdx.current + 1].t < tp) {
        playIdx.current++
      }
      const a = frames[playIdx.current]
      const c = frames[Math.min(playIdx.current + 1, frames.length - 1)]
      const span = Math.max(1e-4, c.t - a.t)
      const k = Math.min(1, Math.max(0, (tp - a.t) / span))
      b.setTranslation(
        { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k },
        true,
      )
      b.setRotation(
        { x: a.qx + (c.qx - a.qx) * k, y: a.qy + (c.qy - a.qy) * k, z: a.qz + (c.qz - a.qz) * k, w: a.qw + (c.qw - a.qw) * k },
        true,
      )
      b.setLinvel(ZERO, true)
      b.setAngvel(ZERO, true)
      return
    }

    // Park on the spot whenever the ball is waiting to be struck.
    if (
      phase === 'intro' ||
      phase === 'dive-pick' ||
      phase === 'shoot-ready' ||
      phase === 'shoot-aiming' ||
      phase === 'keep-ready'
    ) {
      b.setTranslation(ORIGIN, true)
      b.setLinvel(ZERO, true)
      b.setAngvel(ZERO, true)
      launchedFor.current = null
      prevZ.current = BALL_ORIGIN[2]
      return
    }

    // In flight: launch once, then simulate + detect. (On kick-result and
    // match-over we fall through and leave the ball wherever it came to rest.)
    if (phase === 'shoot-flight' || phase === 'keep-flight') {
      if (!shot) return

      // Hold on the spot until the boot connects (end of the run-up).
      if (performance.now() / 1000 < shot.startedAt) {
        b.setTranslation(ORIGIN, true)
        b.setLinvel(ZERO, true)
        b.setAngvel(ZERO, true)
        prevZ.current = BALL_ORIGIN[2]
        return
      }

      // Kick off a new shot exactly once.
      if (launchedFor.current !== shot.startedAt) {
        launchedFor.current = shot.startedAt
        b.setTranslation(ORIGIN, true)
        b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
        b.setLinvel({ x: shot.velocity[0], y: shot.velocity[1], z: shot.velocity[2] }, true)
        b.setAngvel({ x: shot.spin[0], y: shot.spin[1], z: shot.spin[2] }, true)
        prevZ.current = BALL_ORIGIN[2]
        kickRec.frames.length = 0 // fresh tape for this kick's replay
        return
      }
      record()

      const w = b.angvel()
      const v = b.linvel()
      const speed = Math.hypot(v.x, v.y, v.z)

      // Aerodynamics, integrated as per-frame impulses:
      //   Magnus lift  F = magnus · (ω × v)   — the curl
      //   quadratic drag F = -drag · |v| · v  — hard shots shed speed faster
      const km = PHYSICS.magnus * dt
      const kd = PHYSICS.drag * speed * dt
      b.applyImpulse(
        {
          x: (w.y * v.z - w.z * v.y) * km - v.x * kd,
          y: (w.z * v.x - w.x * v.z) * km - v.y * kd,
          z: (w.x * v.y - w.y * v.x) * km - v.z * kd,
        },
        true,
      )

      // Goal vs miss, decided the instant the WHOLE ball is over the line
      // (center a ball-radius past the plane — the real Law 10). A keeper
      // touch doesn't stop this — a parry can still spill into the net.
      const t = b.translation()
      if (prevZ.current > FULL_CROSS_Z && t.z <= FULL_CROSS_Z) {
        const inside = Math.abs(t.x) <= GOAL_HALF_WIDTH && t.y >= 0 && t.y <= GOAL_HEIGHT
        // Millimeter calls near the frame get the goal-line-technology beat.
        const tight = inside
          ? Math.abs(t.x) > GOAL_HALF_WIDTH - 0.45 || t.y > GOAL_HEIGHT - 0.4
          : Math.abs(t.x) < GOAL_HALF_WIDTH + 0.35 && t.y < GOAL_HEIGHT + 0.35
        kickRec.actionT = performance.now() / 1000 - shot.startedAt
        if (inside) {
          punchShake(0.16)
          resolveKick('goal', tight)
        } else {
          // Touched wide of the frame = a save; untouched wide = a miss.
          resolveKick(touchAt !== null ? 'save' : 'miss', tight)
        }
      }
      prevZ.current = t.z

      const now = performance.now() / 1000
      const elapsed = now - shot.startedAt

      // The keeper got a touch: if the ball hasn't spilled in shortly after,
      // it's a save. (Bouncing well clear also counts immediately.)
      if (touchAt !== null && t.z > GOAL_LINE_Z) {
        const sinceTouch = now - touchAt
        if (sinceTouch > PARRY.settleTime || t.z > 2.5 || (sinceTouch > 0.3 && speed < PHYSICS.restSpeed)) {
          // The replay should be about the save, not the ball rolling clear.
          kickRec.actionT = touchAt - shot.startedAt
          resolveKick('save')
          return
        }
      }

      // Fallbacks: ran out of time, or fizzled out short of the line.
      if (
        elapsed > PHYSICS.maxFlight ||
        (elapsed > 0.6 && speed < PHYSICS.restSpeed && t.z > GOAL_LINE_Z)
      ) {
        kickRec.actionT = touchAt !== null ? touchAt - shot.startedAt : elapsed
        resolveKick(touchAt !== null ? 'save' : 'miss')
      }
    }
  })

  return (
    <RigidBody
      ref={body}
      type="dynamic"
      colliders={false}
      position={BALL_ORIGIN}
      ccd
      canSleep={false}
      linearDamping={PHYSICS.ballLinearDamping}
      angularDamping={PHYSICS.ballAngularDamping}
      userData={{ tag: 'ball' }}
    >
      <BallCollider
        args={[BALL_RADIUS]}
        mass={BALL_MASS}
        restitution={PHYSICS.ballRestitution}
        friction={PHYSICS.ballFriction}
      />
      <mesh castShadow>
        <sphereGeometry args={[BALL_RADIUS, 32, 32]} />
        <meshStandardMaterial map={texture} roughness={0.4} metalness={0.02} />
      </mesh>
    </RigidBody>
  )
}
