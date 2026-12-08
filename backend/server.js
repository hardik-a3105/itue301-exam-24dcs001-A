require('dotenv').config();

const connectDB = require('./config/db');
const app = require('./app');
require('./listeners/notificationListener'); // register the event listener ONCE at start-up

const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');

const PORT = process.env.PORT || 5000;

async function start() {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`[CONFIG] Missing required environment variable(s): ${missing.join(', ')}. Copy .env.example to .env.`);
    process.exit(1);
  }

  await connectDB(process.env.MONGO_URI);
  await Promise.all([Customer.init(), Hub.init(), Parcel.init()]); // make sure unique/compound indexes exist

  const server = app.listen(PORT, () => console.log(`[SERVER] SwiftParcel API listening on http://localhost:${PORT}/api/v1`));

  const shutdown = (signal) => {
    console.log(`[SERVER] ${signal} received, shutting down`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => console.error('[PROCESS] Unhandled rejection:', reason));

start().catch((err) => {
  console.error('[SERVER] Failed to start:', err.message);
  process.exit(1);
});
