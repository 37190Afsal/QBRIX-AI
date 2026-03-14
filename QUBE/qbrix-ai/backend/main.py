"""
QBRIX AI — FastAPI Backend Application
Main entry point. Configures CORS, mounts all API routes,
and handles chat, history, auth, and session management.

Run with:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000
"""

import os
import secrets
from datetime import datetime
from typing import Optional, List
from collections import defaultdict

from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse
from dotenv import load_dotenv

from models import (
    ChatRequest, ChatResponse,
    HistoryItem, HistoryResponse,
    LoginRequest, SignupRequest, AuthResponse,
    NewChatRequest, NewChatResponse,
    ImageRequest, ImageResponse,
)
from auth import (
    get_current_user, create_user, authenticate_user,
    create_token, check_rate_limit,
)
from ai_service import get_ai_response, stream_ai_response, generate_image

# ── Load Environment ──────────────────────────────────────────────────────────
load_dotenv()

# ── In-Memory Chat History (replace with DB in production) ───────────────────
# Structure: { session_id: [ HistoryItem, ... ] }
_HISTORY: dict = defaultdict(list)

# ── FastAPI App ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="QBRIX AI API",
    description="Backend API for QBRIX AI — Intelligent AI Assistant",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS Middleware ───────────────────────────────────────────────────────────
# Allow requests from any origin during development.
# Restrict to your frontend domain in production.
ALLOWED_ORIGINS = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:5500,http://127.0.0.1:5500,null"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],        # Change to ALLOWED_ORIGINS in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


# ── Health Check ──────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
@app.get("/health", tags=["Health"])
async def health_check():
    """Simple health check endpoint."""
    return {
        "status": "healthy",
        "service": "QBRIX AI API",
        "version": "1.0.0",
        "timestamp": datetime.utcnow().isoformat(),
        "openai_configured": bool(os.getenv("OPENAI_API_KEY")),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
    }


# ── Chat Endpoints ────────────────────────────────────────────────────────────

