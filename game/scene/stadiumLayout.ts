import { STADIUM } from '../constants'

/** One straight stand around the bowl: inner-edge center, facing, and length. */
export interface StandDef {
  x: number
  z: number
  rotY: number
  length: number
  crowd: 'home' | 'away' | 'neutral'
}

const midZ = (STADIUM.northZ + STADIUM.southZ) / 2
const endLen = 2 * STADIUM.sideX + 6 // stands behind each goal-line direction
const sideLen = STADIUM.southZ - STADIUM.northZ + 6

/** The four stands. Rows step outward (local -Z) and up from the inner edge. */
export const STANDS: StandDef[] = [
  { x: 0, z: STADIUM.northZ, rotY: 0, length: endLen, crowd: 'away' }, // behind the goal
  { x: 0, z: STADIUM.southZ, rotY: Math.PI, length: endLen, crowd: 'home' }, // behind the shooter
  { x: STADIUM.sideX, z: midZ, rotY: -Math.PI / 2, length: sideLen, crowd: 'neutral' },
  { x: -STADIUM.sideX, z: midZ, rotY: Math.PI / 2, length: sideLen, crowd: 'neutral' },
]

/** Local seating height + depth of row `i` (before the stand transform). */
export function rowLocal(i: number) {
  return {
    y: STADIUM.wallH + STADIUM.rowRise * i,
    z: -(STADIUM.rowDepth * (i + 0.5) + 0.6), // recede from the inner edge
  }
}

/** Transform a point in a stand's local frame to world space. */
export function standToWorld(
  s: StandDef,
  lx: number,
  y: number,
  lz: number,
): [number, number, number] {
  const c = Math.cos(s.rotY)
  const sn = Math.sin(s.rotY)
  return [s.x + lx * c + lz * sn, y, s.z - lx * sn + lz * c]
}
