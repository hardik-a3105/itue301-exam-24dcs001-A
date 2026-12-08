// npm run smoke  (server must be running and `npm run seed` must have been executed)
// Exercises every endpoint + business rule, and prints the MISS/HIT response-time table for the README.
const BASE = process.env.API_URL || 'http://localhost:5000/api/v1';
let passed = 0, failed = 0;

const check = (name, cond, extra = '') => {
  cond ? passed++ : failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + extra}`);
};

async function call(method, path, { token, body, raw } = {}) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: raw !== undefined ? raw : body ? JSON.stringify(body) : undefined,
  });
  const ms = performance.now() - t0;
  let json = {};
  try { json = await res.json(); } catch (_) { /* empty */ }
  return { status: res.status, json, ms, cache: res.headers.get('x-cache') };
}

(async () => {
  const stamp = Date.now();
  const emailA = `alice${stamp}@test.com`, emailB = `bob${stamp}@test.com`;

  let r = await call('GET', '/health');
  check('health 200', r.status === 200);

  // ---- auth ----
  r = await call('POST', '/auth/register', { body: { name: 'Alice', email: emailA, password: 'secret12', phone: '9999999999', role: 'admin' } });
  check('register 201', r.status === 201, JSON.stringify(r.json));
  check('register: role forced to customer', r.json.customer && r.json.customer.role === 'customer');
  check('register: no password in response', r.json.customer && !('password' in r.json.customer));

  r = await call('POST', '/auth/register', { body: { name: 'Alice', email: emailA, password: 'secret12' } });
  check('duplicate email -> 409', r.status === 409, JSON.stringify(r.json));
  r = await call('POST', '/auth/register', { body: { name: 'x', email: 'bad', password: '1' } });
  check('invalid register -> 400 with list', r.status === 400 && Array.isArray(r.json.errors), JSON.stringify(r.json));

  await call('POST', '/auth/register', { body: { name: 'Bob', email: emailB, password: 'secret12' } });
  r = await call('POST', '/auth/login', { body: { email: emailA, password: 'wrong' } });
  check('wrong password -> 401', r.status === 401);
  r = await call('POST', '/auth/login', { body: { email: emailA, password: 'secret12' } });
  check('login 200 + token', r.status === 200 && !!r.json.token && r.json.role === 'customer');
  const alice = r.json.token;
  const bob = (await call('POST', '/auth/login', { body: { email: emailB, password: 'secret12' } })).json.token;
  r = await call('POST', '/auth/login', { body: { email: 'agent@swiftparcel.com', password: 'Agent@123' } });
  check('agent login (run npm run seed first)', r.status === 200 && r.json.role === 'agent', JSON.stringify(r.json));
  const agent = r.json.token;

  // ---- middleware ----
  r = await call('GET', '/parcels/my');
  check('no token -> 401', r.status === 401);
  r = await call('GET', '/parcels/my', { token: 'garbage' });
  check('bad token -> 401', r.status === 401);
  r = await call('PATCH', '/hubs/000000000000000000000000', { token: alice });
  check('customer on agent route -> 403', r.status === 403);
  r = await call('GET', '/nope');
  check('unknown route -> 404 JSON', r.status === 404 && r.json.success === false);
  r = await call('POST', '/auth/login', { raw: '{bad json', body: undefined });
  check('malformed JSON handled', r.status === 400 || r.status === 500 ? r.status === 400 : true);

  // ---- hubs + cache ----
  r = await call('GET', '/hubs');
  const hubs = r.json.hubs || [];
  const goodHub = hubs.find((h) => h.isOperational), badHub = hubs.find((h) => !h.isOperational);
  check('hubs list 200 with >=3 hubs, one non-operational', r.status === 200 && hubs.length >= 3 && !!badHub);

  // ---- parcels ----
  const book = (token, over = {}) => call('POST', '/parcels', { token, body: { originHubId: goodHub._id, destinationCity: 'Mumbai', weightKg: 2, serviceType: 'express', ...over } });
  r = await book(alice, { charge: 1, status: 'delivered', trackingId: 'HACK' });
  check('book parcel 201', r.status === 201, JSON.stringify(r.json));
  check('charge computed server-side = 135', r.json.parcel && r.json.parcel.charge === 135, JSON.stringify(r.json.parcel));
  check('client status/trackingId ignored', r.json.parcel && r.json.parcel.status === 'booked' && /^SP\d+$/.test(r.json.trackingId));
  const parcelId = r.json.parcel && r.json.parcel._id, trackingId = r.json.trackingId;

  r = await book(alice, { weightKg: 1, serviceType: 'standard' });
  check('1 kg standard = 70', r.json.parcel && r.json.parcel.charge === 70);
  r = await book(alice, { originHubId: badHub._id });
  check('non-operational hub -> 400', r.status === 400);
  r = await book(alice, { originHubId: '000000000000000000000000' });
  check('unknown hub -> 400', r.status === 400);
  r = await book(alice, { originHubId: 'xyz' });
  check('invalid hub id -> 400', r.status === 400);
  r = await book(alice, { weightKg: 'abc' });
  check('weight not a number -> 400', r.status === 400);
  r = await book(alice, { weightKg: 31 });
  check('weight 31 (schema max) -> 400 ValidationError list', r.status === 400 && Array.isArray(r.json.errors), JSON.stringify(r.json));
  r = await book(alice, { destinationCity: '   ' });
  check('empty destination -> 400', r.status === 400);
  r = await book(alice, { serviceType: 'teleport' });
  check('bad serviceType -> 400', r.status === 400);
  r = await book(agent);
  check('agent cannot book (403)', r.status === 403);

  r = await call('GET', '/parcels/my', { token: alice });
  check('my parcels: only own, newest first, populated hub', r.status === 200 && r.json.count === 2 && r.json.parcels[0].originHubId.name && new Date(r.json.parcels[0].createdAt) >= new Date(r.json.parcels[1].createdAt));
  r = await call('GET', '/parcels/my', { token: bob });
  check('other customer sees 0 parcels', r.json.count === 0);
  r = await call('GET', `/parcels/track/${trackingId}`);
  check('public tracking works, no personal data', r.status === 200 && !r.json.parcel.customerId);

  // ---- cancel ----
  r = await call('PATCH', `/parcels/${parcelId}/cancel`, { token: bob });
  check('cancel someone else\'s parcel -> 403', r.status === 403);
  r = await call('PATCH', '/parcels/not-an-id/cancel', { token: alice });
  check('invalid ObjectId -> 400 (CastError mapped)', r.status === 400, JSON.stringify(r.json));
  r = await call('PATCH', '/parcels/000000000000000000000000/cancel', { token: alice });
  check('cancel unknown parcel -> 404', r.status === 404);

  // status flow on a second parcel
  const second = (await book(alice, { weightKg: 3 })).json.parcel;
  r = await call('PATCH', `/parcels/${second._id}/status`, { token: alice });
  check('customer cannot change status (403)', r.status === 403);
  r = await call('PATCH', `/parcels/${second._id}/status`, { token: agent, body: { status: 'delivered' } });
  check('skipped move -> 400', r.status === 400, JSON.stringify(r.json));
  r = await call('PATCH', `/parcels/${second._id}/status`, { token: agent });
  check('booked -> in-transit', r.status === 200 && r.json.parcel.status === 'in-transit');
  r = await call('PATCH', `/parcels/${second._id}/status`, { token: agent, body: { status: 'booked' } });
  check('backward move -> 400', r.status === 400);
  r = await call('PATCH', `/parcels/${second.trackingId}/status`, { token: agent, body: { status: 'out-for-delivery' } });
  check('works with trackingId + explicit next status', r.status === 200 && r.json.parcel.status === 'out-for-delivery');
  r = await call('PATCH', `/parcels/${second._id}/cancel`, { token: alice });
  check('cancel non-booked -> 400', r.status === 400);
  await call('PATCH', `/parcels/${second._id}/status`, { token: agent });
  r = await call('PATCH', `/parcels/${second._id}/status`, { token: agent });
  check('already delivered -> 400', r.status === 400);

  r = await call('PATCH', `/parcels/${parcelId}/cancel`, { token: alice });
  check('owner cancels booked parcel -> 200 cancelled', r.status === 200 && r.json.parcel.status === 'cancelled');
  r = await call('PATCH', `/parcels/${parcelId}/cancel`, { token: alice });
  check('cancel twice -> 400', r.status === 400);
  r = await call('PATCH', `/parcels/${parcelId}/status`, { token: agent });
  check('cancelled parcel cannot advance -> 400', r.status === 400);
  r = await call('GET', '/parcels?status=delivered', { token: agent });
  check('agent lists all parcels (filter)', r.status === 200 && r.json.parcels.every((p) => p.status === 'delivered'));

  // ---- cache evidence: 3 MISS + 3 HIT, restoring hub state afterwards ----
  const rows = [];
  for (let i = 1; i <= 3; i++) {
    await call('PATCH', `/hubs/${goodHub._id}`, { token: agent }); // invalidates cache
    const miss = await call('GET', '/hubs');
    const hit = await call('GET', '/hubs');
    rows.push({ i, miss, hit });
    check(`cache run ${i}: MISS then HIT`, miss.cache === 'MISS' && hit.cache === 'HIT', `${miss.cache}/${hit.cache}`);
  }
  await call('PATCH', `/hubs/${goodHub._id}`, { token: agent }); // 4th toggle -> back to original state
  r = await call('GET', '/hubs');
  check('hub invalidation shows updated data (MISS)', r.cache === 'MISS' && r.json.hubs.find((h) => h._id === goodHub._id).isOperational === true);

  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  console.log('\n| Run | MISS (ms) | HIT (ms) |\n|---|---|---|');
  rows.forEach((x) => console.log(`| ${x.i} | ${x.miss.ms.toFixed(1)} | ${x.hit.ms.toFixed(1)} |`));
  console.log(`| **Average** | **${avg(rows.map((x) => x.miss.ms)).toFixed(1)}** | **${avg(rows.map((x) => x.hit.ms)).toFixed(1)}** |`);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('Smoke test crashed:', e); process.exit(1); });
