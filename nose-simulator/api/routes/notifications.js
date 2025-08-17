/**
 * 通知管理路由
 * 处理推送通知相关的API端点
 */

const express = require('express');
const notificationController = require('../controllers/notificationController');
const { authMiddleware } = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimitMiddleware = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * @route POST /api/notifications/register-token
 * @desc 注册推送令牌
 * @access Private
 */
router.post('/register-token',
  authMiddleware.authenticate,
  rateLimitMiddleware.notificationLimiter,
  validationMiddleware.validateRegisterPushToken,
  notificationController.registerPushToken,
);

/**
 * @route DELETE /api/notifications/unregister-token
 * @desc 注销推送令牌
 * @access Private
 */
router.delete('/unregister-token',
  authMiddleware.authenticate,
  validationMiddleware.validateUnregisterPushToken,
  notificationController.unregisterPushToken,
);

/**
 * @route GET /api/notifications/tokens
 * @desc 获取用户推送令牌列表
 * @access Private
 */
router.get('/tokens',
  authMiddleware.authenticate,
  notificationController.getUserPushTokens,
);

/**
 * @route POST /api/notifications/send
 * @desc 发送通用通知（管理员权限）
 * @access Private (Admin only)
 */
router.post('/send',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  rateLimitMiddleware.adminNotificationLimiter,
  validationMiddleware.validateSendNotification,
  notificationController.sendNotification,
);

/**
 * @route POST /api/notifications/send-typed
 * @desc 发送类型化通知（管理员权限）
 * @access Private (Admin only)
 */
router.post('/send-typed',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  rateLimitMiddleware.adminNotificationLimiter,
  validationMiddleware.validateSendTypedNotification,
  notificationController.sendTypedNotification,
);

/**
 * @route POST /api/notifications/test
 * @desc 发送测试通知
 * @access Private
 */
router.post('/test',
  authMiddleware.authenticate,
  rateLimitMiddleware.notificationLimiter,
  notificationController.sendTestNotification,
);

/**
 * @route GET /api/notifications/stats
 * @desc 获取推送统计信息（管理员权限）
 * @access Private (Admin only)
 */
router.get('/stats',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  notificationController.getPushStats,
);

/**
 * @route POST /api/notifications/cleanup
 * @desc 清理无效令牌（管理员权限）
 * @access Private (Admin only)
 */
router.post('/cleanup',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  notificationController.cleanupInvalidTokens,
);

/**
 * @route GET /api/notifications/status
 * @desc 获取通知服务状态
 * @access Public
 */
router.get('/status',
  notificationController.getServiceStatus,
);

/**
 * @route GET /api/notifications/history
 * @desc 获取通知历史
 * @access Private
 */
router.get('/history',
  authMiddleware.authenticate,
  validationMiddleware.validateNotificationHistory,
  notificationController.getNotificationHistory,
);

/**
 * @route GET /api/notifications/settings
 * @desc 获取用户通知设置
 * @access Private
 */
router.get('/settings',
  authMiddleware.authenticate,
  notificationController.getNotificationSettings,
);

/**
 * @route PUT /api/notifications/settings
 * @desc 更新用户通知设置
 * @access Private
 */
router.put('/settings',
  authMiddleware.authenticate,
  validationMiddleware.validateUpdateNotificationSettings,
  notificationController.updateNotificationSettings,
);

/**
 * @route POST /api/notifications/broadcast
 * @desc 广播通知给所有用户（管理员权限）
 * @access Private (Admin only)
 */
router.post('/broadcast',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  rateLimitMiddleware.adminNotificationLimiter,
  validationMiddleware.validateBroadcastNotification,
  async (req, res) => {
    try {
      const {
        title,
        body,
        data = {},
        targetAudience = 'all',
        scheduleAt = null,
      } = req.body;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 获取目标用户
      let userQuery = supabase.from('users').select('id');

      switch (targetAudience) {
        case 'subscribers':
          userQuery = userQuery.eq('subscription_status', 'active');
          break;
        case 'free_users':
          userQuery = userQuery.eq('subscription_status', 'free');
          break;
        case 'new_users':
          const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
          userQuery = userQuery.gte('created_at', sevenDaysAgo);
          break;
        case 'all':
        default:
          // 不添加额外过滤条件
          break;
      }

      const { data: users, error: userError } = await userQuery;

      if (userError) {
        console.error('获取用户列表错误:', userError);
        return res.status(500).json({
          success: false,
          message: '获取用户列表失败',
        });
      }

      const userIds = users.map(user => user.id);

      if (userIds.length === 0) {
        return res.json({
          success: true,
          message: '没有找到目标用户',
          data: { targetCount: 0 },
        });
      }

      // 如果设置了定时发送
      if (scheduleAt) {
        const scheduleTime = new Date(scheduleAt);
        if (scheduleTime <= new Date()) {
          return res.status(400).json({
            success: false,
            message: '定时发送时间必须是未来时间',
          });
        }

        // 保存定时任务
        const { data: scheduledNotification, error: scheduleError } = await supabase
          .from('scheduled_notifications')
          .insert({
            admin_id: req.user.id,
            title,
            body,
            data,
            target_audience: targetAudience,
            target_user_ids: userIds,
            scheduled_at: scheduleTime.toISOString(),
            status: 'scheduled',
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (scheduleError) {
          console.error('创建定时通知错误:', scheduleError);
          return res.status(500).json({
            success: false,
            message: '创建定时通知失败',
          });
        }

        return res.json({
          success: true,
          message: '定时通知已创建',
          data: {
            scheduledNotificationId: scheduledNotification.id,
            targetCount: userIds.length,
            scheduledAt: scheduleTime.toISOString(),
          },
        });
      }

      // 立即发送广播通知
      const notificationService = require('../services/notificationService');
      const result = await notificationService.sendBulkNotification(
        userIds,
        {
          title,
          body,
          data: {
            type: 'broadcast',
            ...data,
          },
        },
      );

      // 记录广播历史
      await supabase
        .from('notification_broadcasts')
        .insert({
          admin_id: req.user.id,
          title,
          body,
          data,
          target_audience: targetAudience,
          target_count: userIds.length,
          success_count: result.successCount,
          failure_count: result.failureCount,
          created_at: new Date().toISOString(),
        });

      res.json({
        success: true,
        message: '广播通知发送完成',
        data: {
          targetCount: userIds.length,
          successCount: result.successCount,
          failureCount: result.failureCount,
        },
      });
    } catch (error) {
      console.error('广播通知错误:', error);
      res.status(500).json({
        success: false,
        message: '广播通知发送失败',
      });
    }
  },
);

/**
 * @route GET /api/notifications/broadcasts
 * @desc 获取广播通知历史（管理员权限）
 * @access Private (Admin only)
 */
router.get('/broadcasts',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  validationMiddleware.validateBroadcastHistory,
  async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        startDate = null,
        endDate = null,
      } = req.query;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      let query = supabase
        .from('notification_broadcasts')
        .select(`
          *,
          users!admin_id (
            full_name,
            email
          )
        `, { count: 'exact' });

      // 日期过滤
      if (startDate) {
        query = query.gte('created_at', startDate);
      }
      if (endDate) {
        query = query.lte('created_at', endDate);
      }

      // 分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: broadcasts, error, count } = await query;

      if (error) {
        console.error('获取广播历史错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取广播历史失败',
        });
      }

      res.json({
        success: true,
        data: broadcasts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取广播历史错误:', error);
      res.status(500).json({
        success: false,
        message: '获取广播历史失败',
      });
    }
  },
);

