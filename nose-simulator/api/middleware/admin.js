/**
 * 管理员权限中间件
 * 验证用户是否具有管理员权限
 */

const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * 管理员权限中间件
 * 验证当前用户是否具有管理员权限
 * 注意：此中间件必须在authMiddleware之后使用
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const adminMiddleware = async (req, res, next) => {
  try {
    // 检查是否已通过认证
    if (!req.user || !req.userId) {
      return res.status(401).json({
        success: false,
        message: '未认证的请求',
        code: 'UNAUTHORIZED'
      });
    }

    // 检查用户角色
    const { data: userRole, error: roleError } = await supabase
      .from('user_roles')
      .select(`
        role,
        granted_at,
        granted_by,
        expires_at
      `)
      .eq('user_id', req.userId)
      .eq('role', 'admin')
      .single();

    if (roleError || !userRole) {
      return res.status(403).json({
        success: false,
        message: '权限不足，需要管理员权限',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    // 检查角色是否过期
    if (userRole.expires_at) {
      const expiresAt = new Date(userRole.expires_at);
      if (expiresAt < new Date()) {
        return res.status(403).json({
          success: false,
          message: '管理员权限已过期',
          code: 'ADMIN_ROLE_EXPIRED'
        });
      }
    }

    // 将管理员角色信息添加到请求对象
    req.adminRole = userRole;
    req.isAdmin = true;
    
    next();
  } catch (error) {
    console.error('管理员权限验证错误:', error);
    return res.status(500).json({
      success: false,
      message: '权限验证服务器错误'
    });
  }
};

/**
 * 超级管理员权限中间件
 * 验证当前用户是否具有超级管理员权限
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const superAdminMiddleware = async (req, res, next) => {
  try {
    // 检查是否已通过认证
    if (!req.user || !req.userId) {
      return res.status(401).json({
        success: false,
        message: '未认证的请求',
        code: 'UNAUTHORIZED'
      });
    }

    // 检查用户角色
    const { data: userRole, error: roleError } = await supabase
      .from('user_roles')
      .select(`
        role,
        granted_at,
        granted_by,
        expires_at
      `)
      .eq('user_id', req.userId)
      .eq('role', 'super_admin')
      .single();

    if (roleError || !userRole) {
      return res.status(403).json({
        success: false,
        message: '权限不足，需要超级管理员权限',
        code: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    // 检查角色是否过期
    if (userRole.expires_at) {
      const expiresAt = new Date(userRole.expires_at);
      if (expiresAt < new Date()) {
        return res.status(403).json({
          success: false,
          message: '超级管理员权限已过期',
          code: 'SUPER_ADMIN_ROLE_EXPIRED'
        });
      }
    }

    // 将超级管理员角色信息添加到请求对象
    req.superAdminRole = userRole;
    req.isSuperAdmin = true;
    req.isAdmin = true; // 超级管理员也是管理员
    
    next();
  } catch (error) {
    console.error('超级管理员权限验证错误:', error);
    return res.status(500).json({
      success: false,
      message: '权限验证服务器错误'
    });
  }
};

/**
 * 检查用户是否具有特定权限
 * @param {string} userId - 用户ID
 * @param {string} permission - 权限名称
 * @returns {Promise<boolean>} 是否具有权限
 */
const hasPermission = async (userId, permission) => {
  try {
    // 检查用户角色权限
    const { data: rolePermissions, error: roleError } = await supabase
      .from('user_roles')
      .select(`
        role,
        expires_at,
        role_permissions!inner(
          permission
        )
      `)
      .eq('user_id', userId)
      .eq('role_permissions.permission', permission);

    if (roleError) {
      console.error('角色权限查询错误:', roleError);
      return false;
    }

    // 检查是否有有效的角色权限
    const validRolePermissions = rolePermissions.filter(rp => {
      if (!rp.expires_at) return true;
      return new Date(rp.expires_at) > new Date();
    });

    if (validRolePermissions.length > 0) {
      return true;
    }

    // 检查用户直接权限
    const { data: userPermissions, error: permError } = await supabase
      .from('user_permissions')
      .select('permission, expires_at')
      .eq('user_id', userId)
      .eq('permission', permission);

    if (permError) {
      console.error('用户权限查询错误:', permError);
      return false;
    }

    // 检查是否有有效的用户权限
    const validUserPermissions = userPermissions.filter(up => {
      if (!up.expires_at) return true;
      return new Date(up.expires_at) > new Date();
    });

    return validUserPermissions.length > 0;
  } catch (error) {
    console.error('权限检查错误:', error);
    return false;
  }
};

/**
 * 创建权限检查中间件
 * @param {string} permission - 需要的权限
 * @returns {Function} Express中间件函数
 */
const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      // 检查是否已通过认证
      if (!req.user || !req.userId) {
        return res.status(401).json({
          success: false,
          message: '未认证的请求',
          code: 'UNAUTHORIZED'
        });
      }

      // 检查权限
      const hasRequiredPermission = await hasPermission(req.userId, permission);
      
      if (!hasRequiredPermission) {
        return res.status(403).json({
          success: false,
          message: `权限不足，需要${permission}权限`,
          code: 'INSUFFICIENT_PERMISSIONS'
        });
      }

      next();
    } catch (error) {
      console.error('权限检查中间件错误:', error);
      return res.status(500).json({
        success: false,
        message: '权限验证服务器错误'
      });
    }
  };
};

module.exports = {
  adminMiddleware,
  superAdminMiddleware,
  hasPermission,
  requirePermission
};