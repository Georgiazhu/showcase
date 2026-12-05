/**
 * Project Shortlist from the Showcase page (S3a, workflow-redesign.md step 2 and 3).
 *
 * The Portal's Shortlist tab opens /showcase/?project=<PROJECT_NO>&return=shortlist. With that parameter this page
 * lists only the project's published Showcase and adds products to the project's ONE selection sheet:
 *   GET /api/client/projects/:no/showcase   the published list, colours (id, name, hex) and sizes per product
 *   GET /api/client/shortlist?projectNo=    the sheet lines (to mark products already on it)
 *   PUT /api/client/projects/:no/selection  { revision?, lines:[{ op:'add', productId, colorId?, size?, qty, note? }] }
 * Products are only ever added here, never inside the Shortlist tab (D41). Without ?project= the page is browse-only (D29).
 * The server checks every add again (capability selection.edit, published list, draft sheet); these answers are hints.
 */
import { apiError } from './apiError.js'

const PROJECT_NO = /^PRJ-\d{2}-\d{3,}$/
/** Shown when the project's selection sheet is confirmed (bar, disabled buttons, tray, toast). */
export const CONFIRMED_TEXT = 'Submitted to Cyndi. Reopen it in the Shortlist step to make changes.'
const PORTAL_PROJECT = '/portal/dashboard/?project='

const RETURN_RE = /^\/portal\/dashboard\/\?project=(PRJ-\d{2}-\d{3,})(?:&step=(?:brief|showcase|shortlist|mockups|order|invoice))?$/
/**
 * The reserved URL parameters. A malformed ?project= is reported as `invalid`, never sent to the server.
 * return= is where "Back to PRJ-.." goes: a Portal project page path for THIS project (/portal/dashboard/?project=PRJ-..[&step=..]), or the
 * old value "shortlist" (the project's Shortlist step). Anything else is dropped (no open redirect): returnUrl is '' then.
 */
export function readProjectParams(search = '') {
  const p = new URLSearchParams(search)
  const raw = p.get('project') || ''
  const projectNo = PROJECT_NO.test(raw) ? raw : ''
  const ret = p.get('return') || ''
  let returnUrl = ''
  if (projectNo) {
    if (ret === 'shortlist') returnUrl = `${PORTAL_PROJECT}${encodeURIComponent(projectNo)}&step=shortlist`
    else {
      const m = RETURN_RE.exec(ret)
      if (m && m[1] === projectNo) returnUrl = ret
    }
  }
  return { projectNo, invalid: raw !== '' && !projectNo, returnTo: ret === 'shortlist' ? 'shortlist' : '', returnUrl }
}
/** The project's Shortlist step in the Portal. */
export function backToShortlistUrl(projectNo) {
  return `${PORTAL_PROJECT}${encodeURIComponent(projectNo)}&step=shortlist`
}
/** The project's page in the Portal ("Back to PRJ-..."). */
export function backToProjectUrl(projectNo) {
  return `${PORTAL_PROJECT}${encodeURIComponent(projectNo)}`
}
/**
 * The colour, size and quantity set on a product card before "Add to shortlist", as the add operation needs them.
 * `item` is the project's Showcase entry (colours with ids, sizes). `catalogueColor` is the swatch active on the card (matched by id,
 * then by name). Whatever was not chosen takes the product's first colour / first size (the same defaults as a plain add); a product
 * without colours or sizes sends none; no quantity means 1. Returns { colorId?, size?, qty } or { error: 'COLOUR' | 'SIZE' | 'QTY' }.
 */
export function variantFromChoice(item, { colorIndex = null, catalogueColor = null, size = '', qty = '' } = {}) {
  const colors = Array.isArray(item?.colors) ? item.colors.filter((c) => c && typeof c.id === 'string' && c.id) : []
  const sizes = Array.isArray(item?.sizes) ? item.sizes.filter((s) => typeof s === 'string' && s) : []
  const out = {}
  if (colors.length) {
    let c = null
    if (colorIndex !== null && colorIndex !== undefined) {
      c = (catalogueColor?.id && colors.find((x) => x.id === catalogueColor.id)) || (catalogueColor?.name && colors.find((x) => x.name === catalogueColor.name)) || null
      if (!c) return { error: 'COLOUR' }
    }
    out.colorId = (c || colors[0]).id
  }
  if (sizes.length) {
    if (size && !sizes.includes(size)) return { error: 'SIZE' }
    out.size = size || sizes[0]
  }
  const n = qty === '' || qty === null || qty === undefined ? 1 : Number(qty)
  if (!Number.isInteger(n) || n < 1 || n > 100000) return { error: 'QTY' }
  out.qty = n
  return out
}
async function readJson(res) {
  return res.json().catch(() => ({}))
}

async function getJson(url) {
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
  const data = await readJson(res)
  if (!res.ok) throw apiError(res, data)
  return data
}

/**
 * A hidden product is never offered to a client. The server already leaves it out of every client answer; this is the second line
 * of defence for an answer that still carries the flag (a value of true, 1 or '1').
 */
