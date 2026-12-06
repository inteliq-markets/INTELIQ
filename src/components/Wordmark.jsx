import { MARK_CYAN } from './Icons'

/**
 * The title: "inteliq" from the brand artwork (public/title.png), cleaned up
 * and cropped, in two tones: dark letters for light backgrounds and light
 * letters for dark ones. Both keep the cyan dot.
 */
export const TITLE = {
  dark: '/brand/title-dark.png',
  light: '/brand/title-light.png',
  width: 1951,
  height: 622,
}
export const TITLE_ASPECT = TITLE.width / TITLE.height

// Where each of the seven letters (i n t e l i q) starts and ends, in % of the
// image's width: cut halfway between letters, so no letter is clipped.
const CUTS = [0, 6.945, 26.781, 40.261, 62.711, 70.015, 78.037, 100]
export const TITLE_LETTERS = CUTS.slice(0, -1).map((from, i) => ({ from, to: CUTS[i + 1] }))

/** The whole title as one image, sized by its height (set a height class). */
export function Wordmark({ tone = 'dark', className = '' }) {
  return (
    <img
      src={TITLE[tone]}
      alt=""
      aria-hidden
      width={TITLE.width}
      height={TITLE.height}
      draggable={false}
      className={`inline-block w-auto select-none ${className}`}
    />
  )
}

/**
 * One letter of the title: the image, shifted so only that letter's columns
 * show. Place it in an absolutely positioned box spanning the letter (see
 * TITLE_LETTERS), so a title can animate letter by letter.
 */
export function TitleSlice({ letter, tone = 'dark' }) {
  const span = letter.to - letter.from
  return (
    <img
      src={TITLE[tone]}
      alt=""
      draggable={false}
      className="pointer-events-none absolute top-0 h-full max-w-none select-none"
      style={{ width: `${10000 / span}%`, left: `${(-letter.from * 100) / span}%` }}
    />
  )
}

/** The logo's line under the name: INTELLIGENCE • SIMPLIFIED, the dot in cyan. */
export function LogoTagline({ className = '' }) {
  return (
    <span className={`font-wordmark font-normal uppercase tracking-[0.32em] ${className}`}>
      Intelligence{' '}
      <span aria-hidden style={{ color: MARK_CYAN }}>
        •
      </span>{' '}
      Simplified
    </span>
  )
}
