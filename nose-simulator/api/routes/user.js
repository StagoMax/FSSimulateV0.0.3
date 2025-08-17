/**
 * 用户路由
 * 定义用户管理相关的API端点
 */

const express = require('express');
const { body, query } = require('express-validator');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');

// 所有用户路由都需要认证
router.use(authMiddleware);

/**
 * @route GET /api/user/profile
 * @desc 获取用户资料
 * @access Private
 */
router.get('/profile', userController.getProfile);

/**
 * @route PUT /api/user/profile
 * @desc 更新用户资料
 * @access Private
 */
router.put('/profile', [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('姓名长度必须在2-50个字符之间'),
  body('phone')
    .optional()
    .isMobilePhone('zh-CN')
    .withMessage('请输入有效的手机号码'),
  body('birthday')
    .optional()
    .isISO8601()
    .withMessage('请输入有效的生日日期'),
  body('gender')
    .optional()
    .isIn(['male', 'female', 'other'])
    .withMessage('性别必须是male、female或other'),
  body('location')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('位置信息不能超过100个字符'),
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('个人简介不能超过500个字符'),
  body('preferences')
    .optional()
    .isObject()
    .withMessage('偏好设置必须是对象格式'),
], userController.updateProfile);

/**
 * @route PUT /api/user/password
 * @desc 修改用户密码
 * @access Private
 */
router.put('/password', [
  body('currentPassword')
    .notEmpty()
    .withMessage('当前密码不能为空'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('新密码长度至少为8位')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('新密码必须包含大小写字母、数字和特殊字符'),
], userController.changePassword);

/**
 * @route GET /api/user/stats
 * @desc 获取用户统计信息
 * @access Private
 */
router.get('/stats', userController.getStats);

/**
 * @route GET /api/user/subscription
 * @desc 获取订阅信息
 * @access Private
 */
router.get('/subscription', userController.getSubscription);

/**
 * @route POST /api/user/subscription/upgrade
 * @desc 升级订阅
 * @access Private
 */
router.post('/subscription/upgrade', [
  body('plan')
    .isIn(['free', 'premium', 'pro'])
    .withMessage('订阅计划必须是free、premium或pro'),
  body('duration')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('订阅时长必须在1-12个月之间'),
], userController.upgradeSubscription);

/**
 * @route GET /api/user/permission
 * @desc 检查用户权限
 * @access Private
 */
router.get('/permission', [
  query('feature')
    .optional()
    .isString()
    .withMessage('功能名称必须是字符串'),
], userController.checkPermission);

/**
 * @route DELETE /api/user/account
 * @desc 删除用户账户
 * @access Private
 */
router.delete('/account', [
  body('password')
    .notEmpty()
    .withMessage('密码不能为空'),
  body('deleteType')
    .optional()
    .isIn(['soft', 'hard'])
    .withMessage('删除类型必须是soft或hard'),
], userController.deleteAccount);

/**
 * @route GET /api/user/subscription-plans
 * @desc 获取订阅计划列表
 * @access Private
 */
router.get('/subscription-plans', userController.getSubscriptionPlans);

/**
 * @route GET /api/user/statuses
 * @desc 获取用户状态列表
 * @access Private
 */
router.get('/statuses', userController.getUserStatuses);

// 管理员路由
/**
 * @route POST /api/user/reset-monthly-usage
 * @desc 重置月度使用量（管理员功能）
 * @access Admin
 */
router.post('/reset-monthly-usage', adminMiddleware, [
  body('userId')
    .optional()
    .isUUID()
    .withMessage('用户ID必须是有效的UUID'),
], userController.resetMonthlyUsage);

module.exports = router;
