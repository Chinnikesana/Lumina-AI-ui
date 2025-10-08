const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const authHeaders = () => {
  const token = localStorage.getItem('lumina_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  } as Record<string, string>;
};

const handle = async (res: Response) => {
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `HTTP ${res.status}`);
  }
  return res.json();
};

export type NoteResponse = {
  note_id: string | null;
  note_content: string;
  last_updated: string | null;
};

export const notesAPI = {
  async getNote(docId: string): Promise<NoteResponse> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/notes/${encodeURIComponent(docId)}/notes?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, { headers: authHeaders() });
    return handle(res);
  },

  async saveNote(docId: string, noteContent: string): Promise<{ status: string; message: string }> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/notes/${encodeURIComponent(docId)}/notes?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ note_content: noteContent }),
    });
    return handle(res);
  },
};

export default notesAPI;
