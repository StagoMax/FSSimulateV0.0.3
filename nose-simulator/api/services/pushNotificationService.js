/**
 * 推送通知服务模块
 * 处理移动端推送通知功能，支持FCM和APNs
 */

const admin = require('firebase-admin');
const apn = require('apn');
const supabaseService = require('./supabaseService');

class PushNotificationService {
  constructor() {
    // Firebase Admin SDK
    this.fcmApp = null;

    // Apple Push Notification service
    this.apnProvider = null;

    // 通知类型配置
    this.notificationTypes = {
      welcome: {
        title: '欢迎使用鼻整形模拟器',
        icon: 'welcome',
        sound: 'default',
      },
      simulationComplete: {
        title: '模拟完成',
        icon: 'simulation',
        sound: 'default',
      },
      simulationFailed: {
        title: '模拟失败',
        icon: 'error',
        sound: 'default',
      },
      subscriptionUpgraded: {
        title: '订阅升级成功',
        icon: 'subscription',
        sound: 'default',
      },
      usageLimitWarning: {
        title: '使用量提醒',
        icon: 'warning',
        sound: 'default',
      },
      usageLimitReached: {
        title: '使用量已达限制',
        icon: 'limit',
        sound: 'default',
      },
      securityAlert: {
        title: '安全提醒',
        icon: 'security',
        sound: 'alert',
      },
      maintenance: {
        title: '系统维护',
        icon: 'maintenance',
        sound: 'default',
      },
      promotion: {
        title: '特别优惠',
        icon: 'promotion',
        sound: 'default',
      },
    };

    // 初始化推送服务
    this.initializeServices();
  }

  /**
   * 初始化推送服务
   */
  initializeServices() {
    try {
      // 初始化Firebase Admin SDK
      this.initializeFirebase();

      // 初始化Apple Push Notification service
      this.initializeAPNs();
    } catch (error) {
      console.error('初始化推送服务错误:', error);
    }
  }

