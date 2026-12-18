/**
 * Picking in a project's Showcase (project mode): changing the project's draft Shortlist, and the remembered project.
 *
 *   PUT /api/client/projects/:no/selection   line operations (add / update / remove) in ONE request with the draft's revision
 * The Shortlist holds products only (one line per product, an optional note); sizes and quantities are chosen in the Portal
 * when a purchase order is placed.
 * The remembered project is only a hint kept in localStorage per user (the Catalog's "Ask Cyndi" dialog preselects it); the server
 * checks company, capability, draft sheet, list and hidden products again on every call. Pure helpers here, no DOM.
 */
import { apiError } from './apiError.js'
import { isHiddenProduct } from './selection.js'

const PROJECT_NO = /^PRJ-\d{2}-\d{3,}$/
const KEY_PREFIX = 'cyndi.picking.project:'
export const MAX_REMOVE_LINES = 50
export const MAX_NOTE = 300

const storageOf = (storage) => {
  if (storage) return storage
  try {
    return globalThis.localStorage || null
  } catch {
    return null
  }
}
const keyFor = (email) => {
  const who = String(email || '').trim().toLowerCase()
  return who ? KEY_PREFIX + who : ''
}

/** The remembered project number of this user, or '' (no storage, no user, a malformed value). */
export function readStoredProject(email, storage) {
  const key = keyFor(email)
  const st = storageOf(storage)
  if (!key || !st) return ''
  try {
    const v = st.getItem(key)
    return typeof v === 'string' && PROJECT_NO.test(v) ? v : ''
  } catch {
    return ''
  }
}


/** Remembers the project (a malformed number is never stored). Returns true when stored. */
export function storeProject(email, projectNo, storage) {
  const key = keyFor(email)
  const st = storageOf(storage)
  if (!key || !st || !PROJECT_NO.test(String(projectNo || ''))) return false
  try {
    st.setItem(key, projectNo)
    return true
  } catch {
    return false
  }
}
async function readJson(res) {
  return res.json().catch(() => ({}))
}


async function putOps(projectNo, lines, revision) {
  const body = { lines }
  if (Number.isInteger(revision) && revision > 0) body.revision = revision
  const res = await fetch(`/api/client/projects/${encodeURIComponent(projectNo)}/selection`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await readJson(res)
  if (!res.ok) {
    const err = apiError(res, data)
    if (Number.isInteger(data?.currentRevision)) err.currentRevision = data.currentRevision
    throw err
  }
  return data
}

/** Sends a list of line operations (add / update / remove) in ONE request with the draft's revision. Answer: { sheet, ... }; throws the apiError. */
export async function applyOps(projectNo, ops, revision) {
  if (!Array.isArray(ops) || !ops.length || ops.length > 50) throw Object.assign(new Error('Invalid changes'), { code: 'INVALID_INPUT', status: 400 })
  return putOps(projectNo, ops, revision)
}
/** Adds ONE product to the draft Shortlist (product only; sizes and quantities are chosen when a purchase order is placed). */
export async function pickProduct(projectNo, item, note, revision, colorIds) {
  if (isHiddenProduct(item)) throw Object.assign(new Error('Product unavailable'), { code: 'NOT_IN_SHOWCASE' })
  const productId = typeof item === 'string' ? item : item?.productId
  if (typeof productId !== 'string' || !productId) throw Object.assign(new Error('Invalid product'), { code: 'INVALID_INPUT', status: 400 })
  const op = { op: 'add', productId, colorIds }
  const text = typeof note === 'string' ? note.trim() : ''
  if (text.length > MAX_NOTE) throw Object.assign(new Error('Note too long'), { code: 'INVALID_INPUT', status: 400 })
  if (text) op.note = text
  return putOps(projectNo, [op], revision)
}
/** Changes the note of one product line. */
export async function setLineNote(projectNo, lineNo, note, revision, colorIds) {
  const text = typeof note === 'string' ? note.trim() : ''
  if (!Number.isInteger(lineNo) || lineNo < 1 || text.length > MAX_NOTE) throw Object.assign(new Error('Invalid note'), { code: 'INVALID_INPUT', status: 400 })
  return putOps(projectNo, [{ op: 'update', lineNo, colorIds, note: text }], revision)
}
/** Takes every line of one product off the sheet in ONE request. */
export async function removeProduct(projectNo, lineNos, revision) {
  const nos = (Array.isArray(lineNos) ? lineNos : []).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX_REMOVE_LINES)
  if (!nos.length) throw Object.assign(new Error('Nothing to remove'), { code: 'NOT_FOUND', status: 404 })
  return putOps(projectNo, nos.map((lineNo) => ({ op: 'remove', lineNo })), revision)
}

/** productId -> lines of the sheet, in sheet order. */
export function linesByProduct(sheet) {
  const map = {}
  ;(Array.isArray(sheet?.lines) ? sheet.lines : []).forEach((l) => {
    if (l && typeof l.productId === 'string') (map[l.productId] ||= []).push(l)
  })
  return map
}

/**
 * The tray rows: one per product that is on the sheet AND still on the project's list and not hidden, in sheet order.
 * { productId, name, image, lineNos[], lines, needsConfirm }. `items` = the list entries of the project Showcase answer.
 */
export function selectedProducts(sheet, items) {
  const offered = new Map((Array.isArray(items) ? items : []).filter((it) => !isHiddenProduct(it)).map((it) => [it.productId, it]))
  const out = []
  const byProduct = linesByProduct(sheet)
  const order = [...new Set((Array.isArray(sheet?.lines) ? sheet.lines : []).map((l) => l?.productId).filter((id) => typeof id === 'string'))]
  order.forEach((productId) => {
    const item = offered.get(productId)
    if (!item) return
    const lines = byProduct[productId]
    out.push({
      productId,
      name: String(lines[0].name || item.name || item.sku || 'Product'),
      image: String(lines[0].image || item.image || ''),
      lineNos: lines.map((l) => l.lineNo).filter((n) => Number.isInteger(n)),
      lines: lines.length,
      needsConfirm: removalNeedsConfirm(lines),
    })
  })
  return out
}
/** A product line with a note is confirmed before it is removed (the note would be lost); a plain line goes at once. */
export function removalNeedsConfirm(lines) {
  const list = Array.isArray(lines) ? lines : []
  return list.length > 1 || list.some((l) => typeof l.note === 'string' && l.note.trim() !== '')
}
