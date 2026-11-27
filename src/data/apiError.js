/**
 * Turns a failed API answer into an Error that says what kind of failure it was.
 *
 * The server answers with a status AND a code (functions/_lib/client-auth.js):
 *   401                        signed out / session revoked      -> err.authRequired (go to the Portal sign-in)
 *   403 NO_MEMBERSHIP          account has no company            -> err.noAccess
 *   403 MEMBER_DISABLED        access switched off or expired    -> err.noAccess
 *   403 NO_CAPABILITY          signed in, but this role may not  -> err.noCapability (stay signed in, say so)
 * A bare 403 (no code) is not session expiry either: it is an ordinary refusal. Only 401 sends the visitor back
 * to sign in, so a role that is not allowed to do something no longer looks like an expired session.
 */
export function apiError(res, data, fallbackMessage = '') {
  const body = data && typeof data === 'object' ? data : {}
  const code = typeof body.code === 'string' ? body.code : ''
  if (res.status === 401) {
    const err = new Error('Your session has expired. Please sign in again.')
    err.authRequired = true
    err.status = 401
    return err
  }
  const err = new Error(body.error || fallbackMessage || `HTTP ${res.status}`)
  err.status = res.status
  if (code) err.code = code
  if (res.status === 403 && (code === 'NO_MEMBERSHIP' || code === 'MEMBER_DISABLED')) err.noAccess = true
  if (res.status === 403 && code === 'NO_CAPABILITY') err.noCapability = true
  return err
}
/** True for "this role may not do that": the caller shows a message and keeps the session. */
export const isNoCapability = (e) => !!e && e.noCapability === true
