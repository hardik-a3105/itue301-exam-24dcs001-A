# SwiftParcel Backend Guide

Setup, API reference, frontend integration, evidence checklist, and a roadmap for further development and optimisation.

Stack: **Node.js 18+ · Express 4 · MongoDB + Mongoose 8 · jsonwebtoken · bcrypt · node-cache · Node `events`**

---

## 1. Quick start

```bash
unzip backend.zip && cd backend
npm install
npm run seed      # 4 hubs (1 non-operational) + demo accounts
npm start         # or: node server.js   -> http://localhost:5000/api/v1
npm run smoke     # optional: 48 automated end-to-end checks (server must be running)
```

**Prerequisite: MongoDB.** Use one of:
- Local: install MongoDB Community, start `mongod`, keep `MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel`.
- Atlas (cloud): create a free cluster, add your IP to the allow-list, and paste the connection string into `MONGO_URI`.

**Environment (`.env`)**

| Variable | Purpose | Default in `.env.example` |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string (**required**) | `mongodb://127.0.0.1:27017/swiftparcel` |
| `JWT_SECRET` | Secret used to sign JWTs (**required**, change it!) | placeholder |
| `JWT_EXPIRES_IN` | Token lifetime | `1h` |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS, comma-separated | `http://localhost:5173` |

The server exits with a clear message if `MONGO_URI` or `JWT_SECRET` is missing.

**Demo accounts created by `npm run seed`** (idempotent, safe to re-run)

| Role | Email | Password |
|---|---|---|
| agent | `agent@swiftparcel.com` | `Agent@123` |
| admin | `admin@swiftparcel.com` | `Admin@123` |
| customer | `customer@swiftparcel.com` | `Customer@123` |

The register endpoint can only create `customer` accounts. Agents come from the seed script (or by editing `role` in MongoDB), exactly as the exam hint says.

**Troubleshooting**
- `bcrypt` install fails on Windows or an unusual Node version: install build tools, or swap in `bcryptjs` (same API: change the `require` in `controllers/authController.js` and `scripts/seed.js`).
- `MongooseServerSelectionError`: MongoDB isn't running, or your Atlas IP allow-list / password is wrong.
- Browser shows a CORS error: `CLIENT_URL` must exactly match the frontend origin (scheme + host + port).

---

## 2. Project structure

```
backend/
├── server.js                  # entry: env check, DB connect, index build, listener registration, listen
├── app.js                     # Express app: middleware order, routers, 404, error handler
├── config/
│   ├── db.js                  # Mongoose connection
│   └── cache.js               # node-cache instance (60 s TTL) + cache keys
├── models/                    # Customer.js, Hub.js, Parcel.js  (schema-level validation)
├── middleware/
│   ├── requestLogger.js       # global: [METHOD] [PATH] [STATUS] [ms] via res.on('finish')
│   ├── authGuard.js           # verifies Bearer JWT -> req.user = { id, role } (401)
│   ├── authorize.js           # authorize(...roles) (403)
│   ├── validateParcel.js      # POST /parcels body checks (400, before any DB call)
│   ├── notFound.js            # JSON 404
│   └── errorHandler.js        # global; maps Mongoose/JWT/JSON errors; never leaks stack traces
├── controllers/               # authController, hubController, parcelController (business logic)
├── routes/                    # authRoutes, hubRoutes, parcelRoutes
├── events/parcelEvents.js     # custom EventEmitter subclass, single shared instance
├── listeners/notificationListener.js   # simulated 2 s SMS, errors caught
├── utils/                     # constants (FLOW/enums), charge, trackingId, asyncHandler, HttpError
├── scripts/                   # seed.js, smoke-test.js
├── requests.http              # ready-made requests (VS Code REST Client)
└── README.md                  # exam deliverable text (Richardson level, cache table, scaling answer)
```

**Request pipeline (order matters):**
`requestLogger → cors → express.json → routers (authGuard → authorize → validateParcel → controller) → 404 handler → error handler`

---

## 3. API reference (base `/api/v1`)

All responses are JSON. Errors always look like `{ "success": false, "message": "..." }` (plus `"errors": [...]` for validation failures). Authenticated calls need `Authorization: Bearer <token>`.

