"""
QBRIX AI — Pydantic Request/Response Models
Clean data validation for all API endpoints.
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# ── Chat Models ─────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    """A single message in a conversation."""
    role: str = Field(..., description="Either 'user' or 'assistant'")
    content: str = Field(..., description="Message content")


class ChatRequest(BaseModel):
    """Incoming chat request payload."""
    message: str = Field(..., min_length=1, max_length=8000, description="User's message")
    history: Optional[List[ChatMessage]] = Field(default=[], description="Conversation history")
    model: Optional[str] = Field(default="QBRIX-4o", description="Model identifier")
    session_id: Optional[str] = Field(default=None, description="Session identifier")


class ChatResponse(BaseModel):
    """Standard chat response."""
    response: str = Field(..., description="AI assistant response")
    session_id: Optional[str] = None
    model: Optional[str] = None
    tokens_used: Optional[int] = None
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ── History Models ───────────────────────────────────────────────────────────

class HistoryItem(BaseModel):
    """A single stored chat exchange."""
    session_id: str
    user_message: str
    ai_response: str
    timestamp: str
    model: Optional[str] = None


class HistoryResponse(BaseModel):
    """Response for chat history retrieval."""
    session_id: str
    messages: List[HistoryItem]
    total: int


# ── Auth Models ──────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    """Login credentials."""
    email: str = Field(..., description="User email")
    password: str = Field(..., min_length=6, description="User password")


class SignupRequest(BaseModel):
    """Signup payload."""
    name: str = Field(..., min_length=2, description="Full name")
    email: str = Field(..., description="User email")
    password: str = Field(..., min_length=8, description="Password (min 8 chars)")


class AuthResponse(BaseModel):
    """Auth success response."""
    token: str
    user_id: str
    name: str
    email: str
    message: str


# ── Session Models ────────────────────────────────────────────────────────────

class NewChatRequest(BaseModel):
    """Create a new chat session."""
    title: Optional[str] = Field(default="New Chat", description="Session title")
    user_id: Optional[str] = None


class NewChatResponse(BaseModel):
    """New chat session response."""
    session_id: str
    title: str
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ── Image Generation Models ───────────────────────────────────────────────────

class ImageRequest(BaseModel):
    """Incoming image generation payload."""
    prompt: str = Field(..., min_length=1, description="Prompt to generate an image")

class ImageResponse(BaseModel):
    """Image generation response."""
    b64_json: str
    prompt: str

