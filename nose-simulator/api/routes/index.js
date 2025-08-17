/**
 * API路由入口文件
 * 整合所有路由模块
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

// 导入路由模块
const authRoutes = require('./auth');
const imageRoutes = require('./images');
const simulationRoutes = require('./simulations');
const subscriptionRoutes = require('./subscriptions');
const notificationRoutes = require('./notifications');
const adminRoutes = require('./admin');

// 导入中间件
const { globalErrorHandler } = require('../middleware/errorHandler');
const { requestLogger } = require('../middleware/requestLogger');
const { maintenanceMiddleware } = require('../middleware/maintenanceMiddleware');

const router = express.Router();

/**
 * 配置全局中间件
 */

// 安全头部
router.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));

// 压缩响应
router.use(compression());

// CORS配置
router.use(cors({
  origin (origin, callback) {
    // 允许的域名列表
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:19006',
      'https://localhost:3000',
      'https://localhost:19006',
      process.env.FRONTEND_URL,
      process.env.EXPO_PUBLIC_API_URL,
    ].filter(Boolean);

    // 开发环境允许所有来源
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }

    // 生产环境检查来源
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('不允许的CORS来源'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
}));

// 全局速率限制
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 1000, // 每个IP最多1000个请求
  message: {
    success: false,
    message: '请求过于频繁，请稍后再试',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // 跳过健康检查和静态文件
    return req.path === '/health' || req.path.startsWith('/static/');
  },
});

router.use(globalLimiter);

// 请求日志
router.use(requestLogger);

// 维护模式检查
router.use(maintenanceMiddleware);

// JSON解析
router.use(express.json({
  limit: '50mb',
  verify: (req, res, buf) => {
    // 保存原始请求体用于webhook验证
    req.rawBody = buf;
  },
}));

router.use(express.urlencoded({
  extended: true,
  limit: '50mb',
}));

/**
 * API版本信息
 */
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: '鼻整形模拟器 API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    endpoints: {
      auth: '/api/auth',
      images: '/api/images',
      simulations: '/api/simulations',
      subscriptions: '/api/subscriptions',
      notifications: '/api/notifications',
      admin: '/api/admin',
    },
  });
});

/**
 * 健康检查端点
 */
router.get('/health', async (req, res) => {
  try {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    );

    // 检查数据库连接
    const { data, error } = await supabase
      .from('users')
      .select('count')
      .limit(1);

    const dbStatus = error ? 'error' : 'healthy';

    // 检查AI服务状态
    const aiStatus = {
      openai: process.env.OPENAI_API_KEY ? 'configured' : 'not_configured',
      gemini: process.env.GOOGLE_API_KEY ? 'configured' : 'not_configured',
    };

    // 检查存储服务
    const storageStatus = process.env.SUPABASE_URL ? 'healthy' : 'error';

    const healthData = {
      status: dbStatus === 'healthy' ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      services: {
        database: {
          status: dbStatus,
          responseTime: error ? null : 'fast',
        },
        storage: {
          status: storageStatus,
        },
        ai: aiStatus,
        cache: {
          status: 'healthy', // 简单状态，实际可以检查Redis等
        },
      },
    };

    const statusCode = healthData.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(healthData);
  } catch (error) {
    console.error('健康检查错误:', error);
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: '健康检查失败',
    });
  }
});

/**
 * 系统信息端点（仅开发环境）
 */
if (process.env.NODE_ENV === 'development') {
  router.get('/info', (req, res) => {
    res.json({
      success: true,
      data: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpuUsage: process.cpuUsage(),
        environment: process.env.NODE_ENV,
        timestamp: new Date().toISOString(),
      },
    });
  });
}

/**
 * 注册路由模块
 */
router.use('/auth', authRoutes);
router.use('/images', imageRoutes);
router.use('/simulations', simulationRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/notifications', notificationRoutes);
router.use('/admin', adminRoutes);

/**
 * 404处理
 */
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '请求的API端点不存在',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString(),
  });
});

/**
 * 全局错误处理
 */
router.use(globalErrorHandler);

/**
 * 优雅关闭处理
 */
process.on('SIGTERM', () => {
  console.log('收到SIGTERM信号，开始优雅关闭...');
  // 这里可以添加清理逻辑
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('收到SIGINT信号，开始优雅关闭...');
  // 这里可以添加清理逻辑
  process.exit(0);
});

// 未捕获的异常处理
process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
  // 记录错误日志
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason, 'at:', promise);
  // 记录错误日志
});

module.exports = router;
