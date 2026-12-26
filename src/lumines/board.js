import { GLYPHS, LETTER_GAP, WORD_GAP } from './glyphs.js'

export const COLS = 32, ROWS = 10
export const BG = 0, TEXT = 1
const TEXT_TOP = 1 // board row where glyph row 0 sits

function glyph(ch) {
  const g = GLYPHS[ch]
  if (!g) throw new Error(`Lumines: no glyph for "${ch}"`)
  return g
}

export function measure(text) {
  let x = 0
  for (const ch of text) {
    x += ch === ' ' ? WORD_GAP - LETTER_GAP : glyph(ch)[0].length + LETTER_GAP
  }
  return x - LETTER_GAP // no trailing gap
}

export function buildBoard(text = 'eric lee') {
  const board = new Uint8Array(COLS * ROWS) // all BG
  const width = measure(text)               // 30 for "eric lee"
  if (width > COLS) throw new Error(`Lumines: "${text}" is too wide for the board`)
  let x = Math.floor((COLS - width) / 2)
  for (const ch of text) {
    if (ch === ' ') { x += WORD_GAP - LETTER_GAP; continue }
    const g = glyph(ch)
    g.forEach((row, r) => [...row].forEach((p, c) => {
      if (p === '#') board[(TEXT_TOP + r) * COLS + x + c] = TEXT
    }))
    x += g[0].length + LETTER_GAP
  }
  return board
}
