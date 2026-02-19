// GET /api/inworld/status — Inworld graph config (URL + key set) for debugging
const express = require('express');
const router = express.Router();
const { getStatus } = require('../services/inworld');

router.get('/status', async (_req, res) => {
  try {
    const result = await getStatus();
    res.json(result);
  } catch (err) {
    console.error('Inworld status error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Keep /debug as alias for backwards compatibility
router.get('/debug', async (_req, res) => {
  try {
    const result = await getStatus();
    res.json(result);
  } catch (err) {
    console.error('Inworld status error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
