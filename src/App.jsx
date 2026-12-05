import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ShowcaseNav from './components/ShowcaseNav.jsx'
import AskCyndiDialog from './components/AskCyndiDialog.jsx'
import ProjectHero, { CategoryPills, PriceNotice } from './components/ProjectHero.jsx'
import ProductCard from './components/ProductCard.jsx'
import CompactProductCard from './components/CompactProductCard.jsx'
import GalleryModal from './components/GalleryModal.jsx'
import OrderView from './components/OrderView.jsx'
import OrdersView from './components/OrdersView.jsx'
import { fetchShowcase } from './data/loadShowcase.js'
import { checkSession, logout, portalLoginUrl, redirectToPortalLogin } from './data/session.js'
import { cancelOrder, fetchOrder, listOrders } from './data/orders.js'
import { fetchRequestable, requestsFor, sendProductRequest } from './data/requests.js'
import ProjectBar from './components/ProjectBar.jsx'
import ShortlistDrawer from './components/ShortlistDrawer.jsx'
import ProductPickDrawer from './components/ProductPickDrawer.jsx'
import ProjectProductCard from './components/ProjectProductCard.jsx'
import ConfirmRemoveDialog from './components/ConfirmRemoveDialog.jsx'
import { BarPlaceholder, GridSkeleton, NavPlaceholder, ProjectNotice } from './components/ProjectShell.jsx'
import { pageMode } from './data/pageMode.js'
import {
  CONFIRMED_TEXT, addErrorMessage, fetchProjectOverview, fetchProjectShowcase, fetchSheet, isHiddenProduct, projectItemToProduct, readProjectParams,
} from './data/selection.js'
import {
  linesByProduct, readStoredProject, removalNeedsConfirm, removeProduct, applyOps, setLineQty, storeProject,
} from './data/picking.js'

const DEFAULT_DISCLAIMER = 'All prices are indicative unit pricing in USD, of China VAT, excluding destination country taxes and duties, at stated MOQ. Production lead times are estimates in working days and exclude artwork approval, sampling and freight. Pricing and availability are subject to change without notice. For brand-sourced goods, quotations may fluctuate depending on the actual sourcing location, and we will adopt the globally tax-optimized solution. Our workflow: confirm products → finalize artwork → HRT approves samples → arrange production, with online ordering & inventory portal launched in parallel → warehouse intake inspection and issue inspection report.'

