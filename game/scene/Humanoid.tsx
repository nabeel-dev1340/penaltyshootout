'use client'

import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import { BODY, COLORS } from '../constants'
import type { Appearance, Kit } from '../types'

export type { Kit }

/** Animatable joints, exposed as refs so the owner drives poses in useFrame. */
export interface HumanoidRefs {
  hips: React.RefObject<THREE.Group | null>
  torso: React.RefObject<THREE.Group | null>
  head: React.RefObject<THREE.Group | null>
  armL: React.RefObject<THREE.Group | null>
  foreArmL: React.RefObject<THREE.Group | null>
  armR: React.RefObject<THREE.Group | null>
  foreArmR: React.RefObject<THREE.Group | null>
  legL: React.RefObject<THREE.Group | null>
  shinL: React.RefObject<THREE.Group | null>
  legR: React.RefObject<THREE.Group | null>
  shinR: React.RefObject<THREE.Group | null>
}

export function useHumanoidRefs(): HumanoidRefs {
  return {
    hips: useRef<THREE.Group>(null),
    torso: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
    armL: useRef<THREE.Group>(null),
    foreArmL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    foreArmR: useRef<THREE.Group>(null),
    legL: useRef<THREE.Group>(null),
    shinL: useRef<THREE.Group>(null),
    legR: useRef<THREE.Group>(null),
    shinR: useRef<THREE.Group>(null),
  }
}

/**
 * Face texture for the head sphere: skin base with eyes, brows, mouth and
 * (optionally) beard shading baked in. Sphere UV puts local +Z at u = 0.25,
 * which is the way both the shooter and keeper rigs face.
 */
