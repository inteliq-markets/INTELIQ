# INTELIQ website — backend API contract

This is everything the website expects from the backend. Build these endpoints, set `VITE_API_URL`, and the site switches from demo data to yours with no frontend changes.

The demo backend in [`src/api/mock.js`](../src/api/mock.js) implements this exact contract in the browser. When in doubt, run the site without `VITE_API_URL` and watch what it does.

## Conventions

| | |
| --- | --- |
| Base URL | `VITE_API_URL`, e.g. `https://api.elymm.xyz` (no trailing slash). Every path below is appended to it. |
| Format | JSON in, JSON out. `Content-Type: application/json`. |
| Auth | `Authorization: Bearer <token>` on every creator endpoint. The token comes from `POST /auth/verify`. |
| CORS | Allow the site's origin (and `http://localhost:5173` for development), with the `Authorization` and `Content-Type` headers. |
| Addresses | `0x…` strings. Compare them case-insensitively. |
| Token amounts | **Decimal strings in whole units**, e.g. `"12.5"` ELY. Never floats, never wei, in request and response bodies. |
| USD values | Plain numbers, e.g. `182000` or `18.4`. Display only. |
| Times | ISO 8601 UTC strings, e.g. `"2026-12-02T09:30:00Z"`. |
| Timeout | The site gives up after 15 seconds. |

### Errors

Any non-2xx response should carry:

```json
{ "error": { "code": "insufficient_balance", "message": "Your wallet only has 4.2 ELY." } }
```

`message` is shown to the creator as-is, so write it for a person rather than a log file. On `401` the site drops the session and asks the creator to sign in again.

| Status | When | Code examples |
| --- | --- | --- |
| 401 | Missing, expired or revoked session | `unauthorized` |
| 403 | The wallet doesn't own this token | `forbidden` |
| 404 | Unknown token or action | `not_found` |
| 409 | The token can't use INTELIQ yet | `not_eligible` |
| 422 | Bad input | `invalid_amount`, `insufficient_balance`, `invalid_share` |

---

## Public

### `GET /stats`

The total trading volume INTELIQ has provided across every token it runs for, in USD. It's the big number on the overview. No auth.

```json
{ "volumeUsd": 4820000, "updatedAt": "2026-12-02T09:30:00Z" }
```

Count only INTELIQ's own fills against other traders; it never trades with itself, so there is no self-generated volume to include. The site re-fetches this every 60 seconds. If no API is configured, the live site shows "Live data not connected yet" instead of a number.

---

## Sign-in

Creators prove they own a wallet by signing a message. This is free and sends no transaction. The site does it right after the wallet connects, so the creator sees a single "Connect wallet" step.

### `POST /auth/nonce`

```json
// request
{ "address": "0xAbC…", "chainId": 1234 }

// response
{ "message": "Sign in to INTELIQ\n\nThis only proves you own this wallet…\n\nWallet: 0xAbC…\nNonce: 8f2c…\nIssued at: 2026-12-02T09:30:00Z" }
```

The backend builds the whole message (an EIP-4361 / Sign-In with Ethereum message is a good fit) and remembers the nonce. `chainId` is `null` when `VITE_CHAIN_ID` isn't set.

### `POST /auth/verify`

```json
// request — signature is from personal_sign over the exact message
{ "address": "0xAbC…", "message": "Sign in to INTELIQ…", "signature": "0x…" }

// response
{ "token": "eyJ…", "address": "0xAbC…", "expiresAt": "2026-12-09T09:30:00Z" }
```

The backend verifies the signature against `address` and checks that the nonce is fresh and unused. The site keeps `token` in localStorage until `expiresAt`.

### `POST /auth/logout`

This revokes the session. The response can be `204` with no body.

---

## Creator: tokens

### `GET /creator/tokens`

Every token the signed-in wallet launched on **Montra**. This is the "we detect your token" step: the creator never pastes an address.

```json
{
  "tokens": [
    {
      "address": "0x7a3f…4a21",
      "name": "Nova",
      "symbol": "NOVA",
      "imageUrl": "https://…/nova.png",
      "launchedAt": "2026-11-26T10:00:00Z",
      "stage": "graduated",
      "priceUsd": 0.000182,
      "marketCapUsd": 182000,
      "liquidityUsd": 64000,
      "eligible": true,
      "ineligibleReason": null,
      "agentStatus": "not-set-up"
    }
  ]
}
```

