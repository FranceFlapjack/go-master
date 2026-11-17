#!/usr/bin/env node
// Rules engine checks: run before touching js/rules/go.js. Exit code 1 on any failure.
import { Game, BLACK, WHITE, EMPTY, parseCoord, coordName, parseSgfCoord, sgfCoord, starPoints, handicapPoints, maxHandicap } from '../js/rules/go.js'
import { canCapture, canEscape } from '../js/rules/capture-search.js'
import { lifeStatus, passAlive } from '../js/rules/life-search.js'
import { parseSgf, lineOf, replayLine, loadSgf } from '../js/sgf.js'

let fails = 0
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg) } else console.log('ok  ', msg) }
const g9 = () => new Game(9)
const P = (g, s) => parseCoord(s, g.size)
const playAll = (g, seq) => { for (const s of seq.split(/\s+/)) g.play(s.toLowerCase() === 'pass' ? null : P(g, s)); return g }

// coordinates
ok(coordName(parseCoord('A1', 9), 9) === 'A1' && parseCoord('A1', 9) === 8 * 9, 'A1 is the bottom-left point')
ok(coordName(parseCoord('J9', 9), 9) === 'J9' && parseCoord('J9', 9) === 8, 'J9 is the top-right point (no letter I)')
ok(coordName(parseCoord('T19', 19), 19) === 'T19', 'T19 on a 19×19 board')
ok(parseSgfCoord('dp', 19) === parseCoord('D4', 19), 'SGF "dp" is D4 on 19×19')
ok(sgfCoord(parseCoord('Q16', 19), 19) === 'pd', 'Q16 is SGF "pd"')
ok(parseSgfCoord('tt', 19) === null && parseSgfCoord('', 19) === null, 'SGF "tt" and "" are passes')
let threw = false; try { parseCoord('I5', 9) } catch { threw = true } ok(threw, 'I is not a column')
ok(starPoints(19).length === 9 && starPoints(13).length === 5 && starPoints(9).length === 5, 'star points 9/5/5')

// capture in the middle
{ const g = playAll(g9(), 'E5 E4 A1 E6 A2 D5 A3 F5')
  ok(g.get(P(g, 'E5')) === EMPTY && g.captures[WHITE] === 1, 'single stone surrounded on four sides is captured') }
// capture in every corner (two liberties only)
for (const [stone, a, b] of [['A1', 'A2', 'B1'], ['J1', 'J2', 'H1'], ['A9', 'A8', 'B9'], ['J9', 'J8', 'H9']]) {
  const g = g9(); g.play(P(g, stone)); g.play(P(g, a)); g.play(P(g, 'E5')); g.play(P(g, b))
  ok(g.get(P(g, stone)) === EMPTY, `corner stone at ${stone} captured with two stones`)
}
// on the edge: three liberties
{ const g = playAll(g9(), 'E1 D1 A9 F1 A8 E2'); ok(g.get(P(g, 'E1')) === EMPTY, 'edge stone captured with three stones') }
// a two-stone chain
{ const g = playAll(g9(), 'E5 E4 F5 F4 A1 D5 A2 G5 A3 E6 A4 F6')
  ok(g.get(P(g, 'E5')) === EMPTY && g.get(P(g, 'F5')) === EMPTY && g.captures[WHITE] === 2, 'two-stone chain captured as one group') }
// suicide is illegal, but a capturing "suicide" is legal
{ const g = g9(); g.setup({ white: ['A2', 'B1'].map(s => P(g, s)) })
  ok(!g.check(P(g, 'A1'), BLACK).ok && g.check(P(g, 'A1'), BLACK).reason === 'suicide', 'suicide in the corner is illegal')
  const h = g9(); h.setup({ white: ['A2', 'B1'].map(s => P(h, s)), black: ['A3', 'B2', 'C1'].map(s => P(h, s)) })
  ok(h.check(P(h, 'A1'), BLACK).ok && h.check(P(h, 'A1'), BLACK).captures.length === 2, 'a move with no liberties is legal when it captures') }
