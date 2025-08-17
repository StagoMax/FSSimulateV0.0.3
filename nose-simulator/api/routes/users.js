/**
 * 用户管理路由模块
 * 处理用户信息、资料更新、订阅管理等相关API
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticateToken, requirePlan } = require('../middleware/auth');
const {
  validateProfileUpdate,
  validateSubscriptionUpgrade,
  validateNotificationPreferences,
  validatePagination,
} = require('../middleware/validation');
const DatabaseService = require('../services/databaseService');
const SubscriptionService = require('../services/subscriptionService');
const NotificationService = require('../services/notificationService');

const router = express.Router();

// 用户操作速率限制
const userActionLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 50, // 每15分钟最多50次请求
  message: {
    success: false,
    message: '用户操作过于频繁，请稍后再试',
    code: 'RATE_LIMIT_EXCEEDED',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// 订阅操作速率限制
const subscriptionLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 5, // 每小时最多5次订阅操作
  message: {
    success: false,
    message: '订阅操作过于频繁，请稍后再试',
    code: 'SUBSCRIPTION_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 获取当前用户信息
 * GET /api/users/profile
 */
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await DatabaseService.users.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在',
        code: 'USER_NOT_FOUND',
      });
    }

    // 获取用户订阅信息
    const subscription = await SubscriptionService.getUserSubscription(user.id);

    // 获取用户使用情况
    const usage = await SubscriptionService.getUserUsage(user.id);

    // 移除敏感信息
    const { password_hash, ...userProfile } = user;

    res.json({
      success: true,
      data: {
        user: userProfile,
        subscription,
        usage,
      },
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用户信息失败',
      code: 'GET_PROFILE_FAILED',
    });
  }
});

/**
 * 更新用户资料
 * PUT /api/users/profile
 */
router.put('/profile',
  authenticateToken,
  userActionLimit,
  validateProfileUpdate,
  async (req, res) => {
    try {
      const { name, avatar, preferences } = req.body;

      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (avatar !== undefined) updateData.avatar = avatar;
      if (preferences !== undefined) updateData.preferences = preferences;

      updateData.updated_at = new Date().toISOString();

      const updatedUser = await DatabaseService.users.update(req.user.id, updateData);

      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: '用户不存在',
          code: 'USER_NOT_FOUND',
        });
      }

      // 移除敏感信息
      const { password_hash, ...userProfile } = updatedUser;

      res.json({
        success: true,
        message: '用户资料更新成功',
        data: userProfile,
      });
    } catch (error) {
      console.error('更新用户资料错误:', error);
      res.status(500).json({
        success: false,
        message: '更新用户资料失败',
        code: 'UPDATE_PROFILE_FAILED',
      });
    }
  },
);

/**
 * 获取用户订阅信息
 * GET /api/users/subscription
 */
router.get('/subscription', authenticateToken, async (req, res) => {
  try {
    const subscription = await SubscriptionService.getUserSubscription(req.user.id);
    const usage = await SubscriptionService.getUserUsage(req.user.id);
    const plans = await SubscriptionService.getAllPlans();

    res.json({
      success: true,
      data: {
        current: subscription,
        usage,
        availablePlans: plans,
      },
    });
  } catch (error) {
    console.error('获取订阅信息错误:', error);
    res.status(500).json({
      success: false,
      message: '获取订阅信息失败',
      code: 'GET_SUBSCRIPTION_FAILED',
    });
  }
});

/**
 * 升级订阅
 * POST /api/users/subscription/upgrade
 */
router.post('/subscription/upgrade',
  authenticateToken,
  subscriptionLimit,
  validateSubscriptionUpgrade,
  async (req, res) => {
    try {
      const { plan, paymentMethod } = req.body;

      const result = await SubscriptionService.upgradeSubscription(
        req.user.id,
        plan,
        paymentMethod,
      );

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }

      // 发送订阅升级通知
      await NotificationService.sendNotification(
        req.user.id,
        'subscription_upgrade',
        {
          plan,
          expiresAt: result.data.expiresAt,
        },
      );

      res.json({
        success: true,
        message: '订阅升级成功',
        data: result.data,
      });
    } catch (error) {
      console.error('订阅升级错误:', error);
      res.status(500).json({
        success: false,
        message: '订阅升级失败',
        code: 'SUBSCRIPTION_UPGRADE_FAILED',
      });
    }
  },
);

/**
 * 取消订阅
 * POST /api/users/subscription/cancel
 */
router.post('/subscription/cancel',
  authenticateToken,
  subscriptionLimit,
  async (req, res) => {
    try {
      const result = await SubscriptionService.cancelSubscription(req.user.id);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }

      res.json({
        success: true,
        message: '订阅取消成功',
        data: result.data,
      });
    } catch (error) {
      console.error('取消订阅错误:', error);
      res.status(500).json({
        success: false,
        message: '取消订阅失败',
        code: 'SUBSCRIPTION_CANCEL_FAILED',
      });
    }
  },
);

