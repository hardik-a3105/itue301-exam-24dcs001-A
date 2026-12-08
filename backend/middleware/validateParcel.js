const { SERVICE_TYPES } = require('../utils/constants');

// Validates POST /parcels body BEFORE any database call. Also normalises the body.
module.exports = function validateParcel(req, res, next) {
  const body = req.body || {};
  const errors = [];

  if (typeof body.originHubId !== 'string' || !body.originHubId.trim()) {
    errors.push('originHubId is required');
  }

  if (typeof body.destinationCity !== 'string' || !body.destinationCity.trim()) {
    errors.push('destinationCity must be a non-empty string');
  }

  const weight = typeof body.weightKg === 'string' && body.weightKg.trim() !== '' ? Number(body.weightKg) : body.weightKg;
  if (typeof weight !== 'number' || !Number.isFinite(weight)) {
    errors.push('weightKg must be a number');
  }

  if (body.serviceType !== undefined && !SERVICE_TYPES.includes(body.serviceType)) {
    errors.push(`serviceType must be one of: ${SERVICE_TYPES.join(', ')}`);
  }

  if (errors.length) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }

  req.body.originHubId = body.originHubId.trim();
  req.body.destinationCity = body.destinationCity.trim();
  req.body.weightKg = weight;
  next();
};
