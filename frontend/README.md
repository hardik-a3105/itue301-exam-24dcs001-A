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
| Before lazy loading (static import) | 186.89 kB | 60.21 kB | none |
| After lazy loading (`React.lazy` + `Suspense`) | 183.52 kB | 59.49 kB | `AgentPanel-CvyH0voB.js`, 3.60 kB (gzip 1.58 kB) |

Measured on 2026-12-08 using the final role-based UI in both builds. Only the AgentPanel import was changed temporarily; the lazy import was restored and the final production build rerun. Main JS is 3.37 kB smaller; code splitting adds loading overhead but defers agent tools until needed. See the root README for current role-based routes and run steps.

Screenshots to add (put them in `/docs` and link here):
1. `npm run build` output showing the `AgentPanel-*.js` chunk.
2. DevTools > Network, throttled to Slow 3G, showing that chunk loading only when `/agent` is opened (log in as an agent first).
