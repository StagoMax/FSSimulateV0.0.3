/**
 * 图像处理控制器
 * 处理图像上传、管理和处理相关的API端点
 */

const imageService = require('../services/imageService');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

// 配置multer用于文件上传
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 5, // 最多5个文件
  },
  fileFilter: (req, file, cb) => {
    // 检查文件类型
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件类型。仅支持 JPEG, PNG, WebP 格式'), false);
    }
  },
});

/**
 * 图像控制器类
 */
class ImageController {
  /**
   * 获取multer中间件
   * @param {string} fieldName - 字段名称
   * @param {boolean} multiple - 是否支持多文件
   * @returns {Function} multer中间件
   */
  getUploadMiddleware(fieldName = 'image', multiple = false) {
    return multiple ? upload.array(fieldName, 5) : upload.single(fieldName);
  }

  /**
   * 上传单个图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async uploadImage(req, res) {
    try {
      const userId = req.user.id;
      const file = req.file;

      if (!file) {
        return res.status(400).json({
          success: false,
          message: '请选择要上传的图像文件',
        });
      }

      // 获取可选的元数据
      const { description, tags, isPublic = false } = req.body;

      const metadata = {
        description,
        tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
        isPublic: isPublic === 'true' || isPublic === true,
        uploadedBy: userId,
      };

      // 上传图像
      const result = await imageService.uploadImage(file, userId, metadata);

      res.status(201).json({
        success: true,
        message: '图像上传成功',
        data: result,
      });
    } catch (error) {
      console.error('上传图像错误:', error);

      if (error.message.includes('文件大小') || error.message.includes('文件类型')) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }

      res.status(500).json({
        success: false,
        message: '图像上传失败',
      });
    }
  }

  /**
   * 批量上传图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async uploadMultipleImages(req, res) {
    try {
      const userId = req.user.id;
      const files = req.files;

      if (!files || files.length === 0) {
        return res.status(400).json({
          success: false,
          message: '请选择要上传的图像文件',
        });
      }

      // 获取可选的元数据
      const { description, tags, isPublic = false } = req.body;

      const metadata = {
        description,
        tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
        isPublic: isPublic === 'true' || isPublic === true,
        uploadedBy: userId,
      };

      // 批量上传图像
      const results = await imageService.uploadMultipleImages(files, userId, metadata);

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.length - successCount;

      res.status(201).json({
        success: true,
        message: `成功上传 ${successCount} 个图像${failedCount > 0 ? `，${failedCount} 个失败` : ''}`,
        data: {
          results,
          summary: {
            total: results.length,
            successful: successCount,
            failed: failedCount,
          },
        },
      });
    } catch (error) {
      console.error('批量上传图像错误:', error);
      res.status(500).json({
        success: false,
        message: '批量上传图像失败',
      });
    }
  }

  /**
   * 下载图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async downloadImage(req, res) {
    try {
      const { imageId } = req.params;
      const { size = 'original' } = req.query;
      const userId = req.user?.id; // 可选的用户ID

      if (!imageId) {
        return res.status(400).json({
          success: false,
          message: '图像ID为必填项',
        });
      }

      // 下载图像
      const result = await imageService.downloadImage(imageId, userId, size);

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message || '图像不存在',
        });
      }

      // 设置响应头
      res.set({
        'Content-Type': result.contentType,
        'Content-Length': result.buffer.length,
        'Content-Disposition': `inline; filename="${result.filename}"`,
        'Cache-Control': 'public, max-age=31536000', // 缓存1年
      });

      res.send(result.buffer);
    } catch (error) {
      console.error('下载图像错误:', error);
      res.status(500).json({
        success: false,
        message: '下载图像失败',
      });
    }
  }

  /**
   * 获取图像信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getImageInfo(req, res) {
    try {
      const { imageId } = req.params;
      const userId = req.user?.id;

      if (!imageId) {
        return res.status(400).json({
          success: false,
          message: '图像ID为必填项',
        });
      }

      // 获取图像信息
      const result = await imageService.getImageInfo(imageId, userId);

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message || '图像不存在',
        });
      }

      res.json({
        success: true,
        data: result.data,
      });
    } catch (error) {
      console.error('获取图像信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取图像信息失败',
      });
    }
  }

  /**
   * 删除图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteImage(req, res) {
    try {
      const { imageId } = req.params;
      const userId = req.user.id;

      if (!imageId) {
        return res.status(400).json({
          success: false,
          message: '图像ID为必填项',
        });
      }

      // 删除图像
      const result = await imageService.deleteImage(imageId, userId);

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message || '图像不存在或无权限删除',
        });
      }

      res.json({
        success: true,
        message: '图像删除成功',
      });
    } catch (error) {
      console.error('删除图像错误:', error);
      res.status(500).json({
        success: false,
        message: '删除图像失败',
      });
    }
  }

  /**
   * 批量删除图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteMultipleImages(req, res) {
    try {
      const { imageIds } = req.body;
      const userId = req.user.id;

      if (!imageIds || !Array.isArray(imageIds) || imageIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: '请提供要删除的图像ID列表',
        });
      }

      // 批量删除图像
      const results = await imageService.deleteMultipleImages(imageIds, userId);

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.length - successCount;

      res.json({
        success: true,
        message: `成功删除 ${successCount} 个图像${failedCount > 0 ? `，${failedCount} 个失败` : ''}`,
        data: {
          results,
          summary: {
            total: results.length,
            successful: successCount,
            failed: failedCount,
          },
        },
      });
    } catch (error) {
      console.error('批量删除图像错误:', error);
      res.status(500).json({
        success: false,
        message: '批量删除图像失败',
      });
    }
  }

  /**
   * 获取用户图像列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserImages(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 20,
        sortBy = 'created_at',
        sortOrder = 'desc',
        search,
        tags,
        startDate,
        endDate,
      } = req.query;

      // 构建过滤条件
      const filters = {};

      if (search) {
        filters.search = search;
      }

      if (tags) {
        filters.tags = tags.split(',').map(tag => tag.trim());
      }

      if (startDate) {
        filters.startDate = new Date(startDate);
      }

      if (endDate) {
        filters.endDate = new Date(endDate);
      }

      // 获取用户图像列表
      const result = await imageService.getUserImages(
        userId,
        {
          page: parseInt(page),
          limit: parseInt(limit),
          sortBy,
          sortOrder,
        },
        filters,
      );

      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      console.error('获取用户图像列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取图像列表失败',
      });
    }
  }

  /**
   * 获取存储统计信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getStorageStats(req, res) {
    try {
      const userId = req.user.id;

      // 获取存储统计
      const result = await imageService.getStorageStats(userId);

      res.json({
        success: true,
        data: result.data,
      });
    } catch (error) {
      console.error('获取存储统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取存储统计失败',
      });
    }
  }

  /**
   * 清理临时文件
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async cleanupTempFiles(req, res) {
    try {
      const { hours = 24 } = req.query;

      // 清理临时文件（仅管理员可执行）
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      const result = await imageService.cleanupTempFiles(parseInt(hours));

      res.json({
        success: true,
        message: `清理完成，删除了 ${result.deletedCount} 个临时文件`,
        data: result,
      });
    } catch (error) {
      console.error('清理临时文件错误:', error);
      res.status(500).json({
        success: false,
        message: '清理临时文件失败',
      });
    }
  }

  /**
   * 更新图像元数据
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateImageMetadata(req, res) {
    try {
      const { imageId } = req.params;
      const userId = req.user.id;
      const { description, tags, isPublic } = req.body;

      if (!imageId) {
        return res.status(400).json({
          success: false,
          message: '图像ID为必填项',
        });
      }

      // 验证用户权限
      const imageInfo = await imageService.getImageInfo(imageId, userId);

      if (!imageInfo.success || imageInfo.data.uploadedBy !== userId) {
        return res.status(403).json({
          success: false,
          message: '无权限修改此图像',
        });
      }

      // 构建更新数据
      const updateData = {};

      if (description !== undefined) {
        updateData.description = description;
      }

      if (tags !== undefined) {
        updateData.tags = Array.isArray(tags) ? tags : tags.split(',').map(tag => tag.trim());
      }

      if (isPublic !== undefined) {
        updateData.is_public = isPublic;
      }

      updateData.updated_at = new Date().toISOString();

      // 更新图像元数据
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: updatedImage, error } = await supabase
        .from('images')
        .update(updateData)
        .eq('id', imageId)
        .eq('uploaded_by', userId)
        .select()
        .single();

      if (error) {
        console.error('更新图像元数据错误:', error);
        return res.status(500).json({
          success: false,
          message: '更新图像元数据失败',
        });
      }

      res.json({
        success: true,
        message: '图像元数据更新成功',
        data: updatedImage,
      });
    } catch (error) {
      console.error('更新图像元数据错误:', error);
      res.status(500).json({
        success: false,
        message: '更新图像元数据失败',
      });
    }
  }

  /**
   * 获取图像缩略图
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getThumbnail(req, res) {
    try {
      const { imageId } = req.params;
      const { size = 'medium' } = req.query;
      const userId = req.user?.id;

      if (!imageId) {
        return res.status(400).json({
          success: false,
          message: '图像ID为必填项',
        });
      }

      // 验证缩略图尺寸
      const validSizes = ['thumbnail', 'small', 'medium', 'large'];
      if (!validSizes.includes(size)) {
        return res.status(400).json({
          success: false,
          message: '无效的缩略图尺寸',
        });
      }

      // 下载缩略图
      const result = await imageService.downloadImage(imageId, userId, size);

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message || '缩略图不存在',
        });
      }

      // 设置响应头
      res.set({
        'Content-Type': result.contentType,
        'Content-Length': result.buffer.length,
        'Content-Disposition': `inline; filename="${result.filename}"`,
        'Cache-Control': 'public, max-age=31536000', // 缓存1年
      });

      res.send(result.buffer);
    } catch (error) {
      console.error('获取缩略图错误:', error);
      res.status(500).json({
        success: false,
        message: '获取缩略图失败',
      });
    }
  }

  /**
   * 搜索公共图像
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async searchPublicImages(req, res) {
    try {
      const {
        page = 1,
        limit = 20,
        search,
        tags,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      // 构建过滤条件
      const filters = {
        isPublic: true,
      };

      if (search) {
        filters.search = search;
      }

      if (tags) {
        filters.tags = tags.split(',').map(tag => tag.trim());
      }

      // 搜索公共图像
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_ANON_KEY,
      );

      let query = supabase
        .from('images')
        .select('*')
        .eq('is_public', true);

      // 添加搜索条件
      if (search) {
        query = query.or(`description.ilike.%${search}%,original_name.ilike.%${search}%`);
      }

      // 添加标签过滤
      if (tags) {
        const tagArray = tags.split(',').map(tag => tag.trim());
        query = query.overlaps('tags', tagArray);
      }

      // 添加排序
      query = query.order(sortBy, { ascending: sortOrder === 'asc' });

      // 添加分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query.range(offset, offset + parseInt(limit) - 1);

      const { data: images, error, count } = await query;

      if (error) {
        console.error('搜索公共图像错误:', error);
        return res.status(500).json({
          success: false,
          message: '搜索图像失败',
        });
      }

      // 添加公共URL
      const imagesWithUrls = images.map(image => ({
        ...image,
        publicUrl: imageService.getPublicUrl(image.storage_path),
        thumbnailUrls: imageService.getThumbnailUrls(image.storage_path),
      }));

      res.json({
        success: true,
        data: imagesWithUrls,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('搜索公共图像错误:', error);
      res.status(500).json({
        success: false,
        message: '搜索图像失败',
      });
    }
  }

  /**
   * 处理multer错误
   * @param {Error} error - 错误对象
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   * @param {Function} next - 下一个中间件
   */
  handleMulterError(error, req, res, next) {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: '文件大小超过限制（最大10MB）',
        });
      }

      if (error.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: '文件数量超过限制（最多5个文件）',
        });
      }

      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          success: false,
          message: '意外的文件字段',
        });
      }
    }

    if (error.message.includes('不支持的文件类型')) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('文件上传错误:', error);
    res.status(500).json({
      success: false,
      message: '文件上传失败',
    });
  }
}

module.exports = new ImageController();