| # | Method | Endpoint | Access | Notes |
|---|---|---|---|---|
| 1 | POST | `/auth/register` | Public | bcrypt hash; role forced to `customer`; 409 if email exists |
| 2 | POST | `/auth/login` | Public | JWT `{id, role}`, expires in 1 h |
| 3 | GET | `/hubs` | Public | Cached 60 s; header `X-Cache: HIT \| MISS` |
| 4 | PATCH | `/hubs/:id` | Agent | Toggles `isOperational`, clears cache |
| 5 | POST | `/parcels` | Customer | Server computes charge and trackingId |
| 6 | GET | `/parcels/my` | Customer | Own parcels, newest first, hub populated |
| 7 | PATCH | `/parcels/:id/cancel` | Owner | 403 if not owner; 400 unless `booked` |
| 8 | PATCH | `/parcels/:id/status` | Agent | Forward-only, one step at a time |
| + | GET | `/auth/me` | Any logged-in | Restores a session from a stored token |
| + | GET | `/parcels` | Agent/Admin | All parcels, optional `?status=` (for the Agent Panel) |
| + | GET | `/parcels/track/:trackingId` | Public | Limited, non-personal tracking info |
| + | GET | `/health` | Public | Liveness check |

`:id` on parcel routes accepts either the MongoDB `_id` **or** the `trackingId` (`SP…`), so `ParcelCard`'s `onCancel(trackingId)` works directly.

### Request / response shapes

**POST `/auth/register`**
```jsonc
// body
{ "name": "Alice", "email": "alice@mail.com", "password": "secret12", "phone": "9876543210" }
// 201
{ "success": true, "message": "Registration successful", "customer": { "_id": "...", "name": "Alice", "email": "alice@mail.com", "phone": "...", "role": "customer", "createdAt": "...", "updatedAt": "..." } }
```

**POST `/auth/login`**
```jsonc
// body
{ "email": "alice@mail.com", "password": "secret12" }
// 200
{ "success": true, "token": "<jwt>", "role": "customer", "customer": { "_id": "...", "name": "Alice", "email": "...", "role": "customer" } }
```

**GET `/hubs`** → `200 { success, count, hubs: [{ _id, name, city, pincode, isOperational, ... }] }` with `X-Cache` header.
Use `hubs.filter(h => h.isOperational)` for the BookParcel dropdown.

**POST `/parcels`**
```jsonc
// body (charge/status/trackingId, if sent, are ignored)
{ "originHubId": "<hub _id>", "destinationCity": "Mumbai", "weightKg": 2, "serviceType": "express" }
// 201
{ "success": true, "message": "Parcel booked", "trackingId": "SP17967176134491778",
  "parcel": { "_id": "...", "trackingId": "SP...", "originHubId": { "_id": "...", "name": "...", "city": "..." },
              "destinationCity": "Mumbai", "weightKg": 2, "serviceType": "express", "charge": 135, "status": "booked" } }
```
**Charge rule:** `round((50 + 20 × weightKg) × (express ? 1.5 : 1))`. 2 kg express = ₹135.

**GET `/parcels/my`** → `200 { success, count, parcels: [...] }` (each with `originHubId: { name, city }`).

**PATCH `/parcels/:id/cancel`** → `200 { success, message, parcel }` (the updated parcel: replace it in React state).

**PATCH `/parcels/:id/status`** → body optional.
- No body: moves to the next status.
- `{ "status": "in-transit" }`: must equal the next status exactly; backward or skipped → 400.
- Flow: `booked → in-transit → out-for-delivery → delivered`. Cancelled and delivered parcels are rejected with 400.

### Status codes used

| Code | When |
|---|---|
| 200 / 201 | Success / created |
| 400 | Validation failed, bad ObjectId, hub missing or not operational, illegal status move, cancel when not `booked` |
| 401 | Missing, invalid or expired token; wrong login |
| 403 | Wrong role, or cancelling someone else's parcel |
| 404 | Unknown route / hub / parcel |
| 409 | Duplicate email |
| 500 | Unexpected error (generic message; details only in the server log) |

### Database error mapping (`middleware/errorHandler.js`), for your report

