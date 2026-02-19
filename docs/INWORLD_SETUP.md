# Inworld setup (LLM only — character/scene deprecated)

This demo uses **Inworld for the LLM only**. We keep **AssemblyAI for STT** and **Rime for TTS**, similar to [language-learning-node](https://github.com/inworld-ai/language-learning-node) but with your chosen STT/TTS.

## Option A – In-process (easiest)

1. Get an API key from the [Inworld Portal](https://platform.inworld.ai/).
2. In `.env`: `INWORLD_API_KEY=<your key>`  
The app runs an LLM graph in-process via `@inworld/runtime` (no deploy). Optional: `INWORLD_LLM_PROVIDER=openai`, `INWORLD_LLM_MODEL=gpt-4o-mini`.

## Option B – Deployed graph

1. Create and deploy a graph: [Node.js quickstart](https://docs.inworld.ai/docs/node/quickstart) and [deploy](https://docs.inworld.ai/docs/node/cli/deploy). See **[INWORLD_QUICKSTART_DEPLOY.md](INWORLD_QUICKSTART_DEPLOY.md)**.
2. In `.env`: `INWORLD_GRAPH_URL=<deploy output URL>`, `INWORLD_API_KEY=...`

## Check status

With the server running, open **http://localhost:3000/api/inworld/status**. It shows `mode: "runtime"` (in-process) or `mode: "deployed"` and whether config is ready.
