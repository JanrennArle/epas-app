// Builds the self-contained mockups in docs/redesign/mockups/ from shared.css and the page bodies below.
// Run from the repository root:  node docs/redesign/mockups/_src/build.mjs
// Every output file inlines its CSS, its script and both fonts, and links to nothing outside this folder.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const root = resolve(here, '../../../..')

function font(family, file, weight) {
  const p = join(root, 'node_modules/@fontsource-variable', file)
  if (!existsSync(p)) return ''
  const b64 = readFileSync(p).toString('base64')
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
}
const FONTS =
  font('Atkinson Hyperlegible Next Variable', 'atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2', '200 800') +
  font('Geist Mono Variable', 'geist-mono/files/geist-mono-latin-wght-normal.woff2', '100 900')
const CSS = FONTS + readFileSync(join(here, 'shared.css'), 'utf8')

// Stand-in icons. The app uses Phosphor; the mockups cannot import it.
const I = {
  house: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 15h9"/>',
  chart: '<path d="M4 20h16M7 20v-7M12 20V5M17 20V10"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  caret: '<path d="M6 9l6 6 6-6"/>',
  check: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" stroke-width="2"/>',
  info: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 11v6M12 7.5v.2" stroke="#fff" stroke-width="2"/>',
  warn: '<path d="M12 2.5l10.5 18h-21z" fill="currentColor" stroke="none"/><path d="M12 9.5v5M12 17.3v.2" stroke="#fff" stroke-width="2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  book: '<path d="M12 6c-2-1.5-4.5-2-8-2v14c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4c-3.500 0-6 .5-8 2zM12 6v14"/>',
  quiz: '<path d="M11 6h9M11 12h9M11 18h9M3.500 6l1.500 1.500L7.500 5M3.500 12l1.500 1.500L7.500 11M3.500 18l1.500 1.500L7.500 17"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  wrench: '<path d="M14.500 5.500a4.500 4.500 0 0 0-5.800 5.800L3.500 16.500a2.100 2.100 0 1 0 3 3l5.200-5.200a4.500 4.500 0 0 0 5.800-5.800l-3 3-2.500-.5-.5-2.500z"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" stroke="none"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0M12 17l4-6"/><circle cx="12" cy="17" r="1.200"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1.500"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 1-7 4-6 2 1 1 5-4 6zM14 12c4-1 7 1 6 4-1 2-5 1-6-4zM12 14c1 4-1 7-4 6-2-1-1-5 4-6zM10 12c-4 1-7-1-6-4 1-2 5-1 6 4z"/>',
  bulb: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.7-1 1.500-1 2.500V17H9v-.5c0-1-.3-1.800-1-2.500z"/>',
  camera: '<path d="M3 9l12-3 2 6-12 3zM17 9.500l3 1-1 3-3-1M7 14.500V19h5"/>',
  siren: '<path d="M7 17v-5a5 5 0 0 1 10 0v5M5 17h14v3H5zM12 3v2M4.500 6L6 7.500M19.500 6L18 7.500"/>',
  bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21.500h4"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.500" r="1"/>',
  tv: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 3l4 4 4-4M9 22h6"/>',
  cube: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500"/>',
  board: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h4v3h6M7 15h3"/><circle cx="7" cy="9" r="1"/><circle cx="17" cy="12" r="1"/>',
  wave: '<path d="M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>',
  find: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>',
  puzzle: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 0 0 4v4H4z"/>',
}
const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[name]}</svg>`

// ---------- shared chrome ----------
const TABS = [['Learn', 'home.html', 'house'], ['Labs', 'labs.html', 'flask'], ['Progress', '#', 'chart']]
const brand = `<a class="brand" href="home.html">EPAS <span>Grade 12</span></a>`
const topbar = (current, extra = '') => `
<header class="topbar ${extra}">
  ${brand}
  <nav class="tabs" aria-label="Main">
    ${TABS.map(([t, h]) => `<a class="tab" href="${h}"${t === current ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
  </nav>
  <span class="code">EPAS-7K2M9Q</span>
</header>`
const tabbar = current => `
<nav class="tabbar" aria-label="Main">
  ${TABS.map(([t, h, i]) => `<a href="${h}"${t === current ? ' aria-current="page"' : ''}>${icon(i)}${t}</a>`).join('')}
</nav>`

// The Module 1 outline in the new format. Real titles from src/content/m1.ts and lessons.md.
const OUTLINE = [
  { name: 'Get started', items: [
    { id: 'pre', title: 'Pre-test', meta: 'Test • 3 questions', href: 'test.html' },
  ] },
  { name: 'How servicing works', items: [
    { id: 'lo1-r1', title: 'What servicing actually involves', meta: 'Reading • 3 min', min: 3 },
    { id: 'lo1-quiz', title: 'Practice quiz', meta: 'Practice quiz • 3 questions', min: 5 },
  ] },
  { name: 'Identifying components', items: [
    { id: 'lo2-r1', title: 'Reading a component before you test it', meta: 'Reading • 4 min', min: 4 },
    { id: 'lo2-lab1', title: 'Multimeter lab: get to know the meter', meta: 'Lab • 10 min', min: 10 },
    { id: 'lo2-quiz', title: 'Practice quiz', meta: 'Practice quiz • 3 questions', min: 5 },
  ] },
  { name: 'Testing components with a multimeter', items: [
    { id: 'lo3-r1', title: 'Asking the meter the right question', meta: 'Reading • 5 min', min: 5 },
    { id: 'lo3-r2', title: 'Making a part safe to measure', meta: 'Reading • 7 min', min: 7, href: 'player-reading.html' },
    { id: 'lo3-lab1', title: 'Multimeter lab: test the parts', meta: 'Lab • 15 min', min: 15, href: 'player-lab.html' },
    { id: 'lo3-quiz', title: 'Practice quiz', meta: 'Practice quiz • 3 questions', min: 5, href: 'player-quiz.html' },
  ] },
  { name: 'Finish the module', items: [
    { id: 'post', title: 'Post-test', meta: 'Test • 3 questions' },
  ] },
]
const FLAT = OUTLINE.flatMap(s => s.items)
const TOTAL = FLAT.length
const M1_SIZES = OUTLINE.map(s => s.items.length)
const at = id => FLAT.findIndex(it => it.id === id)

/** The scale: one tick per item. sizes = items in each section, done = leading ticks done,
 *  current = index of the blue tick (-1 for none), land = index of the tick that has just been finished. */
function scale(sizes, done, { current = -1, land = -1, lg = false, label = 'Module progress', hidden = false } = {}) {
  const total = sizes.reduce((a, b) => a + b, 0)
  let k = 0
  const ticks = sizes.map(n => Array.from({ length: n }, (_, j) => {
    const i = k++
    const cls = [i < done ? 'd' : i === current ? 'c' : '', j === 0 && i > 0 ? 's' : '', i === land ? 'land' : ''].filter(Boolean).join(' ')
    return `<i${cls ? ` class="${cls}"` : ''}></i>`
  }).join('')).join('')
  const a11y = hidden ? 'aria-hidden="true"' : `role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${total}"`
  return `<span class="scale${lg ? ' scale--lg' : ''}${done === total ? ' is-complete' : ''}" ${a11y}>${ticks}</span>`
}

/** state: { current: item id or null, done: number of leading items done, locked: everything after the pre-test locked } */
function rows(section, st) {
  return section.items.map(it => {
    const idx = FLAT.indexOf(it)
    const done = idx < st.done
    const locked = st.locked && it.id !== 'pre'
    const cur = it.id === st.current
    const status = done ? icon('check', it.id === st.land ? 'done draw' : 'done') : locked ? icon('lock', 'lock') : '<span class="ring"></span>'
    const meta = done && it.id === 'pre' ? 'Test • Done' : it.meta
    const inner = `<span class="st">${status}</span><span><span class="ti">${it.title}</span><span class="me">${meta}</span>${locked ? '<span class="me">Opens after the pre-test</span>' : ''}</span>`
    if (locked) return `<li><span class="outline-item is-locked" aria-disabled="true">${inner}</span></li>`
    return `<li><a class="outline-item" href="${it.href ?? '#'}"${cur ? ' aria-current="true"' : ''}>${inner}</a></li>`
  }).join('')
}
function sections(st, { allOpen }) {
  return OUTLINE.map(s => {
    const doneHere = s.items.filter(it => FLAT.indexOf(it) < st.done).length
    const open = allOpen || s.items.some(it => it.id === st.current)
    return `
    <section class="outline-section">
      <h3><button class="outline-section-btn" aria-expanded="${open}">${s.name}<span class="count num">${doneHere} of ${s.items.length}</span>${icon('caret', 'i--20')}</button></h3>
      <ul class="outline-items"${open ? '' : ' hidden'}>${rows(s, st)}</ul>
    </section>`
  }).join('')
}
const outline = st => `
<aside class="outline" id="outline">
  <div class="outline-head">
    <div><h2>Electronic Systems and Component Testing</h2><p class="meta">Module 1 • Week 1</p></div>
    <button class="iconbtn" data-outline-close aria-label="Hide the outline">${icon('x')}</button>
  </div>
  <div class="outline-progress">
    ${scale(M1_SIZES, st.done, { current: at(st.current), land: st.land ? at(st.land) : -1 })}
    <p class="num">${st.done} of ${TOTAL} items done</p>
  </div>
  <nav aria-label="Module outline">${sections(st, { allOpen: true })}</nav>
</aside>
<div class="scrim" data-outline-close></div>`

const playerbar = st => `
<header class="playerbar">
  <button class="iconbtn iconbtn--label" data-outline-open aria-label="Open the outline">${icon('list')}<span>Outline</span></button>
  <p class="where">Module 1<small class="num">${st.done} of ${TOTAL} items done</small></p>
  <a class="iconbtn" href="module.html" aria-label="Back to the module">${icon('x')}</a>
</header>`

const nextbar = (primary, { wide = false, quiet = '' } = {}) => `
<div class="nextbar ${wide ? 'nextbar--wide' : ''}">
  <div class="nextbar-inner">
    <a class="btn btn--secondary btn--icon prev" href="#" aria-label="Previous item">${icon('left', 'i--20 bwd')}<span>Previous</span></a>
    ${quiet}
    ${primary}
  </div>
</div>`

function player(st, main, bar) {
  return `
${topbar('Learn', 'topbar--player')}
${playerbar(st)}
<div class="player">
  ${outline(st)}
  <main class="player-main">
    <button class="btn btn--secondary show-outline" data-outline-show>${icon('list', 'i--20')}Show outline</button>
    ${main}
    ${bar}
  </main>
</div>`
}

const ctl = states => `
<div class="mock-ctl" role="group" aria-label="Mockup controls">
  <span>Mockup controls (not part of the app)</span>
  ${states ? `<span class="sep"></span><span>State</span>${states.map(([k, n]) => `<button data-state-set="${k}">${n}</button>`).join('')}` : ''}
  <span class="sep"></span><a href="index.html">All mockups</a>
</div>`

const SCRIPT = `
(function () {
  var q = new URLSearchParams(location.search), root = document.documentElement
  if (q.get('embed')) root.classList.add('embed')
  function sync() {
    document.querySelectorAll('[data-state-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.stateSet === document.body.dataset.state)) })
    var tail = q.get('embed') ? '?embed=1' : ''
    document.querySelectorAll('a[href$=".html"], a[href*=".html?"]').forEach(function (a) { a.setAttribute('href', a.getAttribute('href').split('?')[0] + tail) })
  }
  document.addEventListener('DOMContentLoaded', sync)
  document.addEventListener('click', function (e) {
    var t = e.target
    var s = t.closest('[data-state-set]'); if (s) { document.body.dataset.state = s.dataset.stateSet; sync(); window.scrollTo(0, 0) }
    if (t.closest('[data-outline-open]')) document.body.classList.add('outline-open')
    if (t.closest('[data-outline-close]')) {
      if (matchMedia('(min-width: 1024px)').matches) document.body.classList.add('outline-hidden')
      else document.body.classList.remove('outline-open')
    }
    if (t.closest('[data-outline-show]')) document.body.classList.remove('outline-hidden')
    var sec = t.closest('.outline-section-btn')
    if (sec) { var open = sec.getAttribute('aria-expanded') === 'true'; sec.setAttribute('aria-expanded', String(!open)); sec.parentElement.nextElementSibling.hidden = open }
    var chip = t.closest('.chip[data-filter]')
    if (chip) {
      document.querySelectorAll('.chip[data-filter]').forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)) })
      document.querySelectorAll('[data-kind]').forEach(function (c) { c.hidden = chip.dataset.filter !== 'all' && c.dataset.kind !== chip.dataset.filter })
    }
  })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.body.classList.remove('outline-open') })
})()`

function page(file, title, { bodyClass = '', state = '', states = null, style = '' }, body) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · EPAS redesign mockup</title>
<style>${CSS}${style}</style>
<script>${SCRIPT}</script>
</head>
<body class="${bodyClass}"${state ? ` data-state="${state}"` : ''}>
${ctl(states)}
${body}
</body>
</html>
`
  writeFileSync(join(out, file), html)
  console.log('wrote', file, Math.round(html.length / 1024) + ' KB')
}

// ---------- home ----------
I.chev = '<path d="M9 6l6 6-6 6"/>'
const chev = icon('chev', 'i--20 chev')
const sum = a => a.reduce((x, y) => x + y, 0)
// Titles and weeks are real. The item counts of Modules 2 to 9 are stand-ins: the app derives them from each outline.
const MODULES = [
  ['Week 1', 'Electronic Systems and Component Testing', M1_SIZES, 7],
  ['Week 2', 'PCB, Soldering and Power Supplies', [1, 3, 4, 3, 4, 1], 0],
  ['Week 3', 'Appliances with Electric Motors', [1, 3, 4, 3, 1], 0],
  ['Week 4 to 5', 'Heating Appliances and Lighting Units', [1, 3, 3, 4, 3, 1], 0],
  ['Week 6', 'CCTV Systems', [1, 3, 4, 3, 1], 0],
  ['Week 7', 'Fire Alarm Principles and Installation', [1, 3, 3, 3, 1], 0],
  ['Week 8', 'Fire Alarm Servicing and Audio Introduction', [1, 3, 4, 1], 0],
  ['Week 9', 'Audio Products and Systems', [1, 3, 4, 3, 1], 0],
  ['Week 10 to 11', 'Television, Control Boards, Sensors and Actuators', [1, 4, 3, 4, 1], 0],
]
const upNext = () => `
    <div class="lead-next">
      <div><p class="lead-title">Making a part safe to measure</p><p class="meta">Next • Reading • 7 min</p></div>
      <a class="btn btn--primary btn--lg" href="player-reading.html">Continue ${icon('right', 'i--20 fwd')}</a>
    </div>`
page('home.html', 'Home', { bodyClass: 'has-tabbar' }, `
${topbar('Learn')}
<main class="page split">
  <div class="split-aside">
    <div>
      <h1 class="display">Pick up where you left off</h1>
      <p class="sub">Grade 12 Electronics Products Assembly and Servicing.</p>
    </div>
    <section class="card lead" aria-label="Continue">
      <h2>Electronic Systems and Component Testing</h2>
      <p class="meta">Module 1 • Week 1</p>
      ${scale(M1_SIZES, 7, { current: 7, lg: true, label: 'Module 1 progress' })}
      <p class="lead-words num">7 of 11 items done • about 27 min left</p>
      ${upNext()}
    </section>
  </div>

  <div class="split-main">
    <section class="index-block">
      <div class="index-head"><h2>Modules</h2><span class="count num">1 of 9 started</span></div>
      <ul class="index">
        ${MODULES.map(([week, title, sizes, d], i) => `
        <li><a class="index-row index-row--num" href="${i === 0 ? 'module.html' : '#'}">
          <span class="index-num"><span class="vh">Module </span>${i + 1}</span>
          <span>
            <span class="index-title">${title}</span>
            <span class="meta num">${week} • ${d ? `${d} of ${sum(sizes)} items done` : `${sum(sizes)} items • Not started`}</span>
            ${scale(sizes, d, { current: d ? d : -1, hidden: true })}
          </span>
          ${chev}
        </a></li>`).join('')}
      </ul>
    </section>
  </div>
</main>
${tabbar('Learn')}`)

// ---------- module page ----------
const ST_READING = { current: 'lo3-r2', done: 7 }
const COMPETENCY = ['', 'Explain the overview of Electronic Systems Servicing.', 'Discuss electronic components identification.', 'Demonstrate procedures in testing electronic components.', '']
page('module.html', 'Module page', { bodyClass: 'has-tabbar' }, `
${topbar('Learn')}
<main class="page split">
  <div class="split-aside module-head">
    <a class="btn btn--quiet back" href="home.html">${icon('left', 'i--20 bwd')}All modules</a>
    <div>
      <h1>Electronic Systems and Component Testing</h1>
      <p class="meta">Module 1 • Week 1</p>
      ${scale(M1_SIZES, 7, { current: 7, lg: true })}
      <p class="lead-words num">7 of 11 items done • about 27 min left</p>
    </div>
    <section class="card lead" aria-label="Next item">
      ${upNext()}
    </section>
  </div>

  <div class="split-main">
    ${OUTLINE.map((s, si) => {
      const doneHere = s.items.filter(it => FLAT.indexOf(it) < ST_READING.done).length
      return `<section class="index-block">
        <div class="index-head"><h2>${s.name}</h2><span class="count num">${doneHere} of ${s.items.length}</span></div>
        <ul class="index">${rows(s, ST_READING)}</ul>
        ${COMPETENCY[si] ? `<p class="index-foot">Competency: ${COMPETENCY[si]}</p>` : ''}
      </section>`
    }).join('')}

    <section class="index-block">
      <div class="index-head"><h2>This module prepares you for</h2></div>
      <ul class="index">
        <li><a class="index-row" href="#"><span><span class="index-title">Assembly and testing of a regulated DC power supply</span><span class="meta">Bench task • Individual • in Module 2</span></span>${chev}</a></li>
        <li><a class="index-row" href="#"><span><span class="index-title">Electronic circuit assembly and functional testing project</span><span class="meta">Bench task • Group • in Module 2</span></span>${chev}</a></li>
      </ul>
    </section>
  </div>
</main>
${tabbar('Learn')}`)

// ---------- player: reading (lessons.md, Module 1, lo3, r2) ----------
page('player-reading.html', 'Player: Reading', {}, player(ST_READING, `
<article class="reading">
  <h1>Making a part safe to measure</h1>
  <p class="item-meta">Reading • 7 min</p>
  <div class="learn">
    <h2>What you'll learn</h2>
    <ul>
      <li>Explain why an unplugged appliance can still hurt you</li>
      <li>Make a mains appliance safe before a probe touches a part</li>
      <li>Explain why a part is measured with one leg out of the circuit</li>
    </ul>
  </div>
  <p>Ohms, continuity and diode test all work the same way. The meter sends a tiny current of its own through the part and watches what happens. That gives a true answer only when the meter is the one source of energy in the circuit. Any other voltage, from the wall socket or from a charged capacitor, spoils the reading and can destroy the meter or injure you.</p>
  <h2>The charge that stays behind</h2>
  <p>Pulling the plug removes the supply, but it does not empty the appliance. The large filter capacitor in a power supply can stay charged to more than 300 volts, for minutes or longer. You cannot see the charge. Only a meter can show you that it is gone.</p>
  <div class="callout callout--safety" role="note" aria-label="Safety">
    <p class="lede">${icon('warn', 'i--20')}Safety</p>
    <p>A filter capacitor can hold a lethal charge long after the unit is unplugged. Until your meter has shown that the capacitor is empty, only two things may touch the board: the insulated meter probes and the insulated clips of a bleeder resistor. Discharge the capacitor through a bleeder resistor of about 2.2 kilohms rated 5 watts. Never short the terminals with a screwdriver: it welds the tip, damages the capacitor, and throws molten metal. Open a mains appliance only in the workshop, with your teacher present.</p>
  </div>
  <h3>Measure a resistor inside a mains appliance</h3>
  <ol class="steps">
    <li>Switch the appliance off and pull its plug out of the wall socket. Keep the plug where you can see it, so nobody restores the supply while you work.</li>
    <li>With the supply still isolated, open the case. Touch only the case and its screws, not the board.</li>
    <li>With the supply still isolated, put the black lead in COM and the red lead in the volts and ohms jack, never in a current jack. Set the meter to its highest DC volts range.</li>
    <li>Hold the probes by their insulated grips and place them across the two terminals of the filter capacitor. Read the stored voltage.</li>
    <li>If the meter shows more than a volt or two, clip the bleeder resistor across the same two terminals. Keep it there for a slow count of ten, then take it off.</li>
    <li>Measure across the capacitor again on DC volts. Repeat the bleeder and the measurement until the reading is close to zero. The supply stays isolated the whole time.</li>
    <li>With the supply isolated and the capacitor empty, lift one leg of the resistor out of the circuit.</li>
    <li>Set the meter to ohms, on the range just above the resistor's marked value. Touch the probes to the two leads, let the reading settle, and write it down. Compare it against the marked value and its tolerance.</li>
    <li>Refit the leg you lifted, or fit the replacement part. Close the case, and only then restore the supply and test the appliance under normal operation.</li>
  </ol>
  <h2>Why one leg comes out</h2>
  <div class="callout callout--note">
    <p class="lede">Note</p>
    <p>Measuring a resistor while it is still soldered into a circuit usually reads low, because other parts in parallel with it also carry current. Lifting one leg removes those parallel paths.</p>
  </div>
  <div class="card example">
    <h3><span class="run-in">Worked example.</span> A capacitor that is not empty yet</h3>
    <p>You unplug a lamp charger, open its case, and measure 187 volts DC across the filter capacitor. The supply is isolated, and nothing but the probes has touched the board.</p>
    <ol>
      <li>187 volts is far above zero, so the board is still dangerous.</li>
      <li>With the supply still isolated, you clip the 2.2 kilohm, 5 watt bleeder resistor across the capacitor terminals and count slowly to ten.</li>
      <li>You take the bleeder off and measure again on DC volts. The meter reads 0.2 volts.</li>
    </ol>
    <p class="result"><b>Result.</b> The capacitor is empty. With the supply still isolated, you can now lift a leg and measure in ohms.</p>
  </div>
  <h2>A loose part on the bench</h2>
  <p>A part that is already out of its circuit has no supply to isolate. A capacitor can still carry a charge from the last time it was used. Before an ohms or capacitance reading on a capacitor, check it on DC volts and discharge it the same way.</p>
  <h2>Key points</h2>
  <ul class="summary">
    <li>Unplugged is not the same as safe. A filter capacitor keeps its charge.</li>
    <li>Prove the capacitor is empty with the meter on DC volts. Discharge it through a bleeder resistor, never with a screwdriver.</li>
    <li>Until the capacitor is proven empty, only insulated probes and bleeder clips touch the board.</li>
    <li>Lift one leg so the meter reads the part and not the rest of the board.</li>
    <li>Restore the supply only after the case is closed.</li>
  </ul>
</article>`,
nextbar(`<a class="btn btn--primary btn--lg grow" href="player-lab.html">Go to next item ${icon('right', 'i--20 fwd')}</a>`)))

// ---------- player: lab ----------
const METER = `
<svg viewBox="0 0 460 300" role="img" aria-label="Drawing of a digital multimeter with its two leads clipped to a part on the bench">
  <rect x="0" y="262" width="460" height="6" rx="3" fill="#DDE2E8"/>
  <rect x="36" y="18" width="150" height="246" rx="22" fill="#E3B021"/>
  <rect x="48" y="30" width="126" height="222" rx="12" fill="#23272E"/>
  <rect x="60" y="42" width="102" height="48" rx="6" fill="#B9C7A8"/>
  <text x="154" y="80" text-anchor="end" font-family="Geist Mono Variable, monospace" font-size="24" font-weight="500" fill="#1E2A1C">0.968</text>
  <text x="154" y="54" text-anchor="end" font-family="Geist Mono Variable, monospace" font-size="9" fill="#1E2A1C">kΩ</text>
  <circle cx="111" cy="152" r="40" fill="#30363F" stroke="#4A525E" stroke-width="2"/>
  <rect x="107" y="116" width="8" height="40" rx="4" fill="#E9EDF2"/>
  <g fill="#9AA4B2" font-family="Atkinson Hyperlegible Next Variable, sans-serif" font-size="8" font-weight="600">
    <text x="111" y="106" text-anchor="middle">Ω</text><text x="60" y="155" text-anchor="middle">V</text><text x="163" y="155" text-anchor="middle">A</text>
  </g>
  <g><circle cx="76" cy="226" r="9" fill="#111418" stroke="#59616D" stroke-width="2"/><circle cx="111" cy="226" r="9" fill="#111418" stroke="#59616D" stroke-width="2"/><circle cx="146" cy="226" r="9" fill="#111418" stroke="#59616D" stroke-width="2"/></g>
  <path d="M111 226 C 130 300, 250 290, 300 232" fill="none" stroke="#1B1F24" stroke-width="5" stroke-linecap="round"/>
  <path d="M146 226 C 190 286, 330 300, 392 232" fill="none" stroke="#7A1F2B" stroke-width="5" stroke-linecap="round"/>
  <path d="M292 232 h56 M368 232 h32" stroke="#8D949E" stroke-width="3" stroke-linecap="round"/>
  <rect x="316" y="220" width="64" height="24" rx="10" fill="#D8BE8E"/>
  <g><rect x="328" y="220" width="6" height="24" fill="#7A4A21"/><rect x="340" y="220" width="6" height="24" fill="#16181B"/><rect x="352" y="220" width="6" height="24" fill="#B4322C"/><rect x="368" y="220" width="5" height="24" fill="#B89A3A"/></g>
</svg>`
const ST_LAB = { current: 'lo3-lab1', done: 8, land: 'lo3-r2' }
page('player-lab.html', 'Player: Lab', {}, player(ST_LAB, `
<article class="reading reading--wide">
  <div class="narrow">
    <h1>Multimeter lab: test the parts</h1>
    <p class="item-meta">Lab • 15 min</p>
    <p>Five parts are on the bench. Measure each one, type what the meter shows, then decide whether the part is good. Take the reading before you judge: a judgement without a suitable reading is recorded as a mistake.</p>
  </div>
  <section class="lab-frame" aria-label="Multimeter lab">
    <div class="lab-frame-head">Multimeter lab<button class="btn btn--quiet">${icon('expand', 'i--20')}Full screen</button></div>
    <div class="sim">
      <div class="sim-canvas"><span class="sim-tag">Stand-in drawing. The live 3D lab renders here, unchanged.</span>${METER}</div>
      <div class="sim-panel">
        <p class="label">Part 2 of 5</p>
        <div class="callout callout--safety" role="note" aria-label="Safety">
          <p class="lede">${icon('warn', 'i--20')}Safety</p>
          <p class="t-sm">A capacitor can hold a charge. Check it on DC volts and discharge it before an ohms or capacitance reading.</p>
        </div>
        <div class="field">
          <label for="rd">What does the meter show?</label>
          <div class="row-in"><input class="input" id="rd" inputmode="decimal" placeholder="0.000"><button class="btn btn--secondary">Record</button></div>
        </div>
        <div>
          <p class="label" style="margin-bottom:8px">Your judgement</p>
          <div class="chips"><button class="chip" aria-pressed="false">Good</button><button class="chip" aria-pressed="false">Open</button><button class="chip" aria-pressed="false">Short</button><button class="chip" aria-pressed="false">Out of tolerance</button></div>
        </div>
      </div>
    </div>
  </section>
  <p class="lab-note">Your work in this lab is saved on this device.</p>
</article>`,
nextbar(`<button class="btn btn--secondary btn--lg grow">Mark lab as done</button>`, { wide: true })))

// ---------- player: practice quiz (m1-lo3-q1..q3, verbatim) ----------
const opt = (name, text, { checked = false, cls = '' } = {}) =>
  `<label class="option ${cls}"><input type="radio" name="${name}"${checked ? ' checked' : ''}><span>${text}</span></label>`
const ST_QUIZ = { current: 'lo3-quiz', done: 9 }
page('player-quiz.html', 'Player: Practice quiz', { state: 'answering', states: [['answering', 'Answering'], ['submitted', 'After Check answers']] }, player(ST_QUIZ, `
<article class="reading">
  <h1>Practice quiz</h1>
  <p class="item-meta">Practice quiz • 3 questions</p>
  <p class="muted">Practice. Check your answers, read the feedback, and try again if you want.</p>

  <fieldset class="q">
    <legend class="vh">Question 1 of 3</legend>
    <p class="qn" aria-hidden="true">Question 1 of 3</p>
    <p class="stem">A 4.7 kilohm resistor marked 5 percent measures 4.61 kilohms. What do you conclude?</p>
    <div class="options">
      ${opt('q1', 'It has drifted and should be replaced')}
      ${opt('q1', 'The meter is faulty')}
      ${opt('q1', 'It is within tolerance and is good', { checked: true, cls: 'was-right' })}
      ${opt('q1', 'It is shorted')}
    </div>
    <div class="feedback feedback--pass" data-show="submitted">${icon('check')}<p><b>Correct.</b> Five percent of 4.7 kilohms is 235 ohms, so anything from 4.465 to 4.935 kilohms is acceptable.</p></div>
  </fieldset>

  <fieldset class="q">
    <legend class="vh">Question 2 of 3</legend>
    <p class="qn" aria-hidden="true">Question 2 of 3</p>
    <p class="stem">Which mode confirms that a fuse is intact?</p>
    <div class="options">
      ${opt('q2', 'DC volts')}
      ${opt('q2', 'AC volts')}
      ${opt('q2', 'Diode test', { checked: true, cls: 'was-wrong' })}
      ${opt('q2', 'Continuity')}
    </div>
    <div class="feedback feedback--caution" data-show="submitted">${icon('info')}<p><b>Not quite.</b> Diode test checks one-way conduction, which a fuse does not do.</p></div>
  </fieldset>

  <fieldset class="q">
    <legend class="vh">Question 3 of 3</legend>
    <p class="qn" aria-hidden="true">Question 3 of 3</p>
    <p class="stem">Arrange the steps to safely test a resistor in a mains appliance.</p>
    <div data-show="answering">
      <ol class="chosen">
        <li><span>Unplug the appliance from the supply</span><button class="btn btn--quiet">Remove</button></li>
        <li><span>Discharge the filter capacitor through a bleeder resistor</span><button class="btn btn--quiet">Remove</button></li>
        <li class="slot"><span>Tap the next step below</span></li>
      </ol>
      <div class="pool">
        <button class="btn btn--secondary">Select the ohms mode on the meter</button>
        <button class="btn btn--secondary">Measure and compare against the marked value</button>
        <button class="btn btn--secondary">Lift one leg of the resistor out of circuit</button>
      </div>
    </div>
    <div data-show="submitted">
      <ol class="chosen">
        <li><span>Unplug the appliance from the supply</span><span></span></li>
        <li><span>Discharge the filter capacitor through a bleeder resistor</span><span></span></li>
        <li><span>Lift one leg of the resistor out of circuit</span><span></span></li>
        <li><span>Select the ohms mode on the meter</span><span></span></li>
        <li><span>Measure and compare against the marked value</span><span></span></li>
      </ol>
      <div class="feedback feedback--pass">${icon('check')}<p><b>Correct.</b></p></div>
    </div>
  </fieldset>

  <div data-show="answering" class="q-check"><button class="btn btn--primary btn--lg" data-state-set="submitted" disabled>Check answers</button>
    <p class="t-sm muted" style="margin-top:8px">Answer every question to check your answers.</p></div>
  <p class="score num" data-show="submitted">You scored 2 out of 3.</p>
</article>`,
`<div data-show="answering">${nextbar('<span class="grow"></span>', { quiet: '<a class="btn btn--quiet grow" href="#">Skip for now</a>' })}</div>
<div data-show="submitted">${nextbar(`<a class="btn btn--primary btn--lg grow" href="module.html">Go to next item ${icon('right', 'i--20 fwd')}</a>`)}</div>`))

// ---------- test runner (pre-test, form A, bank items verbatim) ----------
const TEST = [
  ['A customer reports a fault. What does a technician do before opening the appliance?', [
    'Confirm the symptom for themselves, and note the conditions under which it appears',
    'Order the part that fails most often on that model and fit it without testing anything',
    'Strip the appliance down to its bare boards so every part can be inspected at once',
    'Quote the customer a firm price for the repair before the fault has been seen'], 1],
  ['A resistor is banded red, violet, brown, gold. What is its value?', ['27 ohms', '270 kilohms', '2.7 kilohms', '270 ohms'], 2],
  ['A meter set to ohms reads OL across a component that should conduct. What does that mean?', [
    'The component is short circuit',
    'The meter is on the wrong range and the reading means nothing',
    'The path through the component is broken',
    'The component is within tolerance'], -1],
]
page('test.html', 'Test runner', { bodyClass: 'on-surface', state: 'sitting', states: [['intro', 'Before'], ['sitting', 'Sitting'], ['recorded', 'After Submit']] }, `
<div data-show="intro">
  ${topbar('Learn')}
  <main class="reading">
    <a class="btn btn--quiet back" href="module.html">${icon('left', 'i--20 bwd')}Module 1</a>
    <h1>Module 1 pre-test</h1>
    <p class="item-meta">Test • 3 questions</p>
    <div class="card">
      <ul class="test-list">
        <li>This test shows what you already know before the lessons. It is fine not to know an answer.</li>
        <li>There is no feedback. You will not see which answers were right.</li>
        <li>The lessons in this module open when you submit it.</li>
      </ul>
      <button class="btn btn--primary btn--lg" data-state-set="sitting" style="margin-top:8px">Start the pre-test</button>
    </div>
  </main>
</div>

<div data-show="sitting">
  <header class="testbar">Module 1 pre-test<button class="btn btn--quiet">Leave</button></header>
  <main class="reading">
    ${TEST.map(([stem, options, picked], i) => `
    <fieldset class="q">
      <legend class="vh">Question ${i + 1} of 3</legend>
      <p class="qn" aria-hidden="true">Question ${i + 1} of 3</p>
      <p class="stem">${stem}</p>
      <div class="options">${options.map((o, k) => opt('t' + i, o, { checked: k === picked })).join('')}</div>
    </fieldset>`).join('')}
  </main>
  <div class="nextbar"><div class="nextbar-inner"><span class="status num">2 of 3 answered</span><button class="btn btn--primary btn--lg" disabled>Submit</button></div></div>
</div>

<div data-show="recorded">
  ${topbar('Learn')}
  <main class="reading recorded">
    <h1>Pre-test recorded</h1>
    <p class="item-meta">Test • Done</p>
    <p class="score num" style="margin:0">You scored 2 out of 3.</p>
    <p class="muted" style="margin-top:8px">Your lessons in Module 1 are now open. You will take a matching test after the lessons.</p>
    ${scale(M1_SIZES, 1, { current: 1, land: 0, lg: true })}
    <p class="lead-words num">1 of 11 items done</p>
    <a class="btn btn--primary btn--lg" href="module.html">Start the first lesson ${icon('right', 'i--20 fwd')}</a>
  </main>
</div>`)

// ---------- labs gallery ----------
const LABS = [
  ['3d', 'gauge', '3D multimeter', 'A digital multimeter on the bench with parts to measure, and an analog meter to read.', 'Module 1'],
  ['3d', 'cube', '3D Workbench', 'Five appliances to turn around, open up and put back together.', 'Modules 3, 4 and 9'],
  ['3d', 'board', 'PCB layout', 'Place the parts and route the copper for three circuits, then print at true scale.', 'Module 2'],
  ['3d', 'wave', 'Power supply stages', 'See the waveform at each stage of a power supply.', 'Module 2'],
  ['fault', 'find', 'Electric fan', 'Find the fault in Service Mode.', 'Module 3'],
  ['fault', 'find', 'Flat iron', 'Find the fault in Service Mode.', 'Module 4'],
  ['fault', 'find', 'Rechargeable lamp', 'Find the fault in Service Mode.', 'Module 4'],
  ['fault', 'find', 'CCTV camera', 'Find the fault in Service Mode.', 'Module 5'],
  ['fault', 'find', 'Fire alarm zone', 'Find the fault in Service Mode.', 'Module 7'],
  ['fault', 'find', 'Audio amplifier', 'Find the fault in Service Mode.', 'Module 8'],
  ['fault', 'find', 'Television', 'Find the fault in Service Mode.', 'Module 9'],
  ['fault', 'find', 'Motor controller', 'Find the fault in Service Mode.', 'Module 9'],
  ['act', 'puzzle', 'Flat iron parts', 'An activity on the parts of a flat iron.', 'Module 4'],
  ['act', 'puzzle', 'Lighting unit parts', 'An activity on the parts of a rechargeable lighting unit.', 'Module 4'],
  ['act', 'puzzle', 'CCTV signal', 'An activity on how a CCTV system is connected.', 'Module 5'],
  ['act', 'puzzle', 'Fire alarm signal', 'An activity on how a fire alarm system is connected.', 'Module 6'],
  ['act', 'puzzle', 'Audio signal', 'An activity on how a sound system is connected.', 'Module 8'],
  ['act', 'puzzle', 'Television boards', 'An activity on the boards inside a television.', 'Module 9'],
  ['act', 'puzzle', 'Control board', 'An activity on the parts of a control board.', 'Module 9'],
]
const KINDS = [['3d', 'Labs'], ['fault', 'Fault finding'], ['act', 'Activities']]
page('labs.html', 'Labs gallery', { bodyClass: 'has-tabbar' }, `
${topbar('Labs')}
<main class="page split">
  <div class="split-aside">
    <div>
      <h1 class="display">Labs</h1>
      <p class="sub">Every simulation in the course, open for extra practice. Practice here does not count towards your module progress.</p>
    </div>
    <div class="chips" role="group" aria-label="Filter labs">
      <button class="chip" data-filter="all" aria-pressed="true">All</button>
      ${KINDS.map(([k, n]) => `<button class="chip" data-filter="${k}" aria-pressed="false">${n}</button>`).join('')}
    </div>
  </div>
  <div class="split-main">
    ${KINDS.map(([k, n]) => `
    <section class="index-block" data-kind="${k}">
      <div class="index-head"><h2>${n}</h2><span class="count num">${LABS.filter(l => l[0] === k).length}</span></div>
      <ul class="index">
        ${LABS.filter(l => l[0] === k).map(([, , title, blurb, meta]) => `
        <li><a class="index-row" href="#"><span><span class="index-title">${title}</span><span class="blurb">${blurb}</span><span class="meta">${meta}</span></span>${chev}</a></li>`).join('')}
      </ul>
    </section>`).join('')}
  </div>
</main>
${tabbar('Labs')}`)

// ---------- components: the specimen sheet a reviewer reads, with measured contrast ----------
const TOK = {
  paper: '#F5F3EE', surface: '#FFFFFF', 'surface-2': '#EEEBE5', ink: '#1D1C1A', 'ink-2': '#4A4843', 'ink-3': '#68645D',
  line: '#E2DFD8', 'control-line': '#8B877F', accent: '#0066CC', 'accent-soft': '#EAF1F9', white: '#FFFFFF',
  danger: '#B3372A', 'danger-bg': '#FBEEEB', pass: '#186A3F', 'pass-bg': '#E9F4EC', caution: '#8A500A', 'caution-bg': '#FAF0DD',
}
const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a, b) => { const [x, y] = [lum(TOK[a]), lum(TOK[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
// [foreground, ground, the ratio it must reach, where it is used]
const PAIRS = [
  ['ink', 'paper', 4.5, 'Titles and text on the page ground'],
  ['ink', 'surface', 4.5, 'Reading text'],
  ['ink-2', 'paper', 4.5, 'Secondary text on the page ground'],
  ['ink-2', 'surface', 4.5, 'Secondary text on white'],
  ['ink-3', 'paper', 4.5, 'Meta lines on the page ground'],
  ['ink-3', 'surface', 4.5, 'Meta lines on white'],
  ['ink-3', 'surface-2', 4.5, 'Meta lines on a pressed row'],
  ['accent', 'surface', 4.5, 'Links and quiet buttons on white'],
  ['accent', 'paper', 4.5, 'Links and quiet buttons on the page ground'],
  ['ink', 'accent-soft', 4.5, 'A selected answer'],
  ['white', 'ink', 4.5, 'The primary button'],
  ['white', 'accent', 4.5, 'The mark inside a selected answer'],
  ['danger', 'danger-bg', 4.5, 'The Safety label'],
  ['ink', 'danger-bg', 4.5, 'Safety text'],
  ['ink', 'pass-bg', 4.5, 'Feedback text, correct'],
  ['ink', 'caution-bg', 4.5, 'Feedback text, not yet'],
  ['pass', 'paper', 3, 'The done mark in the outline'],
  ['pass', 'pass-bg', 3, 'The feedback icon, correct'],
  ['caution', 'caution-bg', 3, 'The feedback icon, not yet'],
  ['control-line', 'surface', 3, 'Control outlines and short ticks on white'],
  ['control-line', 'paper', 3, 'Control outlines and short ticks on the page ground'],
  ['accent', 'paper', 3, 'The current tick and the focus ring'],
]
let contrastFails = 0
const pairRows = PAIRS.map(([fg, bg, need, use]) => {
  const r = ratio(fg, bg), ok = r >= need
  if (!ok) contrastFails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.toFixed(2)} (needs ${need}) ${fg} on ${bg}`)
  const sample = need < 4.5 ? `<i style="display:block;width:18px;height:3px;border-radius:2px;background:${TOK[fg]}"></i>` : 'Aa'
  return `<tr><td><span class="sw" style="background:${TOK[bg]};color:${TOK[fg]}">${sample}</span></td><td>${fg} on ${bg}</td><td class="num">${r.toFixed(2)} to 1</td><td class="num">${need} to 1</td><td>${ok ? 'Passes' : 'Fails'}</td><td>${use}</td></tr>`
}).join('')
console.log(contrastFails ? `${contrastFails} contrast pair(s) FAIL` : 'all contrast pairs pass')

