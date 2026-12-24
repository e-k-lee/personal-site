// Fixed-size particle pool (cell units). The only stateful part of the renderer.
export function createParticles(max = 300) {
  const pool = Array.from({ length: max }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 0.25 }))
  let next = 0

  return {
    spawn(x, y, vx, vy, life = 0.5, size = 0.25) {
      const p = pool[next]
      next = (next + 1) % max
      Object.assign(p, { x, y, vx, vy, life, maxLife: life, size })
    },
    update(dt, gravity = 40) {
      if (dt <= 0) return
      for (const p of pool) {
        if (p.life <= 0) continue
        p.life -= dt
        p.vy += gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
    },
    // toPx(x, y) -> [px, py]; cell = px per cell
    draw(ctx, toPx, cell, color) {
      ctx.fillStyle = color
      for (const p of pool) {
        if (p.life <= 0) continue
        const a = p.life / p.maxLife
        const s = p.size * cell * (0.5 + 0.5 * a)
        const [px, py] = toPx(p.x, p.y)
        ctx.globalAlpha = a
        ctx.fillRect(px - s / 2, py - s / 2, s, s)
      }
      ctx.globalAlpha = 1
    },
    clear() {
      for (const p of pool) p.life = 0
    },
  }
}
