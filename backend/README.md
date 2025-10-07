# Lumina AI Tutor Backend

A comprehensive FastAPI backend for the Lumina AI Tutor application, featuring advanced document processing with LangGraph and Gemini 2.5 Pro.

## Features

- **Authentication System**: JWT-based authentication with Supabase integration
- **Document Processing**: AI-powered document analysis using LangGraph workflow
- **Real-time Streaming**: Server-Sent Events for live processing updates
- **Text-to-Speech**: Integrated TTS service for audio generation
- **Database Integration**: Supabase PostgreSQL with proper data modeling

## Architecture

### Core Components

1. **Document Processing Pipeline** (`services/document_processing.py`)
   - LangGraph-based workflow with multiple AI agents
   - Document parsing with PyMuPDF and spaCy
   - Gemini 2.5 Pro integration for narration generation
   - Bounding box extraction for precise text highlighting

2. **Streaming Service** (`routers/streaming.py`)
   - Real-time Server-Sent Events
   - Document processing status updates
   - Live narration streaming

3. **Authentication System** (`routers/auth.py`)
   - JWT token management
   - Supabase user integration
   - Secure password hashing with bcrypt

4. **Data Models** (`models/models.py`)
   - SQLAlchemy models for documents and narrations
   - Pydantic schemas for API validation
   - Proper JSON structure for narration data

## Installation

1. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

2. **Install spaCy Model**
   ```bash
   python -m spacy download en_core_web_sm
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   # Edit .env with your configuration
   ```

4. **Required Environment Variables**
   ```env
   DATABASE_URL=postgresql+asyncpg://user:password@host:5432/dbname
   SUPABASE_URL=https://your-project.supabase.co
   ANON_KEY=your-supabase-anon-key
   JWT_SECRET=your-jwt-secret
   GOOGLE_API_KEY=your-google-api-key
   ```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Documents
- `POST /api/documents/` - Upload document
- `GET /api/documents/{id}` - Get document details
- `GET /api/documents/` - Get user documents
- `PUT /api/documents/{id}` - Update document
- `DELETE /api/documents/{id}` - Delete document

### Narrations
- `POST /api/narrations/` - Create narration
- `GET /api/narrations/{id}` - Get narration details
- `GET /api/narrations/document/{document_id}` - Get document narrations
- `PUT /api/narrations/{id}` - Update narration
- `DELETE /api/narrations/{id}` - Delete narration

### Streaming
- `POST /api/streaming/process-document` - Start document processing (SSE)
- `GET /api/streaming/document-status/{id}` - Get processing status

## Document Processing Workflow

### Phase 1: Document Parsing
1. **File Upload**: PDF/DOC files uploaded via multipart form
2. **Text Extraction**: PyMuPDF extracts text with bounding box coordinates
3. **Indexing**: Creates indexed data structure for text segments
4. **Storage**: Saves document metadata to Supabase

### Phase 2: AI Processing
1. **Overview Generation**: Gemini 2.5 Pro creates concise document overview
2. **Chunk Processing**: Document split into logical chunks
3. **Detailed Narration**: AI generates detailed explanations with bounding box references
4. **Context Management**: Maintains context between chunks for coherence

### Phase 3: Streaming & Storage
1. **Real-time Updates**: SSE streams processing progress to frontend
2. **Audio Generation**: TTS service creates audio for narration segments
3. **Database Storage**: Complete narration data saved to Supabase
4. **Status Updates**: Document status updated throughout process

## Data Structure

### Narration JSON Format
```json
{
  "overview": {
    "transcript_text": "Document overview...",
    "duration": 5000
  },
  "narrations": [
    {
      "chunk_no": 1,
      "segments": [
        {
          "transcript_id": "T1",
          "transcript_text": "Explanation text...",
          "highlight_bounding_box_ids": ["p1_b1_id", "p1_b2_id"],
          "scroll_to_bounding_box_id": "p1_b1_id",
          "estimated_duration_ms": 3500
        }
      ],
      "context_summary_for_next_chunk": "Summary for continuity"
    }
  ]
}
```

## Running the Server

```bash
python main.py
```

The server will start on `http://localhost:8000` with:
- API documentation at `/docs`
- Health check at `/health`
- Real-time streaming endpoints

## Development

### Adding New AI Agents
1. Create new agent class in `services/document_processing.py`
2. Add node to LangGraph workflow
3. Define proper state transitions
4. Update prompt templates as needed

### Extending TTS Service
1. Add new provider in `services/tts_service.py`
2. Implement provider-specific audio generation
3. Update configuration for API keys
4. Test with different voice options

### Database Schema Changes
1. Update models in `models/models.py`
2. Create migration scripts
3. Update Pydantic schemas
4. Test API endpoints

## Performance Considerations

- **Async Processing**: All I/O operations are asynchronous
- **Chunking Strategy**: Large documents processed in manageable chunks
- **Memory Management**: Efficient context passing between AI agents
- **Streaming**: Real-time updates prevent timeout issues
- **Caching**: Bounding box index cached for quick lookups

## Security

- **JWT Authentication**: Secure token-based authentication
- **Input Validation**: Pydantic schemas validate all inputs
- **File Type Validation**: Only allowed file types accepted
- **User Isolation**: Users can only access their own documents
- **Error Handling**: Comprehensive error handling and logging

## Monitoring

- **Structured Logging**: Comprehensive logging with different levels
- **Health Checks**: Built-in health monitoring
- **Error Tracking**: Detailed error logging for debugging
- **Performance Metrics**: Processing time and status tracking

## Future Enhancements

- **Multi-language Support**: Extend to support multiple languages
- **Advanced TTS**: Integration with premium TTS services
- **Caching Layer**: Redis for improved performance
- **Batch Processing**: Process multiple documents simultaneously
- **Analytics**: User engagement and learning analytics