const specItem = (state, title, meta, extra = '') => {
  const st = state === 'done' ? icon('check', 'done') : state === 'locked' ? icon('lock', 'lock') : '<span class="ring"></span>'
  const inner = `<span class="st">${st}</span><span><span class="ti">${title}</span><span class="me">${meta}</span>${extra}</span>`
  return state === 'locked'
    ? `<li><span class="outline-item is-locked" aria-disabled="true">${inner}</span></li>`
    : `<li><a class="outline-item" href="#"${state === 'current' ? ' aria-current="true"' : ''}>${inner}</a></li>`
}
page('components.html', 'Components', { state: 'submitted', style: `
  .spec { margin-top: 56px; } .spec:first-of-type { margin-top: 40px; }
  .spec > .index-head { margin-bottom: 24px; }
  .spec-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .spec-row + .spec-row { margin-top: 16px; }
  .spec-grid { display: grid; gap: 24px; } @media (min-width: 900px) { .spec-grid { grid-template-columns: 1fr 1fr; gap: 40px; } }
  .spec-note { font-size: 0.9375rem; line-height: 1.375rem; color: var(--ink-3); margin-top: 12px; max-width: 60ch; }
  .sw { display: inline-grid; place-items: center; width: 44px; height: 32px; border-radius: 8px; font-weight: 650; box-shadow: inset 0 0 0 1px var(--hairline); }
  .type-row { display: grid; gap: 4px; padding: 16px 0; border-top: 1px solid var(--line); } .type-row:first-child { border-top: 0; }
  .spec .card { padding: 24px; } .spec .callout { margin: 0; } .spec .feedback { margin-top: 0; }
  .spec .index .outline-item { margin: 0; }
` }, `
${topbar('Learn')}
<main class="page" style="max-width:calc(1040px + 2 * var(--gutter))">
  <h1 class="display">Components</h1>
  <p class="sub" style="max-width:52ch">Every part of Warm Paper in one place, in each of its states. Hover, press and tab through them: those states are live on this page.</p>

  <section class="spec">
    <div class="index-head"><h2>Colour and measured contrast</h2><span class="count">WCAG 2.2 AA</span></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Sample</th><th>Pair</th><th>Measured</th><th>Needs</th><th>Result</th><th>Used for</th></tr></thead>
      <tbody>${pairRows}</tbody>
    </table></div>
    <p class="spec-note">Text needs 4.5 to 1. Icons, control outlines and the ticks of the scale need 3 to 1. The ratios are computed by the build script from the token values.</p>
  </section>

  <section class="spec">
    <div class="index-head"><h2>Type</h2><span class="count">One family, eight steps</span></div>
    <div>
      <div class="type-row"><p class="display">Pick up where you left off</p><p class="meta">Display. Home and Labs only. 36, 48 and 56 px by screen width, weight 700</p></div>
      <div class="type-row"><h1>Making a part safe to measure</h1><p class="meta">Title. 30, 36 and 40 px, weight 700</p></div>
      <div class="type-row"><h2>The charge that stays behind</h2><p class="meta">Heading. 22 and 24 px, weight 650</p></div>
      <div class="type-row"><h3>Measure a resistor inside a mains appliance</h3><p class="meta">Subheading. 19 px, weight 650</p></div>
      <div class="type-row"><p style="max-width:var(--measure)">Pulling the plug removes the supply, but it does not empty the appliance. The large filter capacitor in a power supply can stay charged to more than 300 volts, for minutes or longer.</p><p class="meta">Body. 17 px on 26, weight 400, at most 36 rem wide, about 75 characters</p></div>
      <div class="type-row"><p class="meta">Reading • 7 min</p><p class="meta">Meta. 15 px, always under the title it describes</p></div>
      <div class="type-row"><p class="label">Your judgement</p><p class="meta">Label. 13 px, weight 500</p></div>
      <div class="type-row"><p style="font:500 1.0625rem var(--font-mono)">0.968 kΩ</p><p class="meta">Measurement. Geist Mono, for meter readings and the participant code only</p></div>
    </div>
  </section>

  <section class="spec">
    <div class="index-head"><h2>The scale</h2><span class="count">One tick per item</span></div>
    <div class="spec-grid">
      <div><div class="scale scale--lg">${'<i></i>'.repeat(11)}</div><p class="spec-note">Not started. Every tick is short.</p></div>
      <div>${scale(M1_SIZES, 7, { current: 7, lg: true })}<p class="spec-note">In progress. Long ink ticks are done, the blue tick is the next item, a wider gap parts the sections.</p></div>
      <div>${scale(M1_SIZES, 11, { lg: true })}<p class="spec-note">Complete. Every tick is long and green.</p></div>
      <div>${scale(M1_SIZES, 7, { current: 7 })}<p class="spec-note">The small size, used in a module row.</p></div>
    </div>
  </section>

  <section class="spec">
    <div class="index-head"><h2>Buttons and chips</h2><span class="count">One primary per screen</span></div>
    <div class="spec-row">
      <button class="btn btn--primary btn--lg">Continue ${icon('right', 'i--20 fwd')}</button>
      <button class="btn btn--primary">Check answers</button>
      <button class="btn btn--secondary">Mark lab as done</button>
      <button class="btn btn--quiet">${icon('left', 'i--20 bwd')}All modules</button>
      <button class="btn btn--secondary btn--icon" aria-label="Previous item">${icon('left', 'i--20')}</button>
      <button class="btn btn--primary" disabled>Submit</button>
    </div>
    <div class="spec-row">
      <button class="chip" aria-pressed="true">All</button><button class="chip" aria-pressed="false">Fault finding</button><button class="chip" aria-pressed="false">Activities</button>
    </div>
  </section>

  <section class="spec">
    <div class="index-head"><h2>Item rows</h2><span class="count">Done, current, to do, locked</span></div>
    <ul class="index" style="max-width:560px">
      ${specItem('done', 'Asking the meter the right question', 'Reading • 5 min')}
      ${specItem('current', 'Making a part safe to measure', 'Reading • 7 min')}
      ${specItem('todo', 'Multimeter lab: test the parts', 'Lab • 15 min')}
      ${specItem('locked', 'Post-test', 'Test • 3 questions', '<span class="me">Opens after the pre-test</span>')}
    </ul>
  </section>

  <section class="spec">
    <div class="index-head"><h2>Answers and feedback</h2><span class="count">Red is never a wrong answer</span></div>
    <div class="spec-grid">
      <div class="options">
        ${opt('s1', 'Not chosen')}
        ${opt('s1', 'Chosen', { checked: true })}
      </div>
      <div class="options">
        ${opt('s2', 'Chosen and correct, after Check answers', { checked: true, cls: 'was-right' })}
        ${opt('s3', 'Chosen and not correct, after Check answers', { checked: true, cls: 'was-wrong' })}
      </div>
      <div class="feedback feedback--pass">${icon('check')}<p><b>Correct.</b> Five percent of 4.7 kilohms is 235 ohms.</p></div>
      <div class="feedback feedback--caution">${icon('info')}<p><b>Not quite.</b> Diode test checks one-way conduction.</p></div>
    </div>
  </section>

  <section class="spec">
    <div class="index-head"><h2>Callouts and fields</h2><span class="count">Red is for safety only</span></div>
    <div class="spec-grid">
      <div class="callout callout--safety" role="note" aria-label="Safety"><p class="lede">${icon('warn', 'i--20')}Safety</p><p>A filter capacitor can hold a lethal charge long after the unit is unplugged.</p></div>
      <div class="callout callout--caution"><p class="lede">${icon('info', 'i--20')}Before you start</p><p>You have 3 items left in this module. You can still take the post-test now.</p></div>
      <div class="callout"><p class="lede">Note</p><p>Lifting one leg removes the parallel paths.</p></div>
      <div class="field"><label for="sp">What does the meter show?</label><div class="row-in"><input class="input" id="sp" inputmode="decimal" placeholder="0.000"><button class="btn btn--secondary">Record</button></div></div>
    </div>
  </section>
</main>`)

