/**
 * "Ask Cyndi to add to a project" from the Catalog (browse-only page, no project).
 *
 *   GET  /api/client/product-requests    -> { projects:[{projectNo,title,phase}], requests:[{id,projectNo,productId,createdAt}] }
 *                                           the company's open projects and the pending requests (capability selection.edit)
 *   POST /api/client/product-requests    { projectNo, productId, note? } -> { ok, request }
 * The server checks the capability, the company, that the project is open, that the product is visible and not already requested.
 * Pure helpers here, no DOM.
 */
import { apiError } from './apiError.js'
const PROJECT_NO = /^PRJ-\d{2}-\d{3,}$/
export const REQUEST_NOTE_MAX = 300
async function readJson(res) {
  return res.json().catch(() => ({}))
}
/** Only well-formed rows survive; everything else is dropped. */
export function normaliseRequestable(data) {
  const projects = (Array.isArray(data?.projects) ? data.projects : [])
    .filter((p) => p && PROJECT_NO.test(String(p.projectNo || '')))
    .map((p) => ({ projectNo: String(p.projectNo), title: String(p.title || p.projectNo), phase: String(p.phase || '') }))
  const requests = (Array.isArray(data?.requests) ? data.requests : [])
    .filter((r) => r && PROJECT_NO.test(String(r.projectNo || '')) && typeof r.productId === 'string')
    .map((r) => ({ projectNo: String(r.projectNo), productId: r.productId, createdAt: String(r.createdAt || '') }))
  return { projects, requests }
}
export async function fetchRequestable() {
  const res = await fetch('/api/client/product-requests', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
  const data = await readJson(res)
  if (!res.ok) throw apiError(res, data)
  return normaliseRequestable(data)
}
export async function sendProductRequest({ projectNo, productId, note }) {
  const text = typeof note === 'string' ? note.trim() : ''
  if (!PROJECT_NO.test(String(projectNo || '')) || !productId || text.length > REQUEST_NOTE_MAX) {
    throw Object.assign(new Error('Invalid request'), { code: 'INVALID_INPUT', status: 400 })
  }
  const body = { projectNo, productId }
  if (text) body.note = text
  const res = await fetch('/api/client/product-requests', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await readJson(res)
  if (!res.ok) throw apiError(res, data)
  return data.request || null
}
/** "Requested on <date>" lines of one product: [{ projectNo, title, date }]. */
export function requestsFor(productId, state) {
  const titles = new Map((state?.projects || []).map((p) => [p.projectNo, p.title]))
  return (state?.requests || [])
    .filter((r) => r.productId === productId)
    .map((r) => ({ projectNo: r.projectNo, title: titles.get(r.projectNo) || r.projectNo, date: r.createdAt.slice(0, 10) }))
}
/** The project the dialog preselects: the remembered one when it is still open, else the first (newest) one. */
export function preselectProject(projects, remembered) {
  const list = Array.isArray(projects) ? projects : []
  if (remembered && list.some((p) => p.projectNo === remembered)) return remembered
  return list[0]?.projectNo || ''
}
export function requestErrorMessage(e) {
  switch (e?.code) {
    case 'ALREADY_REQUESTED': return 'This product has already been requested for this project.'
    case 'ALREADY_IN_SHOWCASE': return 'This product is already in this project\'s Showcase.'
    case 'PROJECT_CLOSED': return 'This project is closed. Choose another project.'
    case 'UNKNOWN_PRODUCT': return 'This product is no longer offered.'
    case 'NOT_FOUND': return 'This project was not found.'
    case 'RATE_LIMITED': return 'Too many requests in a short time. Wait a moment and try again.'
    default:
      if (e?.noCapability) return 'Your role cannot ask for products. Ask your company admin.'
      return e?.status >= 500 || !e?.status ? 'Could not reach the server. Nothing was sent.' : (e?.message || 'Could not send the request.')
  }
}