| Source error | Response |
|---|---|
| Mongoose `ValidationError` (e.g. `weightKg: 31`) | `400 { message: "Validation failed", errors: ["Weight must be at most 30 kg"] }` |
| Duplicate key `code 11000` (e.g. same email) | `409 { message: "Email is already registered" }` |
| `CastError` (e.g. `/parcels/abc/cancel`) | `400 { message: "Invalid value for _id" }` |

Quick demos in Postman: register the same email twice (409), `POST /parcels` with `weightKg: 31` (400 list), `PATCH /parcels/abc/cancel` (400).

---

## 4. Frontend ↔ backend integration (React + Vite)

### 4.1 Environment and CORS
Create `frontend/.env`:
```
VITE_API_URL=http://localhost:5000/api/v1
```
The backend's `CLIENT_URL` must equal the Vite dev origin (default `http://localhost:5173`). For production, set `CLIENT_URL` to your deployed frontend URL, and `VITE_API_URL` to the deployed API URL (it is baked in at build time).

Alternative without CORS: add a Vite proxy and call relative `/api/v1/...` URLs:
```js
// vite.config.js
export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://localhost:5000' } } });
```

### 4.2 One small API helper (`src/api.js`)
```js
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export async function apiFetch(path, { method = 'GET', token, body, signal } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;       // 401 -> logout, 400 -> show message, ...
    err.details = data.errors;     // array of validation messages, if any
    throw err;
  }
  return data;
}
```

### 4.3 AuthContext (`src/context/AuthContext.jsx`)
```jsx
import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  // Restore the session after a page refresh
  const [auth, setAuth] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sp_auth')) || { customer: null, token: null, role: null }; }
    catch { return { customer: null, token: null, role: null }; }
  });

  const login = ({ customer, token, role }) => {           // pass the /auth/login response
    const next = { customer, token, role };
    setAuth(next);
    localStorage.setItem('sp_auth', JSON.stringify(next));
  };
  const logout = () => {
    setAuth({ customer: null, token: null, role: null });
    localStorage.removeItem('sp_auth');
  };

  return <AuthContext.Provider value={{ ...auth, login, logout }}>{children}</AuthContext.Provider>;
}
```
Wrap `<App />` in `<AuthProvider>` in `main.jsx`. (The token lives 1 h; a 401 from any call triggers `logout()`.)

### 4.4 LoginPage
```jsx
const { login } = useAuth();
const navigate = useNavigate();

async function handleSubmit(e) {
  e.preventDefault();
  try {
    const data = await apiFetch('/auth/login', { method: 'POST', body: { email, password } });
    login(data);                                   // { success, token, role, customer }
    navigate(data.role === 'agent' ? '/agent' : '/my-parcels');
  } catch (err) { setError(err.message); }        // e.g. "Invalid email or password"
}
```

### 4.5 Protected routes + lazy AgentPanel (`App.jsx`)
```jsx
import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
const AgentPanel = lazy(() => import('./pages/AgentPanel'));   // separate chunk

function ProtectedRoute({ children, role }) {
  const { token, role: myRole } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (role && myRole !== role) return <Navigate to="/my-parcels" replace />;   // non-agents leave /agent
  return children;
}

<Routes>
  <Route path="/" element={<LoginPage />} />
  <Route path="/book" element={<ProtectedRoute><BookParcelPage /></ProtectedRoute>} />
  <Route path="/my-parcels" element={<ProtectedRoute><MyParcelsPage /></ProtectedRoute>} />
  <Route path="/agent" element={
    <ProtectedRoute role="agent">
      <Suspense fallback={<p>Loading agent tools…</p>}><AgentPanel /></Suspense>
    </ProtectedRoute>} />
</Routes>
```

