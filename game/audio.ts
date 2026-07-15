'use client'

/**
 * Procedural sound engine on the Web Audio API — no audio assets, works
 * offline, ships as code like everything else in the game.
 *
 * Architecture: three buses (sfx / crowd / music) feed a master gain and a
 * gentle compressor for loudness and punch. The crowd is two looping noise
 * layers (murmur + excitement) whose levels swell with events; SFX are layered
 * synth one-shots; the menu music is a step-sequenced synthwave loop (kick,
 * hats, bass, chord stabs, arp) scheduled with look-ahead timing.
 *
 * The whole thing sits behind a small interface (`ensure`, `kick`, `goal`, …)
 * so it could be swapped for recorded SFX later without touching callers.
 * Must be kicked off from a user gesture (browser autoplay policy).
 */

let ctx: AudioContext | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null
let crowdBus: GainNode | null = null
let musicBus: GainNode | null = null
let muted = false

const LEVELS = { master: 0.55, sfx: 0.9, crowd: 0.8, music: 0.34 } as const

function ensure() {
  if (ctx) return ctx
  if (typeof window === 'undefined') return null
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()

  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.knee.value = 24
  comp.ratio.value = 4
  comp.attack.value = 0.004
  comp.release.value = 0.18
  comp.connect(ctx.destination)

  master = ctx.createGain()
  master.gain.value = muted ? 0 : LEVELS.master
  master.connect(comp)

  sfxBus = ctx.createGain()
  sfxBus.gain.value = LEVELS.sfx
  sfxBus.connect(master)
  crowdBus = ctx.createGain()
  crowdBus.gain.value = LEVELS.crowd
  crowdBus.connect(master)
  musicBus = ctx.createGain()
  musicBus.gain.value = LEVELS.music
  musicBus.connect(master)

  if (wantMusic) startMusic()
  return ctx
}

/* ------------------------------------------------------------ primitives */

let noiseCache: AudioBuffer | null = null
function noise() {
  const c = ctx!
  if (noiseCache && noiseCache.sampleRate === c.sampleRate) return noiseCache
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = buf.getChannelData(0)
  // Pink-ish noise (Paul Kellet's economy filter) — softer than white.
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + w * 0.099046
    b1 = 0.963 * b1 + w * 0.2965164
    b2 = 0.57 * b2 + w * 1.0526913
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.28
  }
  noiseCache = buf
  return buf
}

interface ToneOpts {
  freq: number
  dur: number
  type?: OscillatorType
  gain?: number
  slideTo?: number
  at?: number // absolute ctx time; defaults to now
  attack?: number
  detune?: number
  bus?: GainNode | null
  lowpass?: number
}

function tone(o: ToneOpts) {
  const c = ensure()
  const bus = o.bus ?? sfxBus
  if (!c || !bus) return
  const t = o.at ?? c.currentTime
  const osc = c.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.freq, t)
  if (o.detune) osc.detune.value = o.detune
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slideTo), t + o.dur)
  const g = c.createGain()
  const gain = o.gain ?? 0.3
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + (o.attack ?? 0.008))
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur)
  let head: AudioNode = osc
  if (o.lowpass) {
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = o.lowpass
    osc.connect(lp)
    head = lp
  }
  head.connect(g)
  g.connect(bus)
  osc.start(t)
  osc.stop(t + o.dur + 0.05)
}

interface BurstOpts {
  dur: number
  gain: number
  freq: number
  q?: number
  at?: number
  attack?: number // 0 → percussive, >0 → swell to peak then decay
  freqTo?: number
  bus?: GainNode | null
}

/** Filtered noise burst — impacts, crowd swells, groans. */
function burst(o: BurstOpts) {
  const c = ensure()
  const bus = o.bus ?? sfxBus
  if (!c || !bus) return
  const t = o.at ?? c.currentTime
  const src = c.createBufferSource()
  src.buffer = noise()
  src.loop = true
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.setValueAtTime(o.freq, t)
  if (o.freqTo) bp.frequency.exponentialRampToValueAtTime(o.freqTo, t + o.dur)
  bp.Q.value = o.q ?? 1
  const g = c.createGain()
  const a = o.attack ?? 0.002
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.gain, t + Math.max(0.002, a))
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur)
  src.connect(bp)
  bp.connect(g)
  g.connect(bus)
  src.start(t)
  src.stop(t + o.dur + 0.05)
}