function useFaceTexture(skin: string, appearance?: Appearance) {
  const beard = appearance?.beard ?? 'none'
  const hairColor = appearance?.hairColor ?? '#3a2a1c'
  const hair = appearance?.hair ?? 'short'
  return useMemo(() => {
    const W = 512
    const H = 256
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = skin
    ctx.fillRect(0, 0, W, H)

    const cx = 0.25 * W // face center (local +Z)

    // Soft cheek/temple shading so the face isn't a flat ball.
    ctx.fillStyle = 'rgba(110, 60, 40, 0.09)'
    ctx.beginPath()
    ctx.ellipse(cx - W * 0.055, H * 0.56, W * 0.022, H * 0.07, 0.2, 0, Math.PI * 2)
    ctx.ellipse(cx + W * 0.055, H * 0.56, W * 0.022, H * 0.07, -0.2, 0, Math.PI * 2)
    ctx.fill()

    // Sideburns tie the hair cap into the face.
    if (hair !== 'bald') {
      ctx.fillStyle = hairColor
      ctx.globalAlpha = 0.85
      ctx.fillRect(cx - W * 0.092, H * 0.3, W * 0.014, H * 0.16)
      ctx.fillRect(cx + W * 0.078, H * 0.3, W * 0.014, H * 0.16)
      ctx.globalAlpha = 1
    }

    // Beard first so features sit on top.
    if (beard !== 'none') {
      ctx.fillStyle = hairColor
      ctx.globalAlpha = beard === 'full' ? 0.85 : 0.28
      ctx.beginPath()
      ctx.ellipse(cx, H * 0.78, W * 0.082, H * 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
      // clear the mouth area a touch
      ctx.globalAlpha = 1
      ctx.fillStyle = skin
      ctx.beginPath()
      ctx.ellipse(cx, H * 0.615, W * 0.028, H * 0.05, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Brows
    ctx.fillStyle = hairColor
    ctx.beginPath()
    ctx.ellipse(cx - W * 0.036, H * 0.365, W * 0.022, H * 0.016, -0.08, 0, Math.PI * 2)
    ctx.ellipse(cx + W * 0.036, H * 0.365, W * 0.022, H * 0.016, 0.08, 0, Math.PI * 2)
    ctx.fill()

    // Eyes: whites, iris, pupil — reads as a real gaze even at distance.
    const eye = (ex: number) => {
      ctx.fillStyle = '#f6f3ee'
      ctx.beginPath()
      ctx.ellipse(ex, H * 0.445, W * 0.019, H * 0.042, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#4a2f1c'
      ctx.beginPath()
      ctx.ellipse(ex, H * 0.45, W * 0.0105, H * 0.03, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#17110c'
      ctx.beginPath()
      ctx.ellipse(ex, H * 0.452, W * 0.005, H * 0.016, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    eye(cx - W * 0.036)
    eye(cx + W * 0.036)

    // Nose shading + mouth with a lower-lip hint
    ctx.strokeStyle = 'rgba(60,35,25,0.35)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx, H * 0.47)
    ctx.lineTo(cx, H * 0.555)
    ctx.stroke()
    ctx.strokeStyle = '#6b4038'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - W * 0.024, H * 0.625)
    ctx.quadraticCurveTo(cx, H * 0.66, cx + W * 0.024, H * 0.625)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,235,220,0.35)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx - W * 0.014, H * 0.675)
    ctx.quadraticCurveTo(cx, H * 0.69, cx + W * 0.014, H * 0.675)
    ctx.stroke()

    const tex = new THREE.CanvasTexture(canvas)
    tex.anisotropy = 4
    return tex
  }, [skin, beard, hairColor, hair])
}

/** Back-of-shirt print: surname over a big kit number, contrast-aware. */
function useBackPrint(kit: Kit, appearance?: Appearance, backName?: string) {
  const number = appearance?.number ?? 0
  return useMemo(() => {
    if (!number) return null
    const W = 128
    const H = 160
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    const n = parseInt(kit.jersey.slice(1), 16)
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
    ctx.fillStyle = lum > 150 ? '#15202f' : '#f4f7f2'
    ctx.textAlign = 'center'
    if (backName) {
      ctx.font = 'bold 17px system-ui, sans-serif'
      ctx.fillText(backName.toUpperCase().slice(0, 11), W / 2, 26, W - 10)
    }
    ctx.font = '900 96px system-ui, sans-serif'
    ctx.fillText(String(number), W / 2, 128)
    const tex = new THREE.CanvasTexture(canvas)
    tex.anisotropy = 4
    return tex
  }, [kit.jersey, number, backName])
}

/** Hair meshes for the given style, sitting on the head sphere. */
function Hair({ appearance }: { appearance?: Appearance }) {
  const style = appearance?.hair ?? 'short'
  const color = appearance?.hairColor ?? '#3a2a1c'
  if (style === 'bald') return null
  const r = BODY.headR

  const cap = (theta: number, scale = 1.02, flat = 1) => (
    <mesh position={[0, r * 0.9, -0.015]} scale={[scale, scale * flat, scale]} castShadow>
      <sphereGeometry args={[r, 16, 12, 0, Math.PI * 2, 0, Math.PI * theta]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  )

  switch (style) {
    case 'buzz':
      return cap(0.42, 1.008)
    case 'crop':
      return cap(0.5, 1.02, 0.88)
    case 'curly':
      return (
        <group>
          {cap(0.55, 1.05)}
          <mesh position={[0, r * 1.75, -0.02]} castShadow>
            <sphereGeometry args={[r * 0.5, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
          <mesh position={[-r * 0.55, r * 1.55, -0.02]} castShadow>
            <sphereGeometry args={[r * 0.42, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
          <mesh position={[r * 0.55, r * 1.55, -0.02]} castShadow>
            <sphereGeometry args={[r * 0.42, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
        </group>
      )
    case 'long':
      return (
        <group>
          {cap(0.6, 1.03)}
          <mesh position={[0, r * 0.35, -r * 0.75]} castShadow>
            <boxGeometry args={[r * 1.5, r * 1.7, r * 0.5]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
        </group>
      )
    case 'bun':
      return (
        <group>
          {cap(0.5, 1.02)}
          <mesh position={[0, r * 1.7, -r * 0.5]} castShadow>
            <sphereGeometry args={[r * 0.38, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.95} />
          </mesh>
        </group>
      )
    case 'short':
    default:
      return cap(0.55)
  }
}

/** A capsule limb segment hanging down (-Y) from its joint. */
function Segment({ length, radius, color }: { length: number; radius: number; color: string }) {
  return (
    <mesh position={[0, -length / 2, 0]} castShadow>
      <capsuleGeometry args={[radius, Math.max(0.01, length - radius * 2), 6, 14]} />
      <meshStandardMaterial color={color} roughness={0.72} />
    </mesh>
  )
}

/**
 * An articulated figure built from primitives, dressed from roster data: face
 * and hair from `appearance`, kit colors, surname + number on the back, boot
 * colors. The rig is centered at the hips (local origin); the parent
 * positions/orients the hips. All joints start in a neutral standing pose
 * (rotations 0) so animators only add deltas.
 */
export function Humanoid({
  refs,
  kit,
  gloves = false,
  skin = COLORS.skin,
  appearance,
  backName,
}: {
  refs: HumanoidRefs
  kit: Kit
  gloves?: boolean
  skin?: string
  appearance?: Appearance
  backName?: string
}) {
  // Destructured so JSX passes bare ref identifiers (keeps react-hooks/refs happy).
  const { hips, torso, head, armL, foreArmL, armR, foreArmR, legL, shinL, legR, shinR } = refs
  const face = useFaceTexture(skin, appearance)
  const backPrint = useBackPrint(kit, appearance, backName)
  const bootColor = appearance?.boots ?? '#15161a'

  const accent = kit.shorts // trim color for collar/cuffs

  const arm = (
    side: 'L' | 'R',
    shoulderRef: HumanoidRefs['armL'],
    elbowRef: HumanoidRefs['foreArmL'],
  ) => {
    const x = side === 'L' ? -BODY.shoulderX : BODY.shoulderX
    return (
      <group ref={shoulderRef} position={[x, BODY.shoulderY, 0]}>
        {/* shoulder cap smooths the joint */}
        <mesh castShadow>
          <sphereGeometry args={[BODY.limbR * 1.35, 10, 10]} />
          <meshStandardMaterial color={kit.jersey} roughness={0.75} />
        </mesh>
        <Segment length={BODY.upperArm} radius={BODY.limbR} color={kit.jersey} />
        {/* sleeve cuff */}
        <mesh position={[0, -BODY.upperArm + 0.035, 0]}>
          <cylinderGeometry args={[BODY.limbR * 1.06, BODY.limbR * 1.06, 0.04, 10]} />
          <meshStandardMaterial color={accent} roughness={0.75} />
        </mesh>
        <group ref={elbowRef} position={[0, -BODY.upperArm, 0]}>
          {/* elbow cap */}
          <mesh castShadow>
            <sphereGeometry args={[BODY.limbR * 0.95, 8, 8]} />
            <meshStandardMaterial color={gloves ? COLORS.glove : skin} roughness={0.8} />
          </mesh>
          <Segment length={BODY.foreArm} radius={BODY.limbR * 0.9} color={gloves ? COLORS.glove : skin} />
          <mesh position={[0, -BODY.foreArm, 0]} castShadow>
            <sphereGeometry args={[BODY.limbR * (gloves ? 1.5 : 1.1), 8, 8]} />
            <meshStandardMaterial color={gloves ? COLORS.glove : skin} roughness={0.8} />
          </mesh>
        </group>
      </group>
    )
  }

  const leg = (
    side: 'L' | 'R',
    hipRef: HumanoidRefs['legL'],
    kneeRef: HumanoidRefs['shinL'],
  ) => {
    const x = side === 'L' ? -BODY.hipX : BODY.hipX
    return (
      <group ref={hipRef} position={[x, -0.02, 0]}>
        {/* bare thigh under a shorts leg that stops mid-thigh — the visible
            skin between shorts and socks is what makes the legs read human */}
        <Segment length={BODY.thigh} radius={BODY.limbR * 1.02} color={skin} />
        <Segment length={BODY.thigh * 0.58} radius={BODY.limbR * 1.2} color={kit.shorts} />
        <group ref={kneeRef} position={[0, -BODY.thigh, 0]}>
          {/* knee */}
          <mesh castShadow>
            <sphereGeometry args={[BODY.limbR * 1.02, 10, 10]} />
            <meshStandardMaterial color={skin} roughness={0.8} />
          </mesh>
          {/* sock turnover just below the knee */}
          <mesh position={[0, -0.07, 0]}>
            <cylinderGeometry args={[BODY.limbR * 1.06, BODY.limbR * 1.06, 0.05, 12]} />
            <meshStandardMaterial color={accent} roughness={0.8} />
          </mesh>
          <Segment length={BODY.shin} radius={BODY.limbR} color={kit.socks} />
          {/* boot: heel block + tapered toe */}
          <mesh position={[0, -BODY.shin, 0.05]} castShadow>
            <boxGeometry args={[0.095, 0.075, 0.17]} />
            <meshStandardMaterial color={bootColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, -BODY.shin - 0.012, 0.16]} castShadow>
            <boxGeometry args={[0.085, 0.05, 0.09]} />
            <meshStandardMaterial color={bootColor} roughness={0.45} />
          </mesh>
        </group>
      </group>
    )
  }

  return (
    <group ref={hips}>
      {/* Pelvis — rounded, not a box */}
      <mesh position={[0, -0.03, 0]} scale={[1.35, 0.78, 0.95]} castShadow>
        <sphereGeometry args={[0.135, 14, 12]} />
        <meshStandardMaterial color={kit.shorts} roughness={0.8} />
      </mesh>

      <group ref={torso}>
        {/* Torso — tapered so the chest reads wider than it is deep */}
        <mesh position={[0, BODY.torso * 0.52, 0]} scale={[1.12, 1, 0.86]} castShadow>
          <capsuleGeometry args={[BODY.torsoR, BODY.torso * 0.7, 8, 18]} />
          <meshStandardMaterial color={kit.jersey} roughness={0.72} />
        </mesh>

        {/* Collar */}
        <mesh position={[0, BODY.shoulderY + 0.035, 0]}>
          <cylinderGeometry args={[0.078, 0.084, 0.035, 12]} />
          <meshStandardMaterial color={accent} roughness={0.75} />
        </mesh>

        {/* Name + number on the back (local -Z) */}
        {backPrint && (
          <mesh position={[0, BODY.torso * 0.55, -(BODY.torsoR + 0.006)]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.21, 0.26]} />
            <meshStandardMaterial map={backPrint} transparent roughness={0.75} />
          </mesh>
        )}

        {/* Head + neck */}
        <group ref={head} position={[0, BODY.shoulderY + BODY.neck, 0]}>
          {/* neck */}
          <mesh position={[0, -BODY.neck * 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.06, BODY.neck * 1.1, 10]} />
            <meshStandardMaterial color={skin} roughness={0.85} />
          </mesh>
          <mesh position={[0, BODY.headR * 0.9, 0]} castShadow>
            <sphereGeometry args={[BODY.headR, 24, 18]} />
            <meshStandardMaterial map={face} roughness={0.85} />
          </mesh>
          {/* ears */}
          <mesh position={[-BODY.headR * 0.98, BODY.headR * 0.9, 0]} castShadow>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color={skin} roughness={0.85} />
          </mesh>
          <mesh position={[BODY.headR * 0.98, BODY.headR * 0.9, 0]} castShadow>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color={skin} roughness={0.85} />
          </mesh>
          {/* nose */}
          <mesh position={[0, BODY.headR * 0.82, BODY.headR * 0.96]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color={skin} roughness={0.85} />
          </mesh>
          <Hair appearance={appearance} />
        </group>

        {arm('L', armL, foreArmL)}
        {arm('R', armR, foreArmR)}
      </group>

      {leg('L', legL, shinL)}
      {leg('R', legR, shinR)}
    </group>
  )
}
