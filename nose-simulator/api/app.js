/**
 * API主入口文件
 * 配置Express服务器和所有路由
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config();

// 导入中间件
const { errorHandler, AppError } = require('./middleware/errorHandler');
const authMiddleware = require('./middleware/auth');
const validationMiddleware = require('./middleware/validation');
const uploadMiddleware = require('./middleware/upload');

// 导入路由
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const imageRoutes = require('./routes/image');
const simulationRoutes = require('./routes/simulation');
const systemRoutes = require('./routes/system');

// 导入服务
const DatabaseService = require('./services/databaseService');

/**
 * 创建Express应用
 */
const app = express();

/**
 * 基础中间件配置
 */

// 安全中间件
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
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

// CORS配置
const corsOptions = {
  origin (origin, callback) {
    // 允许的域名列表
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:19006', // Expo开发服务器
      'https://localhost:3000',
      process.env.FRONTEND_URL,
      process.env.EXPO_URL,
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
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

app.use(cors(corsOptions));

// 压缩响应
app.use(compression());

// 请求日志
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// 解析请求体
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

/**
 * 全局速率限制
 */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: process.env.NODE_ENV === 'development' ? 1000 : 100, // 开发环境更宽松
  message: {
    error: 'Too Many Requests',
    message: '请求过于频繁，请稍后再试',
    retryAfter: '15 minutes',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // 跳过健康检查和系统路由
    return req.path.startsWith('/api/system/health') || req.path.startsWith('/api/system/ping');
  },
});

app.use(globalLimiter);

/**
 * API路由前缀
 */
const API_PREFIX = '/api';

/**
 * 健康检查路由（在所有中间件之前）
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/ping', (req, res) => {
  res.status(200).json({ message: 'pong' });
});

/**
 * API路由配置
 */

// 认证路由（无需认证）
app.use(`${API_PREFIX}/auth`, authRoutes);

// 系统路由（部分需要认证）
app.use(`${API_PREFIX}/system`, systemRoutes);

// 需要认证的路由
app.use(`${API_PREFIX}/user`, authMiddleware.authenticate, userRoutes);
app.use(`${API_PREFIX}/images`, authMiddleware.authenticate, imageRoutes);
app.use(`${API_PREFIX}/simulations`, authMiddleware.authenticate, simulationRoutes);

/**
 * API文档路由
 */
app.get(`${API_PREFIX}/docs`, (req, res) => {
  res.json({
    name: 'Nose Simulator API',
    version: '1.0.0',
    description: '鼻整形模拟器API服务',
    endpoints: {
      auth: {
        'POST /api/auth/register': '用户注册',
        'POST /api/auth/login': '用户登录',
        'POST /api/auth/logout': '用户登出',
        'POST /api/auth/refresh': '刷新令牌',
        'POST /api/auth/forgot-password': '忘记密码',
        'POST /api/auth/reset-password': '重置密码',
        'POST /api/auth/verify-email': '验证邮箱',
        'POST /api/auth/resend-verification': '重新发送验证邮件',
      },
      user: {
        'GET /api/user/profile': '获取用户资料',
        'PUT /api/user/profile': '更新用户资料',
        'POST /api/user/avatar': '上传头像',
        'DELETE /api/user/avatar': '删除头像',
        'PUT /api/user/password': '修改密码',
        'GET /api/user/stats': '获取用户统计',
        'GET /api/user/activity': '获取活动历史',
        'DELETE /api/user/account': '删除账户',
      },
      images: {
        'POST /api/images/upload': '上传图像',
        'GET /api/images': '获取图像列表',
        'GET /api/images/:id': '获取图像详情',
        'DELETE /api/images/:id': '删除图像',
        'POST /api/images/:id/analyze': '分析图像',
      },
      simulations: {
        'POST /api/simulations': '创建模拟',
        'GET /api/simulations': '获取模拟列表',
        'GET /api/simulations/:id': '获取模拟详情',
        'PUT /api/simulations/:id/cancel': '取消模拟',
        'DELETE /api/simulations/:id': '删除模拟',
        'GET /api/simulations/presets': '获取预设列表',
        'GET /api/simulations/parameters': '获取参数配置',
      },
      system: {
        'GET /api/system/health': '健康检查',
        'GET /api/system/ping': 'Ping测试',
        'GET /api/system/version': '版本信息',
        'GET /api/system/status': '系统状态（需要认证）',
      },
    },
    authentication: {
      type: 'Bearer Token',
      header: 'Authorization: Bearer <token>',
    },
    rateLimit: {
      global: '100 requests per 15 minutes',
      auth: '5 requests per 15 minutes',
      upload: '10 requests per hour',
    },
  });
});

/**
 * 根路由
 */
app.get('/', (req, res) => {
  res.json({
    name: 'Nose Simulator API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    documentation: `${req.protocol}://${req.get('host')}${API_PREFIX}/docs`,
  });
});

/**
 * 404处理
 */
app.use('*', (req, res, next) => {
  const error = new AppError(
    `路由 ${req.originalUrl} 不存在`,
    404,
    'ROUTE_NOT_FOUND',
  );
  next(error);
});

/**
 * 全局错误处理
 */
app.use(errorHandler);

/**
 * 优雅关闭处理
 */
process.on('SIGTERM', () => {
  console.log('收到SIGTERM信号，开始优雅关闭...');
  server.close(() => {
    console.log('HTTP服务器已关闭');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('收到SIGINT信号，开始优雅关闭...');
  server.close(() => {
    console.log('HTTP服务器已关闭');
    process.exit(0);
  });
});

/**
 * 未捕获异常处理
 */
process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

/**
 * 启动服务器
 */
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, async () => {
  console.log('\n🚀 鼻整形模拟器API服务已启动');
  console.log(`📍 地址: http://${HOST}:${PORT}`);
  console.log(`🌍 环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📚 API文档: http://${HOST}:${PORT}${API_PREFIX}/docs`);
  console.log(`⚡ 健康检查: http://${HOST}:${PORT}/health`);

  // 测试数据库连接
  try {
    await DatabaseService.testConnection();
    console.log('✅ 数据库连接正常');
  } catch (error) {
    console.error('❌ 数据库连接失败:', error.message);
  }

  console.log('\n服务器启动完成，等待请求...');
});

// 导出app用于测试
module.exports = app;
