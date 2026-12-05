import { backToProjectUrl } from '../data/selection.js'
/**
 * The left part of the one project bar of the Showcase in project mode: "← PRJ-.." (back to the Portal), the project title (truncated), and a small read-only copy of the
 * Portal's stepper (five dots on a line: done green, action needed amber, pending Cyndi blue, the rest grey). Nothing here is clickable but the link.
 * steps = [{ key, label, state }] (state: done | current | waiting | locked | unavailable) or null.
 */
const STATE_TEXT = { done: 'done', current: 'action needed', waiting: 'pending Cyndi', locked: 'not open yet', unavailable: 'not available yet' }
function reached(steps) {
  let last = -1
  for (let i = 0; i < steps.length; i += 1) {
    if (steps[i].state === 'done') last = i
    else if (steps[i].state !== 'unavailable') return i
  }
  return last
}
export function MiniStepper({ steps }) {
  if (!Array.isArray(steps) || !steps.length) return null
  const reach = reached(steps)
  return (
    <ol className="pm-mini" aria-label="Project progress">
      {steps.map((s, i) => (
        <li key={s.key} className={`pm-dot pm-dot-${s.state}${i > 0 && i <= reach ? ' pm-on' : ''}`} title={`${s.label}: ${s.state === 'waiting' ? 'Cyndi is working on this' : STATE_TEXT[s.state] || ''}`}>
          <span className="sr-only">{s.label} ({STATE_TEXT[s.state] || ''})</span>
        </li>
      ))}
    </ol>
  )
}
export default function ProjectHeaderBar({ projectNo, title, steps, backUrl, lead = null }) {
  return (
    <div className="pm-headbar" data-project-header>
      <a href={backUrl || backToProjectUrl(projectNo)} className="pm-back" aria-label={`Back to ${projectNo}`}>← {projectNo}</a>
      <div className="pm-headtitle">
        {lead}
        <span className="pm-headname" title={title || projectNo}>{title || projectNo}</span>
      </div>
      <MiniStepper steps={steps} />
    </div>
  )
}
