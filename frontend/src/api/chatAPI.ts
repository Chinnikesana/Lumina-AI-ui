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

export type ChatTurn = { role: 'user' | 'ai'; content: string };

export const chatAPI = {
  async getHistory(docId: string): Promise<{ chat_session: ChatTurn[]; session_id?: string | null }>{
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/chat/${encodeURIComponent(docId)}/chat?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, { headers: authHeaders() });
    return handle(res);
  },

  async send(docId: string, query: string, history: ChatTurn[]): Promise<{ chat_session: ChatTurn[]; current_answer: string }>{
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/chat/${encodeURIComponent(docId)}/chat?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ query, history }),
    });
    return handle(res);
  },
};

export default chatAPI;
