// npm run seed  -> idempotent: creates hubs + demo accounts (including the agent) if missing.
require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');

const hubs = [
  { name: 'Vadodara Central Hub', city: 'Vadodara', pincode: '390001', isOperational: true },
  { name: 'Ahmedabad Gateway Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
  { name: 'Surat Textile Hub', city: 'Surat', pincode: '395003', isOperational: true },
  { name: 'Rajkot Depot (under maintenance)', city: 'Rajkot', pincode: '360001', isOperational: false },
];

const users = [
  { name: 'Demo Agent', email: 'agent@swiftparcel.com', password: 'Agent@123', phone: '9000000001', role: 'agent' },
  { name: 'Demo Admin', email: 'admin@swiftparcel.com', password: 'Admin@123', phone: '9000000002', role: 'admin' },
  { name: 'Demo Customer', email: 'customer@swiftparcel.com', password: 'Customer@123', phone: '9000000003', role: 'customer' },
];

(async () => {
  try {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing in .env');
    await mongoose.connect(process.env.MONGO_URI);

    for (const h of hubs) {
      await Hub.updateOne({ name: h.name }, { $setOnInsert: h }, { upsert: true });
    }
    for (const u of users) {
      const exists = await Customer.findOne({ email: u.email });
      if (!exists) await Customer.create({ ...u, password: await bcrypt.hash(u.password, 10) });
    }

    console.log(`[SEED] Hubs: ${await Hub.countDocuments()}, Customers: ${await Customer.countDocuments()}`);
    console.log('[SEED] Agent    : agent@swiftparcel.com    / Agent@123');
    console.log('[SEED] Admin    : admin@swiftparcel.com    / Admin@123');
    console.log('[SEED] Customer : customer@swiftparcel.com / Customer@123');
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
