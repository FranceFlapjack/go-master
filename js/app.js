// App shell: curriculum sidebar, hash router, home and lesson pages, mute + activity footer.
import { renderLesson } from './lesson.js'
import { progress } from './progress.js'
import { mountActivity } from './activity-grid.js'
import { sound } from './sound.js'
import { mountPlay } from './play.js'
import { mountReview } from './review-page.js'
import { review } from './review.js'
import { setActiveViewer } from './sgf-viewer.js'
import { mountFamily } from './family.js'
import { mountWelcome } from './welcome.js'
import { mountPixelGo } from './pixel-go.js'
import { mountStory } from './story.js'
import { mascot, catHeadHTML } from './mascot.js'

const $ = s => document.querySelector(s)
let curriculum = null
let current = null // {track, slug}
let unsubLesson = null
let unmountPage = null

const ICON_SOUND_ON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8v4h3l4 3V5L6 8zM13 7a4 4 0 010 6M15.5 4.5a7.5 7.5 0 010 11"/></svg>'
const ICON_SOUND_OFF = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8v4h3l4 3V5L6 8zM13 8l4 4M17 8l-4 4"/></svg>'

async function boot() {
  curriculum = await (await fetch('content/curriculum.json')).json()
  renderSidebar()
  mountActivity($('#activity'))
  const mute = $('#mute')
  const paintMute = () => { mute.innerHTML = sound.muted ? ICON_SOUND_OFF : ICON_SOUND_ON; mute.setAttribute('aria-pressed', String(sound.muted)); mute.title = sound.muted ? 'Sound off' : 'Sound on' }
  paintMute(); mute.addEventListener('click', () => { sound.toggle(); paintMute() })
  review.ensureSeeded()   // everything solved before the review existed joins the ladder, spread over two weeks
  mountFamily('go')
  // The logo replays the whole welcome: the curtain, then the story from its top as you scroll on (#/welcome does both).
  // The series bubble still opens on hover. Caught on the way down, at .brand, so family.js's own click on the logo
  // (which toggles the bubble) never runs; family.js stays as shared. Same wiring as Chess Master (2026-10-27).
  document.querySelectorAll('.brand').forEach(brand => {
    const logo = brand.querySelector('.logo-btn')
    logo.setAttribute('aria-label', 'Go Master: replay the welcome'); logo.removeAttribute('aria-haspopup')
    brand.addEventListener('click', e => { if (logo.contains(e.target)) { e.stopPropagation(); location.hash = '#/welcome' } }, true)
    // the name goes to the course cards (#/course); clicked while already there, it scrolls back to them
    brand.querySelector('.brand-text').addEventListener('click', toCourse)
  })
  $('.topnav [data-nav="course"]').addEventListener('click', toCourse)
  // the cat's own switch, beside the sound: hints and tips go inline when it is off
  const cat = $('#cat')
  cat.innerHTML = catHeadHTML(20)
  const paintCat = () => { cat.setAttribute('aria-pressed', String(mascot.enabled)); cat.title = mascot.enabled ? 'Tips from the cat: on' : 'Tips from the cat: off' }
  paintCat(); cat.addEventListener('click', () => { mascot.enabled = !mascot.enabled })
  mascot.mount()   // the cat lives in its corner from the start, quiet until it has something to say
  document.addEventListener('mascot-toggle', paintCat)
  // A course or tool card (or a button) grows into the title of the page it opens, as the page fades in — the
  // same transition as Poker Master's. The browser's View Transitions; a plain jump where there are none, or
  // where motion is reduced, or for a click meant for a new tab.
  // touch (Draft 3, as in Poker and Chess Master): the first tap turns a card over, the second opens it. Capture
  // phase, so it runs before the opening transition below
  $('#main').addEventListener('click', e => {
    if (!matchMedia('(hover: none)').matches) return
    const card = e.target.closest('.flip-card')
    document.querySelectorAll('.flip-card.turned').forEach(c => { if (c !== card) c.classList.remove('turned') })
    if (card && !card.classList.contains('turned')) { e.preventDefault(); e.stopImmediatePropagation(); card.classList.add('turned') }
  }, true)
  $('#main').addEventListener('click', e => {
    // every way off the home into a lesson or a tool: the cards, the story's buttons, the Continue card
    const a = e.target.closest('a[href^="#/lesson/"], a[href="#/play"], a[href="#/review"]')
    if (!a || !document.documentElement.classList.contains('at-home')) return
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    const from = a.closest('.flip-card, .continue') || a   // what grows into the title: the whole card, or the button itself
    from.style.viewTransitionName = 'opening'
    // the title the reader sees on the card flies on its own into the page's h1, so the words stay words while the box grows
    // (a stone's title sits under it, the same on both faces)
    const title = from.querySelector('.flip-title, h3')
    if (title) title.style.viewTransitionName = 'opening-title'
    const named = () => [$('#main .lesson-head, #main .hero'), $('#main :is(.lesson-head, .hero) h1')]
    const t = document.startViewTransition(async () => {
      history.pushState(null, '', a.getAttribute('href'))   // pushState fires no hashchange, so the page is drawn once, here
      await route()
      const [head, h1] = named()
      if (head) head.style.viewTransitionName = 'opening'
      if (h1 && title) h1.style.viewTransitionName = 'opening-title'
    })
    // a tab drawing no frames (hidden, or a stalled browser) never starts the transition; skipping it still runs
    // the update above, so the click always opens the page
    const guard = setTimeout(() => t.skipTransition(), 1000)
    t.updateCallbackDone.finally(() => clearTimeout(guard))
    t.ready.catch(() => {})   // a skipped transition rejects `ready`; the page has still opened
    t.finished.finally(() => named().forEach(el => { if (el) el.style.viewTransitionName = '' }))   // one name per page, or the next transition is skipped
  })
  $('#menu').addEventListener('click', () => toggleSidebar())
  $('#scrim').addEventListener('click', () => toggleSidebar(false))
  document.addEventListener('pointerdown', () => sound.unlock(), { once: true })
  progress.onChange(() => renderSidebar())
  window.addEventListener('hashchange', route)
  // the series welcome, the first time this browser opens the app — a curtain over the app, not a route
  if (location.hash !== '#/welcome') welcome()
  window.addEventListener('resize', () => { if (innerWidth > 760) toggleSidebar(false) }) // an `open` left over from the narrow layout is invisible on desktop and must not survive back into it
  route()
}

