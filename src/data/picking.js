/**
 * Picking from the Showcase: the "current project", adding a product to its Shortlist and taking it off again.
 *
 *   GET /api/client/picking[?productId=]     projects that can be picked for (published list, draft or no sheet);
 *                                            with productId only those whose list holds that product
 *   PUT /api/client/projects/:no/selection   {op:'add', productId, useDefaults:true} adds the product only (first colour and
 *                                            size, quantity 1; colour, size and quantity are set later in the Shortlist);
 *                                            {op:'remove', lineNo} per line takes a product off
 * The remembered project is only a hint kept in localStorage per user; the server checks company, capability, draft sheet,
 * list and hidden products again on every call. Pure helpers here, no DOM.
 */
import { apiError } from './apiError.js'
import { isHiddenProduct } from './selection.js'

const PROJECT_NO = /^PRJ-\d{2}-\d{3,}$/
const KEY_PREFIX = 'cyndi.picking.project:'
export const NOT_IN_ANY_LIST_TEXT = 'This product is not in any of your project lists. Ask Cyndi to add it.'
export const CHOOSE_PROJECT_TEXT = 'Choose a project to start picking'
export const MAX_REMOVE_LINES = 50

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
export function clearStoredProject(email, storage) {
  const key = keyFor(email)
  const st = storageOf(storage)
  if (!key || !st) return
  try {
    st.removeItem(key)
  } catch {
    /* private mode: nothing to clear */
  }
}

/** The stored project when it is still pickable, else ''. `projects` is the answer of fetchPickable. */
export function resolveStoredProject(stored, projects) {
  return stored && Array.isArray(projects) && projects.some((p) => p?.projectNo === stored) ? stored : ''
}
/** Keeps only the projects whose list holds the product (the picker also asks the server; this is the second filter). */
export function pickerProjects(projects) {
  return (Array.isArray(projects) ? projects : []).filter((p) => p && PROJECT_NO.test(String(p.projectNo || '')) && p.sheet?.status !== 'confirmed')
}

async function readJson(res) {
  return res.json().catch(() => ({}))
}

/** { projects:[{projectNo,title,sheet:{status,revision},listCount,selectedCount}], truncated } */
export async function fetchPickable(productId) {
  const q = productId ? `?productId=${encodeURIComponent(productId)}` : ''
  const res = await fetch(`/api/client/picking${q}`, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
  const data = await readJson(res)
  if (!res.ok) throw apiError(res, data)
  return { projects: pickerProjects(data.projects), truncated: data.truncated === true }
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

/** Adds the product only. Never sends a product that is flagged hidden. Answer: { sheet, ... }. */
export async function addProduct(projectNo, { productId, revision, hidden }) {
  if (isHiddenProduct({ hidden })) throw Object.assign(new Error('This product is not offered'), { code: 'NOT_IN_SHOWCASE', status: 409 })
  return putOps(projectNo, [{ op: 'add', productId, useDefaults: true }], revision)
}
/** Sends a list of line operations (add / update / remove) in ONE request with the draft's revision. Answer: { sheet, ... }; throws the apiError. */
export async function applyOps(projectNo, ops, revision) {
  if (!Array.isArray(ops) || !ops.length || ops.length > 50) throw Object.assign(new Error('Invalid changes'), { code: 'INVALID_INPUT', status: 400 })
  return putOps(projectNo, ops, revision)
}
/** Sets the quantity of one line (the line keeps its colour, size and note). Answer: { sheet, ... }. */
export async function setLineQty(projectNo, lineNo, qty, revision) {
  if (!Number.isInteger(lineNo) || lineNo < 1 || !Number.isInteger(qty) || qty < 1 || qty > 100000) throw Object.assign(new Error('Invalid quantity'), { code: 'INVALID_INPUT', status: 400 })
  return putOps(projectNo, [{ op: 'update', lineNo, qty }], revision)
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
/** More than a plain default line (several lines, a quantity above 1 or a note) is confirmed before it is removed. */
export function removalNeedsConfirm(lines) {
  const list = Array.isArray(lines) ? lines : []
  return list.length > 1 || list.some((l) => Number(l.qty) > 1 || (typeof l.note === 'string' && l.note.trim() !== ''))
}
