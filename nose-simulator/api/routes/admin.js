/**
 * 管理员管理路由
 * 处理管理员相关的API端点
 */

const express = require('express');
const adminController = require('../controllers/adminController');
const { authMiddleware } = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimitMiddleware = require('../middleware/rateLimiter');

const router = express.Router();

// 所有管理员路由都需要认证和管理员权限
router.use(authMiddleware.authenticate);
router.use(authMiddleware.requireAdmin);

/**
 * @route GET /api/admin/dashboard
 * @desc 获取管理员仪表板数据
 * @access Private (Admin only)
 */
router.get('/dashboard',
  adminController.getDashboardData,
);

/**
 * @route GET /api/admin/users
 * @desc 获取用户列表
 * @access Private (Admin only)
 */
router.get('/users',
  validationMiddleware.validateAdminUserList,
  adminController.getUserList,
);

/**
 * @route GET /api/admin/users/:userId
 * @desc 获取用户详细信息
 * @access Private (Admin only)
 */
router.get('/users/:userId',
  validationMiddleware.validateUserId,
  adminController.getUserDetails,
);

/**
 * @route PUT /api/admin/users/:userId
 * @desc 更新用户信息
 * @access Private (Admin only)
 */
router.put('/users/:userId',
  validationMiddleware.validateUserId,
  validationMiddleware.validateAdminUpdateUser,
  adminController.updateUser,
);

/**
 * @route POST /api/admin/users/:userId/suspend
 * @desc 暂停用户账户
 * @access Private (Admin only)
 */
router.post('/users/:userId/suspend',
  validationMiddleware.validateUserId,
  validationMiddleware.validateSuspendUser,
  adminController.suspendUser,
);

/**
 * @route POST /api/admin/users/:userId/unsuspend
 * @desc 恢复用户账户
 * @access Private (Admin only)
 */
router.post('/users/:userId/unsuspend',
  validationMiddleware.validateUserId,
  adminController.unsuspendUser,
);

/**
 * @route DELETE /api/admin/users/:userId
 * @desc 删除用户账户（硬删除）
 * @access Private (Admin only)
 */
router.delete('/users/:userId',
  validationMiddleware.validateUserId,
  validationMiddleware.validateDeleteUser,
  adminController.deleteUser,
);

/**
 * @route GET /api/admin/simulations
 * @desc 获取模拟任务列表
 * @access Private (Admin only)
 */
router.get('/simulations',
  validationMiddleware.validateAdminSimulationList,
  adminController.getSimulationList,
);

/**
 * @route GET /api/admin/simulations/:simulationId
 * @desc 获取模拟任务详细信息
 * @access Private (Admin only)
 */
router.get('/simulations/:simulationId',
  validationMiddleware.validateSimulationId,
  adminController.getSimulationDetails,
);

/**
 * @route POST /api/admin/simulations/:simulationId/cancel
 * @desc 取消模拟任务
 * @access Private (Admin only)
 */
router.post('/simulations/:simulationId/cancel',
  validationMiddleware.validateSimulationId,
  adminController.cancelSimulation,
);

/**
 * @route DELETE /api/admin/simulations/:simulationId
 * @desc 删除模拟任务
 * @access Private (Admin only)
 */
router.delete('/simulations/:simulationId',
  validationMiddleware.validateSimulationId,
  adminController.deleteSimulation,
);

/**
 * @route GET /api/admin/images
 * @desc 获取图像列表
 * @access Private (Admin only)
 */
router.get('/images',
  validationMiddleware.validateAdminImageList,
  adminController.getImageList,
);

/**
 * @route GET /api/admin/images/:imageId
 * @desc 获取图像详细信息
 * @access Private (Admin only)
 */
router.get('/images/:imageId',
  validationMiddleware.validateImageId,
  adminController.getImageDetails,
);

/**
 * @route DELETE /api/admin/images/:imageId
 * @desc 删除图像
 * @access Private (Admin only)
 */
router.delete('/images/:imageId',
  validationMiddleware.validateImageId,
  adminController.deleteImage,
);

/**
 * @route GET /api/admin/subscriptions
 * @desc 获取订阅列表
 * @access Private (Admin only)
 */
router.get('/subscriptions',
  validationMiddleware.validateAdminSubscriptionList,
  adminController.getSubscriptionList,
);

/**
 * @route GET /api/admin/subscriptions/:subscriptionId
 * @desc 获取订阅详细信息
 * @access Private (Admin only)
 */
router.get('/subscriptions/:subscriptionId',
  validationMiddleware.validateSubscriptionId,
  adminController.getSubscriptionDetails,
);

/**
 * @route PUT /api/admin/subscriptions/:subscriptionId
 * @desc 更新订阅信息
 * @access Private (Admin only)
 */
