/**
 * 图像服务
 * 处理图片上传、压缩、格式转换等操作
 */

import { apiClient, ApiResponse, ApiError } from './apiClient';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';

// 图像信息接口
export interface ImageInfo {
  uri: string;
  width: number;
  height: number;
  size: number;
  type: string;
  name: string;
}

// 图像上传配置接口
export interface ImageUploadConfig {
  quality?: number; // 0-1
  maxWidth?: number;
  maxHeight?: number;
  compress?: boolean;
  format?: 'jpeg' | 'png' | 'webp';
  bucket?: string;
  folder?: string;
}

// 图像处理选项接口
export interface ImageProcessOptions {
  resize?: {
    width?: number;
    height?: number;
  };
  crop?: {
    originX: number;
    originY: number;
    width: number;
    height: number;
  };
  rotate?: number; // 度数
  flip?: {
    vertical?: boolean;
    horizontal?: boolean;
  };
  quality?: number; // 0-1
  format?: ImageManipulator.SaveFormat;
}

// 图像上传响应接口
export interface ImageUploadResponse {
  id: string;
  url: string;
  path: string;
  width: number;
  height: number;
  size: number;
  format: string;
  created_at: string;
}

// 图像分析响应接口
export interface ImageAnalysisResponse {
  faces: Array<{
    confidence: number;
    landmarks: {
      nose: Array<{ x: number; y: number }>;
      eyes: Array<{ x: number; y: number }>;
      mouth: Array<{ x: number; y: number }>;
    };
    boundingBox: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  }>;
  quality: {
    brightness: number;
    contrast: number;
    sharpness: number;
    noise: number;
  };
  recommendations: string[];
}

/**
 * 图像服务类
 */
class ImageService {
  private readonly defaultBucket = 'user-images';
  private readonly maxFileSize = 10 * 1024 * 1024; // 10MB
  private readonly supportedFormats = ['jpeg', 'jpg', 'png', 'webp'];

