/**
 * User API service
 * Handles all user-related API calls
 */

import { User, UserUpdateRequest, AuthResponse } from '../types/index';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

class UserAPI {
  private baseURL: string;

  constructor() {
    this.baseURL = `${API_BASE_URL}/api/user`;
  }

  /**
   * Get current user information
   */
  async getCurrentUser(): Promise<User> {
    try {
      const token = this.getToken();
      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`${this.baseURL}/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired or invalid
          this.removeToken();
          throw new Error('Authentication expired');
        }
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to get user info');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Get user error:', error);
      throw error;
    }
  }

  /**
   * Update current user information
   */
  async updateUser(userData: UserUpdateRequest): Promise<User> {
    try {
      const token = this.getToken();
      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`${this.baseURL}/update`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired or invalid
          this.removeToken();
          throw new Error('Authentication expired');
        }
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to update user');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Update user error:', error);
      throw error;
    }
  }

  /**
   * Delete current user account
   */
  async deleteUser(): Promise<void> {
    try {
      const token = this.getToken();
      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`${this.baseURL}/delete`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired or invalid
          this.removeToken();
          throw new Error('Authentication expired');
        }
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to delete user');
      }

      // Clear token after successful deletion
      this.removeToken();
    } catch (error) {
      console.error('Delete user error:', error);
      throw error;
    }
  }

  /**
   * Get stored token from localStorage
   */
  private getToken(): string | null {
    return localStorage.getItem('lumina_token');
  }

  /**
   * Remove token from localStorage
   */
  private removeToken(): void {
    localStorage.removeItem('lumina_token');
  }
}

export const userAPI = new UserAPI();

