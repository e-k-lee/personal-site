// Musical timeline: 120 BPM, whole intro = 2 bars (8 beats = 4s).
export const BPM = 120
export const BEAT = 60 / BPM            // 0.5s
export const SIXTEENTH = BEAT / 4       // 0.125s

export const GRID_FADE = 0.25           // board grid fades in
export const DROP_START = 0.5           // first landing (tick 0)
export const DROP_TICKS = 14            // landings spread over ticks 0..14
export const MARK_START = 2.25          // background blocks become "matched"
export const SWEEP_START = 2.75         // timeline bar enters
export const SWEEP_DUR = 2 * BEAT       // bar crosses the board in 2 beats
export const SWEEP_END = SWEEP_START + SWEEP_DUR
export const END = 4.0

// Physics / geometry (cell units)
export const G = 120                    // gravity, cells/s²
export const HEADROOM = 4               // rows of space above the board for falling pieces
export const SPAWN_Y = -HEADROOM        // top row of a piece when it spawns

// Micro-animation durations
export const LAND_SQUASH_DUR = 0.14
export const CLEAR_DUR = 0.18
export const LOCK_POP_DUR = 0.25

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3)
export const easeInQuad = (p) => p * p
export const easeOutBack = (p) => {
  const c1 = 1.70158, c3 = c1 + 1
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2)
}
