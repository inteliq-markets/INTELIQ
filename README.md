<p align="center">
  <img src="public/favicon.svg" width="72" height="72" alt="INTELIQ logo" />
</p>

<h1 align="center">INTELIQ</h1>

<p align="center">
  A self-learning intelligence for smarter market making, on <b>Montra</b> (Elysium).
</p>

---

INTELIQ is an autonomous, AI-powered market maker. It studies liquidity, price moves, buying and selling pressure and its own trades, and uses what it learns to make better decisions over time.

Right now it runs on one token only, **our own**, where it is training and learning from every move it makes. A version for other creators and developers on Montra is coming soon.

This repository is the website: the overview, the live app that shows the agent as it works, an interactive demo, and the docs.

## What's in it

| Path | Page | What it is |
| --- | --- | --- |
| `/` | `src/pages/Home.jsx` | The overview: thesis, stats, how it works, execution, roadmap, FAQ |
| `/app` | `src/pages/InteliqApp.jsx` | **The live app**: the agent's market, Claude's reads, every decision and trade, results, learning and safety limits, as they happen |
| `/agent` | `src/pages/Agent.jsx` | Interactive demo: the decision loop running against a simulated market |
| `/docs` | `src/pages/Docs.jsx` | The docs, with search (`/` or Ctrl/⌘ + K). Content lives in `src/docs/content.js` |

Built with Vite, React 19 and Tailwind CSS v4, animated with Motion, with Lenis for smooth scrolling. Routing is a small in-house router (`src/lib/router.jsx`).

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests (Node's built-in test runner)
npm run build    # production build in dist/
```

## Configuration

Everything is set through environment variables, so going live needs no code changes. Copy `.env.example` to `.env` for local development, or set the same names on your host.

| Variable | What it does |
| --- | --- |
| `VITE_LIVE_API_URL` | Base URL of the live agent's API, e.g. `https://api.inteliqmarkets.com`. Feeds `/app`. Empty: the app says the agent isn't connected. |
| `VITE_API_URL` | Base URL of the site API (the overview's volume figure). Empty: the stats section says live data isn't connected yet. |
| `VITE_CONTRACT_ADDRESS` | The token's contract address. Empty shows "Coming soon". |
| `VITE_TWITTER_URL`, `VITE_GITHUB_URL` | Links in the footer, the docs and the app. |

The full list, with comments, is in [`.env.example`](.env.example).

## Project layout

| What | Where |
| --- | --- |
| Live app: tabs, panels and their wording | `src/app/` (`tabs/`, `ui.jsx`, `lib/`) |
| Live agent API client (REST + live stream, with polling fallback) | `src/api/live.js` |
| Overview sections | `src/sections/` |
| FAQ and roadmap text | `src/data/faq.js`, `src/data/roadmap.js` |
| Docs pages | `src/docs/content.js` |
| Demo simulation | `src/sim/agentSim.js`, `src/sections/agent/` |
| Name, links and network settings | `src/config/site.js` |
| Colours and fonts | `src/index.css` (`@theme`) |

## Deploying

`netlify.toml` builds the site (`npm run build`, publish `dist`) and sends every path to `index.html`, so `/app`, `/docs` and the other pages work on a direct visit or refresh. Any other host needs the same: serve the built `dist/` folder, with a single-page-app fallback to `index.html`.

## The agent

The agent itself (strategy, learning loop and risk engine) is **closed source**: it trades real funds, and keeping it private protects both the funds and its edge.

You don't have to take our word for it working, though. **[The live app](https://inteliqmarkets.com/app) shows everything it does as it happens**: every decision and why, every trade, its results, what it has learned, and the risk limits it runs under. The website reads it through a public, read-only API, described in [`docs/API.md`](docs/API.md).

## Safety, in short

The AI reads the market and suggests changes; it never moves funds or signs a transaction on its own. Prices are calculated by tested code, and every trade passes hard risk limits that can be made stricter at any time but never loosened past a ceiling set on the server. More in the [docs](https://inteliqmarkets.com/docs/safety).

Found a security problem? Please report it privately: see [`SECURITY.md`](SECURITY.md).

## Links

- Website: [inteliqmarkets.com](https://inteliqmarkets.com)
- Live app: [inteliqmarkets.com/app](https://inteliqmarkets.com/app)
- Docs: [inteliqmarkets.com/docs](https://inteliqmarkets.com/docs)
