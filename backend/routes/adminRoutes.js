const router = require('express').Router();
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const asyncHandler = require('../utils/asyncHandler');
const Customer = require('../models/Customer');
const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');

router.use(authGuard, authorize('admin'));
router.get('/summary', asyncHandler(async (req, res) => {
  const [parcels, customers, agents, hubs] = await Promise.all([
    Parcel.countDocuments(), Customer.countDocuments({ role: 'customer' }),
    Customer.countDocuments({ role: 'agent' }), Hub.countDocuments(),
  ]);
  res.json({ success: true, summary: { parcels, customers, agents, hubs } });
}));
router.get('/users', asyncHandler(async (req, res) => {
  const users = await Customer.find().select('name email phone role createdAt').sort({ createdAt: -1 }).lean();
  res.json({ success: true, users });
}));
module.exports = router;
