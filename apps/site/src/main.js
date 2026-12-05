import '@fontsource-variable/hubot-sans/wdth.css'
import '@fontsource-variable/mona-sans'
import '@fontsource/tiny5/400.css'
import './style.css'
import gsap from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { SplitText } from 'gsap/SplitText'
import { steps, towers } from './content.js'
import { Particles } from './particles.js'
import { scramble } from './scramble.js'

gsap.registerPlugin(SplitText, CustomEase)
// Lifted from lorisbukvic.graphics: a late, hard landing that suits lines rising out of a mask.
CustomEase.create('out', '.9,.6,.2,1')

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const rem = () => parseFloat(getComputedStyle(root).fontSize)
const isPhone = () => innerWidth <= 760

const panels = $$('.panel')
const hashes = ['index', 'flow', 'models', 'vault']
let lang = localStorage.getItem('lang') === 'fr' ? 'fr' : 'en'
let current = 0
let shown = 0
let busy = false
let shapeToken = 0

let gl = null
try {
  // The towers want every particle they can get; phones and small CPUs get fewer.
  const count =
    innerWidth < 760 ? 80000 : (navigator.hardwareConcurrency ?? 8) <= 4 ? 120000 : 200000
  gl = new Particles($('.stage'), { count })
} catch {
  root.classList.add('no-gl')
}

/* Letter roll for the HUD labels */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function splitRoll(el) {
  el.innerHTML = [...el.textContent].map((c) => `<span class="roll__c">${esc(c)}</span>`).join('')
}

function roll(host) {
  const chars = $$('.roll__c', host)
  gsap.fromTo(
    chars,
    { yPercent: 0 },
    {
      yPercent: -100,
      duration: 0.6,
      ease: 'expo.out',
      stagger: 0.018,
      overwrite: true,
      onComplete: () => gsap.set(chars, { yPercent: 0 }),
    },
  )
}

for (const host of $$('.nav__link, .hud__btn'))
  host.addEventListener('pointerenter', () => roll(host))

/* Language: English lives in the markup, French in data-fr. */

function applyLang() {
  root.lang = lang
  for (const el of $$('[data-fr]')) {
    el.dataset.en ??= el.textContent
    const text = lang === 'fr' ? el.dataset.fr : el.dataset.en
    if (el.hasAttribute('data-scramble')) el.dataset.text = text
    el.textContent = text
  }
  $('.lang__on').textContent = lang.toUpperCase()
  $('.lang__off').textContent = lang === 'fr' ? 'EN' : 'FR'
  $('.lang').setAttribute('aria-label', lang === 'fr' ? 'Switch to English' : 'Passer en français')
  $$('.roll').forEach(splitRoll)
  buildLedger()
  buildDomains()
  buildPrompt()
  requestAnimationFrame(placeOrbit)
}

$('.lang').addEventListener('click', () => {
  lang = lang === 'fr' ? 'en' : 'fr'
  localStorage.setItem('lang', lang)
  applyLang()
  roll($('.lang'))
})

/* Orbit: the nav sits on a hairline and a satellite arcs to the open section. */

const nav = $('.nav')
const sat = $('.orbit__sat')
const trail = $('.orbit__trail')
const linkX = (i) => {
  const a = $(`.nav__link[data-go="${i}"]`).getBoundingClientRect()
  return a.left + a.width / 2 - nav.getBoundingClientRect().left
}

function placeOrbit() {
  for (const t of $$('.orbit__tick')) t.remove()
  $$('.nav__link').forEach((_, i) => {
    const t = document.createElement('i')
    t.className = 'orbit__tick'
    t.style.left = `${linkX(i)}px`
    $('.orbit').append(t)
  })
  gsap.set(sat, { x: linkX(current) })
}

