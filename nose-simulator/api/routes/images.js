/**
 * 图像管理路由
 * 处理图像上传和管理相关的API端点
 */

const express = require('express');
const imageController = require('../controllers/imageController');
const { authMiddleware } = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const { uploadLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * @route POST /api/images/upload
 * @desc 上传单个图像
 * @access Private
 */
router.post('/upload',
  authMiddleware.authenticate,
  uploadLimiter,
  imageController.getUploadMiddleware('single', 'image'),
  validationMiddleware.validateImageUpload,
  imageController.uploadImage,
);

/**
 * @route POST /api/images/upload-multiple
 * @desc 批量上传图像
 * @access Private
 */
router.post('/upload-multiple',
  authMiddleware.authenticate,
  uploadLimiter,
  imageController.getUploadMiddleware('array', 'images', 5),
  validationMiddleware.validateMultipleImageUpload,
  imageController.uploadMultipleImages,
);

/**
 * @route GET /api/images
 * @desc 获取用户图像列表
 * @access Private
 */
router.get('/',
  authMiddleware.authenticate,
  validationMiddleware.validateImageQuery,
  imageController.getUserImages,
);

/**
 * @route GET /api/images/public
 * @desc 搜索公共图像
 * @access Public
 */
router.get('/public',
  validationMiddleware.validatePublicImageQuery,
  imageController.searchPublicImages,
);

/**
 * @route GET /api/images/:imageId
 * @desc 获取图像详细信息
 * @access Private
 */
router.get('/:imageId',
  authMiddleware.authenticate,
  validationMiddleware.validateImageId,
  imageController.getImageInfo,
);

/**
 * @route GET /api/images/:imageId/download
 * @desc 下载图像
 * @access Private
 */
router.get('/:imageId/download',
  authMiddleware.authenticate,
  validationMiddleware.validateImageDownload,
  imageController.downloadImage,
);

/**
 * @route GET /api/images/:imageId/thumbnail
 * @desc 获取图像缩略图
 * @access Private
 */
router.get('/:imageId/thumbnail',
  authMiddleware.authenticate,
  validationMiddleware.validateThumbnailRequest,
  imageController.getThumbnail,
);

/**
 * @route PUT /api/images/:imageId
 * @desc 更新图像元数据
 * @access Private
 */
router.put('/:imageId',
  authMiddleware.authenticate,
  validationMiddleware.validateImageUpdate,
  imageController.updateImageMetadata,
);

/**
 * @route DELETE /api/images/:imageId
 * @desc 删除单个图像
 * @access Private
 */
router.delete('/:imageId',
  authMiddleware.authenticate,
  validationMiddleware.validateImageId,
  imageController.deleteImage,
);

/**
 * @route DELETE /api/images
 * @desc 批量删除图像
 * @access Private
 */
router.delete('/',
  authMiddleware.authenticate,
  validationMiddleware.validateBatchDelete,
  imageController.deleteMultipleImages,
);

/**
 * @route GET /api/images/stats/storage
 * @desc 获取用户存储统计
 * @access Private
 */
router.get('/stats/storage',
  authMiddleware.authenticate,
  imageController.getStorageStats,
);

/**
 * @route POST /api/images/cleanup/temp
 * @desc 清理临时文件
 * @access Private (Admin only)
 */
router.post('/cleanup/temp',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  imageController.cleanupTempFiles,
);

/**
 * @route GET /api/images/formats/supported
 * @desc 获取支持的图像格式
 * @access Public
 */
router.get('/formats/supported',
  (req, res) => {
    res.json({
      success: true,
      data: {
        supportedFormats: ['jpeg', 'jpg', 'png', 'webp'],
        maxFileSize: '10MB',
        maxFiles: 5,
        recommendedDimensions: {
          min: { width: 256, height: 256 },
          max: { width: 4096, height: 4096 },
          optimal: { width: 1024, height: 1024 },
        },
      },
    });
  },
);

/**
 * @route POST /api/images/:imageId/share
 * @desc 生成图像分享链接
 * @access Private
 */
router.post('/:imageId/share',
  authMiddleware.authenticate,
  validationMiddleware.validateImageShare,
  async (req, res) => {
    try {
      const { imageId } = req.params;
      const userId = req.user.id;
      const { expiresIn = '24h', allowDownload = false } = req.body;

      // 验证图像所有权
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: image, error } = await supabase
        .from('images')
        .select('*')
        .eq('id', imageId)
        .eq('user_id', userId)
        .single();

      if (error || !image) {
        return res.status(404).json({
          success: false,
          message: '图像不存在或无权限访问',
        });
      }

      // 生成分享令牌
      const crypto = require('crypto');
      const shareToken = crypto.randomBytes(32).toString('hex');

      // 计算过期时间
      const expiresAt = new Date();
      const timeMap = {
        '1h': 1 * 60 * 60 * 1000,
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000,
      };

      expiresAt.setTime(expiresAt.getTime() + (timeMap[expiresIn] || timeMap['24h']));

      // 保存分享记录
      const { data: shareRecord, error: shareError } = await supabase
        .from('image_shares')
        .insert({
          image_id: imageId,
          user_id: userId,
          share_token: shareToken,
          expires_at: expiresAt.toISOString(),
          allow_download: allowDownload,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (shareError) {
        console.error('创建分享记录错误:', shareError);
        return res.status(500).json({
          success: false,
          message: '创建分享链接失败',
        });
      }

      // 生成分享URL
      const baseUrl = process.env.APP_URL || 'http://localhost:3000';
      const shareUrl = `${baseUrl}/shared/${shareToken}`;

      res.json({
        success: true,
        data: {
          shareUrl,
          shareToken,
          expiresAt: expiresAt.toISOString(),
          allowDownload,
        },
      });
    } catch (error) {
      console.error('生成分享链接错误:', error);
      res.status(500).json({
        success: false,
        message: '生成分享链接失败',
      });
    }
  },
);

/**
 * @route GET /api/images/shared/:shareToken
 * @desc 访问分享的图像
 * @access Public
 */
router.get('/shared/:shareToken',
  validationMiddleware.validateShareToken,
  async (req, res) => {
    try {
      const { shareToken } = req.params;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 查找分享记录
      const { data: shareRecord, error } = await supabase
        .from('image_shares')
        .select(`
          *,
          images (
            id,
            file_name,
            file_path,
            file_size,
            mime_type,
            width,
            height,
            description,
            tags,
            created_at
          )
        `)
        .eq('share_token', shareToken)
        .single();

      if (error || !shareRecord) {
        return res.status(404).json({
          success: false,
          message: '分享链接不存在或已失效',
        });
      }

      // 检查是否过期
      if (new Date() > new Date(shareRecord.expires_at)) {
        return res.status(410).json({
          success: false,
          message: '分享链接已过期',
        });
      }

      // 更新访问次数
      await supabase
        .from('image_shares')
        .update({
          access_count: (shareRecord.access_count || 0) + 1,
          last_accessed_at: new Date().toISOString(),
        })
        .eq('id', shareRecord.id);

      res.json({
        success: true,
        data: {
          image: shareRecord.images,
          allowDownload: shareRecord.allow_download,
          expiresAt: shareRecord.expires_at,
        },
      });
    } catch (error) {
      console.error('访问分享图像错误:', error);
      res.status(500).json({
        success: false,
        message: '访问分享图像失败',
      });
    }
  },
);

/**
 * @route GET /api/images/shared/:shareToken/download
 * @desc 下载分享的图像
 * @access Public
 */
router.get('/shared/:shareToken/download',
  validationMiddleware.validateShareToken,
  async (req, res) => {
    try {
      const { shareToken } = req.params;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 查找分享记录
      const { data: shareRecord, error } = await supabase
        .from('image_shares')
        .select(`
          *,
          images (
            id,
            file_name,
            file_path,
            mime_type
          )
        `)
        .eq('share_token', shareToken)
        .single();

      if (error || !shareRecord) {
        return res.status(404).json({
          success: false,
          message: '分享链接不存在或已失效',
        });
      }

      // 检查是否过期
      if (new Date() > new Date(shareRecord.expires_at)) {
        return res.status(410).json({
          success: false,
          message: '分享链接已过期',
        });
      }

      // 检查是否允许下载
      if (!shareRecord.allow_download) {
        return res.status(403).json({
          success: false,
          message: '此分享不允许下载',
        });
      }

      // 从存储下载文件
      const { data: fileData, error: downloadError } = await supabase.storage
        .from('images')
        .download(shareRecord.images.file_path);

      if (downloadError) {
        console.error('下载文件错误:', downloadError);
        return res.status(500).json({
          success: false,
          message: '下载文件失败',
        });
      }

      // 更新下载次数
      await supabase
        .from('image_shares')
        .update({
          download_count: (shareRecord.download_count || 0) + 1,
        })
        .eq('id', shareRecord.id);

      // 设置响应头
      res.setHeader('Content-Type', shareRecord.images.mime_type);
      res.setHeader('Content-Disposition', `attachment; filename="${shareRecord.images.file_name}"`);

      // 将Blob转换为Buffer并发送
      const arrayBuffer = await fileData.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      res.send(buffer);
    } catch (error) {
      console.error('下载分享图像错误:', error);
      res.status(500).json({
        success: false,
        message: '下载分享图像失败',
      });
    }
  },
);

/**
 * @route GET /api/images/user/:userId/shares
 * @desc 获取用户的分享记录
 * @access Private
 */
router.get('/user/:userId/shares',
  authMiddleware.authenticate,
  validationMiddleware.validateUserShares,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const currentUserId = req.user.id;

      // 只能查看自己的分享记录
      if (userId !== currentUserId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      const {
        page = 1,
        limit = 20,
        status = 'all',
      } = req.query;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      let query = supabase
        .from('image_shares')
        .select(`
          *,
          images (
            id,
            file_name,
            description
          )
        `, { count: 'exact' })
        .eq('user_id', userId);

      // 根据状态过滤
      if (status === 'active') {
        query = query.gt('expires_at', new Date().toISOString());
      } else if (status === 'expired') {
        query = query.lt('expires_at', new Date().toISOString());
      }

      // 分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: shares, error, count } = await query;

      if (error) {
        console.error('获取分享记录错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取分享记录失败',
        });
      }

      res.json({
        success: true,
        data: shares,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取分享记录错误:', error);
      res.status(500).json({
        success: false,
        message: '获取分享记录失败',
      });
    }
  },
);

/**
 * @route DELETE /api/images/shares/:shareId
 * @desc 删除分享记录
 * @access Private
 */
router.delete('/shares/:shareId',
  authMiddleware.authenticate,
  validationMiddleware.validateShareId,
  async (req, res) => {
    try {
      const { shareId } = req.params;
      const userId = req.user.id;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 删除分享记录（只能删除自己的）
      const { error } = await supabase
        .from('image_shares')
        .delete()
        .eq('id', shareId)
        .eq('user_id', userId);

      if (error) {
        console.error('删除分享记录错误:', error);
        return res.status(500).json({
          success: false,
          message: '删除分享记录失败',
        });
      }

      res.json({
        success: true,
        message: '分享记录已删除',
      });
    } catch (error) {
      console.error('删除分享记录错误:', error);
      res.status(500).json({
        success: false,
        message: '删除分享记录失败',
      });
    }
  },
);

module.exports = router;
