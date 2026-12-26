<template>
  <div class="lumines" ref="wrapRef">
    <canvas
      ref="canvasRef"
      class="lumines-canvas"
      :class="{ running: phase === 'running' }"
      aria-hidden="true"
      @click="skip"
    ></canvas>

    <div class="lumines-controls" :class="{ visible: phase === 'done' || debug }">
      <button type="button" class="lumines-btn" @click="replay" aria-label="Replay intro animation">
        <span class="replay-icon" aria-hidden="true">↻</span>Replay
      </button>
    </div>

    <input
      v-if="debug"
      class="lumines-debug"
      type="range"
      min="0"
      :max="END"
      step="0.005"
      v-model.number="debugT"
      @input="scrub"
      aria-label="Scrub animation time"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { buildBoard, COLS } from '../lumines/board.js'
import { buildChoreography } from '../lumines/choreography.js'
import { createRenderer } from '../lumines/renderer.js'
import { END, clamp } from '../lumines/timeline.js'

const props = defineProps({
  text: { type: String, default: 'eric lee' },
})
const emit = defineEmits(['start', 'done'])

const SESSION_KEY = 'lumines-played'

const wrapRef = ref(null)
const canvasRef = ref(null)
const phase = ref('idle') // 'idle' | 'running' | 'done'
const debug = new URLSearchParams(location.search).get('lumines') === 'debug'
const debugT = ref(END)

let board = null
let renderer = null
let raf = 0
let startMs = 0
let lastFrameMs = 0
let resizeObserver = null
let currentCell = 0
let currentDpr = 0

function safeGet(store, key) {
  try { return store.getItem(key) } catch { return null }
}
function safeSet(store, key, value) {
  try { store.setItem(key, value) } catch { /* private mode etc. */ }
}

// ---------- layout ----------
function layout(force = false) {
  const width = wrapRef.value?.clientWidth ?? 0
  if (!width) return
  const cell = clamp(Math.floor(width / (COLS + 1.5)), 8, 22)
  const dpr = window.devicePixelRatio || 1
  if (!force && cell === currentCell && dpr === currentDpr) return
  currentCell = cell
  currentDpr = dpr
  const { boardTop } = renderer.resize(cell)
  // Let the headroom (where pieces fall from) overlap the space above the hero.
  canvasRef.value.style.marginTop = `-${boardTop}px`

  if (phase.value === 'running') skip()
  else if (debug) renderer.draw(debugT.value)
  else renderer.drawFinal()
}

// Rebuild canvas + offscreen sprites when a backgrounded mobile tab wakes back up,
// in case the OS evicted or corrupted the GPU backing store.
function handleRestore() {
  if (document.visibilityState === 'visible') layout(true)
}

// ---------- playback ----------
let choreo = null
function newChoreography() {
  choreo = buildChoreography(board, (Math.random() * 2 ** 32) >>> 0) // new drop order each run
  renderer.setChoreography(choreo)
}

function stopLoop() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
}

function play() {
  stopLoop()
  newChoreography()
  phase.value = 'running'
  emit('start')

  startMs = performance.now()
  lastFrameMs = startMs
  raf = requestAnimationFrame(frame)
}

function frame(now) {
  // Tab was hidden / frame stalled for a long time: just finish.
  if (now - lastFrameMs > 1000) return skip()
  lastFrameMs = now
  const t = (now - startMs) / 1000
  renderer.draw(t)
  if (t >= END) return finish()
  raf = requestAnimationFrame(frame)
}

function finish() {
  raf = 0
  phase.value = 'done'
  renderer.drawFinal()
  safeSet(sessionStorage, SESSION_KEY, '1')
  emit('done')
}

function skip() {
  if (phase.value !== 'running') return
  stopLoop()
  finish()
}

function replay() {
  play()
}

// ---------- debug scrubber (?lumines=debug) ----------
function scrub() {
  stopLoop()
  phase.value = 'idle'
  renderer.draw(debugT.value)
}

// ---------- lifecycle ----------
onMounted(() => {
  board = buildBoard(props.text)
  renderer = createRenderer(canvasRef.value)
  newChoreography()

  layout()
  resizeObserver = new ResizeObserver(() => layout())
  resizeObserver.observe(wrapRef.value)
  document.addEventListener('visibilitychange', handleRestore)
  window.addEventListener('pageshow', handleRestore)

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const alreadyPlayed = safeGet(sessionStorage, SESSION_KEY) === '1'

  if (debug) {
    renderer.draw(debugT.value)
  } else if (reducedMotion || alreadyPlayed) {
    phase.value = 'done'
    renderer.drawFinal()
    emit('done')
  } else {
    play()
  }
})

onUnmounted(() => {
  stopLoop()
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', handleRestore)
  window.removeEventListener('pageshow', handleRestore)
})

defineExpose({ replay, skip })
</script>

<style scoped>
.lumines {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.lumines-canvas {
  display: block;
  /* Headroom above the board overlaps content above; never block clicks there when idle */
  pointer-events: none;
}

.lumines-canvas.running {
  pointer-events: auto;
  cursor: pointer;
}

.lumines-controls {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 0.75rem;
  /* Sits inside the 2 empty bottom rows of the board without clipping on mobile */
  margin-top: clamp(-2.25rem, -3.5vw, -0.5rem);
  opacity: 0;
  transform: translateY(6px);
  pointer-events: none;
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.lumines-controls.visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.lumines-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: transparent;
  color: var(--text-secondary);
  border: none;
  border-radius: 9999px;
  padding: 0.45rem 1.1rem;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
  user-select: none;
  -webkit-user-select: none;
}

.lumines-btn:hover {
  color: var(--text-primary);
}

.replay-icon {
  display: inline-block;
}

@keyframes replay-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .lumines-btn:hover .replay-icon,
  .lumines-btn:focus-visible .replay-icon {
    animation: replay-spin 0.5s cubic-bezier(0.22, 1, 0.36, 1) 1;
  }
}

.lumines-btn:focus-visible {
  outline: 2px solid var(--accent-blue);
  outline-offset: 2px;
}

.lumines-btn span{
  font-size: 18px;
  line-height:1;
}

.lumines-debug {
  width: min(600px, 100%);
  margin-top: 1rem;
}
</style>
