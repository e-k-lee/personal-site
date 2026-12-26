import { COLS, ROWS, BG } from './board.js'
import {
  SIXTEENTH, DROP_START, G, SPAWN_Y, SWEEP_START, SWEEP_DUR,
} from './timeline.js'

const PIECE_COLS = COLS / 2 // 16
const PIECE_ROWS = ROWS / 2 // 5

// Small seeded PRNG so each run is reproducible from its seed.
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const fallTime = (landY) => Math.sqrt((2 * (landY - SPAWN_Y)) / G)

// The 4 cell kinds of a piece: [TL, TR, BL, BR]
function cellsOf(board, px, landY) {
  const out = []
  for (let dy = 0; dy < 2; dy++)
    for (let dx = 0; dx < 2; dx++)
      out.push(board[(landY + dy) * COLS + px * 2 + dx])
  return out
}

// Each piece must land at least one tick after the piece below it.
function enforceMonotonicPerColumn(pieces) {
  for (let px = 0; px < PIECE_COLS; px++) {
    const col = pieces.filter((p) => p.px === px).sort((a, b) => a.py - b.py)
    for (let i = 1; i < col.length; i++) {
      if (col[i].tick <= col[i - 1].tick) col[i].tick = col[i - 1].tick + 1
    }
  }
  for (const p of pieces) {
    p.landT = DROP_START + p.tick * SIXTEENTH
    p.startT = p.landT - fallTime(p.landY)
  }
}

// One entry per 16th-note tick that has landings (used for sound).
function groupByLandTick(pieces) {
  const map = new Map()
  for (const p of pieces) {
    const e = map.get(p.tick) ?? { tick: p.tick, t: p.landT, cols: [] }
    e.cols.push(p.px * 2 + 1)
    map.set(p.tick, e)
  }
  return [...map.values()]
    .sort((a, b) => a.tick - b.tick)
    .map((e) => ({ t: e.t, col: e.cols.reduce((s, c) => s + c, 0) / e.cols.length }))
}

function sweepClearTimes() {
  const clearT = new Float32Array(COLS)
  for (let c = 0; c < COLS; c++) clearT[c] = SWEEP_START + ((c + 0.5) / COLS) * SWEEP_DUR
  return clearT
}

export function buildChoreography(board, seed = 1) {
  const rand = mulberry32(seed)
  const colOrder = shuffle([...Array(PIECE_COLS).keys()], rand) // which column-pair goes first
  const pieces = []
  for (let px = 0; px < PIECE_COLS; px++) {
    const colRank = colOrder.indexOf(px)
    for (let py = 0; py < PIECE_ROWS; py++) { // py = 0 is the bottom row
      const tick = Math.round(py * 1.8 + colRank * 0.35 + rand() * 0.9)
      const landY = ROWS - 2 - py * 2           // top row of the piece, in cells
      pieces.push({ px, py, landY, tick, landT: 0, startT: 0, cells: cellsOf(board, px, landY) })
    }
  }
  enforceMonotonicPerColumn(pieces)

  const bgPerCol = new Uint8Array(COLS)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (board[r * COLS + c] === BG) bgPerCol[c]++

  return { board, pieces, ticks: groupByLandTick(pieces), clearT: sweepClearTimes(), bgPerCol }
}
