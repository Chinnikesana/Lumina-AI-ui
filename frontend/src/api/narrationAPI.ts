/**
 * Narration API service
 * Handles all narration-related API calls
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = localStorage.getItem('lumina_token');
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` })
  };
};

// Helper function to handle fetch responses
const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
  }
  return response.json();
};

// Types
export interface NarrationSegment {
  transcript_id: string;
  transcript_text: string;
  highlight_bounding_box_ids: string[];
  scroll_to_bounding_box_id: string;
  estimated_duration_ms: number;
}

export interface NarrationChunk {
  chunk_no: number;
  segments: NarrationSegment[];
  context_summary_for_next_chunk: string;
}

export interface NarrationBboxData {
  overview?: {
    transcript_text?: string;
    duration?: number;
    [key: string]: any;
  };
  narrations: NarrationChunk[];
}

export interface Narration {
  id: string;
  document_id: string;
  context?: string;
  narration_bbox?: NarrationBboxData;
  created_at: string;
  last_updated: string;
  status: 'pending' | 'processing' | 'completed';
}

export interface NarrationCreate {
  document_id: string;
  context?: string;
  narration_bbox?: NarrationBboxData;
}

export interface NarrationUpdate {
  context?: string;
  narration_bbox?: NarrationBboxData;
  status?: 'pending' | 'processing' | 'completed';
}

// API Functions
export const narrationAPI = {
  /**
   * Create a new narration
   */
  async createNarration(data: NarrationCreate): Promise<Narration> {
    const response = await fetch(`${API_BASE_URL}/api/narrations/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },

  /**
   * Get narration by ID
   */
  async getNarration(narrationId: string): Promise<Narration> {
    const response = await fetch(`${API_BASE_URL}/api/narrations/${narrationId}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  
  async getDocumentNarrations(documentId: string): Promise<Narration[]> {
    const response = await fetch(`${API_BASE_URL}/api/narrations/document/${documentId}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  /**
   * Update narration
   */
  async updateNarration(narrationId: string, data: NarrationUpdate): Promise<Narration> {
    const response = await fetch(`${API_BASE_URL}/api/narrations/${narrationId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },

  /**
   * Delete narration
   */
  async deleteNarration(narrationId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/narrations/${narrationId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
    }
  },

  /**
   * Get the latest narration for a document (most commonly used)
   */
  async getLatestNarration(documentId: string): Promise<Narration | null> {
    const narrations = await this.getDocumentNarrations(documentId);
    return narrations.length > 0 ? narrations[0] : null;
  },
};

export default narrationAPI;
