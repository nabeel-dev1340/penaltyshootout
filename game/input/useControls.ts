'use client'

import { useCallback, useRef } from 'react'

import { audio } from '../audio'
import { useGame } from '../store'

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

/**
 * Pointer controls for attacking (`shoot-ready`): drag toward the target —
 * direction + power — release to shoot. Defending input lives in the scene
 * (DiveCatcher raycasts the pointer onto the goal plane), so taps land exactly
 * where you point. Intro and match-over are driven by HUD buttons; kick
 * results auto-advance.
 */
export function useControls() {
  const drag = useRef<{ x: number; y: number; unit: number } | null>(null)

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    audio.ensure()
    // A press on a HUD control is a click, not the start of an aim drag —
    // capturing it would retarget the pointerup and swallow the button.
    if ((e.target as HTMLElement).closest?.('button')) return
    const { phase, beginAim } = useGame.getState()
    if (phase === 'shoot-ready') {
      const rect = e.currentTarget.getBoundingClientRect()
      drag.current = {
        x: e.clientX,
        y: e.clientY,
        unit: Math.min(rect.width, rect.height) * 0.35,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
      beginAim()
    }
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const up = d.y - e.clientY // screen Y is inverted; dragging up is positive
    const nx = clamp(dx / d.unit, -1, 1)
    const ny = clamp(up / d.unit, 0, 1)
    const power = clamp(Math.hypot(dx, up) / (d.unit * 1.15), 0, 1)
    useGame.getState().updateAim({ nx, ny, power })
  }, [])

  const endDrag = useCallback((e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    drag.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // capture may already be gone; ignore
    }
    const { aim, fireShot, cancelAim } = useGame.getState()
    if (aim.power < 0.08) cancelAim()
    else fireShot()
  }, [])

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  }
}
