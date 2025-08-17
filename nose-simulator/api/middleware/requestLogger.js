/**
 * 请求日志中间件模块
 * 记录API请求信息用于监控和调试
 */

const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * 请求日志中间件
 * 记录所有API请求的详细信息
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const requestLogger = async (req, res, next) => {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  // 添加请求ID到请求对象
  req.requestId = requestId;
  
  // 记录请求开始
  const requestInfo = {
    request_id: requestId,
    method: req.method,
    url: req.originalUrl || req.url,
    path: req.path,
    query: JSON.stringify(req.query),
    headers: JSON.stringify(sanitizeHeaders(req.headers)),
    ip_address: getClientIP(req),
    user_agent: req.get('User-Agent') || null,
    user_id: req.user?.id || null,
    body_size: req.get('Content-Length') || 0,
    timestamp: new Date().toISOString(),
  };

  // 监听响应完成事件
  const originalSend = res.send;
  res.send = function(data) {
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    // 记录响应信息
    const responseInfo = {
      request_id: requestId,
      status_code: res.statusCode,
      response_time: responseTime,
      response_size: Buffer.byteLength(data || '', 'utf8'),
      completed_at: new Date().toISOString(),
    };
    
    // 异步记录到数据库（不阻塞响应）
    logRequestResponse(requestInfo, responseInfo).catch(error => {
      console.error('请求日志记录失败:', error);
    });
    
    // 控制台日志（开发环境）
    if (process.env.NODE_ENV === 'development') {
      const logLevel = getLogLevel(res.statusCode);
      const logMessage = `${req.method} ${req.originalUrl} ${res.statusCode} ${responseTime}ms`;
      
      if (logLevel === 'error') {
        console.error(`❌ ${logMessage}`);
      } else if (logLevel === 'warn') {
        console.warn(`⚠️  ${logMessage}`);
      } else {
        console.log(`✅ ${logMessage}`);
      }
    }
    
    // 调用原始send方法
    originalSend.call(this, data);
  };
  
  next();
};

/**
 * 生成唯一请求ID
 * @returns {string} 请求ID
 */
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 清理敏感头部信息
 * @param {Object} headers - 原始头部
 * @returns {Object} 清理后的头部
 */
function sanitizeHeaders(headers) {
  const sanitized = { ...headers };
  
  // 移除敏感信息
  const sensitiveHeaders = [
    'authorization',
    'cookie',
    'x-api-key',
    'x-auth-token',
  ];
  
  sensitiveHeaders.forEach(header => {
    if (sanitized[header]) {
      sanitized[header] = '[REDACTED]';
    }
  });
  
  return sanitized;
}

/**
 * 获取客户端真实IP地址
 * @param {Object} req - Express请求对象
 * @returns {string} IP地址
 */
function getClientIP(req) {
  return req.ip ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    req.connection?.socket?.remoteAddress ||
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.headers['x-real-ip'] ||
    'unknown';
}

/**
 * 根据状态码确定日志级别
 * @param {number} statusCode - HTTP状态码
 * @returns {string} 日志级别
 */
function getLogLevel(statusCode) {
  if (statusCode >= 500) {
    return 'error';
  } else if (statusCode >= 400) {
    return 'warn';
  } else {
    return 'info';
  }
}

/**
 * 记录请求和响应信息到数据库
 * @param {Object} requestInfo - 请求信息
 * @param {Object} responseInfo - 响应信息
 */
async function logRequestResponse(requestInfo, responseInfo) {
  try {
    // 记录请求日志
    const { error: requestError } = await supabase
      .from('request_logs')
      .insert({
        ...requestInfo,
        ...responseInfo,
      });
    
    if (requestError) {
      console.error('请求日志插入失败:', requestError);
    }
    
    // 如果是错误响应，记录到错误日志表
    if (responseInfo.status_code >= 400) {
      const { error: errorLogError } = await supabase
        .from('error_logs')
        .insert({
          request_id: requestInfo.request_id,
          level: getLogLevel(responseInfo.status_code),
          message: `HTTP ${responseInfo.status_code} - ${requestInfo.method} ${requestInfo.url}`,
          details: JSON.stringify({
            request: requestInfo,
            response: responseInfo,
          }),
          timestamp: new Date().toISOString(),
        });
      
      if (errorLogError) {
        console.error('错误日志插入失败:', errorLogError);
      }
    }
  } catch (error) {
    console.error('日志记录异常:', error);
  }
}

/**
 * 请求统计中间件
 * 用于收集API使用统计信息
 */
const requestStats = async (req, res, next) => {
  try {
    // 更新API使用统计
    const endpoint = req.route?.path || req.path;
    const method = req.method;
    const userId = req.user?.id;
    
    if (userId) {
      // 记录用户API使用情况
      await supabase
        .from('api_usage_stats')
        .upsert({
          user_id: userId,
          endpoint: endpoint,
          method: method,
          count: 1,
          last_used: new Date().toISOString(),
        }, {
          onConflict: 'user_id,endpoint,method',
          ignoreDuplicates: false,
        });
    }
    
    // 记录全局统计
    await supabase
      .from('global_api_stats')
      .upsert({
        endpoint: endpoint,
        method: method,
        date: new Date().toISOString().split('T')[0],
        count: 1,
      }, {
        onConflict: 'endpoint,method,date',
        ignoreDuplicates: false,
      });
  } catch (error) {
    console.error('统计记录失败:', error);
  }
  
  next();
};

module.exports = {
  requestLogger,
  requestStats,
};