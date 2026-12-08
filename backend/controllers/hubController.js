const Hub = require('../models/Hub');
const { cache, CACHE_KEYS } = require('../config/cache');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/v1/hubs (public) - cache-aside with node-cache, 60 s TTL, X-Cache: HIT | MISS
exports.getHubs = asyncHandler(async (req, res) => {
  const cached = cache.get(CACHE_KEYS.HUBS_ALL);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.status(200).json({ success: true, count: cached.length, hubs: cached });
  }

  const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
  cache.set(CACHE_KEYS.HUBS_ALL, hubs);
  res.set('X-Cache', 'MISS');
  res.status(200).json({ success: true, count: hubs.length, hubs });
});

// PATCH /api/v1/hubs/:id (agent) - toggles isOperational, then invalidates the cache.
exports.toggleHub = asyncHandler(async (req, res) => {
  const hub = await Hub.findById(req.params.id); // invalid ObjectId -> CastError -> 400
  if (!hub) throw new HttpError(404, 'Hub not found');

  hub.isOperational = !hub.isOperational;
  await hub.save();

  cache.del(CACHE_KEYS.HUBS_ALL); // next GET /hubs is a MISS and shows the updated hub

  res.status(200).json({
    success: true,
    message: `Hub is now ${hub.isOperational ? 'operational' : 'not operational'}`,
    hub,
  });
});
