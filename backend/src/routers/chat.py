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

# --- KEY PERFORMANCE FIX: Lazy Loading for Embedding Model ---
# This global variable will hold the model once it's loaded.
embedding_model = None

def get_embedding_model():
    """
    Helper function to load the heavy SentenceTransformer model only once
    when it's first needed, instead of on every request.
    """
    global embedding_model
    if embedding_model is None:
        from sentence_transformers import SentenceTransformer
        logger.info("Lazy-loading SentenceTransformer model for the first time...")
        embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
        logger.info("SentenceTransformer model loaded.")
    return embedding_model



@router.get("/{document_id}/chat")
async def get_chat_history(document_id: uuid.UUID, user_id: uuid.UUID = Query(...)):
    """Retrieves the chat history for a given document and user."""
    try:
        # Query for existing chat session
        session_resp = supabase_client.table('chat_sessions').select('chat_history, session_id')\
            .eq('document_id', str(document_id)).eq('user_id', str(user_id)).single().execute()
        
        if session_resp.data:
            session_data = session_resp.data
            return {
                "chat_session": session_data.get("chat_history", []),
                "session_id": session_data.get("session_id")
            }
        else:
            # No existing session found
            return {"chat_session": [], "session_id": None}
    except Exception as e:
        logger.error(f"Error fetching chat history: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch chat history")

# @router.post("/{doc_id}/chat")
# async def chat_with_document(
#     doc_id: str, 
#     user_id: str = Query(...), 
#     request_body: Dict = Body(...)
# # ):

#     """Handles a user's question, incorporating chat history, and saves the new interaction."""
#     query = request_body.get("query")
#     if not query:
#         raise HTTPException(status_code=400, detail="Query cannot be empty.")

#     # 1. Authenticate user access
#     doc_resp = supabase_client.table('documents').select('document_id').eq('document_id', doc_id).eq('user_id', user_id).single().execute()
#     if not doc_resp.data:
#         raise HTTPException(status_code=404, detail="Document not found or access denied.")
#     print("Authtenication done!.....................")
#     # 2. Fetch existing chat history (if any)
#     # --- KEY FIX: Remove .single() to gracefully handle no existing session ---
#     session_resp = supabase_client.table('chat_sessions').select('session_id, chat_history').eq('document_id', doc_id).eq('user_id', user_id).execute()
    
#     existing_history = []
#     session_id = None
#     if session_resp.data:
#         session_data = session_resp.data[0]
#         existing_history = session_data.get("chat_history", [])
#         session_id = session_data.get("session_id")

#     # 3. Perform Vector Search using embeddings
#     from sentence_transformers import SentenceTransformer
#     embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
    
#     logger.info(f"Starting vector search for doc_id: {doc_id}, query: '{query[:100]}...'")
    
#     # Check if document chunks exist
#     chunks_check = supabase_client.table('document_chunks').select('chunk_id, content').eq('document_id', str(doc_id)).limit(3).execute()
#     logger.info(f"Document chunks found: {len(chunks_check.data) if chunks_check.data else 0}")
#     if chunks_check.data:
#         logger.info(f"Sample chunk content: {chunks_check.data[0].get('content', '')[:200]}...")
    
#     query_embedding = embedding_model.encode(query).tolist()
#     logger.info(f"Query embedding generated, dimension: {len(query_embedding)}")
    
#     try:
#         search_results = supabase_client.rpc('match_document_chunks', {
#             'query_embedding': query_embedding, 
#             'p_doc_id': str(doc_id), 
#             'match_threshold': 0.10, 
#             'match_count': 5
#         }).execute().data
        
#         logger.info(f"Vector search completed. Results found: {len(search_results) if search_results else 0}")
#         if search_results:
#             for i, result in enumerate(search_results[:2]):  # Log first 2 results
#                 similarity = result.get('similarity', 0)
#                 content_preview = result.get('content', '')[:150]
#                 logger.info(f"Result {i+1}: similarity={similarity:.3f}, content='{content_preview}...'")
        
#     except Exception as e:
#         logger.error(f"Vector search failed: {e}")
#         logger.error(f"Search params: doc_id={doc_id}, threshold=0.70, count=5")
#         search_results = []
#     print("Vector search done!.....................", search_results)
    
#     if not search_results:
#         # No relevant chunks found - provide fallback answer
#         fallback_answer = "I couldn't find any information in the document related to your question. Please try rephrasing or ask about a different topic."
#         new_history = existing_history + [
#             {"role": "user", "content": query},
#             {"role": "ai", "content": fallback_answer}
#         ]
        
#         # Save the interaction
#         try:
#             supabase_client.table('chat_sessions').upsert({
#                 "document_id": str(doc_id),
#                 "user_id": str(user_id),
#                 "chat_history": new_history,
#                 "session_id":session_id
#             }, on_conflict="document_id,user_id").execute()
#         except Exception as e:
#             logger.error(f"Failed to save chat history: {e}")
        
#         return {"chat_session": new_history, "current_answer": fallback_answer}

#     # 4. Build context and generate response
#     context_text = "\n---\n".join([item['content'] for item in search_results])
#     history_text = "\n".join([f"{msg['role']}: {msg['content']}" for msg in existing_history])

#     # 5. Construct the Intelligent Prompt
#     prompt = (
#         "You are a helpful and precise AI assistant. Your task is to answer the user's 'Current Question' based *only* on the 'Retrieved Document Context'.\n"
#         "Use the 'Chat History' to understand the conversational context (e.g., if the user asks 'why?'), but do not use it as a source for your answer. If the history is not relevant, ignore it.\n"
#         "**Your answer must be based exclusively on the facts within the 'Retrieved Document Context'. Do not make up information.**\n\n"
#         f"---BEGIN CHAT HISTORY---\n{history_text or 'No history yet.'}\n---END CHAT HISTORY---\n\n"
#         f"---BEGIN RETRIEVED DOCUMENT CONTEXT---\n{context_text}\n---END RETRIEVED DOCUMENT CONTEXT---\n\n"
#         f"**Current Question:** {query}\n\n"
#         "**Answer:**"
#     )