function visibleTracks() { return curriculum.tracks.filter(t => !t.beginner || progress.beginner) }
function allLessons() { return visibleTracks().flatMap(t => t.lessons.map(l => ({ ...l, track: t.id, trackTitle: t.title }))) }
function lessonId(track, slug) { return `${track}/${slug}` }

function renderSidebar() {
  const nav = $('#curriculum')
  const open = new Set([...nav.querySelectorAll('.track.open')].map(t => t.dataset.track))
  if (current) open.add(current.track)
  const playLink = `<a class="nav-play${location.hash.startsWith('#/play') ? ' current' : ''}" href="#/play"><span class="num">▶</span><span class="name">Play</span></a>`
  const n = review.count()
  const reviewLink = `<a class="nav-play${location.hash.startsWith('#/review') ? ' current' : ''}" href="#/review"><span class="num">↻</span><span class="name">Review</span>${n ? `<span class="nav-badge">${n}</span>` : ''}</a>`
  nav.innerHTML = '<div class="nav-label">Tools</div>' + playLink + reviewLink + '<div class="nav-label">Learn</div>' + visibleTracks().map((t, i) => {
    const ready = t.lessons.filter(l => l.ready)
    const done = ready.filter(l => progress.isLessonDone(lessonId(t.id, l.slug))).length
    const pct = ready.length ? Math.round(100 * done / ready.length) : 0
    return `<div class="track${open.has(t.id) ? ' open' : ''}" data-track="${t.id}">
      <button class="track-head" aria-expanded="${open.has(t.id)}">
        <span class="num">${t.beginner ? '0' : i + (progress.beginner ? 0 : 1)}</span><span class="name">${esc(t.title)}</span>
        <span class="bar" title="${done}/${ready.length} done"><i style="width:${pct}%"></i></span><span class="chev">▶</span>
      </button>
      <ul class="lessons">${t.lessons.map(l => {
        const id = lessonId(t.id, l.slug)
        const done = progress.isLessonDone(id)
        const cls = ['lesson-link', l.ready ? '' : 'planned', done ? 'done' : (progress.triesFor(id) ? 'started' : ''), current && current.track === t.id && current.slug === l.slug ? 'current' : ''].filter(Boolean).join(' ')
        return `<li><a class="${cls}" href="#/lesson/${t.id}/${l.slug}"${l.ready ? '' : ' aria-disabled="true"'}><span class="tick"></span><span>${esc(l.title)}</span>${l.ready ? '' : '<span class="soon">soon</span>'}</a></li>`
      }).join('')}</ul>
    </div>`
  }).join('')
  nav.querySelectorAll('.track-head').forEach(b => b.addEventListener('click', () => { const t = b.parentElement; t.classList.toggle('open'); b.setAttribute('aria-expanded', t.classList.contains('open')) }))
}

