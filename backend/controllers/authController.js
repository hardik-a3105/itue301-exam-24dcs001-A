const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');

const SALT_ROUNDS = 10;

const signToken = (customer) =>
  jwt.sign({ id: customer._id.toString(), role: customer.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });

// POST /api/v1/auth/register  (public) - role is ALWAYS 'customer'; any client-sent role is ignored.
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body || {};

  const errors = [];
  if (typeof name !== 'string' || !name.trim()) errors.push('name is required');
  if (typeof email !== 'string' || !email.trim()) errors.push('email is required');
  if (typeof password !== 'string' || password.length < 6) errors.push('password must be at least 6 characters');
  if (errors.length) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }

  const hashed = await bcrypt.hash(password, SALT_ROUNDS);
  // Duplicate email -> Mongo error 11000 -> mapped to 409 by errorHandler.
  const customer = await Customer.create({ name, email, password: hashed, phone, role: 'customer' });

  res.status(201).json({ success: true, message: 'Registration successful', customer });
});

// POST /api/v1/auth/login  (public) - returns JWT { id, role } valid for 1h.
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw new HttpError(400, 'email and password are required');
  }

  const customer = await Customer.findOne({ email: email.toLowerCase().trim() }).select('+password');
  const ok = customer && (await bcrypt.compare(password, customer.password));
  if (!ok) throw new HttpError(401, 'Invalid email or password'); // same message: no user enumeration

  const token = signToken(customer);
  res.status(200).json({
    success: true,
    token,
    role: customer.role,
    customer, // toJSON strips the password hash
  });
});

// GET /api/v1/auth/me  (protected) - lets the frontend restore a session from a stored token.
exports.me = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.user.id);
  if (!customer) throw new HttpError(401, 'Account no longer exists');
  res.status(200).json({ success: true, role: customer.role, customer });
});
