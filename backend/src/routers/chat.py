import json
import asyncio
from fastapi import APIRouter, HTTPException, Query, Body
from openai import OpenAI
from typing import List, Dict
import uuid

from ..core.supabase_client import supabase_client
from ..core.logger import get_logger
from ..core.config import settings

router = APIRouter()
logger = get_logger(__name__)

# --- LLM & Embedding Model Initialization ---

openrouter_client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=settings.OPENROUTER_API_KEY)
openrouter_headers = {"HTTP-Referer": "https://lumina.ai", "X-Title": "Lumina AI Narrator"}
FALLBACK_MODELS = [
    {"name": "chimera", "model": "tngtech/deepseek-r1t2-chimera:free"},
]
@router.get("/{document_id}/chat")
async def get_chat_history(document_id: uuid.UUID, user_id: uuid.UUID = Query(...)):
    """Retrieves the chat history for a given document."""
    
    # ❗️ FIX: Removed .single() from the query
    session_resp = supabase_client.table('chat_sessions').select('chat_history, session_id')\
        .eq('document_id', document_id).eq('user_id', user_id).execute()
    
    # This logic now works correctly
    if session_resp.data:
        # ❗️ FIX: Access the first item in the list
        session_data = session_resp.data[0] 
        return {
            "chat_history": session_data.get("chat_history", []),
            "session_id": session_data.get("session_id")
        }
    else:
        # This case is now reachable
        return {"chat_history": [], "session_id": None}


@router.post("/{document_id}/chat")
async def chat_with_document(
    document_id: str,
    user_id: str = Query(...),
    request_body: Dict = Body(...)
):
    """
    Handles a user's question, incorporating chat history
     and saving the new interaction.
    """
    query = request_body.get("query")
    history = request_body.get("history", []) # Expects a list of {"role": "user/ai", "content": "..."}

    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    
    # 1. Authenticate user access
    doc_resp = supabase_client.table('documents').select('document_id').eq('document_id', document_id).eq('user_id', user_id).single().execute()
    if not doc_resp.data:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")
    from sentence_transformers import SentenceTransformer
    embedding_model = SentenceTransformer('all-MiniLM-L6-v2')


    # 2. Perform Vector Search
    query_embedding = embedding_model.encode(query).tolist()
    search_results = supabase_client.rpc('match_document_chunks', {
        'query_embedding': query_embedding, 'p_doc_id': document_id, 'match_threshold': 0.70, 'match_count': 5
    }).execute().data

    if not search_results:
        # Persist minimal history and return consistent shape
        fallback_answer = "I couldn't find any information in the document related to your question."
        new_history = history + [
            {"role": "user", "content": query},
            {"role": "ai", "content": fallback_answer}
        ]
        supabase_client.table('chat_sessions').upsert({
            "document_id": document_id,
            "user_id": user_id,
            "chat_history": new_history,
            "last_updated": "now()"
        }).execute()
        return {"chat_session": new_history, "current_answer": fallback_answer}

    context_text = "\n---\n".join([item['content'] for item in search_results])
    history_text = "\n".join([f"{msg['role']}: {msg['content']}" for msg in history])

    # 3. Construct the Intelligent Prompt
    prompt = (
        "You are a helpful and precise AI assistant. Your task is to answer the user's 'Current Question' based *only* on the 'Retrieved Document Context'.\n"
        "Use the 'Chat History' to understand the conversational context (e.g., if the user asks 'why?'), but do not use it as a source for your answer. If the history is not relevant, ignore it.\n"
        "**Your answer must be based exclusively on the facts within the 'Retrieved Document Context'. Do not make up information.**\n\n"
        f"---BEGIN CHAT HISTORY---\n{history_text or 'No history yet.'}\n---END CHAT HISTORY---\n\n"
        f"---BEGIN RETRIEVED DOCUMENT CONTEXT---\n{context_text}\n---END RETRIEVED DOCUMENT CONTEXT---\n\n"
        f"**Current Question:** {query}\n\n"
        "**Answer:**"
    )

    # 4. Generate Answer with Fallback Logic
    answer = None
    for model_info in FALLBACK_MODELS:
        try:
            def _call_openrouter():
                return openrouter_client.chat.completions.create(
                    extra_headers=openrouter_headers, model=model_info['model'],
                    messages=[{"role": "user", "content": prompt}]
                )
            completion = await asyncio.to_thread(_call_openrouter)
            answer = completion.choices[0].message.content
            if answer:
                break # Success
        except Exception as e:
            logger.warning(f"Chat generation with {model_info['model']} failed: {e}")
    
    if not answer:
        raise HTTPException(status_code=500, detail="All AI models failed to generate a response.")

    # 5. Update Chat History in the Database
    new_history = history + [
        {"role": "user", "content": query},
        {"role": "ai", "content": answer}
    ]
    
    # Use upsert to either create a new session or update an existing one
    upsert_resp = supabase_client.table('chat_sessions').upsert({
        "document_id": document_id,
        "user_id": user_id,
        "chat_history": new_history,
        "last_updated": "now()"
    }).execute()

    # 6. Return the full response object
    return {
        "chat_id": document_id,
        "doc_id": document_id,
        "chat_session": new_history,
        "current_answer": answer
    }