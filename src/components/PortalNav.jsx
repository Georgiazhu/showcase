/**
 * The Portal's top navigation, as the Showcase page shows it: the same items in the same order for the signed-in role, the same line icons,
 * ink text with a thin ink underline on the current item, and the same user menu on the right (avatar, name, e-mail; Logout). The links go to the Portal pages.
 * Visibility follows the Portal (access.js): Catalog needs catalog.view (the design team does not have it), Projects needs shortlist.view,
 * Mockups is the design team's only item (an approver without Projects), Requisitions redemption.manage or
 * delivery.plan, Inventory inventory.view, Team users.manage. The server decides every request anyway.
 */
import { useEffect, useRef, useState } from 'react'

const ICONS = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  clip: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
}
export function Icon({ name }) {
  return (
    <svg className="pn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}
// ONE list: the Portal page (product-showcase/public/portal/dashboard/index.html and access.js NAV_ITEMS) has the same keys, labels,
// order and capabilities; tests/portal-nav.test.mjs in the main repo compares both. Catalog first, then the Portal pages.
export const PORTAL_ITEMS = [
  { key: 'catalog', label: 'Catalog', href: '/showcase/', icon: 'grid', any: ['catalog.view'] },
  { key: 'projects', label: 'Projects', href: '/portal/dashboard/', icon: 'folder', any: ['shortlist.view'] },
  { key: 'mockups', label: 'Mockups', href: '/portal/dashboard/?view=mockups', icon: 'file', any: ['mockup.approve'], without: ['shortlist.view'] },
  { key: 'requisitions', label: 'Requisitions', href: '/portal/dashboard/?view=requisitions', icon: 'clip', any: ['redemption.manage', 'delivery.plan'] },
  { key: 'inventory', label: 'Inventory', href: '/portal/dashboard/?view=inventory', icon: 'box', any: ['inventory.view'] },
  { key: 'team', label: 'Team', href: '/portal/dashboard/?view=team', icon: 'users', any: ['users.manage'] },
]
// The user menu's entries (the Portal has the same list in access.js MENU_ITEMS). Logout is always there and is its only entry.
export const MENU_ITEMS = []
export function visibleMenuItems(caps) {
  const list = Array.isArray(caps) ? caps : []
  return MENU_ITEMS.filter((i) => !i.any.length || i.any.some((c) => list.includes(c)))
}
export function visibleItems(caps) {
  const list = Array.isArray(caps) ? caps : []
  return PORTAL_ITEMS.filter((i) => (!i.any.length || i.any.some((c) => list.includes(c))) && !(i.without || []).some((c) => list.includes(c)))
}
export default function PortalNav({ caps, user, onLogout, current = 'catalog' }) {
  const initials = ((user?.displayName || user?.email || 'C').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')) || 'C'
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="pn-bar border-b bg-white">
      <div className="mx-auto flex h-[60px] max-w-[1400px] items-center gap-10 px-8">
        <a href="/portal/dashboard/" className="flex shrink-0 items-center gap-[7px]" aria-label="Cyndi Global portal">
          <img src="/cyndi-logo-mark-v5.png" alt="Cyndi" className="block h-7 w-auto" />
          <img src="/cyndi-logo-word-v5.png" alt="Cyndiglobal" className="block h-7 w-auto" />
        </a>
        <nav className="pn-nav flex h-full items-center gap-[26px] overflow-x-auto whitespace-nowrap" aria-label="Portal">
          {visibleItems(caps).map((i) => (
            <a key={i.key} href={i.href} aria-current={i.key === current ? 'page' : undefined} className={`pn-item${i.key === current ? ' pn-active' : ''}`}>
              <Icon name={i.icon} />
              {i.label}
            </a>
          ))}
        </nav>
        <div className="pn-user relative ml-auto flex shrink-0 items-center" ref={box}>
          <button type="button" className="pn-user-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen((o) => !o)}>
            <span className="pn-avatar">{initials}</span>
            <span className="pn-meta">
              {user?.displayName || user?.username || 'Client'}
              <small>{user?.email || ''}</small>
            </span>
            <span className="pn-caret" aria-hidden="true" />
          </button>
          {open && (
            <div className="pn-menu" role="menu" aria-label="Account">
              {visibleMenuItems(caps).map((i) => (
                <a key={i.key} role="menuitem" href={i.href} data-menu={i.key}>{i.label}</a>
              ))}
              <button type="button" role="menuitem" onClick={() => { setOpen(false); onLogout?.() }}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
