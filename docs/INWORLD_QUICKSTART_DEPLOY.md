# Inworld: Deployed graph (optional)

This app can use Inworld in two ways: **(1) In-process** — set only `INWORLD_API_KEY` and we run an LLM graph via `@inworld/runtime` (like [language-learning-node](https://github.com/inworld-ai/language-learning-node)). **(2) Deployed graph** — follow this doc to create and deploy a graph, then set `INWORLD_GRAPH_URL` + `INWORLD_API_KEY`. We use **AssemblyAI for STT** and **Rime for TTS** either way.

## 1. Quickstart

From the [Node.js Agent Runtime Quickstart](https://docs.inworld.ai/docs/node/quickstart):

1. **Install the Inworld CLI**
   ```bash
   npm install -g @inworld/cli
   ```

2. **Log in**
   ```bash
   inworld login
   ```
   (You’ll be prompted to log in via the browser.)

3. **Create a project from the template**
   ```bash
   inworld init --template llm-to-tts-node --name my-inworld-graph
   cd my-inworld-graph
   ```
   Enter `y` when prompted to install dependencies.

4. **Run the graph once (optional)**
   ```bash
   inworld run ./graph.ts '{"input": {"user_input":"Hello!"}}'
   ```

5. **Run a local server (optional)**
   ```bash
   inworld serve ./graph.ts
   ```
   Then test with:
   ```bash
   curl -X POST http://localhost:3000/v1/graph:start \
     -H "Content-Type: application/json" \
     -d '{"input": {"user_input":"Hello!"}}'
   ```

## 2. Deploy to Inworld Cloud

From the [Cloud Deployment](https://docs.inworld.ai/docs/node/cli/deploy) guide:

1. **Deploy your graph**
   ```bash
   cd my-inworld-graph
   inworld deploy ./graph.ts
   ```

2. **Copy the persistent endpoint URL** from the command output. It looks like:
   ```text
   https://api.inworld.ai/cloud/workspaces/<workspace-id>/graphs/<graph-id>/v1/graph:start
   ```

3. **Get an API key for requests**
   ```bash
   inworld auth print-api-key
   ```
   (Use this as `INWORLD_API_KEY` in `.env` for the graph. If your CLI uses key+secret, set both.)

## 3. Wire this voice-ai-demo to the deployed graph

1. In the **voice-ai-demo** project, copy `.env.example` to `.env` and set:
   - **INWORLD_GRAPH_URL** = the full URL from step 2 above (e.g. `https://api.inworld.ai/cloud/workspaces/.../graphs/.../v1/graph:start`).
   - **INWORLD_API_KEY** = the key from `inworld auth print-api-key` (and **INWORLD_API_SECRET** if your auth uses key+secret).

2. Start the demo server:
   ```bash
   npm run dev
   ```

3. When you talk or type in the app, the backend will **POST** to your deployed graph with `input.user_input` and use the graph’s text reply (then send that to Rime for TTS).

No scene or character is used; the **graph** is the LLM endpoint.

## Summary

| Step | Command / action |
|------|------------------|
| Install CLI | `npm install -g @inworld/cli` |
| Log in | `inworld login` |
| Create project | `inworld init --template llm-to-tts-node --name my-inworld-graph` |
| Deploy | `inworld deploy ./graph.ts` |
| Get API key | `inworld auth print-api-key` |
| In voice-ai-demo `.env` | `INWORLD_GRAPH_URL=<deploy output URL>`, `INWORLD_API_KEY=<key>` |

For more options (A/B testing, monitoring), see [Cloud Deployment – Next steps](https://docs.inworld.ai/docs/node/cli/deploy#next-steps).