/** Referee whistle with the classic rolling-pea flutter. */
function refWhistle(dur: number, gain: number, at?: number) {
  const c = ensure()
  if (!c || !sfxBus) return
  const t = at ?? c.currentTime
  const osc = c.createOscillator()
  osc.type = 'square'
  osc.frequency.value = 2350
  const osc2 = c.createOscillator()
  osc2.type = 'square'
  osc2.frequency.value = 2635 // beating partner — gives the shrill edge
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.setValueAtTime(gain, t + dur - 0.03)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  // Flutter: ~36 Hz amplitude wobble from the pea.
  const lfo = c.createOscillator()
  lfo.frequency.value = 36
  const lfoGain = c.createGain()
  lfoGain.gain.value = gain * 0.55
  lfo.connect(lfoGain)
  lfoGain.connect(g.gain)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 5200
  osc.connect(lp)
  osc2.connect(lp)
  lp.connect(g)
  g.connect(sfxBus)
  osc.start(t)
  osc2.start(t)
  lfo.start(t)
  osc.stop(t + dur + 0.02)
  osc2.stop(t + dur + 0.02)
  lfo.stop(t + dur + 0.02)
}

/* ----------------------------------------------------------------- crowd */

interface CrowdLayers {
  murmur: GainNode
  excite: GainNode
  nodes: AudioScheduledSourceNode[]
}
let crowd: CrowdLayers | null = null

function startCrowd() {
  const c = ensure()
  if (!c || !crowdBus || crowd) return
  const nodes: AudioScheduledSourceNode[] = []

  // Base murmur — low rumble of thousands of voices.
  const src1 = c.createBufferSource()
  src1.buffer = noise()
  src1.loop = true
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420
  const murmur = c.createGain()
  murmur.gain.value = 0.0001
  murmur.gain.setTargetAtTime(0.09, c.currentTime, 1.5)
  src1.connect(lp)
  lp.connect(murmur)
  murmur.connect(crowdBus)
  src1.start()
  nodes.push(src1)

  // Excitement layer — voice-band noise that breathes with a slow LFO so the
  // stadium never sounds static, and surges on events via crowdSwell().
  const src2 = c.createBufferSource()
  src2.buffer = noise()
  src2.loop = true
  src2.playbackRate.value = 1.31 // decorrelate from the murmur layer
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 950
  bp.Q.value = 0.55
  const excite = c.createGain()
  excite.gain.value = 0.0001
  excite.gain.setTargetAtTime(0.02, c.currentTime, 2)
  const lfo = c.createOscillator()
  lfo.frequency.value = 0.13
  const lfoG = c.createGain()
  lfoG.gain.value = 0.008
  lfo.connect(lfoG)
  lfoG.connect(excite.gain)
  src2.connect(bp)
  bp.connect(excite)
  excite.connect(crowdBus)
  src2.start()
  lfo.start()
  nodes.push(src2, lfo)

  crowd = { murmur, excite, nodes }
}

function stopCrowd() {
  if (!crowd || !ctx) return
  const { murmur, excite, nodes } = crowd
  murmur.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4)
  excite.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4)
  for (const n of nodes) n.stop(ctx.currentTime + 1.5)
  crowd = null
}

/** Surge the crowd's excitement layer: 1 = full-throated eruption. */
function crowdSwell(intensity: number, fall = 2.2) {
  if (!crowd || !ctx) return
  const t = ctx.currentTime
  const peak = 0.02 + intensity * 0.16
  crowd.excite.gain.cancelScheduledValues(t)
  crowd.excite.gain.setTargetAtTime(peak, t, 0.08)
  crowd.excite.gain.setTargetAtTime(0.02, t + 0.5, fall)
  crowd.murmur.gain.setTargetAtTime(0.09 + intensity * 0.05, t, 0.1)
  crowd.murmur.gain.setTargetAtTime(0.09, t + 0.5, fall)
}

/* ----------------------------------------------------------------- music */

// A-minor synth anthem, 116 BPM, 2-bar loop of 16th steps.
const BPM = 116
const STEP = 60 / BPM / 4
const NOTE: Record<string, number> = {
  A1: 55, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98, A2: 110,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25,
}
// Chord per half-bar across a 4-chord progression: Am → F → C → G.
const CHORDS: number[][] = [
  [NOTE.A2, NOTE.C4, NOTE.E4, NOTE.A3],
  [NOTE.F2, NOTE.C4, NOTE.F3, NOTE.A3],
  [NOTE.C3, NOTE.E4, NOTE.G3, NOTE.C4],
  [NOTE.G2, NOTE.D4, NOTE.G3, NOTE.C4],
]
const BASS: (number | 0)[] = [1, 0, 0, 1, 0, 0, 1, 0] // per-8th gate pattern
const ARP: number[] = [0, 1, 2, 3, 2, 1] // chord-tone cycle for the lead

interface MusicState {
  timer: ReturnType<typeof setInterval>
  nextTime: number
  step: number
}
let music: MusicState | null = null
let wantMusic = false

