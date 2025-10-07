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

export type MCQ = {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // zero-based index
  explanation: string;
};

export const knowledgetestAPI = {
  async generate(docId: string): Promise<MCQ[]> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/knowledgetest/${encodeURIComponent(docId)}/knowledgetest?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, { method: 'POST', headers: authHeaders() });
    return handle(res);
  },
};

export default knowledgetestAPI;
