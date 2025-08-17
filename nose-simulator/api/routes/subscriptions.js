/**
 * 订阅管理路由
 * 处理用户订阅计划和计费相关的API端点
 */

const express = require('express');
const subscriptionController = require('../controllers/subscriptionController');
const authModule = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimitMiddleware = require('../middleware/rateLimiter');

const { authMiddleware } = authModule;

const router = express.Router();

/**
 * @route GET /api/subscriptions/plans
 * @desc 获取所有可用的订阅计划
 * @access Public
 */
router.get('/plans',
  subscriptionController.getAvailablePlans,
);

/**
 * @route GET /api/subscriptions/user
 * @desc 获取用户当前订阅信息
 * @access Private
 */
router.get('/user',
  authMiddleware.authenticate,
  subscriptionController.getUserSubscription,
);

/**
 * @route POST /api/subscriptions
 * @desc 创建新订阅
 * @access Private
 */
router.post('/',
  authMiddleware.authenticate,
  rateLimitMiddleware.subscriptionLimiter,
  validationMiddleware.validateCreateSubscription,
  subscriptionController.createSubscription,
);

/**
 * @route PUT /api/subscriptions/plan
 * @desc 更新用户的订阅计划
 * @access Private
 */
router.put('/plan',
  authMiddleware.authenticate,
  rateLimitMiddleware.subscriptionLimiter,
  validationMiddleware.validateUpdateSubscriptionPlan,
  subscriptionController.updateSubscriptionPlan,
);

/**
 * @route POST /api/subscriptions/cancel
 * @desc 取消订阅
 * @access Private
 */
router.post('/cancel',
  authMiddleware.authenticate,
  validationMiddleware.validateCancelSubscription,
  subscriptionController.cancelSubscription,
);

/**
 * @route POST /api/subscriptions/resume
 * @desc 恢复已取消的订阅
 * @access Private
 */
router.post('/resume',
  authMiddleware.authenticate,
  subscriptionController.resumeSubscription,
);

/**
 * @route GET /api/subscriptions/usage
 * @desc 获取用户使用统计信息
 * @access Private
 */
router.get('/usage',
  authMiddleware.authenticate,
  subscriptionController.getUserUsageStats,
);

/**
 * @route GET /api/subscriptions/permission/:feature
 * @desc 检查用户是否具有特定功能权限
 * @access Private
 */
router.get('/permission/:feature',
  authMiddleware.authenticate,
  validationMiddleware.validateFeaturePermission,
  subscriptionController.checkUserPermission,
);

/**
 * @route POST /api/subscriptions/payment/intent
 * @desc 创建支付意图
 * @access Private
 */
router.post('/payment/intent',
  authMiddleware.authenticate,
  rateLimitMiddleware.paymentLimiter,
  validationMiddleware.validateCreatePaymentIntent,
  subscriptionController.createPaymentIntent,
);

/**
 * @route POST /api/subscriptions/payment/confirm
 * @desc 确认支付并创建订阅记录
 * @access Private
 */
router.post('/payment/confirm',
  authMiddleware.authenticate,
  rateLimitMiddleware.paymentLimiter,
  validationMiddleware.validateConfirmPayment,
  subscriptionController.confirmPayment,
);

/**
 * @route POST /api/subscriptions/webhook/stripe
 * @desc 处理Stripe Webhook事件
 * @access Public (但需要验证签名)
 */
router.post('/webhook/stripe',
  express.raw({ type: 'application/json' }),
  subscriptionController.handleStripeWebhook,
);

/**
 * @route GET /api/subscriptions/history
 * @desc 获取用户订阅历史
 * @access Private
 */
router.get('/history',
  authMiddleware.authenticate,
  validationMiddleware.validateSubscriptionHistory,
  subscriptionController.getSubscriptionHistory,
);

/**
 * @route GET /api/subscriptions/billing
 * @desc 获取用户计费历史
 * @access Private
 */
router.get('/billing',
  authMiddleware.authenticate,
  validationMiddleware.validateBillingHistory,
  subscriptionController.getBillingHistory,
);

/**
 * @route GET /api/subscriptions/invoice/:invoiceId
 * @desc 获取特定发票详情
 * @access Private
 */