function orbitTo(i) {
  const to = linkX(i)
  let prev = gsap.getProperty(sat, 'x')
  gsap
    .timeline({
      onUpdate() {
        const x = gsap.getProperty(sat, 'x')
        const v = x - prev
        prev = x
        const w = Math.min(Math.abs(v) * 7, 80)
        trail.style.width = `${w}px`
        trail.style.opacity = w > 2 ? 1 : 0
        trail.style.transform =
          v >= 0 ? `translateX(${x - w}px)` : `translateX(${x + w}px) scaleX(-1)`
      },
    })
    .to(sat, { x: to, duration: 1, ease: 'expo.inOut' }, 0)
    .to(
      sat,
      { keyframes: { y: [0, -6, 0], scale: [1, 1.35, 1] }, duration: 1, ease: 'sine.inOut' },
      0,
    )
}

/* Shapes */

function heroRect() {
  const h = Math.min(innerHeight * 0.8, (innerWidth * 0.9 * 920) / 736)
  return {
    x: innerWidth > 760 ? innerWidth * 0.06 : 0,
    y: innerHeight * (isPhone() ? 0.08 : -0.02),
    w: (h * 736) / 920,
    h,
  }
}

// Desktop rows open from `base` to `base + extra` at the centre; the capture sits in that gap.
function gaps() {
  const r = rem()
  return innerWidth <= 900 ? { base: 9 * r, extra: 4 * r } : { base: 13.75 * r, extra: 6.25 * r }
}
const focusY = () => (isPhone() ? innerHeight * 0.5 : innerHeight / 2)

function workRect() {
  if (isPhone()) {
    const w = Math.min(innerWidth * 0.72, innerHeight * 0.26 * 1.6)
    const h = w / 1.6
    return { x: 0, y: innerHeight / 2 - (4.75 * rem() + h / 2), w, h }
  }
  const { base, extra } = gaps()
  const w = (base + extra) * 0.82
  return { x: 0, y: 0, w, h: w / 1.6 }
}

const CITY_RATIO = 1200 / 896
function cityRect() {
  if (isPhone()) {
    const h = innerHeight * 0.5
    return { x: 0, y: innerHeight * 0.17, w: h * CITY_RATIO, h }
  }
  const w = Math.min(innerWidth, innerHeight * CITY_RATIO)
  return { x: 0, y: 0, w, h: w / CITY_RATIO }
}

function aboutRect() {
  const r = $('.about__photo').getBoundingClientRect()
  return {
    x: r.left + r.width / 2 - innerWidth / 2,
    y: innerHeight / 2 - (r.top + r.height / 2),
    w: r.width,
    h: r.height,
  }
}

function shapeFor(i) {
  if (i === 1) {
    const rect = workRect()
    return {
      url: steps[shown].image,
      rect,
      mode: 'cover',
      gain: 1.35,
      fill: Math.min(1, Math.max(0.3, (rect.w * rect.h) / 80000)),
    }
  }
  if (i === 2)
    return {
      url: 'img/towers.webp',
      rect: cityRect(),
      mode: 'luma',
      fill: 'all',
      res: 1200,
      gain: 1.3,
      regions: towers.map((t) => t.box),
    }
  if (i === 3) return { url: 'img/vault.webp', rect: aboutRect(), mode: 'duo' }
  return { url: 'img/hero.webp', rect: heroRect(), mode: 'luma' }
}

async function morphTo(i, opts) {
  if (!gl) return
  const token = ++shapeToken
  const target = await gl.shape(shapeFor(i))
  if (token !== shapeToken) return
  gl.morph(target, {
    gsap,
    ...opts,
    duration: reduced ? 0.6 : opts.duration,
    scatter: reduced ? 0 : opts.scatter,
  })
}

/* The hero headline tears into offset slices on its way in and out. */

function glitch(el, duration = 0.6) {
  el.classList.add('is-glitch')
  const id = setInterval(() => {
    el.style.setProperty('--gx', `${(Math.random() - 0.5) * 26}px`)
    el.style.setProperty('--cut', `${Math.random() < 0.4 ? Math.random() * 45 : 0}%`)
  }, 55)
  setTimeout(() => {
    clearInterval(id)
    el.classList.remove('is-glitch')
    el.removeAttribute('style')
  }, duration * 1000)
}

