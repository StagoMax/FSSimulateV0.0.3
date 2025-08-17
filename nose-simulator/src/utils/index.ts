/**
 * 工具函数模块
 */

import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { SimulationParameters } from '../types';

/**
 * 格式化日期
 */
export const formatDate = (date: string | Date, format: 'full' | 'date' | 'time' | 'relative' = 'full'): string => {
  const d = new Date(date);
  const now = new Date();

  switch (format) {
    case 'date':
      return d.toLocaleDateString('zh-CN');
    case 'time':
      return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    case 'relative': {
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return '刚刚';
      if (diffMins < 60) return `${diffMins}分钟前`;
      if (diffHours < 24) return `${diffHours}小时前`;
      if (diffDays < 7) return `${diffDays}天前`;
      return d.toLocaleDateString('zh-CN');
    }
    default:
      return d.toLocaleString('zh-CN');
  }
};

/**
 * 格式化文件大小
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

/**
 * 生成唯一ID
 */
export const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

/**
 * 延迟函数
 */
export const delay = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * 防抖函数
 */
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number,
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

/**
 * 节流函数
 */
export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number,
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

/**
 * 验证邮箱格式
 */
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * 验证密码强度
 */
export const validatePassword = (password: string): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('密码长度至少8位');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('密码需包含大写字母');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('密码需包含小写字母');
  }

  if (!/\d/.test(password)) {
    errors.push('密码需包含数字');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * 图像处理工具
 */
export class ImageUtils {
  /**
   * 压缩图像
   */
  static async compressImage(
    uri: string,
    quality: number = 0.8,
    maxWidth: number = 1024,
    maxHeight: number = 1024,
  ): Promise<string> {
    try {
      const result = await ImageManipulator.manipulateAsync(
        uri,
        [
          {
            resize: {
              width: maxWidth,
              height: maxHeight,
            },
          },
        ],
        {
          compress: quality,
          format: ImageManipulator.SaveFormat.JPEG,
        },
      );

      return result.uri;
    } catch (error) {
      console.error('图像压缩失败:', error);
      throw new Error('图像压缩失败');
    }
  }

  /**
   * 获取图像信息
   */
  static async getImageInfo(uri: string): Promise<{
    width: number;
    height: number;
    size: number;
  }> {
    try {
      const info = await FileSystem.getInfoAsync(uri);
      const imageInfo = await ImageManipulator.manipulateAsync(uri, [], {});

      return {
        width: imageInfo.width,
        height: imageInfo.height,
        size: info.size || 0,
      };
    } catch (error) {
      console.error('获取图像信息失败:', error);
      throw new Error('获取图像信息失败');
    }
  }

  /**
   * 裁剪图像为正方形
   */
  static async cropToSquare(uri: string): Promise<string> {
    try {
      const imageInfo = await ImageManipulator.manipulateAsync(uri, [], {});
      const size = Math.min(imageInfo.width, imageInfo.height);
      const x = (imageInfo.width - size) / 2;
      const y = (imageInfo.height - size) / 2;

      const result = await ImageManipulator.manipulateAsync(
        uri,
        [
          {
            crop: {
              originX: x,
              originY: y,
              width: size,
              height: size,
            },
          },
        ],
        {
          format: ImageManipulator.SaveFormat.JPEG,
        },
      );

      return result.uri;
    } catch (error) {
      console.error('图像裁剪失败:', error);
      throw new Error('图像裁剪失败');
    }
  }

  /**
   * 旋转图像
   */
  static async rotateImage(uri: string, degrees: number): Promise<string> {
    try {
      const result = await ImageManipulator.manipulateAsync(
        uri,
        [
          {
            rotate: degrees,
          },
        ],
        {
          format: ImageManipulator.SaveFormat.JPEG,
        },
      );

      return result.uri;
    } catch (error) {
      console.error('图像旋转失败:', error);
      throw new Error('图像旋转失败');
    }
  }
}

/**
 * 模拟参数验证
 */
export const validateSimulationParameters = (params: SimulationParameters): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];

  // 验证鼻梁高度
  if (params.bridgeHeight < 0.1 || params.bridgeHeight > 2.0) {
    errors.push('鼻梁高度必须在0.1-2.0之间');
  }

  // 验证鼻翼宽度
  if (params.nostrilWidth < 0.5 || params.nostrilWidth > 1.5) {
    errors.push('鼻翼宽度必须在0.5-1.5之间');
  }

  // 验证鼻尖形状
  if (params.tipShape < 0.1 || params.tipShape > 2.0) {
    errors.push('鼻尖形状必须在0.1-2.0之间');
  }

  // 验证整体大小
  if (params.overallSize < 0.7 || params.overallSize > 1.3) {
    errors.push('整体大小必须在0.7-1.3之间');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * 错误处理工具
 */
export class ErrorHandler {
  /**
   * 显示错误提示
   */
  static showError(error: Error | string, title: string = '错误'): void {
    const message = typeof error === 'string' ? error : error.message;

    if (Platform.OS === 'web') {
      alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message, [{ text: '确定' }]);
    }
  }

  /**
   * 显示确认对话框
   */
  static showConfirm(
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void,
  ): void {
    if (Platform.OS === 'web') {
      if (confirm(`${title}: ${message}`)) {
        onConfirm();
      } else if (onCancel) {
        onCancel();
      }
    } else {
      Alert.alert(
        title,
        message,
        [
          {
            text: '取消',
            style: 'cancel',
            onPress: onCancel,
          },
          {
            text: '确定',
            onPress: onConfirm,
          },
        ],
      );
    }
  }

  /**
   * 记录错误日志
   */
  static logError(error: Error, context?: string): void {
    console.error('Error:', {
      message: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    // 在生产环境中，可以将错误发送到日志服务
    if (__DEV__ === false) {
      // 发送到错误监控服务
      // crashlytics().recordError(error);
    }
  }
}

/**
 * 存储工具
 */
export class StorageUtils {
  /**
   * 安全存储数据
   */
  static async setSecureItem(key: string, value: string): Promise<void> {
    try {
      const { SecureStore } = await import('expo-secure-store');
      await SecureStore.setItemAsync(key, value);
    } catch (_error) {
      console.error('安全存储失败:', _error);
      throw new Error('安全存储失败');
    }
  }

  /**
   * 获取安全存储的数据
   */
  static async getSecureItem(key: string): Promise<string | null> {
    try {
      const { SecureStore } = await import('expo-secure-store');
      return await SecureStore.getItemAsync(key);
    } catch (_error) {
      console.error('获取安全存储失败:', _error);
      return null;
    }
  }

  /**
   * 删除安全存储的数据
   */
  static async deleteSecureItem(key: string): Promise<void> {
    try {
      const { SecureStore } = await import('expo-secure-store');
      await SecureStore.deleteItemAsync(key);
    } catch (_error) {
      console.error('删除安全存储失败:', _error);
    }
  }
}

/**
 * 设备信息工具
 */
export class DeviceUtils {
  /**
   * 获取设备信息
   */
  static async getDeviceInfo(): Promise<{
    platform: string;
    version: string;
    model?: string;
    brand?: string;
  }> {
    try {
      const { Device } = await import('expo-device');

      return {
        platform: Platform.OS,
        version: Platform.Version.toString(),
        model: Device.modelName || undefined,
        brand: Device.brand || undefined,
      };
    } catch (_error) {
      return {
        platform: Platform.OS,
        version: Platform.Version.toString(),
      };
    }
  }

  /**
   * 检查网络连接
   */
  static async checkNetworkConnection(): Promise<boolean> {
    try {
      const { NetInfo } = await import('@react-native-async-storage/async-storage');
      const state = await NetInfo.fetch();
      return state.isConnected || false;
    } catch (_error) {
      // 如果无法检测网络状态，假设已连接
      return true;
    }
  }
}

/**
 * 颜色工具
 */
export class ColorUtils {
  /**
   * 十六进制转RGB
   */
  static hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    } : null;
  }

  /**
   * RGB转十六进制
   */
  static rgbToHex(r: number, g: number, b: number): string {
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  /**
   * 获取对比色
   */
  static getContrastColor(hex: string): string {
    const rgb = this.hexToRgb(hex);
    if (!rgb) return '#000000';

    const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
    return brightness > 128 ? '#000000' : '#FFFFFF';
  }
}
