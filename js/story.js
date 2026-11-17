// The home page's story, on the dark brand ground, before the course: the reader plays before reading anything.
// One capture, a ladder chased to the edge, the same ladder broken by one stone, then why Go was the game computers
// could not play — after a finished game the reader judges, because Go is won by surrounding, not capturing — and AlphaGo's move 37 dropped on the real record (content/games/alphago-lee-sedol-2016-g2.sgf).
// scripts/rules-test.mjs reads the positions and lines here and checks every claim made about them; the rest is
// cited in the last scene's sources.
//
// Each scene rises in as it reaches the screen; everything stops when the page is left (the returned function).
// Timers, never requestAnimationFrame (this app's rule: animations finish in hidden tabs).
import { Goban, MARK } from './goban.js'
import { loadSgf } from './sgf.js'
import { BLACK, WHITE, parseCoord } from './rules/go.js'

const G2 = 'content/games/alphago-lee-sedol-2016-g2.sgf'
// the ladder of the lesson The ladder, read to the end by scripts/rules-test.mjs
export const LADDER = { black: 'D5 E6 F4', white: 'E5', line: 'F5 E4 E3 D4 C4 D3 D2 C3 B3 C2 B2 C1 B1 D1 E1' }
// the same ladder with a white stone at B2: the chain reaches C2, joins it and has three liberties
export const BREAKER = 'F5 E4 E3 D4 C4 D3 D2 C3 B3 C2'
// a finished game for "Who won?": two walls that meet along their whole length, composed. scripts/rules-test.mjs scores
// it (Black 45, White 36, so Black by 1.5 after komi) and checks that it really is over: each wall is one chain, no
// chain can be captured, no point is neutral, and no move leaves two chains in atari. (A first version had cuts in
// it — a finished game must not.) The keys are not `black`/`white`: the test finds the ladder above by those names.
export const FINISHED = { blackStones: 'E1 E2 E3 E4 F4 F5 E5 E6 D6 D7 D8 D9 E9', whiteStones: 'F1 F2 F3 G3 G4 G5 G6 F6 F7 E7 E8 F8 F9' }
const pts = (s, n = 9) => s ? s.split(' ').map(c => parseCoord(c, n)) : []

