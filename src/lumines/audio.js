// Synthesized soundtrack: every sound is scheduled up front on the AudioContext clock,
// so it is sample-accurate with the (deterministic) visual timeline.
import { BEAT, SWEEP_START, SWEEP_DUR, END } from './timeline.js'
import { COLS } from './board.js'

// C minor pentatonic across two octaves: rises left → right with the landing column.
const PENTA = [261.63, 311.13, 349.23, 392.0, 466.16]
const noteForCol = (col) => {
  const idx = Math.min(9, Math.floor((col / COLS) * 10))
  return PENTA[idx % 5] * (idx >= 5 ? 2 : 1)
}

const noiseCache = new WeakMap()
function noiseBuffer(ctx) {
  let buf = noiseCache.get(ctx)
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, buf)
  }
  return buf
}

function env(ctx, t, peak, attack, decay) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  return g
}

function kick(ctx, out, t, v = 0.9) {
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(150, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12)
  const g = env(ctx, t, v, 0.002, 0.28)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + 0.32)
}

function hat(ctx, out, t, v = 0.18) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 7000
  const g = env(ctx, t, v, 0.001, 0.05)
  src.connect(hp).connect(g).connect(out)
  src.start(t, Math.random() * 0.5)
  src.stop(t + 0.08)
}

function blip(ctx, out, t, freq, v = 0.16) {
  for (const [type, mult, gain] of [['triangle', 1, v], ['sine', 2, v * 0.35]]) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq * mult
    const g = env(ctx, t, gain, 0.004, 0.16)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + 0.2)
  }
}

function whoosh(ctx, out, t, dur) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  src.loop = true
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 1.2
  bp.frequency.setValueAtTime(300, t)
  bp.frequency.exponentialRampToValueAtTime(5000, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.16, t + dur * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1)
  src.connect(bp).connect(g).connect(out)
  src.start(t)
  src.stop(t + dur + 0.15)
}

function chord(ctx, out, t, freqs, dur, v = 0.06) {
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2200
  lp.connect(out)
  for (const f of freqs) {
    for (const detune of [-6, 6]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = f
      o.detune.value = detune
      const g = env(ctx, t, v / 2, 0.01, dur)
      o.connect(g).connect(lp)
      o.start(t)
      o.stop(t + dur + 0.05)
    }
  }
}

export function createAudioContext() {
  const AC = window.AudioContext || window.webkitAudioContext
  return AC ? new AC() : null
}

/** Schedules one full run starting at audio time t0. Returns a stop() function. */
export function scheduleRun(ctx, choreo, t0) {
  const bus = ctx.createGain()
  bus.gain.value = 0.6
  const comp = ctx.createDynamicsCompressor()
  bus.connect(comp).connect(ctx.destination)

  // Beat: kick on every beat, hat on the off-beats (2 bars)
  for (let b = 0; b < 8; b++) {
    kick(ctx, bus, t0 + b * BEAT)
    hat(ctx, bus, t0 + b * BEAT + BEAT / 2)
  }
  // One in-key blip per 16th-note tick that has landings
  for (const tick of choreo.ticks) blip(ctx, bus, t0 + tick.t, noteForCol(tick.col))
  // Sweep: whoosh + chord stabs on each beat of the sweep
  whoosh(ctx, bus, t0 + SWEEP_START, SWEEP_DUR)
  chord(ctx, bus, t0 + SWEEP_START, [261.63, 311.13, 392.0], 0.4)       // Cm
  chord(ctx, bus, t0 + SWEEP_START + BEAT, [233.08, 293.66, 349.23], 0.4) // Bb
  // Resolve
  kick(ctx, bus, t0 + END)
  chord(ctx, bus, t0 + END, [130.81, 261.63, 311.13, 392.0], 1.4, 0.07)

  return () => {
    const now = ctx.currentTime
    bus.gain.cancelScheduledValues(now)
    bus.gain.setTargetAtTime(0, now, 0.02)
    setTimeout(() => bus.disconnect(), 300)
  }
}
