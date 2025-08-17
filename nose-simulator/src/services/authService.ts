/**
 * 认证服务
 * 处理用户登录、注册、登出等认证相关操作
 */

import { supabase } from '../config/supabase';
import { ApiResponse, ApiError } from './apiClient';
import * as SecureStore from 'expo-secure-store';
import * as Google from 'expo-auth-session/providers/google';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

// 用户信息接口
export interface User {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
  email_verified: boolean;
  provider: 'email' | 'google' | 'apple';
  metadata?: Record<string, any>;
}

// 认证响应接口
export interface AuthResponse {
  user: User;
  session: {
    access_token: string;
    refresh_token: string;
    expires_at: number;
  };
}

// 登录请求接口
export interface LoginRequest {
  email: string;
  password: string;
}

// 注册请求接口
export interface RegisterRequest {
  email: string;
  password: string;
  name?: string;
  phone?: string;
}

// 重置密码请求接口
export interface ResetPasswordRequest {
  email: string;
}

// 更新密码请求接口
export interface UpdatePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// 更新用户信息请求接口
export interface UpdateProfileRequest {
  name?: string;
  phone?: string;
  avatar?: string;
}

// 存储键常量
const STORAGE_KEYS = {
  USER: 'user_info',
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  EXPIRES_AT: 'expires_at',
} as const;

/**
 * 认证服务类
 */
class AuthService {
  private currentUser: User | null = null;
  private authListeners: Array<(user: User | null) => void> = [];

  constructor() {
    this.initializeAuthListener();
  }

