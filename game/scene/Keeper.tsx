'use client'

import { useFrame } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import { useRef } from 'react'
import * as THREE from 'three'

import { keeperTiming } from '../ai'
import { audio } from '../audio'
import { BIG_STANCE, GOAL_LINE_Z, KEEPER, PARRY, REPLAY } from '../constants'
import { keeperById } from '../players'
import { ballWorld, hoverDive, punchShake, replay } from '../refs'
import { useGame } from '../store'
import { Humanoid, useHumanoidRefs } from './Humanoid'

const HOME: [number, number, number] = [0, KEEPER.standY, GOAL_LINE_Z + 0.12]

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
const lerp = THREE.MathUtils.lerp

/** Frame-rate-independent approach toward a target angle. */
function damp(euler: THREE.Euler, axis: 'x' | 'y' | 'z', target: number, dt: number, speed = 12) {
  euler[axis] += (target - euler[axis]) * (1 - Math.exp(-speed * dt))
}

/**
 * The goalkeeper — whoever is defending the current kick: the AI's keeper when
 * you shoot, your selected keeper when you defend. A kinematic capsule leaps to
 * the committed `dive`; on contact the ball is *parried*, not swallowed — a
 * clean save kills the pace, a fingertip touch can still spill into the net.
 * The articulated figure crouches with a ready bounce and throws itself into
 * the dive.
 */
