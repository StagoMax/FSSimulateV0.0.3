/**
 * 认证路由
 * 处理用户认证相关的API端点
 */

const express = require('express');
const authController = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');
const {
  validateUserRegistration,
  validateUserLogin,
  validateOAuthLogin,
  validatePasswordResetRequest,
  validatePasswordUpdate,
  validateEmailVerification,
  validateResendVerification,
  validateProfileUpdate,
} = require('../middleware/validation');
const {
  authLimiter,
  loginLimiter,
  registerLimiter,
  passwordResetLimiter,
} = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * @route POST /api/auth/register
 * @desc 用户注册
 * @access Public
 */// 用户注册
router.post('/register',
  registerLimiter,
  validateUserRegistration,
  authController.register,
);
/**
 * @route POST /api/auth/login
 * @desc 用户登录
 * @access Public
 */// 用户登录
router.post('/login',
  loginLimiter,
  validateUserLogin,
  authController.login,
);
/**
 * @route POST /api/auth/google
 * @desc Google OAuth登录
 * @access Public
 */// Google登录
router.post('/google',
  authLimiter,
  validateOAuthLogin,
  authController.googleLogin,
);
/**
 * @route POST /api/auth/apple
 * @desc Apple登录
 * @access Public
 */
router.post('/apple',
  authLimiter,
  validateOAuthLogin,
  authController.appleLogin,
);

/**
 * @route POST /api/auth/verify-email
 * @desc 验证邮箱
 * @access Public
 */
router.post('/verify-email',
  authLimiter,
  validateEmailVerification,
  authController.verifyEmail,
);

/**
 * @route POST /api/auth/resend-verification
 * @desc 重新发送验证邮件
 * @access Public
 */
router.post('/resend-verification',
  authLimiter,
  validateResendVerification,
  authController.resendVerification,
);

/**
 * @route POST /api/auth/forgot-password
 * @desc 忘记密码
 * @access Public
 */
router.post('/forgot-password',
  passwordResetLimiter,
  validatePasswordResetRequest,
  authController.forgotPassword,
);

/**
 * @route POST /api/auth/reset-password
 * @desc 重置密码
 * @access Public
 */
router.post('/reset-password',
  passwordResetLimiter,
  validatePasswordUpdate,
  authController.resetPassword,
);

/**
 * @route GET /api/auth/me
 * @desc 获取当前用户信息
 * @access Private
 */
router.get('/me',
  authMiddleware.authenticate,
  authController.getCurrentUser,
);

/**
 * @route PUT /api/auth/profile
 * @desc 更新用户信息
 * @access Private
 */
router.put('/profile',
  authMiddleware.authenticate,
  validateProfileUpdate,
  authController.updateProfile,
);

/**
 * @route PUT /api/auth/change-password
 * @desc 修改密码
 * @access Private
 */
router.put('/change-password',
  authMiddleware.authenticate,
  validatePasswordUpdate,
  authController.changePassword,
);

/**
 * @route POST /api/auth/logout
 * @desc 用户登出
 * @access Private
 */
router.post('/logout',
  authMiddleware.authenticate,
  (req, res) => {
    // 客户端负责删除token，服务端只需返回成功响应
    res.json({
      success: true,
      message: '登出成功',
    });
  },
);

/**
 * @route DELETE /api/auth/account
 * @desc 删除用户账户
 * @access Private
 */
router.delete('/account',
  authMiddleware.authenticate,
  validatePasswordUpdate,
  async (req, res) => {
    try {
      const { password } = req.body;
      const userId = req.user.id;

      // 验证密码
      const bcrypt = require('bcryptjs');
      const { createClient } = require('@supabase/supabase-js');

      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 获取用户信息
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('password_hash')
        .eq('id', userId)
        .single();

      if (userError || !user) {
        return res.status(404).json({
          success: false,
          message: '用户不存在',
        });
      }

      // 验证密码
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(400).json({
          success: false,
          message: '密码错误',
        });
      }

      // 软删除用户（标记为已删除，保留数据用于审计）
      const { error: deleteError } = await supabase
        .from('users')
        .update({
          deleted_at: new Date().toISOString(),
          email: `deleted_${userId}@deleted.com`, // 避免邮箱冲突
          is_active: false,
        })
        .eq('id', userId);

      if (deleteError) {
        console.error('删除账户错误:', deleteError);
        return res.status(500).json({
          success: false,
          message: '删除账户失败',
        });
      }

      res.json({
        success: true,
        message: '账户已删除',
      });
    } catch (error) {
      console.error('删除账户错误:', error);
      res.status(500).json({
        success: false,
        message: '删除账户失败',
      });
    }
  },
);

/**
 * @route GET /api/auth/refresh
 * @desc 刷新访问令牌
 * @access Private
 */
router.get('/refresh',
  authMiddleware.authenticate,
  async (req, res) => {
    try {
      const userId = req.user.id;

      // 生成新的JWT令牌
      const jwt = require('jsonwebtoken');
      const token = jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
      );

      res.json({
        success: true,
        data: {
          token,
          expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        },
      });
    } catch (error) {
      console.error('刷新令牌错误:', error);
      res.status(500).json({
        success: false,
        message: '刷新令牌失败',
      });
    }
  },
);

/**
 * @route GET /api/auth/sessions
 * @desc 获取用户活跃会话
 * @access Private
 */
router.get('/sessions',
  authMiddleware.authenticate,
  async (req, res) => {
    try {
      const userId = req.user.id;

      // 从数据库获取用户会话信息
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: sessions, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('last_activity', { ascending: false });

      if (error) {
        console.error('获取会话错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取会话失败',
        });
      }

      res.json({
        success: true,
        data: sessions || [],
      });
    } catch (error) {
      console.error('获取会话错误:', error);
      res.status(500).json({
        success: false,
        message: '获取会话失败',
      });
    }
  },
);

/**
 * @route DELETE /api/auth/sessions/:sessionId
 * @desc 终止指定会话
 * @access Private
 */
router.delete('/sessions/:sessionId',
  authMiddleware.authenticate,
  async (req, res) => {
    try {
      const userId = req.user.id;
      const { sessionId } = req.params;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 终止会话
      const { error } = await supabase
        .from('user_sessions')
        .update({
          is_active: false,
          ended_at: new Date().toISOString(),
        })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (error) {
        console.error('终止会话错误:', error);
        return res.status(500).json({
          success: false,
          message: '终止会话失败',
        });
      }

      res.json({
        success: true,
        message: '会话已终止',
      });
    } catch (error) {
      console.error('终止会话错误:', error);
      res.status(500).json({
        success: false,
        message: '终止会话失败',
      });
    }
  },
);

module.exports = router;
