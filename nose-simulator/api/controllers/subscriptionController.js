/**
 * 订阅管理控制器
 * 处理用户订阅计划和计费相关的API端点
 */

const subscriptionService = require('../services/subscriptionService');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

/**
 * 订阅控制器类
 */
class SubscriptionController {
  /**
   * 获取用户当前订阅信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserSubscription(req, res) {
    try {
      const userId = req.user.id;
      
      // 获取用户订阅信息
      const subscription = await subscriptionService.getUserSubscription(userId);
      
      res.json({
        success: true,
        data: subscription
      });
    } catch (error) {
      console.error('获取用户订阅信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取订阅信息失败'
      });
    }
  }

  /**
   * 获取所有可用的订阅计划
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getAvailablePlans(req, res) {
    try {
      // 获取可用计划
      const plans = subscriptionService.getAvailablePlans();
      
      res.json({
        success: true,
        data: plans
      });
    } catch (error) {
      console.error('获取可用计划错误:', error);
      res.status(500).json({
        success: false,
        message: '获取可用计划失败'
      });
    }
  }

  /**
   * 创建订阅
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async createSubscription(req, res) {
    try {
      const userId = req.user.id;
      const { planId, paymentMethodId } = req.body;
      
      // 验证必填字段
      if (!planId || !paymentMethodId) {
        return res.status(400).json({
          success: false,
          message: '计划ID和支付方式ID为必填项'
        });
      }
      
      // 验证计划是否存在
      const plans = subscriptionService.getAvailablePlans();
      const selectedPlan = plans.find(plan => plan.id === planId);
      
      if (!selectedPlan) {
        return res.status(400).json({
          success: false,
          message: '无效的订阅计划'
        });
      }
      
      // 检查用户是否已有活跃订阅
      const currentSubscription = await subscriptionService.getUserSubscription(userId);
      
      if (currentSubscription.plan !== 'free' && currentSubscription.status === 'active') {
        return res.status(400).json({
          success: false,
          message: '您已有活跃的订阅计划'
        });
      }
      
      // 创建订阅
      const subscription = await subscriptionService.createSubscription(
        userId,
        planId,
        paymentMethodId
      );
      
      res.status(201).json({
        success: true,
        message: '订阅创建成功',
        data: subscription
      });
    } catch (error) {
      console.error('创建订阅错误:', error);
      
      if (error.type === 'StripeCardError') {
        return res.status(400).json({
          success: false,
          message: '支付失败：' + error.message
        });
      }
      
      if (error.message.includes('已有订阅') || error.message.includes('无效')) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }
      
      res.status(500).json({
        success: false,
        message: '创建订阅失败'
      });
    }
  }

  /**
   * 取消订阅
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async cancelSubscription(req, res) {
    try {
      const userId = req.user.id;
      const { immediate = false } = req.body;
      
      // 取消订阅
      const result = await subscriptionService.cancelSubscription(userId, immediate);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '取消订阅失败'
        });
      }
      
      res.json({
        success: true,
        message: immediate ? '订阅已立即取消' : '订阅将在当前周期结束时取消',
        data: result.subscription
      });
    } catch (error) {
      console.error('取消订阅错误:', error);
      res.status(500).json({
        success: false,
        message: '取消订阅失败'
      });
    }
  }

  /**
   * 恢复订阅
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async resumeSubscription(req, res) {
    try {
      const userId = req.user.id;
      
      // 恢复订阅
      const result = await subscriptionService.resumeSubscription(userId);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '恢复订阅失败'
        });
      }
      
      res.json({
        success: true,
        message: '订阅已恢复',
        data: result.subscription
      });
    } catch (error) {
      console.error('恢复订阅错误:', error);
      res.status(500).json({
        success: false,
        message: '恢复订阅失败'
      });
    }
  }

  /**
   * 更新订阅计划
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateSubscriptionPlan(req, res) {
    try {
      const userId = req.user.id;
      const { newPlanId } = req.body;
      
      // 验证必填字段
      if (!newPlanId) {
        return res.status(400).json({
          success: false,
          message: '新计划ID为必填项'
        });
      }
      
      // 验证计划是否存在
      const plans = subscriptionService.getAvailablePlans();
      const newPlan = plans.find(plan => plan.id === newPlanId);
      
      if (!newPlan) {
        return res.status(400).json({
          success: false,
          message: '无效的订阅计划'
        });
      }
      
      // 更新订阅计划
      const result = await subscriptionService.updateSubscriptionPlan(userId, newPlanId);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '更新订阅计划失败'
        });
      }
      
      res.json({
        success: true,
        message: '订阅计划更新成功',
        data: result.subscription
      });
    } catch (error) {
      console.error('更新订阅计划错误:', error);
      
      if (error.type === 'StripeCardError') {
        return res.status(400).json({
          success: false,
          message: '支付失败：' + error.message
        });
      }
      
      res.status(500).json({
        success: false,
        message: '更新订阅计划失败'
      });
    }
  }

  /**
   * 获取用户使用统计
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserUsageStats(req, res) {
    try {
      const userId = req.user.id;
      
      // 获取使用统计
      const stats = await subscriptionService.getUserUsageStats(userId);
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('获取用户使用统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取使用统计失败'
      });
    }
  }

  /**
   * 检查用户权限
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async checkUserPermission(req, res) {
    try {
      const userId = req.user.id;
      const { feature } = req.params;
      
      if (!feature) {
        return res.status(400).json({
          success: false,
          message: '功能名称为必填项'
        });
      }
      
      // 检查用户权限
      const permission = await subscriptionService.checkUserPermission(userId, feature);
      
      res.json({
        success: true,
        data: permission
      });
    } catch (error) {
      console.error('检查用户权限错误:', error);
      res.status(500).json({
        success: false,
        message: '检查权限失败'
      });
    }
  }

  /**
   * 创建支付意图
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async createPaymentIntent(req, res) {
    try {
      const userId = req.user.id;
      const { planId } = req.body;
      
      // 验证必填字段
      if (!planId) {
        return res.status(400).json({
          success: false,
          message: '计划ID为必填项'
        });
      }
      
      // 验证计划是否存在
      const plans = subscriptionService.getAvailablePlans();
      const selectedPlan = plans.find(plan => plan.id === planId);
      
      if (!selectedPlan) {
        return res.status(400).json({
          success: false,
          message: '无效的订阅计划'
        });
      }
      
      // 获取用户信息
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
      
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('email, full_name')
        .eq('id', userId)
        .single();
      
      if (userError || !user) {
        return res.status(404).json({
          success: false,
          message: '用户不存在'
        });
      }
      
      // 创建支付意图
      const paymentIntent = await stripe.paymentIntents.create({
        amount: selectedPlan.price * 100, // 转换为分
        currency: 'usd',
        metadata: {
          userId,
          planId,
          userEmail: user.email
        },
        description: `${selectedPlan.name} 订阅 - ${user.full_name || user.email}`
      });
      
      res.json({
        success: true,
        data: {
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
          amount: selectedPlan.price,
          currency: 'USD',
          plan: selectedPlan
        }
      });
    } catch (error) {
      console.error('创建支付意图错误:', error);
      res.status(500).json({
        success: false,
        message: '创建支付意图失败'
      });
    }
  }

  /**
   * 确认支付并创建订阅
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async confirmPayment(req, res) {
    try {
      const userId = req.user.id;
      const { paymentIntentId } = req.body;
      
      // 验证必填字段
      if (!paymentIntentId) {
        return res.status(400).json({
          success: false,
          message: '支付意图ID为必填项'
        });
      }
      
      // 获取支付意图
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      
      if (paymentIntent.status !== 'succeeded') {
        return res.status(400).json({
          success: false,
          message: '支付尚未完成'
        });
      }
      
      // 验证用户ID
      if (paymentIntent.metadata.userId !== userId) {
        return res.status(403).json({
          success: false,
          message: '无权限访问此支付'
        });
      }
      
      const planId = paymentIntent.metadata.planId;
      
      // 创建订阅记录
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
      
      const subscriptionData = {
        user_id: userId,
        plan_id: planId,
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30天后
        stripe_payment_intent_id: paymentIntentId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .insert(subscriptionData)
        .select()
        .single();
      
      if (error) {
        console.error('创建订阅记录错误:', error);
        return res.status(500).json({
          success: false,
          message: '创建订阅记录失败'
        });
      }
      
      res.json({
        success: true,
        message: '支付确认成功，订阅已激活',
        data: subscription
      });
    } catch (error) {
      console.error('确认支付错误:', error);
      res.status(500).json({
        success: false,
        message: '确认支付失败'
      });
    }
  }

  /**
   * 处理Stripe Webhook
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async handleStripeWebhook(req, res) {
    try {
      const sig = req.headers['stripe-signature'];
      const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
      
      if (!endpointSecret) {
        console.error('Stripe webhook secret 未配置');
        return res.status(400).json({
          success: false,
          message: 'Webhook secret 未配置'
        });
      }
      
      let event;
      
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
      } catch (err) {
        console.error('Webhook 签名验证失败:', err.message);
        return res.status(400).json({
          success: false,
          message: 'Webhook 签名验证失败'
        });
      }
      
      // 处理webhook事件
      const result = await subscriptionService.handleStripeWebhook(event);
      
      if (!result.success) {
        console.error('处理webhook事件失败:', result.message);
        return res.status(400).json({
          success: false,
          message: result.message
        });
      }
      
      res.json({
        success: true,
        message: 'Webhook 处理成功'
      });
    } catch (error) {
      console.error('处理Stripe Webhook错误:', error);
      res.status(500).json({
        success: false,
        message: '处理Webhook失败'
      });
    }
  }

  /**
   * 获取订阅历史
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSubscriptionHistory(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 20,
        sortBy = 'created_at',
        sortOrder = 'desc'
      } = req.query;
      
      // 获取订阅历史
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
      
      const offset = (parseInt(page) - 1) * parseInt(limit);
      
      const { data: subscriptions, error, count } = await supabase
        .from('subscriptions')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + parseInt(limit) - 1);
      
      if (error) {
        console.error('获取订阅历史错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取订阅历史失败'
        });
      }
      
      res.json({
        success: true,
        data: subscriptions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('获取订阅历史错误:', error);
      res.status(500).json({
        success: false,
        message: '获取订阅历史失败'
      });
    }
  }

  /**
   * 获取计费历史
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getBillingHistory(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 20
      } = req.query;
      
      // 获取用户的Stripe客户ID
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      );
      
      const { data: subscription, error } = await supabase
        .from('subscriptions')
        .select('stripe_customer_id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      
      if (error || !subscription?.stripe_customer_id) {
        return res.json({
          success: true,
          data: [],
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: 0,
            totalPages: 0
          }
        });
      }
      
      // 从Stripe获取发票历史
      const invoices = await stripe.invoices.list({
        customer: subscription.stripe_customer_id,
        limit: parseInt(limit),
        starting_after: page > 1 ? undefined : undefined // 简化分页处理
      });
      
      const billingHistory = invoices.data.map(invoice => ({
        id: invoice.id,
        amount: invoice.amount_paid / 100, // 转换为元
        currency: invoice.currency.toUpperCase(),
        status: invoice.status,
        description: invoice.description || '订阅费用',
        paidAt: invoice.status_transitions.paid_at ? new Date(invoice.status_transitions.paid_at * 1000).toISOString() : null,
        createdAt: new Date(invoice.created * 1000).toISOString(),
        invoiceUrl: invoice.hosted_invoice_url
      }));
      
      res.json({
        success: true,
        data: billingHistory,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: invoices.data.length,
          hasMore: invoices.has_more
        }
      });
    } catch (error) {
      console.error('获取计费历史错误:', error);
      res.status(500).json({
        success: false,
        message: '获取计费历史失败'
      });
    }
  }
}

module.exports = new SubscriptionController();