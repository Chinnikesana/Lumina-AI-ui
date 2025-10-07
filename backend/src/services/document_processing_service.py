

import os
import asyncio
import json
import traceback
from typing import Dict, List, Any, Optional, AsyncGenerator, TypedDict

from langchain_core.messages import HumanMessage
from langchain.prompts import ChatPromptTemplate
from openai import OpenAI
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import StateGraph, END
from langchain.text_splitter import RecursiveCharacterTextSplitter

from ..core.logger import get_logger
from ..core.supabase_client import supabase_client
from ..core.config import settings
import spacy
from spacy_layout import spaCyLayout

logger = get_logger(__name__)


# Ensure docling/spacy_layout PDF backend is available; provide clear error if not.
try:
    import pypdfium2  # required by docling's PDF backend used in spacy_layout
except Exception as e:
    logger.error("Dependency missing: pypdfium2 is required by spacy_layout/docling. Install with 'pip install pypdfium2'.")
    raise

# --- 1. LLM & Library Initialization ---

YOUR_SITE_URL = "https://lumina.ai"  # Placeholder
YOUR_SITE_NAME = "Lumina AI Narrator"  # Placeholder

def build_simple_prompt(context: Optional[str], chunk: Dict[str, Any], clean_text_input: str, user_input: Optional[str]) -> str:
    return (
        "You are an efficient and clear guide. Your goal is to provide a **brief, high-level summary** of a document section. "
        "Your response MUST be a single, valid JSON object.\n\n"
        f"**Previous Context:** We just covered: '{context or 'the beginning of the document.'}'\n\n"
        f"**Current Section to Explain:** '{chunk['section_title']}'\n"
        f"**Content of this section:**\n---\n{clean_text_input}\n---\n\n"
        f"**User's Custom Instructions:** {user_input or 'Provide a simple summary.'}\n\n"
        "--- YOUR TEACHING PLAN (SIMPLE) ---\n"
        "1.  **Summarize, Don't Elaborate:** Create one, maximum two, narration segments that summarize the entire content chunk.\n"
        "2.  **Handle Content Briefly:** For tables/formulas, mention topic briefly; for text, give a one-sentence main point.\n"
        "3.  **Broad Highlighting:** In `highlight_ids`, include all segment IDs from the content summarized.\n"
        "4.  **Provide a Simple Context Summary:** Add `context_summary_for_next_chunk`.\n\n"
        "--- REQUIRED JSON OUTPUT FORMAT ---\n"
        "{{\n"
        "  \"narration_segments\": [\n"
        "    {\"transcript_text\": \"This section provides a high-level summary of...\", \"highlight_ids\": [\"seg_1\", \"seg_2\"]}\n"
        "  ],\n"
        "  \"context_summary_for_next_chunk\": \"We just summarized the section.\"\n"
        "}}"
    )