/* Repositories ledger */

const ledger = $('.ledger')
let entries = []
let active = -1
// Rows only start rising once the panel's own entrance has begun.
let ledgerLive = false

function buildLedger() {
  for (const s of entries.flatMap((e) => e.splits)) s.revert()
  $('.ledger__inner').innerHTML = steps
    .map((p, i) => {
      const [text, decision] = p[lang]
      return `<article class="entry" data-project="${i}">
      <h2 class="entry__title">${p.title}</h2>
      <div class="entry__body">
        <p class="entry__text">• ${esc(text)}</p>
        <p class="entry__decision">${esc(decision)}</p>
        <div class="entry__mask"><p class="entry__links">
          <span class="entry__stack">${p.file.split('/').pop()}</span>
          <a href="${p.href}" target="_blank" rel="noopener">${lang === 'fr' ? 'Le code' : 'The code'} ↗</a>
        </p></div>
      </div>
    </article>`
    })
    .join('')
  entries = $$('.entry').map((el) => {
    const splits = ['.entry__title', '.entry__text', '.entry__decision'].map((s) =>
      SplitText.create($(s, el), { type: 'lines', mask: 'lines' }),
    )
    const lines = [...splits.flatMap((s) => s.lines), $('.entry__links', el)]
    gsap.set(lines, { yPercent: ledgerLive ? 0 : 130 })
    return { el, splits, lines, revealed: ledgerLive }
  })
  active = -1
  layoutLedger()
}

// The same curve as the reference: brightest and widest when a row's centre crosses the focus line.
function layoutLedger() {
  if (!entries.length) return
  const f = focusY()
  const { base, extra } = gaps()
  let best = 0,
    bestS = -1
  entries.forEach((e, i) => {
    const r = e.el.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (f - (r.top - 100)) / (r.height + 200)))
    const s = Math.sin(Math.PI * p)
    e.el.style.opacity = 0.5 + 0.5 * s
    if (!isPhone()) e.el.style.gap = `${base + extra * s}px`
    if (s > bestS) {
      bestS = s
      best = i
    }
    if (!e.revealed && ledgerLive && r.top - 300 < f) revealEntry(e)
  })
  if (best !== active) setActive(best)
}

function revealEntry(e, delay = 0) {
  e.revealed = true
  gsap.to(e.lines, { yPercent: 0, duration: 1.2, stagger: 0.1, ease: 'out', delay })
}

let activeTimer
function setActive(j) {
  active = j
  $('.fallback-img--work').src = steps[j].image
  clearTimeout(activeTimer)
  // A fast scroll passes several rows; only morph for the one it settles on.
  activeTimer = setTimeout(() => {
    if (j === shown || current !== 1) return
    shown = j
    morphTo(1, { duration: 1.3, scatter: 90 })
  }, 140)
}

// Wheel input is eased onto scrollTop; touch scrolls natively and the easing just follows it.
const scroll = { cur: 0, target: 0, edgeAt: 0, edgeAcc: 0 }
const centreOf = (j) => {
  const el = entries[j].el
  return el.offsetTop + el.offsetHeight / 2 - focusY()
}
// The first and last rows stop exactly on the focus line rather than at the padding's edge.
const minScroll = () => Math.max(0, centreOf(0))
const maxScroll = () =>
  Math.min(ledger.scrollHeight - ledger.clientHeight, centreOf(entries.length - 1))
const clampScroll = (v) => Math.min(maxScroll(), Math.max(minScroll(), v))
const entryTarget = (j) => clampScroll(centreOf(j))

function scrollToEntry(j) {
  scroll.target = entryTarget(Math.max(0, Math.min(entries.length - 1, j)))
}