  /**
   * 初始化Firebase Admin SDK
   */
  initializeFirebase() {
    try {
      if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);

        this.fcmApp = admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: serviceAccount.project_id,
        }, 'push-notifications');

        console.log('Firebase Admin SDK 初始化成功');
      } else {
        console.warn('Firebase服务账户密钥未配置');
      }
    } catch (error) {
      console.error('初始化Firebase错误:', error);
    }
  }

  /**
   * 初始化Apple Push Notification service
   */
  initializeAPNs() {
    try {
      if (process.env.APN_KEY_ID && process.env.APN_TEAM_ID && process.env.APN_PRIVATE_KEY) {
        const options = {
          token: {
            key: process.env.APN_PRIVATE_KEY,
            keyId: process.env.APN_KEY_ID,
            teamId: process.env.APN_TEAM_ID,
          },
          production: process.env.NODE_ENV === 'production',
        };

        this.apnProvider = new apn.Provider(options);
        console.log('APNs 初始化成功');
      } else {
        console.warn('APNs配置未完整');
      }
    } catch (error) {
      console.error('初始化APNs错误:', error);
    }
  }

  /**
   * 发送推送通知
   * @param {Object} notificationData - 通知数据
   * @returns {Promise<Object>} 发送结果
   */
  async sendPushNotification(notificationData) {
    try {
      const {
        userId,
        type,
        title,
        body,
        data = {},
        priority = 'normal',
      } = notificationData;

      // 获取用户的推送令牌
      const tokensResult = await this.getUserPushTokens(userId);
      if (!tokensResult.success || tokensResult.data.length === 0) {
        return {
          success: false,
          message: '用户没有有效的推送令牌',
          code: 'NO_PUSH_TOKENS',
        };
      }

      const tokens = tokensResult.data;
      const results = {
        android: [],
        ios: [],
      };

      // 分别处理Android和iOS令牌
      const androidTokens = tokens.filter(token => token.platform === 'android');
      const iosTokens = tokens.filter(token => token.platform === 'ios');

      // 发送Android推送（FCM）
      if (androidTokens.length > 0 && this.fcmApp) {
        const androidResult = await this.sendFCMNotification({
          tokens: androidTokens.map(t => t.token),
          type,
          title,
          body,
          data,
          priority,
        });
        results.android = androidResult;
      }

      // 发送iOS推送（APNs）
      if (iosTokens.length > 0 && this.apnProvider) {
        const iosResult = await this.sendAPNsNotification({
          tokens: iosTokens.map(t => t.token),
          type,
          title,
          body,
          data,
          priority,
        });
        results.ios = iosResult;
      }

      // 更新推送统计
      await this.updatePushStats(userId, type, results);

      return {
        success: true,
        message: '推送通知发送完成',
        data: results,
      };
    } catch (error) {
      console.error('发送推送通知错误:', error);
      return {
        success: false,
        message: '推送通知发送失败',
        error: error.message,
      };
    }
  }

  /**
   * 发送FCM通知（Android）
   * @param {Object} fcmData - FCM数据
   * @returns {Promise<Array>} 发送结果
   */
  async sendFCMNotification(fcmData) {
    try {
      const {
        tokens,
        type,
        title,
        body,
        data,
        priority,
      } = fcmData;

      const typeConfig = this.notificationTypes[type] || {};

      // 构建FCM消息
      const message = {
        notification: {
          title: title || typeConfig.title,
          body,
          icon: typeConfig.icon || 'default',
        },
        data: {
          type,
          ...data,
        },
        android: {
          priority: priority === 'high' ? 'high' : 'normal',
          notification: {
            sound: typeConfig.sound || 'default',
            channelId: 'default',
            priority: priority === 'high' ? 'high' : 'default',
          },
        },
        tokens,
      };

      // 发送多播消息
      const response = await admin.messaging(this.fcmApp).sendMulticast(message);

      // 处理结果
      const results = [];
      response.responses.forEach((result, index) => {
        results.push({
          token: tokens[index],
          success: result.success,
          messageId: result.messageId,
          error: result.error ? result.error.message : null,
        });

        // 如果令牌无效，标记为需要删除
        if (result.error &&
            (result.error.code === 'messaging/invalid-registration-token' ||
             result.error.code === 'messaging/registration-token-not-registered')) {
          this.markTokenAsInvalid(tokens[index]);
        }
      });

      return results;
    } catch (error) {
      console.error('发送FCM通知错误:', error);
      return tokens.map(token => ({
        token,
        success: false,
        error: error.message,
      }));
    }
  }

  /**
   * 发送APNs通知（iOS）
   * @param {Object} apnsData - APNs数据
   * @returns {Promise<Array>} 发送结果
   */
  async sendAPNsNotification(apnsData) {
    try {
      const {
        tokens,
        type,
        title,
        body,
        data,
        priority,
      } = apnsData;

      const typeConfig = this.notificationTypes[type] || {};

      // 构建APNs通知
      const notification = new apn.Notification({
        alert: {
          title: title || typeConfig.title,
          body,
        },
        sound: typeConfig.sound || 'default',
        badge: 1,
        priority: priority === 'high' ? 10 : 5,
        payload: {
          type,
          ...data,
        },
        topic: process.env.APN_BUNDLE_ID || 'com.nosesimulator.app',
      });

      // 发送通知
      const response = await this.apnProvider.send(notification, tokens);

      // 处理结果
      const results = [];

      // 处理成功的通知
      response.sent.forEach(result => {
        results.push({
          token: result.device,
          success: true,
          messageId: result.response ? result.response.id : null,
        });
      });

      // 处理失败的通知
      response.failed.forEach(result => {
        results.push({
          token: result.device,
          success: false,
          error: result.error ? result.error.message : 'Unknown error',
        });

        // 如果令牌无效，标记为需要删除
        if (result.error && result.error.code === 'BadDeviceToken') {
          this.markTokenAsInvalid(result.device);
        }
      });

      return results;
    } catch (error) {
      console.error('发送APNs通知错误:', error);
      return tokens.map(token => ({
        token,
        success: false,
        error: error.message,
      }));
    }
  }

  /**
   * 注册推送令牌
   * @param {Object} tokenData - 令牌数据
   * @returns {Promise<Object>} 注册结果
   */
  async registerPushToken(tokenData) {
    try {
      const {
        userId,
        token,
        platform,
        deviceId,
        appVersion,
      } = tokenData;

      // 验证必需字段
      if (!userId || !token || !platform) {
        return {
          success: false,
          message: '缺少必需的令牌信息',
          code: 'MISSING_TOKEN_INFO',
        };
      }

      // 检查令牌是否已存在
      const { data: existingToken, error: checkError } = await supabaseService.getAdminClient()
        .from('push_tokens')
        .select('*')
        .eq('token', token)
        .single();

      if (existingToken) {
        // 更新现有令牌
        const { error: updateError } = await supabaseService.getAdminClient()
          .from('push_tokens')
          .update({
            user_id: userId,
            platform,
            device_id: deviceId,
            app_version: appVersion,
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .eq('token', token);

        if (updateError) {
          throw updateError;
        }
      } else {
        // 创建新令牌记录
        const { error: insertError } = await supabaseService.getAdminClient()
          .from('push_tokens')
          .insert({
            user_id: userId,
            token,
            platform,
            device_id: deviceId,
            app_version: appVersion,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });

        if (insertError) {
          throw insertError;
        }
      }

      return {
        success: true,
        message: '推送令牌注册成功',
      };
    } catch (error) {
      console.error('注册推送令牌错误:', error);
      return {
        success: false,
        message: '推送令牌注册失败',
        error: error.message,
      };
    }
  }

  /**
   * 获取用户推送令牌
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 令牌列表
   */
  async getUserPushTokens(userId) {
    try {
      const { data: tokens, error } = await supabaseService.getAdminClient()
        .from('push_tokens')
        .select('token, platform, device_id')
        .eq('user_id', userId)
        .eq('is_active', true);

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: tokens || [],
      };
    } catch (error) {
      console.error('获取用户推送令牌错误:', error);
      return {
        success: false,
        message: '获取推送令牌失败',
        error: error.message,
      };
    }
  }

  /**
   * 标记令牌为无效
   * @param {string} token - 推送令牌
   */
  async markTokenAsInvalid(token) {
    try {
      await supabaseService.getAdminClient()
        .from('push_tokens')
        .update({
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .eq('token', token);

      console.log(`令牌已标记为无效: ${token.substring(0, 20)}...`);
    } catch (error) {
      console.error('标记令牌无效错误:', error);
    }
  }

  /**
   * 删除用户推送令牌
   * @param {string} userId - 用户ID
   * @param {string} token - 推送令牌（可选）
   * @returns {Promise<Object>} 删除结果
   */
  async unregisterPushToken(userId, token = null) {
    try {
      let query = supabaseService.getAdminClient()
        .from('push_tokens')
        .delete()
        .eq('user_id', userId);

      if (token) {
        query = query.eq('token', token);
      }

      const { error } = await query;

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: token ? '推送令牌删除成功' : '用户所有推送令牌删除成功',
      };
    } catch (error) {
      console.error('删除推送令牌错误:', error);
      return {
        success: false,
        message: '删除推送令牌失败',
        error: error.message,
      };
    }
  }

  /**
   * 更新推送统计
   * @param {string} userId - 用户ID
   * @param {string} type - 通知类型
   * @param {Object} results - 发送结果
   */
  async updatePushStats(userId, type, results) {
    try {
      const totalSent = [...(results.android || []), ...(results.ios || [])].length;
      const totalSuccess = [...(results.android || []), ...(results.ios || [])]
        .filter(r => r.success).length;

      await supabaseService.getAdminClient()
        .from('push_stats')
        .insert({
          user_id: userId,
          notification_type: type,
          total_sent: totalSent,
          total_success: totalSuccess,
          total_failed: totalSent - totalSuccess,
          created_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('更新推送统计错误:', error);
    }
  }

  /**
   * 发送特定类型的推送通知
   * @param {string} userId - 用户ID
   * @param {string} type - 通知类型
   * @param {Object} data - 通知数据
   * @returns {Promise<Object>} 发送结果
   */
  async sendTypedNotification(userId, type, data = {}) {
    const typeConfig = this.notificationTypes[type];
    if (!typeConfig) {
      return {
        success: false,
        message: `未知的通知类型: ${type}`,
        code: 'UNKNOWN_NOTIFICATION_TYPE',
      };
    }

    return await this.sendPushNotification({
      userId,
      type,
      title: data.title || typeConfig.title,
      body: data.body || data.message,
      data,
      priority: data.priority || 'normal',
    });
  }

  /**
   * 清理无效令牌
   * @returns {Promise<Object>} 清理结果
   */
  async cleanupInvalidTokens() {
    try {
      const { data: deletedTokens, error } = await supabaseService.getAdminClient()
        .from('push_tokens')
        .delete()
        .eq('is_active', false)
        .select('token');

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: `清理了${deletedTokens?.length || 0}个无效令牌`,
        data: {
          deletedCount: deletedTokens?.length || 0,
        },
      };
    } catch (error) {
      console.error('清理无效令牌错误:', error);
      return {
        success: false,
        message: '清理无效令牌失败',
        error: error.message,
      };
    }
  }

  /**
   * 获取推送服务状态
   * @returns {Object} 服务状态
   */
  getServiceStatus() {
    return {
      fcm: {
        configured: !!this.fcmApp,
        available: !!process.env.FIREBASE_SERVICE_ACCOUNT_KEY,
      },
      apns: {
        configured: !!this.apnProvider,
        available: !!(process.env.APN_KEY_ID && process.env.APN_TEAM_ID && process.env.APN_PRIVATE_KEY),
      },
      notificationTypes: Object.keys(this.notificationTypes),
    };
  }
}

// 创建单例实例
const pushNotificationService = new PushNotificationService();

module.exports = pushNotificationService;
