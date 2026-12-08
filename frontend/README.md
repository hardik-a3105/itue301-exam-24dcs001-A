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
| Before lazy loading (static import) | 180.90 kB | 58.57 kB | none |
| After lazy loading (`React.lazy` + `Suspense`) | 181.66 kB | 59.00 kB | `AgentPanel-*.js`, 0.39 kB |

AgentPanel is only a placeholder right now, so the saving is tiny. Re-run both builds once the panel has real code and update this table with your own numbers.

Screenshots to add (put them in `/docs` and link here):
1. `npm run build` output showing the `AgentPanel-*.js` chunk.
2. DevTools > Network, throttled to Slow 3G, showing that chunk loading only when `/agent` is opened (log in as an agent first).
