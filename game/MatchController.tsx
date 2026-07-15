'use client'

import { useEffect } from 'react'

import { audio } from './audio'
import { MATCH, REPLAY, STRIKE_DELAY } from './constants'
import { cheer, kickRec, replay } from './refs'
import { kickIsDecisive, useGame } from './store'

/** Mobile haptic tap — quietly does nothing where unsupported. */
function buzz(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern)
    } catch {
      // some browsers throw outside user gestures — ignore
    }
  }
}

/**
 * Non-visual match driver: fires the AI's shot after a windup, auto-advances
 * after a kick result, and plays SFX / stirs the crowd on phase transitions.
 */
export function MatchController() {
  const phase = useGame((s) => s.phase)
  const soundOn = useGame((s) => s.soundOn)
  const musicOn = useGame((s) => s.musicOn)

  useEffect(() => {
    audio.setMuted(!soundOn)
  }, [soundOn])

  // Menu music: plays over the menus, hands off to the crowd at kickoff.
  useEffect(() => {
    audio.setMusic(phase === 'intro' && musicOn && soundOn)
  }, [phase, musicOn, soundOn])

  useEffect(() => {
    const { lastResult, taker } = useGame.getState()

    let kickTimer: ReturnType<typeof setTimeout> | undefined
    let replayTimer: ReturnType<typeof setTimeout> | undefined
    let pulse: ReturnType<typeof setInterval> | undefined

    if (phase === 'shoot-flight' || phase === 'keep-flight') {
      // The boot meets the ball at the end of the run-up, not at input time.
      kickTimer = setTimeout(() => {
        audio.kick()
        buzz(25)
      }, STRIKE_DELAY * 1000)
      cheer(0.3) // crowd rises as the taker runs in
    } else if (phase === 'shoot-ready' || phase === 'keep-ready' || phase === 'dive-pick') {
      if (phase !== 'dive-pick') audio.peep() // referee signals the kick
      // A decisive kick gets a heartbeat under it — hold your nerve.
      if (kickIsDecisive(useGame.getState())) {
        audio.heartbeat()
        pulse = setInterval(() => audio.heartbeat(), 1200)
      }
    } else if (phase === 'kick-result') {
      if (lastResult === 'goal') {
        audio.goal()
        buzz([30, 60, 90])
        cheer(taker === 'player' ? 1 : 0.6)
      } else if (lastResult === 'save') {
        audio.save()
        buzz(60)
        cheer(taker === 'ai' ? 0.9 : 0.45)
      } else if (lastResult === 'miss') {
        audio.miss()
        buzz(40)
        cheer(taker === 'ai' ? 0.7 : 0.25)
      }
      // Goals and saves earn the broadcast treatment: banner beat, then the
      // finish again in slow motion from the goal-side camera.
      if (lastResult === 'goal' || lastResult === 'save') {
        replayTimer = setTimeout(() => {
          const frames = kickRec.frames
          if (frames.length < 2) return
          const first = frames[0].t
          const last = frames[frames.length - 1].t
          // Center the slow-mo window on the decisive moment — the dive or the
          // line crossing — not on the ball rolling clear afterwards.
          const t0 = Math.max(first, Math.min(kickRec.actionT - 0.75, last - 0.4))
          const end = Math.min(last, kickRec.actionT + 0.6)
          replay.t0 = t0
          replay.dur = Math.max(0.3, end - t0)
          replay.start = performance.now() / 1000
          audio.swish()
          useGame.getState().setReplaying(true)
        }, REPLAY.banner * 1000)
      }
    } else if (phase === 'match-over') {
      const { winner, mode } = useGame.getState()
      // On a shared-device duel someone in the room won — celebrate.
      audio.matchEnd(winner === 'draw' ? 'draw' : mode === 'duel' || winner === 'player' ? 'win' : 'lose')
      buzz(winner === 'player' || mode === 'duel' ? [40, 70, 40, 70, 140] : 80)
      cheer(1)
      // Let the full-time surge breathe before the crowd fades out.
      kickTimer = setTimeout(() => audio.stopCrowd(), 4200)
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    if (phase === 'keep-ready' && useGame.getState().mode !== 'online') {
      // Online keep-ready waits for the opponent's real shot instead.
      timer = setTimeout(() => useGame.getState().aiShoot(), MATCH.aiWindup * 1000)
    } else if (phase === 'kick-result') {
      const hold =
        lastResult === 'goal' || lastResult === 'save'
          ? REPLAY.banner + REPLAY.window / REPLAY.speed + REPLAY.tail
          : MATCH.resultHold
      timer = setTimeout(() => useGame.getState().nextKick(), hold * 1000)
    }
    return () => {
      if (timer) clearTimeout(timer)
      if (kickTimer) clearTimeout(kickTimer)
      if (replayTimer) clearTimeout(replayTimer)
      if (pulse) clearInterval(pulse)
      useGame.getState().setReplaying(false)
    }
  }, [phase])

  return null
}
