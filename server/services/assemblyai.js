// AssemblyAI — Universal Streaming (v3) temporary token for client-side STT

async function getStreamingToken(expiresInSeconds = 480) {
  const key = process.env.ASSEMBLYAI_API_KEY;
  if (!key) throw new Error('ASSEMBLYAI_API_KEY is not set');

  const url = `https://streaming.assemblyai.com/v3/token?expires_in_seconds=${expiresInSeconds}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: key },
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`AssemblyAI token failed: ${res.status} ${t}`);
  }

  return res.json(); // { token, expires_in_seconds }
}

module.exports = { getStreamingToken };
