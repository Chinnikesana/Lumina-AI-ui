import json
import asyncio
import traceback
from fastapi import APIRouter, HTTPException, status, Query
from openai import OpenAI
from langchain_google_genai import ChatGoogleGenerativeAI

from ..core.supabase_client import supabase_client
from ..core.logger import get_logger
from ..core.config import settings

router = APIRouter()
logger = get_logger(__name__)

# --- 1. LLM & Library Initialization ---

# Primary LLM for Q&A Generation
llm_gemini = ChatGoogleGenerativeAI(
    model="gemini-2.5-pro",
    google_api_key=settings.GOOGLE_API_KEY,
    temperature=0.4
)

# OpenRouter client for fallbacks
openrouter_client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPENROUTER_API_KEY,
)
openrouter_headers = {
    "HTTP-Referer": "https://lumina.ai", # Placeholder
    "X-Title": "Lumina AI Narrator",      # Placeholder
}

# Fallback Models
FALLBACK_MODELS = [
    {"name": "deepseek", "model": "deepseek/deepseek-chat-v3.1:free"},
    {"name": "chimera", "model": "tngtech/deepseek-r1t2-chimera:free"},
]

# --- 2. The Endpoint ---

@router.post("/{doc_id}/knowledgetest")
async def generate_knowledge_test(doc_id: str, user_id: str = Query(...)):
    """
    Generates a 15-question multiple-choice quiz based on the document's content.
    """

    # 1. Verify document ownership and retrieve its content
    doc_resp = supabase_client.table('documents').select('doc_content').eq('document_id', doc_id).eq('user_id', user_id).single().execute()

    if not doc_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found or access is denied.")
        
    doc_content = doc_resp.data.get("doc_content")
    if not doc_content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Document content is not available for test generation.")

    # 2. Craft the Master Prompt for Q&A Generation
    prompt = (
        "You are an expert educator and skilled quiz designer. Your task is to create a comprehensive knowledge test based on the provided document content. The test must consist of exactly 15 multiple-choice questions.\n\n"
        "**Instructions:**\n"
        "1.  **Question Distribution:** Generate the questions with the following difficulty distribution:\n"
        "    -   5 **Easy** questions: These should test foundational concepts and key definitions.\n"
        "    -   5 **Medium** questions: These should require the user to apply concepts or interpret information.\n"
        "    -   5 **Hard** questions: These should challenge the user to synthesize information, evaluate scenarios, or solve complex problems based on the text.\n"
        "2.  **Full Coverage:** Ensure the questions cover the *entire breadth* of the document content, from beginning to end.\n"
        "3.  **Question Format:** Each question must be a multiple-choice question with exactly four options.\n"
        "4.  **Answer and Explanation:** For each question, you must identify the correct answer and provide a brief, clear explanation for why it is correct.\n\n"
        "**Document Content:**\n---\n"
        f"{doc_content}\n"
        "---\n\n"
        "**Required JSON Output Format:**\n"
        "Your response MUST be a single, valid JSON list of objects. Do not include any other text, markdown, or explanations outside of the JSON structure. Follow this format precisely:\n"
        "[\n"
        "  {\n"
        "    \"id\": \"1\",\n"
        "    \"question\": \"What is the primary concept discussed in the first section?\",\n"
        "    \"options\": [\n"
        "      \"Option A\",\n"
        "      \"Option B\",\n"
        "      \"The Correct Option\",\n"
        "      \"Option D\"\n"
        "    ],\n"
        "    \"correctAnswer\": 2, // The zero-based index of the correct option (0, 1, 2, or 3)\n"
        "    \"explanation\": \"A concise explanation of why the correct answer is right, based on the document's content.\"\n"
        "  },\n"
        "  { ... next question ... }\n"
        "]"
    )

    # 3. Attempt to generate Q&A with fallback logic
    try:
        # Attempt 1: Primary LLM (Gemini)
        logger.info(f"Generating knowledge test for doc_id {doc_id} with Gemini 1.5 Pro...")
        try:
            response = await llm_gemini.ainvoke(prompt)
            response_text = response.content.strip().replace("```json", "").replace("```", "")
            questions_data = json.loads(response_text)
            logger.info("Successfully generated test with Gemini.")
            return questions_data
        except Exception as e:
            logger.warning(f"Gemini failed to generate test for doc_id {doc_id}: {e}. Trying fallbacks.")

        # Attempts 2+: Fallback LLMs (OpenRouter)
        for model_info in FALLBACK_MODELS:
            try:
                model_name = model_info['name']
                logger.info(f"Attempting with fallback LLM '{model_name}' via OpenRouter...")
                
                def _call_openrouter():
                    return openrouter_client.chat.completions.create(
                        extra_headers=openrouter_headers,
                        model=model_info['model'],
                        messages=[{"role": "user", "content": prompt}],
                        response_format={"type": "json_object"}
                    )

                completion = await asyncio.to_thread(_call_openrouter)
                content = completion.choices[0].message.content
                questions_data = json.loads(content)
                logger.info(f"Successfully generated test with '{model_name}'.")
                return questions_data
            except Exception as e:
                logger.warning(f"Fallback LLM '{model_name}' failed: {e}. Trying next.")
        
        # If all models fail, raise the final error
        raise Exception("All configured LLMs failed to generate the knowledge test.")

    except Exception as e:
        logger.error(f"Failed to generate knowledge test for doc_id {doc_id}: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to generate knowledge test.")