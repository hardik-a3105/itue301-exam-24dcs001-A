const mongoose = require('mongoose');
const { ROLES } = require('../utils/constants');

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // never returned by queries unless explicitly requested
    },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: { values: ROLES, message: 'Role must be one of: customer, agent, admin' },
      default: 'customer',
    },
  },
  { timestamps: true, collection: 'Customer' }
);

// Safety net: the password hash can never leak through res.json().
customerSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Customer', customerSchema);
