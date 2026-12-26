<template>
  <section id="experience" ref="trackRef" class="experience-track" :class="{ pinned: isPinned }">
    <div class="experience-stage">
      <header class="experience-header">
        <h2 class="experience-title">
          Experience<span class="title-dot" aria-hidden="true"></span>
        </h2>
      </header>

      <div class="experience-layout">
        <!-- Sticky / pinned left year display -->
        <aside class="experience-year-col">
          <PixelYear :year="activeYear" />
        </aside>

        <!-- Vertical progress rail -->
        <div class="experience-rail" aria-hidden="true">
          <div class="rail-track">
            <div class="rail-fill" :style="{ height: `${progress * 100}%` }">
              <span class="rail-node"></span>
            </div>
          </div>
        </div>

        <!-- Experience entries -->
        <div
          ref="viewportRef"
          class="experience-viewport"
          :style="maskStyle"
        >
          <div
            ref="listRef"
            class="experience-list"
            :style="isPinned ? { transform: `translate3d(0, ${-translateY}px, 0)` } : undefined"
          >
            <article
              v-for="(item, idx) in items"
              :key="item.id"
              :ref="(el) => setItemRef(el, idx)"
              class="experience-item"
              :class="{ active: idx === activeIndex }"
            >
              <div class="item-eyebrow">
                <span class="mobile-year">{{ item.year }} · </span>{{ item.eyebrow }}
              </div>
              <h3 class="item-org">{{ item.org }}</h3>
              <p class="item-role">{{ item.role }}</p>
              <p class="item-summary">{{ item.summary }}</p>
              <ul v-if="item.tags?.length" class="item-tags" aria-label="Skills and topics">
                <li v-for="(tag, tIdx) in item.tags" :key="tag">
                  {{ tag }}<span v-if="tIdx < item.tags.length - 1" class="tag-sep" aria-hidden="true">/</span>
                </li>
              </ul>
            </article>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { EXPERIENCE } from '../data/experience.js'
import PixelYear from './PixelYear.vue'

const props = defineProps({
  items: {
    type: Array,
    default: () => EXPERIENCE,
  },
})

const trackRef = ref(null)
const viewportRef = ref(null)
const listRef = ref(null)
const itemEls = ref([])

const BUFFER = 0.10 // dwell at start and end while rail keeps moving

const progress = ref(0)
const activeIndex = ref(0)
const maxTranslate = ref(0)
const isPinned = ref(true)

const listProgress = computed(() =>
  Math.min(1, Math.max(0, (progress.value - BUFFER) / (1 - BUFFER * 2))),
)
const activeYear = computed(() => props.items[activeIndex.value]?.year ?? props.items[0]?.year ?? '')
const translateY = computed(() => listProgress.value * maxTranslate.value)

// Top fade ramps in only once scrolling begins; bottom fade clears at the end.
const maskStyle = computed(() => {
  if (!isPinned.value) return undefined
  const topFade = Math.round(Math.min(1, listProgress.value / 0.06) * 20)
  const botFade = Math.round(Math.min(1, (1 - listProgress.value) / 0.06) * 28)
  return {
    '--top-fade': `${topFade}px`,
    '--bot-fade': `${botFade}px`,
  }
})

function setItemRef(el, idx) {
  if (el) itemEls.value[idx] = el
}

let rafId = 0
let desktopQuery = null
let motionQuery = null

function updateMode() {
  const isDesktop = desktopQuery ? desktopQuery.matches : window.innerWidth > 768
  const reduced = motionQuery ? motionQuery.matches : false
  isPinned.value = isDesktop && !reduced
  nextTick(() => {
    measure()
    updateScroll()
  })
}

function measure() {
  if (!isPinned.value || !viewportRef.value || !listRef.value || !trackRef.value) {
    maxTranslate.value = 0
    if (trackRef.value) trackRef.value.style.height = ''
    return
  }

  const vh = viewportRef.value.clientHeight
  const lh = listRef.value.scrollHeight
  // Give the user enough scroll distance to glide smoothly through every entry plus top/bottom buffers.
  maxTranslate.value = Math.max(0, lh - vh)
  const travel = Math.max(maxTranslate.value * 1.15, (props.items.length - 1) * 320)
  const extraScroll = travel / (1 - BUFFER * 2)
  trackRef.value.style.height = `${window.innerHeight + extraScroll}px`
}

function updateScroll() {
  rafId = 0
  if (!trackRef.value) return

  if (!isPinned.value) {
    // Non-pinned mode: highlight whichever item is closest to the upper third.
    const targetY = window.innerHeight * 0.35
    let bestIdx = 0
    let bestDist = Infinity
    itemEls.value.forEach((el, idx) => {
      if (!el) return
      const dist = Math.abs(el.getBoundingClientRect().top - targetY)
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = idx
      }
    })
    activeIndex.value = bestIdx
    progress.value = props.items.length > 1 ? bestIdx / (props.items.length - 1) : 1
    return
  }

  const rect = trackRef.value.getBoundingClientRect()
  const scrollable = trackRef.value.offsetHeight - window.innerHeight
  if (scrollable <= 0) {
    progress.value = 0
    activeIndex.value = 0
    return
  }

  const p = Math.min(1, Math.max(0, -rect.top / scrollable))
  progress.value = p

  // Pick the active entry based on list progress so the year matches settled items.
  const idx = Math.min(
    props.items.length - 1,
    Math.floor(listProgress.value * props.items.length * 0.9999),
  )
  activeIndex.value = Math.max(0, idx)
}

