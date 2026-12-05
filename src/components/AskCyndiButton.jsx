/**
 * The Catalog card action for roles that may edit selections: "Ask Cyndi to add to a project", and under it one
 * "Requested on <date> · <project>" line per pending request of this product. ask = { onAsk, requested:[{projectNo,title,date}] }.
 */
export default function AskCyndiButton({ ask }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" onClick={() => ask.onAsk?.()}
        className="pc-btn pc-btn-view inline-flex items-center gap-1 rounded-full border border-stone-300 px-3 py-1 text-[11px] font-medium text-stone-800 transition hover:border-stone-900">
        Ask Cyndi to add to a project
      </button>
      {(ask.requested || []).map((r) => (
        <span key={r.projectNo} className="sc-requested max-w-[16rem] text-center text-[10.5px] leading-tight text-stone-500">
          {`Requested on ${r.date} · ${r.title}`}
        </span>
      ))}
    </div>
  )
}
