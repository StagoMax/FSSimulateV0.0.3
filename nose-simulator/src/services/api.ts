/**
 * API服务模块
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { API_CONFIG } from '../constants';
import { ApiResponse, SimulationParameters } from '../types';
import { supabase } from './supabase';

// 创建axios实例
const apiClient: AxiosInstance = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
apiClient.interceptors.request.use(
  async (config: AxiosRequestConfig) => {
    // 添加认证token
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${session.access_token}`,
      };
    }

    console.log('API Request:', {
      url: config.url,
      method: config.method,
      headers: config.headers,
      data: config.data,
    });

    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  },
);

// 响应拦截器
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    console.log('API Response:', {
      url: response.config.url,
      status: response.status,
      data: response.data,
    });
    return response;
  },
  (error) => {
    console.error('API Response Error:', {
      url: error.config?.url,
      status: error.response?.status,
      message: error.message,
      data: error.response?.data,
    });

    // 处理认证错误
    if (error.response?.status === 401) {
      // 清除本地认证状态
      supabase.auth.signOut();
    }

    return Promise.reject(error);
  },
);

/**
 * 通用API请求方法
 */
class ApiService {
  /**
   * GET请求
   */
  static async get<T = any>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    try {
      const response = await apiClient.get(url, config);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * POST请求
   */
  static async post<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    try {
      const response = await apiClient.post(url, data, config);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * PUT请求
   */
  static async put<T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    try {
      const response = await apiClient.put(url, data, config);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * DELETE请求
   */
  static async delete<T = any>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<ApiResponse<T>> {
    try {
      const response = await apiClient.delete(url, config);
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * 上传文件
   */
  static async upload<T = any>(
    url: string,
    formData: FormData,
    onUploadProgress?: (progressEvent: any) => void,
  ): Promise<ApiResponse<T>> {
    try {
      const response = await apiClient.post(url, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress,
      });
      return response.data;
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  /**
   * 错误处理
   */
  private static handleError(error: any): Error {
    if (error.response) {
      // 服务器响应错误
      const message = error.response.data?.message || error.response.statusText || '服务器错误';
      return new Error(message);
    } else if (error.request) {
      // 网络错误
      return new Error('网络连接失败，请检查网络设置');
    } else {
      // 其他错误
      return new Error(error.message || '未知错误');
    }
  }
}

/**
 * 图像相关API
 */
export class ImageApi {
  /**
   * 上传图像
   */
  static async uploadImage(
    imageUri: string,
    onUploadProgress?: (progress: number) => void,
  ): Promise<ApiResponse<{ imageId: string; imageUrl: string }>> {
    const formData = new FormData();
    formData.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'image.jpg',
    } as any);

    return ApiService.upload('/images/upload', formData, (progressEvent) => {
      if (onUploadProgress && progressEvent.total) {
        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onUploadProgress(progress);
      }
    });
  }

  /**
   * 删除图像
   */
  static async deleteImage(imageId: string): Promise<ApiResponse<void>> {
    return ApiService.delete(`/images/${imageId}`);
  }

  /**
   * 获取图像信息
   */
  static async getImageInfo(imageId: string): Promise<ApiResponse<any>> {
    return ApiService.get(`/images/${imageId}`);
  }
}

/**
 * 模拟相关API
 */
export class SimulationApi {
  /**
   * 开始模拟
   */
  static async startSimulation(data: {
    simulationId: string;
    originalImageId: string;
    simulationType: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
    parameters: SimulationParameters;
  }): Promise<ApiResponse<{ simulationId: string; status: string }>> {
    return ApiService.post('/simulation/start', data);
  }

  /**
   * 获取模拟状态
   */
  static async getSimulationStatus(
    simulationId: string,
  ): Promise<ApiResponse<{ status: string; progress: number; resultImageId?: string }>> {
    return ApiService.get(`/simulation/${simulationId}/status`);
  }

  /**
   * 取消模拟
   */
  static async cancelSimulation(simulationId: string): Promise<ApiResponse<void>> {
    return ApiService.post(`/simulation/${simulationId}/cancel`);
  }

  /**
   * 重新开始模拟
   */
  static async retrySimulation(simulationId: string): Promise<ApiResponse<void>> {
    return ApiService.post(`/simulation/${simulationId}/retry`);
  }
}

/**
 * 用户相关API
 */
export class UserApi {
  /**
   * 获取用户信息
   */
  static async getUserProfile(): Promise<ApiResponse<any>> {
    return ApiService.get('/user/profile');
  }

  /**
   * 更新用户信息
   */
  static async updateUserProfile(data: {
    nickname?: string;
    avatar?: string;
    preferences?: any;
  }): Promise<ApiResponse<any>> {
    return ApiService.put('/user/profile', data);
  }

  /**
   * 获取用户统计信息
   */
  static async getUserStats(): Promise<ApiResponse<{
    totalSimulations: number;
    successfulSimulations: number;
    totalImages: number;
    joinDate: string;
  }>> {
    return ApiService.get('/user/stats');
  }

  /**
   * 删除用户账户
   */
  static async deleteAccount(): Promise<ApiResponse<void>> {
    return ApiService.delete('/user/account');
  }
}

/**
 * 系统相关API
 */
export class SystemApi {
  /**
   * 获取系统状态
   */
  static async getSystemStatus(): Promise<ApiResponse<{
    status: 'online' | 'maintenance';
    version: string;
    message?: string;
  }>> {
    return ApiService.get('/system/status');
  }

  /**
   * 获取应用配置
   */
  static async getAppConfig(): Promise<ApiResponse<{
    maxImageSize: number;
    supportedFormats: string[];
    maxSimulationsPerDay: number;
    features: string[];
  }>> {
    return ApiService.get('/system/config');
  }

  /**
   * 发送反馈
   */
  static async sendFeedback(data: {
    type: 'bug' | 'feature' | 'general';
    title: string;
    content: string;
    email?: string;
  }): Promise<ApiResponse<void>> {
    return ApiService.post('/system/feedback', data);
  }
}

export default ApiService;
export { apiClient };
