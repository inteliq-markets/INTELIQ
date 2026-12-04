/**
 * Home page FAQ — edit freely. `a` is plain text; keep answers short and
 * consistent with the docs (src/docs/content.js), which also show them on /docs/faq.
 */
export const faq = [
  {
    q: 'What is INTELIQ?',
    a: 'An autonomous, AI-powered market maker for tokens launched on Montra, on Elysium. It studies liquidity, price movements, buying and selling pressure and its own trades, and uses what it learns to make better decisions over time.',
  },
  {
    q: 'How is it different from a normal market-making bot?',
    a: 'Most bots run one fixed strategy. INTELIQ adapts as market conditions change and learns from every execution. New strategies are tested offline against past markets and only go live once they beat the current one.',
  },
  {
    q: 'Who is it for?',
    a: 'Creators and developers who launched a token on Montra. For now, though, it only works on our own token: that’s where it’s training while we keep improving it.',
  },
  {
    q: 'Can I use it on my own token?',
    a: 'Not yet, but soon. The version for other creators is coming soon; we just need to improve it first, which is why it only works on our token for now. In the meantime, you can watch it work live in the app.',
  },
  {
    q: 'How will it be funded?',
    a: 'On our token, it trades with our own funds. How creators fund it on their tokens comes with the creator version, and you’ll stay in control of your funds.',
  },
  {
    q: 'Will it pump my token’s price?',
    a: 'No. It isn’t designed to push the price up. Its job is to make your token easier to trade: steadier liquidity, tighter spreads, and no chasing when the price runs.',
  },
  {
    q: 'Is the volume real?',
    a: 'Yes. INTELIQ only trades with other traders. It never trades with itself or between wallets it controls, never places orders it doesn’t mean, and never fakes volume.',
  },
  {
    q: 'What happens when the market gets risky?',
    a: 'It widens its margins, trades smaller, or stands down completely — for example when liquidity is pulled or a sandwich attack shows up. Hitting the loss limit pauses it until a person reviews it.',
  },
  {
    q: 'Does the AI control my funds?',
    a: 'No. The AI reads the market and suggests changes. Prices are calculated by tested code, every trade passes hard safety limits, and no model can move funds or sign a transaction on its own.',
  },
  {
    q: 'Is INTELIQ live?',
    a: 'It’s running on our own token now, training and learning from every move, and you can watch it in the app. Live trading on our token comes next, starting small with people watching. The version for other creators follows soon after.',
  },
]
