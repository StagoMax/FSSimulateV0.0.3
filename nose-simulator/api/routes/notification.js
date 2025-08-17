/**
 * 推送通知路由
 * 定义推送通知相关的API端点
 */

const express = require('express');
const { body, query } = require('express-validator');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

// 所有通知路由都需要认证
router.use(authMiddleware);

/**
 * @route POST /api/notification/register-token
 * @desc 注册推送令牌
 * @access Private
 */
router.post('/register-token', [
  body('token')
    .notEmpty()
    .withMessage('推送令牌不能为空'),
  body('platform')
    .isIn(['android', 'ios'])
    .withMessage('平台必须是android或ios'),
  body('deviceId')
    .notEmpty()
    .withMessage('设备ID不能为空'),
  body('deviceInfo')
    .optional()
    .isObject()
    .withMessage('设备信息必须是对象格式'),
  body('deviceInfo.model')
    .optional()
    .isString()
    .withMessage('设备型号必须是字符串'),
  body('deviceInfo.osVersion')
    .optional()
    .isString()
    .withMessage('操作系统版本必须是字符串'),
  body('deviceInfo.appVersion')
    .optional()
    .isString()
    .withMessage('应用版本必须是字符串')
], notificationController.registerPushToken);

/**
 * @route DELETE /api/notification/unregister-token
 * @desc 注销推送令牌
 * @access Private
 */
router.delete('/unregister-token', [
  body('token')
    .notEmpty()
    .withMessage('推送令牌不能为空')
], notificationController.unregisterPushToken);

/**
 * @route GET /api/notification/tokens
 * @desc 获取用户推送令牌
 * @access Private
 */
router.get('/tokens', notificationController.getUserPushTokens);

/**
 * @route POST /api/notification/test
 * @desc 测试推送通知
 * @access Private
 */
router.post('/test', notificationController.testPushNotification);

// 管理员路由
/**
 * @route POST /api/notification/send
 * @desc 发送推送通知（管理员功能）
 * @access Admin
 */
router.post('/send', adminMiddleware, [
  body('userId')
    .isUUID()
    .withMessage('用户ID必须是有效的UUID'),
  body('title')
    .notEmpty()
    .isLength({ max: 100 })
    .withMessage('标题不能为空且不能超过100个字符'),
  body('body')
    .notEmpty()
    .isLength({ max: 500 })
    .withMessage('内容不能为空且不能超过500个字符'),
  body('data')
    .optional()
    .isObject()
    .withMessage('数据必须是对象格式'),
  body('type')
    .optional()
    .isIn([
      'welcome', 'simulation_completed', 'simulation_failed', 
      'subscription_upgraded', 'usage_warning', 'usage_limit_reached',
      'security_alert', 'system_maintenance', 'promotion', 'custom'
    ])
    .withMessage('通知类型无效')
], notificationController.sendPushNotification);

/**
 * @route POST /api/notification/send-typed
 * @desc 发送类型化通知（管理员功能）
 * @access Admin
 */
router.post('/send-typed', adminMiddleware, [
  body('userId')
    .isUUID()
    .withMessage('用户ID必须是有效的UUID'),
  body('type')
    .isIn([
      'welcome', 'simulation_completed', 'simulation_failed', 
      'subscription_upgraded', 'usage_warning', 'usage_limit_reached',
      'security_alert', 'system_maintenance', 'promotion'
    ])
    .withMessage('通知类型无效'),
  body('data')
    .optional()
    .isObject()
    .withMessage('数据必须是对象格式')
], notificationController.sendTypedNotification);

/**
 * @route POST /api/notification/send-batch
 * @desc 批量发送推送通知（管理员功能）
 * @access Admin
 */
router.post('/send-batch', adminMiddleware, [
  body('userIds')
    .isArray({ min: 1 })
    .withMessage('用户ID列表不能为空'),
  body('userIds.*')
    .isUUID()
    .withMessage('每个用户ID必须是有效的UUID'),
  body('title')
    .notEmpty()
    .isLength({ max: 100 })
    .withMessage('标题不能为空且不能超过100个字符'),
  body('body')
    .notEmpty()
    .isLength({ max: 500 })
    .withMessage('内容不能为空且不能超过500个字符'),
  body('data')
    .optional()
    .isObject()
    .withMessage('数据必须是对象格式'),
  body('type')
    .optional()
    .isIn([
      'welcome', 'simulation_completed', 'simulation_failed', 
      'subscription_upgraded', 'usage_warning', 'usage_limit_reached',
      'security_alert', 'system_maintenance', 'promotion', 'custom'
    ])
    .withMessage('通知类型无效')
], notificationController.sendBatchNotifications);

/**
 * @route GET /api/notification/stats
 * @desc 获取推送统计信息（管理员功能）
 * @access Admin
 */
router.get('/stats', adminMiddleware, notificationController.getPushStats);

/**
 * @route DELETE /api/notification/cleanup-tokens
 * @desc 清理无效令牌（管理员功能）
 * @access Admin
 */
router.delete('/cleanup-tokens', adminMiddleware, notificationController.cleanupInvalidTokens);

/**
 * @route GET /api/notification/service-status
 * @desc 获取服务状态（管理员功能）
 * @access Admin
 */
router.get('/service-status', adminMiddleware, notificationController.getServiceStatus);

module.exports = router;