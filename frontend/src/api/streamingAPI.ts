/**
 * Streaming API service
 * Handles Server-Sent Events for real-time document processing
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export type SSEMessage =
  | { type: 'overview'; narration_text: string; duration?: number }
  | { type: 'narration_chunk'; chunk: any }
  | { type: 'error'; message: string };

export class DocumentSSEStream {
  private eventSource: EventSource | null = null;
  constructor(
    private onMessage: (msg: SSEMessage) => void,
    private onError: (err: Error) => void,
    private onComplete: () => void
  ) {}

  start(documentId: string) {
    const userRaw = localStorage.getItem('user_data');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const qp = user?.user_id ? `?user_id=${encodeURIComponent(user.user_id)}` : '';
    const url = `${API_BASE_URL}/api/documents/stream/${encodeURIComponent(documentId)}${qp}`;
    this.eventSource = new EventSource(url);

    this.eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'error') {
          this.onError(new Error(data.message || 'Streaming error'));
          this.stop();
          return;
        }
        // Emit message; caller decides UI updates
        this.onMessage(data as SSEMessage);
      } catch (e) {
        console.error('SSE parse error', e);
        this.onError(new Error('Failed to parse SSE message'));
      }
    };

    this.eventSource.onerror = (e) => {
      console.error('SSE connection error', e);
      this.onError(new Error('SSE connection error'));
      this.stop();
    };
  }

  stop() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
      this.onComplete();
    }
  }
}

export const streamingAPI = {
  startStream(
    documentId: string,
    onMessage: (msg: SSEMessage) => void,
    onError: (err: Error) => void,
    onComplete: () => void
  ): DocumentSSEStream {
    const s = new DocumentSSEStream(onMessage, onError, onComplete);
    s.start(documentId);
    return s;
  },
};

export default streamingAPI;
