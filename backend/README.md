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

## Task 5(b) - Response-time evidence (GET /api/v1/hubs, Postman)
Fill in with YOUR Postman measurements (`npm run smoke` prints a table you can cross-check):

| Run | MISS (ms) | HIT (ms) |
|-----|-----------|----------|
| 1   |           |          |
| 2   |           |          |
| 3   |           |          |
| **Average** |   |          |

Interpretation: _(one sentence, e.g. "HIT responses are served from process memory without a MongoDB round trip, so they are consistently faster than MISS responses.")_

## Task 5(c) - Asynchronous notification evidence
Paste the console output from your own run. Expected shape (the 201 is logged BEFORE `[NOTIFY] done`):
```
[NOTIFY] start 2026-12-08T08:13:33.464Z - tracking=SP... city=Pune to=customer@swiftparcel.com
[POST] [/api/v1/parcels] [201] [28.9 ms]
[NOTIFY] done  2026-12-08T08:13:35.464Z - SMS/email sent for SP...
```

## Task 5(d) - Scaling analysis (3 instances behind a load balancer)
`node-cache` lives in each process's own memory, so the 3 instances hold 3 separate caches: when an agent toggles a hub on instance A, only A's cache is invalidated and B and C keep serving stale hubs for up to 60 s (and the hit ratio is fragmented). Replace it with a shared **Redis** cache (same `hubs:all` key, TTL and `DEL` on update).
The in-process `EventEmitter` only notifies listeners in the instance that handled the request, and a queued notification is lost if that instance crashes or restarts before finishing; replace it with a durable **message queue** (RabbitMQ / BullMQ on Redis / SQS) consumed by separate workers with retries.
Both changes move state out of the process, making each API instance stateless (JWT auth is already stateless), so any instance can serve any request and instances can be added or removed freely.
