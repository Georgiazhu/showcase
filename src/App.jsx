import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ShowcaseNav from './components/ShowcaseNav.jsx'
import ShowcaseHeader from './components/ShowcaseHeader.jsx'
import ProjectHero, { PriceNotice } from './components/ProjectHero.jsx'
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
import ProjectBar from './components/ProjectBar.jsx'
import ProjectPickerDialog from './components/ProjectPickerDialog.jsx'
import ShortlistDrawer from './components/ShortlistDrawer.jsx'
import ProductDetailDialog from './components/ProductDetailDialog.jsx'
import ConfirmRemoveDialog from './components/ConfirmRemoveDialog.jsx'
import {
  CONFIRMED_TEXT, addErrorMessage, addSelectionLine, backToShortlistUrl, fetchProjectOverview, fetchProjectShowcase, fetchSheet, isHiddenProduct, projectItemToProduct, readProjectParams,
  variantFromChoice,
} from './data/selection.js'
import {
  addProduct, clearStoredProject, fetchPickable, linesByProduct, readStoredProject, removalNeedsConfirm, removeProduct, resolveStoredProject,
  setLineQty, storeProject,
} from './data/picking.js'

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
  const [viewState, setView] = useState('catalogue')
  const [order, setOrder] = useState(null)
  const [justPlaced, setJustPlaced] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [history, setHistory] = useState([])
  const [toast, setToast] = useState('')

  // The current project. It comes from ?project=PRJ-...&return=shortlist (the Portal's Shortlist and project pages), else, for a
  // role that may edit selections, from the choice remembered in this browser (re-checked against the server). With a project the
  // page lists only that project's published Showcase; without one it is browse-only and "Add to shortlist" asks for a project.
  const [params] = useState(() => readProjectParams(window.location.search))
  const [projectNo, setProjectNo] = useState(params.projectNo)
  // Project mode is about the shortlist, not about buying: no cart, no checkout and no orders here (outside a project the page is unchanged).
  const view = projectNo ? 'catalogue' : viewState
  // { status: 'loading' | 'ready' | 'unpublished' | 'notfound' | 'denied' | 'error', title, items, sheet } or null (no project)
  const [projectCtx, setProjectCtx] = useState(() => (params.invalid ? { status: 'notfound' } : params.projectNo ? { status: 'loading' } : null))
  // Projects the bar menu offers (null = not loaded), a one-line notice for the bar, and the open dialogs.
  const [pickable, setPickable] = useState(null)
  const [notice, setNotice] = useState('')
  const [picker, setPicker] = useState(null) // product the project picker is open for
  const [detailProduct, setDetailProduct] = useState(null) // the product whose detail view is open
  const [drawerOpen, setDrawerOpen] = useState(false) // the Shortlist drawer (the project-mode cart)
  const [query, setQuery] = useState('') // project mode: filters the cards by name or SKU
  const [confirmRemove, setConfirmRemove] = useState(null) // { productId, name, lineNos, lines }
  const [busyIds, setBusyIds] = useState(() => new Set())
  const projectRef = useRef(params.projectNo) // the project the page is on now; answers for another one are ignored

  // Session expired mid-flow: use the same Portal login page as a fresh visit.
  // The cart stays in localStorage, so returning after signing in keeps it.
  const handleAuthLost = useCallback(() => {
    redirectToPortalLogin()
  }, [])

  // The project's published Showcase list and its selection sheet (to mark products already on it).
  const loadProjectCtx = useCallback(async (no, capList) => {
    if (!no) return
    const apply = (v) => { if (projectRef.current === no) setProjectCtx(v) }
    // A role without shortlist.view (the shared storefront account, a buyer) has no project Shortlist: plain catalogue.
    if (Array.isArray(capList) && !capList.includes('shortlist.view')) {
      apply({ status: 'denied' })
      return
    }
    try {
      const sc = await fetchProjectShowcase(no)
      let sheet = sc.sheet && typeof sc.sheet === 'object' ? { ...sc.sheet } : null
      // The header bar's mini stepper; the page works without it.
      const overview = await fetchProjectOverview(no)
      try {
        sheet = (await fetchSheet(no)) || sheet
      } catch (e) {
        if (e?.authRequired) throw e // any other failure: the status and revision from the Showcase answer are enough
      }
      apply({
        status: 'ready', projectNo: no, title: String(sc.project?.title || no), items: Array.isArray(sc.items) ? sc.items : [], sheet, steps: overview?.steps || null, company: overview?.company || '', neededBy: overview?.neededBy || '', publishedAt: sc.showcase?.publishedAt || '',
      })
    } catch (e) {
      if (e?.authRequired) handleAuthLost()
      else if (e?.noAccess) setAuthState('noaccess')
      else if (e?.noCapability) apply({ status: 'denied' })
      else if (e?.code === 'NO_PUBLISHED_SHOWCASE') apply({ status: 'unpublished' })
      else if (e?.status === 404) apply({ status: 'notfound' })
      else if (projectRef.current === no) setProjectCtx((cur) => (cur && cur.status === 'ready' && cur.projectNo === no ? cur : { status: 'error' }))
    }
  }, [handleAuthLost])

  // The projects the bar menu offers. Failures leave the old list; the server decides on every add anyway.
  const refreshPickable = useCallback(async () => {
    try {
      const r = await fetchPickable()
      setPickable(r.projects)
      return r.projects
    } catch (e) {
      if (e?.authRequired) handleAuthLost()
      return null
    }
  }, [handleAuthLost])

  // A change made in the Portal or by Cyndi (Showcase list, reopened sheet) should show up when the client returns to
  // this tab. Refresh on tab focus and at a low-frequency interval.
  useEffect(() => {
    if (authState !== 'authed' || !projectNo) return undefined
    const refresh = () => { if (!document.hidden) loadProjectCtx(projectNo, caps) }
    document.addEventListener('visibilitychange', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.clearInterval(timer)
    }
  }, [authState, projectNo, caps, loadProjectCtx])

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
      const editor = (s.capabilities || []).includes('selection.edit')
      // Signed in, but not a member of a company (a public sign-up): say so, do not loop back to the sign-in form.
      if (!s.member) {
        setAuthState('noaccess')
        return
      }
      // The current project: ?project= wins; else the remembered one when the server still offers it for picking.
      let initial = params.projectNo
      if (editor) {
        const list = await refreshPickable()
        if (!initial && !params.invalid) {
          const stored = readStoredProject(s.user?.email)
          initial = list ? resolveStoredProject(stored, list) : ''
          if (stored && !initial && list) {
            clearStoredProject(s.user?.email)
            setNotice('Your last project is no longer open for picking. Choose a project to continue.')
          }
        }
        if (initial) storeProject(s.user?.email, initial)
      }
      if (!alive) return
      if (editor && params.invalid) {
        setProjectCtx(null)
        setNotice('That project link is not valid. Choose a project to continue.')
      }
      if (initial) {
        projectRef.current = initial
        setProjectNo(initial)
        setProjectCtx({ status: 'loading' })
      }
      setAuthState('authed')
      setCart(loadCart())
      await loadContent()
      await loadProjectCtx(initial, s.capabilities || [])
    })
    return () => {
      alive = false
    }
  }, [loadContent, loadProjectCtx, refreshPickable, params])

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

  // ---- Picking for the project --------------------------------------------
  const editor = can('selection.edit')
  const sheetStatus = projectCtx?.status === 'ready' ? projectCtx.sheet?.status : null
  const confirmed = sheetStatus === 'confirmed'
  const lineMap = useMemo(() => linesByProduct(projectCtx?.status === 'ready' ? projectCtx.sheet : null), [projectCtx])

  const failWith = useCallback(
    (e) => {
      if (e?.authRequired) {
        handleAuthLost()
        return { text: 'Your session has expired. Redirecting to sign-in…' }
      }
      const m = addErrorMessage(e)
      if (m.reload && projectRef.current) loadProjectCtx(projectRef.current, caps)
      return { text: m.text }
    },
    [caps, handleAuthLost, loadProjectCtx],
  )
  const markBusy = useCallback((id, on) => {
    setBusyIds((cur) => {
      const next = new Set(cur)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const applySheet = useCallback(
    (no, r) => {
      if (projectRef.current !== no) return
      if (r?.sheet) setProjectCtx((cur) => (cur && cur.status === 'ready' ? { ...cur, sheet: r.sheet } : cur))
      else loadProjectCtx(no, caps)
    },
    [caps, loadProjectCtx],
  )

  // Switch the page to another project: remembered per user, kept in the address so a refresh stays on it, never a full reload.
  const chooseProject = useCallback(
    (no) => {
      if (!no || no === projectRef.current) return
      projectRef.current = no
      setProjectNo(no)
      setProjectCtx({ status: 'loading' })
      setNotice('')
      setDrawerOpen(false)
      storeProject(user?.email, no)
      try {
        const u = new URL(window.location.href)
        u.searchParams.set('project', no)
        window.history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`)
      } catch {
        /* the address is only a convenience */
      }
      loadProjectCtx(no, caps)
    },
    [user, caps, loadProjectCtx],
  )

  const doRemove = useCallback(
    async (row) => {
      const no = projectRef.current
      if (!no) return
      markBusy(row.productId, true)
      try {
        const rev = projectCtx?.sheet?.status === 'draft' ? projectCtx.sheet.revision : undefined
        const r = await removeProduct(no, row.lineNos, rev)
        applySheet(no, r)
        setToast({ type: 'success', cart: false, text: `${row.name} removed from the Shortlist` })
        refreshPickable()
      } catch (e) {
        setToast({ type: 'error', text: failWith(e).text })
      } finally {
        markBusy(row.productId, false)
      }
    },
    [projectCtx, applySheet, failWith, markBusy, refreshPickable],
  )

  // variant = { colorIndex, catalogueColor, size, qty } chosen on the card, or null: add the product only (quantities later in the Shortlist).
  // Resolves true when the add went through.
  // The drawer's quantity stepper: one update of one line, with the draft's revision. A refusal explains itself and reloads the sheet.
  const doSetQty = useCallback(
    async (line, qty) => {
      const no = projectRef.current
      if (!no) return
      const key = `L${line.lineNo}`
      markBusy(key, true)
      try {
        const rev = projectCtx?.sheet?.status === 'draft' ? projectCtx.sheet.revision : undefined
        const r = await setLineQty(no, line.lineNo, qty, rev)
        applySheet(no, r)
      } catch (e) {
        setToast({ type: 'error', text: failWith(e).text })
        loadProjectCtx(no, caps)
      } finally {
        markBusy(key, false)
      }
    },
    [projectCtx, applySheet, failWith, markBusy, caps, loadProjectCtx],
  )
  const doAdd = useCallback(
    async (product, variant = null) => {
      const no = projectRef.current
      if (!no) return false
      let choice = null
      if (variant) {
        const item = (projectCtx?.items || []).find((it) => it.productId === product.id)
        choice = variantFromChoice(item, variant)
        if (choice.error) {
          const text = choice.error === 'QTY' ? 'The quantity must be a whole number from 1 to 100000.'
            : choice.error === 'SIZE' ? 'That size is not available for this product on your list.' : 'That colour is not available for this product on your list.'
          setToast({ type: 'error', text })
          return false
        }
      }
      markBusy(product.id, true)
      try {
        const rev = projectCtx?.sheet?.status === 'draft' ? projectCtx.sheet.revision : undefined
        const r = choice
          ? await addSelectionLine(no, { revision: rev, productId: product.id, colorId: choice.colorId, size: choice.size, qty: choice.qty, hidden: product.hidden })
          : await addProduct(no, { productId: product.id, revision: rev, hidden: product.hidden })
        applySheet(no, r)
        setToast({ type: 'success', cart: false, text: choice ? `${product.name} added to the Shortlist (${choice.qty} pcs)` : `${product.name} added to the Shortlist`, href: backToShortlistUrl(no), linkLabel: 'Go to Shortlist' })
        refreshPickable()
        return true
      } catch (e) {
        setToast({ type: 'error', text: failWith(e).text })
        return false
      } finally {
        markBusy(product.id, false)
      }
    },
    [projectCtx, applySheet, failWith, markBusy, refreshPickable],
  )

  // "Remove" from a card or the tray: a plain default line goes at once, anything with quantities or notes is confirmed first.
  const requestRemove = useCallback(
    (row) => {
      if (row.needsConfirm) setConfirmRemove(row)
      else doRemove(row)
    },
    [doRemove],
  )
  const removeLine = useCallback(
    (line) => requestRemove({ productId: line.productId, name: String(line.name || line.sku || 'this line'), lineNos: [line.lineNo], lines: 1, needsConfirm: removalNeedsConfirm([line]) }),
    [requestRemove],
  )
  const handleTogglePick = useCallback(
    (product, variant = null) => {
      if (!projectNo) {
        setPicker(product)
        return false
      }
      if (projectCtx?.status !== 'ready' || confirmed) return false
      if (variant) return doAdd(product, variant)
      const lines = lineMap[product.id] || []
      if (lines.length) {
        requestRemove({
          productId: product.id, name: product.name, lineNos: lines.map((l) => l.lineNo), lines: lines.length, needsConfirm: removalNeedsConfirm(lines),
        })
      } else {
        doAdd(product)
      }
      return false
    },
    [projectNo, projectCtx, confirmed, lineMap, requestRemove, doAdd],
  )
  // From the project picker: add to the chosen project, then switch the page to it. Rejects with { text } for the dialog.
  const handlePickerChoose = useCallback(
    async (project) => {
      const product = picker
      if (!product) return
      try {
        await addProduct(project.projectNo, { productId: product.id, hidden: product.hidden })
      } catch (e) {
        throw failWith(e)
      }
      setPicker(null)
      chooseProject(project.projectNo)
      setToast({ type: 'success', cart: false, text: `${product.name} added to the Shortlist of ${project.title || project.projectNo}` })
      refreshPickable()
    },
    [picker, failWith, chooseProject, refreshPickable],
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
    const t = setTimeout(() => setToast(''), toast.href ? 6000 : 2600)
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

  // Project mode: only the project's published Showcase products, in Cyndi's order inside each category. A product that is on
  // the list but missing from the catalogue answer still gets a card, built from the list entry.
  const viewCategories = useMemo(() => {
    const cats = data?.categories || []
    if (!projectCtx || projectCtx.status === 'denied') return cats
    if (projectCtx.status !== 'ready') return []
    const order = new Map((projectCtx.items || []).filter((it) => !isHiddenProduct(it)).map((it, i) => [it.productId, i]))
    const seen = new Set()
    const out = []
    cats.forEach((c) => {
      const ps = (c.products || []).filter((p) => order.has(p.id) && !isHiddenProduct(p)).sort((a, b) => order.get(a.id) - order.get(b.id))
      ps.forEach((p) => seen.add(p.id))
      if (ps.length) out.push({ ...c, products: ps })
    })
    const rest = (projectCtx.items || []).filter((it) => !seen.has(it.productId)).map(projectItemToProduct).filter(Boolean)
    if (rest.length) out.push({ id: 'project-showcase', name: 'Showcase', products: rest })
    return out
  }, [data, projectCtx])
  // Project mode: the search box narrows the cards (name, SKU or category); empty categories drop out.
  const shownCategories = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!projectNo || !q) return viewCategories
    return viewCategories
      .map((c) => ({ ...c, products: (c.products || []).filter((p) => `${p.name || ''} ${p.sku || ''} ${c.name || ''}`.toLowerCase().includes(q)) }))
      .filter((c) => c.products.length)
  }, [viewCategories, query, projectNo])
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

  const { meta } = data
  const categories = shownCategories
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

  const canOrder = can('order.place') && !projectNo
  const canSeePrice = can('price.view')
  // The project cover's tiles: its own numbers, from the project's curated list and the draft sheet.
  const draftLines = Array.isArray(projectCtx?.sheet?.lines) ? projectCtx.sheet.lines : []
  const draftProducts = new Set(draftLines.map((l) => l.productId)).size
  const draftPcs = draftLines.reduce((n, l) => n + (Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0), 0)
  const heroStats = [
    { label: 'Delivery target', value: projectCtx?.neededBy || '' },
    { label: 'Products in this showcase', value: String(totalProducts) },
    { label: 'Categories', value: String(categories.length) },
    { label: 'Your Shortlist', value: `${draftProducts} ${draftProducts === 1 ? 'product' : 'products'} · ${draftPcs} pcs` },
    { label: 'Curated by Cyndi', value: projectCtx?.publishedAt ? String(projectCtx.publishedAt).slice(0, 10) : '' },
  ]
  // The picking button of a card: editors only. No project: Add opens the project picker; confirmed sheet: disabled with the reason.
  const pickFor = (product) => {
    if (projectNo) {
      if (projectCtx?.status !== 'ready') return undefined
      const lines = lineMap[product.id] || []
      const base = {
        added: lines.length > 0,
        pcs: lines.reduce((n, l) => n + (Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0), 0),
        onOpenShortlist: () => { setDetailProduct(null); setDrawerOpen(true) },
      }
      // Viewers see where the product stands and why they cannot change it (no buttons).
      if (!editor) return can('shortlist.view') ? { ...base, mode: 'readonly', disabledText: 'You can view the Shortlist. Changing it needs edit access from your company admin.' } : undefined
      if (confirmed) return { ...base, mode: 'disabled', disabledText: CONFIRMED_TEXT }
      const item = (projectCtx.items || []).find((it) => it.productId === product.id)
      return {
        ...base, mode: 'add', busy: busyIds.has(product.id), onToggle: (variant) => handleTogglePick(product, variant),
        onRemove: () => requestRemove({ productId: product.id, name: product.name, lineNos: lines.map((l) => l.lineNo), lines: lines.length, needsConfirm: removalNeedsConfirm(lines) }),
        options: { sizes: Array.isArray(item?.sizes) ? item.sizes.filter((s) => typeof s === 'string') : [] },
      }
    }
    if (!editor) return undefined
    return { mode: 'add', added: false, busy: busyIds.has(product.id), onToggle: () => handleTogglePick(product) }
  }
  const onCart = view === 'cart'
  const onOrder = view === 'order'
  const onOrders = view === 'orders'

  return (
    <div className={`min-h-screen bg-[#faf9f6]${projectNo ? ' pm' : ''}`}>
      <ShowcaseNav
        categories={categories}
        user={user}
        caps={caps}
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
        search={projectNo && projectCtx?.status === 'ready' ? { value: query, onChange: setQuery } : null}
        shortlist={projectNo && projectCtx?.status === 'ready' ? { count: Object.keys(lineMap).length, onOpen: () => setDrawerOpen(true) } : null}
      >
        {/* The current project bar (editors), or a slim project line when a project filter is in use. Rides with the sticky header. */}
        {view === 'catalogue' && (
          <ProjectBar
            editor={editor}
            backUrl={params.returnUrl}
            ctx={projectCtx}
            projectNo={projectNo}
            pickable={pickable}
            notice={notice}
            canViewShortlist={can('shortlist.view')}
            onChoose={chooseProject}
            onMenuOpen={refreshPickable}
            onRetry={() => loadProjectCtx(projectNo, caps)}
          />
        )}
      </ShowcaseNav>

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
          {projectNo && projectCtx?.status === 'ready' ? (
            <ProjectHero title={projectCtx.title} projectNo={projectNo} company={projectCtx.company} stats={heroStats} />
          ) : (
            <ShowcaseHeader
              meta={meta}
              productCount={totalProducts}
              categoryCount={categories.length}
              imageCount={imageCount}
            />
          )}

          {/* Disclaimer — a centred callout card rather than a full-bleed white bar (it is about prices, so only roles that see prices) */}
          {projectNo && projectCtx?.status === 'ready' && canSeePrice && <PriceNotice />}
          {canSeePrice && !(projectNo && projectCtx?.status === 'ready') && (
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
            {projectCtx?.status === 'ready' && !categories.length && (
              <p className="pt-14 text-center text-sm text-stone-500">Cyndi has not added products to this Showcase yet.</p>
            )}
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
                        onOpenDetail={() => setDetailProduct({ ...product, categoryName: category.name })}
                        pick={pickFor(product)}
                      />
                    ) : (
                      <ProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        onOpenGallery={openGallery}
                        onOpenDetail={() => setDetailProduct({ ...product, categoryName: category.name })}
                        onAddToCart={canOrder ? handleAddToCart : undefined}
                        canOrder={canOrder}
                        pick={pickFor(product)}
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

      {/* Footer (not inside the Portal's project page) */}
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

      {detailProduct && (
        <ProductDetailDialog
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onOpenGallery={openGallery}
          onAddToCart={canOrder ? handleAddToCart : undefined}
          canOrder={canOrder}
          pick={pickFor(detailProduct)}
          cartQtyFor={cartQtyFor}
        />
      )}
      <GalleryModal
        images={gallery.images}
        index={gallery.index}
        title={gallery.title}
        onClose={closeGallery}
        onNavigate={navigate}
      />

      {picker && <ProjectPickerDialog product={picker} onClose={() => setPicker(null)} onChoose={handlePickerChoose} onAuthLost={handleAuthLost} />}
      {drawerOpen && projectNo && projectCtx?.status === 'ready' && (
        <ShortlistDrawer
          projectNo={projectNo}
          title={projectCtx.title}
          sheet={projectCtx.sheet}
          editable={editor && !confirmed}
          canSubmit={can('selection.confirm')}
          reason={confirmed ? CONFIRMED_TEXT : !editor ? 'You can view the Shortlist. Changing it needs edit access from your company admin.' : ''}
          showPrice={canSeePrice}
          busy={busyIds}
          onQty={doSetQty}
          onRemove={removeLine}
          onClose={() => setDrawerOpen(false)}
        />
      )}
      {confirmRemove && (
        <ConfirmRemoveDialog
          name={confirmRemove.name}
          lines={confirmRemove.lines}
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => {
            const row = confirmRemove
            setConfirmRemove(null)
            doRemove(row)
          }}
        />
      )}

      {/* Added-to-cart toast (success only; stock limits are shown inside the add dialog) */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[120] -translate-x-1/2">
          <div
            role="status"
            className={`sc-toast flex items-center gap-3 rounded-full px-5 py-2.5 text-[13px] font-medium text-white shadow-xl ${
              toast.type === 'error' ? 'bg-[#b7410e]' : 'bg-stone-900'
            }`}
          >
            <span>{toast.text}</span>
            {toast.href ? (
              <a href={toast.href} className="pointer-events-auto shrink-0 text-[#f0b48a] underline underline-offset-2">
                {toast.linkLabel || 'Open'}
              </a>
            ) : toast.type === 'error' || toast.cart === false ? null : (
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