#     # 6. Generate Answer with Fallback Logic
#     answer = None
#     for model_info in FALLBACK_MODELS:
#         try:
#             def _call_openrouter():
#                 return openrouter_client.chat.completions.create(
#                     extra_headers=openrouter_headers, model=model_info['model'],
#                     messages=[{"role": "user", "content": prompt}]
#                 )
#             completion = await asyncio.to_thread(_call_openrouter)
#             answer = completion.choices[0].message.content
#             if answer: 
#                 break
#         except Exception as e:
#             logger.warning(f"Chat generation with {model_info['model']} failed: {e}")
    
#     if not answer:
#         raise HTTPException(status_code=500, detail="All AI models failed to generate a response.")

#     # 7. Save new Q&A to history and update database
#     new_history = existing_history + [
#         {"role": "user", "content": query},
#         {"role": "ai", "content": answer}
#     ]
    
#     logger.info(f"Generated answer length: {len(answer)} chars")
    
#     # Use upsert to handle both insert and update
#     try:
#         supabase_client.table('chat_sessions').upsert({
#             "document_id": str(doc_id),
#             "user_id": str(user_id),
#             "chat_history": new_history,
#             "session_id":session_id
#         }, on_conflict="document_id,user_id").execute()
#         logger.info(f"Chat history saved for doc {doc_id}, user {user_id}")
#     except Exception as e:
#         logger.error(f"Failed to save chat history: {e}")
#         # Continue anyway - user still gets the answer

#     # 8. Return the full response object
#     return {
#         "session_id":session_id
#         "chat_session": new_history,
#         "current_answer": answer
#     }




@router.post("/{doc_id}/chat")
async def chat_with_document(doc_id: str, user_id: str = Query(...), request_body: Dict = Body(...)):
    query = request_body.get("query")
    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    # 1. Authenticate user access
    doc_resp = supabase_client.table('documents').select('document_id').eq('document_id', doc_id).eq('user_id', user_id).single().execute()
    if not doc_resp.data:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")

    # 2. Fetch existing chat history
    session_resp = supabase_client.table('chat_sessions').select('session_id, chat_history').eq('document_id', doc_id).eq('user_id', user_id).execute()
    existing_history, session_id = (session_resp.data[0].get('chat_history', []), session_resp.data[0].get('session_id')) if session_resp.data else ([], None)

    # 3. Perform Vector Search
    model = get_embedding_model()
    query_embedding = model.encode(query).tolist()
    search_results = supabase_client.rpc('match_document_chunks', {
        'query_embedding': query_embedding, 'p_doc_id': doc_id, 'match_threshold': 0.10, 'match_count': 5
    }).execute().data

    print("search results are:", search_results)

    answer = None
    if not search_results:
        answer = "I couldn't find any information in the document related to your question. Please try rephrasing."
    else:
        context_text = "\n---\n".join([item['content'] for item in search_results])
        history_text = "\n".join([f"{msg['role']}: {msg['content']}" for msg in existing_history])
        prompt = (
        "You are a helpful and precise AI assistant. Your task is to answer the user's 'Current Question' based *only* on the 'Retrieved Document Context'.\n"
        "Use the 'Chat History' to understand the conversational context (e.g., if the user asks 'why?'), but do not use it as a source for your answer. If the history is not relevant, ignore it.\n"
        "**Your answer must be based exclusively on the facts within the 'Retrieved Document Context'. Do not make up information.**\n\n"
        f"---BEGIN CHAT HISTORY---\n{history_text or 'No history yet.'}\n---END CHAT HISTORY---\n\n"
        f"---BEGIN RETRIEVED DOCUMENT CONTEXT---\n{context_text}\n---END RETRIEVED DOCUMENT CONTEXT---\n\n"
        f"**Current Question:** {query}\n\n"
        "**Answer:**"
    )

        for model_info in FALLBACK_MODELS:
            try:
                def _call_openrouter():
                    return openrouter_client.chat.completions.create(extra_headers=openrouter_headers, model=model_info['model'], messages=[{"role": "user", "content": prompt}])
                completion = await asyncio.to_thread(_call_openrouter)
                answer = completion.choices[0].message.content
                if answer: break
            except Exception as e:
                logger.warning(f"Chat generation with {model_info['model']} failed: {e}")

    if not answer:
        raise HTTPException(status_code=500, detail="All AI models failed to generate a response.")

    # 5. Append to history and save to DB
    new_history = existing_history + [{"role": "user", "content": query}, {"role": "ai", "content": answer}]
    
    try:
        if session_id:
            # Session exists, UPDATE it
            supabase_client.table('chat_sessions').update({"chat_history": new_history, "last_updated": "now()"}).eq('session_id', session_id).execute()
            session_id_to_return = session_id
        else:
            # No session exists, INSERT a new one
            session_id_to_return = str(uuid.uuid4())
            supabase_client.table('chat_sessions').insert({
                "session_id": session_id_to_return,
                "doc_id": doc_id,
                "user_id": user_id,
                "chat_history": new_history
            }).execute()
        logger.info(f"Chat history saved for session {session_id_to_return}")
    except Exception as e:
        logger.error(f"Failed to save chat history: {e}")
        traceback.print_exc() # Log the full error but don't crash
        # The user still gets their answer even if saving fails.
    
    return {"session_id": session_id_to_return, "chat_session": new_history, "current_answer": answer}