| Field | Notes |
| --- | --- |
| `imageUrl` | Optional. Without it the site draws the symbol's first two letters. |
| `stage` | `"bonding"` (still on Montra's bonding curve) or `"graduated"` (trading in a pool). Shown for information. |
| `eligible` | Whether INTELIQ can run for this token. The backend decides; the site only displays it. |
| `ineligibleReason` | Shown to the creator when `eligible` is false. Write it as a full sentence. |
| `agentStatus` | See [statuses](#agent-status). |

An empty list is fine: the site shows a "No tokens found for this wallet" screen.

---

## Creator: one token's agent

`:token` is the token's contract address in every path below.

### `GET /agents/:token`

The whole dashboard comes from this one object. The site re-fetches it every 20 seconds and after every change.

```json
{
  "token": {
    "address": "0x7a3f…4a21",
    "name": "Nova",
    "symbol": "NOVA",
    "imageUrl": null,
    "priceUsd": 0.000182,
    "stage": "graduated",
    "eligible": true,
    "ineligibleReason": null
  },
  "status": "active",
  "statusReason": null,
  "vaultAddress": "0x91c4…4d10",
  "assets": [
    { "id": "native", "symbol": "ELY", "decimals": 18, "priceUsd": 1.84, "walletBalance": "32.5", "agentBalance": "10" },
    { "id": "0x7a3f…4a21", "symbol": "NOVA", "decimals": 18, "priceUsd": 0.000182, "walletBalance": "5400000", "agentBalance": "0" }
  ],
  "totalUsd": 18.4,
  "creatorFees": { "available": true, "enabled": false, "sharePct": 50, "routedUsd": 0 },
  "style": "careful",
  "stats": { "volumeUsd": 0, "trades": 0, "pnlUsd": 0, "avgCostPct": 0, "since": "2026-12-02T09:31:00Z" },
  "updatedAt": "2026-12-02T09:31:05Z"
}
```

| Field | Notes |
| --- | --- |
| `assets` | What the creator can fund with, in display order. `id: "native"` is Elysium's native coin; any other `id` is a token contract address. `walletBalance` is what the creator's wallet holds, so the site can offer "Max" and catch over-spending. `agentBalance` is what INTELIQ holds for this token. |
| `totalUsd` | Value of everything INTELIQ holds for this token. |
| `creatorFees.available` | `false` hides the creator-fee controls, e.g. if Montra can't route fees for this token. |
| `creatorFees.sharePct` | 1–100. The site offers 25 / 50 / 75 / 100. |
| `creatorFees.routedUsd` | Total fees sent to INTELIQ so far. |
| `style` | `"careful"`, `"balanced"` or `"active"`. Labels and descriptions live in the site (`STYLES` in `src/sections/creator/TokenDashboard.jsx`). |
| `stats.pnlUsd` | Shown as "Result". `stats.since` is when INTELIQ first started for this token. |
| `updatedAt` | When this changes, the site also reloads the activity list. |

#### Agent status

| `status` | Shown as | Meaning |
| --- | --- | --- |
| `not-set-up` | Not funded yet | No funds and no creator fees. The site shows a "Let's get INTELIQ running" prompt. |
| `active` | Running | Trading. |
| `paused` | Paused | Paused by the creator, or by the system. Put the reason in `statusReason`. |
| `stopped` | Stopped | Halted by a safety limit (loss limit, circuit breaker). Put the reason in `statusReason`, e.g. "Loss limit reached — under review". |

### `GET /agents/:token/activity?limit=20`

The activity feed, newest first.

```json
{
  "items": [
    {
      "id": "a1b2c3",
      "at": "2026-12-02T09:31:00Z",
      "kind": "trade",
      "title": "Bought a dip",
      "detail": "Price 1.4% under fair value",
      "amountUsd": 180,
      "txHash": "0x…"
    }
  ]
}
```

`kind` is one of `trade`, `deposit`, `withdraw`, `fees`, `status`, `settings` or `decision`; it sets the dot colour. `amountUsd` and `txHash` can be `null`. When `VITE_EXPLORER_URL` is set, `txHash` becomes a link to `${VITE_EXPLORER_URL}/tx/${txHash}`. Including `decision` items such as "Waited" is encouraged: showing that the agent chose to wait builds trust.

### `GET /agents/:token/chart?range=24h|7d|30d`

The dashboard chart. It shows either the token's price with INTELIQ's trades marked, or INTELIQ's balance over the same range.

```json
{
  "range": "7d",
  "points": [
    { "t": "2026-11-25T02:00:00Z", "priceUsd": 0.000908, "balanceUsd": 0 },
    { "t": "2026-11-25T04:00:00Z", "priceUsd": 0.000911, "balanceUsd": 0 }
  ],
  "trades": [
    { "t": "2026-11-28T14:00:00Z", "side": "buy", "priceUsd": 0.000893, "amountUsd": 180 }
  ]
}
```

| Field | Notes |
| --- | --- |
| `points` | Oldest first, evenly spaced. About 80–100 points per range works well: 15-minute steps for `24h`, 2 hours for `7d`, 8 hours for `30d`. The last point should be "now". |
| `balanceUsd` | What INTELIQ held for this token at that time, in USD. Use `0` before it was funded. |
| `trades` | INTELIQ's own fills in the range. The site matches each to the nearest point for the tooltip and the table, and draws ▲ for buys and ▼ for sells at `priceUsd`. |

The site loads this when the dashboard opens, when the range changes, and quietly whenever the agent's `updatedAt` changes.

---

## Changes and the action flow

Every change goes through the same three steps, so the backend controls exactly what the wallet signs:

1. The site calls the endpoint below. The backend answers `{ action, agent }`.
2. Depending on `action.kind`:
   - `"none"`: it's already done, and `agent` is the new state.
   - `"transaction"`: the wallet sends `action.tx` and the site gets back a transaction hash.
   - `"signature"`: the wallet signs `action.message` with `personal_sign`.
3. The site calls `POST /actions/:id/confirm` with the hash or signature, then polls `GET /actions/:id` every 2.5 seconds until `confirmed` or `failed`. It gives up after 3 minutes.

```json
// action — kind "transaction"
{
  "id": "act_9f2c",
  "kind": "transaction",
  "summary": "Add 10 ELY to INTELIQ",
  "tx": { "to": "0x91c4…4d10", "data": "0x…", "value": "0x8ac7230489e80000", "chainId": 1234 }
}

// action — kind "signature"
{ "id": "act_7d1e", "kind": "signature", "summary": "Send 50% of NOVA creator fees to INTELIQ", "message": "INTELIQ · NOVA\nCreator fees to INTELIQ: 50%\nNonce: …" }

// action — kind "none"
{ "id": "act_1a2b", "kind": "none" }
```

- `summary` appears in the confirmation dialog. Write it in plain words.
- `tx.value` is **hex wei** (`"0x0"` for token transfers). `tx.data` is the calldata the backend built: a vault deposit, an ERC-20 `transfer` or `approve` + deposit, and so on. The site sends it unchanged with `eth_sendTransaction`.
- **Steps that need more than one wallet action**, such as an ERC-20 `approve` followed by the deposit: return the first action. When it confirms, include the next one as `next` in the confirmed result: `{ "status": "confirmed", "agent": {…}, "next": { …action… } }`. The site runs `next` straight away, in the same dialog, and keeps going until a confirmed result has no `next`.

### The endpoints

| Method and path | Body | Typical `action.kind` |
| --- | --- | --- |
| `POST /agents/:token/deposits` | `{ "asset": "native" \| "<token address>", "amount": "10" }` | `transaction` |
| `POST /agents/:token/withdrawals` | `{ "asset": "native" \| "<token address>", "amount": "5" }` | `transaction` (or `signature` if the backend executes it) |
| `PUT /agents/:token/creator-fees` | `{ "enabled": true, "sharePct": 50 }` | `signature` or `transaction`, depending on how Montra routes fees |
| `PUT /agents/:token/style` | `{ "style": "careful" \| "balanced" \| "active" }` | `none` |
| `POST /agents/:token/pause` | none | `none` |
| `POST /agents/:token/resume` | none | `none` |

Each one responds with `{ "action": {…}, "agent": {…} }`, where `agent` is the current state (for `none`, the state after the change). Validate here and return readable `422` / `409` errors, e.g. amount above the wallet balance, a withdrawal above `agentBalance`, or a token that isn't eligible.

### `POST /actions/:id/confirm`

```json
// request — one of the two
{ "txHash": "0x…" }
{ "signature": "0x…" }

// response
{ "status": "pending" }
{ "status": "confirmed", "agent": { …same shape as GET /agents/:token… } }
{ "status": "confirmed", "agent": { … }, "next": { …another action, e.g. the deposit after an approval… } }
{ "status": "failed", "error": { "message": "The transaction reverted. Nothing was changed." } }
```

### `GET /actions/:id`

Same response as confirm. The site polls this while the status is `pending`.

---

## Frontend settings (environment variables)

These are set in Netlify → Site settings → Environment variables, or in a local `.env`. The full list with comments is in [`.env.example`](../.env.example).

| Variable | What it does |
| --- | --- |
| `VITE_API_URL` | Turns on the real backend. Empty means demo mode. |
| `VITE_CONTRACT_ADDRESS` | The $INTELIQ contract address shown on the site. Empty shows "Coming soon". |
| `VITE_BUY_URL`, `VITE_LAUNCHPAD_URL`, `VITE_TWITTER_URL`, `VITE_GITHUB_URL` | Links (X is the only social link; GitHub is the app's code). |
| `VITE_CHAIN_ID`, `VITE_CHAIN_NAME`, `VITE_RPC_URL`, `VITE_EXPLORER_URL`, `VITE_NATIVE_SYMBOL`, `VITE_NATIVE_NAME`, `VITE_NATIVE_DECIMALS` | The Elysium network. With `VITE_CHAIN_ID` set, the wallet is asked to switch to (or add) this network before it signs anything. |

## Wallets

The site talks to browser wallets through the standard EIP-1193 interface (`window.ethereum`), which covers EVM wallets. It uses `eth_requestAccounts`, `personal_sign`, `eth_sendTransaction`, `wallet_switchEthereumChain` and `wallet_addEthereumChain`. If Elysium needs a different wallet SDK, add an adapter with the same five methods in [`src/wallet/adapters.js`](../src/wallet/adapters.js). Nothing else changes.

## Not wired to the API on purpose

- **The live demo (`/agent`)** is a self-contained simulation that shows how INTELIQ decides. It never shows real data.
- **The execution demo** on the overview uses the example pools in `src/data/pools.js`.
