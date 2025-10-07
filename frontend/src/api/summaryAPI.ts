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

export type SummaryResponse = {
  summary: {
    narrative_summary?: string;
    key_points?: string[];
  } | null;
};

export const summaryAPI = {
  async getSummary(docId: string): Promise<SummaryResponse> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/summary/${encodeURIComponent(docId)}/summary?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, { headers: authHeaders() });
    return handle(res);
  },

  async generateSummary(docId: string): Promise<SummaryResponse> {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const userId = user?.user_id;
    const url = `${API_BASE_URL}/api/summary/${encodeURIComponent(docId)}/summary?user_id=${encodeURIComponent(userId)}`;
    const res = await fetch(url, { method: 'POST', headers: authHeaders() });
    return handle(res);
  },
};

export default summaryAPI;
