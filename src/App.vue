<template>
  <div class="app-wrapper">
    <div class="glow-orb glow-top-left"></div>
    <div class="glow-orb glow-mid-right"></div>

    <!-- 💡 Vue dynamically injects the 'scrolled' class here on scroll -->
    <header class="sticky-nav" :class="{ 'scrolled': isScrolled || isMenuOpen }">
      <div class="nav-container">
        <div class="logo">eric</div>

        <button
          class="menu-toggle"
          :class="{ open: isMenuOpen }"
          @click="toggleMenu"
          :aria-expanded="isMenuOpen"
          aria-label="Toggle navigation"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav class="nav-links" :class="{ open: isMenuOpen }">
          <a :class="{ active: activeSection === 'home' }" :aria-current="activeSection === 'home' ? 'true' : undefined" @click.prevent="handleNavClick('home')">Home</a>
          <a :class="{ active: activeSection === 'experience' }" :aria-current="activeSection === 'experience' ? 'true' : undefined" @click.prevent="handleNavClick('experience')">Experience</a>
          <a :class="{ active: activeSection === 'about' }" :aria-current="activeSection === 'about' ? 'true' : undefined" @click.prevent="handleNavClick('about')">About Me</a>
        </nav>
      </div>
    </header>

    <main class="content-container">
      <section id="home" class="hero-section">
        <h1 class="sr-only">Eric Lee</h1>
        <div class="hero-center">
          <LuminesAnimation text="eric lee" @start="taglineVisible = false" @done="taglineVisible = true" />
          <p class="tagline" :class="{ visible: taglineVisible }">Full-stack Software Engineer</p>
        </div>
        <a href="#experience" class="about-btn" :class="{ visible: taglineVisible }" @click.prevent="scrollToSection('experience')">
          <span class="about-btn-label">Experience</span>

          <span class="about-chevrons" aria-hidden="true">
            <svg
              v-for="i in 2"
              :key="i"
              class="about-chevron"
              viewBox="0 0 7 4"
              fill="currentColor"
              shape-rendering="crispEdges"
            >
              <rect x="0" y="0" width="1" height="1" />
              <rect x="1" y="1" width="1" height="1" />
              <rect x="2" y="2" width="1" height="1" />
              <rect x="3" y="3" width="1" height="1" />
              <rect x="4" y="2" width="1" height="1" />
              <rect x="5" y="1" width="1" height="1" />
              <rect x="6" y="0" width="1" height="1" />
            </svg>
          </span>
        </a>
      </section>
      <ExperienceSection />
      <section id="about" class="page-section">
        <div style="height: 100vh;">
          <h2>About Me</h2>
          <p>Placeholder for the next section after Experience.</p>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import LuminesAnimation from './components/LuminesAnimation.vue'
import ExperienceSection from './components/ExperienceSection.vue'

const taglineVisible = ref(false)

// Reactive state tracking whether the user has scrolled down the page
const isScrolled = ref(false)
const isMenuOpen = ref(false)

const SECTION_IDS = ['home', 'experience', 'about']
const activeSection = ref('home')

const updateActiveSection = () => {
  // Snap to the last section when scrolled to the bottom of the page.
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  if (atBottom) {
    activeSection.value = SECTION_IDS[SECTION_IDS.length - 1]
    return
  }

  const probeY = window.innerHeight * 0.3
  for (let i = SECTION_IDS.length - 1; i >= 0; i--) {
    const el = document.getElementById(SECTION_IDS[i])
    if (el && el.getBoundingClientRect().top <= probeY) {
      activeSection.value = SECTION_IDS[i]
      return
    }
  }
  activeSection.value = SECTION_IDS[0]
}

const handleScroll = () => {
  // If the window is scrolled past 10 pixels, flip the state to true
  isScrolled.value = window.scrollY > 10
  updateActiveSection()
}

const handleResize = () => {
  if (window.innerWidth > 768) {
    isMenuOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', handleResize, { passive: true })
  handleScroll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', handleResize)
})

