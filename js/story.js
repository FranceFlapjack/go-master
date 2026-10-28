// The home page's story: Go told in six short scenes on the dark brand ground, before the course. The same
// redesign as Chess Master's story (2026-10-27), told with Go's own numbers: every fact is computed here, counted
// by scripts/legal-count.mjs, or cited in the last scene's sources.
//
// Each scene rises in as it reaches the screen and only then starts its own animation; everything stops when the
// page is left (the returned function), and reduced motion gets the finished pictures, still. Timers, never
// requestAnimationFrame (this app's rule: animations finish in hidden tabs).
import { Goban } from './goban.js'
import { heatmap, liberties } from './heatmap.js'
import { loadSgf } from './sgf.js'
import { BLACK, parseCoord } from './rules/go.js'

// legal positions (every chain has a liberty), counted by scripts/legal-count.mjs; rules-test checks 2×2 and 3×3
const LEGAL = [[1, 1], [2, 57], [3, 12675], [4, 24318165]]
const GAMES = [
  ['gennan-shusaku-1846', 'Shusaku, 1846', 'the ear-reddening game (1846)'],
  ['go-seigen-shusai-1933', 'Go Seigen, 1933', 'Go Seigen – Shusai (1933)'],
  ['alphago-lee-sedol-2016-g2', '2016, game 2', 'AlphaGo – Lee Sedol, game 2 (2016)'],
  ['lee-sedol-alphago-2016-g4', '2016, game 4', 'AlphaGo – Lee Sedol, game 4 (2016)'],
]
// the ladder of the lesson "The ladder" (content/lessons/capturing/the-ladder.md), read to the end there by the checker
export const LADDER = { black: 'D5 E6 F4', white: 'E5', line: 'F5 E4 E3 D4 C4 D3 D2 C3 B3 C2 B2 C1 B1 D1 E1' }
const pts = s => s.split(' ').map(c => parseCoord(c, 9))

