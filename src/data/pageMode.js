/**
 * Which page the app shows, decided from the URL and what has loaded so far. Pure.
 *  - projectNo set (?project=): the page is a project page from the first render. It is never the Catalog layout and never an empty
 *    "no products" state: 'project-loading' (shell + skeleton) until the project and its list are loaded, 'project-notice' for an error
 *    (not found, no access, not published, could not load), 'project' once the list is there.
 *  - no projectNo: 'catalog-loading' (skeleton) until the products are loaded, then 'catalog'.
 * ctx = the project context ({ status }) or null; hasData = the product catalogue answer has arrived.
 */
export function pageMode(projectNo, ctx, hasData) {
  if (projectNo) {
    const status = ctx?.status || 'loading'
    if (status === 'ready') return hasData ? 'project' : 'project-loading'
    return status === 'loading' ? 'project-loading' : 'project-notice'
  }
  return hasData ? 'catalog' : 'catalog-loading'
}
