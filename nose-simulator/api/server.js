/**
 * Express服务器主文件
 * 鼻整形模拟器后端API服务器
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// 导入路由
const apiRoutes = require('./routes/index');

// 创建Express应用
const app = express();

// 设置端口
const PORT = process.env.PORT || 3001;

/**
 * 环境变量验证
 */
function validateEnvironment() {
  const requiredEnvVars = [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'JWT_SECRET',
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    console.error('❌ 缺少必需的环境变量:');
    missingVars.forEach(varName => {
      console.error(`   - ${varName}`);
    });
    process.exit(1);
  }

  // 可选环境变量警告
  const optionalVars = [
    'OPENAI_API_KEY',
    'GOOGLE_API_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
  ];

  const missingOptionalVars = optionalVars.filter(varName => !process.env[varName]);

  if (missingOptionalVars.length > 0) {
    console.warn('⚠️  缺少可选环境变量（某些功能可能不可用）:');
    missingOptionalVars.forEach(varName => {
      console.warn(`   - ${varName}`);
    });
  }

  console.log('✅ 环境变量验证通过');
}

/**
 * 创建必要的目录
 */
function createDirectories() {
  const directories = [
    path.join(__dirname, 'uploads'),
    path.join(__dirname, 'uploads/temp'),
    path.join(__dirname, 'uploads/images'),
    path.join(__dirname, 'uploads/thumbnails'),
    path.join(__dirname, 'logs'),
    path.join(__dirname, 'backups'),
  ];

  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`📁 创建目录: ${dir}`);
    }
  });
}

/**
 * 数据库连接测试
 */
async function testDatabaseConnection() {
  try {
    const { createClient } = require('@supabase/supabase-js');
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    );

    const { data, error } = await supabase
      .from('users')
      .select('count')
      .limit(1);

    if (error) {
      throw error;
    }

    console.log('✅ 数据库连接成功');
  } catch (error) {
    console.error('❌ 数据库连接失败:', error.message);
    process.exit(1);
  }
}

/**
 * AI服务状态检查
 */
function checkAIServices() {
  const services = [];

  if (process.env.OPENAI_API_KEY) {
    services.push('OpenAI DALL-E 3');
  }

  if (process.env.GOOGLE_API_KEY) {
    services.push('Google Gemini Pro Vision');
  }

  if (services.length > 0) {
    console.log('🤖 可用的AI服务:', services.join(', '));
  } else {
    console.warn('⚠️  没有配置AI服务API密钥');
  }
}

/**
 * 支付服务状态检查
 */
function checkPaymentServices() {
  if (process.env.STRIPE_SECRET_KEY) {
    console.log('💳 Stripe支付服务已配置');
  } else {
    console.warn('⚠️  Stripe支付服务未配置');
  }
}

/**
 * 信任代理设置（用于负载均衡器）
 */
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

/**
 * 静态文件服务
 */
app.use('/static', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '1d',
  etag: true,
  lastModified: true,
}));

/**
 * API路由
 */
app.use('/api', apiRoutes);

/**
 * 根路径重定向到API信息
 */
app.get('/', (req, res) => {
  res.redirect('/api');
});

/**
 * 启动服务器
 */
async function startServer() {
  try {
    console.log('🚀 启动鼻整形模拟器API服务器...');
    console.log('📋 环境:', process.env.NODE_ENV || 'development');

    // 验证环境变量
    validateEnvironment();

    // 创建必要目录
    createDirectories();

    // 测试数据库连接
    await testDatabaseConnection();

    // 检查服务状态
    checkAIServices();
    checkPaymentServices();

    // 启动HTTP服务器
    const server = app.listen(PORT, () => {
      console.log('\n🎉 服务器启动成功!');
      console.log(`📡 API地址: http://localhost:${PORT}/api`);
      console.log(`🏥 健康检查: http://localhost:${PORT}/api/health`);
      console.log(`📁 静态文件: http://localhost:${PORT}/static`);

      if (process.env.NODE_ENV === 'development') {
        console.log(`ℹ️  系统信息: http://localhost:${PORT}/api/info`);
      }

      console.log('\n📚 可用的API端点:');
      console.log('   - 认证: /api/auth');
      console.log('   - 图像: /api/images');
      console.log('   - 模拟: /api/simulations');
      console.log('   - 订阅: /api/subscriptions');
      console.log('   - 通知: /api/notifications');
      console.log('   - 管理: /api/admin');
      console.log('\n✨ 服务器就绪，等待请求...');
    });

    // 优雅关闭处理
    const gracefulShutdown = (signal) => {
      console.log(`\n📡 收到${signal}信号，开始优雅关闭...`);

      server.close((err) => {
        if (err) {
          console.error('❌ 服务器关闭错误:', err);
          process.exit(1);
        }

        console.log('✅ HTTP服务器已关闭');

        // 这里可以添加其他清理逻辑
        // 例如：关闭数据库连接、清理临时文件等

        console.log('👋 服务器已优雅关闭');
        process.exit(0);
      });

      // 强制关闭超时
      setTimeout(() => {
        console.error('❌ 强制关闭服务器（超时）');
        process.exit(1);
      }, 10000);
    };

    // 注册信号处理器
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // 未捕获异常处理
    process.on('uncaughtException', (error) => {
      console.error('❌ 未捕获的异常:', error);

      // 记录错误到日志文件
      const logPath = path.join(__dirname, 'logs', 'error.log');
      const errorLog = `${new Date().toISOString()} - 未捕获异常: ${error.stack}\n`;

      fs.appendFileSync(logPath, errorLog);

      // 优雅关闭
      gracefulShutdown('UNCAUGHT_EXCEPTION');
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ 未处理的Promise拒绝:', reason, 'at:', promise);

      // 记录错误到日志文件
      const logPath = path.join(__dirname, 'logs', 'error.log');
      const errorLog = `${new Date().toISOString()} - 未处理Promise拒绝: ${reason}\n`;

      fs.appendFileSync(logPath, errorLog);
    });

  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

// 启动服务器
if (require.main === module) {
  startServer();
}

module.exports = app;
