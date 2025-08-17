/**
 * 用户认证服务模块
 * 处理用户注册、登录、OAuth认证、令牌管理等功能
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const supabaseService = require('./supabaseService');
const NotificationService = require('./notificationService');

class AuthService {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET;
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';
    this.refreshTokenExpiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
    this.googleClientId = process.env.GOOGLE_CLIENT_ID;
    this.appleClientId = process.env.APPLE_CLIENT_ID;
    
    // 初始化Google OAuth客户端
    if (this.googleClientId) {
      this.googleClient = new OAuth2Client(this.googleClientId);
    }
    
    // 令牌黑名单（在生产环境中应使用Redis等缓存）
    this.tokenBlacklist = new Set();
  }

  /**
   * 用户注册
   * @param {Object} userData - 用户注册数据
   * @returns {Promise<Object>} 注册结果
   */
  async register(userData) {
    try {
      const { email, password, fullName, avatarUrl } = userData;
      
      // 检查用户是否已存在
      const existingUser = await supabaseService.getUserByEmail(email);
      if (existingUser.success) {
        return {
          success: false,
          message: '该邮箱已被注册',
          code: 'EMAIL_ALREADY_EXISTS'
        };
      }
      
      // 加密密码
      const hashedPassword = await bcrypt.hash(password, 12);
      
      // 创建用户
      const createResult = await supabaseService.createUser({
        email,
        password: hashedPassword,
        fullName,
        avatarUrl
      });
      
      if (!createResult.success) {
        return createResult;
      }
      
      const user = createResult.data.user;
      
      // 生成访问令牌和刷新令牌
      const tokens = await this.generateTokens(user.id);
      
      // 记录用户会话
      await this.createUserSession(user.id, tokens.refreshToken);
      
      // 发送欢迎通知
      await NotificationService.sendWelcomeNotification(user.id);
      
      return {
        success: true,
        message: '注册成功',
        data: {
          user: {
            id: user.id,
            email: user.email,
            fullName: user.user_metadata?.full_name,
            avatarUrl: user.user_metadata?.avatar_url
          },
          tokens
        }
      };
    } catch (error) {
      console.error('用户注册错误:', error);
      return {
        success: false,
        message: '注册失败',
        code: 'REGISTRATION_FAILED',
        error: error.message
      };
    }
  }

  /**
   * 用户登录
   * @param {string} email - 用户邮箱
   * @param {string} password - 用户密码
   * @returns {Promise<Object>} 登录结果
   */
  async login(email, password) {
    try {
      // 获取用户信息
      const userResult = await supabaseService.getUserByEmail(email);
      if (!userResult.success) {
        return {
          success: false,
          message: '邮箱或密码错误',
          code: 'INVALID_CREDENTIALS'
        };
      }
      
      const user = userResult.data;
      
      // 验证密码
      const isPasswordValid = await bcrypt.compare(password, user.password_hash);
      if (!isPasswordValid) {
        return {
          success: false,
          message: '邮箱或密码错误',
          code: 'INVALID_CREDENTIALS'
        };
      }
      
      // 检查用户状态
      if (user.status === 'suspended') {
        return {
          success: false,
          message: '账户已被暂停',
          code: 'ACCOUNT_SUSPENDED'
        };
      }
      
      if (user.status === 'deleted') {
        return {
          success: false,
          message: '账户不存在',
          code: 'ACCOUNT_NOT_FOUND'
        };
      }
      
      // 生成访问令牌和刷新令牌
      const tokens = await this.generateTokens(user.id);
      
      // 记录用户会话
      await this.createUserSession(user.id, tokens.refreshToken);
      
      // 更新最后登录时间
      await supabaseService.updateUser(user.id, {
        last_login_at: new Date().toISOString()
      });
      
      return {
        success: true,
        message: '登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            avatarUrl: user.avatar_url,
            plan: user.plan,
            status: user.status
          },
          tokens
        }
      };
    } catch (error) {
      console.error('用户登录错误:', error);
      return {
        success: false,
        message: '登录失败',
        code: 'LOGIN_FAILED',
        error: error.message
      };
    }
  }

  /**
   * Google OAuth登录
   * @param {string} idToken - Google ID令牌
   * @returns {Promise<Object>} 登录结果
   */
  async googleLogin(idToken) {
    try {
      if (!this.googleClient) {
        return {
          success: false,
          message: 'Google登录未配置',
          code: 'GOOGLE_LOGIN_NOT_CONFIGURED'
        };
      }
      
      // 验证Google ID令牌
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: this.googleClientId
      });
      
      const payload = ticket.getPayload();
      const { sub: googleId, email, name, picture } = payload;
      
      // 检查用户是否已存在
      let userResult = await supabaseService.getUserByEmail(email);
      let user;
      
      if (userResult.success) {
        // 用户已存在，更新Google ID
        user = userResult.data;
        if (!user.google_id) {
          await supabaseService.updateUser(user.id, {
            google_id: googleId,
            avatar_url: picture || user.avatar_url
          });
        }
      } else {
        // 创建新用户
        const createResult = await supabaseService.createUser({
          email,
          fullName: name,
          avatarUrl: picture,
          googleId,
          emailVerified: true
        });
        
        if (!createResult.success) {
          return createResult;
        }
        
        user = createResult.data.user;
        
        // 发送欢迎通知
        await NotificationService.sendWelcomeNotification(user.id);
      }
      
      // 生成访问令牌和刷新令牌
      const tokens = await this.generateTokens(user.id);
      
      // 记录用户会话
      await this.createUserSession(user.id, tokens.refreshToken);
      
      // 更新最后登录时间
      await supabaseService.updateUser(user.id, {
        last_login_at: new Date().toISOString()
      });
      
      return {
        success: true,
        message: 'Google登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email || email,
            fullName: user.full_name || name,
            avatarUrl: user.avatar_url || picture,
            plan: user.plan || 'free',
            status: user.status || 'active'
          },
          tokens
        }
      };
    } catch (error) {
      console.error('Google登录错误:', error);
      return {
        success: false,
        message: 'Google登录失败',
        code: 'GOOGLE_LOGIN_FAILED',
        error: error.message
      };
    }
  }

  /**
   * Apple登录
   * @param {string} identityToken - Apple身份令牌
   * @param {string} authorizationCode - Apple授权码
   * @returns {Promise<Object>} 登录结果
   */
  async appleLogin(identityToken, authorizationCode) {
    try {
      // Apple登录的实现需要更复杂的JWT验证
      // 这里提供基础框架，实际实现需要验证Apple的JWT
      
      // 解码Apple JWT（简化实现，生产环境需要完整验证）
      const decoded = jwt.decode(identityToken);
      if (!decoded) {
        return {
          success: false,
          message: 'Apple令牌无效',
          code: 'INVALID_APPLE_TOKEN'
        };
      }
      
      const { sub: appleId, email } = decoded;
      
      if (!email) {
        return {
          success: false,
          message: 'Apple登录需要邮箱权限',
          code: 'APPLE_EMAIL_REQUIRED'
        };
      }
      
      // 检查用户是否已存在
      let userResult = await supabaseService.getUserByEmail(email);
      let user;
      
      if (userResult.success) {
        // 用户已存在，更新Apple ID
        user = userResult.data;
        if (!user.apple_id) {
          await supabaseService.updateUser(user.id, {
            apple_id: appleId
          });
        }
      } else {
        // 创建新用户
        const createResult = await supabaseService.createUser({
          email,
          fullName: 'Apple用户',
          appleId,
          emailVerified: true
        });
        
        if (!createResult.success) {
          return createResult;
        }
        
        user = createResult.data.user;
        
        // 发送欢迎通知
        await NotificationService.sendWelcomeNotification(user.id);
      }
      
      // 生成访问令牌和刷新令牌
      const tokens = await this.generateTokens(user.id);
      
      // 记录用户会话
      await this.createUserSession(user.id, tokens.refreshToken);
      
      // 更新最后登录时间
      await supabaseService.updateUser(user.id, {
        last_login_at: new Date().toISOString()
      });
      
      return {
        success: true,
        message: 'Apple登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email || email,
            fullName: user.full_name,
            avatarUrl: user.avatar_url,
            plan: user.plan || 'free',
            status: user.status || 'active'
          },
          tokens
        }
      };
    } catch (error) {
      console.error('Apple登录错误:', error);
      return {
        success: false,
        message: 'Apple登录失败',
        code: 'APPLE_LOGIN_FAILED',
        error: error.message
      };
    }
  }

  /**
   * 刷新访问令牌
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<Object>} 刷新结果
   */
  async refreshToken(refreshToken) {
    try {
      // 验证刷新令牌
      const decoded = jwt.verify(refreshToken, this.jwtSecret);
      
      // 检查令牌是否在黑名单中
      if (this.tokenBlacklist.has(refreshToken)) {
        return {
          success: false,
          message: '刷新令牌已失效',
          code: 'REFRESH_TOKEN_BLACKLISTED'
        };
      }
      
      // 验证用户会话
      const sessionValid = await this.validateUserSession(decoded.userId, refreshToken);
      if (!sessionValid) {
        return {
          success: false,
          message: '用户会话无效',
          code: 'INVALID_SESSION'
        };
      }
      
      // 生成新的访问令牌
      const newTokens = await this.generateTokens(decoded.userId);
      
      // 将旧的刷新令牌加入黑名单
      this.tokenBlacklist.add(refreshToken);
      
      // 更新用户会话
      await this.updateUserSession(decoded.userId, refreshToken, newTokens.refreshToken);
      
      return {
        success: true,
        message: '令牌刷新成功',
        data: {
          tokens: newTokens
        }
      };
    } catch (error) {
      if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
        return {
          success: false,
          message: '刷新令牌无效或已过期',
          code: 'INVALID_REFRESH_TOKEN'
        };
      }
      
      console.error('刷新令牌错误:', error);
      return {
        success: false,
        message: '令牌刷新失败',
        code: 'REFRESH_TOKEN_FAILED',
        error: error.message
      };
    }
  }

  /**
   * 用户登出
   * @param {string} userId - 用户ID
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<Object>} 登出结果
   */
  async logout(userId, refreshToken) {
    try {
      // 将刷新令牌加入黑名单
      if (refreshToken) {
        this.tokenBlacklist.add(refreshToken);
      }
      
      // 删除用户会话
      await this.deleteUserSession(userId, refreshToken);
      
      return {
        success: true,
        message: '登出成功'
      };
    } catch (error) {
      console.error('用户登出错误:', error);
      return {
        success: false,
        message: '登出失败',
        error: error.message
      };
    }
  }

  /**
   * 发送密码重置邮件
   * @param {string} email - 用户邮箱
   * @returns {Promise<Object>} 发送结果
   */
  async sendPasswordResetEmail(email) {
    try {
      // 检查用户是否存在
      const userResult = await supabaseService.getUserByEmail(email);
      if (!userResult.success) {
        // 为了安全，即使用户不存在也返回成功
        return {
          success: true,
          message: '如果该邮箱已注册，您将收到密码重置邮件'
        };
      }
      
      const user = userResult.data;
      
      // 生成重置令牌
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1小时后过期
      
      // 保存重置令牌
      await supabaseService.updateUser(user.id, {
        password_reset_token: resetToken,
        password_reset_expires: resetTokenExpiry.toISOString()
      });
      
      // 发送重置邮件（这里需要实现邮件服务）
      // await EmailService.sendPasswordResetEmail(email, resetToken);
      
      return {
        success: true,
        message: '密码重置邮件已发送',
        data: {
          resetToken // 开发环境返回，生产环境不应返回
        }
      };
    } catch (error) {
      console.error('发送密码重置邮件错误:', error);
      return {
        success: false,
        message: '发送密码重置邮件失败',
        error: error.message
      };
    }
  }

  /**
   * 重置密码
   * @param {string} resetToken - 重置令牌
   * @param {string} newPassword - 新密码
   * @returns {Promise<Object>} 重置结果
   */
  async resetPassword(resetToken, newPassword) {
    try {
      // 查找具有有效重置令牌的用户
      const { data: users, error } = await supabaseService.getAdminClient()
        .from('users')
        .select('*')
        .eq('password_reset_token', resetToken)
        .gt('password_reset_expires', new Date().toISOString())
        .limit(1);
      
      if (error || !users || users.length === 0) {
        return {
          success: false,
          message: '重置令牌无效或已过期',
          code: 'INVALID_RESET_TOKEN'
        };
      }
      
      const user = users[0];
      
      // 加密新密码
      const hashedPassword = await bcrypt.hash(newPassword, 12);
      
      // 更新密码并清除重置令牌
      await supabaseService.updateUser(user.id, {
        password_hash: hashedPassword,
        password_reset_token: null,
        password_reset_expires: null,
        updated_at: new Date().toISOString()
      });
      
      // 使所有现有会话失效
      await this.invalidateAllUserSessions(user.id);
      
      return {
        success: true,
        message: '密码重置成功'
      };
    } catch (error) {
      console.error('重置密码错误:', error);
      return {
        success: false,
        message: '密码重置失败',
        error: error.message
      };
    }
  }

  /**
   * 生成访问令牌和刷新令牌
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 令牌对象
   */
  async generateTokens(userId) {
    const accessToken = jwt.sign(
      { userId, type: 'access' },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn }
    );
    
    const refreshToken = jwt.sign(
      { userId, type: 'refresh' },
      this.jwtSecret,
      { expiresIn: this.refreshTokenExpiresIn }
    );
    
    return {
      accessToken,
      refreshToken,
      expiresIn: this.jwtExpiresIn
    };
  }

  /**
   * 验证访问令牌
   * @param {string} token - 访问令牌
   * @returns {Promise<Object>} 验证结果
   */
  async verifyAccessToken(token) {
    try {
      // 检查令牌是否在黑名单中
      if (this.tokenBlacklist.has(token)) {
        return {
          success: false,
          message: '令牌已失效',
          code: 'TOKEN_BLACKLISTED'
        };
      }
      
      const decoded = jwt.verify(token, this.jwtSecret);
      
      if (decoded.type !== 'access') {
        return {
          success: false,
          message: '令牌类型错误',
          code: 'INVALID_TOKEN_TYPE'
        };
      }
      
      return {
        success: true,
        data: decoded
      };
    } catch (error) {
      if (error.name === 'JsonWebTokenError') {
        return {
          success: false,
          message: '令牌无效',
          code: 'INVALID_TOKEN'
        };
      }
      
      if (error.name === 'TokenExpiredError') {
        return {
          success: false,
          message: '令牌已过期',
          code: 'TOKEN_EXPIRED'
        };
      }
      
      return {
        success: false,
        message: '令牌验证失败',
        error: error.message
      };
    }
  }

  /**
   * 创建用户会话
   * @param {string} userId - 用户ID
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<void>}
   */
  async createUserSession(userId, refreshToken) {
    try {
      await supabaseService.getAdminClient()
        .from('user_sessions')
        .insert({
          user_id: userId,
          refresh_token: refreshToken,
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7天后过期
        });
    } catch (error) {
      console.error('创建用户会话错误:', error);
    }
  }

  /**
   * 验证用户会话
   * @param {string} userId - 用户ID
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<boolean>} 验证结果
   */
  async validateUserSession(userId, refreshToken) {
    try {
      const { data, error } = await supabaseService.getAdminClient()
        .from('user_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('refresh_token', refreshToken)
        .gt('expires_at', new Date().toISOString())
        .single();
      
      return !error && data;
    } catch (error) {
      console.error('验证用户会话错误:', error);
      return false;
    }
  }

  /**
   * 更新用户会话
   * @param {string} userId - 用户ID
   * @param {string} oldRefreshToken - 旧刷新令牌
   * @param {string} newRefreshToken - 新刷新令牌
   * @returns {Promise<void>}
   */
  async updateUserSession(userId, oldRefreshToken, newRefreshToken) {
    try {
      await supabaseService.getAdminClient()
        .from('user_sessions')
        .update({
          refresh_token: newRefreshToken,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('refresh_token', oldRefreshToken);
    } catch (error) {
      console.error('更新用户会话错误:', error);
    }
  }

  /**
   * 删除用户会话
   * @param {string} userId - 用户ID
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<void>}
   */
  async deleteUserSession(userId, refreshToken) {
    try {
      await supabaseService.getAdminClient()
        .from('user_sessions')
        .delete()
        .eq('user_id', userId)
        .eq('refresh_token', refreshToken);
    } catch (error) {
      console.error('删除用户会话错误:', error);
    }
  }

  /**
   * 使所有用户会话失效
   * @param {string} userId - 用户ID
   * @returns {Promise<void>}
   */
  async invalidateAllUserSessions(userId) {
    try {
      await supabaseService.getAdminClient()
        .from('user_sessions')
        .delete()
        .eq('user_id', userId);
    } catch (error) {
      console.error('使用户会话失效错误:', error);
    }
  }

  /**
   * 检查令牌是否在黑名单中
   * @param {string} token - 令牌
   * @returns {boolean} 是否在黑名单中
   */
  isTokenBlacklisted(token) {
    return this.tokenBlacklist.has(token);
  }

  /**
   * 将令牌加入黑名单
   * @param {string} token - 令牌
   */
  blacklistToken(token) {
    this.tokenBlacklist.add(token);
  }
}

// 创建单例实例
const authService = new AuthService();

module.exports = authService;