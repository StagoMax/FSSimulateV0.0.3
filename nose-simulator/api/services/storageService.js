/**
 * 存储服务模块
 * 处理文件上传、下载和管理功能，集成Supabase Storage
 */

const supabaseService = require('./supabaseService');
const sharp = require('sharp');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs').promises;

class StorageService {
  constructor() {
    // 存储桶配置
    this.buckets = {
      images: 'user-images',
      simulations: 'simulation-results',
      avatars: 'user-avatars',
      temp: 'temp-files'
    };
    
    // 文件类型配置
    this.allowedImageTypes = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/heic': '.heic',
      'image/heif': '.heif'
    };
    
    // 文件大小限制（字节）
    this.fileSizeLimits = {
      free: 10 * 1024 * 1024,      // 10MB
      premium: 50 * 1024 * 1024,   // 50MB
      pro: 100 * 1024 * 1024       // 100MB
    };
    
    // 图像尺寸配置
    this.imageSizes = {
      thumbnail: { width: 150, height: 150 },
      small: { width: 400, height: 400 },
      medium: { width: 800, height: 800 },
      large: { width: 1200, height: 1200 },
      original: null
    };
  }

  /**
   * 上传文件到Supabase Storage
   * @param {Object} uploadData - 上传数据
   * @returns {Promise<Object>} 上传结果
   */
  async uploadFile(uploadData) {
    try {
      const {
        buffer,
        fileName,
        filePath,
        contentType,
        bucket = 'images',
        userId,
        metadata = {}
      } = uploadData;
      
      // 验证文件类型
      if (!this.isValidImageType(contentType)) {
        return {
          success: false,
          message: '不支持的文件类型',
          code: 'INVALID_FILE_TYPE'
        };
      }
      
      // 检查文件大小
      if (userId) {
        const sizeCheck = await this.checkFileSizeLimit(buffer.length, userId);
        if (!sizeCheck.success) {
          return sizeCheck;
        }
      }
      
      // 获取存储客户端
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      // 上传文件
      const { data, error } = await supabase.storage
        .from(bucketName)
        .upload(filePath, buffer, {
          contentType,
          metadata: {
            ...metadata,
            uploadedAt: new Date().toISOString(),
            userId: userId || 'anonymous'
          }
        });
      
      if (error) {
        console.error('文件上传错误:', error);
        return {
          success: false,
          message: '文件上传失败',
          error: error.message
        };
      }
      
      // 获取公共URL
      const { data: urlData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);
      
      return {
        success: true,
        data: {
          path: data.path,
          url: urlData.publicUrl,
          bucket: bucketName,
          size: buffer.length,
          contentType
        }
      };
    } catch (error) {
      console.error('上传文件错误:', error);
      return {
        success: false,
        message: '文件上传失败',
        error: error.message
      };
    }
  }

  /**
   * 处理图像上传（包含多尺寸生成）
   * @param {Object} uploadData - 上传数据
   * @returns {Promise<Object>} 处理结果
   */
  async uploadImage(uploadData) {
    try {
      const {
        buffer,
        originalName,
        userId,
        quality = 'medium',
        generateThumbnails = true
      } = uploadData;
      
      // 生成唯一文件名
      const fileId = crypto.randomBytes(16).toString('hex');
      const timestamp = Date.now();
      const extension = path.extname(originalName).toLowerCase();
      const baseName = `${timestamp}_${fileId}`;
      
      // 处理原始图像
      const processedImage = await this.processImage(buffer, 'original', quality);
      
      // 上传原始图像
      const originalPath = `images/${userId}/${baseName}_original${extension}`;
      const originalUpload = await this.uploadFile({
        buffer: processedImage.buffer,
        fileName: `${baseName}_original${extension}`,
        filePath: originalPath,
        contentType: processedImage.contentType,
        bucket: 'images',
        userId,
        metadata: {
          originalName,
          size: 'original',
          quality,
          width: processedImage.width,
          height: processedImage.height
        }
      });
      
      if (!originalUpload.success) {
        return originalUpload;
      }
      
      const result = {
        original: originalUpload.data,
        thumbnails: {}
      };
      
      // 生成缩略图
      if (generateThumbnails) {
        const thumbnailSizes = ['thumbnail', 'small', 'medium'];
        
        for (const size of thumbnailSizes) {
          try {
            const thumbnail = await this.processImage(buffer, size, quality);
            const thumbnailPath = `images/${userId}/${baseName}_${size}${extension}`;
            
            const thumbnailUpload = await this.uploadFile({
              buffer: thumbnail.buffer,
              fileName: `${baseName}_${size}${extension}`,
              filePath: thumbnailPath,
              contentType: thumbnail.contentType,
              bucket: 'images',
              userId,
              metadata: {
                originalName,
                size,
                quality,
                width: thumbnail.width,
                height: thumbnail.height
              }
            });
            
            if (thumbnailUpload.success) {
              result.thumbnails[size] = thumbnailUpload.data;
            }
          } catch (error) {
            console.error(`生成${size}缩略图错误:`, error);
          }
        }
      }
      
      return {
        success: true,
        data: result
      };
    } catch (error) {
      console.error('图像上传处理错误:', error);
      return {
        success: false,
        message: '图像处理失败',
        error: error.message
      };
    }
  }

  /**
   * 处理图像（调整大小、优化）
   * @param {Buffer} buffer - 图像缓冲区
   * @param {string} size - 尺寸类型
   * @param {string} quality - 质量等级
   * @returns {Promise<Object>} 处理结果
   */
  async processImage(buffer, size = 'original', quality = 'medium') {
    try {
      let sharpInstance = sharp(buffer);
      
      // 获取原始图像信息
      const metadata = await sharpInstance.metadata();
      
      // 调整尺寸
      if (size !== 'original' && this.imageSizes[size]) {
        const { width, height } = this.imageSizes[size];
        sharpInstance = sharpInstance.resize(width, height, {
          fit: 'inside',
          withoutEnlargement: true
        });
      }
      
      // 设置质量
      const qualitySettings = {
        low: 60,
        medium: 80,
        high: 90,
        premium: 95
      };
      
      const jpegQuality = qualitySettings[quality] || 80;
      
      // 转换为JPEG格式（统一格式）
      const processedBuffer = await sharpInstance
        .jpeg({ quality: jpegQuality, progressive: true })
        .toBuffer();
      
      // 获取处理后的图像信息
      const processedMetadata = await sharp(processedBuffer).metadata();
      
      return {
        buffer: processedBuffer,
        contentType: 'image/jpeg',
        width: processedMetadata.width,
        height: processedMetadata.height,
        size: processedBuffer.length,
        originalFormat: metadata.format
      };
    } catch (error) {
      console.error('图像处理错误:', error);
      throw new Error(`图像处理失败: ${error.message}`);
    }
  }

  /**
   * 下载文件
   * @param {string} filePath - 文件路径
   * @param {string} bucket - 存储桶
   * @returns {Promise<Object>} 下载结果
   */
  async downloadFile(filePath, bucket = 'images') {
    try {
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      const { data, error } = await supabase.storage
        .from(bucketName)
        .download(filePath);
      
      if (error) {
        return {
          success: false,
          message: '文件下载失败',
          error: error.message
        };
      }
      
      return {
        success: true,
        data: {
          buffer: Buffer.from(await data.arrayBuffer()),
          contentType: data.type,
          size: data.size
        }
      };
    } catch (error) {
      console.error('下载文件错误:', error);
      return {
        success: false,
        message: '文件下载失败',
        error: error.message
      };
    }
  }

  /**
   * 删除文件
   * @param {string} filePath - 文件路径
   * @param {string} bucket - 存储桶
   * @returns {Promise<Object>} 删除结果
   */
  async deleteFile(filePath, bucket = 'images') {
    try {
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      const { error } = await supabase.storage
        .from(bucketName)
        .remove([filePath]);
      
      if (error) {
        return {
          success: false,
          message: '文件删除失败',
          error: error.message
        };
      }
      
      return {
        success: true,
        message: '文件删除成功'
      };
    } catch (error) {
      console.error('删除文件错误:', error);
      return {
        success: false,
        message: '文件删除失败',
        error: error.message
      };
    }
  }

  /**
   * 批量删除文件
   * @param {Array} filePaths - 文件路径数组
   * @param {string} bucket - 存储桶
   * @returns {Promise<Object>} 删除结果
   */
  async deleteFiles(filePaths, bucket = 'images') {
    try {
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      const { data, error } = await supabase.storage
        .from(bucketName)
        .remove(filePaths);
      
      if (error) {
        return {
          success: false,
          message: '批量删除失败',
          error: error.message
        };
      }
      
      return {
        success: true,
        message: `成功删除${data.length}个文件`,
        data: {
          deletedCount: data.length,
          deletedFiles: data
        }
      };
    } catch (error) {
      console.error('批量删除文件错误:', error);
      return {
        success: false,
        message: '批量删除失败',
        error: error.message
      };
    }
  }

  /**
   * 获取文件信息
   * @param {string} filePath - 文件路径
   * @param {string} bucket - 存储桶
   * @returns {Promise<Object>} 文件信息
   */
  async getFileInfo(filePath, bucket = 'images') {
    try {
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      const { data, error } = await supabase.storage
        .from(bucketName)
        .list(path.dirname(filePath), {
          search: path.basename(filePath)
        });
      
      if (error || !data || data.length === 0) {
        return {
          success: false,
          message: '文件不存在',
          code: 'FILE_NOT_FOUND'
        };
      }
      
      const fileInfo = data[0];
      
      // 获取公共URL
      const { data: urlData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);
      
      return {
        success: true,
        data: {
          name: fileInfo.name,
          size: fileInfo.metadata?.size || 0,
          contentType: fileInfo.metadata?.mimetype,
          lastModified: fileInfo.updated_at,
          url: urlData.publicUrl,
          metadata: fileInfo.metadata
        }
      };
    } catch (error) {
      console.error('获取文件信息错误:', error);
      return {
        success: false,
        message: '获取文件信息失败',
        error: error.message
      };
    }
  }

  /**
   * 列出用户文件
   * @param {string} userId - 用户ID
   * @param {string} bucket - 存储桶
   * @param {Object} options - 选项
   * @returns {Promise<Object>} 文件列表
   */
  async listUserFiles(userId, bucket = 'images', options = {}) {
    try {
      const {
        limit = 50,
        offset = 0,
        sortBy = 'created_at',
        sortOrder = 'desc'
      } = options;
      
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets[bucket] || bucket;
      
      const folderPath = `images/${userId}`;
      
      const { data, error } = await supabase.storage
        .from(bucketName)
        .list(folderPath, {
          limit,
          offset,
          sortBy: { column: sortBy, order: sortOrder }
        });
      
      if (error) {
        return {
          success: false,
          message: '获取文件列表失败',
          error: error.message
        };
      }
      
      // 为每个文件生成公共URL
      const filesWithUrls = data.map(file => {
        const filePath = `${folderPath}/${file.name}`;
        const { data: urlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(filePath);
        
        return {
          name: file.name,
          path: filePath,
          size: file.metadata?.size || 0,
          contentType: file.metadata?.mimetype,
          lastModified: file.updated_at,
          url: urlData.publicUrl,
          metadata: file.metadata
        };
      });
      
      return {
        success: true,
        data: {
          files: filesWithUrls,
          total: filesWithUrls.length,
          hasMore: filesWithUrls.length === limit
        }
      };
    } catch (error) {
      console.error('列出用户文件错误:', error);
      return {
        success: false,
        message: '获取文件列表失败',
        error: error.message
      };
    }
  }

  /**
   * 检查文件大小限制
   * @param {number} fileSize - 文件大小
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 检查结果
   */
  async checkFileSizeLimit(fileSize, userId) {
    try {
      // 获取用户信息
      const userResult = await supabaseService.getUserById(userId);
      if (!userResult.success) {
        return userResult;
      }
      
      const user = userResult.data;
      const userPlan = user.plan || 'free';
      const sizeLimit = this.fileSizeLimits[userPlan] || this.fileSizeLimits.free;
      
      if (fileSize > sizeLimit) {
        return {
          success: false,
          message: `文件大小超出限制，${userPlan}计划最大支持${this.formatFileSize(sizeLimit)}`,
          code: 'FILE_SIZE_EXCEEDED',
          data: {
            fileSize,
            sizeLimit,
            userPlan
          }
        };
      }
      
      return {
        success: true
      };
    } catch (error) {
      console.error('检查文件大小限制错误:', error);
      return {
        success: false,
        message: '检查文件大小失败',
        error: error.message
      };
    }
  }

  /**
   * 验证图像类型
   * @param {string} contentType - 内容类型
   * @returns {boolean} 是否有效
   */
  isValidImageType(contentType) {
    return Object.keys(this.allowedImageTypes).includes(contentType);
  }

  /**
   * 格式化文件大小
   * @param {number} bytes - 字节数
   * @returns {string} 格式化后的大小
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * 清理临时文件
   * @param {number} olderThanHours - 清理多少小时前的文件
   * @returns {Promise<Object>} 清理结果
   */
  async cleanupTempFiles(olderThanHours = 24) {
    try {
      const supabase = supabaseService.getAdminClient();
      const bucketName = this.buckets.temp;
      
      const { data: files, error } = await supabase.storage
        .from(bucketName)
        .list('', {
          limit: 1000,
          sortBy: { column: 'updated_at', order: 'asc' }
        });
      
      if (error) {
        return {
          success: false,
          message: '获取临时文件列表失败',
          error: error.message
        };
      }
      
      const cutoffTime = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
      const filesToDelete = files.filter(file => 
        new Date(file.updated_at) < cutoffTime
      ).map(file => file.name);
      
      if (filesToDelete.length === 0) {
        return {
          success: true,
          message: '没有需要清理的临时文件',
          data: { deletedCount: 0 }
        };
      }
      
      const deleteResult = await this.deleteFiles(filesToDelete, 'temp');
      
      return {
        success: true,
        message: `清理了${filesToDelete.length}个临时文件`,
        data: {
          deletedCount: filesToDelete.length,
          deletedFiles: filesToDelete
        }
      };
    } catch (error) {
      console.error('清理临时文件错误:', error);
      return {
        success: false,
        message: '清理临时文件失败',
        error: error.message
      };
    }
  }

  /**
   * 获取存储统计信息
   * @param {string} userId - 用户ID（可选）
   * @returns {Promise<Object>} 统计信息
   */
  async getStorageStats(userId = null) {
    try {
      const supabase = supabaseService.getAdminClient();
      const stats = {
        totalFiles: 0,
        totalSize: 0,
        buckets: {}
      };
      
      for (const [bucketKey, bucketName] of Object.entries(this.buckets)) {
        try {
          const folderPath = userId ? `images/${userId}` : '';
          
          const { data: files, error } = await supabase.storage
            .from(bucketName)
            .list(folderPath, {
              limit: 1000
            });
          
          if (!error && files) {
            const bucketStats = {
              fileCount: files.length,
              totalSize: files.reduce((sum, file) => 
                sum + (file.metadata?.size || 0), 0
              )
            };
            
            stats.buckets[bucketKey] = bucketStats;
            stats.totalFiles += bucketStats.fileCount;
            stats.totalSize += bucketStats.totalSize;
          }
        } catch (bucketError) {
          console.error(`获取${bucketName}统计错误:`, bucketError);
          stats.buckets[bucketKey] = {
            fileCount: 0,
            totalSize: 0,
            error: bucketError.message
          };
        }
      }
      
      return {
        success: true,
        data: {
          ...stats,
          formattedSize: this.formatFileSize(stats.totalSize)
        }
      };
    } catch (error) {
      console.error('获取存储统计错误:', error);
      return {
        success: false,
        message: '获取存储统计失败',
        error: error.message
      };
    }
  }
}

// 创建单例实例
const storageService = new StorageService();

module.exports = storageService;