export function Keeper() {
  const rb = useRef<RapierRigidBody>(null)
  const rig = useHumanoidRefs()
  // Where the keeper was actually standing when the dive launched — a shaded
  // AI keeper or a line-shading human springs from there, not from center.
  const springFrom = useRef(HOME[0])

  // The keeper defending this kick: AI's keeper on your shots, yours on theirs.
  const keeperId = useGame((s) => (s.taker === 'player' ? s.aiKeeperId : s.playerKeeperId))
  const keeper = keeperById(keeperId)
  const { diveDuration } = keeperTiming(keeper)

  useFrame((_, dt) => {
    const b = rb.current
    if (!b) return
    const { phase, dive, shot, replaying, aiShade } = useGame.getState()
    const realNow = performance.now() / 1000
    let now = realNow
    // During the slow-mo replay the dive re-runs on the replay's clock, so
    // the gloves arrive exactly when the scrubbed ball does.
    if (replaying && phase === 'kick-result' && shot) {
      now = shot.startedAt + Math.min(replay.t0 + (now - replay.start) * REPLAY.speed, replay.t0 + replay.dur)
    }
    const active =
      phase === 'shoot-flight' ||
      phase === 'keep-flight' ||
      phase === 'keep-ready' || // an early committed dive starts immediately
      phase === 'kick-result'

    // The keeper springs from wherever it was shading, not from dead center.
    const startX = HOME[0] + aiShade

    // A central, reachable ball gets the stand-tall star block, not a dive.
    const star = dive !== null && Math.abs(dive.x) < BIG_STANCE.maxX && dive.y < BIG_STANCE.maxY

    // Dive progress: a loaded set-step *away* from the target, then an
    // explosive spring. After the peak, low/mid dives fall to the turf, and
    // once down the keeper pushes back up off the grass.
    const SET = 0.24
    let e = 0
    let land = 0
    let recover = 0
    if (dive && active) {
      const p = clamp((now - dive.at) / diveDuration, 0, 1)
      if (star) {
        e = 1 - Math.pow(1 - p, 2) // quick shuffle across, staying big
      } else if (p < SET) {
        e = -0.07 * Math.sin((p / SET) * Math.PI) // counter-movement load
      } else {
        const q = (p - SET) / (1 - SET)
        e = 1 - Math.pow(1 - q, 2.6)
      }
      if (!star && dive.y < 1.15) land = clamp((now - (dive.at + diveDuration)) / 0.38, 0, 1)
      // Back on their feet: rise from the turf a beat after the slide ends
      // (real clock only — the replay should hold the full-stretch moment).
      if (land >= 1 && phase === 'kick-result' && !replaying) {
        recover = clamp((realNow - (dive.at + diveDuration + 0.85)) / 0.8, 0, 1)
      }
      const setDip = !star && e < 0 ? 0.08 * Math.sin(((now - dive.at) / (diveDuration * SET)) * Math.PI) : 0
      const targetY = star ? Math.max(HOME[1], dive.y * 0.55 + 0.55) : dive.y
      b.setNextKinematicTranslation({
        x: lerp(springFrom.current, dive.x, e) + Math.sign(dive.x) * 0.15 * land * (1 - recover),
        y: lerp(lerp(lerp(HOME[1], targetY, Math.max(0, e)) - setDip, 0.42, land), HOME[1] - 0.12, recover),
        z: HOME[2],
      })
    } else if (phase !== 'kick-result') {
      // Settle toward the anchor with a ready bounce. For the AI that's its
      // shade — a visible half-step daring you to go the other way (which is
      // sometimes exactly what they want). For you it's where your pointer
      // shades the line, which the AI shooter is reading too.
      let anchorX = startX
      if ((phase === 'keep-ready' || phase === 'keep-flight') && hoverDive.active) {
        anchorX = HOME[0] + clamp(hoverDive.x * 0.55, -1.0, 1.0)
      }
      const t = b.translation()
      const k = 1 - Math.pow(0.0001, dt)
      const waiting =
        phase === 'shoot-ready' || phase === 'shoot-aiming' || phase === 'keep-ready' ||
        phase === 'shoot-flight' || phase === 'keep-flight'
      const swayX = waiting ? Math.sin(now * 2.1) * 0.09 : 0
      const bobY = waiting ? Math.abs(Math.sin(now * 4.2)) * 0.04 : 0
      b.setNextKinematicTranslation({
        x: lerp(t.x, anchorX + swayX, k),
        y: lerp(t.y, HOME[1] - 0.09 + bobY, k),
        z: HOME[2],
      })
      springFrom.current = t.x
    }

    // Pose: set crouch → full-stretch dive. The dive-side arm leads at full
    // extension, the other tucks across; the trailing leg kicks up bent.
    // A star block keeps the body upright and spreads everything wide, and
    // the get-up blends every dive rotation back toward the set stance.
    const dx = dive ? dive.x : 0
    const diveY = dive ? dive.y : KEEPER.standY
    const side = star ? 0 : dx === 0 ? 0 : Math.sign(dx)
    const lowF = clamp(1 - (diveY - 0.3) / 1.5, 0.15, 1) // low dives tip further over
    const leadR = side > 0 // rig faces +Z, so world +X is its own +X arm
    const eP = star ? Math.max(0, e) : e * (1 - recover)
    const landP = land * (1 - recover)

    if (rig.hips.current) {
      const sway = e === 0 ? Math.sin(now * 2.1) * 0.05 : 0
      damp(rig.hips.current.rotation, 'z', -side * lerp(1.1 * lowF, 1.5, landP) * eP + sway, dt)
      damp(rig.hips.current.rotation, 'y', side * 0.28 * eP, dt) // chest turns to the ball
    }
    if (rig.torso.current) damp(rig.torso.current.rotation, 'x', lerp(0.3, star ? 0.28 : 0.05, eP), dt)
    if (rig.head.current) {
      // Eyes on the ball: the head turns to track the live flight.
      const kt = b.translation()
      const inFlight = phase === 'shoot-flight' || phase === 'keep-flight'
      const yaw = inFlight
        ? clamp(Math.atan2(ballWorld.x - kt.x, ballWorld.z - kt.z), -0.9, 0.9)
        : 0
      damp(rig.head.current.rotation, 'y', yaw, dt)
      damp(rig.head.current.rotation, 'x', lerp(-0.18, -0.05, eP), dt)
    }

    // Legs: deep set crouch; in the dive the leading leg extends, trailer
    // bends. The star block plants both feet wide instead.
    const setLegX = 0.48
    const setShinX = -0.85
    const legLead = { x: lerp(setLegX, 0.08, eP), shin: lerp(setShinX, -0.08, eP) }
    const legTrail = { x: lerp(setLegX, 0.55, eP), shin: lerp(setShinX, -1.05, eP) }
    const legSym = star
      ? { x: lerp(setLegX, 0.3, eP), shin: lerp(setShinX, -0.45, eP) }
      : { x: lerp(setLegX, 0.1, eP), shin: lerp(setShinX, -0.1, eP) }
    const legL = side === 0 ? legSym : leadR ? legTrail : legLead
    const legR = side === 0 ? legSym : leadR ? legLead : legTrail
    const legSplay = star ? lerp(0.22, 0.55, eP) : lerp(0.22, 0.05, eP)
    if (rig.legL.current) {
      damp(rig.legL.current.rotation, 'x', legL.x, dt)
      damp(rig.legL.current.rotation, 'z', legSplay, dt)
    }
    if (rig.legR.current) {
      damp(rig.legR.current.rotation, 'x', legR.x, dt)
      damp(rig.legR.current.rotation, 'z', -legSplay, dt)
    }
    if (rig.shinL.current) damp(rig.shinL.current.rotation, 'x', legL.shin, dt)
    if (rig.shinR.current) damp(rig.shinR.current.rotation, 'x', legR.shin, dt)

    // Arms: wide and low in the set; leading arm at full stretch in the dive;
    // the star throws both gloves out to the corners to fill the frame.
    // On a save without a fall, both gloves punch the air instead.
    const { phase: ph, lastResult } = useGame.getState()
    const celebrating = ph === 'kick-result' && lastResult === 'save' && land === 0 && !replaying
    const armLead = { x: lerp(-0.55, -2.6, eP), z: 0.12, fore: lerp(-0.5, -0.05, eP) }
    const armTrail = { x: lerp(-0.55, -1.0, eP), z: lerp(0.75, 0.9, eP), fore: lerp(-0.5, -1.1, eP) }
    const armSym = star
      ? { x: lerp(-0.55, -1.35, eP), z: lerp(0.75, 1.35, eP), fore: lerp(-0.5, -0.1, eP) }
      : { x: lerp(-0.55, -1.9, eP), z: lerp(0.75, 0.25, eP), fore: lerp(-0.5, -0.15, eP) }
    const armUp = { x: -2.85, z: 0.4, fore: -0.3 }
    const aL = celebrating ? armUp : side === 0 ? armSym : leadR ? armTrail : armLead
    const aR = celebrating ? armUp : side === 0 ? armSym : leadR ? armLead : armTrail
    if (rig.armL.current) {
      damp(rig.armL.current.rotation, 'x', aL.x, dt)
      damp(rig.armL.current.rotation, 'z', aL.z, dt)
    }
    if (rig.armR.current) {
      damp(rig.armR.current.rotation, 'x', aR.x, dt)
      damp(rig.armR.current.rotation, 'z', -aR.z, dt)
    }
    if (rig.foreArmL.current) damp(rig.foreArmL.current.rotation, 'x', aL.fore, dt)
    if (rig.foreArmR.current) damp(rig.foreArmR.current.rotation, 'x', aR.fore, dt)
  })

  return (
    <RigidBody
      ref={rb}
      type="kinematicPosition"
      colliders={false}
      position={HOME}
      userData={{ tag: 'keeper' }}
      onCollisionEnter={({ other }) => {
        const { phase, touchAt, keeperTouch } = useGame.getState()
        if (phase !== 'shoot-flight' && phase !== 'keep-flight') return
        if (touchAt !== null) return // already got a hand to this shot
        const ball = other.rigidBody
        const tag = (ball?.userData as { tag?: string } | undefined)?.tag
        if (tag !== 'ball' || !ball || !rb.current) return

        // Parry: how central the contact was decides how much pace survives.
        const kp = rb.current.translation()
        const bp = ball.translation()
        const nRaw = { x: bp.x - kp.x, y: bp.y - kp.y, z: bp.z - kp.z }
        const nLen = Math.hypot(nRaw.x, nRaw.y, nRaw.z) || 1
        const n = { x: nRaw.x / nLen, y: nRaw.y / nLen, z: nRaw.z / nLen }
        const quality = clamp(
          1 - (nLen - PARRY.cleanDist) / (PARRY.glanceDist - PARRY.cleanDist),
          0,
          1,
        )

        const v = ball.linvel()
        const speed = Math.hypot(v.x, v.y, v.z) || 1
        // Reflect the incoming velocity off the contact normal…
        const dot = v.x * n.x + v.y * n.y + v.z * n.z
        const r = { x: v.x - 2 * dot * n.x, y: v.y - 2 * dot * n.y, z: v.z - 2 * dot * n.z }
        // …and on clean saves push it firmly back out toward the pitch (+Z).
        const outBlend = quality * 0.7
        let ox = r.x * (1 - outBlend) + n.x * speed * outBlend
        let oy = r.y * (1 - outBlend) + (n.y + 0.35) * speed * outBlend * 0.5
        let oz = r.z * (1 - outBlend) + Math.abs(n.z + 0.8) * speed * outBlend
        // Keeper craft: steer the parry AROUND the post rather than back into
        // the danger zone, and tip high balls up and over the bar.
        const wideSide = Math.sign(bp.x) || Math.sign(kp.x) || (Math.random() < 0.5 ? -1 : 1)
        ox += wideSide * speed * (0.12 + quality * 0.14)
        if (bp.y > 1.6) oy += speed * (0.1 + quality * 0.14)
        const oLen = Math.hypot(ox, oy, oz) || 1
        const keep = lerp(PARRY.glancingKill, PARRY.cleanKill, quality)
        const outSpeed = speed * keep
        ox = (ox / oLen) * outSpeed
        oy = (oy / oLen) * outSpeed
        oz = (oz / oLen) * outSpeed

        ball.setLinvel({ x: ox, y: Math.max(oy, -1), z: oz }, true)
        const w = ball.angvel()
        ball.setAngvel({ x: w.x * 0.35, y: w.y * 0.35, z: w.z * 0.35 }, true)

        keeperTouch()
        audio.punch()
        punchShake(0.08 + quality * 0.06)
      }}
    >
      <CapsuleCollider args={[0.5, 0.42]} />
      <Humanoid
        refs={rig}
        kit={keeper.kit}
        skin={keeper.skin}
        appearance={keeper.appearance}
        backName={keeper.short}
        gloves
      />
    </RigidBody>
  )
}
