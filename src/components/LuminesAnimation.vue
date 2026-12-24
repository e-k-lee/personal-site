<template>
  <div class="lumines" ref="wrapRef">
    <canvas
      ref="canvasRef"
      class="lumines-canvas"
      :class="{ running: phase === 'running' }"
      aria-hidden="true"
      @click="skip"
    ></canvas>

    <div class="lumines-controls">
      <button type="button" class="lumines-btn" @click="replay" aria-label="Replay intro animation">
        <span aria-hidden="true">↻</span> Replay
      </button>
      <button
        type="button"
        class="lumines-btn"
        @click="toggleSound"
        :aria-pressed="soundOn"
        aria-label="Toggle intro sound"
      >
        <span aria-hidden="true">{{ soundOn ? '🔊' : '🔇' }}</span> Sound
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
import { createAudioContext, scheduleRun } from '../lumines/audio.js'
import { END, clamp } from '../lumines/timeline.js'

const props = defineProps({
  text: { type: String, default: 'eric lee' },
})
const emit = defineEmits(['start', 'done'])

const SESSION_KEY = 'lumines-played'
const SOUND_KEY = 'lumines-sound'
const AUDIO_LEAD = 0.05 // seconds of lead so the first audio events aren't late

const wrapRef = ref(null)
const canvasRef = ref(null)
const phase = ref('idle') // 'idle' | 'running' | 'done'
const soundOn = ref(safeGet(localStorage, SOUND_KEY) === '1')
const debug = new URLSearchParams(location.search).get('lumines') === 'debug'
const debugT = ref(END)

let board = null
let renderer = null
let raf = 0
let startMs = 0
let lastFrameMs = 0
let audioCtx = null
let stopAudio = null
let resizeObserver = null
let currentCell = 0

function safeGet(store, key) {
  try { return store.getItem(key) } catch { return null }
}
function safeSet(store, key, value) {
  try { store.setItem(key, value) } catch { /* private mode etc. */ }
}

// ---------- layout ----------
function layout() {
  const width = wrapRef.value?.clientWidth ?? 0
  if (!width) return
  const cell = clamp(Math.floor(width / (COLS + 1.5)), 8, 22)
  if (cell === currentCell) return
  currentCell = cell
  const { boardTop } = renderer.resize(cell)
  // Let the headroom (where pieces fall from) overlap the space above the hero.
  canvasRef.value.style.marginTop = `-${boardTop}px`

  if (phase.value === 'running') skip()
  else if (debug) renderer.draw(debugT.value)
  else renderer.drawFinal()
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
  if (stopAudio) { stopAudio(); stopAudio = null }
}

function play() {
  stopLoop()
  newChoreography()
  phase.value = 'running'
  emit('start')

  let lead = 0
  if (soundOn.value && audioCtx && audioCtx.state === 'running') {
    lead = AUDIO_LEAD
    stopAudio = scheduleRun(audioCtx, choreo, audioCtx.currentTime + lead)
  }
  startMs = performance.now() + lead * 1000
  lastFrameMs = performance.now()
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

async function replay() {
  if (soundOn.value) await ensureAudio()
  play()
}

// ---------- sound ----------
async function ensureAudio() {
  if (!audioCtx) audioCtx = createAudioContext()
  if (audioCtx && audioCtx.state === 'suspended') {
    try { await audioCtx.resume() } catch { /* ignore */ }
  }
  return audioCtx
}

async function toggleSound() {
  soundOn.value = !soundOn.value
  safeSet(localStorage, SOUND_KEY, soundOn.value ? '1' : '0')
  if (soundOn.value) await ensureAudio()
  else if (stopAudio) { stopAudio(); stopAudio = null }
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
  resizeObserver = new ResizeObserver(layout)
  resizeObserver.observe(wrapRef.value)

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
  audioCtx?.close()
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
  display: flex;
  gap: 0.75rem;
  margin-top: 1rem;
}

.lumines-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: transparent;
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
  border-radius: 9999px;
  padding: 0.35rem 0.9rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
  user-select: none;
  -webkit-user-select: none;
}

.lumines-btn:hover {
  color: var(--text-primary);
  border-color: rgba(255, 255, 255, 0.15);
  background-color: rgba(255, 255, 255, 0.03);
}

.lumines-btn:focus-visible {
  outline: 2px solid var(--accent-blue);
  outline-offset: 2px;
}

.lumines-debug {
  width: min(600px, 100%);
  margin-top: 1rem;
}
</style>