const toggleMenu = () => {
  isMenuOpen.value = !isMenuOpen.value
}

const closeMenu = () => {
  isMenuOpen.value = false
}

const handleNavClick = (id) => {
  closeMenu()
  scrollToSection(id)
}

const scrollToSection = (id) => {
  const element = document.getElementById(id)
  if (element) {
    // Align the section with the sticky header height so scrolling feels precise
    const offset = 0
    const bodyRect = document.body.getBoundingClientRect().top
    const elementRect = element.getBoundingClientRect().top
    const elementPosition = elementRect - bodyRect
    const offsetPosition = elementPosition - offset

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({
      top: offsetPosition,
      behavior: prefersReduced ? 'auto' : 'smooth'
    })
  }
}
</script>

<style scoped>
.app-wrapper {
  position: relative;
  width: 100%;
  min-height: 100vh;
  overflow-x: clip;
}

/* Base Navbar State (Pinned to the viewport) */
.sticky-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  width: 100%;
  /* border-bottom: 1px solid transparent; 
  background-color: transparent;         
  backdrop-filter: blur(0px);           
  -webkit-backdrop-filter: blur(0px);
  transition: background-color 0.3s ease, border-color 0.3s ease, backdrop-filter 0.3s ease;  */
}

.sticky-nav::before {
  content: "";

  position: absolute;
  inset: 0;
  

  background: rgba(10, 10, 15, 0);
  border-bottom: 1px solid transparent;

  backdrop-filter: blur(0px);
  -webkit-backdrop-filter: blur(0px);

  transition:
    background 0.3s ease,
    border-color 0.3s ease,
    backdrop-filter 0.3s ease;

  pointer-events: none;
}

.sticky-nav.scrolled::before {
  background: rgba(10, 10, 15, 0.25);
  border-color: var(--border-subtle);

  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

/* Maintain container rules - this dictates the persistent size of your navbar */
.nav-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 1.25rem 2rem; /* Kept completely locked in place */
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  min-height: 72px;
}

.menu-toggle {
  display: none;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 4px;
  width: 44px;
  min-height: 44px;
  background: transparent;
  border: none;
  padding: 0.5rem;
  cursor: pointer;
  position: relative;
  z-index: 110;
}

.menu-toggle span {
  display: block;
  width: 24px;
  height: 2px;
  background: var(--text-primary);
  border-radius: 999px;

  transition:
    transform 0.25s ease,
    opacity 0.2s ease;
}

.menu-toggle.open span:nth-child(1) {
  transform: translateY(6px) rotate(45deg);
}

.menu-toggle.open span:nth-child(2) {
  opacity: 0;
}

.menu-toggle.open span:nth-child(3) {
  transform: translateY(-6px) rotate(-45deg);
}

.logo {
  font-weight: 700;
  font-size: 1.25rem;
  letter-spacing: -0.02em;
}

.nav-links {
  display: flex;
  gap: 2.5rem;
  user-select: none;
  -webkit-user-select: none;
  align-items: center;
}

.nav-links a {
  position: relative;
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  transition: color 0.2s ease;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
}

.nav-links a::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6px;
  height: 2px;
  background: linear-gradient(90deg, var(--accent-amber), var(--accent-orange));
  border-radius: 999px;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.25s ease;
}

.nav-links a:hover, .nav-links a.active {
  color: var(--text-primary);
}

.nav-links a.active::after {
  transform: scaleX(1);
}

.btn-pill {
  background: var(--gradient-brand);
  color: #fff;
  border: none;
  padding: 0.5rem 1.25rem;
  border-radius: 9999px;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: opacity 0.2s ease;
}
.btn-pill:hover {
  opacity: 0.9;
}

