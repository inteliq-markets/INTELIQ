/**
 * Home page FAQ — edit freely. `a` is plain text; keep answers short and
 * consistent with the docs (src/docs/content.js), which also show them on /docs/faq.
 */
export const faq = [
  {
    q: 'What is INTELIQ?',
    a: 'An autonomous, AI-powered market maker for tokens. It studies liquidity, price movements, buying and selling pressure and its own trades, and uses what it learns to make better decisions over time.',
  },
  {
    q: 'Is INTELIQ live?',
    a: 'Yes. It’s trading our own token now, with our own funds, and every move it makes shows up in the app as it happens. The version for other creators comes later.',
  },
  {
    q: 'What can I see in the app?',
    a: 'Everything the agent does. Live shows the price, the band it trades around, the market state, Claude’s read and every decision. Results has the daily profit or loss and what blocked trades. Learning shows the strategy in force and how it changes. Safety lists the risk limits and market flags. Market shows every swap in the pool.',
  },
  {
    q: 'Why does it wait so often?',
    a: 'It only trades when the price has moved far enough from its moving average to be worth it: past its edge plus the pool’s fee both ways. Riskier markets need a bigger move. Inside that band, waiting is the decision, and the app shows the reason for every one.',
  },
  {
    q: 'What does Claude do?',
    a: 'Claude reads the market about every 10 minutes and gives its own view of it, which you can see in the app. The agent uses whichever read is more careful: Claude can tighten the rules, never loosen them. The Learning tab keeps Claude’s track record.',
  },
  {
    q: 'What happens when the market gets risky?',
    a: 'It waits for bigger moves and trades smaller. If the market looks manipulated or the data is unclear, it stands down completely. Losing 5% in a day pauses it until the next day, and 15% from its peak stops it until a person resumes it. You can watch all of this in the app’s Safety tab.',
  },
  {
    q: 'How does it get better over time?',
    a: 'Every fill is scored by where the price went next. Once a day it proposes better settings and tests them on past days and on paper. Nothing changes until a person approves it, and a new strategy is rolled back if it does worse. The Learning tab shows each version.',
  },
  {
    q: 'How is it different from a normal market-making bot?',
    a: 'Most bots run one fixed strategy. INTELIQ reads the market every minute, changes how it trades as conditions change, and learns from every execution — in the open, where anyone can check it in the app.',
  },
  {
    q: 'Will it pump my token’s price?',
    a: 'No. It isn’t designed to push the price up. It buys only when the price is below its average and sells when it is above, which steadies the market instead of chasing it.',
  },
  {
    q: 'Does the AI control the funds?',
    a: 'No. Trades are decided by fixed, tested rules, and every one has to pass hard risk limits first. Claude can only make the agent more careful; it can’t move funds or sign a transaction.',
  },
  {
    q: 'Can I use it on my own token?',
    a: 'Not yet. It only works on our token for now, while it trains and we keep improving it. The version for other creators is coming soon, and you’ll stay in control of your own funds.',
  },
]
