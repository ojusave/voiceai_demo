// Inworld — LLM only (character/scene APIs deprecated).
// Two modes: (1) In-process @inworld/runtime graph (like language-learning-node), or (2) Deployed graph URL.
// We keep AssemblyAI for STT and Rime for TTS; Inworld provides the LLM reply.

const log = (...args) => console.log('[Inworld]', ...args);
const DEBUG = process.env.DEBUG_INWORLD === '1' || process.env.DEBUG_INWORLD === 'true';

const GRAPH_TIMEOUT_MS = 25000;

/** Deployed graph URL (from "inworld deploy ./graph.ts" output). */
function getGraphUrl() {
  const url = process.env.INWORLD_GRAPH_URL && process.env.INWORLD_GRAPH_URL.trim();
  if (url) return url.replace(/\/+$/, '');
  const workspace = process.env.INWORLD_WORKSPACE && process.env.INWORLD_WORKSPACE.trim();
  const graphId = process.env.INWORLD_GRAPH_ID && process.env.INWORLD_GRAPH_ID.trim();
  if (workspace && graphId) {
    return `https://api.inworld.ai/cloud/workspaces/${workspace}/graphs/${graphId}/v1/graph:start`;
  }
  return null;
}

/**
 * Resolve API key for @inworld/runtime. Runtime expects Base64 Basic auth.
 * - If you have the portal's "Basic (Base64)" value: set ONLY INWORLD_API_KEY to that string (leave INWORLD_API_SECRET unset).
 * - If you have raw key + secret: set both and we build Base64(key:secret).
 * @see https://docs.inworld.ai/docs/node/authentication
 */
