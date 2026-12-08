# SwiftParcel

**ITUE301 Exam | Roll: 24DCS001 | Batch: A**

A courier booking and tracking app built with React, Vite, Express and MongoDB. Customers book and track parcels, agents update deliveries, and admins view users and manage hubs.

## Project folders

- [frontend/](./frontend) - React application
- [backend/](./backend) - Express API and MongoDB models
- [.env.example](./.env.example) - Environment variable reference

## How to run

Install Node.js 18+ and start MongoDB, or use a MongoDB Atlas connection.

**Backend** - run from the project root:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set `MONGO_URI` and a random `JWT_SECRET` in `backend/.env`, then run:

```powershell
npm run seed
npm start
```

**Frontend** - open another terminal at the project root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend: http://localhost:5173  
API: http://localhost:5000/api/v1

Set `VITE_API_URL` to the API address and `CLIENT_URL` to the frontend origin. Do not commit actual `.env` files.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Customer | customer@swiftparcel.com | Customer@123 |
| Agent | agent@swiftparcel.com | Agent@123 |
| Admin | admin@swiftparcel.com | Admin@123 |

The seed script creates these accounts and four hubs, including one non-operational hub. Public registration always creates a customer.

## Richardson Maturity Model

**Level 2:** the API uses resource URLs, HTTP methods such as GET, POST and PATCH, and appropriate status codes.  
It is not Level 3 because responses do not include HATEOAS links for the next available actions.

## Bundle-size comparison

Measured using `npm run build` on the same UI, first with a static AgentPanel import and then with `React.lazy` and `Suspense` restored.

| Build | Main JS | Gzip | Separate AgentPanel chunk |
|---|---:|---:|---|
| Before lazy loading | 186.89 kB | 60.21 kB | None |
| After lazy loading | 183.52 kB | 59.49 kB | 3.60 kB |

Lazy loading reduces the main bundle by 3.37 kB and loads agent tools only when needed.

## Cache timing

The hub list is cached with `node-cache` for 60 seconds. `X-Cache` shows `MISS` for a database read and `HIT` for a cached read. Updating a hub clears the cache.

These are actual automated Node-fetch measurements, **not Postman timings**:

| Run | MISS (ms) | HIT (ms) |
|---|---:|---:|
| 1 | 2.5 | 1.1 |
| 2 | 2.3 | 0.8 |
| 3 | 2.4 | 0.8 |
| Average | 2.4 | 0.9 |

Cached requests were faster because they avoided a MongoDB round trip.

## Background notification

A shared custom EventEmitter sends a `parcel-booked` event after booking. Its listener simulates a two-second SMS notification, catches errors, and does not delay the API response.

Actual console output:

```text
[NOTIFY] start 2026-12-08T08:40:23.495Z - tracking=SP17967192234760454 city=Pune to=customer@swiftparcel.com
[POST] [/api/v1/parcels] [201] [27.8 ms]
[NOTIFY] done  2026-12-08T08:40:25.504Z - SMS/email sent for SP17967192234760454
```

The API returned 201 before the notification finished.

## Scaling to three instances

Each instance has its own cache, so an update on one instance can leave stale data on the others; use shared Redis caching instead.  
In-process events can be lost when an instance crashes; use a durable queue such as BullMQ or RabbitMQ with separate workers and retries.  
Keep API instances stateless by storing records in MongoDB, shared cache data in Redis, and background jobs in the queue.

## Testing and validation

Run `npm run smoke` inside the backend while the server is running, and `npm run build` inside the frontend. All 48 API smoke checks and the production build passed.

Example: registering an existing email returns **409 Conflict** instead of a raw database error:

```json
{"success":false,"message":"Email is already registered"}
```

**Submission evidence still to add:** build-output screenshot, Slow 3G Network screenshot, Postman/Thunder Client endpoint tests, and three MISS/three HIT timings recorded in Postman.
