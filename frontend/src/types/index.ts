export interface User {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  created_at: string;
  last_login?: string;
  status: string;
}

// API Types
export interface AuthResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

export interface UserUpdateRequest {
  first_name?: string;
  last_name?: string;
  email?: string;
}

export interface Session {
  id: string;
  title: string;
  type: 'pdf' | 'doc' | 'ppt' | 'video';
  createdAt: string;
  thumbnail?: string;
  status: 'processing' | 'ready' | 'playing' | 'completed';
}

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export interface TranscriptSegment {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  isActive: boolean;
}