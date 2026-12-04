import { useCallback, useEffect, useMemo, useState } from 'react'
import ShowcaseNav from './components/ShowcaseNav.jsx'
import ShowcaseHeader from './components/ShowcaseHeader.jsx'
import ProductCard from './components/ProductCard.jsx'
import CompactProductCard from './components/CompactProductCard.jsx'
import GalleryModal from './components/GalleryModal.jsx'
import CartView from './components/CartView.jsx'
import OrderView from './components/OrderView.jsx'
import OrdersView from './components/OrdersView.jsx'
import { fetchShowcase } from './data/loadShowcase.js'
import { checkSession, logout, portalLoginUrl, redirectToPortalLogin } from './data/session.js'
import { addItem, lineKey, loadCart, removeItem, saveCart, updateQuantity } from './data/cart.js'
import { cancelOrder, fetchOrder, listOrders, placeOrder } from './data/orders.js'
import {
  addToShortlist, createProject, fetchProjects, loadSelectedProject, saveSelectedProject,
} from './data/projects.js'

export default function App() {
  const [gallery, setGallery] = useState({ images: [], index: null, title: '' })
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(null)
  // 'checking' | 'error' | 'anon' | 'noaccess' | 'authed'
  const [authState, setAuthState] = useState('checking')
  const [user, setUser] = useState(null)
  // What this account may do (from the server, GET /api/showcase/auth). The page only shows controls the role
  // can use; the server refuses the rest anyway. Absent price and stock fields are normal for some roles.
  const [caps, setCaps] = useState([])
  const can = useCallback((c) => caps.includes(c), [caps])
  // Server-side session configuration problem (fail closed; do not redirect in a loop).
  const [serviceError, setServiceError] = useState('')

  const [cart, setCart] = useState([])
  // 'catalogue' | 'cart' | 'order' | 'orders'
  const [view, setView] = useState('catalogue')
  const [order, setOrder] = useState(null)
  const [justPlaced, setJustPlaced] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [history, setHistory] = useState([])
  const [toast, setToast] = useState('')

  // A Showcase selection must belong to a project — these are the client's
  // active projects, and the one currently being selected into.
  const [projects, setProjects] = useState([])
  const [selectedProject, setSelectedProject] = useState(() => loadSelectedProject())
  const [newProjectTitle, setNewProjectTitle] = useState('')
  const [newProjectBrief, setNewProjectBrief] = useState('')
  const [newProjectCity, setNewProjectCity] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)

  // Session expired mid-flow: use the same Portal login page as a fresh visit.
  // The cart stays in localStorage, so returning after signing in keeps it.
  const handleAuthLost = useCallback(() => {
    redirectToPortalLogin()
  }, [])

  const loadProjects = useCallback(async () => {
    try {
      const list = await fetchProjects() // [] for a role without shortlist.view
      setProjects(list)
      setSelectedProject((cur) => (cur && list.some((p) => p.id === cur) ? cur : list[0]?.id || ''))
    } catch (e) {
      if (e?.authRequired) handleAuthLost()
      else setProjects([])
    }
  }, [handleAuthLost])

  // A push made in the admin console should show up when the client returns to
  // this tab. Refresh on tab focus and at a low-frequency interval.
  useEffect(() => {
    if (authState !== 'authed') return undefined
    const refresh = () => { if (!document.hidden) loadProjects() }
    document.addEventListener('visibilitychange', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.clearInterval(timer)
    }
  }, [authState, loadProjects])

  const loadContent = useCallback(async () => {
    try {
      const d = await fetchShowcase()
      setData(d)
      setLoadError(null)
    } catch (e) {
      if (e?.authRequired) {
        handleAuthLost()
        return
      }
      if (e?.noAccess) {
        setAuthState('noaccess')
        return
      }
      setLoadError(e?.message || 'Failed to load content')
    }
  }, [handleAuthLost])

  // Any valid Portal session is enough. No second Showcase sign-in and no
  // showcase_access flag are checked here.
  useEffect(() => {
    let alive = true
    checkSession().then(async (s) => {
      if (!alive) return
      if (s.configured === false) {
        setServiceError(s.error || 'Customer sessions are not configured')
        setAuthState('error')
        return
      }
      if (!s.authenticated) {
        setAuthState('anon')
        redirectToPortalLogin()
        return
      }
      setUser(s.user)
      setCaps(s.capabilities || [])
      // Signed in, but not a member of a company (a public sign-up): say so, do not loop back to the sign-in form.
      if (!s.member) {
        setAuthState('noaccess')
        return
      }
      setAuthState('authed')
      setCart(loadCart())
      await loadContent()
      await loadProjects()
    })
    return () => {
      alive = false
    }
  }, [loadContent, loadProjects])

  const handleLogout = useCallback(async () => {
    await logout()
    redirectToPortalLogin()
  }, [])

  const refreshHistory = useCallback(() => {
    listOrders()
      .then(setHistory)
      .catch((e) => {
        if (e?.authRequired) handleAuthLost(e)
      })
  }, [handleAuthLost])

  const openGallery = useCallback((images, index = 0, title = '') => {
    setGallery({ images: images || [], index, title })
  }, [])

  const closeGallery = useCallback(() => {
    setGallery({ images: [], index: null, title: '' })
  }, [])

  const navigate = useCallback((index) => {
    setGallery((g) => ({ ...g, index }))
  }, [])

  // ---- Cart -------------------------------------------------------------
  const persist = useCallback((items) => {
    setCart(items)
    saveCart(items)
  }, [])

  // Quantity already in the cart for a given variant. The add-to-cart dialog uses
  // this to cap how many more can be added (stock − already in cart), so an order
  // can never exceed stock; see AddToCartDialog.
  const cartQtyFor = useCallback(
    (productId, colorIndex, size) => {
      const k = lineKey(productId, colorIndex, size)
      return cart.find((i) => lineKey(i.productId, i.colorIndex, i.size) === k)?.quantity ?? 0
    },
    [cart],
  )

  const handleAddToCart = useCallback(
    (item, available = null) => {
      const res = addItem(cart, item, available)
      persist(res.items)
      setToast({ type: 'success', text: `${item.name} added to cart` })
    },
    [cart, persist],
  )

  // ---- Project-linked selections ---------------------------------------
  const handleSelectProject = useCallback((no) => {
    setSelectedProject(no)
    saveSelectedProject(no)
  }, [])

  const handleCreateProject = useCallback(async () => {
    const title = newProjectTitle.trim()
    if (!title) {
      setToast({ type: 'error', text: 'Enter a project name first' })
      return
    }
    setCreatingProject(true)
    try {
      const no = await createProject(title, newProjectBrief.trim(), newProjectCity.trim())
      setNewProjectTitle('')
      setNewProjectBrief('')
      setNewProjectCity('')
      await loadProjects()
      handleSelectProject(no)
      setToast({ type: 'success', text: `${no} created — now pick products for it` })
    } catch (e) {
      if (e?.authRequired) handleAuthLost(e)
      else setToast({ type: 'error', text: e?.message || 'Could not create project' })
    } finally {
      setCreatingProject(false)
    }
  }, [newProjectTitle, newProjectBrief, newProjectCity, loadProjects, handleSelectProject, handleAuthLost])

  const handleAddToProject = useCallback(
    async (product) => {
      if (!selectedProject) {
        setToast({ type: 'error', text: 'Choose a project above first' })
        return
      }
      try {
        const r = await addToShortlist(selectedProject, product.id)
        setToast({
          type: 'success',
          text: r.added
            ? `${product.name} added to ${selectedProject} Shortlist`
            : `${product.name} is already in this project's Shortlist`,
        })
      } catch (e) {
        if (e?.authRequired) handleAuthLost(e)
        else setToast({ type: 'error', text: e?.message || 'Could not add to project' })
      }
    },
    [selectedProject, handleAuthLost],
  )

  const handleQuantity = useCallback(
    (key, qty) => {
      persist(updateQuantity(cart, key, qty))
    },
    [cart, persist],
  )

  const handleRemove = useCallback(
    (key) => {
      persist(removeItem(cart, key))
    },
    [cart, persist],
  )

  // Places a real order on the server, which prices it. Throws on failure so
  // CartView can show the message; the cart is only cleared after success.
  const handleCheckout = useCallback(
    async (contact) => {
      let placed
      try {
        placed = await placeOrder(contact, cart)
      } catch (e) {
        if (e?.authRequired) handleAuthLost(e)
        // Stock changed: reload the catalogue so the cart and dialog show what is left.
        else if (e?.code === 'INSUFFICIENT_STOCK') await loadContent()
        throw e
      }
      setOrder(placed)
      setJustPlaced(true)
      setRefreshError('')
      persist([])
      setView('order')
      window.scrollTo({ top: 0, behavior: 'instant' })
      refreshHistory()
    },
    [cart, persist, handleAuthLost, refreshHistory, loadContent],
  )

  // Open the detail view with an order that is already loaded (Orders view).
  const handleShowOrder = useCallback((o) => {
    setOrder(o)
    setJustPlaced(false)
    setRefreshError('')
    setView('order')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const handleOpenOrders = useCallback(() => {
    setView('orders')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  // Re-fetch the order shown in the detail view so staff status changes appear.
  const handleRefreshOrder = useCallback(async () => {
    if (!order?.orderNo) return
    setRefreshing(true)
    setRefreshError('')
    try {
      const o = await fetchOrder(order.orderNo)
      if (o) setOrder(o)
      refreshHistory()
    } catch (e) {
      if (e?.authRequired) handleAuthLost(e)
      else setRefreshError(e?.message || 'Could not refresh the order')
    } finally {
      setRefreshing(false)
    }
  }, [order?.orderNo, handleAuthLost, refreshHistory])

  // Customer cancels the order shown in the detail view (server allows it only before dispatch).
  // Resolves to { message } on success; a 409 re-renders the order's current state and rethrows
  // so the view shows the server message; a 401/403 returns to sign-in.
  const handleCancelOrder = useCallback(async () => {
    if (!order?.orderNo) return null
    setRefreshError('')
    try {
      const r = await cancelOrder(order.orderNo)
      if (r.order) setOrder(r.order)
      refreshHistory()
      return { message: r.alreadyCancelled ? r.message : 'Your order has been cancelled.' }
    } catch (e) {
      if (e?.authRequired) {
        handleAuthLost(e)
        return null
      }
      if (e?.order) {
        setOrder(e.order)
        refreshHistory()
      }
      throw e
    }
  }, [order?.orderNo, handleAuthLost, refreshHistory])

  const handleOpenOrder = useCallback(
    async (orderNo) => {
      try {
        const o = await fetchOrder(orderNo)
        setOrder(o)
        setJustPlaced(false)
        setRefreshError('')
        setView('order')
        window.scrollTo({ top: 0, behavior: 'instant' })
      } catch (e) {
        if (e?.authRequired) handleAuthLost(e)
        else setToast({ type: 'error', text: e?.message || 'Could not load the order' })
      }
    },
    [handleAuthLost],
  )

  // Toast auto-dismiss.
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  // ---- Catalogue lookups ------------------------------------------------
  const productsById = useMemo(() => {
    const map = {}
    ;(data?.categories || []).forEach((c) => {
      ;(c.products || []).forEach((p) => {
        map[p.id] = { ...p, categoryName: c.name }
      })
    })
    return map
  }, [data])

  // The badge counts distinct lines, not units - a 500-piece line is one line.
  const cartCount = cart.length
  const cartUnits = cart.reduce((n, i) => n + i.quantity, 0)

  // Checking session
  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6]">
        <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Loading…</p>
      </div>
    )
  }

  if (authState === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Showcase</p>
          <h1 className="mt-3 text-2xl font-semibold text-stone-900">Sign-in service unavailable</h1>
          <p className="mt-2 text-sm text-stone-500">{serviceError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-stone-900 px-5 py-2 text-[13px] font-medium text-white transition hover:bg-stone-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (authState === 'noaccess') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <div className="max-w-md">
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Showcase</p>
          <h1 className="mt-3 text-2xl font-semibold text-stone-900">No access to this Showcase</h1>
          <p className="mt-2 text-sm text-stone-500">
            This account is not linked to a company, or its access has been turned off. Ask your company administrator
            for an invitation, or contact Cyndi Global.
          </p>
          <button
            onClick={handleLogout}
            className="mt-5 rounded-full bg-stone-900 px-5 py-2 text-[13px] font-medium text-white transition hover:bg-stone-700"
          >
            Sign out
          </button>
        </div>
      </div>
    )
  }
  // No Portal session — use the Portal login page, never a second sign-in form.
  if (authState === 'anon') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Showcase</p>
          <h1 className="mt-3 text-2xl font-semibold text-stone-900">Portal sign-in required</h1>
          <p className="mt-2 text-sm text-stone-500">Redirecting to Portal sign-in…</p>
          <a
            href={portalLoginUrl()}
            className="mt-5 inline-block rounded-full bg-[#e07a3a] px-5 py-2 text-[13px] font-medium text-white transition hover:bg-[#b7410e]"
          >
            Go to Portal sign-in
          </a>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Showcase</p>
          <h1 className="mt-3 text-2xl font-semibold text-stone-900">Failed to load</h1>
          <p className="mt-2 text-sm text-stone-500">{loadError}</p>
          <button
            onClick={loadContent}
            className="mt-5 rounded-full bg-stone-900 px-5 py-2 text-[13px] font-medium text-white transition hover:bg-stone-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6]">
        <p className="text-sm uppercase tracking-[0.2em] text-stone-400">Loading…</p>
      </div>
    )
  }

  const { meta, categories } = data
  const totalProducts = categories.reduce((n, c) => n + (c.products?.length || 0), 0)

  // Count distinct images across every product — the hero shows this so the
  // figures always describe what is actually on the page.
  const totalImages = new Set()
  categories.forEach((c) => {
    ;(c.products || []).forEach((p) => {
      ;(p.gallery || []).forEach((u) => u && totalImages.add(u))
    })
  })
  const imageCount = totalImages.size

  const canOrder = can('order.place')
  const canSeePrice = can('price.view')
  const canShortlist = can('selection.edit')
  const onCart = view === 'cart'
  const onOrder = view === 'order'
  const onOrders = view === 'orders'

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <ShowcaseNav
        categories={categories}
        user={user}
        onLogout={handleLogout}
        cartCount={cartCount}
        cartUnits={cartUnits}
        onOpenCart={() => {
          setView('cart')
          window.scrollTo({ top: 0, behavior: 'instant' })
        }}
        onOpenOrders={handleOpenOrders}
        onOpenCatalogue={() => {
          setView('catalogue')
          window.scrollTo({ top: 0, behavior: 'instant' })
        }}
        currentView={view}
        canOrder={canOrder}
      />

      {/* Every pick from this page is linked to a project's Shortlist (roles with project access only). */}
      {can('shortlist.view') && (
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 lg:px-10">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">
            Selecting for project
          </span>
          {projects.length ? (
            <select
              value={selectedProject}
              onChange={(e) => handleSelectProject(e.target.value)}
              aria-label="Project for showcase selections"
              className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-[12px] font-medium text-stone-900 outline-none transition focus:border-[#e07a3a]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.id}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[12px] font-medium text-[#b7410e]">
              No active project — create one to link your picks.
            </span>
          )}
          <a
            href="/portal/dashboard/"
            target="_blank"
            rel="noreferrer"
            className="text-[12px] font-medium text-stone-500 underline underline-offset-4 transition hover:text-stone-900"
          >
            My projects ↗
          </a>
          {can('project.create') && (
          <div className="ml-auto flex items-center gap-2">
            <input
              value={newProjectTitle}
              onChange={(e) => setNewProjectTitle(e.target.value)}
              placeholder="New project name"
              aria-label="New project name"
              className="w-40 rounded-full border border-stone-300 px-3 py-1.5 text-[12px] text-stone-900 outline-none transition focus:border-[#e07a3a]"
            />
            <input
              value={newProjectBrief}
              onChange={(e) => setNewProjectBrief(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
              placeholder="Brief (optional)"
              aria-label="Project brief"
              className="w-52 rounded-full border border-stone-300 px-3 py-1.5 text-[12px] text-stone-900 outline-none transition focus:border-[#e07a3a]"
            />
            <input
              value={newProjectCity}
              onChange={(e) => setNewProjectCity(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
              placeholder="Delivery City"
              aria-label="Delivery City"
              className="w-36 rounded-full border border-stone-300 px-3 py-1.5 text-[12px] text-stone-900 outline-none transition focus:border-[#e07a3a]"
            />
            <button
              type="button"
              onClick={handleCreateProject}
              disabled={creatingProject}
              className="rounded-full border border-[#e07a3a] px-3 py-1.5 text-[12px] font-medium text-[#b7410e] transition hover:bg-[#e07a3a] hover:text-white disabled:opacity-50"
            >
              {creatingProject ? 'Creating…' : 'Create'}
            </button>
          </div>
          )}
        </div>
      </div>
      )}

      {onOrders ? (
        <OrdersView
          onShowOrder={handleShowOrder}
          onAuthLost={handleAuthLost}
          onLoaded={setHistory}
          onBack={() => {
            setView('catalogue')
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
        />
      ) : onOrder ? (
        <OrderView
          key={order?.orderNo || 'none'}
          order={order}
          onCancel={handleCancelOrder}
          history={history}
          onOpenOrder={handleOpenOrder}
          onOpenOrders={handleOpenOrders}
          onRefresh={handleRefreshOrder}
          refreshing={refreshing}
          refreshError={refreshError}
          justPlaced={justPlaced}
          productsById={productsById}
          onBack={() => {
            setView('catalogue')
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
          onPrint={() => window.print()}
        />
      ) : onCart ? (
        <CartView
          items={cart}
          meta={meta}
          productsById={productsById}
          onQuantity={handleQuantity}
          onRemove={handleRemove}
          onCheckout={handleCheckout}
          onBack={() => {
            setView('catalogue')
            window.scrollTo({ top: 0, behavior: 'instant' })
          }}
        />
      ) : (
        <>
          <ShowcaseHeader
            meta={meta}
            productCount={totalProducts}
            categoryCount={categories.length}
            imageCount={imageCount}
          />

          {/* Disclaimer — a centred callout card rather than a full-bleed white bar (it is about prices, so only roles that see prices) */}
          {canSeePrice && (
          <div className="bg-[#faf9f6]">
            <div className="mx-auto max-w-[1400px] px-5 pb-2 lg:px-10">
              <div className="mx-auto flex max-w-3xl items-start gap-3.5 rounded-xl border border-stone-200 bg-white/70 px-5 py-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e07a3a]/12 text-[#b7410e]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="9.5" />
                    <path d="M12 11v5M12 7.6v.4" />
                  </svg>
                </span>
                <p className="disclaimer text-[12px] leading-relaxed text-stone-500">
                  {meta?.disclaimer ||
                    'All prices are indicative unit pricing in USD, of China VAT, excluding destination country taxes and duties, at stated MOQ. Production lead times are estimates in working days and exclude artwork approval, sampling and freight. Pricing and availability are subject to change without notice. For brand-sourced goods, quotations may fluctuate depending on the actual sourcing location, and we will adopt the globally tax-optimized solution. Our workflow: confirm products → finalize artwork → HRT approves samples → arrange production, with online ordering & inventory portal launched in parallel → warehouse intake inspection and issue inspection report.'}
                </p>
              </div>
            </div>
          </div>
          )}
          {/* Products — Kotis .showcase-products-wrapper */}
          <div className="showcase-products-wrapper mx-auto max-w-[1400px] px-5 pb-24 lg:px-10">
            {categories.map((category) => (
              <section key={category.id} id={category.id} className="scroll-mt-32 pt-14">
                <div className="quote-header-wrapper flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2>{category.name}</h2>
                  <span className="rounded-full bg-stone-200/70 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-stone-600">
                    {category.products?.length || 0} products
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {category.products.map((product) => (
                    product.compact ? (
                      <CompactProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        onOpenGallery={openGallery}
                      />
                    ) : (
                      <ProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        onOpenGallery={openGallery}
                        onAddToCart={canOrder ? handleAddToCart : undefined}
                        onAddToProject={canShortlist ? handleAddToProject : undefined}
                        canOrder={canOrder}
                        canShortlist={canShortlist}
                        selectedProject={projects.find((p) => p.id === selectedProject)}
                        cartQtyFor={cartQtyFor}
                      />
                    )
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-[#eae4d9]">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-5 py-10 text-sm text-stone-500 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e07a3a] text-xs font-bold text-white">
              C
            </span>
            <span className="font-medium text-stone-900">Cyndi Global</span>
          </div>
          <p>
            {totalProducts} products · {categories.length} categories · {imageCount} photographs ·
            Swag &amp; Brand Management
          </p>
          <div className="flex gap-5">
            <button
              type="button"
              onClick={() => {
                setView('catalogue')
                window.scrollTo({ top: 0, behavior: 'instant' })
              }}
              className="transition hover:text-stone-900"
            >
              Showcase
            </button>
            <a href="/" className="transition hover:text-stone-900">
              Home
            </a>
            <a
              href="mailto:projects@cyndiglobal.com"
              className="transition hover:text-stone-900"
            >
              Contact
            </a>
            <a href="/admin/showcase.html" className="transition hover:text-stone-900">
              Edit
            </a>
          </div>
        </div>
      </footer>

      <GalleryModal
        images={gallery.images}
        index={gallery.index}
        title={gallery.title}
        onClose={closeGallery}
        onNavigate={navigate}
      />

      {/* Added-to-cart toast (success only; stock limits are shown inside the add dialog) */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[120] -translate-x-1/2">
          <div
            role="status"
            className={`flex items-center gap-3 rounded-full px-5 py-2.5 text-[13px] font-medium text-white shadow-xl ${
              toast.type === 'error' ? 'bg-[#b7410e]' : 'bg-stone-900'
            }`}
          >
            <span>{toast.text}</span>
            {toast.type === 'error' ? null : (
              <button
                type="button"
                onClick={() => {
                  setView('cart')
                  setToast('')
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }}
                className="pointer-events-auto shrink-0 text-[#f0b48a] underline underline-offset-2"
              >
                View cart
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
