# INTELIQ website: the APIs it reads

The website reads two APIs, both read-only and public. Neither one can move funds or change the agent: the site only displays what the agent is doing.

| Setting | API | Feeds |
| --- | --- | --- |
| `VITE_LIVE_API_URL` | The live agent's API, e.g. `https://api.inteliqmarkets.com` | The app at `/app` |
| `VITE_API_URL` | The site API | The volume figure on the overview |

Both are base URLs with no trailing slash. If either is empty, the part of the site it feeds says it isn't connected, and the site never shows made-up numbers in production.

---

## The live agent API

Client: [`src/api/live.js`](../src/api/live.js). The full reference for each route lives with the agent's code.

### How the app stays live

1. When the page opens, it takes one **REST snapshot**: status, market and its last hour of prices, Claude's latest read, recent decisions, trades and flags, and the portfolio. If that fails, it retries after 5 s, 15 s, then every 60 s.
2. Then it opens one **EventSource on `/api/stream`**. The server pushes `tick` about every 5 s, and `decision`, `trade`, `intel`, `status`, `anomaly`, `learning` and `funding` as they happen. Each event has the same shape as the matching REST item.
3. If the stream can't be held (the server caps open streams with `429`, or a proxy cuts it), the app **polls the REST routes every 10 s** and tries the stream again a minute later.
4. A tab hidden for 30 s closes its stream and reopens it, with a fresh snapshot, when it's shown again.

### Routes the site uses

All `GET`, no auth.

| Route | Shown in |
| --- | --- |
| `/api/status` | The status bar; Safety → Status |
| `/api/market`, `/api/market/history?window=1h` | Live → Market and its price line |
| `/api/intel/latest`, `/api/intel?limit=…` | Live → Claude's read |
| `/api/intel/track-record` | Learning → Claude's track record |
| `/api/decisions?limit=…` | Live → Every move |
| `/api/trades?limit=…` | Live → Every move; Results → Trades |
| `/api/pnl`, `/api/pnl/daily?limit=30` | Live → Portfolio; Results → Totals and Daily P&L |
| `/api/performance` | Results → The last 30 days |
| `/api/funding?limit=…` | Results → Funding |
| `/api/strategy`, `/api/strategy/versions?limit=…` | Learning → The strategy in force and Version history |
| `/api/learning/latest`, `/api/learning?limit=…` | Learning → Learning cycles |
| `/api/limits` | Safety → Risk limits |
| `/api/anomalies?limit=…` | Live → Every move; Safety → Market flags |
| `/api/swaps?limit=…` | Market |
| `/api/stream` | Everything above, live (Server-Sent Events) |

### Errors

A failed request is shown as a short "couldn't load, retrying" line, and the app keeps the last good data on screen. When the API sends `Retry-After`, the app waits that long before trying again.

### CORS

The API must allow the site's origin (`https://inteliqmarkets.com`) and, for development, `http://localhost:5173`.

---

## The site API

Client: [`src/api/stats.js`](../src/api/stats.js).

### `GET /stats`

The trading volume INTELIQ has generated, in USD: the two big numbers on the overview. No auth.

```json
{ "dailyVolumeUsd": 186400, "volumeUsd": 4820000, "updatedAt": "2026-12-02T09:30:00Z" }
```

| Field | Shown as | Required |
| --- | --- | --- |
| `dailyVolumeUsd` | **Daily Volume**: volume over the last 24 hours (rolling) | No: without it the site shows a dash |
| `volumeUsd` | **Total Volume Generated**: all-time volume | Yes |
| `updatedAt` | "Updated …" next to the figures | No: defaults to the time of the request |

Snake-case names (`daily_volume_usd`, `volume_usd`, `updated_at`) are accepted too.

To serve it from the agent's API, add the route there as `GET /api/stats` and set `VITE_API_URL=https://api.inteliqmarkets.com/api` on Netlify. The site requests `${VITE_API_URL}/stats`. Until `VITE_API_URL` is set, the live site shows "Live data not connected yet" instead of numbers.

Count only INTELIQ's own fills against other traders. It never trades with itself, so there is no self-generated volume to include. The site fetches this again every 60 seconds.

In development, with `VITE_API_URL` empty, a sample value is served so the section can be worked on. Open the site with `?stats=fail` to check the error and retry states.