router.put('/subscriptions/:subscriptionId',
  validationMiddleware.validateSubscriptionId,
  validationMiddleware.validateAdminUpdateSubscription,
  adminController.updateSubscription,
);

/**
 * @route POST /api/admin/subscriptions/:subscriptionId/cancel
 * @desc 取消订阅
 * @access Private (Admin only)
 */
router.post('/subscriptions/:subscriptionId/cancel',
  validationMiddleware.validateSubscriptionId,
  adminController.cancelSubscription,
);

/**
 * @route GET /api/admin/analytics
 * @desc 获取分析数据
 * @access Private (Admin only)
 */
router.get('/analytics',
  validationMiddleware.validateAnalyticsQuery,
  adminController.getAnalytics,
);

/**
 * @route GET /api/admin/analytics/users
 * @desc 获取用户分析数据
 * @access Private (Admin only)
 */
router.get('/analytics/users',
  validationMiddleware.validateUserAnalytics,
  adminController.getUserAnalytics,
);

/**
 * @route GET /api/admin/analytics/simulations
 * @desc 获取模拟分析数据
 * @access Private (Admin only)
 */
router.get('/analytics/simulations',
  validationMiddleware.validateSimulationAnalytics,
  adminController.getSimulationAnalytics,
);

/**
 * @route GET /api/admin/analytics/revenue
 * @desc 获取收入分析数据
 * @access Private (Admin only)
 */
router.get('/analytics/revenue',
  validationMiddleware.validateRevenueAnalytics,
  adminController.getRevenueAnalytics,
);

/**
 * @route GET /api/admin/logs
 * @desc 获取系统日志
 * @access Private (Admin only)
 */
router.get('/logs',
  validationMiddleware.validateLogQuery,
  adminController.getSystemLogs,
);

/**
 * @route GET /api/admin/logs/admin
 * @desc 获取管理员操作日志
 * @access Private (Admin only)
 */
router.get('/logs/admin',
  validationMiddleware.validateAdminLogQuery,
  adminController.getAdminLogs,
);

/**
 * @route GET /api/admin/logs/errors
 * @desc 获取错误日志
 * @access Private (Admin only)
 */
router.get('/logs/errors',
  validationMiddleware.validateErrorLogQuery,
  adminController.getErrorLogs,
);

/**
 * @route POST /api/admin/logs/clear
 * @desc 清理旧日志
 * @access Private (Admin only)
 */
router.post('/logs/clear',
  validationMiddleware.validateClearLogs,
  adminController.clearLogs,
);

/**
 * @route GET /api/admin/settings
 * @desc 获取系统设置
 * @access Private (Admin only)
 */
router.get('/settings',
  adminController.getSystemSettings,
);

/**
 * @route PUT /api/admin/settings
 * @desc 更新系统设置
 * @access Private (Admin only)
 */
router.put('/settings',
  validationMiddleware.validateSystemSettings,
  adminController.updateSystemSettings,
);

/**
 * @route GET /api/admin/settings/ai
 * @desc 获取AI设置
 * @access Private (Admin only)
 */
router.get('/settings/ai',
  adminController.getAISettings,
);

/**
 * @route PUT /api/admin/settings/ai
 * @desc 更新AI设置
 * @access Private (Admin only)
 */
router.put('/settings/ai',
  validationMiddleware.validateAISettings,
  adminController.updateAISettings,
);

/**
 * @route GET /api/admin/settings/storage
 * @desc 获取存储设置
 * @access Private (Admin only)
 */
router.get('/settings/storage',
  adminController.getStorageSettings,
);

/**
 * @route PUT /api/admin/settings/storage
 * @desc 更新存储设置
 * @access Private (Admin only)
 */
router.put('/settings/storage',
  validationMiddleware.validateStorageSettings,
  adminController.updateStorageSettings,
);

/**
 * @route POST /api/admin/maintenance/start
 * @desc 开始维护模式
 * @access Private (Admin only)
 */
router.post('/maintenance/start',
  validationMiddleware.validateMaintenanceMode,
  adminController.startMaintenanceMode,
);

/**
 * @route POST /api/admin/maintenance/stop
 * @desc 停止维护模式
 * @access Private (Admin only)
 */
router.post('/maintenance/stop',
  adminController.stopMaintenanceMode,
);

/**
 * @route GET /api/admin/maintenance/status
 * @desc 获取维护模式状态
 * @access Private (Admin only)
 */
router.get('/maintenance/status',
  adminController.getMaintenanceStatus,
);

/**
 * @route POST /api/admin/backup/create
 * @desc 创建数据备份
 * @access Private (Admin only)
 */
router.post('/backup/create',
  rateLimitMiddleware.adminBackupLimiter,
  validationMiddleware.validateCreateBackup,
  adminController.createBackup,
);

/**
 * @route GET /api/admin/backup/list
 * @desc 获取备份列表
 * @access Private (Admin only)
 */