// the name and the bar's Course link go to the course cards (#/course); clicked while already there, they scroll back to them
function toCourse(e) {
  if (location.hash !== '#/course') return
  e.preventDefault(); toggleSidebar(false); $('#course')?.scrollIntoView({ behavior: 'smooth' })
}

// the bar's link for the page you are on
function markNav(hash) {
  const here = hash.startsWith('#/play') ? 'play' : hash.startsWith('#/review') ? 'review' : 'course'   // a lesson is part of the course
  document.querySelectorAll('.topnav a').forEach(a => { const on = a.dataset.nav === here; a.classList.toggle('current', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') })
}

function toggleSidebar(force) {
  const s = $('#sidebar'), open = force ?? !s.classList.contains('open')
  s.classList.toggle('open', open); $('#scrim').classList.toggle('open', open)
}

/** The series welcome, with this app's 16-bit goban behind it. */
function welcome(force = false) { const w = mountWelcome({ app: 'go', word: 'Go', force }); if (w) mountPixelGo(w.root) }

async function route() {
  if (location.hash === '#/welcome') {
    history.replaceState(null, '', '#/')
    welcome(true)
  }
  const hash = location.hash || '#/'
  const main = $('#main')
  toggleSidebar(false)
  markNav(hash)
  document.documentElement.classList.remove('at-home')
  if (unmountPage) { unmountPage(); unmountPage = null }
  setActiveViewer(null) // the previous page's game viewer must not keep the arrow keys
  mascot.hide()         // a hint belongs to the page it was given on
  const m = hash.match(/^#\/lesson\/([\w-]+)\/([\w-]+)/)
  if (m) return showLesson(main, m[1], m[2])
  current = null
  renderSidebar()
  if (hash.startsWith('#/play')) { document.title = 'Play · Go Master'; unmountPage = mountPlay(main); window.scrollTo({ top: 0 }); return }
  if (hash.startsWith('#/review')) { document.title = 'Review · Go Master'; unmountPage = mountReview(main); window.scrollTo({ top: 0 }); renderSidebar(); return }
  showHome(main)
  if (hash === '#/course') $('#course').scrollIntoView()   // the name in the top bar lands on the cards, past the story
  else window.scrollTo({ top: 0 })                         // the home (and the welcome) start at the top of the story
}

// A card that turns over (css .flip-card): a stone — white and black turn about — with the track's shape on a small
// piece of board; the description on its back; its title under it, the same for both faces. Text arrives escaped.
const flipCard = ({ href, label, motif, title, blurb, meta = '', go }) => `<a class="flip-card" href="${href}"><div class="flip">
  <div class="face front"><span class="eyebrow">${label}</span>${drawMotif(motif)}</div>
  <div class="face back"><p>${blurb}</p>${meta ? `<span class="meta">${meta}</span>` : ''}<span class="go">${go}</span></div>
</div><h3 class="flip-title">${title}</h3></a>`

// Each card's shape, on a 5×5 corner of a board (x, y from the top left; `edge`: the sides that are the board's edge).
// Decoration, not positions: nothing here is a claim about the game.
const MOTIF = {
  'first-steps': { b: '2,2', lib: '2,1 1,2 3,2 2,3' },                                          // one stone, four liberties
  capturing: { b: '1,0 0,1 2,1 0,2 3,2 1,3 3,3', w: '1,1 1,2 2,2 2,3' },                      // a ladder's staircase
  'life-and-death': { edge: 'b', b: '0,3 1,3 2,3 3,3 4,3 0,4 2,4 4,4', w: '0,2 1,2 2,2 3,2 4,2' },   // two eyes on the edge
  opening: { edge: 'tr', star: '1,3', b: '1,3' },                                                // the star point of a corner
  joseki: { edge: 'tr', w: '1,3', b: '2,2' },                                                    // the 3-3 under the 4-4
  strategy: { b: '1,0 1,1 1,2 1,3 1,4', arrow: 'M2.1 2H4.2M3.6 1.4L4.2 2L3.6 2.6' },            // a wall, and which way it faces
  endgame: { edge: 'b', b: '0,3 1,3 2,3 3,4', w: '0,2 1,2 2,2 3,3 4,3' },                       // a hane on the first line
  games: { b: '1,1 2,1 3,2 1,3', w: '2,2 1,2 3,1 2,3 3,3' },                                    // the middle of a game
  play: { b: '1,2', w: '3,2' },
  review: { b: '2,2', arrow: 'M3.35 2A1.35 1.35 0 1 1 2.675 .83M2.18 .89L2.675 .83L2.48 .37' },
}
function drawMotif(id) {
  const m = MOTIF[id] || MOTIF.play, e = m.edge || '', at = s => (s || '').split(' ').filter(Boolean).map(p => p.split(',').map(Number))
  let d = ''
  for (let k = 0; k < 5; k++) {
    d += `<path class="ln${(k === 0 && e.includes('l')) || (k === 4 && e.includes('r')) ? ' edge' : ''}" d="M${k} ${e.includes('t') ? 0 : -.5}V${e.includes('b') ? 4 : 4.5}"/>`
    d += `<path class="ln${(k === 0 && e.includes('t')) || (k === 4 && e.includes('b')) ? ' edge' : ''}" d="M${e.includes('l') ? 0 : -.5} ${k}H${e.includes('r') ? 4 : 4.5}"/>`
  }
  d += at(m.star).map(([x, y]) => `<circle class="star" cx="${x}" cy="${y}" r=".1"/>`).join('')
  d += at(m.lib).map(([x, y]) => `<circle class="lib" cx="${x}" cy="${y}" r=".13"/>`).join('')
  d += at(m.b).map(([x, y]) => `<circle class="b" cx="${x}" cy="${y}" r=".46"/>`).join('')
  d += at(m.w).map(([x, y]) => `<circle class="w" cx="${x}" cy="${y}" r=".46"/>`).join('')
  if (m.arrow) d += `<path class="arrow" d="${m.arrow}"/>`
  return `<svg class="flip-motif" viewBox="-.6 -.6 5.2 5.2" aria-hidden="true">${d}</svg>`
}

function showHome(main) {
  document.title = 'Go Master'
  document.documentElement.classList.add('at-home')   // the home: no cat, and the bar's Course link is the current one
  const lessons = allLessons()
  const last = progress.state.lastLesson && lessons.find(l => lessonId(l.track, l.slug) === progress.state.lastLesson)
  const next = lessons.find(l => l.ready && !progress.isLessonDone(lessonId(l.track, l.slug)))
  const cont = last && !progress.isLessonDone(progress.state.lastLesson) ? last : next
  // a returning reader continues; a new one picks a door by what they already know
  const cta = last && cont === last
    ? { href: `#/lesson/${cont.track}/${cont.slug}`, label: `Continue: ${esc(cont.title)}`, today: 'Pick up where you left off', secondary: { href: '#/play', label: 'Play a game' } }
    : { href: '#/lesson/first-steps/the-board-and-the-stones', label: 'New to Go? Start here', today: 'Your first lesson takes five minutes', secondary: { href: '#/lesson/capturing/the-ladder', label: 'I know the rules' } }
  const due = review.count()
  main.innerHTML = `
    <div id="story"></div>
    <div class="page home-course" id="course">
      <h2>The course</h2>
      ${cont ? `<div class="card continue"><div><span class="eyebrow">${last && cont === last ? 'Continue' : 'Start here'}</span><h3>${esc(cont.title)}</h3><div class="small">${esc(cont.trackTitle)}</div></div><a class="btn primary" href="#/lesson/${cont.track}/${cont.slug}">Open lesson</a></div>` : ''}
      <p class="small flip-hint">Tap a stone to turn it over, then tap again to open it.</p>
      <div class="track-grid">
        ${visibleTracks().map((t, i) => {
          const ready = t.lessons.filter(l => l.ready).length
          const done = t.lessons.filter(l => progress.isLessonDone(lessonId(t.id, l.slug))).length
          const first = t.lessons.find(l => l.ready)
          const n = t.beginner ? 0 : i + (progress.beginner ? 0 : 1)
          return flipCard({ href: first ? `#/lesson/${t.id}/${first.slug}` : '#/', label: `Track ${n}`, motif: t.id, title: esc(t.title), blurb: esc(t.blurb || ''),
            meta: `${t.lessons.length} lessons · ${ready} ready${done ? ` · ${done} done` : ''}`, go: done === t.lessons.length ? 'Review' : done ? 'Continue' : 'Start' })
        }).join('')}
      </div>
      <div class="switch-row">
        <button class="switch" id="beginner" role="switch" aria-checked="${progress.beginner}" aria-label="Show the beginner track"></button>
        <span>New to Go? Show the <em>First steps</em> track (the board, liberties, capture, two eyes, counting).</span>
      </div>
      <h2>Tools</h2>
      <div class="tool-row">
        ${flipCard({ href: '#/play', label: 'Play', motif: 'play', title: 'Play a game', blurb: 'Two players on one screen on 9×9, 13×13 or 19×19, or a weak computer opponent on 9×9. Area scoring, with the count at the end.', go: 'Play' })}
        ${flipCard({ href: '#/review', label: due ? `Review · ${due} due` : 'Review', motif: 'review', title: 'Daily review', blurb: 'Problems you have solved before, back on a ladder: right, and it returns later; wrong, and it returns tomorrow.', meta: due ? `${due} problem${due === 1 ? '' : 's'} to review today` : 'Nothing due today', go: 'Open' })}
      </div>
    </div>`
  const stopStory = mountStory(main.querySelector('#story'), { cta })
  unmountPage = stopStory   // the story's boards and loops stop when the page changes
  $('#beginner').addEventListener('click', () => { progress.beginner = !progress.beginner; stopStory(); showHome(main); renderSidebar(); main.querySelector('#course').scrollIntoView() })
}

async function showLesson(main, track, slug) {
  const t = curriculum.tracks.find(x => x.id === track)
  const l = t && t.lessons.find(x => x.slug === slug)
  if (!l || !l.ready) { location.hash = '#/'; return }
  if (t.beginner && !progress.beginner) { progress.beginner = true }
  current = { track, slug }
  renderSidebar()
  const id = lessonId(track, slug)
  main.innerHTML = '<div class="page"><p class="small">Loading…</p></div>'
  let md
  try { md = await (await fetch(`content/lessons/${track}/${slug}.md`)).text() } catch (e) { main.innerHTML = '<div class="page"><p>Could not load this lesson.</p></div>'; return }
  const page = document.createElement('div'); page.className = 'page'
  main.innerHTML = ''; main.appendChild(page)
  if (unsubLesson) { unsubLesson(); unsubLesson = null }
  const { meta, tryIds } = await renderLesson(page, md, { lessonId: id, onSolved: () => checkAuto() })
  document.title = `${meta.title || slug} · Go Master`
  progress.setLastLesson(id)

  // complete row + prev/next. A lesson with puzzles completes itself when all of them are solved.
  const lessons = allLessons(); const idx = lessons.findIndex(x => x.track === track && x.slug === slug)
  const prev = lessons.slice(0, idx).reverse().find(x => x.ready), next = lessons.slice(idx + 1).find(x => x.ready)
  const row = document.createElement('div'); row.className = 'complete-row'
  const solvedCount = () => tryIds.filter(t => progress.isTryDone(t)).length
  const paintRow = () => {
    const done = progress.isLessonDone(id); row.classList.toggle('done', done)
    if (done) row.innerHTML = `<span class="msg">Lesson complete.</span>${tryIds.length ? `<span class="count">${solvedCount()}/${tryIds.length} problems</span>` : ''}`
    else if (tryIds.length) row.innerHTML = `<span class="msg">Solve the problems to complete this lesson.</span><span class="count">${solvedCount()}/${tryIds.length}</span><button class="btn quiet" id="complete">Mark as read instead</button>`
    else row.innerHTML = `<button class="btn primary" id="complete">Mark as read</button><span class="msg">Ticks the lesson in the sidebar.</span>`
    const b = row.querySelector('#complete'); if (b) b.addEventListener('click', () => { progress.completeLesson(id); sound.play('success'); paintRow() })
  }
  function checkAuto() {
    if (!progress.isLessonDone(id) && tryIds.length && solvedCount() === tryIds.length) { progress.completeLesson(id); sound.play('success') }
    paintRow()
  }
  paintRow(); page.appendChild(row)
  unsubLesson = progress.onChange(paintRow)
  const nav = document.createElement('nav'); nav.className = 'lesson-nav'
  nav.innerHTML = `<div>${prev ? `<a href="#/lesson/${prev.track}/${prev.slug}"><span class="eyebrow">Previous</span>${esc(prev.title)}</a>` : ''}</div><div class="next">${next ? `<a href="#/lesson/${next.track}/${next.slug}"><span class="eyebrow">Next</span>${esc(next.title)}</a>` : '<a href="#/"><span class="eyebrow">Next</span>Back to the course</a>'}</div>`
  page.appendChild(nav)
  window.scrollTo({ top: 0 })
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) }

boot()