ledger.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (busy) return
    const dir = Math.sign(e.deltaY)
    const atEdge = dir > 0 ? scroll.cur >= maxScroll() - 1 : scroll.cur <= minScroll() + 1
    if (!atEdge) {
      scroll.target = clampScroll(scroll.target + e.deltaY)
      scroll.edgeAt = 0
      scroll.edgeAcc = 0
      return
    }
    // Let the momentum of the scroll that reached the end die out before leaving the panel.
    const now = performance.now()
    if (!scroll.edgeAt) scroll.edgeAt = now
    if (now - scroll.edgeAt < 350) return
    scroll.edgeAcc += Math.abs(e.deltaY)
    if (scroll.edgeAcc > 80) {
      scroll.edgeAcc = 0
      scroll.edgeAt = 0
      step(dir)
    }
  },
  { passive: false },
)

ledger.addEventListener(
  'scroll',
  () => {
    if (Math.abs(ledger.scrollTop - scroll.cur) > 2) scroll.cur = scroll.target = ledger.scrollTop
  },
  { passive: true },
)

ledger.addEventListener('click', (e) => {
  if (e.target.closest('a')) return
  const entry = e.target.closest('.entry')
  if (entry) scrollToEntry(+entry.dataset.project)
})

gsap.ticker.add(() => {
  if (current !== 1) return
  const d = scroll.target - scroll.cur
  if (Math.abs(d) > 0.5) {
    scroll.cur += d * 0.09
    ledger.scrollTop = scroll.cur
  }
  layoutLedger()
})

/* Models: one tower per model, the list beside it is the index */

const callout = $('.callout')
let tower = 0

function buildDomains() {
  $('.domains__list').innerHTML = towers
    .map(
      (
        t,
        i,
      ) => `<li><button class="domain${tower === i + 1 ? ' is-on' : ''}" type="button" data-tower="${i + 1}">
    <span>${t.id}</span><span class="domain__count">${t.region}</span></button></li>`,
    )
    .join('')
  if (tower) fillCallout(towers[tower - 1])
}

// Screen position of a point given as a fraction of the tower picture.
function cityPoint(u, v) {
  const r = cityRect()
  return { x: innerWidth / 2 + r.x + (u - 0.5) * r.w, y: innerHeight / 2 - r.y + (v - 0.5) * r.h }
}

function towerAt(x, y) {
  const r = cityRect()
  const u = (x - (innerWidth / 2 + r.x - r.w / 2)) / r.w
  const v = (y - (innerHeight / 2 - r.y - r.h / 2)) / r.h
  return (
    1 +
    towers.findIndex(
      ({ box: [x0, y0, x1, y1] }) => u >= x0 - 0.01 && u <= x1 + 0.01 && v >= y0 - 0.01 && v <= y1,
    )
  )
}

function fillCallout(t) {
  $('.callout__name').textContent = `${t.vendor} — ${t.region}`
  $('.callout__title').textContent = t.id
  $('.callout__text').textContent = t[lang]
  $('.callout__tech').textContent = t.tiers.join(' / ')
}

function placeCallout(t) {
  const [x0, y0, x1, y1] = t.box
  // The line leaves from the tower's edge on the side the card opens to, never across the lit tower.
  const flip = cityPoint((x0 + x1) / 2, 0).x > innerWidth * 0.55
  const p = cityPoint(flip ? x0 : x1, y0 + Math.min(0.06, (y1 - y0) * 0.12))
  callout.classList.toggle('is-flip', flip)
  gsap.set(callout, { x: p.x, y: Math.max(p.y, 7 * rem()) })
}