function onScroll() {
  if (!rafId) rafId = requestAnimationFrame(updateScroll)
}

function onResize() {
  updateMode()
}

onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 769px)')
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  desktopQuery.addEventListener?.('change', updateMode)
  motionQuery.addEventListener?.('change', updateMode)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  updateMode()
})

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId)
  desktopQuery?.removeEventListener?.('change', updateMode)
  motionQuery?.removeEventListener?.('change', updateMode)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.experience-track {
  position: relative;
  width: 100%;
}

.experience-stage {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 6rem 0 4rem;
}

.experience-track.pinned .experience-stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  padding: 5.5rem 0 2.5rem;
}

.experience-header {
  margin-bottom: clamp(1.5rem, 3.5vh, 2.75rem);
}

.experience-title {
  margin: 0;
  font-size: clamp(2.4rem, 5vw, 3.75rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: var(--text-primary);
  display: inline-flex;
  align-items: baseline;
  gap: 0.14em;
}

.title-dot {
  display: inline-block;
  width: 0.18em;
  height: 0.18em;
  background: linear-gradient(180deg, var(--accent-amber), var(--accent-orange));
  border-radius: 1px;
  box-shadow: 0 0 10px rgba(255, 95, 0, 0.75);
}

.experience-layout {
  display: grid;
  grid-template-columns: clamp(150px, 18vw, 240px) 24px minmax(0, 1fr);
  column-gap: clamp(1.25rem, 3vw, 2.75rem);
  align-items: stretch;
  min-height: 0;
}

.experience-track.pinned .experience-layout {
  flex: 1;
  max-height: 760px;
}

.experience-year-col {
  padding-top: 0.35rem;
}

/* Vertical progress rail */
.experience-rail {
  display: flex;
  justify-content: center;
  padding-top: 0.25rem;
}

.rail-track {
  position: relative;
  width: 2px;
  height: 100%;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 999px;
}

.rail-fill {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  background: linear-gradient(180deg, var(--accent-amber), var(--accent-orange));
  border-radius: 999px;
  box-shadow: 0 0 8px rgba(255, 95, 0, 0.55);
}

.rail-node {
  position: absolute;
  bottom: -4px;
  left: 50%;
  width: 8px;
  height: 8px;
  transform: translateX(-50%);
  background: var(--accent-amber);
  border-radius: 1px;
  box-shadow: 0 0 10px rgba(255, 106, 0, 0.9);
}

/* Right scrolling viewport */
.experience-viewport {
  position: relative;
  overflow: hidden;
  min-height: 0;
}

.experience-track.pinned .experience-viewport {
  mask-image: linear-gradient(
    to bottom,
    transparent 0px,
    black var(--top-fade, 0px),
    black calc(100% - var(--bot-fade, 28px)),
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0px,
    black var(--top-fade, 0px),
    black calc(100% - var(--bot-fade, 28px)),
    transparent 100%
  );
}

.experience-list {
  will-change: transform;
  padding-top: 0.75rem;
}

.experience-item {
  padding: 0 0 2.5rem;
  margin-bottom: 2.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  transition: opacity 0.25s ease;
}

.experience-item:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.experience-track.pinned .experience-item {
  opacity: 0.72;
}

.experience-track.pinned .experience-item.active {
  opacity: 1;
}

.item-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-tangerine);
  margin-bottom: 0.6rem;
}

.mobile-year {
  display: none;
}

.item-org {
  margin: 0;
  font-size: clamp(1.6rem, 2.8vw, 2.25rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.15;
  color: var(--text-primary);
}

.item-role {
  margin: 0.35rem 0 0;
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.item-summary {
  margin: 1.1rem 0 0;
  font-size: 1.05rem;
  line-height: 1.65;
  color: rgba(245, 239, 230, 0.9);
  max-width: 56ch;
}

.item-tags {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  margin: 1.25rem 0 0;
  padding: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  color: var(--accent-blue);
}

.tag-sep {
  margin-left: 0.75rem;
  color: rgba(148, 163, 184, 0.45);
}

/* Mobile & narrow screens: normal vertical timeline */
@media (max-width: 768px) {
  .experience-layout {
    grid-template-columns: 16px minmax(0, 1fr);
    column-gap: 1rem;
  }

  .experience-year-col {
    display: none;
  }

  .mobile-year {
    display: inline;
  }

  .experience-viewport {
    overflow: visible;
  }

  .experience-item {
    padding-bottom: 2rem;
    margin-bottom: 2rem;
  }
}
</style>