function getRuntimeApiKey() {
  let key = process.env.INWORLD_API_KEY;
  if (key && typeof key === 'string') {
    key = key.trim().replace(/^["']|["']$/g, '');
  }
  const secret = process.env.INWORLD_API_SECRET && process.env.INWORLD_API_SECRET.trim().replace(/^["']|["']$/g, '');
  if (!key) return null;
  if (secret) return Buffer.from(`${key}:${secret}`).toString('base64');
  return key;
}

/** Lazy-built in-process graph (LLM only). Reused across requests. */
let sharedRuntimeGraph = null;

function getRuntimeGraph() {
  if (sharedRuntimeGraph) return sharedRuntimeGraph;
  const apiKey = getRuntimeApiKey();
  if (!apiKey) return null;
  try {
    const { GraphBuilder, GraphTypes, RemoteLLMChatNode } = require('@inworld/runtime/graph');
    const provider = (process.env.INWORLD_LLM_PROVIDER || 'openai').trim();
    const modelName = (process.env.INWORLD_LLM_MODEL || 'gpt-4o-mini').trim();
    const llm = new RemoteLLMChatNode({
      id: 'llm',
      provider,
      modelName,
      stream: true,
    });
    const graph = new GraphBuilder({ id: 'voice-ai-llm', apiKey })
      .addNode(llm)
      .setStartNode(llm)
      .setEndNode(llm)
      .build();
    sharedRuntimeGraph = { graph, GraphTypes };
    log('in-process runtime graph ready (', provider, '/', modelName, ')');
    return sharedRuntimeGraph;
  } catch (err) {
    log('runtime graph init failed:', err.message);
    return null;
  }
}

/**
 * Send user text through the in-process @inworld/runtime graph (LLM only).
 * Returns { textList, sessionId }. Inspired by language-learning-node flow.
 */
async function sendTextViaRuntime(text) {
  const rt = getRuntimeGraph();
  if (!rt) throw new Error('Set INWORLD_API_KEY. In-process graph could not be built.');
  const { graph, GraphTypes } = rt;
  const request = new GraphTypes.LLMChatRequest({
    messages: [{ role: 'user', content: text }],
  });
  log('sending to runtime graph:', text.slice(0, 60) + (text.length > 60 ? '...' : ''));
  const textChunks = [];
  const { outputStream } = await graph.start(request);
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Inworld runtime graph timeout')), GRAPH_TIMEOUT_MS)
  );
  const iterate = async () => {
    for await (const result of outputStream) {
      await result.processResponse({
        Content: (data) => {
          if (data && typeof data.content === 'string' && data.content.trim()) {
            textChunks.push(data.content.trim());
            if (DEBUG) log('Content:', data.content.slice(0, 80));
          }
        },
        ContentStream: async (streamIterator) => {
          for await (const chunk of streamIterator) {
            if (chunk && chunk.text) {
              textChunks.push(chunk.text);
              if (DEBUG) log('ContentStream chunk:', chunk.text.slice(0, 80));
            }
          }
        },
        default: () => {},
      });
    }
  };
  await Promise.race([iterate(), timeoutPromise]);
  const replyText = textChunks.join(' ').trim() || null;
  log('runtime reply chunks:', textChunks.length, 'length:', replyText ? replyText.length : 0);
  return { textList: replyText ? [replyText] : [], sessionId: null };
}

/**
 * Extract reply text from a graph response line (NDJSON).
 * Supports ttsOutputChunk.text (LLM+TTS template) and plain text/output fields.
 */
function textFromLine(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj.ttsOutputChunk && obj.ttsOutputChunk.text) return obj.ttsOutputChunk.text;
  if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
  if (typeof obj.output === 'string' && obj.output.trim()) return obj.output.trim();
  return null;
}

/**
 * Send user input to deployed Inworld graph (HTTP). Returns { textList, sessionId }.
 */
async function sendTextViaDeployedGraph(text) {
  const baseUrl = getGraphUrl();
  if (!baseUrl) throw new Error('INWORLD_GRAPH_URL (or WORKSPACE + GRAPH_ID) not set.');
  const key = process.env.INWORLD_API_KEY && process.env.INWORLD_API_KEY.trim();
  const secret = process.env.INWORLD_API_SECRET && process.env.INWORLD_API_SECRET.trim();
  if (!key) throw new Error('Set INWORLD_API_KEY (e.g. from "inworld auth print-api-key").');
  const auth = secret
    ? Buffer.from(`${key}:${secret}`).toString('base64')
    : Buffer.from(key).toString('base64');

  log('sending to deployed graph:', text.slice(0, 60) + (text.length > 60 ? '...' : ''));

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GRAPH_TIMEOUT_MS);
  const textChunks = [];

  try {
    const res = await fetch(baseUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        input: { user_input: text },
        userContext: { targetingKey: 'voice-ai-demo', attributes: {} },
      }),
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Inworld graph error: ${res.status} ${body}`);
    }

    const contentType = res.headers.get('content-type') || '';
    const isStream =
      res.body &&
      (contentType.includes('stream') ||
        contentType.includes('text/plain') ||
        !contentType.includes('application/json'));

    if (isStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const obj = JSON.parse(trimmed);
            const t = textFromLine(obj);
            if (t) {
              textChunks.push(t);
              if (DEBUG) log('chunk:', t.slice(0, 80));
            }
          } catch (_) {
            /* ignore non-JSON */
          }
        }
      }
      if (buffer.trim()) {
        try {
          const t = textFromLine(JSON.parse(buffer.trim()));
          if (t) textChunks.push(t);
        } catch (_) {}
      }
    } else {
      const data = await res.json();
      const t = textFromLine(data);
      if (t) textChunks.push(t);
      if (Array.isArray(data.output)) {
        for (const item of data.output) {
          const u = textFromLine(item);
          if (u) textChunks.push(u);
        }
      }
    }

    const replyText = textChunks.join(' ').trim() || null;
    log('reply chunks:', textChunks.length, 'length:', replyText ? replyText.length : 0);
    return { textList: replyText ? [replyText] : [], sessionId: null };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Send user text and get LLM reply. Uses deployed graph URL if set, else in-process @inworld/runtime graph.
 * Returns { textList, sessionId }. Used by /api/chat. AssemblyAI (STT) and Rime (TTS) stay in the app.
 */
async function sendText(text) {
  if (getGraphUrl()) {
    return sendTextViaDeployedGraph(text);
  }
  return sendTextViaRuntime(text);
}

/** Debug: config (deployed URL vs in-process runtime). */
async function getStatus() {
  const graphUrl = getGraphUrl();
  const hasKey = !!(process.env.INWORLD_API_KEY && process.env.INWORLD_API_KEY.trim());
  const runtimeReady = hasKey && getRuntimeGraph() !== null;
  const deployedReady = !!(graphUrl && hasKey);
  const ready = deployedReady || runtimeReady;
  return {
    ready,
    mode: graphUrl ? 'deployed' : (runtimeReady ? 'runtime' : null),
    graphUrl: graphUrl || null,
    env: {
      INWORLD_GRAPH_URL: process.env.INWORLD_GRAPH_URL ? '(set)' : '(missing)',
      INWORLD_GRAPH_ID: process.env.INWORLD_GRAPH_ID ? '(set)' : '(missing)',
      INWORLD_WORKSPACE: process.env.INWORLD_WORKSPACE ? '(set)' : '(missing)',
      INWORLD_API_KEY: hasKey ? '(set)' : '(missing)',
      INWORLD_LLM_PROVIDER: process.env.INWORLD_LLM_PROVIDER || '(default: openai)',
      INWORLD_LLM_MODEL: process.env.INWORLD_LLM_MODEL || '(default: gpt-4o-mini)',
    },
    message: ready
      ? (graphUrl ? 'Deployed graph + API key. Use /api/chat.' : 'In-process runtime graph. Use /api/chat.')
      : 'Set INWORLD_API_KEY (required). Optionally INWORLD_GRAPH_URL for deployed graph, or use in-process LLM.',
  };
}

module.exports = { sendText, getGraphUrl, getStatus };
