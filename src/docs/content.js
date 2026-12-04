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

export const DOCS_UPDATED = '2026-12-02'

export const groups = ['Getting started', 'How INTELIQ works', 'For creators', 'Safety', 'Developers', 'Resources']

export const pages = [
  /* ----------------------------- Getting started ---------------------------- */
  {
    slug: 'welcome',
    group: 'Getting started',
    title: 'Welcome to INTELIQ',
    description: 'A self-learning intelligence for smarter market making — on Montra, on Elysium.',
    blocks: [
      {
        p: 'INTELIQ is an autonomous, AI-powered market maker for tokens launched on **Montra**, on the **Elysium** chain. It studies liquidity, price movements, buying and selling pressure and its own trades — and uses what it learns to make better decisions over time.',
      },
      {
        p: 'Unlike a market-making bot that runs one fixed strategy, INTELIQ adapts to changing market conditions, learns from every execution, and aims to provide healthier liquidity while managing risk intelligently.',
      },
      { hint: 'It doesn’t just make markets. It learns how to make them better.', tone: 'success' },
      { h2: 'Where to start' },
      {
        cards: [
          { title: 'What is INTELIQ?', text: 'The idea, the goals, and how it differs from a normal bot.', to: '/docs/overview' },
          { title: 'Quick start for creators', text: 'Connect your wallet, pick your token, fund it.', to: '/docs/quick-start' },
          { title: 'The decision loop', text: 'Observe, classify, decide, guard, act, learn.', to: '/docs/decision-loop' },
          { title: 'Safety & integrity', text: 'What INTELIQ will never do, and the limits it runs under.', to: '/docs/safety' },
        ],
      },
      { h2: 'Status' },
      {
        hint: 'INTELIQ is in development and goes live in stages, with real funds last — starting small, with people watching. Until then the creator app runs in demo mode with sample data.',
        tone: 'warning',
        title: 'Not live yet',
      },
      { h2: 'Links' },
      {
        list: [
          '[Open the app](/app) — set up and manage INTELIQ for your token.',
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
    description: 'An adaptive liquidity agent for low-cap tokens — not a rule-following trading bot.',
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
    slug: 'quick-start',
    group: 'Getting started',
    title: 'Quick start for creators',
    description: 'From launched token to a running market maker in three steps.',
    blocks: [
      { hint: 'You need a token launched on Montra that already trades in a liquidity pool. Tokens still on the bonding curve show as “Not ready yet”.' },
      {
        steps: [
          {
            title: 'Connect your wallet',
            text: 'Open the [app](/app) and connect the wallet you launched with. Signing in is a free signature — no transaction, no fee.',
          },
          {
            title: 'Pick your token',
            text: 'INTELIQ finds every token that wallet launched on Montra. Choose the one you want to set up.',
          },
          {
            title: 'Fund INTELIQ',
            text: 'Add funds, switch on creator fees, or both. INTELIQ starts on its own once it has something to work with — and it starts carefully.',
          },
        ],
      },
      { h2: 'What happens next' },
      {
        list: [
          'Your dashboard shows the balance, volume provided, trades and result.',
          'The price chart marks every buy and sell INTELIQ makes.',
          'The activity feed lists every decision — including when it chose to wait.',
          'You can add or remove funds, change the trading style, or pause at any time.',
        ],
      },
      { p: 'More detail: [Funding](/docs/funding), [Trading styles](/docs/trading-styles), [Your dashboard](/docs/dashboard).' },
    ],
  },

  /* ---------------------------- How INTELIQ works ---------------------------- */
  {
    slug: 'decision-loop',
    group: 'How INTELIQ works',
    title: 'The decision loop',
    description: 'A repeatable observe → decide → act → learn cycle, run again and again.',
    blocks: [
      { p: 'Every cycle, INTELIQ goes through the same steps. You can watch it happen in the [live demo](/agent).' },
      {
        steps: [
          { title: 'Observe', text: 'Read the pool and update the token’s market state: price, reserves, depth, fees, flow and volatility.' },
          { title: 'Classify', text: 'Name the environment: normal, trending, volatile, illiquid, abnormal or unsafe. See [Market states](/docs/market-states).' },
          { title: 'Generate options', text: 'Candidate actions: quote, adjust, buy, sell, reduce exposure — or wait.' },
          { title: 'Estimate', text: 'Price each option for execution quality, inventory impact and downside risk. See [Execution](/docs/execution).' },
          { title: 'Guard', text: 'Apply hard risk and market-integrity checks. One failure blocks the action.' },
          { title: 'Act', text: 'Simulate the transaction first, then submit only what was approved.' },
          { title: 'Reconcile', text: 'Record what actually happened: the fill, the real costs, the outcome.' },
          { title: 'Learn', text: 'Score the decision and feed it into offline learning. See [How it learns](/docs/learning).' },
        ],
      },
      { hint: 'Waiting is a decision too. Most cycles end with INTELIQ doing nothing — because nothing beat waiting.', tone: 'success' },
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
            ['Normal', 'Two-sided flow, steady volatility, healthy depth', 'Tight quotes, normal size'],
            ['Trending', 'Buyers or sellers clearly dominate', 'Smaller size, no chasing the move'],
            ['Volatile', 'Large, fast price swings', 'Wider margins, smaller trades, more waiting'],
            ['Illiquid', 'Shallow pool — small trades move the price', 'Size capped hard'],
            ['Abnormal', 'Suspicious patterns, e.g. sandwich-shaped trades', 'Conservative: wider margins or stand down'],
            ['Unsafe', 'Liquidity pulled, broken data or similar', 'Circuit breaker: no new actions'],
          ],
        },
      },
      { h2: 'Signals it watches' },
      {
        list: [
          '**Depth** — how much the pool can absorb before the price moves.',
          '**Volatility** — how hard the price has been swinging.',
          '**Flow** — the balance of buying and selling.',
          '**Liquidity change** — whether liquidity was added or pulled recently.',
          '**Wallet concentration and patterns** — unusual concentration, rapid buy-then-sell, possible sandwiches.',
        ],
      },
      { hint: 'Suspicious patterns are treated as risk signals, not proof of bad intent. The response is always to be more careful, never to retaliate.' },
    ],
  },
  {
    slug: 'execution',
    group: 'How INTELIQ works',
    title: 'Execution',
    description: 'How a trade is priced before it happens — and why most aren’t made.',
    blocks: [
      {
        p: 'Montra pools are automated market makers (AMMs): a trade moves the price along the pool’s curve. INTELIQ accounts for that directly — it never assumes order-book behaviour.',
      },
      { h2: 'What it estimates' },
      {
        list: [
          '**Swap fee** — the pool’s fee on the trade.',
          '**Price impact** — how far the trade pushes the price along the curve.',
          '**MEV exposure** — the cost of being sandwiched; a buffer is added when sandwich risk is flagged.',
          '**Adverse selection** — whether trading now is likely to be on the wrong side of informed flow.',
        ],
      },
      { h2: 'The four outcomes' },
      {
        table: {
          head: ['Outcome', 'When'],
          rows: [
            ['Execute', 'The total estimated cost is inside the limit for the current market state'],
            ['Split', 'One fill would cost too much; smaller fills spaced out keep each one inside the limit'],
            ['Wait', 'The cost is over the ceiling — wait for depth, or trade smaller'],
            ['Stand down', 'The market is unsafe; the circuit breaker holds every action'],
          ],
        },
      },
      { p: 'Riskier market states get tighter limits. Try it in the Execution section of the [home page](/).' },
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
          'Keep a history of market states, decisions, fills, fees, slippage, inventory and what the price did next.',
          'Score decisions on execution quality, realised results, inventory risk, adverse selection and market quality.',
          'Train candidate models or strategies offline, and test them with simulation and historical replay.',
          'Compare every candidate against a stable baseline, including stress scenarios: thin liquidity, sudden selling, abnormal activity.',
          'Promote a new strategy only when it passes defined performance and risk thresholds — and keep the ability to roll back.',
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
            ['Market-making engine', 'Quote calculation, spread control, inventory targets, order sizing, scheduling'],
            ['Risk and safety', 'Hard limits, trade validation, exposure controls, circuit breakers, signing permissions'],
            ['Elysium execution', 'Read chain state, simulate transactions, submit approved ones, reconcile results'],
            ['Monitoring and audit', 'Results, inventory, execution quality, system health, decision logs, alerts'],
          ],
        },
      },
    ],
  },

  /* ------------------------------- For creators ------------------------------ */
  {
    slug: 'funding',
    group: 'For creators',
    title: 'Funding',
    description: 'Deposits, withdrawals and creator fees — you decide, and you can change your mind.',
    blocks: [
      { h2: 'Add funds' },
      {
        p: 'From the **Funds** card on your dashboard, pick an asset — Elysium’s native coin or your own token — enter an amount and confirm in your wallet. INTELIQ starts once it has funds.',
      },
      { h2: 'Remove funds' },
      { p: 'Switch the Funds card to **Remove**, choose how much, and confirm. You can remove up to what INTELIQ holds for that token, at any time.' },
      { h2: 'Creator fees' },
      {
        p: 'Switch on **Creator fees** to send a share of your Montra creator fees to INTELIQ automatically — 25%, 50%, 75% or 100% of each payout. The rest stays with you. It tops INTELIQ up as your token trades.',
      },
      { hint: 'You can combine both: a starting deposit plus a share of creator fees.' },
      { h2: 'Every change is confirmed in your wallet' },
      {
        p: 'Deposits and withdrawals are transactions you approve in your wallet; turning creator fees on or off is a signature. The app shows each step: getting it ready → confirm in your wallet → waiting for the network → done.',
      },
    ],
  },
  {
    slug: 'trading-styles',
    group: 'For creators',
    title: 'Trading styles',
    description: 'Choose how actively INTELIQ trades your token. Safety limits never change.',
    blocks: [
      {
        table: {
          head: ['Style', 'Behaviour', 'Best for'],
          rows: [
            ['Careful (default)', 'Small trades, wide margins, waits a lot', 'New or thin pools'],
            ['Balanced', 'A steadier presence', 'Pools with some depth'],
            ['Active', 'Trades more often with tighter margins', 'Deeper pools with more funds'],
          ],
        },
      },
      { hint: 'Changing style is instant and free. Every style runs under the same safety limits.', tone: 'success' },
    ],
  },
  {
    slug: 'dashboard',
    group: 'For creators',
    title: 'Your dashboard',
    description: 'Everything INTELIQ does for your token, on one screen.',
    blocks: [
      { h2: 'Totals' },
      { p: '**Balance** (what INTELIQ holds for your token), **Volume provided**, **Trades**, and **Result** since it started.' },
      { h2: 'Chart' },
      {
        p: 'Switch between your token’s **price** — with ▲ where INTELIQ bought and ▼ where it sold — and INTELIQ’s **balance** over 24 hours, 7 days or 30 days. Hover to read exact values, or view it as a table.',
      },
      { h2: 'Activity' },
      { p: 'Every action, newest first: trades, deposits, withdrawals, creator-fee payouts, settings changes — and the cycles where it chose to wait.' },
      { h2: 'Status' },
      {
        table: {
          head: ['Status', 'Meaning'],
          rows: [
            ['Not funded yet', 'No funds and no creator fees yet'],
            ['Running', 'Trading for your token'],
            ['Paused', 'Paused by you or by the system — the reason is shown'],
            ['Stopped', 'Halted by a safety limit and waiting for review'],
          ],
        },
      },
      { p: 'Use **Pause** / **Resume** at the top of the dashboard at any time.' },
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
            ['Exposure limit', 'Caps how much of the funds can sit in your token at once'],
            ['Loss limit', 'A drawdown past the limit pauses INTELIQ until a person reviews it'],
            ['Slippage limit', 'Refuses trades that would cost too much in fees and price impact'],
            ['Integrity check', 'Every trade has an outside counterparty — no self-trades, no layering'],
            ['Simulated first', 'Each transaction is dry-run against the live pool before signing'],
            ['MEV protection', 'Sandwich-shaped activity is flagged; protected routes are used where available'],
          ],
        },
      },
      { p: 'One failed check blocks the action. You can watch the checks run in the [live demo](/agent).' },
      { h2: 'Circuit breakers' },
      {
        p: 'INTELIQ stands down on abnormal volatility, liquidity being pulled, network or data failures, or low model confidence — and resumes only once conditions are back to normal.',
      },
      { h2: 'Your control' },
      {
        list: [
          'You choose how much goes in — deposits, creator fees, or both.',
          'Remove funds whenever you want.',
          'Funds set aside for a token are used to trade that token’s market — nothing else.',
          'Pause in one tap; human override and emergency pause exist at every level.',
          'Keys are isolated, and every decision is kept in an audit log.',
        ],
      },
    ],
  },
  {
    slug: 'risks',
    group: 'Safety',
    title: 'Risks & disclaimers',
    description: 'Please read before funding INTELIQ or trading any token.',
    blocks: [
      {
        hint: 'Nothing in these docs or on the website is financial advice. Token prices are volatile and you can lose everything you put in — only use money you can afford to lose.',
        tone: 'warning',
        title: 'Important',
      },
      { h2: 'Market risk' },
      { p: 'Low-cap tokens can move fast and lose liquidity suddenly. INTELIQ manages risk; it cannot remove it. Funds can lose value even when every rule is followed.' },
      { h2: 'Development status' },
      {
        p: 'INTELIQ is a product in development, not a deployed or audited system. Integrations with Elysium and Montra, contract behaviour and limits are confirmed as each stage goes live.',
      },
      { h2: 'No promise of returns' },
      { p: 'INTELIQ aims for better execution and market quality. It does not promise price appreciation, volume targets or profit.' },
    ],
  },

  /* -------------------------------- Developers ------------------------------- */
  {
    slug: 'api',
    group: 'Developers',
    title: 'Backend API',
    description: 'What the website and creator app expect from the INTELIQ backend.',
    blocks: [
      {
        p: 'All data goes through one client. Set `VITE_API_URL` and the site talks to your backend; leave it empty and it runs in demo mode with a browser-only mock that follows the same contract. The full contract is `docs/API.md` in the repository.',
      },
      { h2: 'Conventions' },
      {
        list: [
          'JSON in and out; `Authorization: Bearer <token>` on creator endpoints.',
          'Token amounts are **decimal strings in whole units**; USD values are numbers; times are ISO 8601.',
          'Errors: `{ "error": { "code": "…", "message": "…" } }` — the message is shown to the creator as-is.',
        ],
      },
      { h2: 'Endpoints' },
      {
        table: {
          head: ['Method & path', 'Purpose'],
          rows: [
            ['`GET /stats`', 'Total volume INTELIQ has provided (home page)'],
            ['`POST /auth/nonce`, `POST /auth/verify`', 'Sign in with a wallet signature'],
            ['`GET /creator/tokens`', 'Tokens the signed-in wallet launched on Montra'],
            ['`GET /agents/:token`', 'Everything the dashboard shows'],
            ['`GET /agents/:token/activity`', 'The activity feed'],
            ['`GET /agents/:token/chart?range=`', 'Price, balance and trades for 24h / 7d / 30d'],
            ['`POST /agents/:token/deposits` · `/withdrawals`', 'Prepare a deposit or withdrawal'],
            ['`PUT /agents/:token/creator-fees` · `/style`', 'Creator-fee share, trading style'],
            ['`POST /agents/:token/pause` · `/resume`', 'Pause or resume'],
            ['`POST /actions/:id/confirm`, `GET /actions/:id`', 'Confirm a wallet step and poll until done'],
          ],
        },
      },
      { h2: 'The action flow' },
      {
        p: 'Every change returns `{ action, agent }`. An action of kind `none` is already done; `transaction` is sent by the wallet; `signature` is signed by the wallet. The site then confirms it and polls until it is `confirmed` or `failed`. A confirmed result may include `next` for multi-step flows such as approve-then-deposit.',
      },
      {
        code: `// a deposit that needs the wallet
{
  "action": {
    "id": "act_9f2c",
    "kind": "transaction",
    "summary": "Add 10 ELY to INTELIQ",
    "tx": { "to": "0x91c4…", "data": "0x…", "value": "0x8ac7230489e80000", "chainId": 1234 }
  },
  "agent": { "...": "current state" }
}`,
        lang: 'json',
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
            ['`VITE_API_URL`', 'The backend. Empty = demo mode'],
            ['`VITE_CONTRACT_ADDRESS`, `VITE_TICKER`', 'The token’s contract address and ticker'],
            ['`VITE_LAUNCHPAD_URL`', 'Montra launchpad link, shown to creators with no token yet'],
            ['`VITE_TWITTER_URL`, `VITE_GITHUB_URL`', 'The X profile and the GitHub link'],
            ['`VITE_CHAIN_ID`, `VITE_CHAIN_NAME`, `VITE_RPC_URL`, `VITE_EXPLORER_URL`', 'The Elysium network for the wallet'],
            ['`VITE_NATIVE_NAME`, `VITE_NATIVE_SYMBOL`, `VITE_NATIVE_DECIMALS`', 'Elysium’s native coin'],
          ],
        },
      },
      { h2: 'Hosting' },
      {
        p: 'Build with `npm run build` and serve the `dist/` folder, with every path falling back to `index.html` (the included `netlify.toml` does both).',
      },
      { code: 'npm install\nnpm run dev      # http://localhost:5173\nnpm run build    # output in dist/', lang: 'bash' },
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
            ['Bonding curve', 'How Montra prices a new token before it graduates to a pool'],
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
