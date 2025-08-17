/**
 * 用户认证控制器
 * 处理用户注册、登录、验证等认证相关的API端点
 */

const { createClient } = require('@supabase/supabase-js');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const emailService = require('../services/emailService');
const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

// Google OAuth客户端
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * 用户认证控制器类
 */
class AuthController {
  /**
   * 用户注册
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async register(req, res) {
    try {
      const { email, password, name, phone } = req.body;

      // 验证必填字段
      if (!email || !password || !name) {
        return res.status(400).json({
          success: false,
          message: '邮箱、密码和姓名为必填项',
        });
      }

      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: '邮箱格式不正确',
        });
      }

      // 验证密码强度
      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          message: '密码长度至少为8位',
        });
      }

      // 检查用户是否已存在
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', email.toLowerCase())
        .single();

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: '该邮箱已被注册',
        });
      }

      // 加密密码
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // 生成验证码
      const verificationCode = this.generateVerificationCode();
      const verificationExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15分钟后过期

      // 创建用户
      const { data: newUser, error: createError } = await supabase
        .from('users')
        .insert({
          email: email.toLowerCase(),
          password_hash: hashedPassword,
          name,
          phone,
          email_verified: false,
          verification_code: verificationCode,
          verification_code_expires_at: verificationExpiry.toISOString(),
          subscription_plan: 'free',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (createError) {
        console.error('创建用户错误:', createError);
        return res.status(500).json({
          success: false,
          message: '创建用户失败',
        });
      }

      // 发送验证邮件
      try {
        await emailService.sendVerificationEmail(email, name, verificationCode);
      } catch (emailError) {
        console.error('发送验证邮件错误:', emailError);
        // 邮件发送失败不影响注册成功
      }

      // 生成JWT令牌
      const token = this.generateJWT(newUser.id, newUser.email);

      res.status(201).json({
        success: true,
        message: '注册成功，请查收验证邮件',
        data: {
          user: {
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
            phone: newUser.phone,
            emailVerified: newUser.email_verified,
            subscriptionPlan: newUser.subscription_plan,
            createdAt: newUser.created_at,
          },
          token,
        },
      });
    } catch (error) {
      console.error('注册错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 用户登录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async login(req, res) {
    try {
      const { email, password } = req.body;

      // 验证必填字段
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: '邮箱和密码为必填项',
        });
      }

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (userError || !user) {
        return res.status(401).json({
          success: false,
          message: '邮箱或密码错误',
        });
      }

      // 验证密码
      const isPasswordValid = await bcrypt.compare(password, user.password_hash);

      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: '邮箱或密码错误',
        });
      }

      // 更新最后登录时间
      await supabase
        .from('users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', user.id);

      // 生成JWT令牌
      const token = this.generateJWT(user.id, user.email);

      res.json({
        success: true,
        message: '登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            phone: user.phone,
            emailVerified: user.email_verified,
            subscriptionPlan: user.subscription_plan,
            avatar: user.avatar,
            createdAt: user.created_at,
            lastLoginAt: user.last_login_at,
          },
          token,
        },
      });
    } catch (error) {
      console.error('登录错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * Google OAuth登录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async googleLogin(req, res) {
    try {
      const { idToken } = req.body;

      if (!idToken) {
        return res.status(400).json({
          success: false,
          message: 'Google ID Token为必填项',
        });
      }

      // 验证Google ID Token
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      const { email, name, picture, sub: googleId } = payload;

      // 查找或创建用户
      let { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (!user) {
        // 创建新用户
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert({
            email: email.toLowerCase(),
            name,
            avatar: picture,
            google_id: googleId,
            email_verified: true,
            subscription_plan: 'free',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.error('创建Google用户错误:', createError);
          return res.status(500).json({
            success: false,
            message: '创建用户失败',
          });
        }

        user = newUser;

        // 发送欢迎邮件
        try {
          await emailService.sendWelcomeEmail(email, name);
        } catch (emailError) {
          console.error('发送欢迎邮件错误:', emailError);
        }
      } else {
        // 更新现有用户的Google信息
        await supabase
          .from('users')
          .update({
            google_id: googleId,
            avatar: picture,
            last_login_at: new Date().toISOString(),
          })
          .eq('id', user.id);
      }

      // 生成JWT令牌
      const token = this.generateJWT(user.id, user.email);

      res.json({
        success: true,
        message: 'Google登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            phone: user.phone,
            emailVerified: user.email_verified,
            subscriptionPlan: user.subscription_plan,
            avatar: user.avatar,
            createdAt: user.created_at,
            lastLoginAt: user.last_login_at,
          },
          token,
        },
      });
    } catch (error) {
      console.error('Google登录错误:', error);
      res.status(500).json({
        success: false,
        message: 'Google登录失败',
      });
    }
  }

  /**
   * Apple登录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async appleLogin(req, res) {
    try {
      const { identityToken, user: appleUser } = req.body;

      if (!identityToken) {
        return res.status(400).json({
          success: false,
          message: 'Apple Identity Token为必填项',
        });
      }

      // 解码Apple Identity Token（简化版本，实际应用中需要验证签名）
      const decodedToken = jwt.decode(identityToken);

      if (!decodedToken || !decodedToken.email) {
        return res.status(400).json({
          success: false,
          message: '无效的Apple Identity Token',
        });
      }

      const { email, sub: appleId } = decodedToken;
      const name = appleUser?.name ? `${appleUser.name.firstName} ${appleUser.name.lastName}` : email.split('@')[0];

      // 查找或创建用户
      let { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (!user) {
        // 创建新用户
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert({
            email: email.toLowerCase(),
            name,
            apple_id: appleId,
            email_verified: true,
            subscription_plan: 'free',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (createError) {
          console.error('创建Apple用户错误:', createError);
          return res.status(500).json({
            success: false,
            message: '创建用户失败',
          });
        }

        user = newUser;

        // 发送欢迎邮件
        try {
          await emailService.sendWelcomeEmail(email, name);
        } catch (emailError) {
          console.error('发送欢迎邮件错误:', emailError);
        }
      } else {
        // 更新现有用户的Apple信息
        await supabase
          .from('users')
          .update({
            apple_id: appleId,
            last_login_at: new Date().toISOString(),
          })
          .eq('id', user.id);
      }

      // 生成JWT令牌
      const token = this.generateJWT(user.id, user.email);

      res.json({
        success: true,
        message: 'Apple登录成功',
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            phone: user.phone,
            emailVerified: user.email_verified,
            subscriptionPlan: user.subscription_plan,
            avatar: user.avatar,
            createdAt: user.created_at,
            lastLoginAt: user.last_login_at,
          },
          token,
        },
      });
    } catch (error) {
      console.error('Apple登录错误:', error);
      res.status(500).json({
        success: false,
        message: 'Apple登录失败',
      });
    }
  }

  /**
   * 验证邮箱
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async verifyEmail(req, res) {
    try {
      const { email, verificationCode } = req.body;

      if (!email || !verificationCode) {
        return res.status(400).json({
          success: false,
          message: '邮箱和验证码为必填项',
        });
      }

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (userError || !user) {
        return res.status(404).json({
          success: false,
          message: '用户不存在',
        });
      }

      // 检查验证码
      if (user.verification_code !== verificationCode) {
        return res.status(400).json({
          success: false,
          message: '验证码错误',
        });
      }

      // 检查验证码是否过期
      if (new Date() > new Date(user.verification_code_expires_at)) {
        return res.status(400).json({
          success: false,
          message: '验证码已过期',
        });
      }

      // 更新用户验证状态
      const { error: updateError } = await supabase
        .from('users')
        .update({
          email_verified: true,
          verification_code: null,
          verification_code_expires_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('更新用户验证状态错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '验证失败',
        });
      }

      // 发送欢迎邮件
      try {
        await emailService.sendWelcomeEmail(user.email, user.name);
      } catch (emailError) {
        console.error('发送欢迎邮件错误:', emailError);
      }

      res.json({
        success: true,
        message: '邮箱验证成功',
      });
    } catch (error) {
      console.error('邮箱验证错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 重新发送验证邮件
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async resendVerification(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({
          success: false,
          message: '邮箱为必填项',
        });
      }

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (userError || !user) {
        return res.status(404).json({
          success: false,
          message: '用户不存在',
        });
      }

      // 检查是否已验证
      if (user.email_verified) {
        return res.status(400).json({
          success: false,
          message: '邮箱已验证',
        });
      }

      // 生成新的验证码
      const verificationCode = this.generateVerificationCode();
      const verificationExpiry = new Date(Date.now() + 15 * 60 * 1000);

      // 更新验证码
      const { error: updateError } = await supabase
        .from('users')
        .update({
          verification_code: verificationCode,
          verification_code_expires_at: verificationExpiry.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('更新验证码错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '生成验证码失败',
        });
      }

      // 发送验证邮件
      try {
        await emailService.sendVerificationEmail(user.email, user.name, verificationCode);
      } catch (emailError) {
        console.error('发送验证邮件错误:', emailError);
        return res.status(500).json({
          success: false,
          message: '发送验证邮件失败',
        });
      }

      res.json({
        success: true,
        message: '验证邮件已重新发送',
      });
    } catch (error) {
      console.error('重新发送验证邮件错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 忘记密码
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async forgotPassword(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({
          success: false,
          message: '邮箱为必填项',
        });
      }

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (userError || !user) {
        // 为了安全，即使用户不存在也返回成功
        return res.json({
          success: true,
          message: '如果该邮箱存在，重置密码邮件已发送',
        });
      }

      // 生成重置令牌
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1小时后过期

      // 保存重置令牌
      const { error: updateError } = await supabase
        .from('users')
        .update({
          password_reset_token: resetToken,
          password_reset_expires_at: resetExpiry.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('保存重置令牌错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '生成重置令牌失败',
        });
      }

      // 构建重置链接
      const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

      // 发送重置邮件
      try {
        await emailService.sendPasswordResetEmail(user.email, user.name, resetUrl);
      } catch (emailError) {
        console.error('发送重置邮件错误:', emailError);
        return res.status(500).json({
          success: false,
          message: '发送重置邮件失败',
        });
      }

      res.json({
        success: true,
        message: '重置密码邮件已发送',
      });
    } catch (error) {
      console.error('忘记密码错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 重置密码
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async resetPassword(req, res) {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({
          success: false,
          message: '重置令牌和新密码为必填项',
        });
      }

      // 验证密码强度
      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: '密码长度至少为8位',
        });
      }

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('password_reset_token', token)
        .single();

      if (userError || !user) {
        return res.status(400).json({
          success: false,
          message: '无效的重置令牌',
        });
      }

      // 检查令牌是否过期
      if (new Date() > new Date(user.password_reset_expires_at)) {
        return res.status(400).json({
          success: false,
          message: '重置令牌已过期',
        });
      }

      // 加密新密码
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

      // 更新密码
      const { error: updateError } = await supabase
        .from('users')
        .update({
          password_hash: hashedPassword,
          password_reset_token: null,
          password_reset_expires_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('更新密码错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '重置密码失败',
        });
      }

      res.json({
        success: true,
        message: '密码重置成功',
      });
    } catch (error) {
      console.error('重置密码错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 获取当前用户信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getCurrentUser(req, res) {
    try {
      const userId = req.user.id;

      // 查找用户
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (userError || !user) {
        return res.status(404).json({
          success: false,
          message: '用户不存在',
        });
      }

      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            phone: user.phone,
            emailVerified: user.email_verified,
            subscriptionPlan: user.subscription_plan,
            avatar: user.avatar,
            createdAt: user.created_at,
            lastLoginAt: user.last_login_at,
          },
        },
      });
    } catch (error) {
      console.error('获取用户信息错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 更新用户信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateProfile(req, res) {
    try {
      const userId = req.user.id;
      const { name, phone } = req.body;

      const updateData = {
        updated_at: new Date().toISOString(),
      };

      if (name) updateData.name = name;
      if (phone) updateData.phone = phone;

      // 更新用户信息
      const { data: updatedUser, error: updateError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId)
        .select()
        .single();

      if (updateError) {
        console.error('更新用户信息错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '更新用户信息失败',
        });
      }

      res.json({
        success: true,
        message: '用户信息更新成功',
        data: {
          user: {
            id: updatedUser.id,
            email: updatedUser.email,
            name: updatedUser.name,
            phone: updatedUser.phone,
            emailVerified: updatedUser.email_verified,
            subscriptionPlan: updatedUser.subscription_plan,
            avatar: updatedUser.avatar,
            createdAt: updatedUser.created_at,
            lastLoginAt: updatedUser.last_login_at,
          },
        },
      });
    } catch (error) {
      console.error('更新用户信息错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 修改密码
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async changePassword(req, res) {
    try {
      const userId = req.user.id;
      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: '当前密码和新密码为必填项',
        });
      }

      // 验证新密码强度
      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: '新密码长度至少为8位',
        });
      }

      // 查找用户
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

      // 验证当前密码
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);

      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          success: false,
          message: '当前密码错误',
        });
      }

      // 加密新密码
      const saltRounds = 12;
      const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

      // 更新密码
      const { error: updateError } = await supabase
        .from('users')
        .update({
          password_hash: hashedNewPassword,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (updateError) {
        console.error('更新密码错误:', updateError);
        return res.status(500).json({
          success: false,
          message: '修改密码失败',
        });
      }

      res.json({
        success: true,
        message: '密码修改成功',
      });
    } catch (error) {
      console.error('修改密码错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
      });
    }
  }

  /**
   * 生成JWT令牌
   * @param {string} userId - 用户ID
   * @param {string} email - 用户邮箱
   * @returns {string} JWT令牌
   */
  generateJWT(userId, email) {
    return jwt.sign(
      {
        id: userId,
        email,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      },
    );
  }

  /**
   * 生成验证码
   * @returns {string} 6位数字验证码
   */
  generateVerificationCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }
}

const authController = new AuthController();

module.exports = {
  register: authController.register.bind(authController),
  login: authController.login.bind(authController),
  googleLogin: authController.googleLogin.bind(authController),
  appleLogin: authController.appleLogin.bind(authController),
  verifyEmail: authController.verifyEmail.bind(authController),
  resendVerification: authController.resendVerification.bind(authController),
  forgotPassword: authController.forgotPassword.bind(authController),
  resetPassword: authController.resetPassword.bind(authController),
  getCurrentUser: authController.getCurrentUser.bind(authController),
  updateProfile: authController.updateProfile.bind(authController),
  changePassword: authController.changePassword.bind(authController),
};