/** `cta`: { href, label, today, secondary: { href, label } } — the hero's way in, decided by the app (start or continue). */
export function mountStory(el, { cta }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let dead = false
  const timers = new Set()
  const wait = ms => new Promise(r => { const t = setTimeout(() => { timers.delete(t); r() }, ms); timers.add(t) })
  el.className = 'story'
  el.innerHTML = `
    <section class="story-scene story-hero">
      <div class="story-copy">
        <p class="story-kicker">A course built on real games</p>
        <h1 class="story-title">361 points.<br>Two colours.<br><em>One rule: surround.</em></h1>
        <p class="story-lead">Invented in China more than 2,500 years ago, and still played on the same empty grid. Scroll to see how it works, or start right now.</p>
        <blockquote class="story-quote">“Becoming one stone stronger is the supreme enjoyment.”<cite>Go Seigen</cite></blockquote>
        <div class="story-cta"><a class="btn primary" href="${cta.href}">${cta.label}</a>${cta.secondary ? `<a class="btn" href="${cta.secondary.href}">${cta.secondary.label}</a>` : ''}</div>
      </div>
      <figure class="story-figure"><div class="board-wrap" style="--board-size:9"><div class="board" id="story-first"></div></div><figcaption id="story-first-cap"><b>4</b> liberties</figcaption></figure>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">1 · Possibilities</p>
        <h2 class="story-h">How many positions can a board hold?</h2>
        <p class="story-big">On 19×19: about <em>2.08 × 10<sup>170</sup></em></p>
        <p class="story-src">A position is legal when every chain of stones has at least one liberty. 1×1 to 4×4 are counted, not looked up: this site’s rules engine tries every way of filling the board (scripts/legal-count.mjs). The 19×19 figure is John Tromp’s exact count (2016), as given in Wikipedia, “Go and mathematics”.</p>
      </div>
      <ol class="story-count">${LEGAL.map(([n, v]) =>
        `<li><b data-n="${v}">${v.toLocaleString('en-US')}</b><i style="--w:${Math.max(.01, Math.log10(v) / Math.log10(LEGAL.at(-1)[1])).toFixed(3)}"></i><span>legal positions on a ${n}×${n} board</span></li>`).join('')}</ol>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">2 · Liberties</p>
        <h2 class="story-h">The edge is a wall <em>you never built.</em></h2>
        <p class="story-body" id="story-lib-text"></p>
        <div class="seg story-filter" id="story-lib-size"><button class="btn on" data-n="9">9×9</button><button class="btn" data-n="19">19×19</button></div>
      </div>
      <div class="story-heat story-heat-big" id="story-lib"></div>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">3 · Footprints</p>
        <h2 class="story-h">Where the masters <em>played.</em></h2>
        <p class="story-body" id="story-foot-text"></p>
        <div class="story-chips" id="story-foot-games"><button class="story-chip on" data-g="">All four</button>${GAMES.map(([id, name]) => `<button class="story-chip" data-g="${id}">${name}</button>`).join('')}</div>
        <div class="seg story-filter" id="story-foot-kind"><button class="btn on" data-k="go">Where stones were played</button><button class="btn" data-k="fall">Where they were captured</button></div>
      </div>
      <div class="story-heat story-heat-big" id="story-foot"></div>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">4 · Reading</p>
        <h2 class="story-h">A ladder: fifteen moves, <em>and White never has a choice.</em></h2>
        <p class="story-body">Black plays atari; White’s only way out is to extend; the longer chain has two liberties, and Black plays atari again. The chain zigzags to the edge and dies there, <span id="story-ladder-n">eight</span> stones at once. Seeing that before the first atari is called reading — <a href="#/lesson/capturing/the-ladder">The ladder</a> is where the course teaches it.</p>
        <p class="story-moves" id="story-ladder-moves"></p>
      </div>
      <div class="board-wrap story-board" style="--board-size:9"><div class="board" id="story-ladder"></div></div>
    </section>

    <section class="story-scene">
      <p class="story-kicker">5 · The story so far</p>
      <h2 class="story-h">Twenty-five centuries, five moments.</h2>
      <ol class="story-time">
        <li><b>4th c. BCE</b><span>China: the Zuo Zhuan, generally recognized as the earliest written reference to the game.</span></li>
        <li><b>1846</b><span>Shusaku plays the <a href="#/lesson/games/shusaku-ear-reddening-1846">ear-reddening move</a> against Gennan Inseki.</span></li>
        <li><b>1933</b><span>Go Seigen opens <a href="#/lesson/games/go-seigen-shusai-1933">3-3, 4-4, tengen</a> against Honinbo Shusai.</span></li>
        <li><b>2016</b><span>Lee Sedol’s <a href="#/lesson/games/lee-sedol-alphago-2016">move 78</a> “turned the game around”: the one game AlphaGo lost in their match.</span></li>
        <li><b>Today</b><span>You. <a href="${cta.href}">${cta.today}</a>.</span></li>
      </ol>
      <p class="story-src">Sources: position counts from this site’s rules engine; liberties, footprints and the ladder computed on this page from the course’s own game records and lesson. History from Wikipedia, “Go (game)” (the 2,500 years and the Zuo Zhuan), “Go Seigen” and “AlphaGo versus Lee Sedol” (CC BY-SA). The quotation: Go Seigen, <cite>A Way of Play for the 21st Century</cite> (2008), via Wikiquote.</p>
    </section>`
  const $ = s => el.querySelector(s)

  // scenes rise in as they arrive, and start their own motion then
  const starts = new Map()
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return
    e.target.classList.add('story-in')
    const go = starts.get(e.target); if (go) { starts.delete(e.target); go() }
  }), { threshold: 0.2 })
  const scenes = [...el.querySelectorAll('.story-scene')]
  scenes.forEach(s => io.observe(s))
  const t0 = setTimeout(() => scenes[0].classList.add('story-in'), 30); timers.add(t0)   // the first screen never waits for the observer

  // hero: a white stone, surrounded one black stone at a time — four liberties, three, two, one, captured
  const first = new Goban($('#story-first'), { size: 9, coordinates: false, white: pts('E5') })
  const cap = $('#story-first-cap'), AROUND = pts('D5 E6 F5 E4')
  const libs = n => { cap.innerHTML = n ? `<b>${n}</b> ${n === 1 ? 'liberty: atari' : 'liberties'}` : '<b>0</b> liberties: captured' }
  if (still) { first.showPosition({ white: pts('E5'), black: AROUND.slice(0, 3) }); libs(1) }
  else starts.set(scenes[0], async () => {
    while (!dead) {
      await first.showPosition({ white: pts('E5') }); libs(4); await wait(1200)
      for (let k = 0; k < 4 && !dead; k++) { await first.play(AROUND[k], { silent: true, color: BLACK }); libs(3 - k); await wait(k === 3 ? 2400 : 1100) }
    }
  })

  // 1: count up to the exact numbers, the bars growing on a log scale
  starts.set(scenes[1], () => {
    scenes[1].classList.add('story-grow')
    if (still) return
    el.querySelectorAll('.story-count b').forEach((b, i) => {
      const n = +b.dataset.n, begin = performance.now() + i * 300
      const tick = setInterval(() => {
        if (dead) return clearInterval(tick)
        const p = Math.min(1, Math.max(0, (performance.now() - begin) / 1300))
        b.textContent = Math.round(n * (1 - (1 - p) ** 3)).toLocaleString('en-US')
        if (p === 1) clearInterval(tick)
      }, 40)
    })
  })

  // 2: the liberties of a lone stone on every point; the share of edge points is what changes with the board
  const paintLib = n => {
    const edge = 4 * (n - 1)
    $('#story-lib-text').textContent = `A lone stone has 4 liberties in the open, 3 on the edge, 2 in a corner. The edge does part of the surrounding for whoever plays against it — which is why games begin in the corners. On ${n}×${n}, ${edge} of the ${n * n} points are on the edge: ${n === 9 ? 'nearly two in five' : 'one in five'}.`
    heatmap($('#story-lib'), liberties(n), n, { numbers: n === 9, label: `Liberties of a lone stone on each point of a ${n}×${n} board` })
  }
  segment($('#story-lib-size'), 'data-n', v => paintLib(+v))
  paintLib(9)

  // 3: footprints of the four game records in the course: where stones were played, or captured
  Promise.all(GAMES.map(([id]) => fetch(`content/games/${id}.sgf`).then(r => r.text()).then(loadSgf).catch(() => null))).then(loaded => {
    if (dead) return
    const games = Object.fromEntries(GAMES.map(([id], k) => [id, loaded[k]]).filter(([, g]) => g))
    let pick = '', kind = 'go'
    const draw = () => {
      const list = pick ? [games[pick]].filter(Boolean) : Object.values(games)
      // each point counts once per game, so a ko fought back and forth does not drown the rest of the map
      const counts = new Array(361).fill(0)
      let played = 0, lost = 0
      for (const g of list) {
        const here = new Set()
        for (const m of g.moves) {
          if (m.point != null) played++
          lost += m.captured.length
          for (const p of kind === 'go' ? (m.point != null ? [m.point] : []) : m.captured) here.add(p)
        }
        here.forEach(p => counts[p]++)
      }
      const touched = counts.filter(Boolean).length, all = counts.filter(v => v === list.length).length
      const what = pick ? GAMES.find(x => x[0] === pick)[2] : `the ${['', 'one', 'two', 'three', 'four'][list.length] || list.length} games of this course`
      $('#story-foot-text').textContent = kind === 'go'
        ? (pick ? `${played} stones in ${what}, on ${touched} of the 361 points.` : `${played.toLocaleString('en-US')} stones in ${what}. The more of the four games put a stone on a point, the hotter it is: ${all} points were played in all four.`)
        : (pick ? `${lost} stones captured in ${what}, on ${touched} points: where they stood when they were taken off.` : `${lost.toLocaleString('en-US')} stones captured in ${what}, by where they stood when they were taken off.`)
      heatmap($('#story-foot'), counts, 19, { label: `${kind === 'go' ? 'Where stones were played' : 'Where stones were captured'}: ${what}` })
    }
    const chips = $('#story-foot-games')
    chips.addEventListener('click', e => {
      const b = e.target.closest('.story-chip'); if (!b) return
      pick = b.dataset.g; chips.querySelectorAll('.story-chip').forEach(c => c.classList.toggle('on', c === b)); draw()
    })
    segment($('#story-foot-kind'), 'data-k', v => { kind = v; draw() })
    draw()
  })

  // 4: the ladder, played out on the course's own board while the page is open
  const ladder = new Goban($('#story-ladder'), { size: 9, coordinates: false, black: pts(LADDER.black), white: pts(LADDER.white), turn: BLACK })
  const line = LADDER.line.split(' '), moves = $('#story-ladder-moves')
  const shown = k => { moves.innerHTML = line.slice(0, k).map((c, i) => i === k - 1 ? `<em>${c}</em>` : c).join(' ') }
  const setup = () => ladder.showPosition({ black: pts(LADDER.black), white: pts(LADDER.white), turn: BLACK })
  if (still) { line.forEach(c => ladder.game.play(parseCoord(c, 9))); ladder.render(); shown(line.length) }
  else starts.set(scenes[4], async () => {
    while (!dead) {
      await setup(); shown(0); await wait(1000)
      for (let k = 0; k < line.length; k++) { if (dead) return; await ladder.play(parseCoord(line[k], 9), { silent: true }); shown(k + 1); await wait(k === line.length - 1 ? 2800 : 650) }
    }
  })

  return () => { dead = true; io.disconnect(); timers.forEach(clearTimeout); first.destroy(); ladder.destroy() }
}

/** a row of .seg buttons: one is on; a click calls `set` with the button's attribute */
function segment(box, attr, set) {
  box.addEventListener('click', e => {
    const b = e.target.closest(`[${attr}]`); if (!b) return
    box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); set(b.getAttribute(attr))
  })
}

