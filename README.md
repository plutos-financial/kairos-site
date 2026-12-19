# Plutos website

Plutos Savings, Inc. · prize-linked savings

Plutos is prize-linked savings: the interest savers' money earns funds a monthly prize draw.

This repository is **https://winplutos.tech**. It holds two things:

- **The website**: the homepage and its reading pages (How it works, How it's built, Security, Privacy).
- **The demo**: an earlier test edition on a test network, with test money only. Its Savings and Draws pages (`app.html`, `draws.html`) are still published, with the smart contracts, the keeper and the small money server behind them.

The pilot at app.winplutos.tech is a separate codebase and is not in this repository.

## The demo (test money only)

The demo runs on Base Sepolia, Base's free test network. The old address, plutos-financial.github.io/kairos-site, forwards to winplutos.tech. The demo has:

- **Chainlink VRF draws**: winners are picked with a verifiable random number, and the Draws page animates every draw step by step (entries lined up, Chainlink's number, one spot on the line per prize), redoing the vault's math in the browser and checking it against the blockchain.
- **Add money in one tap**: free test dollars go straight into savings, as many as you like (up to $1,000,000 a tap). **Apple Pay** through Coinbase's onramp is there too, as a preview of the real checkout, in Coinbase's test mode (no card is charged; Coinbase's guest checkout allows $500 a week).
- **A Plutos wallet** with send, receive and cash out (cash out is simulated: Coinbase has no test mode for it).
- **Savings as pUSD tokens** (Plutos Savings), one per dollar saved, non-transferable.
- **Draws that run themselves and scale**: a keeper closes each round and pays the winners, and the draw costs the same with 10 savers or 10,000 (see below).

Old `/beta/` links redirect to the main site. The original demo edition (simple random source, free test dollars, contracts in `deployments/84532.json`) is still in the code and can be built with `node sync.mjs && npx vite build`.

Nothing in the demo moves real money. Coinbase runs in sandbox mode (cards are never charged) and the dollars are test tokens.

---

## How publishing works

Push to `main` and GitHub builds and publishes the site by itself (`.github/workflows/publish.yml`, about a minute). You can watch it under the **Actions** tab. Pages reload themselves when a newer version is out, so nobody gets stuck on an old copy.

## What's in the repo

| Folder | What it is |
|---|---|
| `app/` | The website (Vite, plain JavaScript). `node build-all.mjs` builds what GitHub publishes. |
| `contracts/` | Solidity contracts and tests (Foundry). `deployments/` holds the live addresses. |
| `shared/` | Contract ABIs and bytecode, exported from `contracts/` for the app. |
| `netlify/` | The money server: one function that creates Coinbase Apple Pay orders. Runs on Netlify (https://majestic-raindrop-515139.netlify.app) because GitHub Pages can't run server code. |
| `keeper/` | The keeper: closes rounds, pays winners and rebalances. GitHub runs one tick every 10 minutes (`.github/workflows/keeper.yml`) using the `KEEPER_PRIVATE_KEY` secret, a throwaway test wallet that only pays gas. |
| `waitlist/` | The Google Apps Script that saves waitlist sign-ups to the Plutos Google Sheet. |

### The contracts

| Contract | Role | Real-world equivalent |
|---|---|---|
| `MockUSDC` | Test dollars: hourly faucet, plus `topUp(amount)` for the beta's Add money (any amount, up to $1,000,000 a call) | USDC |
| `MockTBill` | Test T-bill fund: rising price, allowlist, settlement delay, optional instant route | BUIDL, BENJI, USTB |
| `KairosVault` | Deposits (minted 1:1 as non-transferable pUSD), cash drawer, 85/15 interest split, time-weighted entries with a loyalty boost in a sum tree (every deposit, draw and winner is O(log n)), house-money sponsorship (earns for prizes, never wins), withdrawal queue, $1 rounding reserve | The Plutos product |
| `DemoRandomSource` | Simple two-step randomness (the demo) | |
| `ChainlinkVRFSource` | Chainlink VRF v2.5 randomness (the beta) | Chainlink VRF |
| `KairosBetaSetup` | Sets up the whole beta in one transaction: all of the above, a funded Chainlink subscription, and $100,000 of house money | |

Fees: there is **no deposit or withdrawal fee**. Plutos keeps 15% of the interest; 85% becomes prizes.

### How the draw scales

A saver's entries are balance x seconds held. The vault keeps them in a binary sum tree (one leaf per saver): each branch holds the total balance below it and the total of `change x (time of change - round start)`, so any subtree's entries are `roundLength x balance - that total`. A deposit updates one leaf-to-root path; closing a draw reads the root; each winner is one walk down. Two copies of the second total (one per round parity) keep a closed draw's entries frozen while the next round runs; old rounds are cleared lazily by a round stamp. 

The loyalty boost: each dollar counts 1x when new, 1.5x after 3 rounds, 2x after 6 and 3x after 12 (months at launch; draws on the test network). Withdrawals take the newest dollars first, so this equals `E = A + 0.5 M3 + 0.5 M6 + M12` (M = lowest balance over the last 3/6/12 rounds). Each branch also keeps the dollars below it by arrival round for the last 13 rounds, so boosts step up as rounds pass with no transaction. Entries are stored in halves (`ENTRY_SCALE = 2`).

Closing a draw costs about 215k gas at any size (the first version needed 94 million at 2,000 savers). `forge test --match-test test_DrawCostStaysFlat -vv` prints the table. The case study page (`app/case-study.html`) explains it for everyone else.

### Tests

`forge test` runs 38 tests: scenario tests, brute-force checks against slow reference models (1,000 randomized four-round draws, and 1,000 randomized 16-round histories for the loyalty boost), and invariant tests (256 runs x 150 random actions) that check solvency, "prizes only from interest", every saver's ledger, the house-money ledger and the entries tree after every action, then withdraw everyone and the house and check each gets every cent back. `.github/workflows/contracts.yml` runs them on every contract change. Slither reports no high-severity findings. Details for everyone: `app/security.html`.

---

## Working on it (anyone with push access)

Needs Node 22 and, for contracts, Foundry.

```bash
cd app
npm install
EDITION=beta node sync.mjs && VITE_EDITION=beta npx vite   # the site at http://localhost:5173
node build-all.mjs                 # what GitHub runs

cd ../netlify && npm install && npm test     # money server tests (fake Coinbase)

cd ../contracts && ./install-deps.sh && forge build && forge test
```

Edit, commit, push to `main`, and the site updates. Text and layout live in the `.html` files; behavior in `app/src/`:

| File | What it does |
|---|---|
| `orbit.css`, `orbit.js` | The homepage (`index.html`): the scrolled opening scene, the name, the draw, the waitlist form |
| `how.css`, `how.js` | How it works (`how-it-works.html`), on the homepage's colours and fonts |
| `app.js` | The Savings page (`app.html`): sign-in, balance, save / withdraw, next draw |
| `draws.js` | The Draws page (`draws.html`): countdown, winners, past draws, the team's draw controls |
| `drawshow.js` | The draw animation: lines up the entries (read from the vault with `drawLine`), shows the random number, picks each prize's spot, checks the result |
| `beta-wallet.js` | The wallet: Add money (Coinbase Apple Pay), send, receive, cash out |
| `pretend.js` | Pretend draws with the real savers and prize pool |
| `appbar.js` | The header on the app pages (tabs, account menu) |
| `core.js` | Shared plumbing: network, contracts, sign-in, sending transactions |

`admin.html` and `winners.html` are now redirects to `draws.html`.

Local test chain: run `anvil`, deploy with `forge script script/Deploy.s.sol` (demo) and `script/DeployBeta.s.sol` (beta, uses a mock Chainlink coordinator) against `http://127.0.0.1:8545`, then `CHAIN_ID=31337 node build-all.mjs`. Add `?devkey=<anvil key>` to a page URL to sign in with a local key.

---

## Setup status

- Contracts: set up on Base Sepolia with `KairosBetaSetup` (`contracts/deployments/84532-beta.json`). To redo it, open `/deploy.html` with MetaMask (about 0.003 test ETH).
- Money server: running on Netlify with `CDP_API_KEY_ID`, `CDP_API_KEY_SECRET` (secret) and `ALLOWED_ORIGINS`. Coinbase Onramp is in trial mode (25 orders, $5 max each).
- Domain: winplutos.tech (registered at Name.com through the GitHub Student Pack; DNS points at GitHub Pages). It is set in GitHub Pages, Coinbase (Embedded Wallets domains, Onramp domain allowlist) and `ALLOWED_ORIGINS`. Still to do: apply for full Onramp access before launch.
- Coinbase gas sponsor: if the Paymaster has a contract allowlist, it must include the USDC, vault and T-bill addresses in `84532-beta.json` (or be empty).
- Keeper: `.github/workflows/keeper.yml` every 10 minutes. Needs the `KEEPER_PRIVATE_KEY` repository secret (a separate test wallet with a little Base Sepolia ETH). Scheduled workflows pause after 60 days without a commit; re-enable under Actions if that happens.

## Security

- **Content Security Policy** on every page (`app/vite.config.js`): pages only run the site's own scripts and only talk to Base, Coinbase, the money server and the waitlist sheet. GitHub Pages can't send headers, so it's a `<meta>` tag; pages also refuse to run inside another site's frame (`app/src/fresh.js`).
- **The money server needs a Plutos sign-in.** The app sends the saver's Coinbase access token; the server checks it with Coinbase (`/v2/end-users/auth/validate-token`) and only starts a payment into one of that saver's own accounts, using the email from the sign-in. At most 5 payments per saver per 10 minutes, 10 requests per IP per minute. Set `SIGN_IN_REQUIRED=false` in Netlify only to troubleshoot.
- **Only Coinbase's checkout is ever framed** (`https://pay.coinbase.com`, checked on the server and in the page), and only that frame's messages count.
- **The official contracts can't be swapped from a browser**: a deployment saved by `/deploy.html` is only used before official contracts exist.
- Secrets live only in Netlify's environment variables. Error text is escaped before it's shown. `npm audit` is clean (two transitive packages are pinned with `overrides` in `app/package.json`).
- The "Plutos team" check on the website (`drawAdmins`) only decides what the page shows. What protects the contracts is on-chain: only the owner can change settings, and nobody can close a round early except the owner.

## Before real money (not built yet, on purpose)

- **Legal sign-off first.** Nothing here should hold real funds until counsel signs off.
- **Coinbase production access**: onramp business approval, SMS verification of phone numbers, and the Apple Pay domain.
- **A real tokenized T-bill fund** behind an adapter matching `ITBillFund`, with the issuer's allowlisting.
- **Identity checks (KYC)**: the vault has an allowlist switch (`setDepositRules`).
- **Admin keys in a multisig** (Safe), a timelock on changes, and two independent audits. Today the owner is one MetaMask key, and the owner can point the vault at a different random source, so a stolen key could rig future prizes (never deposits).
