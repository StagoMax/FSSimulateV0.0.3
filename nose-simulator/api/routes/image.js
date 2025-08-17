/**
 * 图像路由
 * 定义图像管理相关的API端点
 */

const express = require('express');
const { body, query, param } = require('express-validator');
const router = express.Router();
const { imageController, uploadSingle, uploadMultiple } = require('../controllers/imageController');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

// 所有图像路由都需要认证
router.use(authMiddleware);

/**
 * @route POST /api/image/upload
 * @desc 上传单个图像
 * @access Private
 */
router.post('/upload', uploadSingle, [
  body('bucket')
    .optional()
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  body('metadata')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        try {
          JSON.parse(value);
          return true;
        } catch (error) {
          throw new Error('元数据必须是有效的JSON字符串');
        }
      }
      return typeof value === 'object';
    })
    .withMessage('元数据必须是对象或JSON字符串')
], imageController.uploadImage);

/**
 * @route POST /api/image/upload/multiple
 * @desc 批量上传图像
 * @access Private
 */
router.post('/upload/multiple', uploadMultiple, [
  body('bucket')
    .optional()
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  body('metadata')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        try {
          JSON.parse(value);
          return true;
        } catch (error) {
          throw new Error('元数据必须是有效的JSON字符串');
        }
      }
      return typeof value === 'object';
    })
    .withMessage('元数据必须是对象或JSON字符串')
], imageController.uploadMultipleImages);

/**
 * @route GET /api/image/download/:bucket/:filePath(*)
 * @desc 下载图像
 * @access Private
 */
router.get('/download/:bucket/:filePath(*)', [
  param('bucket')
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  param('filePath')
    .notEmpty()
    .withMessage('文件路径不能为空'),
  query('size')
    .optional()
    .isIn(['thumbnail', 'small', 'medium', 'large', 'original'])
    .withMessage('图像尺寸必须是thumbnail、small、medium、large或original')
], imageController.downloadImage);

/**
 * @route GET /api/image/info/:bucket/:filePath(*)
 * @desc 获取图像信息
 * @access Private
 */
router.get('/info/:bucket/:filePath(*)', [
  param('bucket')
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  param('filePath')
    .notEmpty()
    .withMessage('文件路径不能为空')
], imageController.getImageInfo);

/**
 * @route DELETE /api/image/:bucket/:filePath(*)
 * @desc 删除图像
 * @access Private
 */
router.delete('/:bucket/:filePath(*)', [
  param('bucket')
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  param('filePath')
    .notEmpty()
    .withMessage('文件路径不能为空')
], imageController.deleteImage);

/**
 * @route DELETE /api/image/batch
 * @desc 批量删除图像
 * @access Private
 */
router.delete('/batch', [
  body('files')
    .isArray({ min: 1 })
    .withMessage('文件列表不能为空'),
  body('files.*.bucket')
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  body('files.*.filePath')
    .notEmpty()
    .withMessage('文件路径不能为空')
], imageController.deleteMultipleImages);

/**
 * @route GET /api/image/list
 * @desc 获取用户图像列表
 * @access Private
 */
router.get('/list', [
  query('bucket')
    .optional()
    .isIn(['user-images', 'simulation-results', 'temp-images'])
    .withMessage('存储桶必须是user-images、simulation-results或temp-images'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('每页数量必须在1-100之间'),
  query('sortBy')
    .optional()
    .isIn(['created_at', 'updated_at', 'size', 'name'])
    .withMessage('排序字段必须是created_at、updated_at、size或name'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('排序方向必须是asc或desc')
], imageController.getUserImages);

/**
 * @route GET /api/image/stats
 * @desc 获取存储统计信息
 * @access Private
 */
router.get('/stats', imageController.getStorageStats);

// 管理员路由
/**
 * @route DELETE /api/image/cleanup/temp
 * @desc 清理临时文件（管理员功能）
 * @access Admin
 */
router.delete('/cleanup/temp', adminMiddleware, [
  query('olderThan')
    .optional()
    .isInt({ min: 1, max: 168 })
    .withMessage('时间范围必须在1-168小时之间')
], imageController.cleanupTempFiles);

module.exports = router;