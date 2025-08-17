/**
 * 用户管理控制器
 * 处理用户资料、订阅、权限等HTTP请求
 */

const userService = require('../services/userService');
const { validationResult } = require('express-validator');

class UserController {
  /**
   * 获取用户资料
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getProfile(req, res) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      // 获取用户资料
      const result = await userService.getUserProfile(userId);

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
        });
      } else {
        res.status(404).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('获取用户资料控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 更新用户资料
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateProfile(req, res) {
    try {
      // 验证请求参数
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: '请求参数验证失败',
          errors: errors.array(),
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      const updateData = req.body;

      // 更新用户资料
      const result = await userService.updateUserProfile(userId, updateData);

      if (result.success) {
        res.json({
          success: true,
          message: '用户资料更新成功',
          data: result.data,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('更新用户资料控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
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
      // 验证请求参数
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: '请求参数验证失败',
          errors: errors.array(),
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      const { currentPassword, newPassword } = req.body;

      // 修改密码
      const result = await userService.changePassword(userId, currentPassword, newPassword);

      if (result.success) {
        res.json({
          success: true,
          message: '密码修改成功',
        });
      } else {
        const statusCode = result.code === 'INVALID_CURRENT_PASSWORD' ? 400 : 400;
        res.status(statusCode).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('修改密码控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 获取用户统计信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getStats(req, res) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      // 获取用户统计信息
      const result = await userService.getUserStats(userId);

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('获取用户统计控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 获取订阅信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSubscription(req, res) {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      // 获取订阅信息
      const result = await userService.getSubscriptionInfo(userId);

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('获取订阅信息控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 升级订阅
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async upgradeSubscription(req, res) {
    try {
      // 验证请求参数
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: '请求参数验证失败',
          errors: errors.array(),
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      const { planType, paymentMethod, transactionId } = req.body;

      // 升级订阅
      const result = await userService.upgradeSubscription(userId, planType, {
        paymentMethod,
        transactionId,
      });

      if (result.success) {
        res.json({
          success: true,
          message: '订阅升级成功',
          data: result.data,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('升级订阅控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 检查用户权限
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async checkPermission(req, res) {
    try {
      // 验证请求参数
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: '请求参数验证失败',
          errors: errors.array(),
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      const { feature, action } = req.query;

      // 检查用户权限
      const result = await userService.checkUserPermission(userId, feature, action);

      if (result.success) {
        res.json({
          success: true,
          data: {
            hasPermission: result.data.hasPermission,
            reason: result.data.reason,
            limits: result.data.limits,
          },
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('检查用户权限控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 删除用户账户
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteAccount(req, res) {
    try {
      // 验证请求参数
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: '请求参数验证失败',
          errors: errors.array(),
        });
      }

      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      const { password, confirmDelete } = req.body;

      if (!confirmDelete) {
        return res.status(400).json({
          success: false,
          message: '请确认删除账户',
          code: 'CONFIRMATION_REQUIRED',
        });
      }

      // 删除用户账户
      const result = await userService.deleteUserAccount(userId, password);

      if (result.success) {
        res.json({
          success: true,
          message: '账户删除成功',
        });
      } else {
        const statusCode = result.code === 'INVALID_PASSWORD' ? 400 : 400;
        res.status(statusCode).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('删除用户账户控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 获取订阅计划列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSubscriptionPlans(req, res) {
    try {
      // 获取订阅计划列表
      const plans = userService.getSubscriptionPlans();

      res.json({
        success: true,
        data: plans,
      });
    } catch (error) {
      console.error('获取订阅计划控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 获取用户状态列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserStatuses(req, res) {
    try {
      // 获取用户状态列表
      const statuses = userService.getUserStatuses();

      res.json({
        success: true,
        data: statuses,
      });
    } catch (error) {
      console.error('获取用户状态控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }

  /**
   * 重置月度使用量（管理员功能）
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async resetMonthlyUsage(req, res) {
    try {
      const userId = req.user?.id;
      const targetUserId = req.params.userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: '未授权访问',
          code: 'UNAUTHORIZED',
        });
      }

      // 检查是否为管理员（这里简化处理，实际应该有角色权限检查）
      if (req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
          code: 'INSUFFICIENT_PERMISSIONS',
        });
      }

      // 重置月度使用量
      const result = await userService.resetMonthlyUsage(targetUserId);

      if (result.success) {
        res.json({
          success: true,
          message: '月度使用量重置成功',
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }
    } catch (error) {
      console.error('重置月度使用量控制器错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
      });
    }
  }
}

// 创建控制器实例
const userController = new UserController();

module.exports = userController;