### 4.6 BookParcelPage
```jsx
const [hubs, setHubs] = useState([]);
const [originHubId, setOriginHubId] = useState('');
const [destinationCity, setDestinationCity] = useState('');
const [weightKg, setWeightKg] = useState('');
const [serviceType, setServiceType] = useState('standard');
const [trackingId, setTrackingId] = useState(null);

useEffect(() => {
  apiFetch('/hubs').then((d) => setHubs(d.hubs.filter((h) => h.isOperational))).catch(() => {});
}, []);

// DERIVED during render, NOT stored in state:
const w = Number(weightKg);
const estimate = w > 0 ? Math.round((50 + 20 * w) * (serviceType === 'express' ? 1.5 : 1)) : 0;

async function handleSubmit(e) {
  e.preventDefault();
  try {
    const data = await apiFetch('/parcels', { method: 'POST', token,
      body: { originHubId, destinationCity, weightKg: w, serviceType } });
    setTrackingId(data.trackingId);          // show "Booked! Tracking ID: SP..."
  } catch (err) { setError(err.details?.join(', ') || err.message); }
}
// JSX: <p>Estimated charge: ₹{estimate}</p>
```
The server recomputes the charge, so the estimate is display-only.

### 4.7 MyParcelsPage (loading / error / 401 / filter / cancel)
```jsx
const { token, logout } = useAuth();
const navigate = useNavigate();
const [parcels, setParcels] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState('');
const [statusFilter, setStatusFilter] = useState('All');

useEffect(() => {
  const controller = new AbortController();
  (async () => {
    try {
      const data = await apiFetch('/parcels/my', { token, signal: controller.signal });
      setParcels(data.parcels);
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.status === 401) { logout(); navigate('/'); return; }
      setError('Unable to load your parcels. Please try again.');
    } finally {
      setLoading(false);                      // reset on success AND failure
    }
  })();
  return () => controller.abort();
}, [token]);

// derived at render time; the full array stays in state
const visible = statusFilter === 'All' ? parcels : parcels.filter((p) => p.status === statusFilter);

async function handleCancel(trackingId) {
  try {
    const { parcel } = await apiFetch(`/parcels/${trackingId}/cancel`, { method: 'PATCH', token });
    setParcels((prev) => prev.map((p) => (p.trackingId === parcel.trackingId ? parcel : p)));  // no re-fetch
  } catch (err) { if (err.status === 401) { logout(); navigate('/'); } else alert(err.message); }
}

// <ParcelCard key={p._id} trackingId={p.trackingId} destinationCity={p.destinationCity}
//   weightKg={p.weightKg} serviceType={p.serviceType} status={p.status} charge={p.charge} onCancel={handleCancel} />
```
(Hub name, if you want to show it: `p.originHubId.name`.)

### 4.8 AgentPanel (optional upgrade beyond the "placeholder" the exam asks for)
```jsx
const { parcels } = await apiFetch('/parcels?status=booked', { token });     // agent-only list
await apiFetch(`/parcels/${trackingId}/status`, { method: 'PATCH', token });  // advance one step
await apiFetch(`/hubs/${hubId}`, { method: 'PATCH', token });                 // toggle a hub (invalidates the cache)
```

### 4.9 Integration checklist
1. Backend running (`npm start`) and seeded (`npm run seed`).
2. `frontend/.env` has `VITE_API_URL`; restart `npm run dev` after editing it.
3. Log in as `customer@swiftparcel.com` → Book a parcel → see the tracking ID → My Parcels → Cancel.
4. Log in as `agent@swiftparcel.com` → `/agent` loads (lazy chunk); as a customer `/agent` redirects to `/my-parcels`.
5. A parcel booked by one customer must not appear for another customer.

---

## 5. Collecting the exam evidence

**Task 2 (frontend performance).** `npm run build` before lazy loading, record the main JS size; add `React.lazy`, build again, record again (two-row table in the frontend README). Screenshot the build output showing the `AgentPanel-*.js` chunk. In DevTools → Network, set throttling to *Slow 3G*, load `/`, then open `/agent` and screenshot the chunk loading only then.

**Task 3.** Test every endpoint in Postman/Thunder Client (`requests.http` has them all, and `npm run smoke` proves them automatically). Richardson level is already written in `README.md` (Level 2).

**Task 4.** Show in the report: ValidationError → 400, duplicate email → 409, CastError → 400 (see §3). In Compass or mongosh, show the seeded hubs and the `customerId_1_createdAt_-1` index on `parcels`.

