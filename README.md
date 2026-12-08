# SwiftParcel — ITUE301 Practical Examination

**Roll number:** 24DCS001 · **Batch:** A

Courier booking and tracking platform built with React, Vite, Express and MongoDB.

## Repository structure

- [frontend/](./frontend): React pages, reusable parcel cards, role-based routing and lazy-loaded agent/admin tools.
- [backend/](./backend): REST API, JWT authentication, Mongoose models, cache and asynchronous notifications.
- [.env.example](./.env.example): environment variable reference; each application also has its own example.

## Run locally

Prerequisites: Node.js 18+ (Node.js 24 used for verification), npm, and MongoDB running locally or an Atlas connection URI.

From the repository root, open a PowerShell terminal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit .env: set MONGO_URI and replace JWT_SECRET with a long random secret.
npm run seed
npm start
```

In a second terminal from the repository root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

- Frontend: http://localhost:5173
- API base: http://localhost:5000/api/v1
- Health: http://localhost:5000/api/v1/health
- Use `127.0.0.1` in the local MongoDB URI. Set `CLIENT_URL` to the frontend origin; multiple origins are comma-separated.
- Never commit actual environment files or credentials. Demo accounts are for local examination use only.

| Role | Email | Password | Landing page |
|---|---|---|---|
| Customer | customer@swiftparcel.com | Customer@123 | `/my-parcels` |
| Agent | agent@swiftparcel.com | Agent@123 | `/agent` |
| Admin | admin@swiftparcel.com | Admin@123 | `/admin` |

The seed script creates four hubs, including a non-operational hub, and creates demo accounts directly in MongoDB. Public registration always creates customers.

## Features and API

Customers book parcels, see a live price estimate, filter their parcels and cancel booked shipments. Agents manage parcels and hubs on separate pages. Admins see live totals, view parcels and registered users, and manage hubs. Admins cannot book customer shipments or advance parcel status (agent-only).

Charge: `Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1))`. A 2 kg express parcel costs ₹135; the server ignores client-supplied charge values.

| Method | Endpoint under `/api/v1` | Access |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| GET | `/hubs` | Public |
| PATCH | `/hubs/:id` | Agent/admin |
| POST | `/parcels` | Customer |
| GET | `/parcels/my` | Customer |
| PATCH | `/parcels/:id/cancel` | Customer owner, booked only |
| PATCH | `/parcels/:id/status` | Agent, next status only |
| GET | `/parcels` | Agent/admin |
| GET | `/parcels/track/:trackingId` | Public |
| GET | `/admin/summary` | Admin |
| GET | `/admin/users` | Admin |
| GET | `/health` | Public |

JWTs carry `id` and `role`, expire in one hour, and are sent as `Authorization: Bearer <token>`. Passwords use bcrypt and are excluded from responses. Request logging is global; protected routes use `authGuard`, role restrictions use `authorize`, validation precedes controller database access, and JSON 404/error handlers are last.

The exact MongoDB collections are `Customer`, `Hub` and `Parcel`, all with timestamps and schema validation. Parcel has a unique tracking ID and compound index `{ customerId: 1, createdAt: -1 }`. Status changes and cancellations use conditional atomic updates to prevent stale writes.

## Richardson Maturity Model

**Level 2:** the API uses resource-oriented URLs, HTTP methods (GET/POST/PATCH), and meaningful HTTP status codes.
It does not reach Level 3 because responses do not supply HATEOAS links describing available next actions.

## Bundle-size measurements — Task 2

Measured with `npm run build` on 2026-12-08 against the final UI. Temporarily changed only the AgentPanel import to static, built, restored `React.lazy` and rebuilt.

| Build | Main JS | Main gzip | Separate AgentPanel chunk |
|---|---:|---:|---|
| Before: static AgentPanel import | 186.89 kB | 60.21 kB | None |
| After: React.lazy + Suspense | 183.52 kB | 59.49 kB | 3.60 kB (gzip 1.58 kB) |

The initial main bundle is 3.37 kB smaller; agent tools and their shared dependencies are deferred until the route needs them. Additional admin and hub tools also produce lazy chunks. Code splitting can slightly increase total JS due to loader overhead.

For production evidence, run `npm run build`, capture its output, then run `npm run preview -- --port 4173 --strictPort`. Allow `http://localhost:4173` in backend `CLIENT_URL`. In browser DevTools Network, disable cache, select Slow 3G, refresh while logged out, then log in as the agent; capture the AgentPanel chunk appearing only as `/agent` opens. Screenshots must be captured separately; they are not included here.

## Cache measurements — Task 5

`node-cache` stores `hubs:all` for 60 seconds. GET sets `X-Cache: MISS` for MongoDB reads or `HIT` for cached reads. Updating a hub deletes the key, making the next GET a MISS with updated data.

Actual automated Node-fetch timings against the running API on 2026-12-08 (milliseconds to response headers; **not Postman measurements**):

| Run | MISS (ms) | HIT (ms) |
|---|---:|---:|
| 1 | 2.5 | 1.1 |
| 2 | 2.3 | 0.8 |
| 3 | 2.4 | 0.8 |
| Average | 2.4 | 0.9 |

HIT responses averaged 0.9 ms versus 2.4 ms for MISS because cached reads avoid a MongoDB round trip.

For the required Postman measurements, log in as an agent, PATCH a hub to invalidate the cache, then GET hubs twice (MISS then HIT); repeat three times and toggle the hub a fourth time to restore its original state. Record Postman's six displayed times and averages as additional evidence.

## Asynchronous notification evidence — Task 5

A custom `ParcelEvents extends EventEmitter` exports one shared instance. After saving a parcel, the controller emits `parcel-booked` with tracking ID, destination city and customer email. The separately registered listener awaits a two-second timer and catches errors; the API does not await it.

Actual captured verification output:

```text
[NOTIFY] start 2026-12-08T08:40:23.495Z - tracking=SP17967192234760454 city=Pune to=customer@swiftparcel.com
[POST] [/api/v1/parcels] [201] [27.8 ms]
BOOKING_RESPONSE 201 30.2 ms
[NOTIFY] done  2026-12-08T08:40:25.504Z - SMS/email sent for SP17967192234760454
```

The response completed before notification completion, demonstrating non-blocking timer-based background work.

## Scaling analysis — three backend instances

Each instance has its own node-cache, so cache entries and invalidations diverge and other instances may serve stale hubs for up to 60 seconds; replace it with shared Redis caching and shared invalidation.
In-process EventEmitter work only runs on the handling instance and is lost on a crash; replace it with a durable queue such as BullMQ/Redis or RabbitMQ and retry-capable workers.
Keep API instances stateless: use JWT authentication, MongoDB for persistent records, Redis for shared cache state, and external queues for background jobs so any instance can handle a request.

## Verification and error evidence

```powershell
# In backend, while the API is running
npm run smoke
# In frontend
npm run build
```

All 48 existing API smoke checks passed, including ownership, role restrictions, validation, charge calculation, status transitions, cache headers and invalidation. Admin-only endpoints were additionally checked for 403 on customer/agent access and 200 on admin access; browser flows and mobile navigation were also verified.

Actual duplicate-email request (`POST /api/v1/auth/register` using seeded customer email) returns HTTP 409:

```json
{"success":false,"message":"Email is already registered"}
```

Mongoose ValidationError maps to 400 with a message list; duplicate key 11000 maps to 409; invalid ObjectId CastError maps to 400. Raw stacks and password hashes are not returned.

Postman/Thunder Client testing and the requested screenshots remain manual submission evidence. See [backend requests](./backend/requests.http) for request examples and the application READMEs for further details.
