const express = require('express');
const cors = require('cors');

const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

const app = express();
app.disable('x-powered-by');

// ORDER MATTERS: requestLogger -> (cors) -> express.json -> routers -> 404 -> error handler
app.use(requestLogger);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins,
    exposedHeaders: ['X-Cache'], // lets browser JS read the cache header
  })
);

app.use(express.json({ limit: '10kb' }));

app.get('/api/v1/health', (req, res) => res.status(200).json({ success: true, message: 'SwiftParcel API is running' }));
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);
app.use('/api/v1/admin', require('./routes/adminRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