  /**
   * 请求相机权限
   */
  public async requestCameraPermission(): Promise<boolean> {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('请求相机权限失败:', error);
      return false;
    }
  }

  /**
   * 请求媒体库权限
   */
  public async requestMediaLibraryPermission(): Promise<boolean> {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('请求媒体库权限失败:', error);
      return false;
    }
  }

  /**
   * 拍照
   */
  public async takePhoto(options?: ImagePicker.ImagePickerOptions): Promise<ImageInfo | null> {
    try {
      // 检查权限
      const hasPermission = await this.requestCameraPermission();
      if (!hasPermission) {
        throw new ApiError('需要相机权限才能拍照', 403);
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        ...options,
      });

      if (result.canceled || !result.assets?.[0]) {
        return null;
      }

      const asset = result.assets[0];
      return await this.getImageInfo(asset.uri);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('拍照失败，请重试', 500);
    }
  }

  /**
   * 从相册选择图片
   */
  public async pickImage(options?: ImagePicker.ImagePickerOptions): Promise<ImageInfo | null> {
    try {
      // 检查权限
      const hasPermission = await this.requestMediaLibraryPermission();
      if (!hasPermission) {
        throw new ApiError('需要相册权限才能选择图片', 403);
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        ...options,
      });

      if (result.canceled || !result.assets?.[0]) {
        return null;
      }

      const asset = result.assets[0];
      return await this.getImageInfo(asset.uri);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('选择图片失败，请重试', 500);
    }
  }

  /**
   * 获取图片信息
   */
  public async getImageInfo(uri: string): Promise<ImageInfo> {
    try {
      const fileInfo = await FileSystem.getInfoAsync(uri);

      if (!fileInfo.exists) {
        throw new ApiError('图片文件不存在', 404);
      }

      // 获取图片尺寸
      const { width, height } = await new Promise<{ width: number; height: number }>(
        (resolve, reject) => {
          if (Platform.OS === 'web') {
            const img = new Image();
            img.onload = () => resolve({ width: img.width, height: img.height });
            img.onerror = reject;
            img.src = uri;
          } else {
            // 使用ImageManipulator获取尺寸
            ImageManipulator.manipulateAsync(uri, [], { format: ImageManipulator.SaveFormat.JPEG })
              .then((result) => {
                resolve({ width: result.width, height: result.height });
              })
              .catch(reject);
          }
        },
      );

      const fileName = uri.split('/').pop() || 'image.jpg';
      const fileExtension = fileName.split('.').pop()?.toLowerCase() || 'jpg';

      return {
        uri,
        width,
        height,
        size: fileInfo.size || 0,
        type: this.getMimeType(fileExtension),
        name: fileName,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('获取图片信息失败', 500);
    }
  }

  /**
   * 处理图片
   */
  public async processImage(
    uri: string,
    options: ImageProcessOptions,
  ): Promise<ImageInfo> {
    try {
      const actions: ImageManipulator.Action[] = [];

      // 调整大小
      if (options.resize) {
        actions.push({
          resize: options.resize,
        });
      }

      // 裁剪
      if (options.crop) {
        actions.push({
          crop: options.crop,
        });
      }

      // 旋转
      if (options.rotate) {
        actions.push({
          rotate: options.rotate,
        });
      }

      // 翻转
      if (options.flip) {
        if (options.flip.horizontal) {
          actions.push({ flip: ImageManipulator.FlipType.Horizontal });
        }
        if (options.flip.vertical) {
          actions.push({ flip: ImageManipulator.FlipType.Vertical });
        }
      }

      const result = await ImageManipulator.manipulateAsync(
        uri,
        actions,
        {
          compress: options.quality || 0.8,
          format: options.format || ImageManipulator.SaveFormat.JPEG,
        },
      );

      return await this.getImageInfo(result.uri);
    } catch (error) {
      throw new ApiError('图片处理失败', 500);
    }
  }

  /**
   * 压缩图片
   */
  public async compressImage(
    uri: string,
    quality: number = 0.7,
    maxWidth?: number,
    maxHeight?: number,
  ): Promise<ImageInfo> {
    try {
      const actions: ImageManipulator.Action[] = [];

      // 如果指定了最大尺寸，添加调整大小操作
      if (maxWidth || maxHeight) {
        const imageInfo = await this.getImageInfo(uri);
        const { width, height } = imageInfo;

        let newWidth = width;
        let newHeight = height;

        if (maxWidth && width > maxWidth) {
          newWidth = maxWidth;
          newHeight = (height * maxWidth) / width;
        }

        if (maxHeight && newHeight > maxHeight) {
          newHeight = maxHeight;
          newWidth = (newWidth * maxHeight) / newHeight;
        }

        if (newWidth !== width || newHeight !== height) {
          actions.push({
            resize: {
              width: Math.round(newWidth),
              height: Math.round(newHeight),
            },
          });
        }
      }

      const result = await ImageManipulator.manipulateAsync(
        uri,
        actions,
        {
          compress: quality,
          format: ImageManipulator.SaveFormat.JPEG,
        },
      );

      return await this.getImageInfo(result.uri);
    } catch (error) {
      throw new ApiError('图片压缩失败', 500);
    }
  }

  /**
   * 上传图片
   */
  public async uploadImage(
    imageInfo: ImageInfo,
    config: ImageUploadConfig = {},
  ): Promise<ApiResponse<ImageUploadResponse>> {
    try {
      const {
        quality = 0.8,
        maxWidth = 2048,
        maxHeight = 2048,
        compress = true,
        format = 'jpeg',
        bucket = this.defaultBucket,
        folder = 'uploads',
      } = config;

      // 验证文件大小
      if (imageInfo.size > this.maxFileSize) {
        throw new ApiError(`图片大小不能超过${this.maxFileSize / 1024 / 1024}MB`, 400);
      }

      // 验证文件格式
      const fileExtension = imageInfo.name.split('.').pop()?.toLowerCase() || '';
      if (!this.supportedFormats.includes(fileExtension)) {
        throw new ApiError('不支持的图片格式', 400);
      }

      let processedImage = imageInfo;

      // 压缩图片
      if (compress) {
        processedImage = await this.compressImage(
          imageInfo.uri,
          quality,
          maxWidth,
          maxHeight,
        );
      }

      // 生成文件路径
      const timestamp = Date.now();
      const fileName = `${timestamp}_${Math.random().toString(36).substring(7)}.${format}`;
      const filePath = `${folder}/${fileName}`;

      // 读取文件数据
      const fileData = await FileSystem.readAsStringAsync(processedImage.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // 转换为Blob
      const byteCharacters = atob(fileData);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: this.getMimeType(format) });

      // 上传到Supabase Storage
      const uploadResult = await apiClient.uploadFile({
        bucket,
        path: filePath,
        file: blob,
        options: {
          contentType: this.getMimeType(format),
          cacheControl: '3600',
          upsert: false,
        },
      });

      if (!uploadResult.success || !uploadResult.data) {
        throw new ApiError('图片上传失败', 500);
      }

      // 返回上传结果
      return {
        success: true,
        data: {
          id: fileName,
          url: uploadResult.data.url,
          path: uploadResult.data.path,
          width: processedImage.width,
          height: processedImage.height,
          size: processedImage.size,
          format,
          created_at: new Date().toISOString(),
        },
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('图片上传失败，请重试', 500);
    }
  }

  /**
   * 删除图片
   */
  public async deleteImage(
    path: string,
    bucket: string = this.defaultBucket,
  ): Promise<ApiResponse<void>> {
    try {
      return await apiClient.deleteFile(bucket, path);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('删除图片失败', 500);
    }
  }

  /**
   * 获取图片URL
   */
  public getImageUrl(
    path: string,
    bucket: string = this.defaultBucket,
  ): string {
    return apiClient.getFileUrl(bucket, path);
  }

  /**
   * 创建图片签名URL
   */
  public async createSignedImageUrl(
    path: string,
    expiresIn: number = 3600,
    bucket: string = this.defaultBucket,
  ): Promise<ApiResponse<{ signedUrl: string }>> {
    try {
      return await apiClient.createSignedUrl(bucket, path, expiresIn);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('创建签名URL失败', 500);
    }
  }

  /**
   * 分析图片
   */
  public async analyzeImage(imageUrl: string): Promise<ApiResponse<ImageAnalysisResponse>> {
    try {
      return await apiClient.post<ImageAnalysisResponse>('/images/analyze', {
        image_url: imageUrl,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('图片分析失败', 500);
    }
  }

  /**
   * 批量上传图片
   */
  public async uploadMultipleImages(
    images: ImageInfo[],
    config: ImageUploadConfig = {},
    onProgress?: (progress: number, index: number) => void,
  ): Promise<ApiResponse<ImageUploadResponse[]>> {
    try {
      const results: ImageUploadResponse[] = [];
      const errors: string[] = [];

      for (let i = 0; i < images.length; i++) {
        try {
          const result = await this.uploadImage(images[i], config);
          if (result.success && result.data) {
            results.push(result.data);
          }
          onProgress?.(((i + 1) / images.length) * 100, i);
        } catch (error) {
          const errorMessage = error instanceof ApiError ? error.message : '上传失败';
          errors.push(`图片${i + 1}: ${errorMessage}`);
        }
      }

      if (errors.length > 0 && results.length === 0) {
        throw new ApiError(`所有图片上传失败: ${errors.join(', ')}`, 400);
      }

      return {
        success: true,
        data: results,
        message: errors.length > 0 ? `部分图片上传失败: ${errors.join(', ')}` : undefined,
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('批量上传失败', 500);
    }
  }

  /**
   * 获取MIME类型
   */
  private getMimeType(extension: string): string {
    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      bmp: 'image/bmp',
    };

    return mimeTypes[extension.toLowerCase()] || 'image/jpeg';
  }

  /**
   * 验证图片格式
   */
  public isValidImageFormat(fileName: string): boolean {
    const extension = fileName.split('.').pop()?.toLowerCase() || '';
    return this.supportedFormats.includes(extension);
  }

  /**
   * 获取图片尺寸建议
   */
  public getImageSizeRecommendation(width: number, height: number): {
    isOptimal: boolean;
    recommendation: string;
  } {
    const minSize = 512;
    const maxSize = 2048;
    const optimalSize = 1024;

    if (width < minSize || height < minSize) {
      return {
        isOptimal: false,
        recommendation: `图片尺寸过小，建议至少${minSize}x${minSize}像素`,
      };
    }

    if (width > maxSize || height > maxSize) {
      return {
        isOptimal: false,
        recommendation: `图片尺寸过大，建议不超过${maxSize}x${maxSize}像素`,
      };
    }

    if (Math.abs(width - height) > Math.min(width, height) * 0.2) {
      return {
        isOptimal: false,
        recommendation: '建议使用正方形或接近正方形的图片',
      };
    }

    if (width >= optimalSize && height >= optimalSize) {
      return {
        isOptimal: true,
        recommendation: '图片尺寸符合要求',
      };
    }

    return {
      isOptimal: false,
      recommendation: `建议使用${optimalSize}x${optimalSize}像素的图片以获得最佳效果`,
    };
  }
}

// 导出单例实例
export const imageService = new ImageService();
export default imageService;