export function mountStory(el, { cta }) {
  el.className = 'story'
  el.innerHTML = `
    <section class="story-scene story-hero">
      <div class="story-copy">
        <p class="story-kicker">Go · lesson zero</p>
        <h1 class="story-title">Your move.</h1>
        <p class="story-lead">One rule before your first stone: <em>surround a stone, and it is yours.</em> The white stone has one empty point left beside it. Take it.</p>
        <p class="sd-say" id="sd-say-1" aria-live="polite">Your turn: play on the board.</p>
      </div>
      <figure class="story-figure"><div class="board-wrap" style="--board-size:9"><div class="board" id="sd-one"></div></div></figure>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">Now it runs</p>
        <h2 class="story-h">One stone. <em>Chase it.</em></h2>
        <p class="story-body">Put it in atari — one liberty left — and White will run. Keep pushing it toward the edge. The glowing point is your next move.</p>
        <p class="sd-say" id="sd-say-2" aria-live="polite"></p>
        <p class="sd-score" id="sd-score" hidden><b>8</b> stones, from one</p>
      </div>
      <div class="board-wrap story-board" style="--board-size:9"><div class="board" id="sd-ladder"></div></div>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">Read it first</p>
        <h2 class="story-h">Same chase. <em>One stone waiting.</em></h2>
        <p class="story-body">Everything as before, except a white stone at B2 (the triangle), far from the fight. Chase it again.</p>
        <p class="sd-say" id="sd-say-3" aria-live="polite"></p>
      </div>
      <div class="board-wrap story-board" style="--board-size:9"><div class="board" id="sd-breaker"></div></div>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">How you win</p>
        <h2 class="story-h">Not by capturing. <em>By surrounding.</em></h2>
        <p class="story-body">This game is over: both players have passed. Each side counts its stones and the empty points only it surrounds, and the bigger share of the board wins. Who has it?</p>
        <div class="story-cta" id="sd-who"><button class="btn" type="button" data-who="${BLACK}">Black</button><button class="btn" type="button" data-who="${WHITE}">White</button></div>
        <p class="sd-say" id="sd-say-4" aria-live="polite"></p>
      </div>
      <div class="board-wrap story-board" style="--board-size:9"><div class="board" id="sd-count"></div></div>
    </section>

    <section class="story-scene">
      <p class="story-kicker">Why it took so long</p>
      <p class="story-big">Chess fell to a computer in <em>1997.</em></p>
      <p class="story-big">Go’s top professionals held out until <em>2016.</em></p>
      <p class="story-body sd-gap">In chess a player chooses among about 35 moves a turn; in Go, about 250. Looking ahead multiplies those choices move after move, and seven times as many each turn soon becomes far too many to search. It took a program that learned from games — AlphaGo — and its games are in this course.</p>
    </section>

    <section class="story-scene story-split">
      <div>
        <p class="story-kicker">Seoul, 2016 · AlphaGo – Lee Sedol, game 2</p>
        <h2 class="story-h">Move 37. <em>Most professionals would not have considered it.</em></h2>
        <p class="story-body">A shoulder hit on the fifth line. Michael Redmond, 9-dan, called it “creative” and “unique”, and Lee Sedol took an unusually long time to answer. AlphaGo won. Two games later he replied with a move of his own: <a href="#/lesson/games/lee-sedol-alphago-2016">move 78</a>, and the only game he won in the match.</p>
      </div>
      <div class="board-wrap story-board" style="--board-size:19"><div class="board" id="sd-37"></div></div>
    </section>

    <section class="story-scene">
      <h2 class="story-h">You already know the rule. <em>Now learn the game.</em></h2>
      <div class="story-cta"><a class="btn primary" href="${cta.href}">${cta.label}</a>${cta.secondary ? `<a class="btn" href="${cta.secondary.href}">${cta.secondary.label}</a>` : ''}</div>
      <p class="story-src">Sources: Wikipedia, “Deep Blue versus Garry Kasparov” (1997), “Game complexity” (average branching factor: chess 35, Go 250), “AlphaGo” (2015, Fan Hui, 2-dan, the first professional beaten on a full board without handicap; 2016, the first 9-dan), “AlphaGo versus Lee Sedol” (CC BY-SA). Game records from the course’s own files; the ladder is the one in the lesson <a href="#/lesson/capturing/the-ladder">The ladder</a>. Stones and board: the Hikaru set by upsided (MIT).</p>
    </section>`
  const $ = s => el.querySelector(s)
  const timers = new Set(), boards = []
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f() }, ms); timers.add(t) }

  // a board the reader plays Black on: only `want(p)` is accepted; anything else is taken back
  const playable = (div, setup, want, done) => {
    const b = new Goban(div, { size: 9, coordinates: false, ...setup, turn: BLACK }); boards.push(b)
    b.judge = p => want(p)
    b.enableInput(BLACK, rec => { if (want(rec.point)) done(rec, b); else later(450, () => b.undo({ silent: true })) })
    return b
  }

  // 1: one capture
  let miss = 0
  const one = playable($('#sd-one'), { white: pts('E5'), black: pts('D5 E6 F5') }, p => p === parseCoord('E4', 9), rec => {
    one.disableInput()
    $('#sd-say-1').innerHTML = rec.captured.length ? '<b>Captured.</b> That is the whole rule. Scroll — the next one runs.' : ''
  })
  one.judge = p => { const ok = p === parseCoord('E4', 9); if (!ok && ++miss >= 2) one.mark(parseCoord('E4', 9), MARK.hint); if (!ok) $('#sd-say-1').textContent = 'Not there: the empty point that touches the white stone.'; return ok }

  // 2 and 3: a chase, the reader playing every Black move (the glowing point) and White answering from `moves`;
  // onEnd once the line runs out, whoever played its last move
  const chase = (div, say, setup, moves, onEnd) => {
    const line = moves.split(' ').map(c => parseCoord(c, 9))
    let k = 0
    const b = playable(div, setup, p => p === line[k], () => {
      b.clearMarks(MARK.hint); b.disableInput()
      if (++k >= line.length) return onEnd()
      say.textContent = `Atari ${Math.ceil(k / 2)}. White runs…`
      later(380, async () => {
        await b.play(line[k])
        if (++k >= line.length) return onEnd()
        b.mark(line[k], MARK.hint); b.enableInput(BLACK, b.onMove)
      })
    })
    b.mark(line[0], MARK.hint)
  }
  chase($('#sd-ladder'), $('#sd-say-2'), { black: pts(LADDER.black), white: pts(LADDER.white) }, LADDER.line, () => {
    $('#sd-say-2').innerHTML = 'You chased one stone across the board and took the whole chain. Players call this a <b>ladder</b>.'
    $('#sd-score').hidden = false
  })
  chase($('#sd-breaker'), $('#sd-say-3'), { black: pts(LADDER.black), white: pts(`${LADDER.white} B2`), marks: { tri: pts('B2') } }, BREAKER, () => {
    $('#sd-say-3').innerHTML = '<b>It got away.</b> The chain reached the stone at B2, joined it, and now has three liberties: no more atari. One stone, placed far from the fight, broke the whole ladder. Strong players read this before the first move — here, chasing the other way, from E4, would still have worked.'
  })

  // 4: who won? The reader judges a finished board, then the app's own scorer paints and counts it
  const fin = new Goban($('#sd-count'), { size: 9, coordinates: false, black: pts(FINISHED.blackStones), white: pts(FINISHED.whiteStones) }); boards.push(fin)
  $('#sd-who').addEventListener('click', e => {
    const b = e.target.closest('[data-who]'); if (!b || b.disabled) return
    const s = fin.game.score(), name = c => c === BLACK ? 'Black' : 'White'
    fin.paintTerritory(s.owner)
    $('#sd-who').querySelectorAll('button').forEach(x => { x.disabled = true; x.classList.toggle('on', x === b) })
    $('#sd-say-4').innerHTML = `${+b.dataset.who === s.winner ? '<b>Right.</b>' : '<b>Count again.</b>'} Black holds ${s.black} points of the board and White ${s.white - s.komi}. White also gets ${s.komi} for moving second, called komi, which makes ${s.white}. ${name(s.winner)} wins by ${Math.abs(s.margin)}.`
  })

  // 5: move 37, dropped when the scene arrives
  const b37 = new Goban($('#sd-37'), { size: 19, coordinates: false }); boards.push(b37)
  let g2 = null
  fetch(G2).then(r => r.text()).then(loadSgf).then(g => {
    g2 = g
    const board = Array.from(g.positions[36].board)   // a typed array: no flatMap
    b37.showPosition({ black: board.flatMap((v, p) => v === BLACK ? [p] : []), white: board.flatMap((v, p) => v === WHITE ? [p] : []), turn: BLACK })
  })

  const scenes = [...el.querySelectorAll('.story-scene')]
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return
    e.target.classList.add('story-in')
    if (e.target.contains(b37.el) && g2 && !b37.dropped) { b37.dropped = true; later(900, async () => { await b37.play(g2.moves[37].point); $('#sd-37').classList.add('dropped') }) }
  }), { threshold: 0.3 })
  scenes.forEach(s => io.observe(s))
  later(30, () => scenes[0].classList.add('story-in'))
  return () => { io.disconnect(); timers.forEach(clearTimeout); boards.forEach(b => b.destroy()) }
}
