const mongoose = require('mongoose');

async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`[DB] MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
}

module.exports = connectDB;
