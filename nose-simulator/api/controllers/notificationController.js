/**
 * 通知管理控制器
 * 处理推送通知相关的API端点
 */

const notificationService = require('../services/notificationService');

/**
 * 通知控制器类
 */
class NotificationController {
  /**
   * 注册推送令牌
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async registerPushToken(req, res) {
    try {
      const userId = req.user.id;
      const { token, deviceType, deviceId } = req.body;

      // 验证必填字段
      if (!token) {
        return res.status(400).json({
          success: false,
          message: '推送令牌为必填项',
        });
      }

      // 验证设备类型
      const validDeviceTypes = ['ios', 'android', 'web'];
      if (deviceType && !validDeviceTypes.includes(deviceType)) {
        return res.status(400).json({
          success: false,
          message: '无效的设备类型',
        });
      }

      // 注册推送令牌
      const result = await notificationService.registerPushToken(
        userId,
        token,
        deviceType,
        deviceId,
      );

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '注册推送令牌失败',
        });
      }

      res.status(201).json({
        success: true,
        message: '推送令牌注册成功',
        data: result.data,
      });
    } catch (error) {
      console.error('注册推送令牌错误:', error);
      res.status(500).json({
        success: false,
        message: '注册推送令牌失败',
      });
    }
  }

  /**
   * 注销推送令牌
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async unregisterPushToken(req, res) {
    try {
      const userId = req.user.id;
      const { token } = req.body;

      // 验证必填字段
      if (!token) {
        return res.status(400).json({
          success: false,
          message: '推送令牌为必填项',
        });
      }

      // 注销推送令牌
      const result = await notificationService.unregisterPushToken(userId, token);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '注销推送令牌失败',
        });
      }

      res.json({
        success: true,
        message: '推送令牌注销成功',
      });
    } catch (error) {
      console.error('注销推送令牌错误:', error);
      res.status(500).json({
        success: false,
        message: '注销推送令牌失败',
      });
    }
  }

  /**
   * 获取用户推送令牌列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserPushTokens(req, res) {
    try {
      const userId = req.user.id;

      // 获取用户推送令牌
      const tokens = await notificationService.getUserPushTokens(userId);

      res.json({
        success: true,
        data: tokens,
      });
    } catch (error) {
      console.error('获取用户推送令牌错误:', error);
      res.status(500).json({
        success: false,
        message: '获取推送令牌失败',
      });
    }
  }

  /**
   * 发送通知
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async sendNotification(req, res) {
    try {
      const {
        userIds,
        title,
        body,
        data = {},
        imageUrl,
        actionUrl,
      } = req.body;

      // 验证必填字段
      if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: '用户ID列表为必填项',
        });
      }

      if (!title || !body) {
        return res.status(400).json({
          success: false,
          message: '通知标题和内容为必填项',
        });
      }

      // 检查权限（仅管理员可发送通知）
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      // 构建通知数据
      const notificationData = {
        ...data,
        actionUrl,
      };

      // 批量发送通知
      const results = await notificationService.sendBatchNotifications(
        userIds,
        title,
        body,
        notificationData,
        imageUrl,
      );

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.length - successCount;

      res.json({
        success: true,
        message: `通知发送完成：成功 ${successCount} 个，失败 ${failedCount} 个`,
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
      console.error('发送通知错误:', error);
      res.status(500).json({
        success: false,
        message: '发送通知失败',
      });
    }
  }

  /**
   * 发送类型化通知
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async sendTypedNotification(req, res) {
    try {
      const {
        userIds,
        type,
        data = {},
      } = req.body;

      // 验证必填字段
      if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: '用户ID列表为必填项',
        });
      }

      if (!type) {
        return res.status(400).json({
          success: false,
          message: '通知类型为必填项',
        });
      }

      // 检查权限（仅管理员可发送通知）
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      // 验证通知类型
      const serviceStatus = await notificationService.getServiceStatus();
      const validTypes = serviceStatus.supportedNotificationTypes;

      if (!validTypes.includes(type)) {
        return res.status(400).json({
          success: false,
          message: '无效的通知类型',
        });
      }

      // 批量发送类型化通知
      const results = [];

      for (const userId of userIds) {
        try {
          const result = await notificationService.sendTypedNotification(
            userId,
            type,
            data,
          );
          results.push({
            userId,
            success: result.success,
            message: result.message,
          });
        } catch (error) {
          results.push({
            userId,
            success: false,
            message: error.message,
          });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.length - successCount;

      res.json({
        success: true,
        message: `类型化通知发送完成：成功 ${successCount} 个，失败 ${failedCount} 个`,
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
      console.error('发送类型化通知错误:', error);
      res.status(500).json({
        success: false,
        message: '发送类型化通知失败',
      });
    }
  }

  /**
   * 发送测试通知
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async sendTestNotification(req, res) {
    try {
      const userId = req.user.id;

      // 发送测试通知
      const result = await notificationService.testNotification(userId);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '发送测试通知失败',
        });
      }

      res.json({
        success: true,
        message: '测试通知发送成功',
        data: result.data,
      });
    } catch (error) {
      console.error('发送测试通知错误:', error);
      res.status(500).json({
        success: false,
        message: '发送测试通知失败',
      });
    }
  }

  /**
   * 获取推送统计信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getPushStats(req, res) {
    try {
      // 检查权限（仅管理员可查看统计）
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      // 获取推送统计
      const stats = await notificationService.getPushStats();

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('获取推送统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取推送统计失败',
      });
    }
  }

  /**
   * 清理无效令牌
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async cleanupInvalidTokens(req, res) {
    try {
      // 检查权限（仅管理员可执行清理）
      if (req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      // 清理无效令牌
      const result = await notificationService.cleanupInvalidTokens();

      res.json({
        success: true,
        message: `清理完成，删除了 ${result.deletedCount} 个无效令牌`,
        data: result,
      });
    } catch (error) {
      console.error('清理无效令牌错误:', error);
      res.status(500).json({
        success: false,
        message: '清理无效令牌失败',
      });
    }
  }

  /**
   * 获取服务状态
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getServiceStatus(req, res) {
    try {
      // 获取服务状态
      const status = await notificationService.getServiceStatus();

      res.json({
        success: true,
        data: status,
      });
    } catch (error) {
      console.error('获取服务状态错误:', error);
      res.status(500).json({
        success: false,
        message: '获取服务状态失败',
      });
    }
  }

  /**
   * 获取通知历史
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getNotificationHistory(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 20,
        type,
        status,
        startDate,
        endDate,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      // 构建查询条件
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      let query = supabase
        .from('notification_history')
        .select('*', { count: 'exact' });

      // 如果不是管理员，只能查看自己的通知历史
      if (req.user.role !== 'admin') {
        query = query.eq('user_id', userId);
      }

      // 添加过滤条件
      if (type) {
        query = query.eq('type', type);
      }

      if (status) {
        query = query.eq('status', status);
      }

      if (startDate) {
        query = query.gte('created_at', new Date(startDate).toISOString());
      }

      if (endDate) {
        query = query.lte('created_at', new Date(endDate).toISOString());
      }

      // 添加排序和分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: notifications, error, count } = await query;

      if (error) {
        console.error('获取通知历史错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取通知历史失败',
        });
      }

      res.json({
        success: true,
        data: notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取通知历史错误:', error);
      res.status(500).json({
        success: false,
        message: '获取通知历史失败',
      });
    }
  }

  /**
   * 更新通知设置
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateNotificationSettings(req, res) {
    try {
      const userId = req.user.id;
      const {
        enablePush = true,
        enableEmail = true,
        notificationTypes = [],
      } = req.body;

      // 验证通知类型
      if (notificationTypes.length > 0) {
        const serviceStatus = await notificationService.getServiceStatus();
        const validTypes = serviceStatus.supportedNotificationTypes;

        const invalidTypes = notificationTypes.filter(type => !validTypes.includes(type));
        if (invalidTypes.length > 0) {
          return res.status(400).json({
            success: false,
            message: `无效的通知类型: ${invalidTypes.join(', ')}`,
          });
        }
      }

      // 更新用户通知设置
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const settingsData = {
        enable_push: enablePush,
        enable_email: enableEmail,
        notification_types: notificationTypes,
        updated_at: new Date().toISOString(),
      };

      // 检查设置是否存在
      const { data: existingSettings } = await supabase
        .from('user_notification_settings')
        .select('id')
        .eq('user_id', userId)
        .single();

      let result;

      if (existingSettings) {
        // 更新现有设置
        const { data, error } = await supabase
          .from('user_notification_settings')
          .update(settingsData)
          .eq('user_id', userId)
          .select()
          .single();

        result = { data, error };
      } else {
        // 创建新设置
        const { data, error } = await supabase
          .from('user_notification_settings')
          .insert({
            user_id: userId,
            ...settingsData,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        result = { data, error };
      }

      if (result.error) {
        console.error('更新通知设置错误:', result.error);
        return res.status(500).json({
          success: false,
          message: '更新通知设置失败',
        });
      }

      res.json({
        success: true,
        message: '通知设置更新成功',
        data: result.data,
      });
    } catch (error) {
      console.error('更新通知设置错误:', error);
      res.status(500).json({
        success: false,
        message: '更新通知设置失败',
      });
    }
  }

  /**
   * 获取通知设置
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getNotificationSettings(req, res) {
    try {
      const userId = req.user.id;

      // 获取用户通知设置
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: settings, error } = await supabase
        .from('user_notification_settings')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('获取通知设置错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取通知设置失败',
        });
      }

      // 如果没有设置，返回默认值
      const defaultSettings = {
        enable_push: true,
        enable_email: true,
        notification_types: ['simulation_completed', 'subscription_updated'],
      };

      res.json({
        success: true,
        data: settings || defaultSettings,
      });
    } catch (error) {
      console.error('获取通知设置错误:', error);
      res.status(500).json({
        success: false,
        message: '获取通知设置失败',
      });
    }
  }
}

module.exports = new NotificationController();
