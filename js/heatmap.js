// The heatmap: an n×n chart of the board's points, each cell from --heat-cold (the map's lowest value) to --heat-hot
// (its highest). A chart, not a board — no wood, no stones, nothing to click — so it does not go through js/goban.js.
// Pure SVG: the colours come from the tokens, so a .story block (dark) and a light page draw the same markup differently.
import { LETTERS } from './rules/go.js'

/**
 * Draw `counts` (an array, one number per point, index as in js/rules/go.js: row 0 is the top) into `el`.
 * `numbers` writes each value in its cell; `label` names the map for screen readers.
 */
export function heatmap(el, counts, size, { numbers = false, label = 'Heatmap' } = {}) {
  const max = Math.max(...counts), min = Math.min(...counts)
  const share = v => max > min ? (v - min) / (max - min) : max ? 1 : 0
  const name = i => LETTERS[i % size] + (size - Math.floor(i / size))
  const hottest = counts.map((v, i) => v === max ? name(i) : null).filter(Boolean)
  let cells = ''
  counts.forEach((v, i) => {
    const x = i % size, y = Math.floor(i / size)
    cells += `<rect class="heat-sq" style="--v:${share(v).toFixed(3)}" x="${x + .06}" y="${y + .06}" width=".88" height=".88"><title>${name(i)}: ${v}</title></rect>`
    if (numbers) cells += `<text class="heat-num${share(v) > .55 ? ' hot' : ''}" x="${x + .5}" y="${y + .5}">${v}</text>`
  })
  const coords = [...Array(size)].map((_, i) => `<text class="heat-coord" x="${i + .5}" y="${size + .42}">${LETTERS[i]}</text><text class="heat-coord" x="-.4" y="${i + .5}">${size - i}</text>`).join('')
  el.innerHTML = `<svg class="heat" viewBox="-.8 0 ${size + .8} ${size + .8}" role="img" aria-label="${label}. Highest: ${hottest.slice(0, 3).join(', ')} (${max}).">${cells}${coords}</svg>`
}

/** the liberties of a lone stone on each point of an empty n×n board: 2 in a corner, 3 on the edge, 4 elsewhere */
export function liberties(size) {
  return [...Array(size * size)].map((_, i) => {
    const x = i % size, y = Math.floor(i / size)
    return (x > 0) + (x < size - 1) + (y > 0) + (y < size - 1)
  })
}
