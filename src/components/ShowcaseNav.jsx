import { useEffect, useRef, useState } from 'react'
import PortalNav from './PortalNav.jsx'

/**
 * Showcase navigation — Cyndi brand header.
 *
 * Layout note: the category directory and the account controls used to share a
 * single row, so a long category name ("Mid-Tier & Premium Zip-Up Jacket") ran
 * underneath the signed-in avatar. They are now on two separate rows — the
 * directory gets the full width on its own line and scrolls sideways, the
 * account controls stay pinned to the right of the brand row.
 */
export default function ShowcaseNav({
  categories = [],
  user = null,
  caps = [],
  onLogout,
  cartCount = 0,
  cartUnits = 0,
  onOpenCart,
  onOpenOrders,
  currentView = 'catalogue',
  canOrder = true,
  shortlist = null,
  search = null,
  children = null,
}) {
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState(categories[0]?.id ?? null)
  const railRef = useRef(null)

  // Highlight the category currently in view.
  useEffect(() => {
    if (!categories.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-140px 0px -60% 0px', threshold: 0 },
    )
    categories.forEach((c) => {
      const el = document.getElementById(c.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [categories])

  // Keep the active chip in view when the directory scrolls horizontally.
  useEffect(() => {
    const rail = railRef.current
    const active = rail?.querySelector('[data-active="true"]')
    if (!rail || !active) return
    const offset = active.offsetLeft - rail.clientWidth / 2 + active.clientWidth / 2
    rail.scrollTo({ left: Math.max(offset, 0), behavior: 'smooth' })
  }, [activeId])

  return (
    <header className="sticky top-0 z-50">
      <PortalNav caps={caps} user={user} onLogout={onLogout} />

      {/* Row 2 — category directory, full width, scrolls sideways.
          Hidden on the cart, order and orders views, which have their own structure. */}
      {currentView === 'catalogue' && (
      <div className="sc-catrow border-b border-stone-200/80 bg-[#f2efe9]">
        <nav className="mx-auto max-w-[1400px] px-5 lg:px-10">
          <ul
            ref={railRef}
            className="flex items-center gap-1 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {categories.map((c) => {
              const active = activeId === c.id
              return (
                <li key={c.id} className="shrink-0">
                  <a
                    href={`#${c.id}`}
                    data-active={active ? 'true' : 'false'}
                    aria-current={active ? 'true' : undefined}
                    className={`sc-chip block whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                      active
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
                    }`}
                  >
                    {c.name}
                  </a>
                </li>
              )
            })}
            {search && (
            <li className="ml-auto shrink-0 pl-4">
              <input
                type="search"
                value={search.value}
                onChange={(e) => search.onChange(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="sc-search w-44 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-[12px] text-stone-900 sm:w-56"
              />
            </li>
            )}
            {shortlist && (
            <li className={`${search ? '' : 'ml-auto '}flex shrink-0 items-center gap-2 pl-4`}>
              <button type="button" onClick={shortlist.onOpen}
                className="sc-shortlist-btn rounded-full bg-[#C4763B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#A85E2C]">
                Shortlist ({shortlist.count})
              </button>
            </li>
            )}
            {canOrder && (
            <li className="ml-auto flex shrink-0 items-center gap-2 pl-4">
              <button type="button" onClick={onOpenOrders}
                className="rounded-full border border-stone-300 px-3 py-1.5 text-[12px] font-medium text-stone-700 hover:border-stone-900">
                Orders
              </button>
              <button type="button" onClick={onOpenCart}
                title={`${cartUnits} unit${cartUnits === 1 ? '' : 's'} in cart`}
                className="rounded-full bg-[#C4763B] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#A85E2C]">
                Cart{cartCount > 0 ? ` (${cartCount})` : ''}
              </button>
            </li>
            )}
          </ul>
        </nav>
      </div>
      )}

      {currentView === 'catalogue' && open && (
        <div className="border-b border-stone-200 bg-white px-5 py-3 lg:hidden">
          <ul className="space-y-1">
            {categories.map((c) => (
              <li key={c.id}>
                <a
                  href={`#${c.id}`}
                  onClick={() => setOpen(false)}
                  className="block py-2 text-sm text-stone-600"
                >
                  {c.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* The project bar rides with the sticky header so the current project is always in view. */}
      {children}
    </header>
  )
}