function scheduleStep(step: number, t: number) {
  const bar = Math.floor(step / 16) % 4
  const s16 = step % 16
  const prog = CHORDS[Math.floor(step / 8) % 4] // active chord (changes each half-bar)

  // Kick — four on the floor.
  if (s16 % 4 === 0) {
    tone({ freq: 130, slideTo: 42, dur: 0.16, type: 'sine', gain: 0.5, at: t, bus: musicBus })
  }
  // Hats — offbeats, with a lighter tick on the 16th before.
  if (s16 % 4 === 2) {
    burst({ dur: 0.05, gain: 0.12, freq: 8000, q: 1.4, at: t, bus: musicBus })
  } else if (s16 % 4 === 3 && bar >= 2) {
    burst({ dur: 0.03, gain: 0.05, freq: 9000, q: 1.4, at: t, bus: musicBus })
  }
  // Bass — root notes gated on an 8th pattern, octave pop on bar ends.
  if (s16 % 2 === 0 && BASS[(s16 / 2) % 8]) {
    const root = prog[0]
    const up = s16 === 14
    tone({
      freq: up ? root * 2 : root,
      dur: 0.22,
      type: 'sawtooth',
      gain: 0.2,
      at: t,
      lowpass: 420,
      attack: 0.004,
      bus: musicBus,
    })
  }
  // Chord stab on the half-bar — two detuned saws, filtered dark.
  if (s16 === 0 || s16 === 8) {
    for (const f of prog.slice(1)) {
      tone({ freq: f, dur: 0.32, type: 'sawtooth', gain: 0.055, at: t, lowpass: 1400, detune: -7, bus: musicBus })
      tone({ freq: f, dur: 0.32, type: 'sawtooth', gain: 0.055, at: t, lowpass: 1400, detune: 7, bus: musicBus })
    }
  }
  // Lead arp — bars 3 & 4 only, so the loop breathes.
  if (bar >= 2 && s16 % 2 === 1) {
    const tones = [prog[1], prog[2], prog[3], prog[2]]
    const f = tones[ARP[Math.floor(step / 2) % ARP.length] % tones.length]
    tone({ freq: f * 2, dur: 0.14, type: 'triangle', gain: 0.07, at: t, bus: musicBus })
  }
}

function startMusic() {
  wantMusic = true
  const c = ensure()
  if (!c || music) return
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(LEVELS.music, ctx.currentTime, 0.3)
  const state: MusicState = { timer: 0 as unknown as ReturnType<typeof setInterval>, nextTime: c.currentTime + 0.06, step: 0 }
  state.timer = setInterval(() => {
    if (!ctx) return
    // Look-ahead scheduler: keep ~0.15 s of audio queued.
    while (state.nextTime < ctx.currentTime + 0.15) {
      scheduleStep(state.step, state.nextTime)
      state.step = (state.step + 1) % 64
      state.nextTime += STEP
    }
  }, 30)
  music = state
}

function stopMusic() {
  wantMusic = false
  if (!music) return
  clearInterval(music.timer)
  music = null
  // Let scheduled tails ring out under a quick fade, then restore bus level.
  if (musicBus && ctx) {
    const bus = musicBus
    bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12)
    setTimeout(() => {
      if (ctx && bus === musicBus && !music) bus.gain.value = LEVELS.music
    }, 900)
  }
}

/* ------------------------------------------------------------------- api */

