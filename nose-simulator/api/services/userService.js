/**
 * 用户管理服务模块
 * 处理用户资料、订阅、权限和使用统计等功能
 */

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const supabaseService = require('./supabaseService');
const NotificationService = require('./notificationService');

class UserService {
  constructor() {
    // 订阅计划配置
    this.subscriptionPlans = {
      free: {
        name: '免费版',
        monthlySimulations: 5,
        maxImageSize: 5 * 1024 * 1024, // 5MB
        qualityLevels: ['standard'],
        features: ['basic_simulation', 'history_view'],
        price: 0,
      },
      premium: {
        name: '高级版',
        monthlySimulations: 50,
        maxImageSize: 20 * 1024 * 1024, // 20MB
        qualityLevels: ['standard', 'high'],
        features: ['basic_simulation', 'high_quality', 'history_view', 'export_results'],
        price: 9.99,
      },
      pro: {
        name: '专业版',
        monthlySimulations: -1, // 无限制
        maxImageSize: 50 * 1024 * 1024, // 50MB
        qualityLevels: ['standard', 'high', 'ultra'],
        features: ['basic_simulation', 'high_quality', 'ultra_quality', 'history_view', 'export_results', 'priority_support'],
        price: 19.99,
      },
    };

    // 用户状态
    this.userStatuses = {
      active: '活跃',
      inactive: '非活跃',
      suspended: '暂停',
      banned: '封禁',
    };
  }

  /**
   * 获取用户资料
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 用户资料
   */
  async getUserProfile(userId) {
    try {
      const { data: user, error } = await supabaseService.getAdminClient()
        .from('users')
        .select(`
          *,
          subscription_plan,
          subscription_expires_at,
          monthly_simulations_used,
          total_simulations,
          last_login_at,
          created_at
        `)
        .eq('id', userId)
        .single();

      if (error) {
        throw error;
      }

      if (!user) {
        return {
          success: false,
          message: '用户不存在',
          code: 'USER_NOT_FOUND',
        };
      }

      // 获取用户统计信息
      const stats = await this.getUserStats(userId);

      // 获取当前订阅信息
      const subscription = this.getSubscriptionInfo(user.subscription_plan, user.subscription_expires_at);

      return {
        success: true,
        data: {
          ...user,
          stats: stats.data,
          subscription,
          // 移除敏感信息
          password_hash: undefined,
        },
      };
    } catch (error) {
      console.error('获取用户资料错误:', error);
      return {
        success: false,
        message: '获取用户资料失败',
        error: error.message,
      };
    }
  }

