# SwiftParcel Frontend Guide

How the frontend is organised, what it expects from the backend, and what to do next.

## 1. Run it

```bash
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm run dev
```

If the browser shows CORS errors, enable CORS on the Express server (`cors` package, origin `http://localhost:5173`).

## 2. Folder map

```
src/
  main.jsx              Router + AuthProvider + global CSS
  App.jsx               Route table, lazy AgentPanel, NavBar visibility
  api.js                fetch wrapper (adds Bearer token, throws errors with .status)
  index.css             All styles; colours and fonts are CSS variables at the top
  context/AuthContext   { customer, token, role } + login() / logout(), saved in localStorage
  components/
    NavBar              Responsive nav (hamburger under 720px)
    ProtectedRoute      No token -> "/". Wrong role -> "/my-parcels"
    ParcelCard          Presentational shipping-label card (never calls the API)
  pages/
    LoginPage           Login and register in one screen
    BookParcelPage      Controlled form + live estimate (derived in render)
    MyParcelsPage       Fetch, loading/error states, client-side filter, cancel
    AgentPanel          Placeholder (loaded lazily)
  utils/charge.js       Charge rule: (50 + 20 x kg), x1.5 express, rounded
```

## 3. What the frontend expects from the API

All paths are under `/api/v1`. Responses can be wrapped in a key (`{ parcel }`, `{ parcels }`, `{ hubs }`), in `data`, or be the object itself. `api.js` handles all three, so you only need to change `unwrap` / `asList` there if your shape is different.

| Call | Used by | Sends | Reads |
|---|---|---|---|
| `POST /auth/register` | LoginPage | name, email, phone, password | nothing (then logs in) |
| `POST /auth/login` | LoginPage | email, password | `token`, plus `customer` (with `role`). If `customer` is missing, role is read from the JWT |
| `GET /hubs` | BookParcelPage | none | list of hubs with `_id`, `name`, `city`, `isOperational` |
| `POST /parcels` | BookParcelPage | originHubId, destinationCity, weightKg, serviceType | `trackingId`, `charge` |
| `GET /parcels/my` | MyParcelsPage | Bearer token | parcels; `originHubId` populated with `name` |
| `PATCH /parcels/:id/cancel` | MyParcelsPage | Bearer token | the updated parcel |

Notes:
- `ParcelCard` calls `onCancel(trackingId)`. `MyParcelsPage` looks up the parcel and uses its `_id` for the URL.
- A `401` on any call logs the user out and sends them to `/`.
- The charge is never sent to the server. The estimate on screen is for display only.

## 4. Testing the agent flow

Register a normal account, then in MongoDB change that user's `role` to `agent` (the register endpoint always creates customers). Log in again and you land on `/agent`. A customer who types `/agent` is redirected to `/my-parcels`.

## 5. Task 2 evidence checklist

1. `npm run build`, note the main JS size, and screenshot the output that lists `AgentPanel-*.js` as its own file.
2. Temporarily switch `App.jsx` to a normal `import AgentPanel from './pages/AgentPanel'`, build again, and note the size. Switch back.
3. Fill the table in `README.md`.
4. Open DevTools > Network, set throttling to Slow 3G, hard reload on `/my-parcels`, then go to `/agent`. Screenshot the moment `AgentPanel-*.js` appears.

## 6. Next steps: features

- **Agent panel:** list parcels (needs a backend endpoint such as `GET /parcels`), add a "Move to next status" button that calls `PATCH /parcels/:id/status`, and a hub list with an operational toggle calling `PATCH /hubs/:id`.
- **Tracking lookup:** a public page where anyone enters a trackingId.
- **Toasts:** replace the inline error banners with a small toast component for cancel and status updates.
- **Token expiry:** the JWT lasts 1 hour. Either check `exp` on load and log out early, or rely on the existing 401 handling.
- **Tests:** add Vitest + React Testing Library. Start with `calcCharge` and `ParcelCard` (cancel button only when `booked`, EXPRESS tag only when express).

## 7. Next steps: beautification

Everything visual lives in `src/index.css`.

- **Palette:** change the variables in `:root`. `--ink` (navy) is the main colour, `--tape` (yellow) is the accent used on the logo, active nav link, express tag and card top edge.
- **Fonts:** Sora (headings) and Public Sans (body) are loaded in `index.html`. Swap the Google Fonts link and the two `--font-*` variables.
- **Status colours:** the colour map is the `STATUS_STYLES` object at the top of `ParcelCard.jsx`.
- **Ideas to try:**
  - A hero illustration or photo on the login panel (replace the `.route` list in `LoginPage.jsx`).
  - Skeleton cards instead of the spinner on My parcels.
  - A dark mode by redefining the variables under `@media (prefers-color-scheme: dark)`.
  - A timeline view on each parcel with timestamps once the backend stores status history.
  - Page transitions, kept subtle and respecting `prefers-reduced-motion`.
- **Accessibility checks:** keep visible focus outlines, make sure the colour pairs keep enough contrast if you change the palette, and test every page at 360px wide.

## 8. Deploy

`npm run build` creates `dist/`. Host it on any static host (Netlify, Vercel, GitHub Pages). Set `VITE_API_URL` to your deployed API at build time, and add a rewrite of all paths to `index.html` so client-side routes work on refresh.
