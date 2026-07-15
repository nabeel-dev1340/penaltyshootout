'use client'

import { useMemo } from 'react'
import * as THREE from 'three'

import { COLORS, GOAL_LINE_Z, MARKINGS, SPOT_Z } from '../constants'
import { useGame } from '../store'
import { venueById, type Venue } from '../venues'

const Y = 0.006 // markings float just above the grass
const DEG = Math.PI / 180

/** A painted line on the pitch. `along` is its long axis. */
function Line({
  length,
  along,
  position,
}: {
  length: number
  along: 'x' | 'z'
  position: [number, number]
}) {
  const args: [number, number] = along === 'x' ? [length, 0.12] : [0.12, length]
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[position[0], Y, position[1]]}>
      <planeGeometry args={args} />
      <meshStandardMaterial color={COLORS.line} />
    </mesh>
  )
}

/**
 * The whole pitch surface baked into one texture: mowing stripes, per-pixel
 * blade noise, worn turf in the goalmouth / on the spot / along the run-up,
 * and a darker vignette toward the fog. One opaque mesh, no overdraw.
 *
 * Canvas mapping: x ∈ [-35, 35] → u, z ∈ [-49, 41] → v (plane is 70×90 at
 * z-center -4, rotated flat, so v=0 is the far/north edge).
 */
function makeGrassTexture(venue: Venue) {
  const W = 512
  const H = 1024
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const toY = (z: number) => ((z + 49) / 90) * H
  const toX = (x: number) => ((x + 35) / 70) * W

  ctx.fillStyle = venue.grass
  ctx.fillRect(0, 0, W, H)

  // Mowing bands: 2.4 m stripes.
  const bands = Math.ceil(90 / 2.4)
  const bandH = H / bands
  ctx.fillStyle = venue.grassStripe
  ctx.globalAlpha = 0.55
  for (let i = 0; i < bands; i += 2) ctx.fillRect(0, i * bandH, W, bandH)

  // Blade noise — fine speckle so the surface doesn't read as plastic.
  // Seeded PRNG (mulberry32) keeps the turf deterministic across renders.
  let seed = 0x9e3779b9
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff' : '#0a2410'
    ctx.globalAlpha = 0.045
    ctx.fillRect(rand() * W, rand() * H, 2, 2)
  }

  // Worn turf: goalmouth, penalty spot, and the run-up path.
  const wear = (x: number, z: number, rx: number, ry: number, a: number) => {
    const g = ctx.createRadialGradient(toX(x), toY(z), 1, toX(x), toY(z), rx)
    g.addColorStop(0, `rgba(122, 101, 52, ${a})`)
    g.addColorStop(1, 'rgba(122, 101, 52, 0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = g
    ctx.save()
    ctx.translate(toX(x), toY(z))
    ctx.scale(1, ry / rx)
    ctx.translate(-toX(x), -toY(z))
    ctx.beginPath()
    ctx.arc(toX(x), toY(z), rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  wear(0, GOAL_LINE_Z + 0.6, 90, 26, 0.34) // goalmouth
  wear(0, SPOT_Z, 26, 18, 0.4) // the spot
  wear(0.4, SPOT_Z + 0.9, 40, 26, 0.18) // run-up scuffing

  // Vignette so the pitch melts into the night at the edges.
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.45, H * 0.62)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, venue.vignette)
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)

  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 8
  return tex
}

function useGrassTexture(venue: Venue) {
  return useMemo(() => makeGrassTexture(venue), [venue])
}

export function Pitch() {
  const boxFrontZ = GOAL_LINE_Z + MARKINGS.boxDepth
  const sixFrontZ = GOAL_LINE_Z + MARKINGS.sixDepth
  const venue = venueById(useGame((s) => s.venueId))
  const grass = useGrassTexture(venue)

  return (
    <group>
      {/* Grass (stripes baked into the texture) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]} receiveShadow>
        <planeGeometry args={[70, 90]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>

      {/* Goal line */}
      <Line along="x" length={24} position={[0, GOAL_LINE_Z]} />

      {/* 18-yard box */}
      <Line along="z" length={MARKINGS.boxDepth} position={[-MARKINGS.boxHalfWidth, (GOAL_LINE_Z + boxFrontZ) / 2]} />
      <Line along="z" length={MARKINGS.boxDepth} position={[MARKINGS.boxHalfWidth, (GOAL_LINE_Z + boxFrontZ) / 2]} />
      <Line along="x" length={MARKINGS.boxHalfWidth * 2} position={[0, boxFrontZ]} />

      {/* 6-yard box */}
      <Line along="z" length={MARKINGS.sixDepth} position={[-MARKINGS.sixHalfWidth, (GOAL_LINE_Z + sixFrontZ) / 2]} />
      <Line along="z" length={MARKINGS.sixDepth} position={[MARKINGS.sixHalfWidth, (GOAL_LINE_Z + sixFrontZ) / 2]} />
      <Line along="x" length={MARKINGS.sixHalfWidth * 2} position={[0, sixFrontZ]} />

      {/* The "D" — penalty arc, centered on the spot, only the part outside the box */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, Y, SPOT_Z]}>
        <ringGeometry args={[MARKINGS.arcRadius - 0.06, MARKINGS.arcRadius + 0.06, 48, 1, 217 * DEG, 106 * DEG]} />
        <meshStandardMaterial color={COLORS.line} side={2} />
      </mesh>

      {/* Penalty spot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, Y, SPOT_Z]}>
        <circleGeometry args={[0.12, 24]} />
        <meshStandardMaterial color={COLORS.line} />
      </mesh>
    </group>
  )
}
