/**
 * The backdrop of one section: a solid colour, a pattern that drifts on a
 * loop, and optionally a soft glow wandering across it.
 *
 * It sits *behind* the scroll thread (-z-20 vs the thread's -z-10), which is
 * why sections use this instead of a plain background colour. Sections sit
 * edge to edge; none overlaps the one before.
 *
 * The pattern fades out over the section's last few rems, so the section ends
 * in plain colour where it meets the <SectionDivider> below it.
 *
 * The pattern is pinned to the viewport while its section is on screen
 * (position: sticky), so only a screen-sized layer is ever animated however
 * tall the section is. That needs `overflow: clip`, not `hidden`, on this
 * element and on the section itself.
 *
 * className: the background colour, e.g. 'bg-wash'
 * style:     optional inline style, e.g. a background colour that changes
 * pattern:   'grid' | 'dots' | 'bars' | 'cross' | 'hatch' | 'none'
 * tone:      'light' | 'dark'  — the colour of the section, picks the line colour
 * glow:      any CSS colour, e.g. 'color-mix(in srgb, var(--color-accent) 14%, transparent)'
 * fadeTop:   the pattern also fades in from plain colour at the top edge
 */
const PATTERNS = {
  grid: 'pattern-grid',
  dots: 'pattern-dots',
  bars: 'pattern-bars',
  cross: 'pattern-cross',
  hatch: 'pattern-hatch',
}

export default function SectionBackground({ className = '', style, pattern = 'none', tone = 'light', glow, fadeTop = false }) {
  return (
    <div
      aria-hidden
      style={style}
      className={`pointer-events-none absolute inset-0 -z-20 overflow-clip ${className}`}
    >
      {(pattern !== 'none' || glow) && (
        <div className="sticky top-0 h-svh overflow-clip">
          {pattern !== 'none' && (
            <div className={`pattern-layer ${PATTERNS[pattern]} ${tone === 'dark' ? 'pattern-on-dark' : 'pattern-on-light'}`} />
          )}
          {glow && (
            <div className="absolute -left-[18vmax] top-[8%]">
              <div
                className="size-[58vmax] animate-glow-a rounded-full"
                style={{ background: `radial-gradient(closest-side, ${glow}, transparent)` }}
              />
            </div>
          )}
        </div>
      )}
      {/* the pattern thins out to plain colour before the section ends */}
      {pattern !== 'none' && <div className="mask-fade-up absolute inset-x-0 bottom-0 h-28 bg-inherit md:h-40" />}
      {/* fadeTop: the pattern also eases in at the top, for a section that follows a solid-colour transition */}
      {pattern !== 'none' && fadeTop && <div className="mask-fade-down absolute inset-x-0 top-0 h-40 bg-inherit md:h-64" />}
    </div>
  )
}
