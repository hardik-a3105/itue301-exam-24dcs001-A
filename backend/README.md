# SwiftParcel Backend (Express + MongoDB)

REST API for the SwiftParcel Courier Booking & Tracking System (ITUE301 Set A).
Full setup, API reference and frontend integration: see **backend-guide.md** (shipped alongside this zip).

## Quick start
```bash
npm install
cp .env.example .env        # (a ready-to-use .env is already included for local dev)
npm run seed                # 4 hubs (1 non-operational) + demo agent/admin/customer accounts
npm start                   # or: node server.js   ->  http://localhost:5000/api/v1
npm run smoke               # optional: 48 automated checks + MISS/HIT timing table
```
Requires Node 18+ and a running MongoDB (local `mongod` or an Atlas URI in `MONGO_URI`).

## Task 3 - Richardson Maturity Model
**Level 2.** The API models resources as nouns (`/hubs`, `/parcels`, `/auth`) and uses the correct HTTP verbs (GET/POST/PATCH) with meaningful status codes (200, 201, 400, 401, 403, 404, 409, 500).
It does not reach Level 3 because responses carry no hypermedia (HATEOAS) links telling the client which actions are available next.

## Task 4 - Database validation evidence

Verified against the running API on 2026-12-08: registering the already-seeded customer email triggers MongoDB duplicate-key error code 11000, which the global error handler maps to HTTP 409 without exposing the raw database error or password hash.

```http
POST /api/v1/auth/register
Content-Type: application/json

{"name":"Duplicate Demo","email":"customer@swiftparcel.com","password":"Customer@123"}
```

Actual response:

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"success":false,"message":"Email is already registered"}
```

Database inspection also confirmed the unique `trackingId_1` index and compound `customerId_1_createdAt_-1` index on `Parcel`, plus four seeded hubs including the non-operational Rajkot depot.

## Task 5(b) - Response-time evidence (GET /api/v1/hubs)

Measured on 2026-12-08 by `npm run smoke` using Node fetch against the running API (not Postman). Each pair follows an authenticated hub toggle to invalidate `hubs:all`; the script restores the hub's original state afterwards. Timings are client-observed milliseconds until response headers arrive.

| Run | MISS (ms) | HIT (ms) |
|-----|-----------|----------|
| 1   | 2.5       | 1.1      |
| 2   | 2.3       | 0.8      |
| 3   | 2.4       | 0.8      |
| **Average** | **2.4** | **0.9** |

HIT responses averaged 0.9 ms versus 2.4 ms for MISS responses because cached reads avoid the MongoDB round trip.

Required Postman evidence is still pending: log in as the seeded agent, PATCH an operational hub, GET `/api/v1/hubs` once for MISS and again for HIT, and record Postman's displayed response times; repeat for three pairs and toggle the hub once more to restore its state. Check `X-Cache` for each GET. Replace or supplement the automated table with those six actual Postman measurements and their averages.

## Task 5(c) - Asynchronous notification evidence
Actual console output captured on 2026-12-08 using the existing Express app, MongoDB, request logger, and registered notification listener in a local verification process:
```
[NOTIFY] start 2026-12-08T08:40:23.495Z - tracking=SP17967192234760454 city=Pune to=customer@swiftparcel.com
[POST] [/api/v1/parcels] [201] [27.8 ms]
BOOKING_RESPONSE 201 30.2 ms
[NOTIFY] done  2026-12-08T08:40:25.504Z - SMS/email sent for SP17967192234760454
```

The request completed in 27.8 ms on the server (30.2 ms observed by the client), before notification completion roughly 2 seconds after its start; the awaited timer yields to the event loop instead of delaying the API response.

## Task 5(d) - Scaling analysis (3 instances behind a load balancer)
`node-cache` lives in each process's own memory, so the 3 instances hold 3 separate caches: when an agent toggles a hub on instance A, only A's cache is invalidated and B and C keep serving stale hubs for up to 60 s (and the hit ratio is fragmented). Replace it with a shared **Redis** cache (same `hubs:all` key, TTL and `DEL` on update).
The in-process `EventEmitter` only notifies listeners in the instance that handled the request, and a queued notification is lost if that instance crashes or restarts before finishing; replace it with a durable **message queue** (RabbitMQ / BullMQ on Redis / SQS) consumed by separate workers with retries.
Both changes move state out of the process, making each API instance stateless (JWT auth is already stateless), so any instance can serve any request and instances can be added or removed freely.
