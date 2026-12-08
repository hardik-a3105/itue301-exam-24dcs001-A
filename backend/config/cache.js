const NodeCache = require('node-cache');

// 60-second TTL. NOTE: this cache lives inside ONE Node process (see README, scaling analysis).
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

const CACHE_KEYS = { HUBS_ALL: 'hubs:all' };

module.exports = { cache, CACHE_KEYS };
