/**
 * 认证中间件
 * 验证JWT令牌和用户身份
 */

const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 认证中间件
 * 验证请求中的JWT令牌并获取用户信息
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const authMiddleware = async (req, res, next) => {
  try {
    // 从请求头获取令牌
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: '未提供认证令牌',
      });
    }

    // 检查令牌格式
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: '令牌格式无效',
      });
    }

    // 验证JWT令牌
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: '令牌已过期',
          code: 'TOKEN_EXPIRED',
        });
      }

      if (jwtError.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          message: '令牌无效',
          code: 'INVALID_TOKEN',
        });
      }

      throw jwtError;
    }

    // 从数据库获取用户信息
    const { data: user, error: userError } = await supabase
      .from('users')
      .select(`
        id,
        email,
        name,
        phone,
        birthday,
        gender,
        location,
        bio,
        avatar_url,
        status,
        subscription_plan,
        subscription_expires_at,
        monthly_simulations_used,
        monthly_simulations_limit,
        total_simulations,
        preferences,
        created_at,
        updated_at,
        last_login_at
      `)
      .eq('id', decoded.userId)
      .eq('status', 'active')
      .single();

    if (userError || !user) {
      return res.status(401).json({
        success: false,
        message: '用户不存在或已被禁用',
        code: 'USER_NOT_FOUND',
      });
    }

    // 检查订阅状态
    if (user.subscription_plan !== 'free' && user.subscription_expires_at) {
      const expiresAt = new Date(user.subscription_expires_at);
      if (expiresAt < new Date()) {
        // 订阅已过期，降级为免费计划
        await supabase
          .from('users')
          .update({
            subscription_plan: 'free',
            subscription_expires_at: null,
            monthly_simulations_limit: 5,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id);

        user.subscription_plan = 'free';
        user.subscription_expires_at = null;
        user.monthly_simulations_limit = 5;
      }
    }

    // 更新最后登录时间
    await supabase
      .from('users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', user.id);

    // 将用户信息添加到请求对象
    req.user = user;
    req.userId = user.id;

    next();
  } catch (error) {
    console.error('认证中间件错误:', error);
    return res.status(500).json({
      success: false,
      message: '认证服务器错误',
    });
  }
};

/**
 * 可选认证中间件
 * 如果提供了令牌则验证，否则继续执行
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const optionalAuthMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next();
  }

  return authMiddleware(req, res, next);
};

/**
 * 验证令牌有效性（不获取用户信息）
 * @param {string} token - JWT令牌
 * @returns {Object} 验证结果
 */
const verifyToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return {
      valid: true,
      decoded,
      error: null,
    };
  } catch (error) {
    return {
      valid: false,
      decoded: null,
      error: error.message,
    };
  }
};

/**
 * 生成JWT令牌
 * @param {Object} payload - 令牌载荷
 * @param {string} expiresIn - 过期时间
 * @returns {string} JWT令牌
 */
const generateToken = (payload, expiresIn = '24h') => {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
};

/**
 * 管理员权限验证中间件
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const requireAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: '需要认证',
      });
    }

    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: '需要管理员权限',
      });
    }

    next();
  } catch (error) {
    console.error('管理员权限验证错误:', error);
    return res.status(500).json({
      success: false,
      message: '权限验证服务器错误',
    });
  }
};

module.exports = {
  authMiddleware: {
    authenticate: authMiddleware,
    optional: optionalAuthMiddleware,
    requireAdmin,
  },
  verifyToken,
  generateToken,
};
