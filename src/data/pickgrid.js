/** Pure helpers of the Add to shortlist drawer: the colour x size grid of one product and the difference to the draft. */
const SEP = '\u0001'
export const keyOf = (colorId, size) => `${colorId || ''}${SEP}${size || ''}`
export const MAX_QTY = 100000
export const MAX_NOTE = 300
/** What a person reads for a size: the catalogue's OS is shown as One size. */
export const sizeLabel = (s) => (String(s || '').toUpperCase() === 'OS' ? 'One size' : s || '')
/** The grid of one product: rows = colours, columns = sizes; lines that fit no cell any more are kept as extra rows so nothing is lost. */
export function buildGrid(item, lines) {
  const colors = (Array.isArray(item?.colors) ? item.colors : []).filter((c) => c && typeof c.id === 'string' && c.id)
  const sizes = (Array.isArray(item?.sizes) ? item.sizes : []).filter((s) => typeof s === 'string' && s)
  const rows = colors.length ? colors.map((c) => ({ id: c.id, name: String(c.name || c.id), hex: c.hex || '' })) : [{ id: '', name: '', hex: '' }]
  const cols = sizes.length ? sizes : ['']
  const cells = new Set(rows.flatMap((r) => cols.map((s) => keyOf(r.id, s))))
  const extra = (lines || []).filter((l) => !cells.has(keyOf(l.colorId, l.size)))
  return { rows, cols, extra, hasColors: colors.length > 0, hasSizes: sizes.length > 0 }
}
const parseQty = (v) => {
  if (v === '' || v === undefined || v === null) return { n: 0 }
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 && n <= MAX_QTY ? { n } : { error: true }
}
/** The operations and the plain-language lines of what changes. old = this product's lines; values = { key: quantity text }. */
export function diffLines({ productId, grid, lines, values, note, noteTouched }) {
  const oldBy = new Map((lines || []).map((l) => [keyOf(l.colorId, l.size), l]))
  const keys = [...grid.rows.flatMap((r) => grid.cols.map((s) => ({ key: keyOf(r.id, s), color: r, size: s }))),
    ...grid.extra.map((l) => ({ key: keyOf(l.colorId, l.size), color: { id: l.colorId, name: l.colorName || l.colorId }, size: l.size, extra: true }))]
  const updates = [], removes = [], adds = [], text = [], errors = {}
  let total = 0
  const label = (c, s) => [c.name, sizeLabel(s)].filter(Boolean).join(' · ') || 'Quantity'
  const noteText = String(note || '').trim()
  for (const k of keys) {
    const q = parseQty(values[k.key])
    if (q.error) { errors[k.key] = true; continue }
    total += q.n
    const old = oldBy.get(k.key)
    if (old) {
      if (q.n === 0) { removes.push({ op: 'remove', lineNo: old.lineNo }); text.push(`${label(k.color, k.size)} removed`) }
      else {
        const noteChanged = noteTouched && String(old.note || '') !== noteText
        if (q.n !== Number(old.qty) || noteChanged) {
          const op = { op: 'update', lineNo: old.lineNo }
          if (q.n !== Number(old.qty)) op.qty = q.n
          if (noteChanged) op.note = noteText
          updates.push(op)
          text.push(q.n !== Number(old.qty) ? `${label(k.color, k.size)} ${old.qty} → ${q.n}` : `${label(k.color, k.size)} note updated`)
        }
      }
    } else if (q.n > 0) {
      const op = { op: 'add', productId, qty: q.n }
      if (grid.hasColors) op.colorId = k.color.id
      if (grid.hasSizes) op.size = k.size
      if (noteText) op.note = noteText
      adds.push(op)
      text.push(`${label(k.color, k.size)} × ${q.n} (new)`)
    }
  }
  return { ops: [...updates, ...removes, ...adds], text, total, errors, invalid: Object.keys(errors).length > 0 }
}
