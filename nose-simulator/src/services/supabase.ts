/**
 * Supabase客户端配置
 */

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_CONFIG } from '../constants';
import type { Database } from '../types/database';

// 创建Supabase客户端实例
export const supabase = createClient<Database>(
  SUPABASE_CONFIG.URL,
  SUPABASE_CONFIG.ANON_KEY,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  },
);

/**
 * 获取当前用户会话
 */
export const getCurrentSession = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.error('获取会话失败:', error);
      return null;
    }
    return session;
  } catch (error) {
    console.error('获取会话异常:', error);
    return null;
  }
};

/**
 * 获取当前用户信息
 */
export const getCurrentUser = async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      console.error('获取用户信息失败:', error);
      return null;
    }
    return user;
  } catch (error) {
    console.error('获取用户信息异常:', error);
    return null;
  }
};

/**
 * 监听认证状态变化
 */
export const onAuthStateChange = (callback: (event: string, session: any) => void) => {
  return supabase.auth.onAuthStateChange(callback);
};

/**
 * 用户登录
 */
export const signInWithEmail = async (email: string, password: string) => {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('邮箱登录失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * 用户注册
 */
export const signUpWithEmail = async (email: string, password: string, name: string) => {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
      },
    });

    if (error) {
      throw error;
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('邮箱注册失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Google登录
 */
export const signInWithGoogle = async () => {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: 'nose-simulator://auth',
      },
    });

    if (error) {
      throw error;
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('Google登录失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Apple登录
 */
export const signInWithApple = async () => {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: 'nose-simulator://auth',
      },
    });

    if (error) {
      throw error;
    }

    return { success: true, data };
  } catch (error: any) {
    console.error('Apple登录失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * 用户登出
 */
export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    return { success: true };
  } catch (error: any) {
    console.error('登出失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * 上传图片到Supabase Storage
 */
export const uploadImage = async (file: File, bucket: string = 'images') => {
  try {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `${bucket}/${fileName}`;

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(filePath, file);

    if (error) {
      throw error;
    }

    // 获取公共URL
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);

    return {
      success: true,
      data: {
        path: filePath,
        url: publicUrl,
        fileName,
      },
    };
  } catch (error: any) {
    console.error('图片上传失败:', error);
    return { success: false, error: error.message };
  }
};

/**
 * 删除图片
 */
export const deleteImage = async (filePath: string, bucket: string = 'images') => {
  try {
    const { error } = await supabase.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      throw error;
    }

    return { success: true };
  } catch (error: any) {
    console.error('图片删除失败:', error);
    return { success: false, error: error.message };
  }
};

export default supabase;
