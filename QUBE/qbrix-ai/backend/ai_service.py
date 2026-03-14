"""
QUBRIX AI — AI Service Module
Handles Gemini API calls, streaming, fallback mock responses,
and model mapping. Designed to be easily swappable with other LLMs.
"""

import os
import json
import asyncio
from typing import List, AsyncGenerator, Optional

SYSTEM_PROMPT = """You are QUBRIX AI, a highly intelligent, friendly, and helpful AI assistant.
You excel at:
- Natural conversation and answering complex questions
- Generating clean, well-documented code in any programming language
- Writing professional and creative content
- Summarizing and analyzing information for research

Always format code in markdown code blocks with the correct language identifier.
Be concise but thorough. Use a professional yet approachable tone."""


# ── Gemini Client Configuration ────────────────────────────────────────────────

def _configure_genai(api_key: Optional[str] = None):
    """Configure the Google Generative AI client."""
    key = api_key or os.getenv("GEMINI_API_KEY", "")
    if key:
        import google.generativeai as genai
        genai.configure(api_key=key)


# ── Main Completion Function ──────────────────────────────────────────────────

async def get_ai_response(
    message: str,
    history: Optional[List[dict]] = None,
    model: str = "gemini-2.5-flash",
    api_key: Optional[str] = None,
) -> str:
    """
    Get a complete AI response (non-streaming).
    """
    _configure_genai(api_key)
    
    try:
        import google.generativeai as genai
        genai_model = genai.GenerativeModel(
            model_name=model,
            system_instruction=SYSTEM_PROMPT
        )
        
        # Build history
        formatted_history = []
        for h in (history or []):
            # Map role to standard Gemini roles: 'user' or 'model'
            role = "user" if h.get("role", "user") == "user" else "model"
            if h.get("role") == "system":
                continue # Handled by system_instruction
            formatted_history.append({
                "role": role,
                "parts": [h.get("content", "")]
            })
            
        chat = genai_model.start_chat(history=formatted_history)
        response = chat.send_message(message)
        return response.text
        
    except ImportError:
        return "Error: google-generativeai module is not installed."
    except Exception as e:
        error_msg = str(e)
        raise RuntimeError(f"AI service error: {error_msg}")


# ── Streaming Completion ──────────────────────────────────────────────────────

async def stream_ai_response(
    message: str,
    history: Optional[List[dict]] = None,
    model: str = "gemini-2.5-flash",
    api_key: Optional[str] = None,
) -> AsyncGenerator[str, None]:
    """
    Stream AI response token by token.
    Yields SSE-formatted strings: "data: {json}\n\n"
    """
    _configure_genai(api_key)

    try:
        import google.generativeai as genai
        genai_model = genai.GenerativeModel(
            model_name=model,
            system_instruction=SYSTEM_PROMPT
        )
        
        formatted_history = []
        for h in (history or []):
            role = "user" if h.get("role", "user") == "user" else "model"
            if h.get("role") == "system":
                continue
            formatted_history.append({
                "role": role,
                "parts": [h.get("content", "")]
            })
            
        chat = genai_model.start_chat(history=formatted_history)
        response = chat.send_message(message, stream=True)
        
        for chunk in response:
            if chunk.text:
                yield f"data: {json.dumps({'delta': chunk.text})}\n\n"
                await asyncio.sleep(0.01)
        yield "data: [DONE]\n\n"

    except ImportError:
        yield f"data: {json.dumps({'error': 'google-generativeai is not installed'})}\n\n"
        yield "data: [DONE]\n\n"
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e)})}\n\n"
        yield "data: [DONE]\n\n"


# ── Image Generation ──────────────────────────────────────────────────────────

async def generate_image(prompt: str, api_key: Optional[str] = None) -> str:
    """
    Generate an image using the Gemini 'imagen-3.0-generate-002' model.
    Utilizes HTTP REST API to ensure flawless compatibility across SDK versions.
    Returns Base64 encoded JPEG string.
    """
    key = api_key or os.getenv("GEMINI_API_KEY")
    if not key:
        raise ValueError("No API key configured for image generation.")
        
    import urllib.request
    import json
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key={key}"
    headers = {"Content-Type": "application/json"}
    data = {
        "instances": [{"prompt": prompt}],
        "parameters": {"sampleCount": 1}
    }
    
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode('utf-8'),
        headers=headers,
        method="POST"
    )
    
    try:
        with urllib.request.urlopen(req) as response:
            result = json.loads(response.read().decode('utf-8'))
            predictions = result.get("predictions", [])
            if predictions and "bytesBase64Encoded" in predictions[0]:
                return predictions[0]["bytesBase64Encoded"]
    except Exception as e:
        raise RuntimeError(f"Image generation failed: {str(e)}")
        
    raise RuntimeError("Failed to generate image, no base64 bytes returned.")
