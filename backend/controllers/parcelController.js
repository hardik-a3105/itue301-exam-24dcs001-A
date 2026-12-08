const mongoose = require('mongoose');
const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateCharge } = require('../utils/charge');
const { generateTrackingId } = require('../utils/trackingId');
const { FLOW, STATUSES } = require('../utils/constants');

const HUB_FIELDS = 'name city';

// :id may be a MongoDB _id OR a trackingId (SP...), so the frontend can pass either.
// A malformed _id throws CastError, which the error handler maps to 400.
async function findParcelByParam(idParam) {
  if (/^SP\d+$/.test(idParam)) return Parcel.findOne({ trackingId: idParam });
  return Parcel.findById(idParam);
}

// POST /api/v1/parcels (customer)
exports.createParcel = asyncHandler(async (req, res) => {
  const { originHubId, destinationCity, weightKg } = req.body;
  const serviceType = req.body.serviceType || 'standard';

  // (a) origin hub must exist and be operational
  const hub = mongoose.isValidObjectId(originHubId) ? await Hub.findById(originHubId) : null;
  if (!hub) throw new HttpError(400, 'Origin hub does not exist');
  if (!hub.isOperational) throw new HttpError(400, 'Origin hub is not operational');

  const customer = await Customer.findById(req.user.id).select('email name');
  if (!customer) throw new HttpError(401, 'Account no longer exists');

  // (b) charge is computed on the server; any client-sent charge/status/trackingId is ignored
  const charge = calculateCharge(weightKg, serviceType);

  // (c) unique trackingId; retry on the (very unlikely) collision
  let parcel;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      parcel = await Parcel.create({
        trackingId: generateTrackingId(),
        customerId: customer._id,
        originHubId: hub._id,
        destinationCity,
        weightKg,
        serviceType,
        charge,
      });
      break;
    } catch (err) {
      const isTrackingCollision = err.code === 11000 && err.keyPattern && err.keyPattern.trackingId;
      if (!isTrackingCollision || attempt === 3) throw err;
    }
  }

  await parcel.populate('originHubId', HUB_FIELDS);

  // Fire-and-forget: listeners run in the background, the response below is NOT delayed.
  try {
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer.email,
    });
  } catch (err) {
    console.error('[EVENTS] emit failed:', err);
  }

  // (d) 201
  res.status(201).json({ success: true, message: 'Parcel booked', trackingId: parcel.trackingId, parcel });
});

// GET /api/v1/parcels/my (customer) - own parcels, newest first
exports.getMyParcels = asyncHandler(async (req, res) => {
  const parcels = await Parcel.find({ customerId: req.user.id })
    .sort({ createdAt: -1 })
    .populate('originHubId', HUB_FIELDS)
    .lean();
  res.status(200).json({ success: true, count: parcels.length, parcels });
});

// PATCH /api/v1/parcels/:id/cancel (owner only)
exports.cancelParcel = asyncHandler(async (req, res) => {
  const parcel = await findParcelByParam(req.params.id);
  if (!parcel) throw new HttpError(404, 'Parcel not found');

  if (parcel.customerId.toString() !== req.user.id) {
    throw new HttpError(403, 'You can only cancel your own parcels');
  }
  if (parcel.status !== 'booked') {
    throw new HttpError(400, `Only booked parcels can be cancelled (current status: ${parcel.status})`);
  }

  const updated = await Parcel.findOneAndUpdate(
    { _id: parcel._id, status: 'booked' },
    { $set: { status: 'cancelled' } },
    { new: true, runValidators: true }
  ).populate('originHubId', HUB_FIELDS);
  if (!updated) throw new HttpError(409, 'Parcel changed. Refresh and try again.');

  res.status(200).json({ success: true, message: 'Parcel cancelled', parcel: updated });
});

// PATCH /api/v1/parcels/:id/status (agent) - forward-only: booked > in-transit > out-for-delivery > delivered
// Body is optional. With no body the parcel moves to the next status; with { status } that
// value must be exactly the next status (backward or skipped moves -> 400).
exports.updateStatus = asyncHandler(async (req, res) => {
  const parcel = await findParcelByParam(req.params.id);
  if (!parcel) throw new HttpError(404, 'Parcel not found');

  const requested = req.body && req.body.status;
  if (requested !== undefined && !STATUSES.includes(requested)) {
    throw new HttpError(400, `status must be one of: ${STATUSES.join(', ')}`);
  }

  if (parcel.status === 'cancelled') throw new HttpError(400, 'Cancelled parcels cannot be updated');

  const currentIndex = FLOW.indexOf(parcel.status);
  if (currentIndex === FLOW.length - 1) throw new HttpError(400, 'Parcel is already delivered');

  const nextStatus = FLOW[currentIndex + 1];
  if (requested !== undefined && requested !== nextStatus) {
    throw new HttpError(
      400,
      `Invalid status change: ${parcel.status} -> ${requested}. Only forward, one step at a time (next allowed: ${nextStatus})`
    );
  }

  const updated = await Parcel.findOneAndUpdate(
    { _id: parcel._id, status: parcel.status },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  ).populate('originHubId', HUB_FIELDS);
  if (!updated) throw new HttpError(409, 'Parcel changed. Refresh and try again.');

  res.status(200).json({ success: true, message: `Parcel moved to ${nextStatus}`, parcel: updated });
});

// ---- Extra endpoints (beyond the required 8) used by the frontend ----

// GET /api/v1/parcels (agent/admin) - all parcels, optional ?status= filter, for the Agent Panel
exports.getAllParcels = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) throw new HttpError(400, 'Invalid status filter');
    filter.status = req.query.status;
  }
  const parcels = await Parcel.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('originHubId', HUB_FIELDS)
    .populate('customerId', 'name email')
    .lean();
  res.status(200).json({ success: true, count: parcels.length, parcels });
});

// GET /api/v1/parcels/track/:trackingId (public) - limited, non-personal tracking info
exports.trackParcel = asyncHandler(async (req, res) => {
  const parcel = await Parcel.findOne({ trackingId: req.params.trackingId })
    .populate('originHubId', HUB_FIELDS)
    .lean();
  if (!parcel) throw new HttpError(404, 'No parcel found with that tracking ID');

  res.status(200).json({
    success: true,
    parcel: {
      trackingId: parcel.trackingId,
      status: parcel.status,
      serviceType: parcel.serviceType,
      destinationCity: parcel.destinationCity,
      originHub: parcel.originHubId,
      createdAt: parcel.createdAt,
      updatedAt: parcel.updatedAt,
    },
  });
});
