/**
 * 图像处理服务模块
 * 提供图像上传、存储、处理和管理功能
 */

const { createClient } = require('@supabase/supabase-js');
const sharp = require('sharp');
const crypto = require('crypto');
const path = require('path');
const mime = require('mime-types');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 图像处理服务类
 * 处理图像上传、存储、转换和管理
 */
class ImageService {
  constructor() {
    this.allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ];
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.thumbnailSizes = {
      thumbnail: { width: 150, height: 150 },
      small: { width: 300, height: 300 },
      medium: { width: 600, height: 600 },
      large: { width: 1200, height: 1200 },
    };
  }

  /**
   * 上传单个图像文件
   * @param {Buffer} fileBuffer - 文件缓冲区
   * @param {string} originalName - 原始文件名
   * @param {string} userId - 用户ID
   * @param {string} bucket - 存储桶名称
   * @param {Object} metadata - 可选元数据
   * @returns {Promise<Object>} 上传结果
   */
  async uploadImage(fileBuffer, originalName, userId, bucket = 'user-images', metadata = {}) {
    try {
      // 验证文件
      this.validateImageFile(fileBuffer, originalName);

      // 生成唯一文件名
      const fileName = this.generateFileName(originalName, userId);
      const filePath = `${userId}/${fileName}`;

      // 处理图像
      const processedImage = await this.processImage(fileBuffer);

      // 上传到Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(filePath, processedImage, {
          contentType: 'image/jpeg',
          metadata: {
            ...metadata,
            originalName,
            uploadedBy: userId,
            uploadedAt: new Date().toISOString(),
          },
        });

      if (uploadError) {
        throw new Error(`文件上传失败: ${uploadError.message}`);
      }

      // 生成缩略图
      const thumbnails = await this.generateThumbnails(processedImage, filePath, bucket);

      // 获取文件信息
      const fileInfo = await this.getFileInfo(bucket, filePath);

      // 保存到数据库
      const imageRecord = await this.saveImageRecord({
        userId,
        bucket,
        filePath,
        originalName,
        fileName,
        fileSize: processedImage.length,
        mimeType: 'image/jpeg',
        metadata,
        thumbnails,
      });

      return {
        success: true,
        imageId: imageRecord.id,
        filePath,
        fileName,
        bucket,
        fileSize: processedImage.length,
        thumbnails,
        publicUrl: this.getPublicUrl(bucket, filePath),
        uploadedAt: imageRecord.created_at,
      };
    } catch (error) {
      console.error('图像上传错误:', error);
      throw new Error(`图像上传失败: ${error.message}`);
    }
  }

  /**
   * 批量上传图像
   * @param {Array} files - 文件数组
   * @param {string} userId - 用户ID
   * @param {string} bucket - 存储桶名称
   * @param {Object} metadata - 可选元数据
   * @returns {Promise<Array>} 上传结果数组
   */
  async uploadMultipleImages(files, userId, bucket = 'user-images', metadata = {}) {
    try {
      const results = [];

      for (const file of files) {
        try {
          const result = await this.uploadImage(
            file.buffer,
            file.originalname,
            userId,
            bucket,
            { ...metadata, batchUpload: true },
          );
          results.push(result);
        } catch (error) {
          console.error(`文件 ${file.originalname} 上传失败:`, error);
          results.push({
            success: false,
            fileName: file.originalname,
            error: error.message,
          });
        }
      }

      return results;
    } catch (error) {
      console.error('批量上传错误:', error);
      throw new Error(`批量上传失败: ${error.message}`);
    }
  }

  /**
   * 下载图像
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @param {string} size - 图像尺寸
   * @returns {Promise<Object>} 下载结果
   */
  async downloadImage(bucket, filePath, size = 'original') {
    try {
      let downloadPath = filePath;

      // 如果请求缩略图
      if (size !== 'original' && this.thumbnailSizes[size]) {
        downloadPath = this.getThumbnailPath(filePath, size);
      }

      const { data, error } = await supabase.storage
        .from(bucket)
        .download(downloadPath);

      if (error) {
        // 如果缩略图不存在，尝试下载原图并生成缩略图
        if (size !== 'original') {
          return await this.downloadAndResizeImage(bucket, filePath, size);
        }
        throw new Error(`文件下载失败: ${error.message}`);
      }

      const buffer = await data.arrayBuffer();

      return {
        success: true,
        buffer: Buffer.from(buffer),
        contentType: 'image/jpeg',
        size: buffer.byteLength,
      };
    } catch (error) {
      console.error('图像下载错误:', error);
      throw new Error(`图像下载失败: ${error.message}`);
    }
  }

  /**
   * 获取图像信息
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @returns {Promise<Object>} 图像信息
   */
  async getImageInfo(bucket, filePath) {
    try {
      // 从Supabase Storage获取文件信息
      const { data: fileData, error: fileError } = await supabase.storage
        .from(bucket)
        .list(path.dirname(filePath), {
          search: path.basename(filePath),
        });

      if (fileError || !fileData || fileData.length === 0) {
        throw new Error('文件不存在');
      }

      const fileInfo = fileData[0];

      // 从数据库获取详细信息
      const { data: dbData, error: dbError } = await supabase
        .from('images')
        .select('*')
        .eq('bucket', bucket)
        .eq('file_path', filePath)
        .single();

      if (dbError && dbError.code !== 'PGRST116') {
        console.error('数据库查询错误:', dbError);
      }

      return {
        success: true,
        fileInfo: {
          name: fileInfo.name,
          size: fileInfo.metadata?.size || 0,
          lastModified: fileInfo.updated_at,
          contentType: fileInfo.metadata?.mimetype || 'image/jpeg',
        },
        dbInfo: dbData || null,
        publicUrl: this.getPublicUrl(bucket, filePath),
      };
    } catch (error) {
      console.error('获取图像信息错误:', error);
      throw new Error(`获取图像信息失败: ${error.message}`);
    }
  }

  /**
   * 删除图像
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteImage(bucket, filePath, userId) {
    try {
      // 验证用户权限
      await this.validateUserPermission(bucket, filePath, userId);

      // 删除主文件
      const { error: deleteError } = await supabase.storage
        .from(bucket)
        .remove([filePath]);

      if (deleteError) {
        console.error('文件删除错误:', deleteError);
      }

      // 删除缩略图
      await this.deleteThumbnails(bucket, filePath);

      // 从数据库删除记录
      const { error: dbError } = await supabase
        .from('images')
        .delete()
        .eq('bucket', bucket)
        .eq('file_path', filePath)
        .eq('user_id', userId);

      if (dbError) {
        console.error('数据库删除错误:', dbError);
      }

      return {
        success: true,
        message: '图像删除成功',
      };
    } catch (error) {
      console.error('图像删除错误:', error);
      throw new Error(`图像删除失败: ${error.message}`);
    }
  }

  /**
   * 批量删除图像
   * @param {Array} files - 文件列表
   * @param {string} userId - 用户ID
   * @returns {Promise<Array>} 删除结果数组
   */
  async deleteMultipleImages(files, userId) {
    try {
      const results = [];

      for (const file of files) {
        try {
          const result = await this.deleteImage(file.bucket, file.filePath, userId);
          results.push({
            ...result,
            bucket: file.bucket,
            filePath: file.filePath,
          });
        } catch (error) {
          console.error('文件删除失败:', error);
          results.push({
            success: false,
            bucket: file.bucket,
            filePath: file.filePath,
            error: error.message,
          });
        }
      }

      return results;
    } catch (error) {
      console.error('批量删除错误:', error);
      throw new Error(`批量删除失败: ${error.message}`);
    }
  }

  /**
   * 获取用户图像列表
   * @param {string} userId - 用户ID
   * @param {Object} options - 查询选项
   * @returns {Promise<Object>} 图像列表
   */
  async getUserImages(userId, options = {}) {
    try {
      const {
        bucket,
        page = 1,
        limit = 20,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = options;

      let query = supabase
        .from('images')
        .select('*', { count: 'exact' })
        .eq('user_id', userId);

      if (bucket) {
        query = query.eq('bucket', bucket);
      }

      const offset = (page - 1) * limit;
      query = query
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1);

      const { data, error, count } = await query;

      if (error) {
        throw new Error(`查询失败: ${error.message}`);
      }

      // 添加公共URL
      const imagesWithUrls = data.map(image => ({
        ...image,
        publicUrl: this.getPublicUrl(image.bucket, image.file_path),
        thumbnailUrls: this.getThumbnailUrls(image.bucket, image.file_path),
      }));

      return {
        success: true,
        images: imagesWithUrls,
        pagination: {
          page,
          limit,
          total: count,
          totalPages: Math.ceil(count / limit),
        },
      };
    } catch (error) {
      console.error('获取用户图像列表错误:', error);
      throw new Error(`获取图像列表失败: ${error.message}`);
    }
  }

  /**
   * 获取存储统计信息
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 统计信息
   */
  async getStorageStats(userId) {
    try {
      const { data, error } = await supabase
        .from('images')
        .select('bucket, file_size')
        .eq('user_id', userId);

      if (error) {
        throw new Error(`查询失败: ${error.message}`);
      }

      const stats = {
        totalFiles: data.length,
        totalSize: data.reduce((sum, img) => sum + (img.file_size || 0), 0),
        buckets: {},
      };

      // 按存储桶统计
      data.forEach(img => {
        if (!stats.buckets[img.bucket]) {
          stats.buckets[img.bucket] = {
            count: 0,
            size: 0,
          };
        }
        stats.buckets[img.bucket].count++;
        stats.buckets[img.bucket].size += img.file_size || 0;
      });

      return {
        success: true,
        stats,
      };
    } catch (error) {
      console.error('获取存储统计错误:', error);
      throw new Error(`获取统计信息失败: ${error.message}`);
    }
  }

  /**
   * 清理临时文件
   * @param {number} olderThanHours - 清理多少小时前的文件
   * @returns {Promise<Object>} 清理结果
   */
  async cleanupTempFiles(olderThanHours = 24) {
    try {
      const cutoffTime = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);

      // 查询需要清理的临时文件
      const { data: tempFiles, error: queryError } = await supabase
        .from('images')
        .select('bucket, file_path')
        .eq('bucket', 'temp-images')
        .lt('created_at', cutoffTime.toISOString());

      if (queryError) {
        throw new Error(`查询临时文件失败: ${queryError.message}`);
      }

      let deletedCount = 0;

      for (const file of tempFiles) {
        try {
          await this.deleteImage(file.bucket, file.file_path, 'system');
          deletedCount++;
        } catch (error) {
          console.error(`删除临时文件失败: ${file.file_path}`, error);
        }
      }

      return {
        success: true,
        deletedCount,
        totalFound: tempFiles.length,
      };
    } catch (error) {
      console.error('清理临时文件错误:', error);
      throw new Error(`清理临时文件失败: ${error.message}`);
    }
  }

  /**
   * 验证图像文件
   * @param {Buffer} fileBuffer - 文件缓冲区
   * @param {string} originalName - 原始文件名
   */
  validateImageFile(fileBuffer, originalName) {
    // 检查文件大小
    if (fileBuffer.length > this.maxFileSize) {
      throw new Error(`文件大小超过限制 (${this.maxFileSize / 1024 / 1024}MB)`);
    }

    // 检查文件类型
    const mimeType = mime.lookup(originalName);
    if (!this.allowedMimeTypes.includes(mimeType)) {
      throw new Error(`不支持的文件类型: ${mimeType}`);
    }
  }

  /**
   * 处理图像
   * @param {Buffer} imageBuffer - 图像缓冲区
   * @returns {Promise<Buffer>} 处理后的图像
   */
  async processImage(imageBuffer) {
    try {
      return await sharp(imageBuffer)
        .resize(2048, 2048, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality: 90 })
        .toBuffer();
    } catch (error) {
      console.error('图像处理错误:', error);
      throw new Error('图像处理失败');
    }
  }

  /**
   * 生成缩略图
   * @param {Buffer} imageBuffer - 图像缓冲区
   * @param {string} originalPath - 原始文件路径
   * @param {string} bucket - 存储桶名称
   * @returns {Promise<Object>} 缩略图信息
   */
  async generateThumbnails(imageBuffer, originalPath, bucket) {
    try {
      const thumbnails = {};

      for (const [sizeName, dimensions] of Object.entries(this.thumbnailSizes)) {
        try {
          const thumbnailBuffer = await sharp(imageBuffer)
            .resize(dimensions.width, dimensions.height, {
              fit: 'cover',
              position: 'center',
            })
            .jpeg({ quality: 80 })
            .toBuffer();

          const thumbnailPath = this.getThumbnailPath(originalPath, sizeName);

          const { error: uploadError } = await supabase.storage
            .from(bucket)
            .upload(thumbnailPath, thumbnailBuffer, {
              contentType: 'image/jpeg',
            });

          if (!uploadError) {
            thumbnails[sizeName] = {
              path: thumbnailPath,
              size: thumbnailBuffer.length,
              dimensions,
            };
          }
        } catch (error) {
          console.error(`生成 ${sizeName} 缩略图失败:`, error);
        }
      }

      return thumbnails;
    } catch (error) {
      console.error('生成缩略图错误:', error);
      return {};
    }
  }

  /**
   * 生成文件名
   * @param {string} originalName - 原始文件名
   * @param {string} userId - 用户ID
   * @returns {string} 生成的文件名
   */
  generateFileName(originalName, userId) {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const ext = path.extname(originalName);
    return `${timestamp}_${random}${ext}`;
  }

  /**
   * 获取缩略图路径
   * @param {string} originalPath - 原始文件路径
   * @param {string} size - 尺寸名称
   * @returns {string} 缩略图路径
   */
  getThumbnailPath(originalPath, size) {
    const dir = path.dirname(originalPath);
    const name = path.basename(originalPath, path.extname(originalPath));
    return `${dir}/thumbnails/${name}_${size}.jpg`;
  }

  /**
   * 获取公共URL
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @returns {string} 公共URL
   */
  getPublicUrl(bucket, filePath) {
    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  /**
   * 获取缩略图URLs
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @returns {Object} 缩略图URLs
   */
  getThumbnailUrls(bucket, filePath) {
    const urls = {};

    for (const sizeName of Object.keys(this.thumbnailSizes)) {
      const thumbnailPath = this.getThumbnailPath(filePath, sizeName);
      urls[sizeName] = this.getPublicUrl(bucket, thumbnailPath);
    }

    return urls;
  }

  /**
   * 保存图像记录到数据库
   * @param {Object} imageData - 图像数据
   * @returns {Promise<Object>} 保存的记录
   */
  async saveImageRecord(imageData) {
    try {
      const { data, error } = await supabase
        .from('images')
        .insert({
          user_id: imageData.userId,
          bucket: imageData.bucket,
          file_path: imageData.filePath,
          original_name: imageData.originalName,
          file_name: imageData.fileName,
          file_size: imageData.fileSize,
          mime_type: imageData.mimeType,
          metadata: imageData.metadata,
          thumbnails: imageData.thumbnails,
        })
        .select()
        .single();

      if (error) {
        throw new Error(`保存图像记录失败: ${error.message}`);
      }

      return data;
    } catch (error) {
      console.error('保存图像记录错误:', error);
      throw error;
    }
  }

  /**
   * 验证用户权限
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @param {string} userId - 用户ID
   */
  async validateUserPermission(bucket, filePath, userId) {
    if (userId === 'system') return; // 系统操作跳过验证

    const { data, error } = await supabase
      .from('images')
      .select('user_id')
      .eq('bucket', bucket)
      .eq('file_path', filePath)
      .single();

    if (error || !data || data.user_id !== userId) {
      throw new Error('无权限访问此文件');
    }
  }

  /**
   * 下载并调整图像大小
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @param {string} size - 目标尺寸
   * @returns {Promise<Object>} 调整后的图像
   */
  async downloadAndResizeImage(bucket, filePath, size) {
    try {
      // 下载原图
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(filePath);

      if (error) {
        throw new Error(`原图下载失败: ${error.message}`);
      }

      const originalBuffer = Buffer.from(await data.arrayBuffer());

      // 调整大小
      const dimensions = this.thumbnailSizes[size];
      const resizedBuffer = await sharp(originalBuffer)
        .resize(dimensions.width, dimensions.height, {
          fit: 'cover',
          position: 'center',
        })
        .jpeg({ quality: 80 })
        .toBuffer();

      return {
        success: true,
        buffer: resizedBuffer,
        contentType: 'image/jpeg',
        size: resizedBuffer.length,
      };
    } catch (error) {
      console.error('下载并调整图像大小错误:', error);
      throw new Error(`图像处理失败: ${error.message}`);
    }
  }

  /**
   * 删除缩略图
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 原始文件路径
   */
  async deleteThumbnails(bucket, filePath) {
    try {
      const thumbnailPaths = Object.keys(this.thumbnailSizes).map(size =>
        this.getThumbnailPath(filePath, size),
      );

      const { error } = await supabase.storage
        .from(bucket)
        .remove(thumbnailPaths);

      if (error) {
        console.error('删除缩略图错误:', error);
      }
    } catch (error) {
      console.error('删除缩略图错误:', error);
    }
  }

  /**
   * 获取文件信息
   * @param {string} bucket - 存储桶名称
   * @param {string} filePath - 文件路径
   * @returns {Promise<Object>} 文件信息
   */
  async getFileInfo(bucket, filePath) {
    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .list(path.dirname(filePath), {
          search: path.basename(filePath),
        });

      if (error || !data || data.length === 0) {
        throw new Error('文件不存在');
      }

      return data[0];
    } catch (error) {
      console.error('获取文件信息错误:', error);
      throw error;
    }
  }
}

module.exports = new ImageService();