function focusTower(t) {
  if (t === tower) return
  tower = t
  for (const d of $$('.domain')) d.classList.toggle('is-on', +d.dataset.tower === t)
  if (!t) {
    gl?.focus(0, null, gsap)
    gsap.to(callout, {
      opacity: 0,
      duration: 0.3,
      onComplete: () => {
        if (!tower) callout.classList.remove('is-on')
      },
    })
    return
  }
  const info = towers[t - 1]
  const r = cityRect()
  gl?.focus(t, [r.y - (info.box[3] - 0.5) * r.h, r.y - (info.box[1] - 0.5) * r.h], gsap)
  fillCallout(info)
  placeCallout(info)
  callout.classList.add('is-on')
  gsap.killTweensOf([callout, '.callout__line', '.callout__card > *'])
  gsap.set(callout, { opacity: 1 })
  gsap.fromTo('.callout__line', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'expo.out' })
  gsap.fromTo(
    '.callout__card > *',
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0, duration: 0.9, ease: 'out', stagger: 0.06, delay: 0.15 },
  )
}

let leaveTimer
const hoverTower = (t) => {
  clearTimeout(leaveTimer)
  if (t) focusTower(t)
  else leaveTimer = setTimeout(() => focusTower(0), 320)
}

addEventListener('pointermove', (e) => {
  if (current !== 2 || busy || e.pointerType === 'touch') return
  if (e.target.closest('.callout, .domains, .hud')) return
  const t = e.target === $('.stage') ? towerAt(e.clientX, e.clientY) : 0
  $('.cursor').classList.toggle('is-hover', !!t)
  hoverTower(t)
})

const domains = $('.domains__list')
domains.addEventListener('pointerover', (e) => {
  const d = e.target.closest('.domain')
  if (d && e.pointerType !== 'touch') hoverTower(+d.dataset.tower)
})
domains.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch') hoverTower(0)
})
domains.addEventListener('click', (e) => {
  const d = e.target.closest('.domain')
  if (!d) return
  focusTower(+d.dataset.tower)
})

let downAt = 0
addEventListener('pointerdown', () => {
  downAt = performance.now()
})
addEventListener('click', (e) => {
  if (current !== 2 || e.target !== $('.stage') || performance.now() - downAt > 250) return
  const t = towerAt(e.clientX, e.clientY)
  focusTower(t)
})

/* Vault: the prompt on the right is redacted and restored while the panel is open. */

const PROMPT = {
  en: 'Customer {EMAIL} was charged twice. Refund to {IBAN} and call back on {PHONE}.',
  fr: 'Le client {EMAIL} a été débité deux fois. Rembourser sur {IBAN} et rappeler au {PHONE}.',
}
const PII = {
  EMAIL: 'amelie.roux@laposte.net',
  IBAN: 'FR76 3000 6000 0112 3456',
  PHONE: '+377 6 12 34 56 78',
}
let masked = false
let vaultTimer

function buildPrompt() {
  masked = false
  $('.vault__prompt').innerHTML = esc(PROMPT[lang]).replace(
    /\{(\w+)\}/g,
    (_, k) => `<span class="pii" data-raw="${PII[k]}" data-token="⟦${k}_1⟧">${PII[k]}</span>`,
  )
}

function flipPrompt() {
  masked = !masked
  $$('.pii').forEach((el, i) => {
    el.classList.toggle('is-masked', masked)
    gsap.delayedCall(i * 0.18, () =>
      scramble(el, masked ? el.dataset.token : el.dataset.raw, { duration: 0.8 }),
    )
  })
}

function runVault(on) {
  clearInterval(vaultTimer)
  if (!on) return
  gsap.delayedCall(1.4, () => {
    if (current === 3) flipPrompt()
  })
  vaultTimer = setInterval(flipPrompt, 3600)
}

/* Panels */

function reveal(panel, delay = 0.35) {
  gsap.fromTo(
    $$('[data-reveal]', panel),
    { opacity: 0, y: 14, filter: 'blur(8px)' },
    {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      duration: 1,
      ease: 'expo.out',
      stagger: 0.07,
      delay,
      clearProps: 'filter,transform',
    },
  )
  gsap.delayedCall(delay, () => {
    for (const el of $$('[data-scramble]', panel)) {
      scramble(el, el.dataset.text ?? el.textContent, { duration: 0.9 })
    }
    const title = $('.hero__title', panel)
    if (title) glitch(title, 0.7)
  })
  if (panel.id === 'flow') {
    gsap.set(ledger, { opacity: 1 })
    if (scroll.cur < minScroll()) ledger.scrollTop = scroll.cur = scroll.target = minScroll()
    entries.forEach((e) => {
      e.revealed = false
      gsap.set(e.lines, { yPercent: 130 })
    })
    gsap.delayedCall(delay, () => {
      ledgerLive = true
    })
  }
}

