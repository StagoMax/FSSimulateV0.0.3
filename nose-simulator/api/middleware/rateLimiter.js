/**
 * 速率限制中间件
 * 防止API滥用和保护服务器资源
 */

const rateLimit = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 通用速率限制配置
 */
const createRateLimiter = (options = {}) => {
  const defaultOptions = {
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100, // 最大请求次数
    message: {
      success: false,
      message: '请求过于频繁，请稍后再试',
      code: 'TOO_MANY_REQUESTS',
    },
    standardHeaders: true, // 返回速率限制信息在 `RateLimit-*` 头中
    legacyHeaders: false, // 禁用 `X-RateLimit-*` 头
    skip: (req) => {
      // 跳过健康检查和静态资源
      return req.path === '/health' || req.path.startsWith('/static/');
    },
    keyGenerator: (req) => {
      // 优先使用用户ID，其次使用IP地址
      return req.userId || req.ip;
    },
  };

  return rateLimit({ ...defaultOptions, ...options });
};

/**
 * 认证相关的速率限制
 */
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 10, // 最大10次认证尝试
  message: {
    success: false,
    message: '认证尝试过于频繁，请15分钟后再试',
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
  },
  skipSuccessfulRequests: true, // 成功的请求不计入限制
});

/**
 * 登录速率限制
 */
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 5, // 最大5次登录尝试
  message: {
    success: false,
    message: '登录尝试过于频繁，请15分钟后再试',
    code: 'LOGIN_RATE_LIMIT_EXCEEDED',
  },
  skipSuccessfulRequests: true,
});

