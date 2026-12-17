import localData from './showcase.json'
import { apiError } from './apiError.js'

/**
 * Data source: the live API (the content edited in the admin console).
 *
 * Note: the endpoint requires a session and answers 401 when signed out — in that case we
 * throw authRequired and the page switches to the sign-in form. No local JSON fallback
 */
export async function fetchShowcase() {
  const res = await fetch('/api/showcase', {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  })

  if (!res.ok) {
    // 401 -> sign in again. 403 NO_MEMBERSHIP / MEMBER_DISABLED -> err.noAccess (the page explains, no redirect loop).
    throw apiError(res, await res.json().catch(() => ({})), res.status === 403 ? 'This account does not have Showcase access' : '')
  }

  const data = await res.json()
  if (!data || !Array.isArray(data.categories) || !data.categories.length) {
    throw new Error('empty payload')
  }
  return {
    meta: data.meta || localData.meta,
    categories: data.categories,
    source: 'api',
    uniformCovers: res.headers?.get('X-Showcase-Layout') === 'uniform',
  }
}
