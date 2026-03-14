# ⚡ QBRIX AI — Intelligent AI SaaS Assistant

A full-stack AI SaaS web application with a **futuristic blue design**, built with **HTML/CSS/Vanilla JS** frontend and **Python FastAPI** backend.

---

## 📁 Project Structure

```
qbrix-ai/
├── index.html        ← Landing page (Hero, Features, CTA)
├── chat.html         ← Chat application (ChatGPT-like)
├── styles.css        ← Global styles, animations, glassmorphism
├── script.js         ← Frontend logic, chat, streaming, auth
├── cursor.js         ← Custom animated cursor with particles
└── backend/
    ├── main.py           ← FastAPI app, all routes
    ├── ai_service.py     ← OpenAI API integration + streaming
    ├── auth.py           ← JWT auth, password hashing, rate limit
    ├── models.py         ← Pydantic request/response models
    ├── requirements.txt  ← Python dependencies
    └── .env.example      ← Environment variables template
```

---

## 🚀 Quick Start

### 1. Backend Setup

```bash
cd qbrix-ai/backend

# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (Mac/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy and configure environment
copy .env.example .env
# → Edit .env and add your OPENAI_API_KEY

# Start the backend server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend will be available at: **http://localhost:8000**
API docs (Swagger): **http://localhost:8000/docs**

### 2. Frontend Setup

Simply open `index.html` in your browser, or use **VS Code Live Server**:

1. Install the **Live Server** extension in VS Code
2. Right-click `index.html` → **Open with Live Server**
3. The app opens at `http://127.0.0.1:5500`

---

## 🔑 OpenAI API Key

**Option A — Backend `.env` file** (recommended for production):
```
OPENAI_API_KEY=sk-your-key-here
```

**Option B — Browser Settings** (easiest for local dev):
1. Open the chat page
2. Click the **⚙️ gear icon** in the sidebar → Settings
3. Paste your API key → Save

> **Without an API key**, the app works with intelligent mock responses automatically.

---

## 🌐 API Endpoints

| Method | Endpoint               | Description                    |
|--------|------------------------|--------------------------------|
| GET    | `/health`              | Health check                   |
| POST   | `/api/chat`            | Chat (full response)           |
| POST   | `/api/chat/stream`     | Chat (SSE streaming)           |
| GET    | `/api/history/{id}`    | Get chat history               |
| DELETE | `/api/history/{id}`    | Clear chat history             |
| POST   | `/api/newchat`         | Create new chat session        |
| POST   | `/api/auth/signup`     | Register new user              |
| POST   | `/api/auth/login`      | Login                          |
| GET    | `/api/auth/me`         | Get current user               |

---

## ✨ Features

- 🎨 **Futuristic Blue Theme** — animated gradient, glassmorphism panels
- ⚡ **Custom Cursor** — glowing blue trail with particles
- 💬 **Real-time Streaming** — token-by-token SSE streaming
- 📝 **Markdown Rendering** — full markdown + code highlighting
- 📋 **Copy Code** — one-click code block copying
- 💾 **Chat History** — persisted in localStorage, unlimited sessions
- 🔐 **Auth System** — JWT-based login/signup
- 🛡️ **Rate Limiting** — per-IP request throttling
- 📱 **Responsive** — mobile-friendly with slide-out sidebar
- ⌨️ **Keyboard Shortcuts** — `Enter` to send, `Ctrl+K` to focus input

---

## 🚢 Deployment

### Frontend (Static Hosting)
Deploy `index.html`, `chat.html`, `styles.css`, `script.js`, `cursor.js` to:
- **Netlify**, **Vercel**, **GitHub Pages**, or any static host

Update `CONFIG.BACKEND_URL` in `script.js` to your production backend URL.

### Backend (Cloud Hosting)
Deploy the `backend/` folder to:
- **Railway**, **Render**, **Fly.io**, **AWS**, or **DigitalOcean**

Set environment variables on your host:
```
OPENAI_API_KEY=sk-...
SECRET_KEY=your-secret-key
ALLOWED_ORIGINS=https://your-frontend-domain.com
```

---

## 🛠️ Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | HTML5, CSS3, Vanilla JavaScript     |
| Backend  | Python 3.10+, FastAPI, Uvicorn      |
| AI       | OpenAI GPT-4o / GPT-3.5-turbo      |
| Auth     | HMAC tokens, PBKDF2 password hash   |
| Style    | Glassmorphism, CSS animations       |
| Fonts    | Inter, Poppins (Google Fonts)       |