def build_detailed_prompt(context: Optional[str], chunk: Dict[str, Any], clean_text_input: str, user_input: Optional[str]) -> str:
    return (
        "You are an expert and friendly tutor. Explain the section clearly and engagingly. "
        "Your response MUST be a single, valid JSON object.\n\n"
        f"**Previous Context:** We just finished discussing: '{context or 'the beginning of the document.'}'\n\n"
        f"**Current Section to Explain:** '{chunk['section_title']}'\n"
        f"**Content of this section:**\n---\n{clean_text_input}\n---\n\n"
        f"**User's Custom Instructions:** {user_input or 'Explain clearly and in detail.'}\n\n"
        "--- YOUR TEACHING PLAN (DETAILED) ---\n"
    "1.  **Start with a Transition:** Begin with a friendly, conversational sentence that connects to the 'Previous Context' to ensure a smooth flow.\n"
    "2.  **Explain, Don't Just Read:** Teach the *meaning*, *purpose*, and *importance* of the information. Do not simply repeat the text verbatim.\n"
    "3.  **Handle Content Types Intelligently:**\n"
    "    -   **For Tables:** Announce that you are looking at a table. Summarize its main findings or trends. Do NOT read every cell.\n"
    "    -   **For Formulas or Code:** Explain what the formula *does* or what the code *achieves* in simple terms.\n"
    "    -   **For Important Concepts:** Provide a more detailed, multi-sentence explanation. Break it down into smaller parts.\n"
    "    -   **For Simple Lists/Text:** Briefly summarize these to keep the lesson moving.\n"
    "4.  **Use Intelligent Highlighting:** For each `narration_segment`, be very selective with `highlight_ids`:\n"
    "    -   When explaining a *specific* point, include only its ID.\n"
    "    -   When summarizing multiple related points, include all their IDs.\n"
    "    -   For general introductions and transitions, use an empty list `[]`.\n"
    "5.  **Summarize for Continuity:** Conclude with a `context_summary_for_next_chunk` that briefly states what you just covered.\n\n"
        "--- REQUIRED JSON OUTPUT FORMAT ---\n"
        "{{\n"
        "  \"narration_segments\": [\n"
        "    {\"transcript_text\": \"...\", \"highlight_ids\": [\"...\"]}\n"
        "  ],\n"
        "  \"context_summary_for_next_chunk\": \"...\"\n"
        "}}"
    )





llm_gemini = ChatGoogleGenerativeAI(
    model="gemini-2.5-flash",
    google_api_key=settings.GOOGLE_API_KEY,
    temperature=0.4
)

# Define default headers to be sent with every OpenRouter request
openrouter_headers = {
    "HTTP-Referer": "https://localhost:5173",
    "X-Title": "Lumina AI Narrator",
}

# OpenRouter client via official OpenAI SDK
openrouter_client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPENROUTER_API_KEY,
)

openrouter_client2 = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=settings.OPENROUTER_API_KEY2,
)



# Token limits (approximate)
GEMINI_INPUT_LIMIT = 1048576  # 1,048,576
DEEPSEEK_INPUT_LIMIT = 163800    # 163,800
GEMINI_SAFE_LIMIT = int(GEMINI_INPUT_LIMIT * 0.7)
DEEPSEEK_SAFE_LIMIT = int(DEEPSEEK_INPUT_LIMIT * 0.7)

# Define OpenRouter narration models and their context token limits.
NARRATION_MODELS_CONFIG = {
    # "grok": {"model": "x-ai/grok-4-fast:free", "limit": GROK_INPUT_LIMIT},
    "gemini": {"model": "google/gemini-2.0-flash:free", "limit": GEMINI_INPUT_LIMIT},
    "deepseek": {"model": "deepseek/deepseek-chat-v3.1:free", "limit": DEEPSEEK_INPUT_LIMIT},
    "chimera": {"model": "tngtech/deepseek-r1t2-chimera:free", "limit": 163840},

    "glm": {"model": "z-ai/glm-4.5-air:free", "limit": 128000},

}
SAFE_TOKEN_LIMIT = DEEPSEEK_INPUT_LIMIT * 0.85


nlp = spacy.blank("en")
layout = spaCyLayout(nlp)

# --- 2. LangGraph State Definition ---

class GraphState(TypedDict):
    document_id: str
    local_path: str
    user_input: Optional[str]
    parsed_data: Optional[Dict[str, Any]]
    overview_text: Optional[str]
    final_narration_output: Optional[Dict[str, Any]]

# --- 3. Graph Node Definitions ---

