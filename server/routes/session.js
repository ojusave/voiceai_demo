// POST /api/session — no-op for SimpleSendText (sessions are auto-managed)
const express = require('express');
const router = express.Router();

router.post('/', (_req, res) => {
  res.json({ ok: true });
});

module.exports = router;