/**
 * @route GET /api/notifications/scheduled
 * @desc 获取定时通知列表（管理员权限）
 * @access Private (Admin only)
 */
router.get('/scheduled',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  validationMiddleware.validateScheduledNotifications,
  async (req, res) => {
    try {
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
        .from('scheduled_notifications')
        .select(`
          *,
          users!admin_id (
            full_name,
            email
          )
        `, { count: 'exact' });

      // 状态过滤
      if (status !== 'all') {
        query = query.eq('status', status);
      }

      // 分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order('scheduled_at', { ascending: true })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: scheduled, error, count } = await query;

      if (error) {
        console.error('获取定时通知错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取定时通知失败',
        });
      }

      res.json({
        success: true,
        data: scheduled,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取定时通知错误:', error);
      res.status(500).json({
        success: false,
        message: '获取定时通知失败',
      });
    }
  },
);

/**
 * @route DELETE /api/notifications/scheduled/:notificationId
 * @desc 取消定时通知（管理员权限）
 * @access Private (Admin only)
 */
router.delete('/scheduled/:notificationId',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  validationMiddleware.validateScheduledNotificationId,
  async (req, res) => {
    try {
      const { notificationId } = req.params;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 检查通知是否存在且可以取消
      const { data: notification, error: fetchError } = await supabase
        .from('scheduled_notifications')
        .select('*')
        .eq('id', notificationId)
        .single();

      if (fetchError || !notification) {
        return res.status(404).json({
          success: false,
          message: '定时通知不存在',
        });
      }

      if (notification.status !== 'scheduled') {
        return res.status(400).json({
          success: false,
          message: '只能取消待发送的定时通知',
        });
      }

      // 更新状态为已取消
      const { error: updateError } = await supabase
        .from('scheduled_notifications')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancelled_by: req.user.id,
        })
        .eq('id', notificationId);

      if (updateError) {
        console.error('取消定时通知错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '取消定时通知失败',
        });
      }

      res.json({
        success: true,
        message: '定时通知已取消',
      });
    } catch (error) {
      console.error('取消定时通知错误:', error);
      res.status(500).json({
        success: false,
        message: '取消定时通知失败',
      });
    }
  },
);

/**
 * @route POST /api/notifications/mark-read
 * @desc 标记通知为已读
 * @access Private
 */
router.post('/mark-read',
  authMiddleware.authenticate,
  validationMiddleware.validateMarkNotificationRead,
  async (req, res) => {
    try {
      const { notificationIds } = req.body;
      const userId = req.user.id;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 批量标记为已读
      const { error } = await supabase
        .from('user_notifications')
        .update({
          read_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .in('notification_id', notificationIds)
        .is('read_at', null);

      if (error) {
        console.error('标记通知已读错误:', error);
        return res.status(500).json({
          success: false,
          message: '标记通知已读失败',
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
      });
    }
  },
);

/**
 * @route GET /api/notifications/unread-count
 * @desc 获取未读通知数量
 * @access Private
 */
router.get('/unread-count',
  authMiddleware.authenticate,
  async (req, res) => {
    try {
      const userId = req.user.id;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { count, error } = await supabase
        .from('user_notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .is('read_at', null);

      if (error) {
        console.error('获取未读通知数量错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取未读通知数量失败',
        });
      }

      res.json({
        success: true,
        data: { unreadCount: count || 0 },
      });
    } catch (error) {
      console.error('获取未读通知数量错误:', error);
      res.status(500).json({
        success: false,
        message: '获取未读通知数量失败',
      });
    }
  },
);

module.exports = router;
