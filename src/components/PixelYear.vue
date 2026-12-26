<template>
  <span class="pixel-year" :aria-label="year">
    <span class="sr-only">{{ year }}</span>
    <Transition name="year-fade" mode="out-in">
      <svg
        :key="year"
        class="pixel-year-svg"
        :viewBox="`0 0 ${viewWidth} ${ROWS}`"
        aria-hidden="true"
        shape-rendering="crispEdges"
      >
        <defs>
          <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent-amber)" />
            <stop offset="55%" stop-color="var(--accent-orange)" />
            <stop offset="100%" stop-color="#9e2b00" />
          </linearGradient>
        </defs>
        <rect
          v-for="(px, i) in pixels"
          :key="i"
          :x="px.x + 0.08"
          :y="px.y + 0.08"
          width="0.84"
          height="0.84"
          rx="0.12"
          :fill="`url(#${gradId})`"
        />
      </svg>
    </Transition>
  </span>
</template>

<script setup>
import { computed, useId } from 'vue'

const props = defineProps({
  year: { type: String, required: true },
})

const gradId = `pixel-year-grad-${useId()}`

// 5 × 7 pixel digits for crisp, Lumines-matching year labels.
const DIGITS = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
}

const ROWS = 7
const DIGIT_W = 5
const GAP = 1

const viewWidth = computed(() => {
  const len = props.year.length
  return Math.max(1, len * DIGIT_W + Math.max(0, len - 1) * GAP)
})

const pixels = computed(() => {
  const out = []
  let offsetX = 0
  for (const ch of props.year) {
    const grid = DIGITS[ch]
    if (grid) {
      grid.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '#') out.push({ x: offsetX + x, y })
        }
      })
    }
    offsetX += DIGIT_W + GAP
  }
  return out
})
</script>

<style scoped>
.pixel-year {
  display: inline-block;
  line-height: 0;
}

.pixel-year-svg {
  display: block;
  width: clamp(140px, 16vw, 220px);
  height: auto;
  overflow: visible;
  filter: drop-shadow(0 0 8px rgba(255, 95, 0, 0.55));
}

.year-fade-enter-active,
.year-fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.year-fade-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.year-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .year-fade-enter-active,
  .year-fade-leave-active {
    transition: none;
  }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