@app.post("/api/chat", response_model=ChatResponse, tags=["Chat"])
async def chat(
    body: ChatRequest,
    request: Request,
    user: Optional[dict] = Depends(get_current_user),
):
    """
    Send a message and receive a complete AI response.

    - **message**: User's input message
    - **history**: Previous conversation messages (last N turns)
    - **model**: Model identifier (e.g., QBRIX-4o)
    - **session_id**: Optional session id for history tracking
    """
    check_rate_limit(request)

    # Extract per-user API key if provided as bearer
    api_key = user.get("api_key") if user else None

    try:
        response_text = await get_ai_response(
            message=body.message,
            history=[m.dict() for m in body.history],
            model=body.model or "gemini-2.5-flash",
            api_key=api_key,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    # Store in history
    session_id = body.session_id or secrets.token_hex(6)
    _HISTORY[session_id].append(HistoryItem(
        session_id=session_id,
        user_message=body.message,
        ai_response=response_text,
        timestamp=datetime.utcnow().isoformat(),
        model=body.model,
    ))
    # Trim history to last 50 entries per session
    _HISTORY[session_id] = _HISTORY[session_id][-50:]

    return ChatResponse(
        response=response_text,
        session_id=session_id,
        model=body.model,
    )


@app.post("/api/chat/stream", tags=["Chat"])
async def chat_stream(
    body: ChatRequest,
    request: Request,
    user: Optional[dict] = Depends(get_current_user),
):
    """
    Send a message and receive a **streaming** AI response via SSE.
    Each chunk is delivered as: `data: {"delta": "token"}\n\n`
    Stream ends with: `data: [DONE]\n\n`
    """
    check_rate_limit(request)

    api_key = user.get("api_key") if user else None

    async def event_generator():
        full_response = []
        async for chunk in stream_ai_response(
            message=body.message,
            history=[m.dict() for m in body.history],
            model=body.model or "gemini-2.5-flash",
            api_key=api_key,
        ):
            # Collect for history
            if chunk.startswith("data: ") and chunk.strip() != "data: [DONE]":
                import json
                try:
                    data = json.loads(chunk[6:].strip())
                    full_response.append(data.get("delta", ""))
                except Exception:
                    pass
            yield chunk

        # Store completed response in history
        session_id = body.session_id or secrets.token_hex(6)
        _HISTORY[session_id].append(HistoryItem(
            session_id=session_id,
            user_message=body.message,
            ai_response="".join(full_response),
            timestamp=datetime.utcnow().isoformat(),
            model=body.model,
        ))
        _HISTORY[session_id] = _HISTORY[session_id][-50:]

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection":    "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ── Image Generation Endpoint ─────────────────────────────────────────────────

@app.post("/api/generate-image", response_model=ImageResponse, tags=["Image"])
async def generate_image_endpoint(
    body: ImageRequest,
    request: Request,
    user: Optional[dict] = Depends(get_current_user),
):
    """
    Generate an image from a text prompt using Gemini Imagen 3.
    """
    check_rate_limit(request)
    api_key = user.get("api_key") if user else None
    
    try:
        b64_image = await generate_image(prompt=body.prompt, api_key=api_key)
        return ImageResponse(b64_json=b64_image, prompt=body.prompt)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


# ── History Endpoints ─────────────────────────────────────────────────────────

@app.get("/api/history/{session_id}", response_model=HistoryResponse, tags=["History"])
async def get_history(session_id: str, limit: int = 20):
    """Retrieve chat history for a given session."""
    messages = _HISTORY.get(session_id, [])
    return HistoryResponse(
        session_id=session_id,
        messages=messages[-limit:],
        total=len(messages),
    )


@app.delete("/api/history/{session_id}", tags=["History"])
async def delete_history(session_id: str):
    """Clear all history for a session."""
    if session_id in _HISTORY:
        del _HISTORY[session_id]
    return {"message": "History cleared.", "session_id": session_id}


# ── Session Endpoints ─────────────────────────────────────────────────────────

@app.post("/api/newchat", response_model=NewChatResponse, tags=["Sessions"])
async def new_chat(body: NewChatRequest = None):
    """Create a new chat session and return its ID."""
    session_id = secrets.token_hex(8)
    title = (body.title if body else None) or "New Chat"
    return NewChatResponse(session_id=session_id, title=title)


# ── Auth Endpoints ────────────────────────────────────────────────────────────

@app.post("/api/auth/signup", response_model=AuthResponse, tags=["Auth"])
async def signup(body: SignupRequest):
    """Register a new user account."""
    try:
        user = create_user(name=body.name, email=body.email, password=body.password)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    token = create_token(user["user_id"], user["email"])
    return AuthResponse(
        token=token,
        user_id=user["user_id"],
        name=user["name"],
        email=user["email"],
        message="Account created successfully!",
    )


@app.post("/api/auth/login", response_model=AuthResponse, tags=["Auth"])
async def login(body: LoginRequest, request: Request):
    """Login with email and password."""
    check_rate_limit(request)
    try:
        user = authenticate_user(email=body.email, password=body.password)
    except HTTPException:
        raise

    token = create_token(user["user_id"], user["email"])
    return AuthResponse(
        token=token,
        user_id=user["user_id"],
        name=user["name"],
        email=user["email"],
        message="Logged in successfully!",
    )


@app.get("/api/auth/me", tags=["Auth"])
async def me(user: dict = Depends(get_current_user)):
    """Get current user info from bearer token."""
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return user


# ── Global Exception Handler ──────────────────────────────────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {str(exc)}"},
    )


# ── Startup Event ─────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup_event():
    key = os.getenv("GEMINI_API_KEY", "")
    print("=" * 55)
    print("  QUBRIX AI Backend Server Starting")
    print("=" * 55)
    print(f"  Docs:             http://localhost:8000/docs")
    print(f"  Gemini Key:       {'[Configured]' if key else '[Not set]'}")
    print("=" * 55)


# ── Run ───────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