@media (max-width: 768px) {
  

  .nav-container {
    padding: 1rem 1.25rem;
    min-height: 64px;
  }

  .menu-toggle {
    display: flex;
  }

  .nav-links {
    position: fixed;
    top: 76px;
    left: 0;
    right: 0;
    z-index: 90;

    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0 1.25rem 1.25rem;

    background: rgba(10, 10, 15, 0.25);

    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);

    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(-4px);

    transition:
      opacity 0.2s ease,
      visibility 0.2s ease,
      transform 0.2s ease;

    border-bottom: 1px solid transparent;
  }

  .nav-links.open {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
    border-color: var(--border-subtle);
  }

  .nav-links a {
    font-size: 1.05rem;
    display: block;
    width: 100%;
    padding: 0.75rem 0;
    color: var(--text-secondary);
    text-align: left;
  }
}

/* ✨ Ambient Background Glow System */
.glow-orb {
  position: fixed;
  width: 900px;
  height: 900px;
  border-radius: 50%;
  pointer-events: none; /* Prevents selecting or blocking clicks */
  opacity: 0.15;
  z-index: 0;
}
.glow-top-left {
  top: -300px;
  left: -250px;
  background: radial-gradient(circle, var(--accent-blue) 0%, transparent 70%);
}
.glow-mid-right {
  top: 25vh;
  right: -250px;
  background: radial-gradient(circle, var(--accent-indigo) 0%, transparent 70%);
}

.content-container {
  position: relative;
  z-index: 10;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 2rem 4rem;
}

@media (max-width: 768px) {
  .content-container {
    padding: 0 1.25rem 4rem;
  }

  .hero-center {
    width: calc(100% + 1rem);
    margin-inline: -0.5rem;
  }
}

.hero-section {
  min-height: 100vh;
  min-height: 100svh;
  padding-top: 5.5rem 0 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.hero-center {
  width: 100%;
  margin: auto 0;
  padding-bottom: 6vh;
}

.tagline {
  text-align: center;
  color: var(--text-secondary);
  font-size: clamp(1rem, 2.5vw, 1.35rem);
  font-weight: 500;
  letter-spacing: -0.01em;
  margin: 4rem 0 0;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.tagline.visible {
  opacity: 1;
  transform: translateY(0);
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

.page-section {
  padding-top: 6rem;
}

.about-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;

  padding: 12px 24px;
  margin-bottom: clamp(24px, 6vh, 72px);

  color: var(--text-primary);
  font-family: inherit;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  text-decoration: none;
  cursor: pointer;
  opacity: 0;
  transform: translateY(6px);
  pointer-events: none;
  transition: color 250ms ease, opacity 0.6s ease, transform 0.6s ease;
}

.about-btn.visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}

.about-btn:hover,
.about-btn:focus-visible {
  color: var(--accent-tangerine);
}

.about-btn:focus-visible {
  outline: 2px solid var(--accent-tangerine);
  outline-offset: 4px;
  border-radius: 6px;
}

.about-chevrons {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.about-chevron {
  display: block;
  width: 28px;  /* 4× the 7-unit viewBox */
  height: 16px; /* 4× the 4-unit viewBox */

  color: var(--accent-orange);
  opacity: 0.65;

  filter: drop-shadow(0 0 0px rgba(255, 106, 0, 0));
}

@keyframes chevron-illuminate {
  0%, 60%, 100% {
    opacity: 0.65;
    color: var(--accent-orange);
    filter: drop-shadow(0 0 0px rgba(255, 106, 0, 0));
  }

  30% {
    opacity: 1;
    color: var(--accent-amber);
    filter: drop-shadow(0 0 6px rgba(255, 106, 0, 0.85));
  }
}

.about-chevron:nth-child(2) {
  animation-delay: 120ms;
}

@media (prefers-reduced-motion: no-preference) {
  .about-btn.visible .about-chevron {
    animation: chevron-illuminate 1.8s ease-in-out infinite;
  }
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .about-btn:hover .about-chevron,
  .about-btn:focus-visible .about-chevron {
    animation-duration: 1.2s;
  }
}

@media (prefers-reduced-motion: reduce) {
  .about-btn {
    transition: none;
    transform: none;
  }

  .about-btn:hover .about-chevron,
  .about-btn:focus-visible .about-chevron {
    opacity: 1;
  }
}

</style>
