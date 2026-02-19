// Rime TTS — convert text to MP3 audio
const log = (...args) => console.log('[Rime]', ...args);

async function synthesize(text) {
  const key = process.env.RIME_API_KEY;
  if (!key) throw new Error('RIME_API_KEY is not set');

  const speaker = process.env.RIME_VOICE_ID || process.env.RIME_SPEAKER || 'luna';
  const modelId = process.env.RIME_MODEL || 'arcana';
  const lang = process.env.RIME_LANG || 'eng';
  const chunk = String(text).slice(0, 1000);
  if (!chunk.trim()) throw new Error('No text to synthesize');

  log('synthesizing', chunk.length, 'chars, speaker:', speaker);
  const res = await fetch('https://users.rime.ai/v1/rime-tts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'audio/mp3',
    },
    body: JSON.stringify({
      text: chunk,
      speaker,
      modelId,
      lang,
      samplingRate: 22050,
      speedAlpha: 1.0,
      reduceLatency: true,
    }),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Rime TTS failed: ${res.status} ${t}`);
  }

  const buf = await res.arrayBuffer();
  const base64 = Buffer.from(buf).toString('base64');
  log('done, audio size:', base64.length, 'base64 chars');
  return base64;
}

module.exports = { synthesize };
