const express = require('express');
const citiesRouter = require('./routes/cities.route');

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/', citiesRouter);

// 404 handler
app.use((req, res) => res.status(404).json({ error: 'Not Found', path: req.originalUrl }));

// error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

module.exports = app;
