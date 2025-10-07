/**
 * Documents API service
 * Handles all document-related API calls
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
export interface Document {
  id: string;
  user_id: string;
  resource_url: string;
  extra_input?: string;
  type: 'simple' | 'medium' | 'detail';
  created_at: string;
  last_updated: string;
  status: 'pending' | 'processing' | 'completed';
  title?: string;
  description?: string;
  narration?: any;
}

export interface DocumentCreate {
  resource_url: string;
  extra_input?: string;
  type: 'simple' | 'medium' | 'detail';
}

export interface DocumentUpdate {
  extra_input?: string;
  type?: 'simple' | 'medium' | 'detail';
  status?: 'pending' | 'processing' | 'completed';
}

export interface UploadDocumentData {
  file: File;
  type: 'simple' | 'medium' | 'detail';
  extra_input?: string;
}

export interface UploadResponseInit {
  document_id: string;
  overview: { transcript_text: string; duration: number };
  narrations: any[];
  resource_url?: string; // optional signed URL returned by backend
}

// API Functions
export const documentsAPI = {
  /**
   * Upload a new document
   */
  async uploadDocument(data: UploadDocumentData): Promise<UploadResponseInit> {
    const formData = new FormData();
    formData.append('file', data.file);
    formData.append('type', data.type);
    if (data.extra_input) {
      formData.append('extra_input', data.extra_input);
    }
    // Attach user_id from localStorage saved user object
    const userRaw = localStorage.getItem('user_data');
    if (!userRaw) throw new Error('User not found in localStorage');
    const user = JSON.parse(userRaw);
    if (!user?.user_id) throw new Error('Invalid user data in localStorage');
    formData.append('user_id', user.user_id);

    const token = localStorage.getItem('lumina_token');
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/api/documents/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });

    return handleResponse(response);
  },

  /**
   * Get document by ID
   */
  async getDocument(documentId: string): Promise<Document> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userIdParam = user?.user_id ? `?user_id=${encodeURIComponent(user.user_id)}` : '';
    const response = await fetch(`${API_BASE_URL}/api/documents/${documentId}${userIdParam}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    return handleResponse(response);
  },

  /**
   * Get all documents for current user
   */
  async getUserDocuments(): Promise<any[]> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userIdParam = user?.user_id ? `?user_id=${encodeURIComponent(user.user_id)}` : '';
    const response = await fetch(`${API_BASE_URL}/api/documents/${userIdParam}`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    const data = await handleResponse(response);
    // Map to include id field for UI
    return (data as any[]).map((d: any) => ({
      id: d.doc_id || d.id || d.document_id,
      title: d.title,
      created_at: d.created_at,
      last_updated: d.last_updated,
      status: d.status,
      resource_url: d.resource_url,
      description: d.description,
    }));
  },

  /**
   * Update document
   */
  async updateDocument(documentId: string, data: DocumentUpdate): Promise<Document> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userIdParam = user?.user_id ? `?user_id=${encodeURIComponent(user.user_id)}` : '';
    const response = await fetch(`${API_BASE_URL}/api/documents/${documentId}${userIdParam}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(response);
  },

  /**
   * Delete document
   */
  async deleteDocument(documentId: string): Promise<void> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userIdParam = user?.user_id ? `?user_id=${encodeURIComponent(user.user_id)}` : '';
    const response = await fetch(`${API_BASE_URL}/api/documents/${documentId}${userIdParam}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
    }
  },
};

export default documentsAPI;