// simple ko
{ const m = g9()
  m.setup({ black: ['D5', 'E6', 'E4'].map(s => P(m, s)), white: ['G5', 'F6', 'F4', 'E5'].map(s => P(m, s)) })
  m.play(P(m, 'F5'), BLACK)        // captures E5
  ok(m.get(P(m, 'E5')) === EMPTY && m.ko === P(m, 'E5'), 'capturing one stone in a ko shape sets the ko point')
  ok(!m.check(P(m, 'E5'), WHITE).ok && m.check(P(m, 'E5'), WHITE).reason === 'ko', 'retaking the ko at once is illegal')
  m.play(P(m, 'A1'), WHITE); m.play(P(m, 'A9'), BLACK)
  ok(m.check(P(m, 'E5'), WHITE).ok, 'after a move elsewhere the ko may be retaken')
  m.play(P(m, 'E5'), WHITE)
  ok(m.get(P(m, 'F5')) === EMPTY && m.ko === P(m, 'F5'), 'retaking the ko captures and sets the ko point the other way') }
{ const m = g9()
  m.setup({ black: ['D5', 'E6', 'E4'].map(s => P(m, s)), white: ['G5', 'F6', 'F4', 'E5'].map(s => P(m, s)) })
  m.play(P(m, 'F5'), BLACK); m.pass(WHITE)
  ok(m.ko === null && m.check(P(m, 'E5'), BLACK).ok, 'a pass lifts the ko: Black may fill it')
  m.undo(); ok(m.ko === P(m, 'E5'), 'undoing the pass restores the ko point') }
// positional superko: a move may not recreate an earlier board position, even when simple ko allows it
{ const g = new Game(5, { komi: 0 })
  const seq = 'B4 B5 C3 D2 D1 B3 A3 D5 A4 D3 A5 A2 B1 D4 E5 C5 C2 E2 B2 C4 E4 B3 A5 A3 B4 E3 E1 C1'.split(' ')
  for (const m of seq) g.play(parseCoord(m, 5))
  const d1 = parseCoord('D1', 5)
  ok(g.ko === null, 'the position has no simple-ko point')
  ok(!g.check(d1).ok && g.check(d1).reason === 'superko', 'Black D1 would recreate the position after move 26: refused as superko')
  const h = new Game(5, { komi: 0 }); h.board = g.board.slice(); h.turn = g.turn; h._rehash()
  ok(h.check(d1).ok, 'the same position with no history allows the move (superko is about the game, not the shape)')
  const e4 = parseCoord('A1', 5); if (g.check(e4).ok) { g.play(e4); g.undo() }
  ok(!g.check(d1).ok && g.check(d1).reason === 'superko', 'still refused after playing and undoing another move')
  g.undo(); g.undo()
  ok(g.check(parseCoord('E1', 5)).ok, 'after undoing two moves the position after move 26 is current again and E1 is legal') }
{ const g = new Game(5, { komi: 0 }); g.play(parseCoord('C3', 5)); g.undo()
  ok(g.check(parseCoord('C3', 5)).ok, 'undo removes the undone position from the superko record: the move can be replayed') }
{ const g = new Game(5, { komi: 0 }); g.play(parseCoord('C3', 5)); g.play(parseCoord('D3', 5)); g.setup({ black: [], white: [] })
  ok(g.seen.size === 1, 'setup resets the superko record to the current position') }
// capturing several stones: never a ko
{ const g = g9()
  g.setup({ black: ['C3', 'C4', 'D5', 'E5', 'F4', 'F3', 'E2', 'D2'].map(s => P(g, s)), white: ['D4', 'E4', 'D3'].map(s => P(g, s)) })
  // white group D4 E4 D3 has one liberty: E3. Black E3 captures three.
  ok(g.check(P(g, 'E3'), BLACK).captures.length === 3, 'a three-stone group in atari is captured at its last liberty')
  g.play(P(g, 'E3'), BLACK)
  ok(g.ko === null, 'capturing more than one stone never sets a ko') }
// pass and game end, undo
{ const g = playAll(g9(), 'E5 pass'); ok(g.passes === 1 && !g.over, 'one pass does not end the game')
  g.pass(); ok(g.over, 'two consecutive passes end the game')
  g.undo(); g.undo(); ok(g.passes === 0 && g.turn === WHITE, 'undo restores passes and the turn')
  const h = playAll(g9(), 'E5 E4 A1 E6 A2 D5 A3 F5'); h.undo()
  ok(h.get(P(h, 'E5')) === BLACK && h.captures[WHITE] === 0 && h.turn === WHITE, 'undo puts captured stones back') }