export function isHiddenProduct(x) {
  return x?.hidden === true || x?.hidden === 1 || x?.hidden === '1'
}
/** { project:{projectNo,title,phase}, showcase, items:[{productId,sku,name,image,note,colors:[{id,name,hex}],sizes,priceTiers?}], sheet:{status,revision}|null } */
export async function fetchProjectShowcase(projectNo) {
  const data = await getJson(`/api/client/projects/${encodeURIComponent(projectNo)}/showcase`)
  return Array.isArray(data?.items) ? { ...data, items: data.items.filter((it) => !isHiddenProduct(it)) } : data
}

/** The project's steps for the header bar: { title, steps:[{ key, label, state }] } or null (the bar then shows no stepper). */
export async function fetchProjectOverview(projectNo) {
  try {
    const data = await getJson(`/api/client/projects/${encodeURIComponent(projectNo)}`)
    const steps = Array.isArray(data?.project?.steps)
      ? data.project.steps.filter((x) => x && typeof x.key === 'string').map((x) => ({ key: x.key, label: String(x.label || x.key), state: String(x.state || '') }))
      : []
    return steps.length ? { title: String(data.project.title || ''), company: String(data.project.company || ''), neededBy: data.project.neededBy ? String(data.project.neededBy) : '', steps } : null
  } catch (e) {
    if (e?.authRequired) throw e
    return null
  }
}
/** The project's selection sheet with its lines, or null. */
export async function fetchSheet(projectNo) {
  const data = await getJson(`/api/client/shortlist?projectNo=${encodeURIComponent(projectNo)}`)
  const group = Array.isArray(data.projects) ? data.projects[0] : null
  return group && group.sheet && typeof group.sheet === 'object' ? group.sheet : null
}

/** Adds one line to the draft sheet. Throws the apiError with `code` (NOT_DRAFT, STALE_VERSION, ...) and, for a stale revision, `currentRevision`. */
export async function addSelectionLine(projectNo, { revision, productId, colorId, size, qty, note, hidden }) {
  // Never send an add for a product that is flagged hidden (it should not be on screen at all).
  if (isHiddenProduct({ hidden })) throw Object.assign(new Error('This product is not offered'), { code: 'NOT_IN_SHOWCASE', status: 409 })
  const line = { op: 'add', productId, qty }
  if (colorId) line.colorId = colorId
  if (size) line.size = size
  if (note) line.note = note
  const body = { lines: [line] }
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

/** One plain sentence for a failed add. `reload` = the page should refresh the project data. */
export function addErrorMessage(e) {
  const code = e?.code || ''
  if (e?.noCapability) return { text: 'Your role cannot add products to the Shortlist. Ask your company admin.', reload: false }
  switch (code) {
    case 'STALE_VERSION':
      return { text: 'The Shortlist changed in the meantime (another tab or person). It has been reloaded. Please check and add again.', reload: true }
    case 'NOT_IN_SHOWCASE':
      return { text: 'Cyndi has taken this product off the Showcase. The list has been refreshed.', reload: true }
    case 'NO_PUBLISHED_SHOWCASE':
      return { text: 'The Showcase for this project is not published any more. Ask Cyndi.', reload: true }
    case 'NOT_DRAFT':
      return { text: CONFIRMED_TEXT, reload: true }
    case 'DUPLICATE_LINE':
      return { text: 'This colour and size is already on the Shortlist. Change its quantity in the Shortlist step.', reload: true }
    case 'LINE_LIMIT':
      return { text: 'The Shortlist has reached its limit of lines. Remove a line in the Shortlist tab first.', reload: false }
    case 'INVALID_COLOUR':
      return { text: 'This colour cannot be selected. Ask Cyndi to check the product.', reload: false }
    case 'INVALID_SIZE':
      return { text: 'This size cannot be selected. Choose another size or ask Cyndi.', reload: false }
    case 'WRONG_PHASE':
      return { text: 'This project is not collecting products at the moment. Ask Cyndi.', reload: true }
    case 'RATE_LIMITED':
      return { text: 'Too many changes in a short time. Wait a moment and try again.', reload: false }
    case 'NOT_FOUND':
      return { text: 'This project was not found.', reload: false }
    default:
      return { text: e?.status >= 500 || !e?.status ? 'Could not reach the server. Nothing was added.' : (e?.message || 'Could not add this product.'), reload: false }
  }
}

/** A card for a Showcase list entry that the catalogue answer does not carry (same fields the card reads). Hidden entries have no card. */
export function projectItemToProduct(it) {
  if (isHiddenProduct(it)) return null
  const colors = Array.isArray(it.colors) ? it.colors.map((c) => ({ name: c.name || '', hex: c.hex || '' })) : []
  return {
    id: it.productId,
    sku: it.sku || '',
    name: it.name || it.sku || 'Product',
    image: it.image || '',
    gallery: it.image ? [it.image] : [],
    colors,
    sizes: Array.isArray(it.sizes) ? it.sizes : [],
    pricing: Array.isArray(it.priceTiers) ? it.priceTiers : [],
  }
}