export const audio = {
  ensure() {
    const c = ensure()
    if (c && c.state === 'suspended') c.resume()
  },

  setMuted(m: boolean) {
    muted = m
    if (master && ctx) master.gain.setTargetAtTime(m ? 0 : LEVELS.master, ctx.currentTime, 0.02)
  },

  /** Menu music on/off — safe to call before the AudioContext exists. */
  setMusic(on: boolean) {
    if (on) startMusic()
    else stopMusic()
  },

  kick() {
    tone({ freq: 170, slideTo: 48, dur: 0.18, type: 'sine', gain: 0.7 }) // thump body
    burst({ dur: 0.045, gain: 0.5, freq: 2600, q: 0.7 }) // boot leather snap
    burst({ dur: 0.09, gain: 0.25, freq: 420, q: 0.9 }) // low follow-through
  },

  goal() {
    // Stadium eruption + airhorn + rising three-note fanfare.
    crowdSwell(1, 3)
    burst({ dur: 1.8, gain: 0.4, freq: 850, q: 0.5, attack: 0.12 })
    burst({ dur: 1.4, gain: 0.22, freq: 1900, q: 0.6, attack: 0.09 })
    const c = ctx
    const t = c ? c.currentTime : 0
    tone({ freq: 415, slideTo: 440, dur: 0.7, type: 'sawtooth', gain: 0.1, lowpass: 2400, at: t + 0.05 })
    tone({ freq: 208, slideTo: 220, dur: 0.7, type: 'square', gain: 0.06, lowpass: 1400, at: t + 0.05 })
    tone({ freq: 523.25, dur: 0.14, type: 'triangle', gain: 0.3, at: t + 0.16 })
    tone({ freq: 659.25, dur: 0.14, type: 'triangle', gain: 0.3, at: t + 0.3 })
    tone({ freq: 783.99, dur: 0.3, type: 'triangle', gain: 0.32, at: t + 0.44 })
  },

  save() {
    crowdSwell(0.75, 2)
    tone({ freq: 130, slideTo: 75, dur: 0.13, type: 'sine', gain: 0.55 })
    // The whole ground goes "OOH!" — swell up then choke.
    burst({ dur: 0.75, gain: 0.34, freq: 520, q: 0.8, attack: 0.1, freqTo: 380 })
    burst({ dur: 0.5, gain: 0.14, freq: 1300, q: 0.9, attack: 0.08 })
  },

  miss() {
    crowdSwell(0.45, 1.6)
    // Collective groan, sagging in pitch.
    burst({ dur: 0.9, gain: 0.3, freq: 700, q: 0.7, attack: 0.09, freqTo: 300 })
    tone({ freq: 300, slideTo: 145, dur: 0.5, type: 'sawtooth', gain: 0.07, lowpass: 900 })
  },

  /** Gloves meeting the ball — a dull leathery thump. */
  punch() {
    tone({ freq: 140, slideTo: 70, dur: 0.1, type: 'sine', gain: 0.5 })
    burst({ dur: 0.05, gain: 0.4, freq: 1200, q: 0.8 })
  },

  /** Woodwork — a metallic clang with a short ring. */
  post() {
    tone({ freq: 880, slideTo: 640, dur: 0.18, type: 'triangle', gain: 0.45 })
    tone({ freq: 1320, slideTo: 900, dur: 0.12, type: 'sine', gain: 0.25 })
    burst({ dur: 0.04, gain: 0.3, freq: 3200, q: 1.2 })
  },

  whistle() {
    refWhistle(0.55, 0.16)
  },

  /** Low double-thump under decisive kicks — lub-dub. */
  heartbeat() {
    const c = ensure()
    if (!c) return
    const t = c.currentTime
    tone({ freq: 62, slideTo: 40, dur: 0.14, type: 'sine', gain: 0.4, at: t })
    tone({ freq: 55, slideTo: 38, dur: 0.16, type: 'sine', gain: 0.3, at: t + 0.19 })
  },

  /** Broadcast transition whoosh into the replay. */
  swish() {
    burst({ dur: 0.4, gain: 0.18, freq: 500, freqTo: 4200, q: 0.9, attack: 0.12 })
  },

  /** Single short referee peep — "take the kick". */
  peep() {
    refWhistle(0.13, 0.12)
  },

  /** Full-time flourish from the local player's perspective. */
  matchEnd(outcome: 'win' | 'lose' | 'draw') {
    const c = ensure()
    if (!c) return
    const t = c.currentTime
    refWhistle(0.16, 0.14, t)
    refWhistle(0.16, 0.14, t + 0.24)
    refWhistle(0.7, 0.15, t + 0.48)
    if (outcome === 'win') {
      crowdSwell(1, 4)
      // Triumphant major fanfare: C E G C, then the full chord held.
      const seq = [523.25, 659.25, 783.99, 1046.5]
      seq.forEach((f, i) =>
        tone({ freq: f, dur: 0.22, type: 'triangle', gain: 0.3, at: t + 0.7 + i * 0.16 }),
      )
      for (const f of [523.25, 659.25, 783.99, 1046.5]) {
        tone({ freq: f, dur: 1.3, type: 'sawtooth', gain: 0.05, lowpass: 2200, at: t + 1.34 })
        tone({ freq: f, dur: 1.3, type: 'triangle', gain: 0.12, at: t + 1.34 })
      }
      burst({ dur: 2.2, gain: 0.3, freq: 900, q: 0.5, attack: 0.2, at: t + 0.6 })
    } else if (outcome === 'lose') {
      crowdSwell(0.3, 1.5)
      // Deflated minor descent.
      const seq = [392, 349.23, 311.13, 261.63]
      seq.forEach((f, i) =>
        tone({ freq: f, dur: 0.42, type: 'triangle', gain: 0.16, at: t + 0.7 + i * 0.34, lowpass: 1600 }),
      )
    } else {
      crowdSwell(0.4, 2)
      tone({ freq: 392, dur: 0.3, type: 'triangle', gain: 0.18, at: t + 0.7 })
      tone({ freq: 392, dur: 0.5, type: 'triangle', gain: 0.18, at: t + 1.1 })
    }
  },

  startCrowd,
  stopCrowd,
}
