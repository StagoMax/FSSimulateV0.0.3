/**
 * 模拟路由
 * 定义鼻整形模拟相关的API端点
 */

const express = require('express');
const { body, query, param } = require('express-validator');
const router = express.Router();
const simulationController = require('../controllers/simulationController');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

// 所有模拟路由都需要认证
router.use(authMiddleware);

/**
 * @route POST /api/simulation
 * @desc 创建新的模拟任务
 * @access Private
 */
router.post('/', [
  body('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  body('type')
    .isIn(['rhinoplasty', 'nose_reduction', 'nose_augmentation', 'nose_refinement'])
    .withMessage('模拟类型必须是rhinoplasty、nose_reduction、nose_augmentation或nose_refinement'),
  body('parameters')
    .optional()
    .isObject()
    .withMessage('参数必须是对象格式'),
  body('parameters.noseShape')
    .optional()
    .isIn(['natural', 'straight', 'curved', 'button', 'roman'])
    .withMessage('鼻型必须是natural、straight、curved、button或roman'),
  body('parameters.intensity')
    .optional()
    .isFloat({ min: 0.1, max: 1.0 })
    .withMessage('强度必须在0.1-1.0之间'),
  body('parameters.style')
    .optional()
    .isIn(['subtle', 'moderate', 'dramatic'])
    .withMessage('风格必须是subtle、moderate或dramatic'),
  body('parameters.qualityLevel')
    .optional()
    .isIn(['standard', 'high', 'ultra'])
    .withMessage('质量等级必须是standard、high或ultra'),
  body('parameters.adjustmentAreas')
    .optional()
    .isArray()
    .withMessage('调整区域必须是数组格式'),
  body('parameters.adjustmentAreas.*')
    .optional()
    .isIn(['bridge', 'tip', 'nostrils', 'overall'])
    .withMessage('调整区域必须是bridge、tip、nostrils或overall'),
], simulationController.createSimulation);

/**
 * @route GET /api/simulation/:id
 * @desc 获取单个模拟的详细信息
 * @access Private
 */
router.get('/:id', [
  param('id')
    .isUUID()
    .withMessage('模拟ID必须是有效的UUID'),
], simulationController.getSimulation);

/**
 * @route GET /api/simulation
 * @desc 获取用户模拟历史列表
 * @access Private
 */
router.get('/', [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('每页数量必须在1-100之间'),
  query('status')
    .optional()
    .isIn(['pending', 'processing', 'completed', 'failed', 'cancelled'])
    .withMessage('状态必须是pending、processing、completed、failed或cancelled'),
  query('type')
    .optional()
    .isIn(['rhinoplasty', 'nose_reduction', 'nose_augmentation', 'nose_refinement'])
    .withMessage('类型必须是rhinoplasty、nose_reduction、nose_augmentation或nose_refinement'),
  query('sortBy')
    .optional()
    .isIn(['created_at', 'updated_at', 'type', 'status'])
    .withMessage('排序字段必须是created_at、updated_at、type或status'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('排序方向必须是asc或desc'),
], simulationController.getUserSimulations);

/**
 * @route DELETE /api/simulation/:id
 * @desc 删除模拟记录
 * @access Private
 */
router.delete('/:id', [
  param('id')
    .isUUID()
    .withMessage('模拟ID必须是有效的UUID'),
], simulationController.deleteSimulation);

/**
 * @route PUT /api/simulation/:id/cancel
 * @desc 取消模拟任务
 * @access Private
 */
router.put('/:id/cancel', [
  param('id')
    .isUUID()
    .withMessage('模拟ID必须是有效的UUID'),
], simulationController.cancelSimulation);

/**
 * @route GET /api/simulation/stats
 * @desc 获取用户模拟统计信息
 * @access Private
 */
router.get('/stats', simulationController.getSimulationStats);

/**
 * @route GET /api/simulation/statuses
 * @desc 获取模拟状态列表
 * @access Private
 */
router.get('/statuses', simulationController.getSimulationStatuses);

/**
 * @route GET /api/simulation/types
 * @desc 获取模拟类型列表
 * @access Private
 */
router.get('/types', simulationController.getSimulationTypes);

/**
 * @route GET /api/simulation/default-parameters
 * @desc 获取默认模拟参数
 * @access Private
 */
router.get('/default-parameters', simulationController.getDefaultParameters);

/**
 * @route DELETE /api/simulation/batch
 * @desc 批量删除模拟记录
 * @access Private
 */
router.delete('/batch', [
  body('simulationIds')
    .isArray({ min: 1 })
    .withMessage('模拟ID列表不能为空'),
  body('simulationIds.*')
    .isUUID()
    .withMessage('每个模拟ID必须是有效的UUID'),
], simulationController.batchDeleteSimulations);

module.exports = router;
