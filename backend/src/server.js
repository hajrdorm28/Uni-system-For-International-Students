const mongoose = require('mongoose');
const config = require('./config/env');
const app = require('./app');

mongoose.connect(config.mongoUri).then(() => {
  const server = app.listen(config.port, () => console.log(`API listening on :${config.port} (${config.env})`));
  const stop = () => server.close(() => mongoose.disconnect().then(() => process.exit(0)));
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}).catch((e) => { console.error('Database connection failed:', e.message); process.exit(1); });
