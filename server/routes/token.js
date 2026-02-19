// GET /api/token — AssemblyAI temporary streaming token
const express = require('express');
const router = express.Router();
const { getStreamingToken } = require('../services/assemblyai');

router.get('/', async (_req, res) => {
  try {
    console.log('[Token] AssemblyAI token requested');
    const data = await getStreamingToken(480);
    res.json({ token: data.token });
  } catch (err) {
    console.error('[Token] error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