function NoteCard({ title, children }) {
  return (
    <div className="rounded-xl border border-stone-200/80 bg-white/85 p-5 shadow-[0_2px_12px_rgba(15,31,58,0.04)]">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-[#e07a3a]" />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-700">{title}</h3>
      </div>
      <p className="text-[12px] leading-[1.75] text-stone-500">{children}</p>
    </div>
  )
}

function CatalogNotes({ text }) {
  const source = String(text || DEFAULT_DISCLAIMER)
  const [notesRaw, workflowRaw] = source.split(/Our workflow:\s*/i)
  const isDefault = source === DEFAULT_DISCLAIMER
  const cards = isDefault
    ? [
        { title: 'Price basis', text: 'All prices are indicative unit pricing in USD, of China VAT, excluding destination country taxes and duties, at stated MOQ.' },
        { title: 'Lead time', text: 'Production lead times are estimates in working days and exclude artwork approval, sampling and freight.' },
        { title: 'Sourcing & availability', text: 'Pricing and availability are subject to change without notice. For brand-sourced goods, quotations may fluctuate depending on the actual sourcing location, and we will adopt the globally tax-optimized solution.' },
      ]
    : [{ title: 'Pricing & ordering notes', text: notesRaw.trim() }]
  const workflowSteps = workflowRaw
    ? workflowRaw.split('→').map((s) => s.trim()).filter(Boolean)
    : []

  return (
    <section className="border-t border-stone-200/80 bg-[#f4f0e9]">
      <div className="mx-auto max-w-[1400px] px-5 py-12 lg:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e07a3a]/12 text-[#b7410e]">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M12 11v5M12 7.6v.4" />
              </svg>
            </span>
            <div>
              <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-stone-800">Pricing &amp; Ordering Notes</h2>
              <p className="mt-1 text-[12px] text-stone-500">Please read before requesting a quotation</p>
            </div>
          </div>

          <div className={cards.length === 1 ? 'grid gap-4' : 'grid gap-4 md:grid-cols-3'}>
            {cards.map((card) => <NoteCard key={card.title} title={card.title}>{card.text}</NoteCard>)}
          </div>

          {workflowSteps.length > 0 && (
            <div className="mt-4 rounded-xl border border-stone-200/80 bg-white/85 p-5 shadow-[0_2px_12px_rgba(15,31,58,0.04)]">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-700">Our workflow</h3>
              <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-3">
                {workflowSteps.map((step, i) => (
                  <li key={step} className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0f1f3a] text-[10px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="rounded-lg bg-stone-50 px-3 py-2 text-[12px] leading-snug text-stone-600">
                      {step.charAt(0).toUpperCase() + step.slice(1)}
                    </span>
                    {i < workflowSteps.length - 1 && <span className="text-stone-300">→</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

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

  // 'catalogue' | 'order' | 'orders'. The Catalog has no cart and no checkout (browse-only); the order pages show orders placed before.
  const [viewState, setView] = useState('catalogue')
  const [order, setOrder] = useState(null)
  const [justPlaced, setJustPlaced] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [history, setHistory] = useState([])
  const [toast, setToast] = useState('')

  // The current project comes ONLY from ?project=PRJ-...&return=shortlist (the Portal's Shortlist and project pages): then the page
  // lists that project's published Showcase (project mode). Without it the page is the Catalog: every product of the company, browse-only
  // for every role (no cart, no shortlist button). The project remembered in this browser only preselects the project of "Ask Cyndi".
  const [params] = useState(() => readProjectParams(window.location.search))
  const projectNo = params.projectNo
  // Project mode is about the shortlist: no order pages there.
  const view = projectNo ? 'catalogue' : viewState
  // { status: 'loading' | 'ready' | 'unpublished' | 'notfound' | 'denied' | 'error', title, items, sheet } or null (no project)
  const [projectCtx, setProjectCtx] = useState(() => (params.invalid ? { status: 'notfound' } : params.projectNo ? { status: 'loading' } : null))
  // Catalog: the company's open projects and the pending "Ask Cyndi to add to a project" requests (selection.edit only), and the dialog.
  const [requestable, setRequestable] = useState(null)
  const [asking, setAsking] = useState(null) // the product the Ask Cyndi dialog is open for
  // The right-hand panel of project mode: null, the Shortlist drawer (the cart of a project), or the add / edit drawer of ONE product.
  // Only one is open at a time.
  const [panel, setPanel] = useState(null) // null | { type: 'shortlist' } | { type: 'add', productId }
  const [query, setQuery] = useState('') // project mode: filters the cards by name or SKU
  const [confirmRemove, setConfirmRemove] = useState(null) // { productId, name, lineNos, lines }
  const [busyIds, setBusyIds] = useState(() => new Set())
  const projectRef = useRef(params.projectNo) // the project the page is on now; answers for another one are ignored

  // Session expired mid-flow: use the same Portal login page as a fresh visit.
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

  // Catalog: open projects and pending requests. A failure leaves the old answer; the server decides on every request anyway.
  const refreshRequestable = useCallback(async () => {
    try {
      setRequestable(await fetchRequestable())
    } catch (e) {
      if (e?.authRequired) handleAuthLost()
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
      // Project mode only with ?project=; it becomes the project "Ask Cyndi" preselects.
      const initial = params.projectNo
      if (editor && initial) storeProject(s.user?.email, initial)
      if (!alive) return
      setAuthState('authed')
      // The product list and the project load side by side: the page shows its shell until both are there.
      const content = loadContent()
      if (initial) await loadProjectCtx(initial, s.capabilities || [])
      else if (editor) await refreshRequestable()
      await content
    })
    return () => {
      alive = false
    }
  }, [loadContent, loadProjectCtx, refreshRequestable, params])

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

  const doRemove = useCallback(
    async (row) => {
      const no = projectRef.current
      if (!no) return
      markBusy(row.productId, true)
      try {
        const rev = projectCtx?.sheet?.status === 'draft' ? projectCtx.sheet.revision : undefined
        const r = await removeProduct(no, row.lineNos, rev)
        applySheet(no, r)
        setToast({ type: 'success', text: `${row.name} removed from the Shortlist` })
      } catch (e) {
        setToast({ type: 'error', text: failWith(e).text })
      } finally {
        markBusy(row.productId, false)
      }
    },
    [projectCtx, applySheet, failWith, markBusy],
  )

  // The Shortlist drawer's quantity stepper: one update of one line, with the draft's revision. A refusal explains itself and reloads the sheet.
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
  // The add / edit drawer applies a product's changes in ONE request with the draft's revision (the server checks everything again).
  // A stale revision reloads the project and asks the person to review again.
  const applyProduct = useCallback(
    async (productId, ops) => {
      const no = projectRef.current
      if (!no) return { ok: false, text: 'No project.' }
      markBusy(productId, true)
      try {
        const rev = projectCtx?.sheet?.status === 'draft' ? projectCtx.sheet.revision : undefined
        const r = await applyOps(no, ops, rev)
        applySheet(no, r)
        const lines = Array.isArray(r?.sheet?.lines) ? r.sheet.lines.filter((l) => l.productId === productId) : []
        return { ok: true, pcs: lines.reduce((n, l) => n + (Number(l.qty) || 0), 0) }
      } catch (e) {
        const m = failWith(e)
        const stale = e?.code === 'STALE_VERSION'
        return { ok: false, text: stale ? 'Your Shortlist changed in the meantime (another tab or person). It was reloaded: please review the quantities again.' : m.text }
      } finally {
        markBusy(productId, false)
      }
    },
    [projectCtx, applySheet, failWith, markBusy],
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
  // Catalog: "Ask Cyndi to add to a project". Sent, the product shows "Requested on <date>" and the project's activity has the request.
  const handleAskSend = useCallback(
    async ({ projectNo: no, note }) => {
      const product = asking
      if (!product) return
      try {
        await sendProductRequest({ projectNo: no, productId: product.id, note })
      } catch (e) {
        if (e?.authRequired) handleAuthLost()
        if (e?.code === 'ALREADY_REQUESTED' || e?.code === 'PROJECT_CLOSED') refreshRequestable()
        throw e
      }
      setAsking(null)
      const title = requestable?.projects?.find((p) => p.projectNo === no)?.title || no
      setToast({ type: 'success', text: `Request sent. Cyndi will review ${product.name} for ${title}.` })
      refreshRequestable()
    },
    [asking, requestable, handleAuthLost, refreshRequestable],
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
    if (!projectCtx) return cats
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

  // The page mode comes from the URL on the very first render: a project link is a project page (shell, skeleton) from the first paint,
  // never the Catalog layout or an empty list. The Catalog shows a skeleton until its products have loaded.
  const mode = pageMode(projectNo, projectCtx, !!data)
  // Checking session: no account facts yet, so the Portal bar is a placeholder and the real nav waits for the session.
  if (authState === 'checking') {
    return (
      <div className="pm min-h-screen bg-[#faf9f6]" data-page-mode={mode}>
        {/* Loading… (no account menu or Portal items until the session answer) */}
        <NavPlaceholder />
        {projectNo ? <BarPlaceholder projectNo={projectNo} backUrl={params.returnUrl} /> : null}
        <GridSkeleton label={projectNo ? `Loading project ${projectNo}…` : 'Loading the Catalog…'} />
      </div>
    )
  }
  if (authState === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-center">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">{projectNo ? 'Showcase' : 'Catalog'}</p>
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
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">{projectNo ? 'Showcase' : 'Catalog'}</p>
          <h1 className="mt-3 text-2xl font-semibold text-stone-900">No access to the Catalog</h1>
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
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">{projectNo ? 'Showcase' : 'Catalog'}</p>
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
          <p className="text-sm uppercase tracking-[0.2em] text-stone-400">{projectNo ? 'Showcase' : 'Catalog'}</p>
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
      <div className="pm min-h-screen bg-[#faf9f6]" data-page-mode={mode}>
        <ShowcaseNav categories={[]} user={user} caps={caps} onLogout={handleLogout} onOpenOrders={handleOpenOrders} currentView="catalogue" canSeeOrders={false} projectMode={!!projectNo}>
          {projectNo && <ProjectBar editor={editor} backUrl={params.returnUrl} ctx={projectCtx} projectNo={projectNo} onRetry={() => loadProjectCtx(projectNo, caps)} />}
        </ShowcaseNav>
        <GridSkeleton label={projectNo ? `Loading project ${projectNo}…` : 'Loading the Catalog…'} />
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

  // Orders placed earlier (before the Catalog became browse-only) stay readable for the roles that placed them. Nothing can be ordered here.
  const canSeeOrders = can('order.place') && !projectNo
  const canSeePrice = can('price.view')
  // The project cover's tiles: its own numbers, from the project's curated list and the draft sheet.
  const draftLines = Array.isArray(projectCtx?.sheet?.lines) ? projectCtx.sheet.lines : []
  const draftProducts = new Set(draftLines.map((l) => l.productId)).size
  const draftPcs = draftLines.reduce((n, l) => n + (Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0), 0)
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
  const summaryLeft = [
    plural(totalProducts, 'product'),
    `${categories.length} ${categories.length === 1 ? 'category' : 'categories'}`,
    projectCtx?.neededBy ? `Delivery target ${projectCtx.neededBy}` : '',
    projectCtx?.publishedAt ? `Curated by Cyndi ${String(projectCtx.publishedAt).slice(0, 10)}` : '',
  ]
  const summaryRight = draftProducts > 0 ? `Your Shortlist: ${plural(draftProducts, 'product')} · ${draftPcs.toLocaleString('en-US')} pcs` : ''
  // The picking button of a card in project mode (editors add, others read). The Catalog has no picking button.
  const pickFor = (product) => {
    if (!projectNo || projectCtx?.status !== 'ready' || !can('shortlist.view')) return undefined
    const lines = lineMap[product.id] || []
    return {
      mode: editor && !confirmed ? 'add' : 'readonly',
      added: lines.length > 0,
      pcs: lines.reduce((n, l) => n + (Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0), 0),
      onOpen: () => setPanel({ type: 'add', productId: product.id }),
    }
  }
  // "Ask Cyndi to add to a project" on a Catalog card: roles that may edit selections (selection.edit) only; nobody else sees it.
  const askFor = (product) => {
    if (projectNo || !editor || !requestable || isHiddenProduct(product)) return undefined
    return { onAsk: () => setAsking(product), requested: requestsFor(product.id, requestable) }
  }
  const onOrder = view === 'order'
  const onOrders = view === 'orders'

  return (
    <div className="pm min-h-screen bg-[#faf9f6]">
      <ShowcaseNav
        categories={categories}
        user={user}
        caps={caps}
        onLogout={handleLogout}
        onOpenOrders={handleOpenOrders}
        currentView={view}
        canSeeOrders={canSeeOrders}
        projectMode={!!projectNo}
      >
        {/* Project mode: the project bar. Rides with the sticky header. The Catalog has no project bar. */}
        {projectNo && (
          <ProjectBar
            editor={editor}
            backUrl={params.returnUrl}
            ctx={projectCtx}
            projectNo={projectNo}
            search={projectCtx?.status === 'ready' ? { value: query, onChange: setQuery } : null}
            shortlist={projectCtx?.status === 'ready' ? { count: Object.keys(lineMap).length, onOpen: () => setPanel({ type: 'shortlist' }) } : null}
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
      ) : (
        <>
          {mode === 'project' && (
            <>
              <ProjectHero left={summaryLeft} right={summaryRight} />
              <CategoryPills categories={categories} />
            </>
          )}
          {mode === 'catalog' && (
            <CatalogHeader productCount={totalProducts} categoryCount={categories.length} editor={editor} invalidLink={params.invalid} />
          )}

          {/* Project-mode only: the short price note stays near the project hero. The full catalog disclaimer is at the bottom. */}
          {projectNo && projectCtx?.status === 'ready' && canSeePrice && <PriceNotice />}
          {mode === 'project-loading' && <GridSkeleton label={`Loading project ${projectNo}…`} />}
          {mode === 'project-notice' && (
            <ProjectNotice status={projectCtx?.status} projectNo={projectNo} backUrl={params.returnUrl} onRetry={() => loadProjectCtx(projectNo, caps)} />
          )}
          {/* Products — Kotis .showcase-products-wrapper (only when the list is there) */}
          {(mode === 'project' || mode === 'catalog') && (
          <div className="showcase-products-wrapper mx-auto max-w-[1400px] px-5 pb-24 lg:px-10">
            {mode === 'project' && !categories.length && (
              <p className="pt-14 text-center text-sm text-stone-500">Cyndi has not added products to this Showcase yet.</p>
            )}
            {categories.map((category) => (
              <section key={category.id} id={category.id} className="scroll-mt-32 pt-10">
                <div className="quote-header-wrapper flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2>{category.name}</h2>
                  <span className="rounded-full bg-stone-200/70 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-stone-600">
                    {category.products?.length || 0} products
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {category.products.map((product) => (
                    projectNo ? (
                      <ProjectProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        pick={pickFor(product)}
                        onOpenGallery={openGallery}
                        canSeePrice={canSeePrice}
                      />
                    ) : product.compact ? (
                      <CompactProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        onOpenGallery={openGallery}
                        ask={askFor(product)}
                      />
                    ) : (
                      <ProductCard
                        key={product.id}
                        product={{ ...product, categoryName: category.name }}
                        onOpenGallery={openGallery}
                        ask={askFor(product)}
                      />
                    )
                  ))}
                </div>
              </section>
            ))}
          </div>
          )}

          {/* Full pricing / workflow disclaimer — catalog only, below every product */}
          {canSeePrice && mode === 'catalog' && (
            <CatalogNotes text={meta?.disclaimer} />
          )}
        </>
      )}

      {/* Footer (not inside the Portal's project page); hidden while the project loads or shows a message */}
      {(mode === 'project' || mode === 'catalog') && (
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
              {projectNo ? 'Showcase' : 'Catalog'}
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
      )}

      <GalleryModal
        images={gallery.images}
        index={gallery.index}
        title={gallery.title}
        onClose={closeGallery}
        onNavigate={navigate}
      />

      {asking && !projectNo && (
        <AskCyndiDialog
          product={asking}
          projects={requestable?.projects || []}
          remembered={readStoredProject(user?.email)}
          requested={requestsFor(asking.id, requestable)}
          onSend={handleAskSend}
          onClose={() => setAsking(null)}
        />
      )}
      {panel?.type === 'shortlist' && projectNo && projectCtx?.status === 'ready' && (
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
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.type === 'add' && projectNo && projectCtx?.status === 'ready' && (() => {
        const item = (projectCtx.items || []).find((it) => it.productId === panel.productId)
        const product = productsById[panel.productId] || (item ? projectItemToProduct(item) : null)
        if (!product) return null
        const lines = (projectCtx.sheet?.lines || []).filter((l) => l.productId === panel.productId)
        return (
          <ProductPickDrawer
            product={product}
            item={item}
            lines={lines}
            editable={editor && !confirmed}
            reason={confirmed ? CONFIRMED_TEXT : !editor ? 'You can view the Shortlist. Changing it needs edit access from your company admin.' : ''}
            showPrice={canSeePrice}
            onApply={(ops) => applyProduct(panel.productId, ops)}
            onRemoveAll={() => applyProduct(panel.productId, lines.map((l) => ({ op: 'remove', lineNo: l.lineNo })))}
            onClose={() => setPanel(null)}
            onOpenShortlist={() => setPanel({ type: 'shortlist' })}
          />
        )
      })()}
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

      {/* Toast (results of Shortlist changes and of Ask Cyndi) */}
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
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

// The Catalog's slim header in the Portal style: what the page is and how to get a product into a project.
function CatalogHeader({ productCount, categoryCount, editor, invalidLink }) {
  return (
    <section className="pm-summary" aria-label="Catalog">
      <div className="pm-summary-in mx-auto max-w-[1400px] px-5 py-3 lg:px-10">
        <div>
          <h1 className="text-[18px] font-semibold text-[#111418]">Catalog</h1>
          <p>
            {`${productCount} ${productCount === 1 ? 'product' : 'products'} · ${categoryCount} ${categoryCount === 1 ? 'category' : 'categories'} · `}
            {editor ? 'Browse only. To use a product in a project, ask Cyndi to add it to the project\'s Showcase.' : 'Browse only.'}
          </p>
          {invalidLink && <p role="alert" className="text-[#b45309]">That project link is not valid. You are looking at the Catalog.</p>}
        </div>
      </div>
    </section>
  )
}
