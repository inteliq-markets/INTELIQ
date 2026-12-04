import ScrambleText from './ScrambleText'

/** "(02) — LIVE STATS" row that opens every section. */
export default function SectionLabel({ index, children, className = '' }) {
  return (
    <div className={`label flex items-center gap-3 ${className}`}>
      <span className="opacity-50">({index})</span>
      <span aria-hidden className="h-px w-8 bg-current opacity-30" />
      <ScrambleText text={children} />
    </div>
  )
}
