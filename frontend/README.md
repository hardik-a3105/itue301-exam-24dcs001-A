# SwiftParcel: Frontend

React (Vite) + React Router. Talks to the Express API at `/api/v1/`.

## Run it

```bash
npm install
cp .env.example .env     # set VITE_API_URL to your Express server
npm run dev              # http://localhost:5173
npm run build            # production build
```

The backend must allow CORS from `http://localhost:5173`.

## Routes

| Route | Page | Access |
|---|---|---|
| `/` | LoginPage (login + register) | public |
| `/book` | BookParcelPage | logged in |
| `/my-parcels` | MyParcelsPage | logged in |
| `/agent` | AgentPanel (lazy-loaded) | role `agent` |

## Performance evidence (Task 2)

Main JS bundle from `npm run build`, before and after adding `React.lazy` for AgentPanel:

| Build | Main JS bundle | Gzip | Separate AgentPanel chunk |
|---|---|---|---|
| Before lazy loading (static import) | 182.94 kB | 59.07 kB | none |
| After lazy loading (`React.lazy` + `Suspense`) | 181.73 kB | 59.03 kB | `AgentPanel-BjRvzLJ0.js`, 2.41 kB (gzip 1.10 kB) |

Measured on 2026-12-08 using the same functional Agent Panel in both builds. Only its import was changed temporarily; the lazy import was restored and the final production build rerun. Main JS is 1.21 kB smaller; total JS is slightly larger because code splitting adds loading overhead, but agent tools are deferred until needed.

Screenshots to add (put them in `/docs` and link here):
1. `npm run build` output showing the `AgentPanel-*.js` chunk.
2. DevTools > Network, throttled to Slow 3G, showing that chunk loading only when `/agent` is opened (log in as an agent first).
