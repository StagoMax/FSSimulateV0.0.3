/**
 * 错误处理中间件
 * 统一处理应用程序中的错误
 */

const { validationResult } = require('express-validator');

/**
 * 验证错误处理中间件
 * 处理express-validator的验证错误
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value,
    }));

    return res.status(400).json({
      success: false,
      message: '请求参数验证失败',
      errors: errorMessages,
      code: 'VALIDATION_ERROR',
    });
  }

  next();
};

/**
 * 全局错误处理中间件
 * 处理所有未捕获的错误
 * @param {Error} error - 错误对象
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const globalErrorHandler = (error, req, res, next) => {
  // 记录错误日志
  console.error('全局错误处理器捕获错误:', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.userId || 'anonymous',
    timestamp: new Date().toISOString(),
  });

  // 如果响应已经发送，则交给Express默认错误处理器
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = 500;
  let message = '服务器内部错误';
  let code = 'INTERNAL_SERVER_ERROR';
  let details = null;

  // 根据错误类型设置响应
  switch (error.name) {
    case 'ValidationError':
      statusCode = 400;
      message = '数据验证失败';
      code = 'VALIDATION_ERROR';
      details = error.details || error.message;
      break;

    case 'UnauthorizedError':
    case 'JsonWebTokenError':
      statusCode = 401;
      message = '认证失败';
      code = 'UNAUTHORIZED';
      break;

    case 'TokenExpiredError':
      statusCode = 401;
      message = '令牌已过期';
      code = 'TOKEN_EXPIRED';
      break;

    case 'ForbiddenError':
      statusCode = 403;
      message = '权限不足';
      code = 'FORBIDDEN';
      break;

    case 'NotFoundError':
      statusCode = 404;
      message = '资源未找到';
      code = 'NOT_FOUND';
      break;

    case 'ConflictError':
      statusCode = 409;
      message = '资源冲突';
      code = 'CONFLICT';
      break;

    case 'TooManyRequestsError':
      statusCode = 429;
      message = '请求过于频繁';
      code = 'TOO_MANY_REQUESTS';
      break;

    case 'PayloadTooLargeError':
      statusCode = 413;
      message = '请求体过大';
      code = 'PAYLOAD_TOO_LARGE';
      break;

    case 'UnsupportedMediaTypeError':
      statusCode = 415;
      message = '不支持的媒体类型';
      code = 'UNSUPPORTED_MEDIA_TYPE';
      break;

    case 'DatabaseError':
      statusCode = 500;
      message = '数据库操作失败';
      code = 'DATABASE_ERROR';
      break;

    case 'ExternalServiceError':
      statusCode = 502;
      message = '外部服务错误';
      code = 'EXTERNAL_SERVICE_ERROR';
      break;

    case 'ServiceUnavailableError':
      statusCode = 503;
      message = '服务暂时不可用';
      code = 'SERVICE_UNAVAILABLE';
      break;

    default:
      // 检查是否是自定义错误
      if (error.statusCode) {
        statusCode = error.statusCode;
        message = error.message || message;
        code = error.code || code;
        details = error.details;
      } else if (error.message) {
        message = error.message;
      }
      break;
  }

  // 在开发环境中包含错误堆栈
  const response = {
    success: false,
    message,
    code,
    timestamp: new Date().toISOString(),
  };

  if (details) {
    response.details = details;
  }

  if (process.env.NODE_ENV === 'development') {
    response.stack = error.stack;
    response.error = {
      name: error.name,
      message: error.message,
    };
  }

  res.status(statusCode).json(response);
};

/**
 * 404错误处理中间件
 * 处理未找到的路由
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const notFoundHandler = (req, res, next) => {
  const error = new Error(`路由未找到: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  error.code = 'ROUTE_NOT_FOUND';
  next(error);
};

/**
 * 异步错误包装器
 * 包装异步路由处理器以捕获Promise拒绝
 * @param {Function} fn - 异步函数
 * @returns {Function} 包装后的函数
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * 创建自定义错误
 * @param {string} message - 错误消息
 * @param {number} statusCode - HTTP状态码
 * @param {string} code - 错误代码
 * @param {any} details - 错误详情
 * @returns {Error} 自定义错误对象
 */
const createError = (message, statusCode = 500, code = 'CUSTOM_ERROR', details = null) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
};

/**
 * 常用错误创建函数
 */
const errors = {
  badRequest: (message = '请求参数错误', details = null) =>
    createError(message, 400, 'BAD_REQUEST', details),

  unauthorized: (message = '未授权访问', details = null) =>
    createError(message, 401, 'UNAUTHORIZED', details),

  forbidden: (message = '权限不足', details = null) =>
    createError(message, 403, 'FORBIDDEN', details),

  notFound: (message = '资源未找到', details = null) =>
    createError(message, 404, 'NOT_FOUND', details),

  conflict: (message = '资源冲突', details = null) =>
    createError(message, 409, 'CONFLICT', details),

  tooManyRequests: (message = '请求过于频繁', details = null) =>
    createError(message, 429, 'TOO_MANY_REQUESTS', details),

  internalServer: (message = '服务器内部错误', details = null) =>
    createError(message, 500, 'INTERNAL_SERVER_ERROR', details),

  badGateway: (message = '网关错误', details = null) =>
    createError(message, 502, 'BAD_GATEWAY', details),

  serviceUnavailable: (message = '服务不可用', details = null) =>
    createError(message, 503, 'SERVICE_UNAVAILABLE', details),
};

module.exports = {
  handleValidationErrors,
  globalErrorHandler,
  notFoundHandler,
  asyncHandler,
  createError,
  errors,
};
