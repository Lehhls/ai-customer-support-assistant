# 🤖 AI Customer Support Assistant

A production-ready, full-stack AI-powered customer support chat application built with **Node.js**, **Express**, and the **OpenAI API**. Features a modern dark-mode SaaS interface designed for professional business use.

---

## ✨ Features

| Feature | Detail |
|---|---|
| 💬 Real-time AI chat | Powered by GPT-4o-mini via OpenAI API |
| 🔒 Secure backend | API key never exposed to the browser |
| 🕐 Conversation history | Full context sent with every message |
| 🌙 Dark / light mode | Persisted in localStorage |
| 📋 Copy responses | One-click clipboard copy for any AI reply |
| 🗑 Clear chat | Reset conversation with confirmation |
| 🔢 Character counter | Live count with colour-coded warnings |
| 💡 Suggestion chips | Quick-start prompts on the welcome screen |
| 📱 Mobile responsive | Sidebar collapses, full-width on small screens |
| ✨ Markdown rendering | Bold, italic, lists, code blocks in AI replies |
| ⌨️ Typing indicator | Animated dots while waiting for a response |
| 🚨 Error handling | User-friendly messages for API and network errors |

---

## 🏗 Project Structure

```
project/
│
├── server/
│   ├── server.js          # Express app entry point
│   ├── routes/
│   │   └── chat.js        # /api/chat route — calls OpenAI
│   └── .env.example       # Environment variable template
│
├── client/
│   ├── index.html         # SPA shell + chat UI
│   ├── style.css          # Design system + responsive layout
│   └── script.js          # Frontend logic (fetch, render, state)
│
├── package.json
└── README.md
```

---

## ⚡ Quick Start

### Prerequisites

- **Node.js 18+** — [download](https://nodejs.org)
- **OpenAI API key** — [get one](https://platform.openai.com/api-keys)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/your-org/ai-customer-support
cd ai-customer-support

# 2. Install dependencies
npm install

# 3. Create your environment file
cp server/.env.example server/.env
```

### Configure Environment

Edit `server/.env`:

```env
OPENAI_API_KEY=sk-your-real-key-here
OPENAI_MODEL=gpt-4o-mini
PORT=3000
NODE_ENV=development
```

### Run Locally

```bash
# Production mode
npm start

# Development mode (auto-restarts on file changes — requires nodemon)
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## 🔐 Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | ✅ Yes | — | Your OpenAI secret key |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Model to use (gpt-4o, gpt-3.5-turbo, etc.) |
| `PORT` | No | `3000` | Port the server listens on |
| `NODE_ENV` | No | `development` | Set to `production` in deployment |
| `FRONTEND_URL` | No | `*` | Restrict CORS in production (e.g. `https://yourdomain.com`) |

> **⚠️ Never commit your `.env` file.** Add it to `.gitignore`.

---

## 🌐 How It Works

### Architecture

```
Browser (client/)
    │
    │  POST /api/chat
    │  { message, history[] }
    ▼
Express Server (server/)
    │
    │  openai.chat.completions.create(
    │    system prompt + history + new message
    │  )
    ▼
OpenAI API
    │
    │  { reply }
    ▼
Browser renders response
```

### Why the Backend Proxy?

The frontend **never calls OpenAI directly**. Instead:

1. User sends a message to our Express server at `/api/chat`
2. The server reads the API key from the environment (`.env`)
3. The server calls OpenAI, appending a system prompt and conversation history
4. The server returns only the AI reply to the browser

This keeps the secret API key off the client, prevents abuse, and allows server-side rate limiting and logging.

### Conversation History

Every request includes up to 20 previous turns so the AI maintains context across the conversation. History is held in browser memory (`conversationHistory[]` array in `script.js`) and is cleared when the page is refreshed or the user clicks "Clear chat".

---

## 🎨 Design Decisions

- **Palette:** Deep navy `#0F172A` with indigo `#6366F1` accent — professional SaaS feel
- **Typefaces:** DM Sans (headings) + Inter (body) — pairing that reads well at small sizes
- **Signature element:** Gradient glow ring on the input wrapper when focused — distinctive without being distracting
- **Markdown rendering:** Client-side micro-renderer for bold, italic, code, and lists in AI replies

---

## 🔧 API Endpoint

### `POST /api/chat`

**Request body:**
```json
{
  "message": "How do I reset my password?",
  "history": [
    { "role": "user",      "content": "Hi" },
    { "role": "assistant", "content": "Hello! How can I help?" }
  ]
}
```

**Success response `200`:**
```json
{
  "reply": "To reset your password, go to the login page…",
  "usage": { "prompt_tokens": 120, "completion_tokens": 85, "total_tokens": 205 },
  "model": "gpt-4o-mini-2024-07-18"
}
```

**Error response:**
```json
{
  "error": "Invalid API key. Please check your OpenAI configuration."
}
```

### `GET /api/health`

Returns server status and current model. Useful for uptime monitoring.

---

## 🚀 Deployment

### Environment

Set `NODE_ENV=production` and `FRONTEND_URL=https://yourdomain.com` to restrict CORS.

### Recommended Platforms

- **Railway** — push to deploy, auto-detects Node.js
- **Render** — free tier available, set env vars in dashboard
- **Heroku** — classic PaaS option
- **Fly.io** — global edge deployment

The backend serves the `client/` folder as static files, so no separate frontend deployment is needed.

---

## 🛣 Future Improvements

- [ ] **Streaming responses** — render tokens as they arrive for a faster feel
- [ ] **Session persistence** — store chat history in a database (PostgreSQL / MongoDB)
- [ ] **Authentication** — user accounts with per-user conversation history
- [ ] **Rate limiting** — per-IP request throttling with `express-rate-limit`
- [ ] **Analytics dashboard** — track most common questions and response quality
- [ ] **Multi-language support** — detect language and respond in kind
- [ ] **File attachments** — let users upload screenshots for visual support
- [ ] **Human handoff** — escalation flow when AI confidence is low
- [ ] **Feedback buttons** — thumbs up/down to collect training data

---

## 📄 License

MIT — free to use and modify for personal or commercial projects.