router.get('/invoice/:invoiceId',
  authMiddleware.authenticate,
  validationMiddleware.validateInvoiceId,
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const userId = req.user.id;

      // 检查Stripe是否已配置
      if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY === 'sk_test_dummy_key_for_development') {
        return res.status(503).json({
          success: false,
          message: 'Stripe服务未配置，无法获取发票信息',
        });
      }

      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

      // 获取发票信息
      const invoice = await stripe.invoices.retrieve(invoiceId);

      // 验证发票是否属于当前用户
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: user, error } = await supabase
        .from('users')
        .select('stripe_customer_id')
        .eq('id', userId)
        .single();

      if (error || !user || invoice.customer !== user.stripe_customer_id) {
        return res.status(404).json({
          success: false,
          message: '发票不存在或无权限访问',
        });
      }

      res.json({
        success: true,
        data: {
          id: invoice.id,
          number: invoice.number,
          status: invoice.status,
          amount: invoice.amount_paid,
          currency: invoice.currency,
          created: new Date(invoice.created * 1000).toISOString(),
          dueDate: invoice.due_date ? new Date(invoice.due_date * 1000).toISOString() : null,
          paidAt: invoice.status_transitions?.paid_at ? new Date(invoice.status_transitions.paid_at * 1000).toISOString() : null,
          hostedInvoiceUrl: invoice.hosted_invoice_url,
          invoicePdf: invoice.invoice_pdf,
          lines: invoice.lines.data.map(line => ({
            description: line.description,
            amount: line.amount,
            quantity: line.quantity,
            period: {
              start: new Date(line.period.start * 1000).toISOString(),
              end: new Date(line.period.end * 1000).toISOString(),
            },
          })),
        },
      });
    } catch (error) {
      console.error('获取发票详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取发票详情失败',
      });
    }
  },
);

/**
 * @route POST /api/subscriptions/invoice/:invoiceId/download
 * @desc 下载发票PDF
 * @access Private
 */
router.post('/invoice/:invoiceId/download',
  authMiddleware.authenticate,
  validationMiddleware.validateInvoiceId,
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const userId = req.user.id;

      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

      // 获取发票信息
      const invoice = await stripe.invoices.retrieve(invoiceId);

      // 验证发票是否属于当前用户
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: user, error } = await supabase
        .from('users')
        .select('stripe_customer_id')
        .eq('id', userId)
        .single();

      if (error || !user || invoice.customer !== user.stripe_customer_id) {
        return res.status(404).json({
          success: false,
          message: '发票不存在或无权限访问',
        });
      }

      if (!invoice.invoice_pdf) {
        return res.status(404).json({
          success: false,
          message: '发票PDF不可用',
        });
      }

      // 重定向到Stripe的PDF URL
      res.redirect(invoice.invoice_pdf);
    } catch (error) {
      console.error('下载发票错误:', error);
      res.status(500).json({
        success: false,
        message: '下载发票失败',
      });
    }
  },
);

/**
 * @route GET /api/subscriptions/admin/stats
 * @desc 获取管理员订阅统计信息
 * @access Private (Admin only)
 */