// ---------- index: both widths side by side ----------
const PAGES = [
  ['home.html', 'Home'], ['module.html', 'Module page'], ['player-reading.html', 'Player: Reading'],
  ['player-lab.html', 'Player: Lab'], ['player-quiz.html', 'Player: Practice quiz'], ['test.html', 'Test runner'], ['labs.html', 'Labs gallery'], ['components.html', 'Components'],
]
writeFileSync(join(out, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>EPAS redesign mockups</title>
<style>
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: #E9ECF0; color: #1F2329; }
  header { padding: 16px 24px; background: #2B2F36; color: #E8EAED; }
  h1 { font-size: 18px; margin: 0 0 4px; } p { margin: 0; }
  .bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
  button { font: 600 13px/1.4 system-ui, sans-serif; border: 1px solid #6B7280; background: transparent; color: inherit; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
  button[aria-pressed="true"] { background: #E8EAED; color: #1F2329; }
  .sep { width: 1px; height: 20px; background: #6B7280; margin: 0 6px; }
  main { display: flex; gap: 24px; padding: 24px; align-items: flex-start; overflow-x: auto; }
  figure { margin: 0; } figcaption { font-weight: 600; margin-bottom: 8px; }
  figcaption a { font-weight: 400; margin-left: 8px; }
  .phone iframe { width: 390px; height: 800px; }
  .desk { width: 832px; height: 520px; flex: none; }
  .desk iframe { width: 1280px; height: 800px; transform: scale(0.65); transform-origin: 0 0; }
  iframe { border: 1px solid #B6BDC8; border-radius: 10px; background: #fff; display: block; }
</style>
</head>
<body>
<header>
  <h1>EPAS redesign mockups</h1>
  <p>Each page is shown at phone width (390 px) and desktop width (1280 px, scaled to 65 percent). Open a page on its own with the links for full size.</p>
  <div class="bar"><span>Page</span>${PAGES.map(([f, n], i) => `<button data-page="${f}" aria-pressed="${i === 2}">${n}</button>`).join('')}</div>
</header>
<main>
  <figure class="phone"><figcaption>Phone, 390 px <a id="lp" href="#">open full size</a></figcaption><iframe id="fp" title="Phone preview"></iframe></figure>
  <figure><figcaption>Desktop, 1280 px <a id="ld" href="#">open full size</a></figcaption><div class="desk"><iframe id="fd" title="Desktop preview"></iframe></div></figure>
</main>
<script>
(function () {
  var page = 'player-reading.html'
  function show() {
    document.getElementById('fp').src = page + '?embed=1'
    document.getElementById('fd').src = page + '?embed=1'
    document.getElementById('lp').href = page
    document.getElementById('ld').href = page
    document.querySelectorAll('[data-page]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.page === page)) })
  }
  document.addEventListener('click', function (e) {
    var p = e.target.closest('[data-page]')
    if (p) { page = p.dataset.page; show() }
  })
  show()
})()
</script>
</body>
</html>
`)
console.log('wrote index.html')
