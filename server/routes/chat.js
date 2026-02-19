// POST /api/chat — transcript → Inworld character reply → Rime TTS
const express = require('express');
const router = express.Router();
const { sendText } = require('../services/inworld');
const { synthesize } = require('../services/rime');

const log = (...args) => console.log('[Chat]', ...args);

router.post('/', async (req, res) => {
  const { text, sessionId } = req.body || {};
  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: 'Missing text' });
  }

  const userText = String(text).trim();
  log('incoming:', userText);

  try {
    log('calling Inworld...');
    const iw = await sendText(userText);
    const replyText = (iw.textList || []).join(' ') || '...';
    log('Inworld reply length:', replyText.length);

    let audioBase64 = null;
    if (replyText !== '...') {
      log('calling Rime TTS...');
      audioBase64 = await synthesize(replyText);
      log('Rime done, audio length:', audioBase64 ? audioBase64.length : 0);
    }

    res.json({
      replyText,
      audioBase64,
      sessionId: iw.sessionId,
    });
  } catch (err) {
    log('error:', err.message);
    console.error('[Chat]', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