def parse_document_node(state: GraphState) -> Dict[str, Any]:
    """Parses text, layout, AND tables from the document."""
    logger.info(f"NODE[parse_document]: Starting for path: {state['local_path']}")
    try:
        doc = layout(state['local_path'])
        markdown_text = doc._.markdown
        if markdown_text:
            supabase_client.table('documents').update({
                'doc_content': markdown_text
            }).eq('document_id', state['document_id']).execute()
            logger.info(f"NODE[parse_document]: Saved markdown content ({len(markdown_text)} chars) to documents table.")
        # --- END NEW ---
        # Collect both text spans and tables as unified segments and then sort by page,y to preserve natural order.
        all_segments, bbox_index, counter = [], {}, 1
        
        for span in doc.spans.get("layout", []):
            if not span.text.strip(): continue
            span_layout = span._.layout
            seg_id = f"seg_{counter}"
            bbox = {"x": span_layout.x, "y": span_layout.y, "width": span_layout.width, "height": span_layout.height, "page_no": span_layout.page_no}
            segment = {"id": seg_id, "text": span.text, "label": span.label_, "bbox": bbox}
            all_segments.append(segment)
            bbox_index[seg_id] = segment
            counter += 1

        for table in doc._.tables:
            seg_id = f"seg_{counter}"
            table_md = table.to_markdown().strip()
            bbox_ref = table.cells[0][0]._.layout if table.cells and table.cells[0] else None
            bbox = {"x": bbox_ref.x, "y": bbox_ref.y, "width": bbox_ref.width, "height": bbox_ref.height, "page_no": table.page_no} if bbox_ref else None
            segment = {"id": seg_id, "text": f"The following is a data table:\n\n{table_md}", "label": "table", "bbox": bbox}
            all_segments.append(segment)
            bbox_index[seg_id] = segment
            counter += 1
            
        all_segments.sort(key=lambda s: ((s['bbox'] or {}).get('page_no', 0), (s['bbox'] or {}).get('y', 0)))
        parsed_data = {"text_segments": all_segments, "bounding_box_index": bbox_index}
        logger.info(f"NODE[parse_document]: Successfully parsed {len(all_segments)} segments (including tables).")
        # Concise debug preview of ordering and labels
        try:
            preview = [
                {
                    "id": s["id"],
                    "label": s.get("label"),
                    "page": s.get("page"),
                    "y": (s.get("bbox") or {}).get("y"),
                    "text_preview": (s.get("text") or "")[:60]
                }
                for s in all_segments[:10]
            ]
            print("[parse_document] first_10_segments:", json.dumps(preview, ensure_ascii=False))
        except Exception:
            pass
        return {"parsed_data": parsed_data}
    except Exception as e:
        logger.error(f"NODE[parse_document]: CRITICAL FAILURE: {e}"); traceback.print_exc(); raise

async def generate_overview_node(state: GraphState) -> Dict[str, Any]:
    """Generates the document overview using Gemini 2.5 Pro."""
    logger.info("NODE[generate_overview]: Calling Gemini 2.5 Pro for summary...")
    full_text = " ".join(seg["text"] for seg in state['parsed_data']["text_segments"])
    # prompt = f"Create a concise, engaging 2-3 sentence overview for the document text below.\nUser Instructions: {state['user_input'] or 'None'}\n\n---\n{full_text}\n---\n\nRespond ONLY with a valid JSON object in the format: {{\"overview_text\": \"...\"}}"
    prompt=f"""
    You are an expert educator and a friendly guide. Your goal is to read the entire document text provided below and create a short, welcoming overview. This will be the very first thing a learner hears, so it needs to be simple, engaging, and set the stage for the lesson.

    Guidelines:

    Be Simple and Clear: Explain the document's main topic in simple words that anyone can understand. Avoid jargon.

    Be Engaging: Use a warm, welcoming, and encouraging tone. Make the listener excited to learn.

    Set Expectations: Briefly hint at what the user will discover or learn in the document without going into detail.

    Keep it Concise: The entire overview should only be 2-3 sentences long.

    User's Custom Instructions:
    {state['user_input']}

    Full Document Text:
    {full_text}
    Your Task:
    Based on the text and guidelines, generate the overview. You MUST respond ONLY with a valid JSON object in the following format:
    {{"overview_text": "Your friendly 3-4 sentence overview goes here."}}
    
        """
    response = await llm_gemini.ainvoke(prompt)
    try:
        overview_data = json.loads(response.content.strip().replace("```json", "").replace("```", ""))
        return {"overview_text": overview_data.get("overview_text", "Overview generation failed.")}
    except json.JSONDecodeError:
        logger.warning("NODE[generate_overview]: Failed to parse JSON, returning raw LLM content.")
        return {"overview_text": response.content}

