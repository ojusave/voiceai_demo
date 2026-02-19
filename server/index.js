require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Static frontend
app.use(express.static(path.join(__dirname, '../public')));

// API routes
app.use('/api/token', require('./routes/token'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/session', require('./routes/session'));
app.use('/api/inworld', require('./routes/inworld'));

// Health check for Render
app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Voice AI demo → http://localhost:${PORT}`);
});