/**
 * 注册速率限制
 */
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 3, // 最大3次注册尝试
  message: {
    success: false,
    message: '注册尝试过于频繁，请1小时后再试',
    code: 'REGISTER_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 密码重置速率限制
 */
const passwordResetLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 3, // 最大3次密码重置请求
  message: {
    success: false,
    message: '密码重置请求过于频繁，请1小时后再试',
    code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 图像上传速率限制
 */
const uploadLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 50, // 最大50次上传
  message: {
    success: false,
    message: '上传请求过于频繁，请1小时后再试',
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * AI模拟速率限制
 */
const simulationLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 20, // 最大20次模拟请求
  message: {
    success: false,
    message: 'AI模拟请求过于频繁，请1小时后再试',
    code: 'SIMULATION_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 推送通知速率限制
 */
const notificationLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 100, // 最大100次推送请求
  message: {
    success: false,
    message: '推送通知请求过于频繁，请1小时后再试',
    code: 'NOTIFICATION_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 管理员操作速率限制
 */
const adminLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 200, // 最大200次管理员操作
  message: {
    success: false,
    message: '管理员操作过于频繁，请1小时后再试',
    code: 'ADMIN_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 基于用户订阅的动态速率限制
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const subscriptionBasedLimiter = async (req, res, next) => {
  try {
    if (!req.user) {
      return next();
    }

    const user = req.user;
    let maxRequests = 100; // 默认限制
    const windowMs = 60 * 60 * 1000; // 1小时

    // 根据订阅计划调整限制
    switch (user.subscription_plan) {
      case 'free':
        maxRequests = 50;
        break;
      case 'premium':
        maxRequests = 200;
        break;
      case 'pro':
        maxRequests = 500;
        break;
      default:
        maxRequests = 100;
    }

    // 检查当前时间窗口内的请求次数
    const windowStart = new Date(Date.now() - windowMs);

    const { data: requestCount, error } = await supabase
      .from('api_requests')
      .select('id', { count: 'exact' })
      .eq('user_id', user.id)
      .gte('created_at', windowStart.toISOString());

    if (error) {
      console.error('速率限制检查错误:', error);
      return next();
    }

    const currentRequests = requestCount || 0;

    if (currentRequests >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: `您的${user.subscription_plan}计划已达到每小时${maxRequests}次请求限制`,
        code: 'SUBSCRIPTION_RATE_LIMIT_EXCEEDED',
        details: {
          plan: user.subscription_plan,
          limit: maxRequests,
          current: currentRequests,
          resetTime: new Date(Date.now() + windowMs).toISOString(),
        },
      });
    }

    // 记录API请求
    await supabase
      .from('api_requests')
      .insert({
        user_id: user.id,
        endpoint: req.path,
        method: req.method,
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
        created_at: new Date().toISOString(),
      });

    // 添加速率限制头信息
    res.set({
      'X-RateLimit-Limit': maxRequests,
      'X-RateLimit-Remaining': Math.max(0, maxRequests - currentRequests - 1),
      'X-RateLimit-Reset': new Date(Date.now() + windowMs).toISOString(),
    });

    next();
  } catch (error) {
    console.error('订阅速率限制错误:', error);
    next();
  }
};

/**
 * AI模拟专用速率限制
 * 基于用户订阅和月度限制
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const simulationUsageLimiter = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: '未认证的请求',
        code: 'UNAUTHORIZED',
      });
    }

    const user = req.user;

    // 检查月度使用限制
    if (user.monthly_simulations_used >= user.monthly_simulations_limit) {
      return res.status(429).json({
        success: false,
        message: '已达到本月模拟次数限制',
        code: 'MONTHLY_SIMULATION_LIMIT_EXCEEDED',
        details: {
          used: user.monthly_simulations_used,
          limit: user.monthly_simulations_limit,
          plan: user.subscription_plan,
        },
      });
    }

    // 检查每日限制
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: todaySimulations, error } = await supabase
      .from('simulations')
      .select('id', { count: 'exact' })
      .eq('user_id', user.id)
      .gte('created_at', today.toISOString());

    if (error) {
      console.error('每日模拟限制检查错误:', error);
      return next();
    }

    const dailyCount = todaySimulations || 0;
    let dailyLimit = 5; // 默认每日限制

    switch (user.subscription_plan) {
      case 'free':
        dailyLimit = 3;
        break;
      case 'premium':
        dailyLimit = 10;
        break;
      case 'pro':
        dailyLimit = 25;
        break;
    }

    if (dailyCount >= dailyLimit) {
      return res.status(429).json({
        success: false,
        message: '已达到今日模拟次数限制',
        code: 'DAILY_SIMULATION_LIMIT_EXCEEDED',
        details: {
          used: dailyCount,
          limit: dailyLimit,
          plan: user.subscription_plan,
        },
      });
    }

    next();
  } catch (error) {
    console.error('模拟使用限制错误:', error);
    next();
  }
};

/**
 * 管理员通知速率限制
 */
const adminNotificationLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 100, // 最大100次管理员通知请求
  message: {
    success: false,
    message: '管理员通知请求过于频繁，请1小时后再试',
    code: 'ADMIN_NOTIFICATION_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 管理员测试功能速率限制
 */
const adminTestLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 50, // 最大50次测试请求
  message: {
    success: false,
    message: '管理员测试请求过于频繁，请1小时后再试',
    code: 'ADMIN_TEST_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 管理员导出功能速率限制
 */
const adminExportLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 20, // 最大20次导出请求
  message: {
    success: false,
    message: '管理员导出请求过于频繁，请1小时后再试',
    code: 'ADMIN_EXPORT_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 管理员报告生成速率限制
 */
const adminReportLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 30, // 最大30次报告生成请求
  message: {
    success: false,
    message: '管理员报告生成请求过于频繁，请1小时后再试',
    code: 'ADMIN_REPORT_RATE_LIMIT_EXCEEDED',
  },
});

/**
 * 管理员备份功能速率限制
 */
const adminBackupLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 10, // 最大10次备份请求
  message: {
    success: false,
    message: '管理员备份请求过于频繁，请1小时后再试',
    code: 'ADMIN_BACKUP_RATE_LIMIT_EXCEEDED',
  },
});

module.exports = {
  createRateLimiter,
  authLimiter,
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
  uploadLimiter,
  simulationLimiter,
  notificationLimiter,
  adminLimiter,
  adminNotificationLimiter,
  adminTestLimiter,
  adminExportLimiter,
  adminReportLimiter,
  adminBackupLimiter,
  subscriptionBasedLimiter,
  subscriptionLimiter: subscriptionBasedLimiter, // 别名
  simulationUsageLimiter,
  paymentLimiter: createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 10, // 最大10次支付请求
    message: {
      success: false,
      message: '支付请求过于频繁，请15分钟后再试',
      code: 'PAYMENT_RATE_LIMIT_EXCEEDED',
    },
  }),
};
