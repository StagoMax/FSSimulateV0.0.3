/**
 * 订阅服务模块
 * 处理用户订阅计划的管理和计费功能
 */

const { createClient } = require('@supabase/supabase-js');
// 只有在有Stripe密钥时才初始化Stripe
const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;

// 初始化Supabase客户端（仅在配置存在时）
let supabase = null;
if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
} else {
  console.warn('Supabase配置未完整，订阅服务将不可用');
}

/**
 * 订阅服务类
 * 管理用户订阅计划、支付和计费
 */
class SubscriptionService {
  constructor() {
    this.plans = {
      free: {
        id: 'free',
        name: '免费版',
        price: 0,
        currency: 'CNY',
        interval: 'month',
        features: {
          simulations_per_month: 3,
          simulations_per_day: 1,
          max_image_size: 5 * 1024 * 1024, // 5MB
          storage_limit: 100 * 1024 * 1024, // 100MB
          api_requests_per_hour: 10,
          priority_support: false,
          advanced_features: false,
          export_formats: ['jpg'],
        },
      },
      premium: {
        id: 'premium',
        name: '高级版',
        price: 29.99,
        currency: 'CNY',
        interval: 'month',
        stripeProductId: process.env.STRIPE_PREMIUM_PRODUCT_ID,
        stripePriceId: process.env.STRIPE_PREMIUM_PRICE_ID,
        features: {
          simulations_per_month: 50,
          simulations_per_day: 5,
          max_image_size: 20 * 1024 * 1024, // 20MB
          storage_limit: 1024 * 1024 * 1024, // 1GB
          api_requests_per_hour: 100,
          priority_support: true,
          advanced_features: true,
          export_formats: ['jpg', 'png', 'pdf'],
        },
      },
      pro: {
        id: 'pro',
        name: '专业版',
        price: 99.99,
        currency: 'CNY',
        interval: 'month',
        stripeProductId: process.env.STRIPE_PRO_PRODUCT_ID,
        stripePriceId: process.env.STRIPE_PRO_PRICE_ID,
        features: {
          simulations_per_month: 200,
          simulations_per_day: 20,
          max_image_size: 50 * 1024 * 1024, // 50MB
          storage_limit: 5 * 1024 * 1024 * 1024, // 5GB
          api_requests_per_hour: 500,
          priority_support: true,
          advanced_features: true,
          export_formats: ['jpg', 'png', 'pdf', 'tiff'],
        },
      },
    };

    this.subscriptionStatuses = {
      active: '活跃',
      canceled: '已取消',
      past_due: '逾期',
      unpaid: '未付款',
      incomplete: '未完成',
      incomplete_expired: '未完成已过期',
      trialing: '试用中',
      paused: '暂停',
    };
  }