  /**
   * 初始化认证状态监听器
   */
  private initializeAuthListener(): void {
    supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state changed:', event, session?.user?.id);

      if (session?.user) {
        const user = await this.transformSupabaseUser(session.user, session);
        this.currentUser = user;
        await this.saveUserToStorage(user, session);
      } else {
        this.currentUser = null;
        await this.clearUserFromStorage();
      }

      // 通知所有监听器
      this.notifyAuthListeners();
    });
  }

  /**
   * 转换Supabase用户对象
   */
  private async transformSupabaseUser(supabaseUser: any, session: any): Promise<User> {
    return {
      id: supabaseUser.id,
      email: supabaseUser.email || '',
      name: supabaseUser.user_metadata?.name || supabaseUser.user_metadata?.full_name || '',
      avatar: supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture || '',
      phone: supabaseUser.phone || '',
      created_at: supabaseUser.created_at,
      updated_at: supabaseUser.updated_at,
      email_verified: supabaseUser.email_confirmed_at != null,
      provider: this.getProvider(supabaseUser),
      metadata: supabaseUser.user_metadata || {},
    };
  }

  /**
   * 获取用户提供商
   */
  private getProvider(supabaseUser: any): 'email' | 'google' | 'apple' {
    const identities = supabaseUser.identities || [];
    if (identities.some((identity: any) => identity.provider === 'google')) {
      return 'google';
    }
    if (identities.some((identity: any) => identity.provider === 'apple')) {
      return 'apple';
    }
    return 'email';
  }

  /**
   * 保存用户信息到本地存储
   */
  private async saveUserToStorage(user: User, session: any): Promise<void> {
    try {
      await Promise.all([
        SecureStore.setItemAsync(STORAGE_KEYS.USER, JSON.stringify(user)),
        SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, session.access_token),
        SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, session.refresh_token),
        SecureStore.setItemAsync(STORAGE_KEYS.EXPIRES_AT, session.expires_at?.toString() || ''),
      ]);
    } catch (error) {
      console.error('保存用户信息失败:', error);
    }
  }

  /**
   * 从本地存储清除用户信息
   */
  private async clearUserFromStorage(): Promise<void> {
    try {
      await Promise.all([
        SecureStore.deleteItemAsync(STORAGE_KEYS.USER),
        SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN),
        SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
        SecureStore.deleteItemAsync(STORAGE_KEYS.EXPIRES_AT),
      ]);
    } catch (error) {
      console.error('清除用户信息失败:', error);
    }
  }

  /**
   * 从本地存储恢复用户信息
   */
  private async restoreUserFromStorage(): Promise<User | null> {
    try {
      const userJson = await SecureStore.getItemAsync(STORAGE_KEYS.USER);
      if (userJson) {
        return JSON.parse(userJson);
      }
    } catch (error) {
      console.error('恢复用户信息失败:', error);
    }
    return null;
  }

  /**
   * 通知认证状态监听器
   */
  private notifyAuthListeners(): void {
    this.authListeners.forEach(listener => {
      try {
        listener(this.currentUser);
      } catch (error) {
        console.error('认证监听器执行失败:', error);
      }
    });
  }

  /**
   * 添加认证状态监听器
   */
  public addAuthListener(listener: (user: User | null) => void): () => void {
    this.authListeners.push(listener);

    // 返回取消监听的函数
    return () => {
      const index = this.authListeners.indexOf(listener);
      if (index > -1) {
        this.authListeners.splice(index, 1);
      }
    };
  }

  /**
   * 初始化认证状态
   */
  public async initializeAuth(): Promise<User | null> {
    try {
      // 首先尝试从Supabase获取当前会话
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('获取会话失败:', error);
        return null;
      }

      if (session?.user) {
        const user = await this.transformSupabaseUser(session.user, session);
        this.currentUser = user;
        await this.saveUserToStorage(user, session);
        return user;
      }

      // 如果没有会话，尝试从本地存储恢复
      const storedUser = await this.restoreUserFromStorage();
      if (storedUser) {
        this.currentUser = storedUser;
        return storedUser;
      }

      return null;
    } catch (error) {
      console.error('初始化认证状态失败:', error);
      return null;
    }
  }

  /**
   * 邮箱密码登录
   */
  public async loginWithEmail(request: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    try {
      const { email, password } = request;

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      if (!data.user || !data.session) {
        throw new ApiError('登录失败，请重试', 400);
      }

      const user = await this.transformSupabaseUser(data.user, data.session);

      return {
        success: true,
        data: {
          user,
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('登录失败，请检查网络连接', 500);
    }
  }

  /**
   * 邮箱注册
   */
  public async registerWithEmail(request: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    try {
      const { email, password, name, phone } = request;

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            phone,
          },
        },
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      if (!data.user) {
        throw new ApiError('注册失败，请重试', 400);
      }

      // 如果需要邮箱验证
      if (!data.session) {
        return {
          success: true,
          message: '注册成功，请检查邮箱并点击验证链接',
          data: {
            user: await this.transformSupabaseUser(data.user, null),
            session: {
              access_token: '',
              refresh_token: '',
              expires_at: 0,
            },
          },
        };
      }

      const user = await this.transformSupabaseUser(data.user, data.session);

      return {
        success: true,
        data: {
          user,
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('注册失败，请检查网络连接', 500);
    }
  }

  /**
   * Google登录
   */
  public async loginWithGoogle(): Promise<ApiResponse<AuthResponse>> {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'your-app://auth/callback',
        },
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      // OAuth登录是异步的，实际的用户信息会通过onAuthStateChange回调获取
      return {
        success: true,
        message: '正在跳转到Google登录...',
        data: {
          user: {} as User,
          session: {
            access_token: '',
            refresh_token: '',
            expires_at: 0,
          },
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('Google登录失败', 500);
    }
  }

  /**
   * Apple登录
   */
  public async loginWithApple(): Promise<ApiResponse<AuthResponse>> {
    try {
      if (Platform.OS !== 'ios') {
        throw new ApiError('Apple登录仅支持iOS设备', 400);
      }

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken!,
        nonce: credential.nonce,
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      if (!data.user || !data.session) {
        throw new ApiError('Apple登录失败，请重试', 400);
      }

      const user = await this.transformSupabaseUser(data.user, data.session);

      return {
        success: true,
        data: {
          user,
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('Apple登录失败', 500);
    }
  }

  /**
   * 登出
   */
  public async logout(): Promise<ApiResponse<void>> {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      return {
        success: true,
        message: '已成功登出',
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('登出失败', 500);
    }
  }

  /**
   * 重置密码
   */
  public async resetPassword(request: ResetPasswordRequest): Promise<ApiResponse<void>> {
    try {
      const { email } = request;

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'your-app://auth/reset-password',
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      return {
        success: true,
        message: '重置密码邮件已发送，请检查邮箱',
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('发送重置密码邮件失败', 500);
    }
  }

  /**
   * 更新密码
   */
  public async updatePassword(request: UpdatePasswordRequest): Promise<ApiResponse<void>> {
    try {
      const { newPassword } = request;

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      return {
        success: true,
        message: '密码更新成功',
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('更新密码失败', 500);
    }
  }

  /**
   * 更新用户信息
   */
  public async updateProfile(request: UpdateProfileRequest): Promise<ApiResponse<User>> {
    try {
      const { name, phone, avatar } = request;

      const { data, error } = await supabase.auth.updateUser({
        data: {
          name,
          phone,
          avatar_url: avatar,
        },
      });

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 400, error.name);
      }

      if (!data.user) {
        throw new ApiError('更新用户信息失败', 400);
      }

      const user = await this.transformSupabaseUser(data.user, null);
      this.currentUser = user;

      return {
        success: true,
        data: user,
        message: '用户信息更新成功',
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('更新用户信息失败', 500);
    }
  }

  /**
   * 获取当前用户
   */
  public getCurrentUser(): User | null {
    return this.currentUser;
  }

  /**
   * 检查是否已登录
   */
  public isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  /**
   * 获取访问令牌
   */
  public async getAccessToken(): Promise<string | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return session?.access_token || null;
    } catch (error) {
      console.error('获取访问令牌失败:', error);
      return null;
    }
  }

  /**
   * 刷新令牌
   */
  public async refreshToken(): Promise<ApiResponse<AuthResponse>> {
    try {
      const { data, error } = await supabase.auth.refreshSession();

      if (error) {
        throw new ApiError(this.getErrorMessage(error), 401, error.name);
      }

      if (!data.user || !data.session) {
        throw new ApiError('刷新令牌失败', 401);
      }

      const user = await this.transformSupabaseUser(data.user, data.session);

      return {
        success: true,
        data: {
          user,
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('刷新令牌失败', 500);
    }
  }

  /**
   * 获取错误消息
   */
  private getErrorMessage(error: any): string {
    const errorMessages: Record<string, string> = {
      'Invalid login credentials': '邮箱或密码错误',
      'Email not confirmed': '邮箱未验证，请检查邮箱并点击验证链接',
      'User already registered': '该邮箱已注册，请直接登录',
      'Password should be at least 6 characters': '密码至少需要6个字符',
      'Invalid email': '邮箱格式不正确',
      'Signup requires a valid password': '请输入有效密码',
      'User not found': '用户不存在',
      'Invalid refresh token': '登录已过期，请重新登录',
      'Token has expired': '登录已过期，请重新登录',
    };

    return errorMessages[error.message] || error.message || '操作失败，请重试';
  }
}

// 导出单例实例
export const authService = new AuthService();
export default authService;