  /**
   * 更新用户资料
   * @param {string} userId - 用户ID
   * @param {Object} updateData - 更新数据
   * @returns {Promise<Object>} 更新结果
   */
  async updateUserProfile(userId, updateData) {
    try {
      // 过滤允许更新的字段
      const allowedFields = [
        'full_name',
        'avatar_url',
        'phone',
        'date_of_birth',
        'gender',
        'location',
        'bio',
        'preferences',
      ];

      const filteredData = {};
      Object.keys(updateData).forEach(key => {
        if (allowedFields.includes(key)) {
          filteredData[key] = updateData[key];
        }
      });

      if (Object.keys(filteredData).length === 0) {
        return {
          success: false,
          message: '没有有效的更新字段',
          code: 'NO_VALID_FIELDS',
        };
      }

      // 添加更新时间
      filteredData.updated_at = new Date().toISOString();

      const { data: updatedUser, error } = await supabaseService.getAdminClient()
        .from('users')
        .update(filteredData)
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: '用户资料更新成功',
        data: {
          ...updatedUser,
          password_hash: undefined,
        },
      };
    } catch (error) {
      console.error('更新用户资料错误:', error);
      return {
        success: false,
        message: '更新用户资料失败',
        error: error.message,
      };
    }
  }

  /**
   * 更改用户密码
   * @param {string} userId - 用户ID
   * @param {string} currentPassword - 当前密码
   * @param {string} newPassword - 新密码
   * @returns {Promise<Object>} 更新结果
   */
  async changePassword(userId, currentPassword, newPassword) {
    try {
      // 获取用户当前密码哈希
      const { data: user, error: getUserError } = await supabaseService.getAdminClient()
        .from('users')
        .select('password_hash, email')
        .eq('id', userId)
        .single();

      if (getUserError || !user) {
        return {
          success: false,
          message: '用户不存在',
          code: 'USER_NOT_FOUND',
        };
      }

      // 验证当前密码
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);
      if (!isCurrentPasswordValid) {
        return {
          success: false,
          message: '当前密码不正确',
          code: 'INVALID_CURRENT_PASSWORD',
        };
      }

      // 验证新密码强度
      const passwordValidation = this.validatePassword(newPassword);
      if (!passwordValidation.isValid) {
        return {
          success: false,
          message: '新密码不符合要求',
          code: 'WEAK_PASSWORD',
          details: passwordValidation.errors,
        };
      }

      // 加密新密码
      const saltRounds = 12;
      const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

      // 更新密码
      const { error: updateError } = await supabaseService.getAdminClient()
        .from('users')
        .update({
          password_hash: newPasswordHash,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (updateError) {
        throw updateError;
      }

      // 发送安全通知
      await NotificationService.sendSecurityAlertNotification(userId, {
        type: 'password_changed',
        message: '您的密码已成功更改',
        timestamp: new Date().toISOString(),
      });

      return {
        success: true,
        message: '密码更改成功',
      };
    } catch (error) {
      console.error('更改密码错误:', error);
      return {
        success: false,
        message: '更改密码失败',
        error: error.message,
      };
    }
  }

  /**
   * 验证密码强度
   * @param {string} password - 密码
   * @returns {Object} 验证结果
   */
  validatePassword(password) {
    const errors = [];

    if (password.length < 8) {
      errors.push('密码长度至少8位');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }

    if (!/\d/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('密码必须包含至少一个特殊字符');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * 获取用户统计信息
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 统计信息
   */
  async getUserStats(userId) {
    try {
      // 获取模拟统计
      const { data: simulations, error: simError } = await supabaseService.getAdminClient()
        .from('simulations')
        .select('status, created_at')
        .eq('user_id', userId);

      if (simError) {
        throw simError;
      }

      // 获取图像统计
      const { data: images, error: imgError } = await supabaseService.getAdminClient()
        .from('images')
        .select('created_at')
        .eq('user_id', userId);

      if (imgError) {
        throw imgError;
      }

      // 计算统计数据
      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const totalSimulations = simulations?.length || 0;
      const successfulSimulations = simulations?.filter(s => s.status === 'completed').length || 0;
      const failedSimulations = simulations?.filter(s => s.status === 'failed').length || 0;
      const monthlySimulations = simulations?.filter(s => new Date(s.created_at) >= thisMonth).length || 0;

      const totalImages = images?.length || 0;
      const monthlyImages = images?.filter(i => new Date(i.created_at) >= thisMonth).length || 0;

      return {
        success: true,
        data: {
          totalSimulations,
          successfulSimulations,
          failedSimulations,
          monthlySimulations,
          totalImages,
          monthlyImages,
          successRate: totalSimulations > 0 ? (successfulSimulations / totalSimulations * 100).toFixed(1) : 0,
        },
      };
    } catch (error) {
      console.error('获取用户统计错误:', error);
      return {
        success: false,
        message: '获取统计信息失败',
        error: error.message,
      };
    }
  }

  /**
   * 获取订阅信息
   * @param {string} planType - 订阅计划类型
   * @param {string} expiresAt - 过期时间
   * @returns {Object} 订阅信息
   */
  getSubscriptionInfo(planType = 'free', expiresAt = null) {
    const plan = this.subscriptionPlans[planType] || this.subscriptionPlans.free;
    const now = new Date();
    const expiry = expiresAt ? new Date(expiresAt) : null;

    return {
      plan: planType,
      name: plan.name,
      features: plan.features,
      monthlySimulations: plan.monthlySimulations,
      maxImageSize: plan.maxImageSize,
      qualityLevels: plan.qualityLevels,
      price: plan.price,
      isActive: !expiry || expiry > now,
      expiresAt,
      daysRemaining: expiry ? Math.max(0, Math.ceil((expiry - now) / (1000 * 60 * 60 * 24))) : null,
    };
  }

  /**
   * 升级用户订阅
   * @param {string} userId - 用户ID
   * @param {string} planType - 订阅计划类型
   * @param {number} duration - 订阅时长（月）
   * @returns {Promise<Object>} 升级结果
   */
  async upgradeSubscription(userId, planType, duration = 1) {
    try {
      if (!this.subscriptionPlans[planType]) {
        return {
          success: false,
          message: '无效的订阅计划',
          code: 'INVALID_PLAN',
        };
      }

      // 计算过期时间
      const now = new Date();
      const expiresAt = new Date(now.getTime() + (duration * 30 * 24 * 60 * 60 * 1000));

      // 更新用户订阅
      const { data: updatedUser, error } = await supabaseService.getAdminClient()
        .from('users')
        .update({
          subscription_plan: planType,
          subscription_expires_at: expiresAt.toISOString(),
          monthly_simulations_used: 0, // 重置月度使用量
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      // 发送升级通知
      await NotificationService.sendSubscriptionUpgradedNotification(userId, {
        planName: this.subscriptionPlans[planType].name,
        expiresAt: expiresAt.toISOString(),
      });

      return {
        success: true,
        message: '订阅升级成功',
        data: {
          subscription: this.getSubscriptionInfo(planType, expiresAt.toISOString()),
        },
      };
    } catch (error) {
      console.error('升级订阅错误:', error);
      return {
        success: false,
        message: '订阅升级失败',
        error: error.message,
      };
    }
  }

  /**
   * 检查用户权限
   * @param {string} userId - 用户ID
   * @param {string} feature - 功能名称
   * @returns {Promise<Object>} 权限检查结果
   */
  async checkUserPermission(userId, feature) {
    try {
      const { data: user, error } = await supabaseService.getAdminClient()
        .from('users')
        .select('subscription_plan, subscription_expires_at, monthly_simulations_used, status')
        .eq('id', userId)
        .single();

      if (error || !user) {
        return {
          success: false,
          message: '用户不存在',
          code: 'USER_NOT_FOUND',
        };
      }

      // 检查用户状态
      if (user.status !== 'active') {
        return {
          success: false,
          message: '用户账户已被暂停或封禁',
          code: 'USER_SUSPENDED',
        };
      }

      // 获取订阅信息
      const subscription = this.getSubscriptionInfo(user.subscription_plan, user.subscription_expires_at);

      // 检查订阅是否有效
      if (!subscription.isActive) {
        return {
          success: false,
          message: '订阅已过期',
          code: 'SUBSCRIPTION_EXPIRED',
        };
      }

      // 检查功能权限
      if (!subscription.features.includes(feature)) {
        return {
          success: false,
          message: '当前订阅计划不支持此功能',
          code: 'FEATURE_NOT_AVAILABLE',
        };
      }

      // 检查月度使用限制（针对模拟功能）
      if (feature === 'basic_simulation' && subscription.monthlySimulations > 0) {
        if (user.monthly_simulations_used >= subscription.monthlySimulations) {
          return {
            success: false,
            message: '本月模拟次数已用完',
            code: 'MONTHLY_LIMIT_REACHED',
          };
        }
      }

      return {
        success: true,
        data: {
          hasPermission: true,
          subscription,
          remainingSimulations: subscription.monthlySimulations > 0
            ? subscription.monthlySimulations - user.monthly_simulations_used
            : -1,
        },
      };
    } catch (error) {
      console.error('检查用户权限错误:', error);
      return {
        success: false,
        message: '权限检查失败',
        error: error.message,
      };
    }
  }

  /**
   * 增加用户使用量
   * @param {string} userId - 用户ID
   * @param {string} type - 使用类型
   * @returns {Promise<Object>} 更新结果
   */
  async incrementUsage(userId, type = 'simulation') {
    try {
      if (type === 'simulation') {
        // 增加月度模拟使用量
        const { data: updatedUser, error } = await supabaseService.getAdminClient()
          .from('users')
          .update({
            monthly_simulations_used: supabaseService.getAdminClient().raw('monthly_simulations_used + 1'),
            total_simulations: supabaseService.getAdminClient().raw('total_simulations + 1'),
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
          .select('monthly_simulations_used, subscription_plan')
          .single();

        if (error) {
          throw error;
        }

        // 检查是否接近使用限制
        const subscription = this.getSubscriptionInfo(updatedUser.subscription_plan);
        if (subscription.monthlySimulations > 0) {
          const remaining = subscription.monthlySimulations - updatedUser.monthly_simulations_used;

          // 发送使用量警告
          if (remaining <= 2 && remaining > 0) {
            await NotificationService.sendUsageLimitWarningNotification(userId, {
              remaining,
              total: subscription.monthlySimulations,
            });
          } else if (remaining <= 0) {
            await NotificationService.sendUsageLimitReachedNotification(userId, {
              planName: subscription.name,
            });
          }
        }
      }

      return {
        success: true,
        message: '使用量更新成功',
      };
    } catch (error) {
      console.error('增加用户使用量错误:', error);
      return {
        success: false,
        message: '使用量更新失败',
        error: error.message,
      };
    }
  }

  /**
   * 重置月度使用量
   * @param {string} userId - 用户ID（可选，不提供则重置所有用户）
   * @returns {Promise<Object>} 重置结果
   */
  async resetMonthlyUsage(userId = null) {
    try {
      let query = supabaseService.getAdminClient()
        .from('users')
        .update({
          monthly_simulations_used: 0,
          updated_at: new Date().toISOString(),
        });

      if (userId) {
        query = query.eq('id', userId);
      }

      const { error } = await query;

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: userId ? '用户月度使用量重置成功' : '所有用户月度使用量重置成功',
      };
    } catch (error) {
      console.error('重置月度使用量错误:', error);
      return {
        success: false,
        message: '重置月度使用量失败',
        error: error.message,
      };
    }
  }

  /**
   * 删除用户账户
   * @param {string} userId - 用户ID
   * @param {boolean} hardDelete - 是否硬删除
   * @returns {Promise<Object>} 删除结果
   */
  async deleteUserAccount(userId, hardDelete = false) {
    try {
      if (hardDelete) {
        // 硬删除：完全删除用户数据
        return await supabaseService.deleteUser(userId);
      } else {
        // 软删除：标记为已删除
        const { error } = await supabaseService.getAdminClient()
          .from('users')
          .update({
            status: 'deleted',
            email: `deleted_${Date.now()}_${userId}@deleted.com`,
            updated_at: new Date().toISOString(),
            deleted_at: new Date().toISOString(),
          })
          .eq('id', userId);

        if (error) {
          throw error;
        }

        return {
          success: true,
          message: '用户账户已标记为删除',
        };
      }
    } catch (error) {
      console.error('删除用户账户错误:', error);
      return {
        success: false,
        message: '删除用户账户失败',
        error: error.message,
      };
    }
  }

  /**
   * 获取订阅计划列表
   * @returns {Object} 订阅计划列表
   */
  getSubscriptionPlans() {
    return this.subscriptionPlans;
  }

  /**
   * 获取用户状态列表
   * @returns {Object} 用户状态列表
   */
  getUserStatuses() {
    return this.userStatuses;
  }
}

// 创建单例实例
const userService = new UserService();

module.exports = userService;
