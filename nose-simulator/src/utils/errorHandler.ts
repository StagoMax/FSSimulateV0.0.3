/**
 * 全局错误处理工具
 * 用于统一处理和显示错误信息
 */

import { Platform } from 'react-native';
import { store } from '../store';
import { showToast } from '../store/slices/uiSlice';
import { ERROR_MESSAGES } from '../constants';

/**
 * 错误类型枚举
 */
export enum ErrorType {
  NETWORK = 'NETWORK',
  AUTH = 'AUTH',
  VALIDATION = 'VALIDATION',
  PERMISSION = 'PERMISSION',
  FILE = 'FILE',
  API = 'API',
  UNKNOWN = 'UNKNOWN',
}

/**
 * 自定义错误类
 */
export class AppError extends Error {
  public type: ErrorType;
  public code?: string;
  public statusCode?: number;
  public details?: any;

  constructor(
    message: string,
    type: ErrorType = ErrorType.UNKNOWN,
    code?: string,
    statusCode?: number,
    details?: any,
  ) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * 网络错误类
 */
export class NetworkError extends AppError {
  constructor(message: string = ERROR_MESSAGES.NETWORK_ERROR, statusCode?: number) {
    super(message, ErrorType.NETWORK, 'NETWORK_ERROR', statusCode);
  }
}

/**
 * 认证错误类
 */
export class AuthError extends AppError {
  constructor(message: string = ERROR_MESSAGES.AUTH_FAILED, code?: string) {
    super(message, ErrorType.AUTH, code || 'AUTH_ERROR');
  }
}

/**
 * 验证错误类
 */
export class ValidationError extends AppError {
  constructor(message: string, field?: string) {
    super(message, ErrorType.VALIDATION, 'VALIDATION_ERROR', undefined, { field });
  }
}

/**
 * 权限错误类
 */
export class PermissionError extends AppError {
  constructor(message: string = ERROR_MESSAGES.PERMISSION_DENIED, permission?: string) {
    super(message, ErrorType.PERMISSION, 'PERMISSION_ERROR', undefined, { permission });
  }
}

/**
 * 文件错误类
 */
export class FileError extends AppError {
  constructor(message: string, operation?: string) {
    super(message, ErrorType.FILE, 'FILE_ERROR', undefined, { operation });
  }
}

/**
 * API错误类
 */
export class ApiError extends AppError {
  constructor(message: string, statusCode?: number, code?: string, details?: any) {
    super(message, ErrorType.API, code || 'API_ERROR', statusCode, details);
  }
}

/**
 * 错误处理器类
 */
export class ErrorHandler {
  /**
   * 处理错误
   * @param error 错误对象
   * @param showToUser 是否显示给用户
   * @param context 错误上下文
   */
  static handle(error: any, showToUser: boolean = true, context?: string): void {
    console.error('Error occurred:', error, context ? `Context: ${context}` : '');

    // 记录错误到分析服务（如果需要）
    this.logError(error, context);

    if (showToUser) {
      const userMessage = this.getUserMessage(error);
      store.dispatch(showToast({
        type: 'error',
        message: userMessage,
        duration: 4000,
      }));
    }
  }

  /**
   * 获取用户友好的错误消息
   * @param error 错误对象
   * @returns 用户友好的错误消息
   */
  static getUserMessage(error: any): string {
    if (error instanceof AppError) {
      return error.message;
    }

    // 网络错误
    if (error.name === 'NetworkError' || error.code === 'NETWORK_ERROR') {
      return ERROR_MESSAGES.NETWORK_ERROR;
    }

    // 超时错误
    if (error.name === 'TimeoutError' || error.code === 'TIMEOUT') {
      return ERROR_MESSAGES.TIMEOUT;
    }

    // HTTP状态码错误
    if (error.response?.status) {
      switch (error.response.status) {
        case 400:
          return ERROR_MESSAGES.INVALID_REQUEST;
        case 401:
          return ERROR_MESSAGES.AUTH_FAILED;
        case 403:
          return ERROR_MESSAGES.PERMISSION_DENIED;
        case 404:
          return ERROR_MESSAGES.NOT_FOUND;
        case 429:
          return ERROR_MESSAGES.RATE_LIMIT;
        case 500:
          return ERROR_MESSAGES.SERVER_ERROR;
        default:
          return ERROR_MESSAGES.UNKNOWN_ERROR;
      }
    }

    // Supabase错误
    if (error.message?.includes('supabase')) {
      if (error.message.includes('Invalid login credentials')) {
        return ERROR_MESSAGES.INVALID_CREDENTIALS;
      }
      if (error.message.includes('Email not confirmed')) {
        return ERROR_MESSAGES.EMAIL_NOT_CONFIRMED;
      }
      if (error.message.includes('User already registered')) {
        return ERROR_MESSAGES.USER_EXISTS;
      }
    }

    // 文件相关错误
    if (error.message?.includes('file') || error.message?.includes('image')) {
      return ERROR_MESSAGES.FILE_UPLOAD_FAILED;
    }

    // 权限相关错误
    if (error.message?.includes('permission') || error.message?.includes('denied')) {
      return ERROR_MESSAGES.PERMISSION_DENIED;
    }

    // 默认错误消息
    return error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
  }

