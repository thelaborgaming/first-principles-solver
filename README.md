# First Principles Solver — Professional Edition

All six milestones: framing, fact ledger, breakdown, assumption audit, rebuild, comparison, action plan, Markdown and print-to-PDF export, templates, version history, backup, and automated accessibility checks.

## Privacy
There is no server and no login. Analyses stay in the browser you type them into (IndexedDB).
The published site and this code are public. Enter anonymised information only.
Browsers can clear site data, so download a backup regularly.

## Run it
Needs Node 22.

    npm ci
    npm run dev          # http://localhost:3000/first-principles-solver/

## Check it
    npm run typecheck && npm run lint && npm test
    npm run build && npm run test:e2e

## Publish to GitHub Pages
1. Create a repository named `first-principles-solver` and push this folder to `main`.
2. In the repository: Settings, Pages, set Source to "GitHub Actions".
3. The site appears at `https://<your-username>.github.io/first-principles-solver/`.

A different repository name needs the same name in `next.config.mjs` and `scripts/serve.mjs`.