**Task 5(b).** In Postman, call `GET /hubs` → first call after a `PATCH /hubs/:id` is `X-Cache: MISS`, the next ones `HIT`. Record 3 of each into the README table with averages. To get a fresh MISS each time, call `PATCH /hubs/:id` (agent) before every MISS measurement (and toggle back at the end).

**Task 5(c).** Capture the server console around a `POST /parcels`. The required ordering is:
```
[NOTIFY] start <time> ...
[POST] [/api/v1/parcels] [201] [29 ms]     <- response sent, not blocked
[NOTIFY] done  <time> ...                  <- 2 s later
```

---

## 6. Further development roadmap

**Features**
- Admin endpoints: list/create/delete hubs, promote a customer to agent, simple analytics (parcels per status/day).
- Assigning a parcel to a specific agent; status history/audit trail (`statusHistory: [{status, at, by}]`) for a real tracking timeline.
- Pagination + filters on `/parcels/my` and `/parcels` (`?page=1&limit=20&status=booked`).
- Destination-hub selection and distance-based pricing (move `utils/charge.js` rules into config or a DB collection).
- Password reset by email, email verification, profile update (`PATCH /auth/me`).
- Real notifications: swap the simulated delay in `listeners/notificationListener.js` for Twilio / SendGrid / Nodemailer. Only the listener changes; controllers stay untouched.

**Code organisation**
- Add request-schema validation with `zod` or `joi` (replace the hand-written `validateParcel` while keeping the same 400 format).
- Add automated tests (`jest` + `supertest` + `mongodb-memory-server`); `app.js` is exported without `listen()` precisely so tests can import it.
- Add ESLint/Prettier, and a `/api/v1` version folder structure when you introduce v2.

---

## 7. Optimisation and hardening

**Performance**
- Already applied: compound index `{customerId:1, createdAt:-1}` for `/parcels/my`; `.lean()` on read queries; `populate` limited to `name city`; cache-aside on `/hubs`; notification work off the request path.
- Add `compression` middleware (gzip) for JSON responses.
- Paginate every list endpoint; add indexes for new query patterns (`{status:1, createdAt:-1}` for the agent list). Check with `.explain('executionStats')`.
- Cache other hot reads (e.g. public tracking) with short TTLs; always pair a cache key with explicit invalidation on writes.
- Tune the Mongo pool (`maxPoolSize`) under load; measure with `autocannon` or k6.

**Security**
- `helmet` for secure headers; `express-rate-limit` on `/auth/login` and `/auth/register` (brute-force protection).
- Keep `JWT_SECRET` long and random (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`); never commit `.env`.
- Consider short-lived access tokens + refresh tokens in `httpOnly` cookies instead of `localStorage` (XSS resilience); add token revocation on password change.
- Sanitise inputs against NoSQL operator injection (`express-mongo-sanitize`), since request bodies reach Mongo queries.
- Use HTTPS everywhere in production and lock `CLIENT_URL` to your real domain.

**Reliability / observability**
- Replace `console.log` with `pino` (structured JSON logs, request IDs); keep the `requestLogger` format for the exam.
- Add health/readiness checks that verify the DB connection; graceful shutdown is already handled in `server.js` (also close the Mongoose connection there).
- Use a process manager (PM2) or containers (Docker) in production.

**Scaling to 3+ instances (Task 5d in practice)**
- `node-cache` → **Redis** (`ioredis`): same `hubs:all` key, `SET … EX 60`, and `DEL` on update; all instances share one cache.
- In-process `EventEmitter` → **durable queue** (BullMQ on Redis, RabbitMQ or SQS): the API publishes `parcel-booked`, separate worker processes consume with retries and dead-letter handling. Keep the event name and payload so the controller change is one line.
- Keep API instances **stateless**: no sessions in memory (JWT already satisfies this), no local files, config via environment.
- Put a load balancer (Nginx/ALB) in front; use `/api/v1/health` as the health check.

**Deployment sketch**
1. Backend → Render / Railway / a VM, with Atlas as the database; set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `PORT`.
2. Run `npm run seed` once against the production DB (or create the agent manually; remember to change the demo passwords).
3. Frontend → Vercel/Netlify with `VITE_API_URL` pointing at the deployed API; rebuild after changing it.
