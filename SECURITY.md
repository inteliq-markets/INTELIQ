# Security

INTELIQ trades real markets, so we take security reports seriously.

## Reporting a vulnerability

Please **don't open a public issue** for a security problem. Report it privately instead:

1. Go to this repository's **Security** tab.
2. Click **Report a vulnerability**.

Only the maintainers can see the report. We'll reply as soon as we can, keep you updated while we fix it, and credit you once it's fixed if you'd like.

Please include what you found, how to reproduce it, and what you think the impact is.

## What's in scope

- This website and the live app at [inteliqmarkets.com](https://inteliqmarkets.com).
- The live agent API it reads (`api.inteliqmarkets.com`).

The agent itself is closed source; you can still report anything you notice about its behaviour or its API.

## How the agent is protected

- The AI never moves funds or signs a transaction on its own. It reads the market and suggests changes; prices are calculated by tested code.
- Every trade passes hard risk limits. They can be made stricter at any time, but never loosened past a ceiling set on the server.
- The website and the API it reads are **read-only**: nothing on the site can change the agent or touch its funds.