  /**
   * 记录错误到分析服务
   * @param error 错误对象
   * @param context 错误上下文
   */
  static logError(error: any, context?: string): void {
    // 这里可以集成错误分析服务，如 Sentry、Bugsnag 等
    const errorInfo = {
      message: error.message,
      stack: error.stack,
      type: error.type || 'unknown',
      code: error.code,
      statusCode: error.statusCode,
      context,
      timestamp: new Date().toISOString(),
      // React Native环境中不支持navigator.userAgent
      platform: Platform.OS,
    };

    // 在开发环境下打印详细错误信息
    if (__DEV__) {
      console.group('🚨 Error Details');
      console.error('Message:', error.message);
      console.error('Type:', error.type || 'unknown');
      console.error('Code:', error.code);
      console.error('Status Code:', error.statusCode);
      console.error('Context:', context);
      console.error('Stack:', error.stack);
      console.groupEnd();
    }

    // 在生产环境下可以发送到错误监控服务
    // 例如：Sentry.captureException(error, { extra: errorInfo });
  }

  /**
   * 创建网络错误
   * @param message 错误消息
   * @param statusCode HTTP状态码
   * @returns NetworkError实例
   */
  static createNetworkError(message?: string, statusCode?: number): NetworkError {
    return new NetworkError(message, statusCode);
  }

  /**
   * 创建认证错误
   * @param message 错误消息
   * @param code 错误代码
   * @returns AuthError实例
   */
  static createAuthError(message?: string, code?: string): AuthError {
    return new AuthError(message, code);
  }

  /**
   * 创建验证错误
   * @param message 错误消息
   * @param field 字段名
   * @returns ValidationError实例
   */
  static createValidationError(message: string, field?: string): ValidationError {
    return new ValidationError(message, field);
  }

  /**
   * 创建权限错误
   * @param message 错误消息
   * @param permission 权限名
   * @returns PermissionError实例
   */
  static createPermissionError(message?: string, permission?: string): PermissionError {
    return new PermissionError(message, permission);
  }

  /**
   * 创建文件错误
   * @param message 错误消息
   * @param operation 操作类型
   * @returns FileError实例
   */
  static createFileError(message: string, operation?: string): FileError {
    return new FileError(message, operation);
  }

  /**
   * 创建API错误
   * @param message 错误消息
   * @param statusCode HTTP状态码
   * @param code 错误代码
   * @param details 错误详情
   * @returns ApiError实例
   */
  static createApiError(
    message: string,
    statusCode?: number,
    code?: string,
    details?: any,
  ): ApiError {
    return new ApiError(message, statusCode, code, details);
  }

  /**
   * 包装异步函数，自动处理错误
   * @param fn 异步函数
   * @param showToUser 是否显示给用户
   * @param context 错误上下文
   * @returns 包装后的函数
   */
  static wrapAsync<T extends (...args: any[]) => Promise<any>>(
    fn: T,
    showToUser: boolean = true,
    context?: string,
  ): T {
    return (async (...args: any[]) => {
      try {
        return await fn(...args);
      } catch (error) {
        this.handle(error, showToUser, context);
        throw error;
      }
    }) as T;
  }

  /**
   * 包装同步函数，自动处理错误
   * @param fn 同步函数
   * @param showToUser 是否显示给用户
   * @param context 错误上下文
   * @returns 包装后的函数
   */
  static wrapSync<T extends (...args: any[]) => any>(
    fn: T,
    showToUser: boolean = true,
    context?: string,
  ): T {
    return ((...args: any[]) => {
      try {
        return fn(...args);
      } catch (error) {
        this.handle(error, showToUser, context);
        throw error;
      }
    }) as T;
  }
}

// 导出便捷方法
export const handleError = ErrorHandler.handle.bind(ErrorHandler);
export const createNetworkError = ErrorHandler.createNetworkError.bind(ErrorHandler);
export const createAuthError = ErrorHandler.createAuthError.bind(ErrorHandler);
export const createValidationError = ErrorHandler.createValidationError.bind(ErrorHandler);
export const createPermissionError = ErrorHandler.createPermissionError.bind(ErrorHandler);
export const createFileError = ErrorHandler.createFileError.bind(ErrorHandler);
export const createApiError = ErrorHandler.createApiError.bind(ErrorHandler);
export const wrapAsync = ErrorHandler.wrapAsync.bind(ErrorHandler);
export const wrapSync = ErrorHandler.wrapSync.bind(ErrorHandler);

export default ErrorHandler;
