/**
 * Authentication API service
 * Handles all authentication-related API calls
 */

import { AuthResponse, LoginRequest, SignupRequest } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

class AuthAPI {
  private baseURL: string;

  constructor() {
    this.baseURL = `${API_BASE_URL}/api/auth`;
  }

  /**
   * Sign up a new user
   */
  async signup(userData: SignupRequest): Promise<AuthResponse> {
    try {
      const response = await fetch(`${this.baseURL}/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // Handle pydantic validation errors (detail can be array of objects)
        let message = 'Signup failed';
        if (typeof errorData.detail === 'string') {
          message = errorData.detail;
        } else if (Array.isArray(errorData.detail)) {
          message = errorData.detail.map((e: any) => e.msg || e.message || JSON.stringify(e)).join(', ');
        }
        throw new Error(message);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Signup error:', error);
      throw error;
    }
  }

  /**
   * Log in an existing user
   */
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      const response = await fetch(`${this.baseURL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // Handle pydantic validation errors (detail can be array of objects)
        let message = 'Login failed';
        if (typeof errorData.detail === 'string') {
          message = errorData.detail;
        } else if (Array.isArray(errorData.detail)) {
          message = errorData.detail.map((e: any) => e.msg || e.message || JSON.stringify(e)).join(', ');
        }
        throw new Error(message);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  /**
   * Log out the current user
   */
  async logout(): Promise<void> {
    try {
      const token = this.getToken();
      if (!token) {
        return; // Already logged out
      }

      const response = await fetch(`${this.baseURL}/logout`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.warn('Logout error:', errorData.detail || 'Logout failed');
      }
    } catch (error) {
      console.error('Logout error:', error);
      // Don't throw error for logout - user should be logged out regardless
    }
  }

  /**
   * Get stored token from localStorage
   */
  private getToken(): string | null {
    return localStorage.getItem('lumina_token');
  }

  /**
   * Store token in localStorage
   */
  setToken(token: string): void {
    localStorage.setItem('lumina_token', token);
  }

  /**
   * Remove token from localStorage
   */
  removeToken(): void {
    localStorage.removeItem('lumina_token');
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return !!this.getToken();
  }
}

export const authAPI = new AuthAPI();
