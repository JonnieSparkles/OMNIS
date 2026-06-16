# OMNIS ArNS Explorer

OMNIS is a React + TypeScript single-page app for exploring ArNS records after the ArNS migration to Solana.

The app runs entirely in the browser. It does not require a backend service, AO process, Arweave keyfile, manifest publisher, cron worker, or local API server. The only network dependency needed for ArNS data is access to one or more Solana RPC endpoints that allow the account scans used by `@ar.io/sdk`.

## Features

- Live feed of recent ArNS registrations and updates.
- Searchable directory with filters for names, owners, and record metadata.
- Name detail pages with owner, pricing, expiry, undername, and preview data.
- Analytics for registrations, holders, record types, and activity trends.
- Top holder views with primary-name navigation.
- Browser-side IndexedDB cache so the UI can load cached data when RPC refreshes fail.
- Web Worker analytics processing to keep large record sets responsive.

## Architecture

OMNIS is now a static frontend:

1. React/Vite loads the app in the browser.
2. `@ar.io/sdk` v4 reads Solana-native ArNS data through `@solana/kit` RPC clients.
3. RPC calls rotate through configured Solana endpoints with retry, fallback, and cooldown handling for 403, 429, and transient 5xx errors.
4. Records are cached in IndexedDB for fast repeat loads and offline-tolerant browsing.
5. Analytics are computed in `src/arnsWorker.ts`.
6. Arweave transaction previews are resolved through gateway fallback URLs.

There is no `backend/` service in the current architecture. Historical AO, aoconnect, Arweave manifest upload, cron, Docker, and Arweave JWK requirements have been removed.

## Requirements

- Node.js 18 or newer.
- npm.
- At least one Solana RPC endpoint that permits `getProgramAccounts` style account scans for the ArNS program.

Public Solana RPCs often rate-limit or reject these scans. For reliable use, configure more than one endpoint and include at least one provider-backed RPC when possible.

## Configuration

Copy `.env.example` to `.env` if you want to override the default RPC list.

```ini
VITE_SOLANA_RPC_URL=https://api.mainnet.solana.com
VITE_SOLANA_RPC_URLS=https://api.mainnet.solana.com,https://solana-rpc.publicnode.com,https://rpc.ankr.com/solana
```

`VITE_SOLANA_RPC_URLS` is preferred and accepts a comma-separated fallback list. `VITE_SOLANA_RPC_URL` is supported for a single endpoint and is also used as the first endpoint when only that variable is set.

The built-in defaults are:

- `https://api.mainnet.solana.com`
- `https://solana-rpc.publicnode.com`
- `https://rpc.ankr.com/solana`

## Development

Install dependencies:

```bash
npm install
```

Run the Vite dev server:

```bash
npm run dev
```

Open the local URL printed by Vite, typically `http://localhost:5173`.

## Build

```bash
npm run build
npm run preview
```

## Scripts

- `npm run dev` - start Vite in development mode.
- `npm run build` - create a production build.
- `npm run preview` - preview the production build locally.
- `npm run lint` - run ESLint.

## Project Structure

```text
OMNIS/
|-- public/                  Static assets
|-- src/
|   |-- components/          Shared UI, layout, directory, and detail components
|   |-- contexts/            Data, notification, theme, toast, and offline context
|   |-- hooks/               React hooks
|   |-- pages/               Route-level views
|   |-- services/
|   |   |-- arioClient.ts    Solana RPC and AR.IO SDK client setup
|   |   |-- arnsSdkService.ts RPC fallback, retry, cooldown, and SDK mapping
|   |   |-- dataService.ts   Network fetch and IndexedDB sync
|   |   |-- initService.ts   Initial data hydration
|   |   |-- wayfinderService.ts Gateway fallback for previews
|   |-- types/               Shared TypeScript types
|   |-- utils/               Formatting, IndexedDB, punycode, and UI helpers
|   |-- arnsWorker.ts        Analytics worker
|   |-- main.tsx             App bootstrap
|-- .env.example             Solana RPC configuration example
|-- package.json
|-- vite.config.ts
```

## RPC Fallback Behavior

The ArNS SDK service attempts each configured RPC endpoint in order. Retryable failures include:

- HTTP 403 responses from providers that reject account scans.
- HTTP 429 and rate-limit responses.
- transient 5xx responses.
- fetch/network failures.

When an endpoint fails with a retryable error, it is placed on cooldown for five minutes so the browser does not keep hammering a known-bad RPC. If another endpoint succeeds, the console logs which RPC worked.

If all endpoints fail, the app keeps any cached IndexedDB records available and surfaces a network refresh failure instead of breaking the UI.

## Troubleshooting

### 403 responses from Solana RPC

Some public RPCs reject the large account queries needed to enumerate ArNS records. Add more endpoints to `VITE_SOLANA_RPC_URLS`, preferably including a provider-backed Solana mainnet endpoint.

### Seeing AO or `mu.ao-testnet` requests

The app no longer includes AO analytics or aoconnect. If you still see AO requests, clear the browser cache and restart the Vite dev server so old bundled modules are not reused.

### Empty data on first load

If every RPC endpoint rejects the scan, the app cannot seed IndexedDB. Configure additional RPCs and reload. Once records are cached, the UI can still render cached data during later RPC failures.

### Browser extension blocks `lucide-react`

Some privacy extensions block icon module filenames such as `fingerprint.js`. The Vite config prebundles `lucide-react` to avoid direct browser requests for individual icon files.

## License

MIT. See [LICENSE](LICENSE).
