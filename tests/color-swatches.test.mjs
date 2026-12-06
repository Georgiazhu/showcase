import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (p) => readFileSync(new URL(p, root), 'utf8')

test('colour swatches are never collapsed', () => {
  const src = read('src/components/ColorSwatches.jsx')
  assert.doesNotMatch(src, /useState|slice\(|show more|show less|VISIBLE_LIMIT/)
  assert.match(src, /colors\.map\(/)
  assert.match(src, /aria-label=\{label\}/)
  assert.match(src, /role="tooltip"/)
})

test('no show-more styling remains and swatches wrap', () => {
  const css = read('src/index.css')
  assert.doesNotMatch(css, /color-swatch-show-more/)
  assert.match(css, /\.quote-color-swatch\s*\{[^}]*flex-wrap:\s*wrap/)
})

test('every card variant uses the shared swatch component', () => {
  assert.match(read('src/components/CardDetails.jsx'), /<ColorSwatches/)
  assert.match(read('src/components/CompactProductCard.jsx'), /<ColorSwatches/)
})

test('the Catalog has no "Your orders" UI', () => {
  const app = read('src/App.jsx') + read('src/components/ShowcaseNav.jsx')
  assert.doesNotMatch(app, /Your orders|OrdersView|OrderView|data\/orders\.js/)
})
