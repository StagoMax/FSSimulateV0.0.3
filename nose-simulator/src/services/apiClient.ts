/**
 * API客户端服务
 * 统一管理HTTP请求和响应处理
 */

import { supabase } from '../config/supabase';

// API响应接口
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// API错误类
export class ApiError extends Error {
  public status: number;
  public code?: string;

  constructor(message: string, status: number = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// 请求配置接口
interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
  requireAuth?: boolean;
}

// 文件上传配置接口
interface UploadConfig {
  bucket: string;
  path: string;
  file: File | Blob;
  options?: {
    cacheControl?: string;
    contentType?: string;
    upsert?: boolean;
  };
}

/**
 * API客户端类
 */
class ApiClient {
  private baseURL: string;
  private defaultTimeout: number = 30000; // 30秒超时

  constructor() {
    // 使用环境变量或默认值
    this.baseURL = process.env.EXPO_PUBLIC_API_URL || 'https://your-api-domain.com/api';
  }

  /**
   * 获取认证头部
   */
  private async getAuthHeaders(): Promise<Record<string, string>> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        return {
          'Authorization': `Bearer ${session.access_token}`,
        };
      }
      return {};
    } catch (error) {
      console.warn('获取认证头部失败:', error);
      return {};
    }
  }

  /**
   * 处理响应
   */
  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    try {
      const contentType = response.headers.get('content-type');
      let data: any;

      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        throw new ApiError(
          data.message || data.error || `HTTP ${response.status}`,
          response.status,
          data.code,
        );
      }

      return {
        success: true,
        data,
        message: data.message,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        error instanceof Error ? error.message : '网络请求失败',
        response.status || 500,
      );
    }
  }

  /**
   * 发送HTTP请求
   */
  public async request<T = any>(
    endpoint: string,
    config: RequestConfig = {},
  ): Promise<ApiResponse<T>> {
    const {
      method = 'GET',
      headers = {},
      body,
      timeout = this.defaultTimeout,
      requireAuth = true,
    } = config;

    try {
      // 构建请求头
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...headers,
      };

      // 添加认证头部
      if (requireAuth) {
        const authHeaders = await this.getAuthHeaders();
        Object.assign(requestHeaders, authHeaders);
      }

      // 构建请求URL
      const url = endpoint.startsWith('http') ? endpoint : `${this.baseURL}${endpoint}`;

      // 创建AbortController用于超时控制
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      // 发送请求
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return await this.handleResponse<T>(response);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new ApiError('请求超时', 408);
        }
        throw new ApiError(error.message, 500);
      }

      throw new ApiError('未知错误', 500);
    }
  }

  /**
   * GET请求
   */
  public async get<T = any>(
    endpoint: string,
    config?: Omit<RequestConfig, 'method' | 'body'>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...config, method: 'GET' });
  }

  /**
   * POST请求
   */
  public async post<T = any>(
    endpoint: string,
    body?: any,
    config?: Omit<RequestConfig, 'method'>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...config, method: 'POST', body });
  }

  /**
   * PUT请求
   */
  public async put<T = any>(
    endpoint: string,
    body?: any,
    config?: Omit<RequestConfig, 'method'>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...config, method: 'PUT', body });
  }

  /**
   * DELETE请求
   */
  public async delete<T = any>(
    endpoint: string,
    config?: Omit<RequestConfig, 'method' | 'body'>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...config, method: 'DELETE' });
  }

  /**
   * PATCH请求
   */
  public async patch<T = any>(
    endpoint: string,
    body?: any,
    config?: Omit<RequestConfig, 'method'>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...config, method: 'PATCH', body });
  }

  /**
   * 上传文件到Supabase Storage
   */
  public async uploadFile(config: UploadConfig): Promise<ApiResponse<{ path: string; url: string }>> {
    try {
      const { bucket, path, file, options = {} } = config;

      // 上传文件
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false,
          ...options,
        });

      if (error) {
        throw new ApiError(error.message, 400, error.name);
      }

      // 获取公共URL
      const { data: urlData } = supabase.storage
        .from(bucket)
        .getPublicUrl(data.path);

      return {
        success: true,
        data: {
          path: data.path,
          url: urlData.publicUrl,
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        error instanceof Error ? error.message : '文件上传失败',
        500,
      );
    }
  }

  /**
   * 删除文件
   */
  public async deleteFile(bucket: string, path: string): Promise<ApiResponse<void>> {
    try {
      const { error } = await supabase.storage
        .from(bucket)
        .remove([path]);

      if (error) {
        throw new ApiError(error.message, 400, error.name);
      }

      return {
        success: true,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        error instanceof Error ? error.message : '文件删除失败',
        500,
      );
    }
  }

  /**
   * 获取文件公共URL
   */
  public getFileUrl(bucket: string, path: string): string {
    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);

    return data.publicUrl;
  }

  /**
   * 创建签名URL（用于私有文件访问）
   */
  public async createSignedUrl(
    bucket: string,
    path: string,
    expiresIn: number = 3600,
  ): Promise<ApiResponse<{ signedUrl: string }>> {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);

      if (error) {
        throw new ApiError(error.message, 400, error.name);
      }

      return {
        success: true,
        data: {
          signedUrl: data.signedUrl,
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        error instanceof Error ? error.message : '创建签名URL失败',
        500,
      );
    }
  }

  /**
   * 批量操作
   */
  public async batch<T = any>(
    requests: Array<{ endpoint: string; config?: RequestConfig }>,
  ): Promise<ApiResponse<T[]>> {
    try {
      const promises = requests.map(({ endpoint, config }) =>
        this.request<T>(endpoint, config),
      );

      const results = await Promise.allSettled(promises);
      const data: T[] = [];
      const errors: string[] = [];

      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          data.push(result.value.data);
        } else {
          errors.push(`请求${index + 1}失败: ${result.reason.message}`);
        }
      });

      if (errors.length > 0) {
        throw new ApiError(`批量请求部分失败: ${errors.join(', ')}`, 207);
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        error instanceof Error ? error.message : '批量请求失败',
        500,
      );
    }
  }
}

// 导出单例实例
export const apiClient = new ApiClient();
export default apiClient;
