const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'], maxAge: 600 }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

app.use('/api', require('./routes/public'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/staff', require('./routes/staff'));

app.use(notFoundHandler);
app.use(errorHandler);
module.exports = app;
