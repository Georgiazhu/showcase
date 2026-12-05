import { useEffect, useRef } from 'react'
/** "This removes N lines with their quantities. Remove?" - asked before a product with more than a plain default line is taken off. */
export default function ConfirmRemoveDialog({ name, lines, onCancel, onConfirm }) {
  const cancelRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    cancelRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div className="fixed inset-0 z-[115] flex items-center justify-center bg-black/50 p-4" onClick={onCancel} role="alertdialog" aria-modal="true" aria-label="Remove from shortlist">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-[16px] font-semibold text-stone-900">Remove {name}?</h2>
        <p className="mt-2 text-[13px] text-stone-600">
          This removes {lines} {lines === 1 ? 'line' : 'lines'} with {lines === 1 ? 'its' : 'their'} quantities and notes from the Shortlist. Remove?
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={onCancel} className="rounded-full border border-stone-300 px-4 py-1.5 text-[12px] font-medium text-stone-700 hover:border-stone-900">Cancel</button>
          <button type="button" onClick={onConfirm} className="sc-danger rounded-full bg-[#b7410e] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#8f330b]">Remove</button>
        </div>
      </div>
    </div>
  )
}