/**
 * 获取用户通知列表
 * GET /api/users/notifications
 */
router.get('/notifications',
  authenticateToken,
  validatePagination,
  async (req, res) => {
    try {
      const { page = 1, limit = 20, unreadOnly } = req.query;

      const notifications = await NotificationService.getUserNotifications(
        req.user.id,
        {
          page: parseInt(page),
          limit: parseInt(limit),
          unreadOnly: unreadOnly === 'true',
        },
      );

      res.json({
        success: true,
        data: notifications,
      });
    } catch (error) {
      console.error('获取通知列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取通知列表失败',
        code: 'GET_NOTIFICATIONS_FAILED',
      });
    }
  },
);

/**
 * 标记通知为已读
 * PUT /api/users/notifications/:id/read
 */
router.put('/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await NotificationService.markAsRead(req.user.id, id);

    if (!result.success) {
      return res.status(404).json({
        success: false,
        message: result.message,
        code: result.code,
      });
    }

    res.json({
      success: true,
      message: '通知已标记为已读',
    });
  } catch (error) {
    console.error('标记通知已读错误:', error);
    res.status(500).json({
      success: false,
      message: '标记通知已读失败',
      code: 'MARK_NOTIFICATION_READ_FAILED',
    });
  }
});

/**
 * 批量标记通知为已读
 * PUT /api/users/notifications/read-all
 */
router.put('/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    const result = await NotificationService.markAllAsRead(req.user.id);

    res.json({
      success: true,
      message: `已标记 ${result.count} 条通知为已读`,
    });
  } catch (error) {
    console.error('批量标记通知已读错误:', error);
    res.status(500).json({
      success: false,
      message: '批量标记通知已读失败',
      code: 'MARK_ALL_NOTIFICATIONS_READ_FAILED',
    });
  }
});

/**
 * 获取通知偏好设置
 * GET /api/users/notification-preferences
 */
router.get('/notification-preferences', authenticateToken, async (req, res) => {
  try {
    const preferences = await NotificationService.getUserPreferences(req.user.id);

    res.json({
      success: true,
      data: preferences,
    });
  } catch (error) {
    console.error('获取通知偏好错误:', error);
    res.status(500).json({
      success: false,
      message: '获取通知偏好失败',
      code: 'GET_NOTIFICATION_PREFERENCES_FAILED',
    });
  }
});

/**
 * 更新通知偏好设置
 * PUT /api/users/notification-preferences
 */
router.put('/notification-preferences',
  authenticateToken,
  userActionLimit,
  validateNotificationPreferences,
  async (req, res) => {
    try {
      const preferences = req.body;

      const result = await NotificationService.updateUserPreferences(
        req.user.id,
        preferences,
      );

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }

      res.json({
        success: true,
        message: '通知偏好更新成功',
        data: result.data,
      });
    } catch (error) {
      console.error('更新通知偏好错误:', error);
      res.status(500).json({
        success: false,
        message: '更新通知偏好失败',
        code: 'UPDATE_NOTIFICATION_PREFERENCES_FAILED',
      });
    }
  },
);

/**
 * 获取用户使用统计
 * GET /api/users/stats
 */
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const usage = await SubscriptionService.getUserUsage(req.user.id);
    const subscription = await SubscriptionService.getUserSubscription(req.user.id);

    // 获取用户模拟历史统计
    const simulationStats = await DatabaseService.simulations.getUserStats(req.user.id);

    res.json({
      success: true,
      data: {
        usage,
        subscription: {
          plan: subscription.plan,
          status: subscription.status,
          expiresAt: subscription.expiresAt,
        },
        simulations: simulationStats,
      },
    });
  } catch (error) {
    console.error('获取用户统计错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用户统计失败',
      code: 'GET_USER_STATS_FAILED',
    });
  }
});

/**
 * 删除用户账户
 * DELETE /api/users/account
 */
router.delete('/account',
  authenticateToken,
  subscriptionLimit,
  async (req, res) => {
    try {
      // 这里应该实现完整的账户删除逻辑
      // 包括删除用户数据、图像、模拟记录等

      // 取消订阅
      await SubscriptionService.cancelSubscription(req.user.id);

      // 删除用户相关数据
      await DatabaseService.users.delete(req.user.id);

      res.json({
        success: true,
        message: '账户删除成功',
      });
    } catch (error) {
      console.error('删除账户错误:', error);
      res.status(500).json({
        success: false,
        message: '删除账户失败',
        code: 'DELETE_ACCOUNT_FAILED',
      });
    }
  },
);

module.exports = router;