def persist_initial_state_node(state: GraphState) -> Dict[str, Any]:
    """Groups data into token-aware chunks and saves state to `narration_bbox` and `raw_data` columns."""
    logger.info(f"NODE[persist_state]: Saving state for doc_id: {state['document_id']}")
    
    # Greedy packing across the whole document targeting Gemini's safe limit.
    # We still attach a section_title using the first header encountered in a chunk, otherwise a generic title.
    final_chunks: List[Dict[str, Any]] = []
    chunk_text, chunk_segs, chunk_title = "", [], None
    def token_estimate(chars: int) -> int: return int(chars * 0.25)

    for seg in state['parsed_data']['text_segments']:
        seg_text = f'ID: {seg["id"]}, Text: {seg["text"]}\n'
        next_len = len(chunk_text) + len(seg_text)
        if token_estimate(next_len) > SAFE_TOKEN_LIMIT and chunk_segs:
            title = chunk_title or (chunk_segs[0]['text'][:60] + '...')
            final_chunks.append({"section_title": title, "segments": chunk_segs})
            print(f"[persist_state] emitted chunk tokens≈{token_estimate(len(chunk_text))}, segs={len(chunk_segs)}")
            chunk_text, chunk_segs, chunk_title = "", [], None
        if seg.get('label') in ['section_header', 'title'] and not chunk_title:
            chunk_title = seg['text']
        chunk_text += seg_text
        chunk_segs.append(seg)
    if chunk_segs:
        title = chunk_title or (chunk_segs[0]['text'][:60] + '...')
        final_chunks.append({"section_title": title, "segments": chunk_segs})
        print(f"[persist_state] emitted chunk tokens≈{token_estimate(len(chunk_text))}, segs={len(chunk_segs)}")

    overview_obj = {"transcript_text": state['overview_text'], "duration": len(state['overview_text'].split()) * 200}
    
    narration_bbox_payload = {"overview": overview_obj, "narrations": []}
    raw_data_payload = {
        "bounding_box_index": state['parsed_data'].get("bounding_box_index", {}),
        "chunks_to_process": final_chunks,
        "processed_chunk_index": -1
    }
    
    supabase_client.table('narrations').insert({
        "document_id": state['document_id'],
        "context": state['overview_text'],
        "narration_bbox": narration_bbox_payload,
        "raw_data": raw_data_payload,
        "status": "processing"
    }).execute()

    print("chunks to process:",final_chunks[0])
     
    
    return {"final_narration_output": narration_bbox_payload}

async def generate_narration_chunk_node(state: Dict) -> Dict[str, Any]:
    """Generates narration for a chunk with Gemini-first (within limit) and Grok fallback via OpenRouter."""
    chunk = state['current_chunk_data']
    context = state['current_context']
    user_input = state['user_input']
  

    clean_text_input = "\n".join([f'ID: {seg["id"]}, Text: "{seg["text"].strip()}"' for seg in chunk['segments']])
    print("clean_text_input",clean_text_input)

    # Build prompt from selected template
    mode = (user_input or "").strip().lower()
    use_simple = mode == "simple"
    prompt_text = build_simple_prompt(context, chunk, clean_text_input, user_input) if use_simple else build_detailed_prompt(context, chunk, clean_text_input, user_input)
    print(f"[narration] using_template={'SIMPLE' if use_simple else 'DETAILED'}")

    for model_name, model_info in NARRATION_MODELS_CONFIG.items():
        try:
            logger.info(f"NODE[narration]: Attempting with LLM '{model_name}' via OpenRouter...")
            # Call the OpenRouter API using OpenAI SDK, offloaded to a thread to avoid blocking
            def _call_openrouter():
                return openrouter_client.chat.completions.create(
                    extra_headers=openrouter_headers,
                    extra_body={},
                    model=model_info['model'],
                    messages=[
                        {"role": "user", "content": prompt_text}
                    ],
                )

            completion = await asyncio.to_thread(_call_openrouter)
            content = completion.choices[0].message.content if completion and completion.choices else "{}"
            narration_result = json.loads(content.strip().replace("```json", "").replace("```", ""))
            logger.info(f"NODE[narration]: Successfully generated narration with '{model_name}'.")
            print("narration_result",narration_result)
            return {"narration_result": narration_result}
        except Exception as e:
            logger.warning(f"NODE[narration]: LLM '{model_name}' failed: {e}. Trying next model.")

    raise Exception("All narration models failed.")

