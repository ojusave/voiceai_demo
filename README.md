# Voice AI NPC Demo

Talk to an AI game character using voice. Three platforms, one loop:

```
You speak → AssemblyAI (STT) → Inworld (NPC brain) → Rime (TTS) → You hear
```

## Quick start

```bash
cp .env.example .env
# Fill in your keys (see below)
npm install
npm start
# Open http://localhost:3000
```

## Keys you need

| Platform | What to get | Where |
|----------|------------|-------|
| **AssemblyAI** | API key | [assemblyai.com/dashboard](https://www.assemblyai.com/dashboard) |
| **Rime** | API key | [rime.ai/dashboard](https://rime.ai/) |
| **Inworld** | API key + secret, workspace ID, character ID | [studio.inworld.ai](https://studio.inworld.ai) |

### Inworld setup

1. Create a workspace in Inworld Studio
2. Create a character (give it a personality — fantasy NPC, sci-fi guide, etc.)
3. Go to **Integrations** → create an API key (gives you key + secret)
4. In `.env` set the character resource **exactly** as Inworld expects:
   - **Easiest:** set `INWORLD_CHARACTER_RESOURCE` to the **full resource name** from Studio, e.g.  
     `workspaces/default-rh21zvlp0ebkop26skzkng/characters/weird_ojus-abc123`  
     (In Studio: open the character → the full name / resource ID often appears in the URL, API, or character settings.)
   - **Or** set `INWORLD_WORKSPACE` and `INWORLD_CHARACTER`; the character ID often has a suffix (e.g. `weird_ojus-xyz`, not just `weird_ojus`).

### Rime voices

Default voice is `marsh` with the `arcana` model. Browse voices at [docs.rime.ai/api-reference/voices](https://docs.rime.ai/api-reference/voices). Change via `RIME_SPEAKER` and `RIME_MODEL` in `.env`.

## How it works

1. Click the mic button → browser captures audio
2. Audio streams to **AssemblyAI** via WebSocket (real-time STT)
3. Live transcript appears as you speak
4. When you finish a sentence, the transcript is sent to the backend
5. Backend sends your text to **Inworld** → gets the NPC's reply + emotion
6. Backend sends the reply to **Rime** → gets MP3 audio
7. Browser shows the reply in a dialogue box and plays the voice

You can also just type and press Enter if you prefer text input.

## Deploy to Render

Push to GitHub and use the `render.yaml` Blueprint, or:

1. New → Web Service → connect your repo
2. Build command: `npm install`
3. Start command: `node server/index.js`
4. Add all env vars from `.env.example`

## Project structure

```
voice-ai-demo/
├── public/              # Frontend (served by Express)
│   ├── index.html       # Game-style dialogue UI
│   ├── style.css        # Dark RPG theme
│   └── app.js           # Mic capture, AssemblyAI WS, chat logic
├── server/
│   ├── index.js          # Express server
│   ├── routes/
│   │   ├── token.js      # GET /api/token → AssemblyAI temp token
│   │   ├── chat.js       # POST /api/chat → Inworld + Rime
│   │   └── session.js    # Placeholder
│   └── services/
│       ├── assemblyai.js # Token generation
│       ├── inworld.js    # SimpleSendText API
│       └── rime.js       # TTS synthesis
├── render.yaml           # Render Blueprint
├── .env.example
└── package.json
```