  /**
   * 获取用户当前订阅
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 订阅信息
   */
  async getUserSubscription(userId) {
    try {
      // 检查Supabase是否可用
      if (!supabase) {
        // 返回免费计划作为默认
        return {
          success: true,
          subscription: {
            plan_id: 'free',
            plan: this.plans.free,
            status: 'active',
            current_period_start: new Date().toISOString(),
            current_period_end: null,
            is_trial: false,
          },
        };
      }

      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw new Error(`查询订阅失败: ${error.message}`);
      }

      // 如果没有订阅，返回免费计划
      if (!subscription) {
        return {
          success: true,
          subscription: {
            plan_id: 'free',
            plan: this.plans.free,
            status: 'active',
            current_period_start: new Date().toISOString(),
            current_period_end: null,
            is_trial: false,
          },
        };
      }

      // 检查订阅是否过期
      const now = new Date();
      const endDate = new Date(subscription.current_period_end);

      if (endDate < now && subscription.status === 'active') {
        // 订阅已过期，更新状态
        await this.updateSubscriptionStatus(subscription.id, 'past_due');
        subscription.status = 'past_due';
      }

      return {
        success: true,
        subscription: {
          ...subscription,
          plan: this.plans[subscription.plan_id] || this.plans.free,
        },
      };
    } catch (error) {
      console.error('获取用户订阅错误:', error);
      throw new Error(`获取订阅信息失败: ${error.message}`);
    }
  }

  /**
   * 创建订阅
   * @param {string} userId - 用户ID
   * @param {string} planId - 计划ID
   * @param {string} paymentMethodId - 支付方式ID
   * @returns {Promise<Object>} 创建结果
   */
  async createSubscription(userId, planId, paymentMethodId) {
    try {
      // 检查服务是否可用
      if (!supabase) {
        throw new Error('数据库服务未配置：请设置Supabase环境变量');
      }
      if (!stripe) {
        throw new Error('支付服务未配置：请设置STRIPE_SECRET_KEY环境变量');
      }

      const plan = this.plans[planId];
      if (!plan || planId === 'free') {
        throw new Error('无效的订阅计划');
      }

      // 获取用户信息
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('email, stripe_customer_id')
        .eq('id', userId)
        .single();

      if (userError) {
        throw new Error(`获取用户信息失败: ${userError.message}`);
      }

      let customerId = user.stripe_customer_id;

      // 如果用户没有Stripe客户ID，创建一个
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            userId,
          },
        });

        customerId = customer.id;

        // 更新用户的Stripe客户ID
        await supabase
          .from('users')
          .update({ stripe_customer_id: customerId })
          .eq('id', userId);
      }

      // 附加支付方式到客户
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });

      // 设置为默认支付方式
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });

      // 创建Stripe订阅
      const stripeSubscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{
          price: plan.stripePriceId,
        }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId,
          planId,
        },
      });

      // 保存订阅到数据库
      const subscriptionData = {
        user_id: userId,
        stripe_subscription_id: stripeSubscription.id,
        stripe_customer_id: customerId,
        plan_id: planId,
        status: stripeSubscription.status,
        current_period_start: new Date(stripeSubscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(stripeSubscription.current_period_end * 1000).toISOString(),
        is_active: stripeSubscription.status === 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: newSubscription, error: insertError } = await supabase
        .from('subscriptions')
        .insert(subscriptionData)
        .select()
        .single();

      if (insertError) {
        throw new Error(`保存订阅失败: ${insertError.message}`);
      }

      return {
        success: true,
        subscription: newSubscription,
        clientSecret: stripeSubscription.latest_invoice.payment_intent.client_secret,
      };
    } catch (error) {
      console.error('创建订阅错误:', error);
      throw new Error(`创建订阅失败: ${error.message}`);
    }
  }

  /**
   * 取消订阅
   * @param {string} userId - 用户ID
   * @param {boolean} immediately - 是否立即取消
   * @returns {Promise<Object>} 取消结果
   */
  async cancelSubscription(userId, immediately = false) {
    try {
      // 检查服务是否可用
      if (!supabase) {
        throw new Error('数据库服务未配置：请设置Supabase环境变量');
      }
      if (!stripe) {
        throw new Error('支付服务未配置：请设置STRIPE_SECRET_KEY环境变量');
      }

      const subscriptionResult = await this.getUserSubscription(userId);

      if (!subscriptionResult.success || subscriptionResult.subscription.plan_id === 'free') {
        throw new Error('没有找到有效的订阅');
      }

      const subscription = subscriptionResult.subscription;

      if (subscription.stripe_subscription_id) {
        // 取消Stripe订阅
        const canceledSubscription = await stripe.subscriptions.update(
          subscription.stripe_subscription_id,
          {
            cancel_at_period_end: !immediately,
            ...(immediately && { cancel_at: Math.floor(Date.now() / 1000) }),
          },
        );

        // 更新数据库中的订阅状态
        const updateData = {
          status: immediately ? 'canceled' : 'active',
          cancel_at_period_end: !immediately,
          canceled_at: immediately ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        };

        if (immediately) {
          updateData.is_active = false;
        }

        await supabase
          .from('subscriptions')
          .update(updateData)
          .eq('user_id', userId)
          .eq('is_active', true);
      }

      return {
        success: true,
        message: immediately ? '订阅已立即取消' : '订阅将在当前计费周期结束时取消',
      };
    } catch (error) {
      console.error('取消订阅错误:', error);
      throw new Error(`取消订阅失败: ${error.message}`);
    }
  }

  /**
   * 恢复订阅
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 恢复结果
   */
  async resumeSubscription(userId) {
    try {
      // 检查Stripe是否可用
      if (!stripe) {
        throw new Error('支付服务未配置：请设置STRIPE_SECRET_KEY环境变量');
      }

      const subscriptionResult = await this.getUserSubscription(userId);

      if (!subscriptionResult.success || !subscriptionResult.subscription.stripe_subscription_id) {
        throw new Error('没有找到有效的订阅');
      }

      const subscription = subscriptionResult.subscription;

      // 恢复Stripe订阅
      const resumedSubscription = await stripe.subscriptions.update(
        subscription.stripe_subscription_id,
        {
          cancel_at_period_end: false,
        },
      );

      // 更新数据库
      await supabase
        .from('subscriptions')
        .update({
          cancel_at_period_end: false,
          canceled_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('stripe_subscription_id', subscription.stripe_subscription_id);

      return {
        success: true,
        message: '订阅已恢复',
      };
    } catch (error) {
      console.error('恢复订阅错误:', error);
      throw new Error(`恢复订阅失败: ${error.message}`);
    }
  }

  /**
   * 更新订阅计划
   * @param {string} userId - 用户ID
   * @param {string} newPlanId - 新计划ID
   * @returns {Promise<Object>} 更新结果
   */
  async updateSubscriptionPlan(userId, newPlanId) {
    try {
      // 检查Stripe是否可用
      if (!stripe) {
        throw new Error('支付服务未配置：请设置STRIPE_SECRET_KEY环境变量');
      }

      const newPlan = this.plans[newPlanId];
      if (!newPlan || newPlanId === 'free') {
        throw new Error('无效的订阅计划');
      }

      const subscriptionResult = await this.getUserSubscription(userId);

      if (!subscriptionResult.success || !subscriptionResult.subscription.stripe_subscription_id) {
        throw new Error('没有找到有效的订阅');
      }

      const subscription = subscriptionResult.subscription;

      // 获取当前订阅项
      const stripeSubscription = await stripe.subscriptions.retrieve(
        subscription.stripe_subscription_id,
      );

      // 更新订阅项
      const updatedSubscription = await stripe.subscriptions.update(
        subscription.stripe_subscription_id,
        {
          items: [{
            id: stripeSubscription.items.data[0].id,
            price: newPlan.stripePriceId,
          }],
          proration_behavior: 'create_prorations',
        },
      );

      // 更新数据库
      await supabase
        .from('subscriptions')
        .update({
          plan_id: newPlanId,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('stripe_subscription_id', subscription.stripe_subscription_id);

      return {
        success: true,
        message: '订阅计划已更新',
      };
    } catch (error) {
      console.error('更新订阅计划错误:', error);
      throw new Error(`更新订阅计划失败: ${error.message}`);
    }
  }

  /**
   * 获取用户使用统计
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 使用统计
   */
  async getUserUsageStats(userId) {
    try {
      const subscriptionResult = await this.getUserSubscription(userId);

      if (!subscriptionResult.success) {
        throw new Error('获取订阅信息失败');
      }

      const subscription = subscriptionResult.subscription;
      const plan = subscription.plan;

      // 获取当前月份的使用统计
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // 查询模拟次数
      const { data: monthlySimulations, error: monthlyError } = await supabase
        .from('simulations')
        .select('id')
        .eq('user_id', userId)
        .gte('created_at', monthStart.toISOString());

      if (monthlyError) {
        throw new Error(`查询月度模拟失败: ${monthlyError.message}`);
      }

      const { data: dailySimulations, error: dailyError } = await supabase
        .from('simulations')
        .select('id')
        .eq('user_id', userId)
        .gte('created_at', dayStart.toISOString());

      if (dailyError) {
        throw new Error(`查询每日模拟失败: ${dailyError.message}`);
      }

      // 查询存储使用量
      const { data: images, error: imagesError } = await supabase
        .from('images')
        .select('file_size')
        .eq('user_id', userId);

      if (imagesError) {
        throw new Error(`查询存储使用失败: ${imagesError.message}`);
      }

      const totalStorage = images.reduce((sum, img) => sum + (img.file_size || 0), 0);

      // 查询API请求次数（当前小时）
      const hourStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());

      const { data: apiRequests, error: apiError } = await supabase
        .from('api_requests')
        .select('id')
        .eq('user_id', userId)
        .gte('created_at', hourStart.toISOString());

      if (apiError) {
        throw new Error(`查询API请求失败: ${apiError.message}`);
      }

      return {
        success: true,
        usage: {
          simulations: {
            monthly: {
              used: monthlySimulations.length,
              limit: plan.features.simulations_per_month,
              remaining: Math.max(0, plan.features.simulations_per_month - monthlySimulations.length),
            },
            daily: {
              used: dailySimulations.length,
              limit: plan.features.simulations_per_day,
              remaining: Math.max(0, plan.features.simulations_per_day - dailySimulations.length),
            },
          },
          storage: {
            used: totalStorage,
            limit: plan.features.storage_limit,
            remaining: Math.max(0, plan.features.storage_limit - totalStorage),
            usedPercentage: Math.round((totalStorage / plan.features.storage_limit) * 100),
          },
          apiRequests: {
            hourly: {
              used: apiRequests.length,
              limit: plan.features.api_requests_per_hour,
              remaining: Math.max(0, plan.features.api_requests_per_hour - apiRequests.length),
            },
          },
        },
        subscription,
      };
    } catch (error) {
      console.error('获取用户使用统计错误:', error);
      throw new Error(`获取使用统计失败: ${error.message}`);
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
      const subscriptionResult = await this.getUserSubscription(userId);

      if (!subscriptionResult.success) {
        return {
          success: false,
          hasPermission: false,
          message: '无法获取订阅信息',
        };
      }

      const plan = subscriptionResult.subscription.plan;
      const hasPermission = plan.features[feature] !== undefined ? plan.features[feature] : false;

      return {
        success: true,
        hasPermission,
        plan: plan.name,
        feature,
      };
    } catch (error) {
      console.error('检查用户权限错误:', error);
      return {
        success: false,
        hasPermission: false,
        message: error.message,
      };
    }
  }

  /**
   * 获取所有订阅计划
   * @returns {Object} 订阅计划列表
   */
  getAvailablePlans() {
    return {
      success: true,
      plans: Object.values(this.plans),
    };
  }

  /**
   * 处理Stripe Webhook
   * @param {Object} event - Stripe事件
   * @returns {Promise<Object>} 处理结果
   */
  async handleStripeWebhook(event) {
    try {
      switch (event.type) {
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(event.data.object);
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object);
          break;

        case 'invoice.payment_succeeded':
          await this.handlePaymentSucceeded(event.data.object);
          break;

        case 'invoice.payment_failed':
          await this.handlePaymentFailed(event.data.object);
          break;

        default:
          console.log(`未处理的事件类型: ${event.type}`);
      }

      return {
        success: true,
        message: '事件处理成功',
      };
    } catch (error) {
      console.error('处理Stripe Webhook错误:', error);
      throw new Error(`处理Webhook失败: ${error.message}`);
    }
  }

  /**
   * 更新订阅状态
   * @param {string} subscriptionId - 订阅ID
   * @param {string} status - 新状态
   */
  async updateSubscriptionStatus(subscriptionId, status) {
    try {
      await supabase
        .from('subscriptions')
        .update({
          status,
          is_active: status === 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('id', subscriptionId);
    } catch (error) {
      console.error('更新订阅状态错误:', error);
    }
  }

  /**
   * 处理订阅更新事件
   * @param {Object} subscription - Stripe订阅对象
   */
  async handleSubscriptionUpdated(subscription) {
    try {
      await supabase
        .from('subscriptions')
        .update({
          status: subscription.status,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          is_active: subscription.status === 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_subscription_id', subscription.id);
    } catch (error) {
      console.error('处理订阅更新错误:', error);
    }
  }

  /**
   * 处理订阅删除事件
   * @param {Object} subscription - Stripe订阅对象
   */
  async handleSubscriptionDeleted(subscription) {
    try {
      await supabase
        .from('subscriptions')
        .update({
          status: 'canceled',
          is_active: false,
          canceled_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_subscription_id', subscription.id);
    } catch (error) {
      console.error('处理订阅删除错误:', error);
    }
  }

  /**
   * 处理支付成功事件
   * @param {Object} invoice - Stripe发票对象
   */
  async handlePaymentSucceeded(invoice) {
    try {
      // 记录支付历史
      await supabase
        .from('payment_history')
        .insert({
          stripe_invoice_id: invoice.id,
          stripe_customer_id: invoice.customer,
          amount: invoice.amount_paid,
          currency: invoice.currency,
          status: 'succeeded',
          created_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('处理支付成功错误:', error);
    }
  }

  /**
   * 处理支付失败事件
   * @param {Object} invoice - Stripe发票对象
   */
  async handlePaymentFailed(invoice) {
    try {
      // 记录支付历史
      await supabase
        .from('payment_history')
        .insert({
          stripe_invoice_id: invoice.id,
          stripe_customer_id: invoice.customer,
          amount: invoice.amount_due,
          currency: invoice.currency,
          status: 'failed',
          created_at: new Date().toISOString(),
        });

      // 更新订阅状态为逾期
      await supabase
        .from('subscriptions')
        .update({
          status: 'past_due',
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_customer_id', invoice.customer)
        .eq('is_active', true);
    } catch (error) {
      console.error('处理支付失败错误:', error);
    }
  }
}

module.exports = new SubscriptionService();
