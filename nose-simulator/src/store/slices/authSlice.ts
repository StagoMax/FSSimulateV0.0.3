/**
 * 认证状态管理
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { User, AuthState } from '../../types';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signInWithApple,
  signOut,
  getCurrentUser,
} from '../../services/supabase';
import * as SecureStore from 'expo-secure-store';
import { STORAGE_KEYS } from '../../constants';

// 初始状态
const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  loading: false,
  error: null,
};

// 异步操作：邮箱登录
export const loginWithEmail = createAsyncThunk(
  'auth/loginWithEmail',
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const result = await signInWithEmail(email, password);
      if (!result.success) {
        return rejectWithValue(result.error);
      }

      // 保存用户信息到安全存储
      if (result.data?.user) {
        await SecureStore.setItemAsync(STORAGE_KEYS.USER_INFO, JSON.stringify(result.data.user));
        if (result.data.session?.access_token) {
          await SecureStore.setItemAsync(STORAGE_KEYS.USER_TOKEN, result.data.session.access_token);
        }
      }

      return result.data;
    } catch (error: any) {
      return rejectWithValue(error.message || '登录失败');
    }
  },
);

// 异步操作：邮箱注册
export const registerWithEmail = createAsyncThunk(
  'auth/registerWithEmail',
  async ({ email, password, name }: { email: string; password: string; name: string }, { rejectWithValue }) => {
    try {
      const result = await signUpWithEmail(email, password, name);
      if (!result.success) {
        return rejectWithValue(result.error);
      }
      return result.data;
    } catch (error: any) {
      return rejectWithValue(error.message || '注册失败');
    }
  },
);

// 异步操作：Google登录
export const loginWithGoogle = createAsyncThunk(
  'auth/loginWithGoogle',
  async (_, { rejectWithValue }) => {
    try {
      const result = await signInWithGoogle();
      if (!result.success) {
        return rejectWithValue(result.error);
      }

      // 保存用户信息到安全存储
      if (result.data?.user) {
        await SecureStore.setItemAsync(STORAGE_KEYS.USER_INFO, JSON.stringify(result.data.user));
        if (result.data.session?.access_token) {
          await SecureStore.setItemAsync(STORAGE_KEYS.USER_TOKEN, result.data.session.access_token);
        }
      }

      return result.data;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Google登录失败');
    }
  },
);

// 异步操作：Apple登录
export const loginWithApple = createAsyncThunk(
  'auth/loginWithApple',
  async (_, { rejectWithValue }) => {
    try {
      const result = await signInWithApple();
      if (!result.success) {
        return rejectWithValue(result.error);
      }

      // 保存用户信息到安全存储
      if (result.data?.user) {
        await SecureStore.setItemAsync(STORAGE_KEYS.USER_INFO, JSON.stringify(result.data.user));
        if (result.data.session?.access_token) {
          await SecureStore.setItemAsync(STORAGE_KEYS.USER_TOKEN, result.data.session.access_token);
        }
      }

      return result.data;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Apple登录失败');
    }
  },
);

// 异步操作：登出
export const logout = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      const result = await signOut();
      if (!result.success) {
        return rejectWithValue(result.error);
      }

      // 清除本地存储
      await SecureStore.deleteItemAsync(STORAGE_KEYS.USER_INFO);
      await SecureStore.deleteItemAsync(STORAGE_KEYS.USER_TOKEN);

      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || '登出失败');
    }
  },
);

// 异步操作：检查认证状态
export const checkAuthStatus = createAsyncThunk(
  'auth/checkAuthStatus',
  async (_, { rejectWithValue }) => {
    try {
      // 先检查本地存储
      const userInfo = await SecureStore.getItemAsync(STORAGE_KEYS.USER_INFO);
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.USER_TOKEN);

      if (!userInfo || !token) {
        return null;
      }

      // 验证服务器端会话
      const user = await getCurrentUser();
      if (!user) {
        // 清除无效的本地存储
        await SecureStore.deleteItemAsync(STORAGE_KEYS.USER_INFO);
        await SecureStore.deleteItemAsync(STORAGE_KEYS.USER_TOKEN);
        return null;
      }

      return user;
    } catch (error: any) {
      return rejectWithValue(error.message || '检查认证状态失败');
    }
  },
);

// 创建认证slice
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // 清除错误
    clearError: (state) => {
      state.error = null;
    },
    // 设置用户信息
    setUser: (state, action: PayloadAction<User | null>) => {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
    },
    // 重置认证状态
    resetAuth: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // 邮箱登录
    builder
      .addCase(loginWithEmail.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginWithEmail.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload?.user || null;
        state.error = null;
      })
      .addCase(loginWithEmail.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = action.payload as string;
      })

      // 邮箱注册
      .addCase(registerWithEmail.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerWithEmail.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = !!action.payload?.user;
        state.user = action.payload?.user || null;
        state.error = null;
      })
      .addCase(registerWithEmail.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = action.payload as string;
      })

      // Google登录
      .addCase(loginWithGoogle.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload?.user || null;
        state.error = null;
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = action.payload as string;
      })

      // Apple登录
      .addCase(loginWithApple.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginWithApple.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload?.user || null;
        state.error = null;
      })
      .addCase(loginWithApple.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = action.payload as string;
      })

      // 登出
      .addCase(logout.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(logout.fulfilled, (state) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = null;
      })
      .addCase(logout.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 检查认证状态
      .addCase(checkAuthStatus.pending, (state) => {
        state.loading = true;
      })
      .addCase(checkAuthStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = !!action.payload;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(checkAuthStatus.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, setUser, resetAuth } = authSlice.actions;
export default authSlice.reducer;
