import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { User, AuthResponse, LoginRequest, SignupRequest } from '../types';
import { authAPI } from '../api/authAPI';
import { userAPI } from '../api/userAPI';

// Supabase client setup
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables');
}

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

interface AuthContextType {
  user: User | null;
  login: (credentials: LoginRequest) => Promise<void>;
  signup: (userData: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true); // start loading to avoid redirect flicker on reload
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Check for existing authentication on app load
  useEffect(() => {
    const initializeAuth = async () => {
      setIsLoading(true);
      
      try {
        // Check for stored token and user data
        const token = localStorage.getItem('lumina_token');
        const storedUser = localStorage.getItem('user_data');
        
        if (token && storedUser) {
          try {
            // Verify token with backend
            const userData = await userAPI.getCurrentUser();
            setUser(userData);
            setIsAuthenticated(true);
            // Update stored user data
            localStorage.setItem('user_data', JSON.stringify(userData));
            console.log('✅ User authenticated from stored token');
          } catch (error) {
            console.warn('⚠️ Token verification failed, falling back to stored user');
            // Fallback to stored user instead of clearing everything
            const fallbackUser = JSON.parse(storedUser);
            setUser(fallbackUser);
            setIsAuthenticated(true);
          }
        } else if (storedUser) {
          // If we have stored user data but no token, restore user state
          const userData = JSON.parse(storedUser);
          setUser(userData);
          setIsAuthenticated(true);
          console.log('✅ User restored from stored data');
        } else {
          // Optionally check Supabase session (can be disabled via env)
          const useSupabase = import.meta.env.VITE_USE_SUPABASE_AUTH === 'true';
          if (useSupabase) {
            try {
              const { data: { session }, error } = await supabase.auth.getSession();
              if (session && !error) {
                try {
                  const userData = await userAPI.getCurrentUser();
                  setUser(userData);
                  setIsAuthenticated(true);
                  localStorage.setItem('user_data', JSON.stringify(userData));
                  console.log('✅ User authenticated from Supabase session');
                } catch (error) {
                  console.warn('⚠️ Supabase session found but backend verification failed');
                  setUser(null);
                  setIsAuthenticated(false);
                }
              } else {
                setUser(null);
                setIsAuthenticated(false);
              }
            } catch (supabaseError) {
              console.warn('⚠️ Supabase session check failed, using backend only');
              setUser(null);
              setIsAuthenticated(false);
            }
          } else {
            setUser(null);
            setIsAuthenticated(false);
          }
        }
      } catch (error) {
        console.error('❌ Authentication initialization failed:', error);
        // Clear invalid data
        localStorage.removeItem('lumina_token');
        localStorage.removeItem('user_data');
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (credentials: LoginRequest) => {
    setIsLoading(true);
    try {
      // First try backend authentication
      const response: AuthResponse = await authAPI.login(credentials);
      
      // Store backend token
      authAPI.setToken(response.access_token);
      
      // Try to sign in to Supabase for session management (optional)
      const useSupabase = import.meta.env.VITE_USE_SUPABASE_AUTH === 'true';
      if (useSupabase) {
        try {
          const { data: supabaseData, error: supabaseError } = await supabase.auth.signInWithPassword({
            email: credentials.email,
            password: credentials.password
          });
          
          if (supabaseError) {
            console.warn('⚠️ Supabase login failed, but backend login successful:', supabaseError.message);
            console.log('ℹ️ Continuing with backend authentication only');
          } else {
            console.log('✅ Both backend and Supabase authentication successful');
          }
        } catch (supabaseError) {
          console.warn('⚠️ Supabase authentication unavailable, using backend only:', supabaseError);
        }
      }
      
      // Set user data
      const userData: User = {
        user_id: response.user_id,
        first_name: response.first_name,
        last_name: response.last_name,
        email: response.email,
        created_at: new Date().toISOString(),
        status: 'active'
      };
      
      setUser(userData);
      setIsAuthenticated(true);
      // Store user data in localStorage for persistence
      localStorage.setItem('user_data', JSON.stringify(userData));
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (userData: SignupRequest) => {
    setIsLoading(true);
    try {
      // First try backend signup
      const response: AuthResponse = await authAPI.signup(userData);
      
      // Store backend token
      authAPI.setToken(response.access_token);
      
      // Try to sign up to Supabase for session management (optional)
      const useSupabase = import.meta.env.VITE_USE_SUPABASE_AUTH === 'true';
      if (useSupabase) {
        try {
          const { data: supabaseData, error: supabaseError } = await supabase.auth.signUp({
            email: userData.email,
            password: userData.password,
            options: {
              data: {
                first_name: userData.first_name,
                last_name: userData.last_name,
              }
            }
          });
          
          if (supabaseError) {
            console.warn('⚠️ Supabase signup failed, but backend signup successful:', supabaseError.message);
            console.log('ℹ️ Continuing with backend authentication only');
          } else {
            console.log('✅ Both backend and Supabase signup successful');
          }
        } catch (supabaseError) {
          console.warn('⚠️ Supabase authentication unavailable, using backend only:', supabaseError);
        }
      }
      
      // Set user data
      const user: User = {
        user_id: response.user_id,
        first_name: response.first_name,
        last_name: response.last_name,
        email: response.email,
        created_at: new Date().toISOString(),
        status: 'active'
      };
      
      setUser(user);
      setIsAuthenticated(true);
      // Store user data in localStorage for persistence
      localStorage.setItem('user_data', JSON.stringify(user));
    } catch (error) {
      console.error('Signup error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      // Logout from backend
      await authAPI.logout();
      
      // Logout from Supabase
      const { error: supabaseError } = await supabase.auth.signOut();
      
      if (supabaseError) {
        console.warn('⚠️ Supabase logout failed:', supabaseError.message);
      } else {
        console.log('✅ Supabase logout successful');
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear all auth data regardless of API call success
      authAPI.removeToken();
      localStorage.clear();
      setUser(null);
      setIsAuthenticated(false);
      setIsLoading(false);
      console.log('✅ Local authentication cleared');
    }
  };

  const value = {
    user,
    login,
    signup,
    logout,
    isLoading,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};