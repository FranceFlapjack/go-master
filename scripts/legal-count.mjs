#!/usr/bin/env node
// Counts the legal positions of an n×n board by trying every one of the 3^(n·n) colourings: a position is legal
// when every chain has a liberty. The home page's story quotes these numbers (js/story.js, LEGAL).
//   node scripts/legal-count.mjs 3      (1–3: through the rules engine; 4: a plain flood fill, ~a minute)
// scripts/rules-test.mjs checks 2×2 and 3×3 through the engine, and that the flood fill agrees with it on 3×3.
import { Game, EMPTY } from '../js/rules/go.js'

/** through js/rules/go.js: every stone's chain (Game.group) has a liberty */
export function countByEngine(n) {
  const g = new Game(n), N = n * n
  let legal = 0
  for (let code = 0; code < 3 ** N; code++) {
    for (let i = 0, c = code; i < N; i++, c = Math.floor(c / 3)) g.board[i] = c % 3
    let ok = true
    for (let i = 0; i < N && ok; i++) if (g.board[i] !== EMPTY && g.group(i).liberties.size === 0) ok = false
    if (ok) legal++
  }
  return legal
}

/** the same count, fast enough for 4×4: stones touching an empty point are alive, and so is their whole chain */
export function countFast(n) {
  const N = n * n, adj = [...Array(N)].map((_, i) => [i % n > 0 && i - 1, i % n < n - 1 && i + 1, i >= n && i - n, i < N - n && i + n].filter(x => x !== false))
  const b = new Uint8Array(N), live = new Uint8Array(N), stack = new Int32Array(N)
  let legal = 0
  for (let code = 0; code < 3 ** N; code++) {
    for (let i = 0, c = code; i < N; i++, c = (c - c % 3) / 3) b[i] = c % 3
    live.fill(0); let top = 0
    for (let i = 0; i < N; i++) if (b[i] && adj[i].some(q => !b[q])) { live[i] = 1; stack[top++] = i }
    while (top) { const p = stack[--top]; for (const q of adj[p]) if (!live[q] && b[q] === b[p]) { live[q] = 1; stack[top++] = q } }
    let ok = true
    for (let i = 0; i < N; i++) if (b[i] && !live[i]) { ok = false; break }
    if (ok) legal++
  }
  return legal
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 3)
  const t = Date.now()
  console.log(`${n}×${n}: ${(n <= 3 ? countByEngine(n) : countFast(n)).toLocaleString('en-US')} legal positions (${((Date.now() - t) / 1000).toFixed(1)} s)`)
}
