/**
 * INTELIQ docs — every page, as data. The docs page renders these blocks and
 * the search reads them, so this file is the single place to edit the docs.
 *
 * A page: { slug, group, title, description, blocks }
 * Blocks (all text supports **bold**, `code` and [links](/path or https://…)):
 *   { h2: 'Heading' }            section heading — listed under "On this page"
 *   { h3: 'Sub-heading' }
 *   { p: 'Paragraph' }
 *   { list: ['item', …] }        bullet list
 *   { steps: [{ title, text }] } numbered steps
 *   { hint: 'text', tone, title } tone: 'info' (default) | 'success' | 'warning'
 *   { table: { head: [...], rows: [[...], …] } }
 *   { cards: [{ title, text, to }] }
 *   { code: 'text', lang }
 */
import { faq } from '../data/faq'
import { phases } from '../data/roadmap'

export const DOCS_UPDATED = '2026-12-04'

const PHASE_LABEL = { done: 'Done', now: 'We are here', next: 'Next', soon: 'Coming soon' }

export const groups = ['Getting started', 'How INTELIQ works', 'For creators', 'Safety', 'Developers', 'Resources']

export const pages = [
  /* ----------------------------- Getting started ---------------------------- */
  {
    slug: 'welcome',
    group: 'Getting started',
    title: 'Welcome to INTELIQ',
    description: 'A self-learning intelligence for smarter market making.',
    blocks: [
      {
        p: 'INTELIQ is an autonomous, AI-powered market maker for tokens. It studies liquidity, price movements, buying and selling pressure and its own trades — and uses what it learns to make better decisions over time.',
      },
      {
        p: 'Unlike a market-making bot that runs one fixed strategy, INTELIQ adapts to changing market conditions, learns from every execution, and aims to provide healthier liquidity while managing risk intelligently.',
      },
      { hint: 'It doesn’t just make markets. It learns how to make them better.', tone: 'success' },
      { h2: 'Where to start' },
      {
        cards: [
          { title: 'What is INTELIQ?', text: 'The idea, the goals, and how it differs from a normal bot.', to: '/docs/overview' },
          { title: 'Watch it live', text: 'Every decision, trade and result on our own token, as it happens.', to: '/docs/live-app' },
          { title: 'The decision loop', text: 'Observe, classify, decide, guard, act, learn.', to: '/docs/decision-loop' },
          { title: 'Safety & integrity', text: 'What INTELIQ will never do, and the limits it runs under.', to: '/docs/safety' },
        ],
      },
      { h2: 'Status' },
      {
        hint: 'Right now INTELIQ runs on one token only: our own. It’s training there, learning from every move it makes while we keep improving it, and everything it does is public in the [app](/app). Live trading on our token comes next, starting small with people watching. The version for other creators is coming soon: see [For creators](/docs/creators).',
        title: 'Training on our own token',
      },
      { h2: 'Links' },
      {
        list: [
          '[Open the app](/app) — watch INTELIQ work on our token, live.',
          '[For creators](/docs/creators) — the version for your token, coming soon.',
          '[Watch the live demo](/agent) — the decision loop running against a simulated market.',
          '[Back to the website](/)',
        ],
      },
    ],
  },
  {
    slug: 'overview',
    group: 'Getting started',
    title: 'What is INTELIQ?',
    description: 'An adaptive liquidity agent — not a rule-following trading bot.',
    blocks: [
      { h2: 'Mission' },
      {
        p: 'Build an intelligent liquidity agent that understands each token’s market, adapts as conditions change, and improves its execution over time — always inside strict risk and market-integrity limits.',
      },
      { h2: 'What it aims to do' },
      {
        list: [
          'Keep competitive, risk-aware two-sided liquidity where the market structure supports it.',
          'Take part in real trades with other traders — never generate artificial activity.',
          'Buy and sell with discipline: no chasing prices, no trades with excessive price impact.',
          'Manage inventory and capital exposure as conditions change.',
          'Spot predatory or unusual trading patterns and respond defensively.',
          'Learn from outcomes through measurement, simulation and controlled strategy updates.',
        ],
      },
      { h2: 'How it differs from a normal bot' },
      {
        table: {
          head: ['A typical market-making bot', 'INTELIQ'],
          rows: [
            ['Follows fixed rules', 'Adapts its parameters based on validated evidence'],
            ['Often optimises for trade count', 'Optimises for execution quality and market quality'],
            ['Reacts to price alone', 'Weighs liquidity, flow, inventory, volatility and risk'],
            ['Strategy changes are manual', 'Tests improvements in simulation before they ship'],
          ],
        },
      },
      { h2: 'What it is not' },
      {
        p: 'INTELIQ does not try to push a token’s price up, manufacture volume, or create misleading activity. It decides when to quote, when to trade, when to reduce exposure — and, often, when to do nothing. See [Safety & integrity](/docs/safety).',
      },
    ],
  },
  {
    slug: 'live-app',
    group: 'Getting started',
    title: 'Watch it live',
    description: 'Everything INTELIQ does on our own token, as it happens.',
    blocks: [
      {
        p: 'The [app](/app) shows INTELIQ working on our own token in real time. Nothing in it is sample data: every number comes from the agent as it happens.',
      },
      {
        table: {
          head: ['Tab', 'What it shows'],
          rows: [
            ['Live', 'The pool price and the market state it acts on, Claude’s latest read, the portfolio, and every move it makes, newest first'],
            ['Results', 'Totals, daily profit and loss, how the market moved after its trades, and every trade'],
            ['Learning', 'The strategy in force, how often Claude’s reads were right, every version, and each learning cycle'],
            ['Safety', 'Whether it’s running, the switches that gate live trading, its risk limits, and any market flags in force'],
            ['Market', 'The pool’s recent swaps, everyone’s, with INTELIQ’s own marked'],
          ],
        },
      },
      { hint: 'Most of the time it waits. That’s the point: it only trades when trading beats waiting.', tone: 'success' },
      { p: 'Want to see the decision loop against made-up market conditions instead? Try the [live demo](/agent).' },
    ],
  },

  /* ---------------------------- How INTELIQ works ---------------------------- */
  {
    slug: 'decision-loop',
    group: 'How INTELIQ works',
    title: 'The decision loop',
    description: 'A repeatable observe → decide → act → learn cycle, run again and again.',
    blocks: [
      { p: 'Every minute, INTELIQ goes through the same steps. Watch it on our token in the [app](/app), or the same rules against a simulated market in the [live demo](/agent).' },
      {
        steps: [
          { title: 'Observe', text: 'Read the pool: price, depth, volatility, the last hour’s move, and suspicious trades such as sandwiches, round trips, sudden jumps or liquidity pulls.' },
          { title: 'Classify', text: 'Name the market: calm, trending up, trending down, thin, volatile, manipulated or unknown. Claude reads it too, about every 10 minutes, and the more careful of the two reads wins. See [Market states](/docs/market-states).' },
          { title: 'Decide', text: 'Compare the price with its moving average. Buy only when it is far enough below, sell only when it is far enough above; otherwise wait. See [Execution](/docs/execution).' },
          { title: 'Size', text: 'Size the trade to the pool’s depth, scale it down in riskier markets, and steer the position back toward half in the token.' },
          { title: 'Guard', text: 'Run ten hard risk limits in order. One failure blocks the trade. See [Safety & integrity](/docs/safety).' },
          { title: 'Act', text: 'Send only the trade that passed, then record what actually happened.' },
          { title: 'Learn', text: 'Score every fill by where the price went 5 and 30 minutes later, and feed the day into the learning cycle. See [How it learns](/docs/learning).' },
        ],
      },
      { hint: 'Waiting is a decision too. Most minutes end with INTELIQ doing nothing — because the price had not moved far enough.', tone: 'success' },
    ],
  },
  {
    slug: 'market-states',
    group: 'How INTELIQ works',
    title: 'Market states',
    description: 'How INTELIQ classifies a market, and what changes in each state.',
    blocks: [
      {
        table: {
          head: ['State', 'What INTELIQ sees', 'What it does'],
          rows: [
            ['Calm', 'Orderly two-way trading; no rule fires', 'Trades normally'],
            ['Trending up', 'The price is up 10% or more over the hour', 'Needs a 1.25× larger move, trades at 75% size'],
            ['Trending down', 'The price is down 10% or more over the hour', 'Stops buying; sells only, after a 1.5× larger move, at half size'],
            ['Thin', 'A small probe trade would move the price 1% or more', 'Needs a 1.5× larger move, trades at half size'],
            ['Volatile', 'The price swings 3% or more a minute', 'Needs twice the move, trades at half size'],
            ['Manipulated', 'Wash trading, sandwiches or engineered jumps', 'Stands down: no trades'],
            ['Unknown', 'Too little or stale data to judge', 'Stands down until it can'],
          ],
        },
      },
      { p: 'These are the starting settings (strategy v1.0). The learning cycle can propose new ones; they only take effect after a person approves them.' },
      { h2: 'Two reads, the more careful wins' },
      {
        p: 'Fixed rules classify the market every minute. Claude reads the same data about every 10 minutes and gives its own read. INTELIQ uses whichever of the two is more careful: Claude can tighten the rules, never loosen them.',
      },
      { h2: 'Flags it raises' },
      {
        list: [
          '**Sandwich** — a trade boxed in by the same wallet buying before and selling after. Critical.',
          '**Liquidity change** — liquidity added or pulled sharply with the price unmoved. Critical.',
          '**Round trip** — one wallet buying and selling within moments.',
          '**Price jump** — a sudden jump within a minute.',
          '**Concentration** — one wallet making most of the volume.',
          '**Stale data** — the pool could not be read.',
        ],
      },
      { hint: 'A critical flag stops trading until it expires. Suspicious patterns are treated as risk signals, not proof of bad intent. The response is always to be more careful, never to retaliate.' },
    ],
  },
  {
    slug: 'execution',
    group: 'How INTELIQ works',
    title: 'Execution',
    description: 'How a trade is priced before it happens — and why most aren’t made.',
    blocks: [
      {
        p: 'The pools INTELIQ trades in are automated market makers (AMMs): a trade moves the price along the pool’s curve. INTELIQ accounts for that directly — it never assumes order-book behaviour.',
      },
      { h2: 'When it trades' },
      {
        p: 'INTELIQ keeps a moving average of the price (half-life 30 minutes). Around it sits a no-trade band: its edge (0.5%) plus the pool’s fee both ways, times the market state’s multiplier. It buys only when the price is below the band and sells only when it is above it. Inside the band, it waits.',
      },
      { h2: 'How much it trades' },
      {
        list: [
          '**Depth** — each trade is sized so it moves the price about 0.7%, before the state’s size multiplier.',
          '**State** — riskier markets trade at half or three-quarter size.',
          '**Position** — it steers back toward half its funds in the token: bigger buys when it holds too little, bigger sells when it holds too much.',
          '**Cap** — never more than 10% of its funds in one trade, and never more than 1% price impact.',
        ],
      },
      { h2: 'The outcomes' },
      {
        table: {
          head: ['Outcome', 'When'],
          rows: [
            ['Trade', 'The price is past the band and every risk limit passes'],
            ['Wait', 'The price is inside the band, or that side is off in this state (no buying in a downtrend)'],
            ['Blocked', 'A risk limit failed — too big, too much impact, too soon after the last trade, and so on'],
            ['Stand down', 'The market is manipulated or unknown, or a critical flag is up'],
          ],
        },
      },
      { p: 'Try it on example pools in the Execution section of the [home page](/).' },
    ],
  },
  {
    slug: 'learning',
    group: 'How INTELIQ works',
    title: 'How it learns',
    description: 'Controlled, evidence-based improvement — never self-modifying code.',
    blocks: [
      { h2: 'The learning process' },
      {
        list: [
          'Log every decision — trades, waits and blocks — with the market state and the reason.',
          'Score every fill by where the price went 5 and 30 minutes later, from INTELIQ’s side.',
          'Once a day, Claude diagnoses the results and a search proposes better settings.',
          'Each candidate is replayed on days it has not seen, then runs on paper beside the active strategy.',
          'A person approves before anything changes. A new strategy starts on probation and is rolled back if it does worse.',
        ],
      },
      { hint: 'INTELIQ never modifies its own production code and never loosens its own safety limits.', tone: 'warning' },
      { h2: 'The role of AI' },
      {
        table: {
          head: ['AI helps with', 'AI has no say in'],
          rows: [
            ['Interpreting complex market context', 'Pricing trades — that is exact, tested code'],
            ['Explaining unusual activity', 'Signing transactions or moving funds'],
            ['Suggesting strategy changes to test offline', 'The final call on risk'],
          ],
        },
      },
    ],
  },
  {
    slug: 'architecture',
    group: 'How INTELIQ works',
    title: 'Architecture',
    description: 'Observation, intelligence, execution and safety are kept separate.',
    blocks: [
      { p: 'No single model has unrestricted control over funds or transaction signing.' },
      {
        table: {
          head: ['Layer', 'Responsibilities'],
          rows: [
            ['Market data', 'Blockchain events, pool state, swaps, liquidity, wallet and transaction data'],
            ['Intelligence', 'Context interpretation, market classification, anomaly explanations, strategy suggestions'],
            ['Learning', 'Features, outcome analysis, model training, offline evaluation, strategy comparison'],
            ['Market-making engine', 'Moving average, no-trade band, inventory target, depth-based sizing, scheduling'],
            ['Risk and safety', 'Hard limits, trade validation, exposure controls, circuit breakers, signing permissions'],
            ['On-chain execution', 'Read chain state, simulate transactions, submit approved ones, reconcile results'],
            ['Monitoring and audit', 'Results, inventory, execution quality, system health, decision logs, alerts'],
          ],
        },
      },
    ],
  },

  /* ------------------------------- For creators ------------------------------ */
  {
    slug: 'creators',
    group: 'For creators',
    title: 'INTELIQ for your token',
    description: 'Coming soon: a version for other creators and developers.',
    blocks: [
      {
        hint: 'For now INTELIQ only works on our own token. The version for other creators is coming soon: we just need to improve it first.',
        title: 'Coming soon',
      },
      { h2: 'Why only our token for now' },
      {
        p: 'INTELIQ learns from every move it makes. Training it on our own token, with our own funds, lets us improve it and prove it in public before anyone trusts it with theirs. You can watch that happen in the [app](/app).',
      },
      { h2: 'Roadmap' },
      {
        table: {
          head: ['Phase', 'What it means', 'Status'],
          rows: phases.map((phase) => [`**${phase.n} · ${phase.title}**`, phase.body, PHASE_LABEL[phase.status] ?? '']),
        },
      },
      { h2: 'What to expect' },
      { p: 'The details come with the creator version. What won’t change:' },
      {
        list: [
          'You’ll stay in control of your funds.',
          'It runs under the same hard safety limits as on our token. See [Safety & integrity](/docs/safety).',
          'It will never fake volume or try to push your token’s price.',
        ],
      },
      { p: 'Questions in the meantime? See the [FAQ](/docs/faq).' },
    ],
  },

  /* ---------------------------------- Safety --------------------------------- */
  {
    slug: 'safety',
    group: 'Safety',
    title: 'Safety & integrity',
    description: 'Rules it can’t break — part of how INTELIQ is built, not settings.',
    blocks: [
      { h2: 'What INTELIQ will never do' },
      {
        list: [
          '**No wash trading** — never trades between wallets it controls to inflate volume.',
          '**No self-trading** — never on both sides of the same trade.',
          '**No spoofing** — never places an order it doesn’t mean, to mislead other traders.',
          '**No price pushing** — its job is easier trading, not a higher chart.',
          '**No chasing** — won’t buy into a run-up just because the price is moving.',
          '**No single point of control** — no model can move funds or sign a transaction on its own.',
        ],
      },
      { h2: 'Limits on every trade' },
      {
        table: {
          head: ['Check', 'What it does'],
          rows: [
            ['Trade size', 'At most 10% of the funds in one trade'],
            ['Price impact', 'One trade may move the price at most 1%'],
            ['Hourly price move', 'Its own trades may move the price at most 3% in an hour'],
            ['Volume share', 'At most 40% of the pool’s volume in an hour'],
            ['Net buying', 'At most 40% of the funds net-bought in 24 hours'],
            ['Buy–sell gap', 'At least 5 minutes between a buy and a sell — no round trips'],
            ['Trade gap', 'At least a minute between any two trades'],
            ['Trades per hour', 'At most 20'],
            ['Daily loss', 'A 5% loss in a day pauses trading until 00:00 UTC'],
            ['Drawdown', '15% down from its peak stops it until a person resumes it'],
          ],
        },
      },
      { p: 'One failed check blocks the action. You can watch the checks run in the [live demo](/agent).' },
      { h2: 'Circuit breakers' },
      {
        p: 'INTELIQ stands down when the market reads as manipulated or unknown, or while a critical flag (a sandwich, a liquidity pull) is up — and resumes only once conditions are back to normal. Limits can be made stricter, never looser than their ceilings.',
      },
      { h2: 'People stay in control' },
      {
        list: [
          'An operator can pause INTELIQ at any time; human override and emergency pause exist at every level.',
          'A loss past the limit stops it until a person reviews it.',
          'Funds set aside for a token are used to trade that token’s market, nothing else.',
          'Keys are isolated, and every decision is kept in an audit log and shown in the [app](/app).',
          'When the creator version comes, you’ll stay in control of your own funds.',
        ],
      },
    ],
  },
  {
    slug: 'risks',
    group: 'Safety',
    title: 'Risks & disclaimers',
    description: 'Please read before trading any token or relying on INTELIQ.',
    blocks: [
      {
        hint: 'Nothing in these docs or on the website is financial advice. Token prices are volatile and you can lose everything you put in — only use money you can afford to lose.',
        tone: 'warning',
        title: 'Important',
      },
      { h2: 'Market risk' },
      { p: 'Token markets can move fast and lose liquidity suddenly. INTELIQ manages risk; it cannot remove it. Funds can lose value even when every rule is followed.' },
      { h2: 'Development status' },
      {
        p: 'INTELIQ is in development and not yet audited. It’s training on our own token now; live trading on our token comes next, starting small, and the version for other creators after that. Chain and launchpad integrations, contract behaviour and limits are confirmed as each stage goes live.',
      },
      { h2: 'No promise of returns' },
      { p: 'INTELIQ aims for better execution and market quality. It does not promise price appreciation, volume targets or profit.' },
    ],
  },

  /* -------------------------------- Developers ------------------------------- */
  {
    slug: 'api',
    group: 'Developers',
    title: 'The live API',
    description: 'The public, read-only API behind the app.',
    blocks: [
      {
        p: 'The [app](/app) reads INTELIQ’s own API. It’s public and read-only: nothing in it can change the agent or touch its funds. Set `VITE_LIVE_API_URL` to its base URL. The full list of routes is `docs/API.md` in the [repository](https://github.com/inteliq-markets/INTELIQ).',
      },
      { h2: 'How the app stays live' },
      {
        list: [
          'One **snapshot** over REST when the page opens: status, market, Claude’s latest read, recent decisions, trades and flags, and the portfolio.',
          'Then one **stream** on `/api/stream` (Server-Sent Events): a `tick` about every 5 s, and each decision, trade, read, flag and learning cycle as it happens.',
          'If the stream can’t be held, it **polls** every 10 s and tries the stream again a minute later.',
        ],
      },
      { h2: 'Main routes' },
      {
        table: {
          head: ['Route', 'What it returns'],
          rows: [
            ['`GET /api/status`', 'Whether it’s running, the mode, and the live-trading switches'],
            ['`GET /api/market`', 'The pool price, the market state and the trading band'],
            ['`GET /api/intel/latest`', 'Claude’s latest read of the market'],
            ['`GET /api/decisions`, `GET /api/trades`', 'Every decision and every trade, newest first'],
            ['`GET /api/pnl`, `GET /api/performance`', 'The portfolio, results and execution quality'],
            ['`GET /api/strategy`, `GET /api/learning`', 'The strategy in force and the learning cycles'],
            ['`GET /api/limits`, `GET /api/anomalies`', 'The risk limits and the market flags'],
          ],
        },
      },
    ],
  },
  {
    slug: 'configuration',
    group: 'Developers',
    title: 'Configuration',
    description: 'Every setting is an environment variable — no code changes to go live.',
    blocks: [
      { p: 'Set these in a local `.env`, or in Netlify → Site settings → Environment variables, then redeploy.' },
      {
        table: {
          head: ['Variable', 'What it does'],
          rows: [
            ['`VITE_LIVE_API_URL`', 'The live agent’s API, which feeds the app. Empty: the app says the agent isn’t connected'],
            ['`VITE_API_URL`', 'The site API, for the volume figure on the overview. Empty: it says live data isn’t connected yet'],
            ['`VITE_CONTRACT_ADDRESS`, `VITE_TICKER`', 'The token’s contract address and ticker'],
            ['`VITE_TWITTER_URL`, `VITE_GITHUB_URL`', 'The X profile and the GitHub link'],
          ],
        },
      },
      { h2: 'Hosting' },
      {
        p: 'Build with `npm run build` and serve the `dist/` folder, with every path falling back to `index.html` (the included `netlify.toml` does both).',
      },
      { code: 'npm install\nnpm run dev      # http://localhost:5173\nnpm test         # unit tests\nnpm run build    # output in dist/', lang: 'bash' },
    ],
  },

  /* -------------------------------- Resources -------------------------------- */
  {
    slug: 'faq',
    group: 'Resources',
    title: 'FAQ',
    description: 'Short answers to the questions people ask most.',
    blocks: faq.flatMap((item) => [{ h3: item.q }, { p: item.a }]),
  },
  {
    slug: 'metrics',
    group: 'Resources',
    title: 'Performance metrics',
    description: 'INTELIQ is measured on useful liquidity and risk — not price or raw volume.',
    blocks: [
      {
        table: {
          head: ['Metric', 'What it measures'],
          rows: [
            ['Quoted / effective spread', 'The cost of trading against the available liquidity'],
            ['Depth and price impact', 'Liquidity available, and how far a given trade moves the price'],
            ['Execution shortfall', 'Decision-time price versus the price actually achieved'],
            ['Adverse selection', 'Whether fills are followed by unfavourable price moves'],
            ['Inventory exposure', 'Concentration and risk of accumulated token holdings'],
            ['Realised and unrealised result', 'Financial performance after fees and execution costs'],
            ['Organic external activity', 'Real participation by other traders — never self-generated volume'],
          ],
        },
      },
    ],
  },
  {
    slug: 'glossary',
    group: 'Resources',
    title: 'Glossary',
    description: 'The terms used across INTELIQ, in plain words.',
    blocks: [
      {
        table: {
          head: ['Term', 'Meaning'],
          rows: [
            ['AMM', 'Automated market maker: a pool that prices trades with a formula instead of an order book'],
            ['Bonding curve', 'How a launchpad prices a new token before it graduates to a pool'],
            ['Spread', 'The gap between buying and selling prices'],
            ['Price impact', 'How far a trade moves the pool’s price'],
            ['Slippage', 'The difference between the expected and the actual price of a trade'],
            ['Inventory', 'How much of the funds currently sits in the token'],
            ['Adverse selection', 'Trading against someone who knows more — and losing on it'],
            ['Markout', 'How the price moved after a fill, from INTELIQ’s side'],
            ['MEV', 'Value extracted by reordering transactions, e.g. front-running'],
            ['Sandwich', 'Buying just before and selling just after someone else’s trade'],
            ['Wash trading', 'Trading with yourself to fake volume — something INTELIQ never does'],
            ['Circuit breaker', 'An automatic stop when conditions become unsafe'],
          ],
        },
      },
    ],
  },
]

export const pageBySlug = Object.fromEntries(pages.map((p) => [p.slug, p]))

/** URL-safe id for a heading. */
export const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[`*’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