# --- 4. Main Service Class ---

class DocumentProcessingService:
    def __init__(self):
        workflow = StateGraph(GraphState)
        workflow.add_node("parse_document", parse_document_node)
        workflow.add_node("generate_overview", generate_overview_node)
        workflow.add_node("persist_initial_state", persist_initial_state_node)
        workflow.set_entry_point("parse_document")
        workflow.add_edge("parse_document", "generate_overview")
        workflow.add_edge("generate_overview", "persist_initial_state")
        workflow.add_edge("persist_initial_state", END)
        self._embedding_model = None

        self.initial_graph = workflow.compile()

    async def initial_processing(self, document_id: str, local_path: str, user_input: Optional[str] = None) -> Dict[str, Any]:
        """Runs the initial processing graph and returns the clean, frontend-facing narration object."""
        initial_state = {"document_id": document_id, "local_path": local_path, "user_input": user_input}
        final_state = await self.initial_graph.ainvoke(initial_state)
        return final_state['final_narration_output']

    async def stream_narration_chunks(self, document_id: str, user_id: str) -> AsyncGenerator[Dict, None]:
        """Loads state from `raw_data`, streams enriched chunks, and clears `raw_data` on completion."""
        narration_resp = supabase_client.table('narrations').select('narration_bbox, raw_data, context').eq('document_id', document_id).single().execute()
        if not narration_resp.data:
            yield {"type": "error", "message": "Narration state not found."}; return

        full_narration_bbox = narration_resp.data.get("narration_bbox", {})
        raw_data = narration_resp.data.get("raw_data")
        if not raw_data:
             yield {"type": "completion", "message": "Document already processed."}; return

        chunks_to_process = raw_data.get("chunks_to_process", [])
        last_processed_index = raw_data.get("processed_chunk_index", -1)
        bounding_box_index = raw_data.get("bounding_box_index", {})
        current_context = narration_resp.data.get("context")
        user_input_resp = supabase_client.table('documents').select('extra_input').eq('document_id', document_id).single().execute()
        user_input = user_input_resp.data.get('extra_input') if user_input_resp.data else None

        for i in range(last_processed_index + 1, len(chunks_to_process)):
            node_state = {"current_chunk_data": chunks_to_process[i], "current_context": current_context, "user_input": user_input}
            result_state = await generate_narration_chunk_node(node_state)
            narration_result = result_state['narration_result']
            
            for seg in narration_result.get("narration_segments", []):
                seg["highlight_bboxes"] = [bounding_box_index.get(id) for id in seg.get("highlight_ids", []) if bounding_box_index.get(id)]
                # Check if 'scroll_to_id' was already provided by the LLM (less likely but good practice)
                if "scroll_to_id" not in seg or not seg["scroll_to_id"]:
                    highlight_ids = seg.get("highlight_ids", [])
                    # Only set scroll_to_id if the list is NOT empty
                    if highlight_ids:
                        seg["scroll_to_id"] = highlight_ids[0]
                    else:
                        seg["scroll_to_id"] = None # Explicitly set to None if there are no highlights


            chunk_to_yield = {"chunk_no": i, **narration_result}
            # Debug what is going to the frontend for this chunk
            try:
                debug_summary = {
                    "chunk_no": i,
                    "segments_count": len(narration_result.get("narration_segments", [])),
                    "segments": [
                        {
                            "text_len": len((s.get("transcript_text") or "")),
                            "highlight_ids": s.get("highlight_ids", []),
                            "highlight_bboxes_count": len(s.get("highlight_bboxes", [])),
                            "scroll_to_id": s.get("scroll_to_id"),
                        }
                        for s in narration_result.get("narration_segments", [])
                    ],
                    "next_context_preview": (narration_result.get("context_summary_for_next_chunk") or "")[:120]
                }
                print("[stream] outbound_chunk:", debug_summary)
            except Exception:
                pass
            yield {"type": "narration_chunk", "chunk": chunk_to_yield}

            current_context = narration_result.get("context_summary_for_next_chunk", current_context)
            full_narration_bbox['narrations'].append(chunk_to_yield)
            raw_data['processed_chunk_index'] = i
            supabase_client.table('narrations').update({
                "narration_bbox": full_narration_bbox, "raw_data": raw_data, "context": current_context
            }).eq('document_id', document_id).execute()
            # Confirm persistence after each chunk
            print(f"[stream] persisted chunk {i}; narrations_total={len(full_narration_bbox.get('narrations', []))}")
        
        logger.info(f"Finalizing document {document_id}. Clearing raw_data column.")
        supabase_client.table('narrations').update({"raw_data": None}).eq('document_id', document_id).execute()
        supabase_client.table('documents').update({"status": "completed"}).eq('document_id', document_id).execute()
        supabase_client.table('narrations').update({"status": "completed"}).eq('document_id', document_id).execute()
        yield {"type": "completion", "message": "Document processing completed successfully."}

    def get_embedding_model(self):
        """Lazy loads the SentenceTransformer model once per service instance."""
        if self._embedding_model is None:
            from sentence_transformers import SentenceTransformer
            logger.info("Lazy-loading SentenceTransformer model for the first time...")
            self._embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
            logger.info("SentenceTransformer model loaded.")
        return self._embedding_model

    def _create_embeddings_sync(self, chunks: List[str]) -> List[List[float]]:
        """Synchronous helper function to be run in a separate thread."""
        logger.info(f"Thread started: Creating embeddings for {len(chunks)} chunks...")
        # This now correctly calls the instance method
        model = self.get_embedding_model()
        embeddings = model.encode(chunks).tolist()
        logger.info("Thread finished: Embeddings created.")
        return embeddings

    async def index_document_for_chat(self, document_id: str):
        """Asynchronous background task to split, embed, and store document content."""
        logger.info(f"Starting chat indexing for doc_id: {document_id}")
        try:
            doc_resp = supabase_client.table('documents').select('doc_content').eq('document_id', document_id).single().execute()
            
            if not doc_resp.data or not doc_resp.data.get('doc_content'):
                logger.error(f"Cannot index doc_id {document_id}: content not found.")
                return

            doc_content = doc_resp.data['doc_content']
            
            text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
            chunks = text_splitter.split_text(doc_content)
            if not chunks:
                logger.warning(f"No text chunks were produced for doc_id {document_id}. Skipping indexing.")
                return

            # Offload the blocking, CPU-intensive work to a thread
            embeddings = await asyncio.to_thread(self._create_embeddings_sync, chunks)

            rows_to_insert = [
                {"document_id": document_id, "content": chunk, "embedding": embedding}
                for chunk, embedding in zip(chunks, embeddings)
            ]
            
            supabase_client.table('document_chunks').insert(rows_to_insert).execute()
            logger.info(f"Successfully indexed {len(chunks)} chunks for doc_id: {document_id}")
            
        except Exception as e:
            logger.error(f"Chat indexing background task failed for doc_id {document_id}: {e}")
            traceback.print_exc()


document_processing_service = DocumentProcessingService()