function conceal(panel) {
  const title = $('.hero__title', panel)
  if (title) glitch(title, 0.45)
  for (const el of $$('[data-scramble]', panel)) {
    scramble(el, el.dataset.text ?? el.textContent, { duration: 0.4, out: true })
  }
  if (panel.id === 'flow') ledgerLive = false
  const targets = panel.id === 'flow' ? [ledger] : $$('[data-reveal]', panel)
  return gsap.to(targets, {
    opacity: 0,
    y: panel.id === 'flow' ? 0 : -8,
    duration: 0.4,
    ease: 'power2.in',
    stagger: 0.02,
  })
}

function goTo(i, { first = false } = {}) {
  if (busy || (i === current && !first)) return
  busy = true
  runVault(i === 3)
  const from = panels[current]
  const to = panels[i]
  root.classList.remove('is-menu')
  $('.menu-btn').setAttribute('aria-expanded', 'false')

  const swap = () => {
    from.classList.remove('is-on')
    from.setAttribute('aria-hidden', 'true')
    to.classList.add('is-on')
    to.removeAttribute('aria-hidden')
  }
  if (first) swap()
  else conceal(from).then(swap)

  if (!first) orbitTo(i)
  if (current === 2) focusTower(0)
  current = i
  history.replaceState(null, '', `#${hashes[i]}`)
  for (const a of $$('.nav__link[data-go], .menu__link')) {
    a.classList.toggle('is-active', +a.dataset.go === i)
  }

  // The vault needs its layout before the particles can find their slot.
  requestAnimationFrame(() => {
    morphTo(i, { duration: first ? 2.8 : 1.9, scatter: first ? 60 : 260 })
    reveal(to, first ? 1.2 : 0.75)
  })
  gsap.delayedCall(first ? 1.6 : 1.3, () => {
    busy = false
  })
}

/* Navigation */

for (const a of $$('[data-go]')) {
  a.addEventListener('click', (e) => {
    e.preventDefault()
    goTo(+a.dataset.go)
  })
}
$('.menu-btn').addEventListener('click', () => {
  const open = root.classList.toggle('is-menu')
  $('.menu-btn').setAttribute('aria-expanded', String(open))
  $('.menu').setAttribute('aria-hidden', String(!open))
})

const step = (dir) => goTo(Math.max(0, Math.min(panels.length - 1, current + dir)))

let wheelAcc = 0
let wheelReset
addEventListener(
  'wheel',
  (e) => {
    if (e.target.closest('.ledger')) return
    if (e.target.closest('.about') && isPhone()) return
    wheelAcc += e.deltaY
    clearTimeout(wheelReset)
    wheelReset = setTimeout(() => {
      wheelAcc = 0
    }, 180)
    if (Math.abs(wheelAcc) > 50 && !busy) {
      step(Math.sign(wheelAcc))
      wheelAcc = 0
    }
  },
  { passive: true },
)

