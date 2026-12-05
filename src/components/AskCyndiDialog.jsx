import { useEffect, useRef, useState } from 'react'
import { REQUEST_NOTE_MAX, preselectProject, requestErrorMessage } from '../data/requests.js'
/**
 * "Ask Cyndi to add to a project": choose one of the company's open projects (the remembered project preselected), an optional note
 * (at most 300 characters) and "Send request". No e-mail is sent; Cyndi sees the request on the admin project page.
 * onSend({ projectNo, note }) resolves when sent or rejects with the server error. All values are rendered as React text.
 */
export default function AskCyndiDialog({ product, projects = [], remembered = '', requested = [], onSend, onClose }) {
  const [projectNo, setProjectNo] = useState(() => preselectProject(projects, remembered))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const boxRef = useRef(null)
  const firstRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose()
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll('select, textarea, button:not([disabled])')]
        if (!f.length) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    firstRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  const already = requested.some((r) => r.projectNo === projectNo)
  const send = async () => {
    if (!projectNo || busy || already) return
    setBusy(true)
    setError('')
    try {
      await onSend({ projectNo, note })
    } catch (e) {
      setError(requestErrorMessage(e))
      setBusy(false)
    }
  }
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onClick={() => !busy && onClose()} role="dialog" aria-modal="true" aria-label={`Ask Cyndi to add ${product.name} to a project`}>
      <div ref={boxRef} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-stone-900">Ask Cyndi to add to a project</h2>
            <p className="mt-0.5 truncate text-[12px] text-stone-500">{product.name}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full px-2 text-[18px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        {!projects.length ? (
          <p className="mt-4 text-[13px] text-stone-600" role="status">You have no open projects. Cyndi sets up projects for your company.</p>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-[12px] font-medium text-stone-700" htmlFor="ask-project">Project</label>
            <select id="ask-project" ref={firstRef} value={projectNo} onChange={(e) => { setProjectNo(e.target.value); setError('') }} disabled={busy}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-[13px] text-stone-900">
              {projects.map((p) => <option key={p.projectNo} value={p.projectNo}>{`${p.title} (${p.projectNo})`}</option>)}
            </select>
            <label className="block text-[12px] font-medium text-stone-700" htmlFor="ask-note">Note for Cyndi (optional)</label>
            <textarea id="ask-note" value={note} maxLength={REQUEST_NOTE_MAX} rows={3} onChange={(e) => setNote(e.target.value.slice(0, REQUEST_NOTE_MAX))} disabled={busy}
              placeholder="For example quantities, colours or why you need it"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-[13px] text-stone-900" />
            <p className="text-right text-[11px] text-stone-400">{note.length} / {REQUEST_NOTE_MAX}</p>
            {already && <p className="text-[12px] text-stone-600" role="status">Already requested for this project. Cyndi will get back to you.</p>}
            {error && <p className="text-[12px] text-[#b7410e]" role="alert">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} disabled={busy} className="sc-secondary rounded-full border border-stone-300 px-4 py-1.5 text-[12px] font-medium text-stone-700">Cancel</button>
              <button type="button" onClick={send} disabled={busy || already || !projectNo} className="sc-primary rounded-full bg-stone-900 px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-50">
                {busy ? 'Sending…' : 'Send request'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