router.get('/admin/stats',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  async (req, res) => {
    try {
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 获取订阅统计
      const { data: subscriptions, error: subError } = await supabase
        .from('subscriptions')
        .select('status, plan_id, created_at, current_period_end')
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (subError) {
        console.error('获取订阅统计错误:', subError);
        return res.status(500).json({
          success: false,
          message: '获取订阅统计失败',
        });
      }

      // 获取用户统计
      const { data: users, error: userError } = await supabase
        .from('users')
        .select('created_at, subscription_status')
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (userError) {
        console.error('获取用户统计错误:', userError);
        return res.status(500).json({
          success: false,
          message: '获取用户统计失败',
        });
      }

      // 按状态统计订阅
      const statusStats = subscriptions.reduce((acc, sub) => {
        acc[sub.status] = (acc[sub.status] || 0) + 1;
        return acc;
      }, {});

      // 按计划统计订阅
      const planStats = subscriptions.reduce((acc, sub) => {
        acc[sub.plan_id] = (acc[sub.plan_id] || 0) + 1;
        return acc;
      }, {});

      // 计算收入（需要从Stripe获取实际数据）
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      const thirtyDaysAgo = Math.floor((Date.now() - 30 * 24 * 60 * 60 * 1000) / 1000);

      const charges = await stripe.charges.list({
        created: { gte: thirtyDaysAgo },
        limit: 100,
      });

      const totalRevenue = charges.data
        .filter(charge => charge.paid)
        .reduce((sum, charge) => sum + charge.amount, 0) / 100; // 转换为元

      // 按日期统计新用户（最近7天）
      const dailyNewUsers = {};
      for (let i = 6; i >= 0; i--) {
        const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const dateStr = date.toISOString().split('T')[0];
        dailyNewUsers[dateStr] = 0;
      }

      users.forEach(user => {
        const dateStr = user.created_at.split('T')[0];
        if (dailyNewUsers.hasOwnProperty(dateStr)) {
          dailyNewUsers[dateStr]++;
        }
      });

      // 计算转换率
      const totalUsers = users.length;
      const subscribedUsers = users.filter(user => user.subscription_status === 'active').length;
      const conversionRate = totalUsers > 0 ? (subscribedUsers / totalUsers * 100).toFixed(2) : 0;

      res.json({
        success: true,
        data: {
          subscriptions: {
            total: subscriptions.length,
            statusStats,
            planStats,
          },
          users: {
            total: totalUsers,
            subscribed: subscribedUsers,
            conversionRate: parseFloat(conversionRate),
            dailyNewUsers,
          },
          revenue: {
            total: totalRevenue,
            currency: 'USD',
          },
        },
      });
    } catch (error) {
      console.error('获取管理员统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取管理员统计失败',
      });
    }
  },
);

/**
 * @route GET /api/subscriptions/admin/users
 * @desc 获取用户订阅列表（管理员）
 * @access Private (Admin only)
 */
router.get('/admin/users',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  validationMiddleware.validateAdminUserList,
  async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        status = 'all',
        plan = 'all',
        search = '',
      } = req.query;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      let query = supabase
        .from('users')
        .select(`
          id,
          email,
          full_name,
          subscription_status,
          created_at,
          subscriptions (
            id,
            plan_id,
            status,
            current_period_start,
            current_period_end,
            created_at
          )
        `, { count: 'exact' });

      // 搜索过滤
      if (search) {
        query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
      }

      // 状态过滤
      if (status !== 'all') {
        query = query.eq('subscription_status', status);
      }

      // 分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: users, error, count } = await query;

      if (error) {
        console.error('获取用户列表错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取用户列表失败',
        });
      }

      // 如果指定了计划过滤，需要在应用层过滤
      let filteredUsers = users;
      if (plan !== 'all') {
        filteredUsers = users.filter(user =>
          user.subscriptions && user.subscriptions.some(sub => sub.plan_id === plan),
        );
      }

      res.json({
        success: true,
        data: filteredUsers,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: plan !== 'all' ? filteredUsers.length : count,
          totalPages: Math.ceil((plan !== 'all' ? filteredUsers.length : count) / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取用户列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取用户列表失败',
      });
    }
  },
);

/**
 * @route PUT /api/subscriptions/admin/user/:userId
 * @desc 管理员更新用户订阅状态
 * @access Private (Admin only)
 */
router.put('/admin/user/:userId',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  validationMiddleware.validateAdminUpdateUser,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { subscriptionStatus, notes } = req.body;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 更新用户订阅状态
      const { data: updatedUser, error } = await supabase
        .from('users')
        .update({
          subscription_status: subscriptionStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        console.error('更新用户状态错误:', error);
        return res.status(500).json({
          success: false,
          message: '更新用户状态失败',
        });
      }

      // 记录管理员操作日志
      await supabase
        .from('admin_logs')
        .insert({
          admin_id: req.user.id,
          action: 'update_user_subscription',
          target_user_id: userId,
          details: {
            old_status: updatedUser.subscription_status,
            new_status: subscriptionStatus,
            notes,
          },
          created_at: new Date().toISOString(),
        });

      res.json({
        success: true,
        data: updatedUser,
        message: '用户订阅状态已更新',
      });
    } catch (error) {
      console.error('更新用户状态错误:', error);
      res.status(500).json({
        success: false,
        message: '更新用户状态失败',
      });
    }
  },
);

module.exports = router;