addEventListener('keydown', (e) => {
  const down = ['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key)
  const up = ['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)
  if (e.key === 'Escape') root.classList.remove('is-menu')
  if (!down && !up) return
  if (current === 2 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    focusTower(
      (((tower || (down ? 0 : 1)) - 1 + (down ? 1 : -1) + towers.length) % towers.length) + 1,
    )
    return
  }
  if (current === 1) {
    const next = active + (down ? 1 : -1)
    if (next >= 0 && next < entries.length) {
      e.preventDefault()
      scrollToEntry(next)
      return
    }
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') return
  step(down ? 1 : -1)
})

// On phones the ledger and the profile scroll; a swipe only leaves them from an edge.
let touchY = null
addEventListener(
  'touchstart',
  (e) => {
    touchY = e.touches[0].clientY
  },
  { passive: true },
)
addEventListener(
  'touchend',
  (e) => {
    if (touchY === null) return
    const dy = touchY - e.changedTouches[0].clientY
    touchY = null
    if (Math.abs(dy) < 60) return
    const box = e.target.closest('.about, .ledger')
    if (box && box.scrollHeight > box.clientHeight) {
      const atTop = box.scrollTop <= 0,
        atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2
      if ((dy > 0 && !atEnd) || (dy < 0 && !atTop)) return
    }
    step(Math.sign(dy))
  },
  { passive: true },
)

/* HUD */

/* Cursor, glow and the hold-to-punch hole */

const glow = $('.glow')
if (matchMedia('(pointer: fine)').matches && !reduced) {
  root.classList.add('has-cursor')
  const cursor = $('.cursor')
  const ring = $('.cursor__ring')
  const point = $('.cursor__point')
  const pos = { x: innerWidth / 2, y: innerHeight / 2 }
  const lag = { ...pos }
  const slow = { ...pos }
  addEventListener('pointermove', (e) => {
    pos.x = e.clientX
    pos.y = e.clientY
    cursor.classList.add('is-visible')
    glow.classList.add('is-on')
    cursor.classList.toggle('is-hover', !!e.target.closest('a, button'))
  })
  document.addEventListener('pointerleave', () => {
    cursor.classList.remove('is-visible')
    glow.classList.remove('is-on')
  })
  gsap.ticker.add(() => {
    lag.x += (pos.x - lag.x) * 0.18
    lag.y += (pos.y - lag.y) * 0.18
    slow.x += (pos.x - slow.x) * 0.06
    slow.y += (pos.y - slow.y) * 0.06
    point.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
    ring.style.transform = `translate3d(${lag.x}px, ${lag.y}px, 0)`
    glow.style.transform = `translate3d(${slow.x}px, ${slow.y}px, 0)`
  })
}

if (gl) {
  const stage = $('.stage')
  const holdable = (e) =>
    e.target === stage ||
    e.target.closest('.about__photo') ||
    (e.target.closest('.ledger') && !e.target.closest('a'))
  addEventListener('pointermove', (e) => gl.pointer(e.clientX, e.clientY))
  addEventListener('pointerdown', (e) => {
    if (!holdable(e)) return
    gl.pointer(e.clientX, e.clientY)
    gl.hold(true, gsap)
    $('.cursor').classList.add('is-down')
  })
  addEventListener('pointerup', () => {
    gl.hold(false, gsap)
    $('.cursor').classList.remove('is-down')
  })
  gl.set(gl.nebula())
}

gsap.ticker.add((time) => {
  if (gl) gl.render(time, 0)
})

let resizeTimer
addEventListener('resize', () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(async () => {
    placeOrbit()
    buildLedger()
    if (tower) placeCallout(towers[tower - 1])
    if (!gl) return
    gl.resize()
    const token = ++shapeToken
    const target = await gl.shape(shapeFor(current))
    if (token === shapeToken) gl.set(target)
  }, 200)
})

/* Loader */

const WORD = 'ESSAIM'
const WORD_FONT = (px) => `800 ${px}px "Hubot Sans Variable"`

// The letters are windows onto the gateway: every step of a request scrolls up
// behind the word, and only what falls inside the glyphs is kept. A canvas,
// because clipping live HTML text to a word is not reliable across browsers.
function loader(enter) {
  const box = $('.loader')
  if (reduced) {
    box.remove()
    enter()
    return
  }
  const canvas = $('.loader__mark')
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(devicePixelRatio, 2)
  const W = Math.round(canvas.clientWidth * dpr)
  const H = Math.round(canvas.clientHeight * dpr)
  canvas.width = W
  canvas.height = H
  const ids = new Set(steps.map((p) => p.title))
  const words = steps
    .flatMap((p) => [p.title, '—', ...p[lang]])
    .join(' ')
    .split(/\s+/)

  // a tall canvas means the word is turned on its side
  const upright = H > W
  const across = upright ? H : W
  const thick = upright ? W : H
  const size = Math.max(10 * dpr, Math.round(thick / 20))
  const lead = size * 1.02
  const font = `500 ${size}px "Mona Sans Variable"`
  ctx.font = font
  const space = ctx.measureText(' ').width
  const laid = []
  for (let i = 0, x = 0, y = lead; y < H * 2.6; i = (i + 1) % words.length) {
    const w = words[i]
    const width = ctx.measureText(w).width
    if (x + width > W) {
      x = 0
      y += lead
    }
    laid.push({ w, x, y, id: ids.has(w) })
    x += width + space
  }

  // Hubot's width axis does not reach canvas fonts, so the wide cut is faked with a horizontal scale.
  const stretch = 1.25
  ctx.font = WORD_FONT(100)
  const m = ctx.measureText(WORD)
  const fit = Math.min(
    (thick * 0.92) / (m.actualBoundingBoxAscent / 100),
    (across / stretch / m.width) * 100,
  )
  const cap = (m.actualBoundingBoxAscent / 100) * fit

  const state = { scroll: 0, solid: 0 }
  const draw = () => {
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#121b33'
    ctx.fillRect(0, 0, W, H)
    ctx.font = font
    const off = state.scroll * H * 1.5
    for (const l of laid) {
      const ly = l.y - off
      if (ly < -lead || ly > H + lead) continue
      ctx.fillStyle = l.id ? '#8fb3ff' : '#aeb8d0'
      ctx.fillText(l.w, l.x, ly)
    }
    ctx.fillStyle = `rgba(238, 241, 248, ${state.solid})`
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.save()
    ctx.translate(W / 2, H / 2)
    if (upright) ctx.rotate(-Math.PI / 2)
    ctx.scale(stretch, 1)
    ctx.font = WORD_FONT(fit)
    ctx.letterSpacing = `${-0.02 * fit}px`
    ctx.textAlign = 'center'
    ctx.fillStyle = '#000'
    ctx.fillText(WORD, 0, cap / 2)
    ctx.restore()
  }

  const n = { v: 0 }
  const label = $('.loader__count')
  const tl = gsap.timeline({ onUpdate: draw })
  tl.to(state, { scroll: 1, duration: 2.6, ease: 'none' }, 0)
    .to(
      n,
      {
        v: 100,
        duration: 2.2,
        ease: 'power2.inOut',
        onUpdate: () => {
          label.textContent = `${Math.round(n.v)}%`
        },
      },
      0,
    )
    .to(state, { solid: 1, duration: 0.5, ease: 'out' }, 2.25)
    .to(label, { opacity: 0, duration: 0.3 }, 2.3)
    .to(box, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 2.75)
    // the particles start gathering while the curtain is still lifting
    .add(enter, 2.75)
    .then(() => box.remove())
}

/* Start */

const start = Math.max(0, hashes.indexOf(location.hash.slice(1)))
current = start
document.fonts.ready.then(async () => {
  applyLang()
  await document.fonts.load(WORD_FONT(40))
  loader(() => {
    root.classList.add('is-ready')
    placeOrbit()
    if (!reduced) {
      gsap.from('.orbit__line', { scaleX: 0, duration: 1.8, ease: 'expo.inOut', delay: 0.5 })
      gsap.from($$('.hud .roll__c'), {
        yPercent: 100,
        duration: 1.1,
        ease: 'out',
        stagger: 0.012,
        delay: 0.7,
      })
    }
    gsap.to(sat, { opacity: 1, duration: 0.8, delay: 1.6 })
    goTo(start, { first: true })
  })
})
