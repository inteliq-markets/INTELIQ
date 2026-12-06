import { site } from '../config/site'
import { GitHubIcon, Mark, XIcon } from '../components/Icons'
import { Wordmark } from '../components/Wordmark'

// X is the only social channel; GitHub is where the code lives.
const socials = [
  { label: 'X (Twitter)', href: site.socials.twitter, Icon: XIcon },
  { label: 'GitHub', href: site.socials.github, Icon: GitHubIcon },
]

/** A small footer: the name and the socials, then the disclaimer. */
export default function Footer() {
  return (
    <footer id="buy" className="relative bg-ink text-paper">
      {/* pb leaves room for the dock, which floats over the bottom of the page */}
      <div className="mx-auto max-w-[105rem] px-5 pb-28 pt-12 md:px-10 md:pb-32 md:pt-16">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Mark dark className="h-7 w-auto md:h-8" />
            <div>
              <p>
                <Wordmark tone="light" className="h-8 md:h-9" />
              </p>
              <p className="mt-1.5 text-[13px] text-paper/55">Self-learning market making</p>
            </div>
          </div>

          <nav aria-label="Socials" className="flex flex-wrap gap-2">
            {socials.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-[0.9375rem] font-medium ring-1 ring-paper/20 transition-colors duration-300 hover:bg-accent hover:text-ink hover:ring-accent"
              >
                <Icon className="size-4" />
                {label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-wrap items-start justify-between gap-x-10 gap-y-4 border-t border-paper/15 pt-6 text-[13px] text-paper/55">
          <p className="max-w-[80ch] leading-relaxed">
            ${site.ticker} is a crypto token. {site.name}, the agent, trades our own token with our own funds; it is not
            audited and does not promise price appreciation. Nothing on this page is financial advice. Token prices are
            volatile and you can lose everything you put in — only use money you can afford to lose.
          </p>
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
        </div>
      </div>
    </footer>
  )
}
