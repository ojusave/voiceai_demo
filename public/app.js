// ---- DOM refs ----
const dialogue    = document.getElementById('dialogue');
const liveText    = document.getElementById('liveTranscript');
const tBar        = document.getElementById('transcriptBar');
const micBtn      = document.getElementById('micBtn');
const textInput   = document.getElementById('textInput');
const sendBtn     = document.getElementById('sendBtn');
const statusText  = document.getElementById('statusText');
const statusDot   = document.getElementById('statusDot');

let sessionId = null;   // Inworld session
let recording = false;
let ws = null;          // AssemblyAI WebSocket
let audioCtx = null;
let micStream = null;
let processor = null;
let source = null;

// ---- helpers ----
function setStatus(text, state) {
  statusText.textContent = text;
  statusDot.className = 'status-dot' + (state ? ' ' + state : '');
}

function addMsg(text, cls) {
  const div = document.createElement('div');
  div.className = 'msg ' + cls;
  div.textContent = text;
  dialogue.appendChild(div);
  dialogue.scrollTop = dialogue.scrollHeight;
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// ---- send text to backend ----
async function chat(text) {
  if (!text.trim()) return;
  addMsg(text.trim(), 'player');
  textInput.value = '';
  sendBtn.disabled = true;
  setStatus('AI is thinking...', 'thinking');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim(), sessionId }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || res.statusText);

    if (data.sessionId) sessionId = data.sessionId;

    addMsg(data.replyText || '...', 'npc');

    // Play TTS audio
    if (data.audioBase64) {
      setStatus('NPC is speaking...', 'thinking');
      const audio = new Audio('data:audio/mp3;base64,' + data.audioBase64);
      audio.onended = () => setStatus('Ready — click mic or type', 'ready');
      audio.play().catch(() => setStatus('Ready — click mic or type', 'ready'));
    } else {
      setStatus('Ready — click mic or type', 'ready');
    }
  } catch (err) {
    const msg = err.name === 'AbortError' ? 'Request timed out. Check server logs.' : err.message;
    addMsg('Error: ' + msg, 'error');
    setStatus('Error — try again', '');
  }
  sendBtn.disabled = false;
}

// ---- text input ----
sendBtn.addEventListener('click', () => chat(textInput.value));
textInput.addEventListener('keydown', e => { if (e.key === 'Enter') chat(textInput.value); });

// ---- AssemblyAI streaming via WebSocket ----
function float32ToInt16(float32) {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return int16;
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

async function startRecording() {
  if (recording) return;

  try {
    // 1. Get AssemblyAI temp token
    const tokenRes = await fetch('/api/token');
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.token) throw new Error(tokenData.error || 'No token');

    // 2. Open mic
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new AudioContext({ sampleRate: 16000 });
    const actualRate = audioCtx.sampleRate;

    // 3. Connect to AssemblyAI v3 streaming WebSocket
    const wsUrl = `wss://streaming.assemblyai.com/v3/ws?token=${tokenData.token}&sample_rate=${actualRate}&format_turns=true`;
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      recording = true;
      micBtn.classList.add('recording');
      tBar.classList.add('active');
      setStatus('Listening...', 'recording');

      // 4. Pipe mic audio into WebSocket (v3: send raw binary PCM, not JSON)
      source = audioCtx.createMediaStreamSource(micStream);
      processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (!recording || ws.readyState !== WebSocket.OPEN) return;
        const float32 = e.inputBuffer.getChannelData(0);
        const int16 = float32ToInt16(float32);
        ws.send(int16.buffer);
      };
      source.connect(processor);
      processor.connect(audioCtx.destination);
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'Turn') {
        liveText.textContent = msg.transcript || '';
        if (msg.end_of_turn && msg.transcript && msg.transcript.trim()) {
          // Final transcript — send to NPC
          const finalText = msg.transcript.trim();
          liveText.textContent = '';
          tBar.classList.remove('active');
          stopRecording();
          chat(finalText);
        }
      }
    };

    ws.onerror = (err) => {
      console.error('AssemblyAI WS error', err);
      stopRecording();
      setStatus('Mic connection error — try again', '');
    };

    ws.onclose = () => {
      if (recording) stopRecording();
    };

  } catch (err) {
    console.error('startRecording error:', err);
    setStatus('Mic error: ' + err.message, '');
    stopRecording();
  }
}

function stopRecording() {
  recording = false;
  micBtn.classList.remove('recording');

  if (processor) { processor.disconnect(); processor = null; }
  if (source) { source.disconnect(); source = null; }
  if (audioCtx && audioCtx.state !== 'closed') { audioCtx.close().catch(() => {}); audioCtx = null; }
  if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ terminate_session: true }));
    ws.close();
  }
  ws = null;
}

// ---- mic button ----
micBtn.addEventListener('click', () => {
  if (recording) {
    stopRecording();
    setStatus('Ready — click mic or type', 'ready');
  } else {
    startRecording();
  }
});

// ---- init ----
setStatus('Ready — click mic or type', 'ready');