// area scoring
{ const g = g9()
  // black wall on column E, black owns the left (cols A–D) and the wall; white stones on the right
  g.setup({ black: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9'].map(s => P(g, s)), white: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9'].map(s => P(g, s)) })
  const s = g.score()
  ok(s.black === 45 && s.white === 36 + 7.5, `area score: black 45, white 36 + komi (got ${s.black} / ${s.white})`)
  ok(s.winner === BLACK && s.margin === 1.5, 'black wins by 1.5')
  const t = g9(); t.setup({ black: [P(t, 'E5')], white: [P(t, 'A1')] }); const st = t.score()
  ok(st.black === 1 && st.white === 1 + 7.5, 'a region touching both colours is neutral') }
// dead stones removed before scoring
{ const g = g9()
  g.setup({ black: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9'].map(s => P(g, s)), white: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'B5'].map(s => P(g, s)) })
  const alive = g.score()
  ok(alive.black === 9 && alive.white === 37 + 7.5, 'a lone white stone inside black\'s area makes the region neutral while it stands')
  const s = g.score([P(g, 'B5')])
  ok(s.black === 45 && s.white === 36 + 7.5, 'removed as dead, the region is black\'s again') }
// capture search (ladders and nets)
{ const pos = (size, b, w) => { const g = new Game(size); g.setup({ black: b.split(' ').map(s => parseCoord(s, size)), white: w.split(' ').map(s => parseCoord(s, size)) }); return g }
  let g = pos(9, 'D5 E6 F4', 'E5'); ok(canCapture(g, P(g, 'E5')).captured, 'a stone with two liberties and a black stone on the diagonal is caught in a ladder')
  g = pos(9, 'D5 E6 F4 E4', 'E5'); ok(!canEscape(g, P(g, 'E5')).escaped, 'once in the ladder it cannot escape')
  g = pos(9, 'D5 E6 F4 E4', 'E5 J7'); ok(canEscape(g, P(g, 'E5')).escaped, 'a ladder breaker on the path lets it escape')
  g = pos(9, 'D5 E6 F4', 'E5 B2 H8'); ok(!canCapture(g, P(g, 'E5')).captured, 'with both ladders broken the stone is safe')
  g = pos(9, 'D5 E6', 'E5'); ok(!canCapture(g, P(g, 'E5')).captured, 'a lone stone with two liberties in the open cannot be caught')
  g = pos(9, 'D5 E6 F6 D4', 'E5 B2 H8 G2 B8')
  const net = canCapture(g, P(g, 'E5')); ok(net.captured && coordName(net.line[0], 9) === 'F4', `both ladders broken, the net at F4 still catches it (found ${net.line.map(p => coordName(p, 9)).join(' ')})`)
  for (const m of ['F5', 'E4']) { const h = g.clone(); h.play(P(h, m)); ok(canEscape(h, P(h, 'E5')).escaped, `…while the atari at ${m} lets it escape`) } }
// handicap placement
{ const n = (size, k) => handicapPoints(size, k).map(p => coordName(p, size)).join(' ')
  ok(n(19, 2) === 'Q16 D4', `two stones: upper right, lower left (${n(19, 2)})`)
  ok(n(19, 4) === 'Q16 D4 Q4 D16', `four stones: the corners (${n(19, 4)})`)
  ok(n(19, 5) === 'Q16 D4 Q4 D16 K10', 'five: corners and centre')
  ok(n(19, 6) === 'Q16 D4 Q4 D16 D10 Q10', 'six: corners, left and right')
  ok(n(19, 9) === 'Q16 D4 Q4 D16 D10 Q10 K16 K4 K10' && maxHandicap(19) === 9, `nine: all star points (${n(19, 9)})`)
  ok(n(9, 3) === 'G7 C3 G3' && maxHandicap(9) === 5, `9×9 three stones (${n(9, 3)})`)
  ok(n(13, 5) === 'K10 D4 K4 D10 G7', `13×13 five stones (${n(13, 5)})`)
  const g = new Game(19, { handicap: 4 }); ok(g.turn === WHITE && g.board[parseCoord('D16', 19)] === BLACK && g.handicap === 4, 'a handicap game starts with the stones down and White to play')
  let threw = false; try { handicapPoints(9, 6) } catch { threw = true } ok(threw, 'no six-stone handicap on 9×9') }
// legal moves count on an empty board
ok(g9().legalMoves().length === 81, '81 legal moves on an empty 9×9')

// life-and-death search (js/rules/life-search.js): the classical eye shapes in the corner, walls enclosed by black
{ const shape = (white, black) => { const g = g9(); g.setup({ white: white.split(' ').map(s => P(g, s)), black: black.split(' ').map(s => P(g, s)) }); return g }
  const status = (g, turn) => lifeStatus(g, P(g, 'A3'), turn)
  const line = r => r.line.map(p => p === null ? 'pass' : coordName(p, 9)).join(' ')
  // pass-alive: two real eyes are pass-alive, one eye is not, a straight four is not (it needs an answer)
  { const g = g9(); g.setup({ white: ['A2', 'B2', 'C2', 'D2', 'D1', 'B1'].map(s => P(g, s)), black: ['A3', 'B3', 'C3', 'D3', 'E2', 'E1'].map(s => P(g, s)) })
    ok(passAlive(g.board, 9, WHITE)[P(g, 'A2')] === 1, 'Benson: two eyes are pass-alive') }
  { const g = g9(); g.setup({ white: ['A2', 'B2', 'B1'].map(s => P(g, s)), black: ['A3', 'B3', 'C2', 'C1'].map(s => P(g, s)) })
    ok(passAlive(g.board, 9, WHITE)[P(g, 'A2')] === 0, 'Benson: one eye is not') }
  let g = shape('A2 B2 C2 D2 E2 E1', 'A3 B3 C3 D3 E3 F2 F1')
  ok(passAlive(g.board, 9, WHITE)[P(g, 'A2')] === 0 && lifeStatus(g, P(g, 'A2'), BLACK).status === 'alive', 'straight four: not pass-alive, but alive whoever moves')
  g = shape('A2 B2 C2 D2 D1', 'A3 B3 C3 D3 E2 E1')
  { const r = lifeStatus(g, P(g, 'A2'), BLACK); ok(r.status === 'dead' && coordName(r.line[0], 9) === 'B1', `straight three: Black kills at the middle point (${line(r)})`) }
  { const r = lifeStatus(g, P(g, 'A2'), WHITE); ok(r.status === 'alive' && coordName(r.line[0], 9) === 'B1', `straight three: White lives at the middle point (${line(r)})`) }
  g = shape('A3 B3 B2 C2 C1', 'A4 B4 C4 C3 D3 D2 D1')
  ok(status(g, BLACK).status === 'dead' && coordName(status(g, BLACK).line[0], 9) === 'A1', 'bent three in the corner: the vital point is the corner')
  ok(status(g, WHITE).status === 'alive', 'bent three in the corner: White first lives')
  g = shape('A3 B3 C3 C2 C1', 'A4 B4 C4 D3 D2 D1')
  ok(status(g, BLACK).status === 'dead' && status(g, WHITE).status === 'dead', 'square four is dead whoever moves')
  g = shape('A3 B3 C3 C2 D2 D1', 'A4 B4 C4 D4 D3 E3 E2 E1')
  ok(status(g, BLACK).status === 'dead' && coordName(status(g, BLACK).line[0], 9) === 'B1' && status(g, WHITE).status === 'alive', 'bulky five: the vital point B1 decides it')
  g = shape('A2 B3 C2 D1 D2 A3 C3', 'A4 B4 C4 D4 D3 E2 E1')
  ok(lifeStatus(g, P(g, 'A2'), BLACK).status === 'dead' && coordName(lifeStatus(g, P(g, 'A2'), BLACK).line[0], 9) === 'B1' && lifeStatus(g, P(g, 'A2'), WHITE).status === 'alive', 'pyramid four: the centre decides it')
  g = shape('A3 B3 C3 D3 D2 D1', 'A4 B4 C4 D4 E4 F3 F2 E1')
  ok(status(g, BLACK).status === 'alive', 'rectangular six in the corner with two outside liberties lives')
  g = shape('A3 B3 C3 D3 D2 D1', 'A4 B4 C4 D4 E4 F3 E2 E1')
  ok(status(g, BLACK).status === 'unknown', 'rectangular six in the corner with one outside liberty: a ko, reported as unknown')
  g = shape('A3 B3 C3 D3 D2 D1', 'A4 B4 C4 D4 E4 E3 E2 E1')
  ok(status(g, BLACK).status === 'dead' && coordName(status(g, BLACK).line[0], 9) === 'B2', 'rectangular six in the corner with no outside liberties dies to the 2-2 point')
  // seki: two chains sharing two liberties, neither can approach; both are "alive" to the search
  g = shape('A2 B2 C2 D2 E2 F2 F1', 'A3 B3 C3 D3 E3 F3 G2 G1 B1 C1 D1')
  { const w = lifeStatus(g, P(g, 'A2'), BLACK), b = lifeStatus(g, P(g, 'B1'), WHITE)
    ok(w.status === 'alive' && b.status === 'alive', `seki: neither side can capture the other (white ${w.status}, black ${b.status})`) }
}


// SGF variations: one line through the tree by choice
{ const text = '(;GM[1]SZ[9];B[ee];W[de](;B[ed]C[main];W[df])(;B[gg]C[side])(;B[cc]))'
  const root = parseSgf(text)
  const main = lineOf(root), side = lineOf(root, new Map([[main[2], 1]])), third = lineOf(root, new Map([[main[2], 2]]))
  ok(main.length === 5 && side.length === 4 && third.length === 4, `lines: main ${main.length} nodes, side ${side.length}, third ${third.length}`)
  const a = replayLine(root, 9, 7.5).moves, b = replayLine(root, 9, 7.5, new Map([[main[2], 1]])).moves
  ok(coordName(a[3].point, 9) === 'E6' && a[3].comment === 'main' && a[2].variations === 3, 'main line: E6 with 3 variations at the branching node')
  ok(coordName(b[3].point, 9) === 'G3' && b[3].comment === 'side' && b.length === 4, 'the side line: G3, and the line ends there')
  ok(loadSgf(text).moves.length === 5, 'loadSgf follows the main line (a choice map keys nodes of its own parse, so only replayLine on a kept tree can take one)')
  const clamp = lineOf(root, new Map([[main[2], 9]])); ok(clamp.length === 4 && coordName(replayLine(root, 9, 7.5, new Map([[main[2], 9]])).moves[3].point, 9) === 'C7', 'an out-of-range choice clamps to the last variation') }

// the home page's story (js/story.js): every number it states, checked here
{ const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../js/story.js', import.meta.url), 'utf8')
  const one = g9(); one.setup({ black: ['D5', 'E6', 'F5'].map(s => P(one, s)), white: [P(one, 'E5')] }); one.turn = BLACK
  ok(src.includes("{ white: pts('E5'), black: pts('D5 E6 F5') }") && one.play(P(one, 'E4')).captured.length === 1, 'the story\'s first move: E4 captures the white stone')
  const L = Object.fromEntries([...src.matchAll(/(black|white|line): '([^']+)'/g)].map(m => [m[1], m[2]]))
  const g = g9(); g.setup({ black: L.black.split(' ').map(s => P(g, s)), white: L.white.split(' ').map(s => P(g, s)) }); g.turn = BLACK
  ok(canCapture(g, P(g, L.white)).captured, 'the story\'s ladder: the capture search says White cannot escape')
  let last = null, legalAll = true, forced = true, twoAfter = true
  const seq = L.line.split(' '), chain = () => g.group(P(g, L.white))
  seq.forEach((s, k) => {
    if (!g.isLegal(P(g, s), g.turn)) legalAll = false
    if (g.turn === WHITE) { const libs = [...chain().liberties]; if (libs.length !== 1 || libs[0] !== P(g, s)) forced = false }   // White's one liberty, and White plays it
    last = g.play(P(g, s))
    if (last.color === WHITE && chain().liberties.size !== (k === seq.length - 2 ? 1 : 2)) twoAfter = false   // the longer chain: two liberties, one at the edge
  })
  ok(forced && twoAfter, 'the story\'s ladder: every White move is the chain\'s only liberty, and each extension leaves two (one at the edge)')
  ok(legalAll && L.line.split(' ').length === 15 && last.color === BLACK && last.captured.length === 8, `the story's ladder: 15 legal moves, Black's last captures 8 stones (got ${last.captured.length})`)
  const breaker = () => { const b = g9(); b.setup({ black: L.black.split(' ').map(s => P(b, s)), white: [P(b, L.white), P(b, 'B2')] }); b.turn = BLACK; return b }
  const b = breaker(), brk = src.match(/BREAKER = '([^']+)'/)[1].split(' ')
  let atari = true
  brk.forEach(s => { if (!b.isLegal(P(b, s), b.turn)) atari = false; const r = b.play(P(b, s)); if (r.color === BLACK && b.group(P(b, L.white)).liberties.size !== 1) atari = false })
  const joined = b.group(P(b, L.white))
  ok(atari && joined.stones.has(P(b, 'B2')) && joined.liberties.size === 3, `the story's breaker: every Black move is atari, then the chain joins B2 with three liberties (got ${joined.liberties.size})`)
  ok(!canCapture(b, P(b, L.white)).captured, 'the story\'s breaker: the chain cannot be caught once it has joined B2')
  const fromE4 = breaker(), fromF5 = breaker(); fromE4.play(P(fromE4, 'E4')); fromF5.play(P(fromF5, 'F5'))
  ok(!canEscape(fromE4, P(fromE4, L.white)).escaped && canEscape(fromF5, P(fromF5, L.white)).escaped, 'the story\'s breaker: chasing from E4 still works, from F5 it does not')
  const m37 = loadSgf(readFileSync(new URL('../content/games/alphago-lee-sedol-2016-g2.sgf', import.meta.url), 'utf8')).moves[37]
  // "Who won?": the finished board is scored by the same scorer the page uses
  { const F = Object.fromEntries([...src.matchAll(/(blackStones|whiteStones): '([^']+)'/g)].map(m => [m[1], m[2]]))
    const f = g9(); f.setup({ black: F.blackStones.split(' ').map(s => P(f, s)), white: F.whiteStones.split(' ').map(s => P(f, s)) })
    const s = f.score(), all = [...F.blackStones.split(' '), ...F.whiteStones.split(' ')]
    ok(s.black === 45 && s.white === 43.5 && s.winner === BLACK && s.margin === 1.5, `the story's finished game: Black 45, White 36 + 7.5 komi, Black by 1.5 (got ${s.black} / ${s.white})`)
    ok(s.owner.every(v => v !== 0) && new Set(all).size === all.length, 'the story\'s finished game: every point belongs to one side, and no stone is listed twice')
    // and it really is over: one chain per side, neither can be caught, and no move leaves two chains in atari
    const chains = list => new Set(list.map(c => [...f.group(P(f, c)).stones].sort()[0])).size
    ok(chains(F.blackStones.split(' ')) === 1 && chains(F.whiteStones.split(' ')) === 1, 'the story\'s finished game: each side\'s wall is one chain')
    const fresh = turn => { const h = g9(); h.setup({ black: F.blackStones.split(' ').map(c => P(h, c)), white: F.whiteStones.split(' ').map(c => P(h, c)) }); h.turn = turn; return h }
    ok(!canCapture(fresh(WHITE), P(f, F.blackStones.split(' ')[0])).captured && !canCapture(fresh(BLACK), P(f, F.whiteStones.split(' ')[0])).captured, 'the story\'s finished game: neither wall can be captured')
    let forks = []
    for (let p = 0; p < 81; p++) for (const col of [BLACK, WHITE]) {
      const h = fresh(col); if (h.board[p] !== EMPTY || !h.check(p).ok) continue
      h.play(p); const seen = new Set(); let ones = 0
      for (let q = 0; q < 81; q++) if (h.board[q] && h.board[q] !== col && !seen.has(q)) { const gr = h.group(q); gr.stones.forEach(x => seen.add(x)); if (gr.liberties.size === 1) ones++ }
      if (ones >= 2) forks.push(coordName(p, 9))
    }
    ok(!forks.length, `the story's finished game: no move leaves two chains in atari (${forks.join(' ') || 'none'})`) }
  ok(coordName(m37.point, 19) === 'P10' && m37.color === BLACK && src.includes('moves[37]') && src.includes('positions[36]'), 'the story\'s move 37 is Black at P10, on the fifth line') }

console.log(fails ? `\n${fails} failure(s)` : '\nall rules checks passed')
process.exit(fails ? 1 : 0)
