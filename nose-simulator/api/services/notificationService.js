/**
 * 通知服务模块
 * 处理推送通知的发送和管理功能
 */

const { createClient } = require('@supabase/supabase-js');
const admin = require('firebase-admin');
const path = require('path');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 通知服务类
 * 管理推送通知的发送、令牌管理和统计
 */
class NotificationService {
  constructor() {
    this.isInitialized = false;
    this.notificationTypes = {
      simulation_completed: '模拟完成',
      simulation_failed: '模拟失败',
      account_update: '账户更新',
      subscription_expiry: '订阅到期',
      system_maintenance: '系统维护',
      promotional: '推广消息',
    };

    this.initializeFirebase();
  }

  /**
   * 初始化Firebase Admin SDK
   */
  async initializeFirebase() {
    try {
      // 检查是否有Firebase配置
      if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
        console.log('Firebase配置未完整，跳过初始化');
        this.isInitialized = false;
        return;
      }

      if (!admin.apps.length) {
        // 从环境变量获取Firebase配置
        const serviceAccount = {
          type: 'service_account',
          project_id: process.env.FIREBASE_PROJECT_ID,
          private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
          private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
          client_email: process.env.FIREBASE_CLIENT_EMAIL,
          client_id: process.env.FIREBASE_CLIENT_ID,
          auth_uri: 'https://accounts.google.com/o/oauth2/auth',
          token_uri: 'https://oauth2.googleapis.com/token',
          auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
          client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`,
        };

        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: process.env.FIREBASE_PROJECT_ID,
        });
      }

      this.messaging = admin.messaging();
      this.isInitialized = true;
      console.log('Firebase Admin SDK 初始化成功');
    } catch (error) {
      console.error('Firebase Admin SDK 初始化失败:', error);
      this.isInitialized = false;
    }
  }

  /**
   * 注册推送令牌
   * @param {string} userId - 用户ID
   * @param {string} token - 推送令牌
   * @param {string} platform - 平台（android/ios）
   * @param {string} deviceId - 设备ID
   * @param {Object} deviceInfo - 设备信息
   * @returns {Promise<Object>} 注册结果
   */
  async registerPushToken(userId, token, platform, deviceId, deviceInfo = {}) {
    try {
      // 检查令牌是否已存在
      const { data: existingToken, error: checkError } = await supabase
        .from('push_tokens')
        .select('*')
        .eq('user_id', userId)
        .eq('device_id', deviceId)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw new Error(`检查令牌失败: ${checkError.message}`);
      }

      const tokenData = {
        user_id: userId,
        token,
        platform,
        device_id: deviceId,
        device_info: deviceInfo,
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      let result;

      if (existingToken) {
        // 更新现有令牌
        const { data, error } = await supabase
          .from('push_tokens')
          .update(tokenData)
          .eq('id', existingToken.id)
          .select()
          .single();

        if (error) {
          throw new Error(`更新令牌失败: ${error.message}`);
        }

        result = data;
      } else {
        // 创建新令牌
        tokenData.created_at = new Date().toISOString();

        const { data, error } = await supabase
          .from('push_tokens')
          .insert(tokenData)
          .select()
          .single();

        if (error) {
          throw new Error(`创建令牌失败: ${error.message}`);
        }

        result = data;
      }

      return {
        success: true,
        tokenId: result.id,
        message: '推送令牌注册成功',
      };
    } catch (error) {
      console.error('注册推送令牌错误:', error);
      throw new Error(`注册推送令牌失败: ${error.message}`);
    }
  }

  /**
   * 注销推送令牌
   * @param {string} userId - 用户ID
   * @param {string} deviceId - 设备ID
   * @returns {Promise<Object>} 注销结果
   */
  async unregisterPushToken(userId, deviceId) {
    try {
      const { error } = await supabase
        .from('push_tokens')
        .update({ is_active: false })
        .eq('user_id', userId)
        .eq('device_id', deviceId);

      if (error) {
        throw new Error(`注销令牌失败: ${error.message}`);
      }

      return {
        success: true,
        message: '推送令牌注销成功',
      };
    } catch (error) {
      console.error('注销推送令牌错误:', error);
      throw new Error(`注销推送令牌失败: ${error.message}`);
    }
  }

  /**
   * 获取用户推送令牌
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 令牌列表
   */
  async getUserPushTokens(userId) {
    try {
      const { data: tokens, error } = await supabase
        .from('push_tokens')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);

      if (error) {
        throw new Error(`查询令牌失败: ${error.message}`);
      }

      return {
        success: true,
        tokens,
      };
    } catch (error) {
      console.error('获取用户推送令牌错误:', error);
      throw new Error(`获取推送令牌失败: ${error.message}`);
    }
  }

  /**
   * 发送推送通知
   * @param {string} userId - 用户ID
   * @param {string} title - 通知标题
   * @param {string} body - 通知内容
   * @param {Object} data - 附加数据
   * @param {string} type - 通知类型
   * @returns {Promise<Object>} 发送结果
   */
  async sendNotification(userId, title, body, data = {}, type = 'general') {
    try {
      if (!this.isInitialized) {
        throw new Error('Firebase未初始化，请设置FIREBASE_PROJECT_ID、FIREBASE_CLIENT_EMAIL和FIREBASE_PRIVATE_KEY环境变量');
      }

      // 获取用户的推送令牌
      const tokensResult = await this.getUserPushTokens(userId);

      if (!tokensResult.success || tokensResult.tokens.length === 0) {
        return {
          success: false,
          message: '用户没有有效的推送令牌',
        };
      }

      const tokens = tokensResult.tokens.map(t => t.token);

      // 构建通知消息
      const message = {
        notification: {
          title,
          body,
        },
        data: {
          type,
          userId,
          timestamp: Date.now().toString(),
          ...data,
        },
        tokens,
      };

      // 发送通知
      const response = await this.messaging.sendMulticast(message);

      // 处理失败的令牌
      await this.handleFailedTokens(response, tokens);

      // 记录通知历史
      await this.saveNotificationHistory({
        userId,
        title,
        body,
        data,
        type,
        successCount: response.successCount,
        failureCount: response.failureCount,
      });

      return {
        success: true,
        successCount: response.successCount,
        failureCount: response.failureCount,
        message: '通知发送完成',
      };
    } catch (error) {
      console.error('发送推送通知错误:', error);
      throw new Error(`发送通知失败: ${error.message}`);
    }
  }

  /**
   * 发送类型化通知
   * @param {string} userId - 用户ID
   * @param {string} type - 通知类型
   * @param {Object} data - 附加数据
   * @returns {Promise<Object>} 发送结果
   */
  async sendTypedNotification(userId, type, data = {}) {
    try {
      const notificationContent = this.getNotificationContent(type, data);

      return await this.sendNotification(
        userId,
        notificationContent.title,
        notificationContent.body,
        data,
        type,
      );
    } catch (error) {
      console.error('发送类型化通知错误:', error);
      throw new Error(`发送类型化通知失败: ${error.message}`);
    }
  }

  /**
   * 批量发送推送通知
   * @param {Array} userIds - 用户ID数组
   * @param {string} title - 通知标题
   * @param {string} body - 通知内容
   * @param {Object} data - 附加数据
   * @param {string} type - 通知类型
   * @returns {Promise<Object>} 发送结果
   */
  async sendBatchNotifications(userIds, title, body, data = {}, type = 'general') {
    try {
      const results = [];

      for (const userId of userIds) {
        try {
          const result = await this.sendNotification(userId, title, body, data, type);
          results.push({
            userId,
            ...result,
          });
        } catch (error) {
          console.error(`发送给用户 ${userId} 的通知失败:`, error);
          results.push({
            userId,
            success: false,
            error: error.message,
          });
        }
      }

      const successCount = results.filter(r => r.success).length;

      return {
        success: true,
        results,
        summary: {
          total: userIds.length,
          successful: successCount,
          failed: userIds.length - successCount,
        },
      };
    } catch (error) {
      console.error('批量发送推送通知错误:', error);
      throw new Error(`批量发送通知失败: ${error.message}`);
    }
  }

  /**
   * 测试推送通知
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 测试结果
   */
  async testNotification(userId) {
    try {
      const title = '测试通知';
      const body = '这是一条测试推送通知，用于验证推送功能是否正常工作。';
      const data = {
        test: true,
        timestamp: Date.now().toString(),
      };

      return await this.sendNotification(userId, title, body, data, 'test');
    } catch (error) {
      console.error('测试推送通知错误:', error);
      throw new Error(`测试通知失败: ${error.message}`);
    }
  }

  /**
   * 获取推送统计信息
   * @returns {Promise<Object>} 统计信息
   */
  async getPushStats() {
    try {
      // 获取活跃令牌统计
      const { data: tokenStats, error: tokenError } = await supabase
        .from('push_tokens')
        .select('platform, is_active')
        .eq('is_active', true);

      if (tokenError) {
        throw new Error(`查询令牌统计失败: ${tokenError.message}`);
      }

      // 获取通知历史统计
      const { data: notificationStats, error: notificationError } = await supabase
        .from('notification_history')
        .select('type, success_count, failure_count, created_at')
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (notificationError) {
        throw new Error(`查询通知统计失败: ${notificationError.message}`);
      }

      // 处理统计数据
      const stats = {
        activeTokens: {
          total: tokenStats.length,
          android: tokenStats.filter(t => t.platform === 'android').length,
          ios: tokenStats.filter(t => t.platform === 'ios').length,
        },
        notifications: {
          total: notificationStats.reduce((sum, n) => sum + n.success_count + n.failure_count, 0),
          successful: notificationStats.reduce((sum, n) => sum + n.success_count, 0),
          failed: notificationStats.reduce((sum, n) => sum + n.failure_count, 0),
          byType: {},
        },
      };

      // 按类型统计通知
      notificationStats.forEach(notification => {
        if (!stats.notifications.byType[notification.type]) {
          stats.notifications.byType[notification.type] = {
            total: 0,
            successful: 0,
            failed: 0,
          };
        }

        stats.notifications.byType[notification.type].total += notification.success_count + notification.failure_count;
        stats.notifications.byType[notification.type].successful += notification.success_count;
        stats.notifications.byType[notification.type].failed += notification.failure_count;
      });

      return {
        success: true,
        stats,
      };
    } catch (error) {
      console.error('获取推送统计错误:', error);
      throw new Error(`获取推送统计失败: ${error.message}`);
    }
  }

  /**
   * 清理无效令牌
   * @returns {Promise<Object>} 清理结果
   */
  async cleanupInvalidTokens() {
    try {
      // 获取所有活跃令牌
      const { data: tokens, error: fetchError } = await supabase
        .from('push_tokens')
        .select('id, token')
        .eq('is_active', true);

      if (fetchError) {
        throw new Error(`获取令牌失败: ${fetchError.message}`);
      }

      const invalidTokenIds = [];

      // 批量验证令牌
      for (const tokenData of tokens) {
        try {
          await this.messaging.send({
            token: tokenData.token,
            data: { test: 'true' },
            dryRun: true, // 只验证，不实际发送
          });
        } catch (error) {
          if (error.code === 'messaging/registration-token-not-registered' ||
              error.code === 'messaging/invalid-registration-token') {
            invalidTokenIds.push(tokenData.id);
          }
        }
      }

      // 标记无效令牌为非活跃
      if (invalidTokenIds.length > 0) {
        const { error: updateError } = await supabase
          .from('push_tokens')
          .update({ is_active: false })
          .in('id', invalidTokenIds);

        if (updateError) {
          throw new Error(`更新令牌状态失败: ${updateError.message}`);
        }
      }

      return {
        success: true,
        cleanedCount: invalidTokenIds.length,
        totalChecked: tokens.length,
      };
    } catch (error) {
      console.error('清理无效令牌错误:', error);
      throw new Error(`清理无效令牌失败: ${error.message}`);
    }
  }

  /**
   * 获取服务状态
   * @returns {Object} 服务状态
   */
  getServiceStatus() {
    return {
      success: true,
      status: {
        firebase: this.isInitialized,
        messaging: !!this.messaging,
        supportedTypes: Object.keys(this.notificationTypes),
      },
    };
  }

  /**
   * 获取通知内容
   * @param {string} type - 通知类型
   * @param {Object} data - 数据
   * @returns {Object} 通知内容
   */
  getNotificationContent(type, data = {}) {
    const templates = {
      simulation_completed: {
        title: '模拟完成',
        body: '您的鼻整形模拟已完成，快来查看结果吧！',
      },
      simulation_failed: {
        title: '模拟失败',
        body: '很抱歉，您的模拟处理失败，请重试或联系客服。',
      },
      account_update: {
        title: '账户更新',
        body: '您的账户信息已更新。',
      },
      subscription_expiry: {
        title: '订阅即将到期',
        body: '您的订阅将在3天后到期，请及时续费。',
      },
      system_maintenance: {
        title: '系统维护通知',
        body: '系统将进行维护，期间可能影响服务使用。',
      },
      promotional: {
        title: '特别优惠',
        body: '限时优惠活动开始了，快来参与吧！',
      },
    };

    return templates[type] || {
      title: '通知',
      body: '您有一条新消息',
    };
  }

  /**
   * 处理失败的令牌
   * @param {Object} response - FCM响应
   * @param {Array} tokens - 令牌数组
   */
  async handleFailedTokens(response, tokens) {
    try {
      const failedTokens = [];

      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const error = resp.error;
          if (error.code === 'messaging/registration-token-not-registered' ||
              error.code === 'messaging/invalid-registration-token') {
            failedTokens.push(tokens[idx]);
          }
        }
      });

      // 标记失败的令牌为非活跃
      if (failedTokens.length > 0) {
        await supabase
          .from('push_tokens')
          .update({ is_active: false })
          .in('token', failedTokens);
      }
    } catch (error) {
      console.error('处理失败令牌错误:', error);
    }
  }

  /**
   * 保存通知历史
   * @param {Object} notificationData - 通知数据
   */
  async saveNotificationHistory(notificationData) {
    try {
      await supabase
        .from('notification_history')
        .insert({
          user_id: notificationData.userId,
          title: notificationData.title,
          body: notificationData.body,
          data: notificationData.data,
          type: notificationData.type,
          success_count: notificationData.successCount,
          failure_count: notificationData.failureCount,
          created_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('保存通知历史错误:', error);
    }
  }
}

module.exports = new NotificationService();
