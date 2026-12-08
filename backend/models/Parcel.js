const mongoose = require('mongoose');
const { SERVICE_TYPES, STATUSES } = require('../utils/constants');

const parcelSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: [true, 'Tracking ID is required'], unique: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: [true, 'Customer is required'] },
    originHubId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub', required: [true, 'Origin hub is required'] },
    destinationCity: { type: String, required: [true, 'Destination city is required'], trim: true },
    weightKg: {
      type: Number,
      required: [true, 'Weight is required'],
      min: [0.1, 'Weight must be at least 0.1 kg'],
      max: [30, 'Weight must be at most 30 kg'],
    },
    serviceType: {
      type: String,
      enum: { values: SERVICE_TYPES, message: 'Service type must be standard or express' },
      default: 'standard',
    },
    charge: { type: Number, required: [true, 'Charge is required'], min: [0, 'Charge cannot be negative'] },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Invalid parcel status' },
      default: 'booked',
    },
  },
  { timestamps: true, collection: 'Parcel' }
);

// Supports GET /parcels/my (filter by customer, newest first) without an in-memory sort.
parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema);