router.get('/backup/list',
  validationMiddleware.validateBackupList,
  adminController.getBackupList,
);

/**
 * @route POST /api/admin/backup/:backupId/restore
 * @desc 恢复数据备份
 * @access Private (Admin only)
 */
router.post('/backup/:backupId/restore',
  rateLimitMiddleware.adminBackupLimiter,
  validationMiddleware.validateBackupId,
  validationMiddleware.validateRestoreBackup,
  adminController.restoreBackup,
);

/**
 * @route DELETE /api/admin/backup/:backupId
 * @desc 删除备份文件
 * @access Private (Admin only)
 */
router.delete('/backup/:backupId',
  validationMiddleware.validateBackupId,
  adminController.deleteBackup,
);

/**
 * @route GET /api/admin/health
 * @desc 获取系统健康状态
 * @access Private (Admin only)
 */
router.get('/health',
  adminController.getSystemHealth,
);

/**
 * @route GET /api/admin/health/database
 * @desc 获取数据库健康状态
 * @access Private (Admin only)
 */
router.get('/health/database',
  adminController.getDatabaseHealth,
);

/**
 * @route GET /api/admin/health/storage
 * @desc 获取存储健康状态
 * @access Private (Admin only)
 */
router.get('/health/storage',
  adminController.getStorageHealth,
);

/**
 * @route GET /api/admin/health/ai
 * @desc 获取AI服务健康状态
 * @access Private (Admin only)
 */
router.get('/health/ai',
  adminController.getAIHealth,
);

/**
 * @route POST /api/admin/cache/clear
 * @desc 清理缓存
 * @access Private (Admin only)
 */
router.post('/cache/clear',
  validationMiddleware.validateClearCache,
  adminController.clearCache,
);

/**
 * @route GET /api/admin/cache/stats
 * @desc 获取缓存统计
 * @access Private (Admin only)
 */
router.get('/cache/stats',
  adminController.getCacheStats,
);

/**
 * @route POST /api/admin/test/notification
 * @desc 发送测试通知
 * @access Private (Admin only)
 */
router.post('/test/notification',
  rateLimitMiddleware.adminNotificationLimiter,
  validationMiddleware.validateTestNotification,
  adminController.sendTestNotification,
);

/**
 * @route POST /api/admin/test/email
 * @desc 发送测试邮件
 * @access Private (Admin only)
 */
router.post('/test/email',
  rateLimitMiddleware.adminNotificationLimiter,
  validationMiddleware.validateTestEmail,
  adminController.sendTestEmail,
);

/**
 * @route POST /api/admin/test/ai
 * @desc 测试AI服务
 * @access Private (Admin only)
 */
router.post('/test/ai',
  rateLimitMiddleware.adminTestLimiter,
  validationMiddleware.validateTestAI,
  adminController.testAIService,
);

/**
 * @route GET /api/admin/export/users
 * @desc 导出用户数据
 * @access Private (Admin only)
 */
router.get('/export/users',
  rateLimitMiddleware.adminExportLimiter,
  validationMiddleware.validateExportUsers,
  adminController.exportUsers,
);

/**
 * @route GET /api/admin/export/simulations
 * @desc 导出模拟数据
 * @access Private (Admin only)
 */
router.get('/export/simulations',
  rateLimitMiddleware.adminExportLimiter,
  validationMiddleware.validateExportSimulations,
  adminController.exportSimulations,
);

/**
 * @route GET /api/admin/export/analytics
 * @desc 导出分析数据
 * @access Private (Admin only)
 */
router.get('/export/analytics',
  rateLimitMiddleware.adminExportLimiter,
  validationMiddleware.validateExportAnalytics,
  adminController.exportAnalytics,
);

/**
 * @route GET /api/admin/reports/daily
 * @desc 获取日报
 * @access Private (Admin only)
 */
router.get('/reports/daily',
  validationMiddleware.validateDailyReport,
  adminController.getDailyReport,
);

/**
 * @route GET /api/admin/reports/weekly
 * @desc 获取周报
 * @access Private (Admin only)
 */
router.get('/reports/weekly',
  validationMiddleware.validateWeeklyReport,
  adminController.getWeeklyReport,
);

/**
 * @route GET /api/admin/reports/monthly
 * @desc 获取月报
 * @access Private (Admin only)
 */
router.get('/reports/monthly',
  validationMiddleware.validateMonthlyReport,
  adminController.getMonthlyReport,
);

/**
 * @route POST /api/admin/reports/generate
 * @desc 生成自定义报告
 * @access Private (Admin only)
 */
router.post('/reports/generate',
  rateLimitMiddleware.adminReportLimiter,
  validationMiddleware.validateGenerateReport,
  adminController.generateCustomReport,
);

module.exports = router;
