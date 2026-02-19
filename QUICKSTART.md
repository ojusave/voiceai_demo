# Voice AI Demo — step by step

Speech or text → **Inworld LLM** (deployed graph) → **Rime** TTS. Inworld character/scene APIs are deprecated; this app uses only the **Agent Runtime** (deployed graph).

## 1. Fill in your `.env`

Copy `.env.example` to `.env` (no spaces after `=`).

### Rime (voice)
- [Rime dashboard](https://www.rime.ai/) → API key
- In `.env`: `RIME_API_KEY=...`, `RIME_SPEAKER=marsh`, `RIME_MODEL=arcana`

### AssemblyAI (mic)
- [AssemblyAI dashboard](https://www.assemblyai.com/dashboard) → API key
- In `.env`: `ASSEMBLYAI_API_KEY=...`

### Inworld (LLM)

We use **Inworld for the LLM only**; AssemblyAI does STT and Rime does TTS (inspired by [language-learning-node](https://github.com/inworld-ai/language-learning-node)).

**Option A – In-process (easiest)**  
1. Get an API key from the [Inworld Portal](https://platform.inworld.ai/) (API Keys).  
2. In `.env`: set **both** `INWORLD_API_KEY` and `INWORLD_API_SECRET` if the portal shows Key and Secret separately (we send Base64(key:secret)). Or paste the portal’s **Base64 “Basic” value** as `INWORLD_API_KEY` only.  
The app runs an LLM graph in-process via `@inworld/runtime` (no deploy). Optional: `INWORLD_LLM_PROVIDER=openai`, `INWORLD_LLM_MODEL=gpt-4o-mini`.

**Option B – Deployed graph**  
1. Follow **[docs/INWORLD_QUICKSTART_DEPLOY.md](docs/INWORLD_QUICKSTART_DEPLOY.md)** (`inworld init` → `inworld deploy ./graph.ts`).  
2. In `.env`: `INWORLD_GRAPH_URL=<deploy output URL>`, `INWORLD_API_KEY=...`

## 2. Run the app

```bash
npm install
npm start
```

Open **http://localhost:3000**.

## 3. Debugging

- **Status:** With the server running, open **http://localhost:3000/api/inworld/status** (or `/api/inworld/debug`). It shows whether `INWORLD_GRAPH_URL` and `INWORLD_API_KEY` are set.
- **Logs:** In the terminal you’ll see `[Inworld] sending to graph: ...` and `[Inworld] reply chunks: ...`. Set `DEBUG_INWORLD=1` in `.env` for more detail.
- **Stuck on “AI is thinking...”:** Check status endpoint; confirm graph URL and key; try the graph with curl (see INWORLD_QUICKSTART_DEPLOY.md).

## 4. Common issues

| Problem | What to do |
|--------|------------|
| **Inworld graph error 4xx** | Check `INWORLD_GRAPH_URL` (full URL from deploy) and `INWORLD_API_KEY`. |
| **AssemblyAI 401** | Code uses v3 streaming; ensure key is valid. |
| **Rime error** | Check `RIME_API_KEY` and speaker; see [Rime docs](https://docs.rime.ai/). |
| **Spaces in .env** | Use `KEY=value`, not `KEY= value`. |

**Summary:** Set Rime + AssemblyAI + Inworld (graph URL + API key) in `.env`, then `npm start` and open http://localhost:3000.
