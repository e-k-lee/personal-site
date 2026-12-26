import { COLS, ROWS, BG } from './board.js'
import {
  BEAT, GRID_FADE, MARK_START, SWEEP_START, SWEEP_DUR, SWEEP_END, END,
  G, HEADROOM, SPAWN_Y, LAND_SQUASH_DUR, CLEAR_DUR, LOCK_POP_DUR,
  clamp, easeOutCubic, easeOutBack,
} from './timeline.js'
import { createParticles } from './particles.js'

// ---------- color helpers ----------
const WHITE = [255, 255, 255], BLACK = [0, 0, 0]
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

function parseColor(str, fallback) {
  const m = /^#?([0-9a-f]{6})$/i.exec((str || '').trim())
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function readPalette() {
  const s = getComputedStyle(document.documentElement)
  return {
    text: parseColor(s.getPropertyValue('--accent-orange'), [255, 106, 0]),
    amber: parseColor(s.getPropertyValue('--accent-amber'), [255, 190, 69]),
    bg: parseColor(s.getPropertyValue('--accent-dos-blue'), [36, 57, 168]),
    board: parseColor(s.getPropertyValue('--bg-main'), [11, 15, 25]),
  }
}

// ---------- sprite cache ----------
function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawBlock(ctx, o, s, base, {
  glow = 0,
  glowColor = base,
  glowAlpha = 0.9,
  topColor = mix(base, WHITE, 0.28),
  bottomColor = mix(base, BLACK, 0.3),
  highlight = 'rgba(255,255,255,0.38)',
} = {}) {
  const compact = s <= 12
  const inset = compact ? 0.5 : Math.max(1, s * 0.06)
  const r = compact ? 1 : Math.max(1.5, s * 0.18)
  const x = o + inset, y = o + inset, w = s - inset * 2

  if (glow) {
    ctx.save()
    ctx.shadowColor = rgba(glowColor, glowAlpha)
    ctx.shadowBlur = glow
    roundRectPath(ctx, x, y, w, w, r)
    ctx.fillStyle = rgba(base)
    ctx.fill()
    ctx.restore()
  }

  const grad = ctx.createLinearGradient(0, y, 0, y + w)
  grad.addColorStop(0, rgba(compact ? mix(base, topColor, 0.45) : topColor))
  grad.addColorStop(0.55, rgba(base))
  grad.addColorStop(1, rgba(compact ? mix(base, bottomColor, 0.5) : bottomColor))
  roundRectPath(ctx, x, y, w, w, r)
  ctx.fillStyle = grad
  ctx.fill()

  if (!compact) {
    // glossy top highlight
    roundRectPath(ctx, x + w * 0.14, y + w * 0.1, w * 0.72, Math.max(1, w * 0.12), r * 0.5)
    ctx.fillStyle = highlight
    ctx.fill()

    // thin dark rim for definition
    roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, w - 1, r)
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

function drawMarkedOverlay(ctx, o, s) {
  const inset = Math.max(1, s * 0.06)
  const lw = Math.max(1, s * 0.09)
  const r = Math.max(1.5, s * 0.18)
  const x = o + inset + lw / 2, w = s - inset * 2 - lw
  roundRectPath(ctx, x, x, w, w, r)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = lw
  ctx.stroke()
}

function buildSprites(cell, dpr, pal) {
  const pad = Math.ceil(cell * 0.6) // room for glow
  const size = cell + pad * 2
  const make = (draw) => {
    const c = document.createElement('canvas')
    c.width = c.height = Math.ceil(size * dpr)
    const x = c.getContext('2d')
    x.scale(dpr, dpr)
    draw(x)
    return c
  }
  const burnt = [158, 43, 0]
  const orangeOpts = {
    topColor: pal.amber,
    bottomColor: burnt,
    highlight: 'rgba(255,232,175,0.45)',
  }
  const compact = cell <= 12
  return {
    pad, size,
    bg: make((x) => drawBlock(x, pad, cell, mix(pal.bg, pal.board, 0.25))),
    text: make((x) => drawBlock(x, pad, cell, pal.text, orangeOpts)),
    marked: make((x) => drawMarkedOverlay(x, pad, cell)),
    locked: make((x) => drawBlock(x, pad, cell, pal.text, {
      ...orangeOpts,
      glow: cell * (compact ? 0.35 : 0.65),
      glowAlpha: compact ? 0.7 : 0.9,
      glowColor: [255, 85, 0],
    })),
    flash: make((x) => drawBlock(x, pad, cell, mix(pal.amber, WHITE, 0.65), {
      glow: cell * (compact ? 0.25 : 0.4),
      glowAlpha: compact ? 0.7 : 0.9,
      glowColor: WHITE,
    })),
  }
}

// ---------- renderer ----------
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d')
  const palette = readPalette()
  const particles = createParticles(300)
  const spawnedCols = new Uint8Array(COLS)

  let cell = 16, dpr = 1, ox = 0, oy = 0, w = 0, h = 0
  let sprites = null
  let choreo = null
  let lastT = null

  const toPx = (cx, cy) => [ox + cx * cell, oy + cy * cell]

  function resize(newCell) {
    cell = newCell
    dpr = window.devicePixelRatio || 1
    const pad = Math.ceil(cell * 0.75)
    ox = pad
    oy = HEADROOM * cell
    w = COLS * cell + pad * 2
    h = oy + ROWS * cell + pad
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    sprites = buildSprites(cell, dpr, palette)
    return { width: w, height: h, boardTop: oy, boardLeft: ox }
  }

  function setChoreography(c) {
    choreo = c
    reset()
  }

  function reset() {
    spawnedCols.fill(0)
    particles.clear()
    lastT = null
  }

  function sprite(img, col, rowF, sx = 1, sy = 1, alpha = 1) {
    if (alpha <= 0) return
    const cx = ox + (col + 0.5) * cell
    const cy = oy + (rowF + 0.5) * cell
    const sw = sprites.size * sx, sh = sprites.size * sy
    ctx.globalAlpha = alpha
    ctx.drawImage(img, cx - sw / 2, cy - sh / 2, sw, sh)
  }

  function gridAlpha(t) {
    if (t < GRID_FADE) return clamp(t / GRID_FADE, 0, 1)
    if (t > SWEEP_END) return clamp(1 - (t - SWEEP_END) / (END - SWEEP_END), 0, 1)
    return 1
  }

  function drawGrid(a) {
    if (a <= 0) return
    const bw = COLS * cell, bh = ROWS * cell
    ctx.fillStyle = `rgba(255,255,255,${0.025 * a})`
    ctx.fillRect(ox, oy, bw, bh)
    ctx.beginPath()
    for (let c = 0; c <= COLS; c++) {
      const x = Math.round(ox + c * cell) + 0.5
      ctx.moveTo(x, oy); ctx.lineTo(x, oy + bh)
    }
    for (let r = 0; r <= ROWS; r++) {
      const y = Math.round(oy + r * cell) + 0.5
      ctx.moveTo(ox, y); ctx.lineTo(ox + bw, y)
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.05 * a})`
    ctx.lineWidth = 1
    ctx.stroke()
  }

  function drawPieces(t) {
    const { pieces, clearT } = choreo
    const markPulse = 0.65 + 0.35 * Math.cos((2 * Math.PI * (t - MARK_START)) / BEAT)

    for (const p of pieces) {
      if (t < p.startT) continue
      const dtFall = t - p.startT
      const y = Math.min(p.landY, SPAWN_Y + 0.5 * G * dtFall * dtFall)
      const fadeIn = clamp((y - SPAWN_Y) / 2, 0, 1)

      // landing squash, anchored at the piece's bottom edge
      let sy = 1
      if (t >= p.landT && t < p.landT + LAND_SQUASH_DUR) {
        sy = 0.82 + 0.18 * easeOutBack((t - p.landT) / LAND_SQUASH_DUR)
      }
      const sx = 1 + (1 - sy) * 0.6

      for (let i = 0; i < 4; i++) {
        const dx = i & 1, dy = i >> 1
        const col = p.px * 2 + dx
        const rowF = sy === 1 ? y + dy : y + 2 - (2 - (dy + 0.5)) * sy - 0.5
        const cleared = t >= clearT[col]

        if (p.cells[i] === BG) {
          if (cleared) {
            const k = (t - clearT[col]) / CLEAR_DUR
            if (k >= 1) continue
            const s = 1 - easeOutCubic(k) * 0.8
            sprite(sprites.flash, col, rowF, s, s, 1 - k * 0.6)
          } else {
            sprite(sprites.bg, col, rowF, sx, sy, fadeIn)
            if (t >= MARK_START) {
              const markIn = clamp((t - MARK_START) / 0.12, 0, 1)
              sprite(sprites.marked, col, rowF, 1, 1, markIn * markPulse)
            }
          }
        } else if (cleared) {
          const k = clamp((t - clearT[col]) / LOCK_POP_DUR, 0, 1)
          const s = 1 + 0.12 * Math.sin(Math.PI * k)
          sprite(sprites.locked, col, rowF, s, s, 1)
          if (k < 1) sprite(sprites.flash, col, rowF, s, s, (1 - k) * 0.5)
        } else {
          sprite(sprites.text, col, rowF, sx, sy, fadeIn)
        }
      }
    }
    ctx.globalAlpha = 1
  }

  function updateParticles(t) {
    const dt = lastT == null ? 0 : t - lastT
    lastT = t
    const { clearT, board } = choreo
    for (let c = 0; c < COLS; c++) {
      if (spawnedCols[c] || t < clearT[c]) continue
      spawnedCols[c] = 1
      if (t > clearT[c] + 0.3) continue // jumped past (scrub/skip): no burst
      for (let r = 0; r < ROWS; r++) {
        if (board[r * COLS + c] !== BG) continue
        for (let k = 0; k < 2; k++) {
          particles.spawn(
            c + 0.5 + (Math.random() - 0.5) * 0.6,
            r + 0.5 + (Math.random() - 0.5) * 0.6,
            2 + Math.random() * 6,             // pushed along by the bar
            -2 - Math.random() * 7,
            0.35 + Math.random() * 0.3,
            0.15 + Math.random() * 0.2,
          )
        }
      }
    }
    particles.update(dt > 0 && dt < 0.1 ? dt : 0)
  }

  function drawBar(t) {
    if (t < SWEEP_START || t > SWEEP_END + 0.15) return
    const progress = clamp((t - SWEEP_START) / SWEEP_DUR, 0, 1)
    const fade = t > SWEEP_END ? 1 - (t - SWEEP_END) / 0.15 : 1
    const bx = ox + progress * COLS * cell
    const top = oy - cell * 0.6
    const bot = oy + ROWS * cell + cell * 0.6
    const trail = cell * 3

    ctx.globalCompositeOperation = 'lighter'
    const grad = ctx.createLinearGradient(bx - trail, 0, bx, 0)
    grad.addColorStop(0, rgba(palette.text, 0))
    grad.addColorStop(1, rgba(palette.text, 0.35 * fade))
    ctx.fillStyle = grad
    ctx.fillRect(bx - trail, top, trail, bot - top)
    ctx.fillStyle = rgba(palette.text, 0.45 * fade)
    ctx.fillRect(bx - 3, top, 6, bot - top)
    ctx.fillStyle = `rgba(255,255,255,${0.95 * fade})`
    ctx.fillRect(bx - 1, top, 2, bot - top)
    ctx.globalCompositeOperation = 'source-over'

    // Lumines-style counter riding the bar
    let cleared = 0
    for (let c = 0; c < COLS; c++) if (t >= choreo.clearT[c]) cleared += choreo.bgPerCol[c]
    ctx.globalAlpha = fade
    ctx.fillStyle = 'rgba(248,250,252,0.85)'
    ctx.font = `600 ${Math.max(9, Math.round(cell * 0.55))}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.textBaseline = 'bottom'
    ctx.fillText(String(cleared), bx + 4, top - 2)
    ctx.globalAlpha = 1
  }

  function draw(t) {
    if (!choreo || !sprites) return
    t = clamp(t, 0, END)
    ctx.clearRect(0, 0, w, h)
    drawGrid(gridAlpha(t))
    drawPieces(t)
    updateParticles(t)
    ctx.globalCompositeOperation = 'lighter'
    particles.draw(ctx, toPx, cell, rgba(mix(palette.bg, WHITE, 0.6)))
    ctx.globalCompositeOperation = 'source-over'
    drawBar(t)
  }

  function drawFinal() {
    spawnedCols.fill(1)
    particles.clear()
    lastT = null
    draw(END)
  }

  return { resize, setChoreography, reset, draw, drawFinal }
}
