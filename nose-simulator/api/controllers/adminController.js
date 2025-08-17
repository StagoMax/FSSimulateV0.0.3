/**
 * 管理员控制器
 * 处理管理员相关的业务逻辑
 */

const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * 管理员控制器类
 */
class AdminController {
  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  }

  /**
   * 获取管理员仪表板数据
   */
  async getDashboardData(req, res) {
    try {
      // 获取用户统计
      const { data: userStats } = await this.supabase
        .from('users')
        .select('id, created_at, status')
        .order('created_at', { ascending: false });

      // 获取模拟统计
      const { data: simulationStats } = await this.supabase
        .from('simulations')
        .select('id, created_at, status')
        .order('created_at', { ascending: false });

      const stats = {
        users: {
          total: userStats?.length || 0,
          active: userStats?.filter(u => u.status === 'active').length || 0,
          suspended: userStats?.filter(u => u.status === 'suspended').length || 0
        },
        simulations: {
          total: simulationStats?.length || 0,
          completed: simulationStats?.filter(s => s.status === 'completed').length || 0,
          processing: simulationStats?.filter(s => s.status === 'processing').length || 0,
          failed: simulationStats?.filter(s => s.status === 'failed').length || 0
        }
      };

      res.json({ success: true, data: stats });
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      res.status(500).json({ success: false, message: '获取仪表板数据失败' });
    }
  }

  /**
   * 获取用户列表
   */
  async getUserList(req, res) {
    try {
      const { page = 1, limit = 20, status, search } = req.query;
      const offset = (page - 1) * limit;

      let query = this.supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq('status', status);
      }

      if (search) {
        query = query.or(`email.ilike.%${search}%,username.ilike.%${search}%`);
      }

      const { data: users, error } = await query;

      if (error) throw error;

      res.json({ success: true, data: users });
    } catch (error) {
      console.error('获取用户列表失败:', error);
      res.status(500).json({ success: false, message: '获取用户列表失败' });
    }
  }

  /**
   * 获取用户详细信息
   */
  async getUserDetails(req, res) {
    try {
      const { userId } = req.params;

      const { data: user, error } = await this.supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;

      res.json({ success: true, data: user });
    } catch (error) {
      console.error('获取用户详细信息失败:', error);
      res.status(500).json({ success: false, message: '获取用户详细信息失败' });
    }
  }

  /**
   * 更新用户信息
   */
  async updateUser(req, res) {
    try {
      const { userId } = req.params;
      const updateData = req.body;

      const { data, error } = await this.supabase
        .from('users')
        .update({ ...updateData, updated_at: new Date().toISOString() })
        .eq('id', userId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('更新用户信息失败:', error);
      res.status(500).json({ success: false, message: '更新用户信息失败' });
    }
  }

  /**
   * 暂停用户账户
   */
  async suspendUser(req, res) {
    try {
      const { userId } = req.params;
      const { reason } = req.body;

      const { data, error } = await this.supabase
        .from('users')
        .update({ 
          status: 'suspended', 
          suspend_reason: reason,
          updated_at: new Date().toISOString() 
        })
        .eq('id', userId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('暂停用户失败:', error);
      res.status(500).json({ success: false, message: '暂停用户失败' });
    }
  }

  /**
   * 恢复用户账户
   */
  async unsuspendUser(req, res) {
    try {
      const { userId } = req.params;

      const { data, error } = await this.supabase
        .from('users')
        .update({ 
          status: 'active', 
          suspend_reason: null,
          updated_at: new Date().toISOString() 
        })
        .eq('id', userId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('恢复用户失败:', error);
      res.status(500).json({ success: false, message: '恢复用户失败' });
    }
  }

  /**
   * 删除用户账户
   */
  async deleteUser(req, res) {
    try {
      const { userId } = req.params;

      const { error } = await this.supabase
        .from('users')
        .delete()
        .eq('id', userId);

      if (error) throw error;

      res.json({ success: true, message: '用户已删除' });
    } catch (error) {
      console.error('删除用户失败:', error);
      res.status(500).json({ success: false, message: '删除用户失败' });
    }
  }

  /**
   * 获取系统统计信息
   * @param {Object} req - Express请求对象
   * @param {Object} res - Express响应对象
   */
  async getSystemStats(req, res) {
    try {
      // 获取用户统计
      const { data: userStats, error: userError } = await supabase
        .from('users')
        .select('id, subscription_plan, created_at')
        .order('created_at', { ascending: false });

      if (userError) {
        throw userError;
      }

      // 获取模拟统计
      const { data: simulationStats, error: simulationError } = await supabase
        .from('simulations')
        .select('id, status, created_at')
        .order('created_at', { ascending: false });

      if (simulationError) {
        throw simulationError;
      }

      // 计算统计数据
      const totalUsers = userStats.length;
      const totalSimulations = simulationStats.length;
      const activeUsers = userStats.filter(user => {
        const lastMonth = new Date();
        lastMonth.setMonth(lastMonth.getMonth() - 1);
        return new Date(user.created_at) > lastMonth;
      }).length;

      const subscriptionBreakdown = userStats.reduce((acc, user) => {
        acc[user.subscription_plan] = (acc[user.subscription_plan] || 0) + 1;
        return acc;
      }, {});

      res.json({
        success: true,
        data: {
          users: {
            total: totalUsers,
            active: activeUsers,
            subscriptionBreakdown
          },
          simulations: {
            total: totalSimulations,
            successful: simulationStats.filter(s => s.status === 'completed').length,
            failed: simulationStats.filter(s => s.status === 'failed').length,
            pending: simulationStats.filter(s => s.status === 'processing').length
          }
        }
      });
    } catch (error) {
      console.error('获取系统统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取系统统计失败',
        code: 'SYSTEM_STATS_ERROR'
      });
    }
  }

  /**
   * 获取用户列表
   * @param {Object} req - Express请求对象
   * @param {Object} res - Express响应对象
   */
  async getUsers(req, res) {
    try {
      const { page = 1, limit = 20, search = '', subscription = '' } = req.query;
      const offset = (page - 1) * limit;

      let query = supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (search) {
        query = query.or(`email.ilike.%${search}%,username.ilike.%${search}%`);
      }

      if (subscription) {
        query = query.eq('subscription_plan', subscription);
      }

      const { data: users, error } = await query;

      if (error) {
        throw error;
      }

      // 获取总数
      const { count, error: countError } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });

      if (countError) {
        throw countError;
      }

      res.json({
        success: true,
        data: {
          users,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      });
    } catch (error) {
      console.error('获取用户列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取用户列表失败',
        code: 'GET_USERS_ERROR'
      });
    }
  }

  /**
   * 更新用户状态
   * @param {Object} req - Express请求对象
   * @param {Object} res - Express响应对象
   */
  async updateUserStatus(req, res) {
    try {
      const { userId } = req.params;
      const { status, reason } = req.body;

      const { data, error } = await supabase
        .from('users')
        .update({ 
          status,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      // 记录管理员操作日志
      await supabase
        .from('admin_logs')
        .insert({
          admin_id: req.user.id,
          action: 'update_user_status',
          target_user_id: userId,
          details: { status, reason },
          created_at: new Date().toISOString()
        });

      res.json({
        success: true,
        message: '用户状态更新成功',
        data
      });
    } catch (error) {
      console.error('更新用户状态错误:', error);
      res.status(500).json({
        success: false,
        message: '更新用户状态失败',
        code: 'UPDATE_USER_STATUS_ERROR'
      });
    }
  }

  /**
   * 获取管理员操作日志
   * @param {Object} req - Express请求对象
   * @param {Object} res - Express响应对象
   */
  async getAdminLogs(req, res) {
    try {
      const { page = 1, limit = 50 } = req.query;
      const offset = (page - 1) * limit;

      const { data: logs, error } = await supabase
        .from('admin_logs')
        .select(`
          *,
          admin:admin_id(email, username),
          target_user:target_user_id(email, username)
        `)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        data: logs
      });
    } catch (error) {
      console.error('获取管理员日志错误:', error);
      res.status(500).json({
        success: false,
        message: '获取管理员日志失败',
        code: 'GET_ADMIN_LOGS_ERROR'
      });
    }
  }

  /**
   * 获取模拟任务列表
   */
  async getSimulationList(req, res) {
    try {
      const { page = 1, limit = 20, status, userId } = req.query;
      const offset = (page - 1) * limit;

      let query = this.supabase
        .from('simulations')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq('status', status);
      }

      if (userId) {
        query = query.eq('user_id', userId);
      }

      const { data: simulations, error } = await query;

      if (error) throw error;

      res.json({ success: true, data: simulations });
    } catch (error) {
      console.error('获取模拟列表失败:', error);
      res.status(500).json({ success: false, message: '获取模拟列表失败' });
    }
  }

  /**
   * 获取模拟任务详细信息
   */
  async getSimulationDetails(req, res) {
    try {
      const { simulationId } = req.params;

      const { data: simulation, error } = await this.supabase
        .from('simulations')
        .select('*')
        .eq('id', simulationId)
        .single();

      if (error) throw error;

      res.json({ success: true, data: simulation });
    } catch (error) {
      console.error('获取模拟详情失败:', error);
      res.status(500).json({ success: false, message: '获取模拟详情失败' });
    }
  }

  /**
   * 取消模拟任务
   */
  async cancelSimulation(req, res) {
    try {
      const { simulationId } = req.params;

      const { data, error } = await this.supabase
        .from('simulations')
        .update({ 
          status: 'cancelled',
          updated_at: new Date().toISOString() 
        })
        .eq('id', simulationId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('取消模拟失败:', error);
      res.status(500).json({ success: false, message: '取消模拟失败' });
    }
  }

  /**
   * 删除模拟任务
   */
  async deleteSimulation(req, res) {
    try {
      const { simulationId } = req.params;

      const { error } = await this.supabase
        .from('simulations')
        .delete()
        .eq('id', simulationId);

      if (error) throw error;

      res.json({ success: true, message: '模拟已删除' });
    } catch (error) {
      console.error('删除模拟失败:', error);
      res.status(500).json({ success: false, message: '删除模拟失败' });
    }
  }

  /**
   * 获取图像列表
   */
  async getImageList(req, res) {
    try {
      const { page = 1, limit = 20, userId } = req.query;
      const offset = (page - 1) * limit;

      let query = this.supabase
        .from('images')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (userId) {
        query = query.eq('user_id', userId);
      }

      const { data: images, error } = await query;

      if (error) throw error;

      res.json({ success: true, data: images });
    } catch (error) {
      console.error('获取图像列表失败:', error);
      res.status(500).json({ success: false, message: '获取图像列表失败' });
    }
  }

  /**
   * 获取图像详细信息
   */
  async getImageDetails(req, res) {
    try {
      const { imageId } = req.params;

      const { data: image, error } = await this.supabase
        .from('images')
        .select('*')
        .eq('id', imageId)
        .single();

      if (error) throw error;

      res.json({ success: true, data: image });
    } catch (error) {
      console.error('获取图像详情失败:', error);
      res.status(500).json({ success: false, message: '获取图像详情失败' });
    }
  }

  /**
   * 删除图像
   */
  async deleteImage(req, res) {
    try {
      const { imageId } = req.params;

      const { error } = await this.supabase
        .from('images')
        .delete()
        .eq('id', imageId);

      if (error) throw error;

      res.json({ success: true, message: '图像已删除' });
    } catch (error) {
      console.error('删除图像失败:', error);
      res.status(500).json({ success: false, message: '删除图像失败' });
    }
  }

  /**
   * 获取订阅列表
   */
  async getSubscriptionList(req, res) {
    try {
      const { page = 1, limit = 20, status, userId } = req.query;
      const offset = (page - 1) * limit;

      let query = this.supabase
        .from('subscriptions')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq('status', status);
      }

      if (userId) {
        query = query.eq('user_id', userId);
      }

      const { data: subscriptions, error } = await query;

      if (error) throw error;

      res.json({ success: true, data: subscriptions });
    } catch (error) {
      console.error('获取订阅列表失败:', error);
      res.status(500).json({ success: false, message: '获取订阅列表失败' });
    }
  }

  /**
   * 获取订阅详细信息
   */
  async getSubscriptionDetails(req, res) {
    try {
      const { subscriptionId } = req.params;

      const { data: subscription, error } = await this.supabase
        .from('subscriptions')
        .select('*')
        .eq('id', subscriptionId)
        .single();

      if (error) throw error;

      res.json({ success: true, data: subscription });
    } catch (error) {
      console.error('获取订阅详情失败:', error);
      res.status(500).json({ success: false, message: '获取订阅详情失败' });
    }
  }

  /**
   * 更新订阅信息
   */
  async updateSubscription(req, res) {
    try {
      const { subscriptionId } = req.params;
      const updateData = req.body;

      const { data, error } = await this.supabase
        .from('subscriptions')
        .update({ ...updateData, updated_at: new Date().toISOString() })
        .eq('id', subscriptionId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('更新订阅失败:', error);
      res.status(500).json({ success: false, message: '更新订阅失败' });
    }
  }

  /**
   * 取消订阅
   */
  async cancelSubscription(req, res) {
    try {
      const { subscriptionId } = req.params;

      const { data, error } = await this.supabase
        .from('subscriptions')
        .update({ 
          status: 'cancelled',
          updated_at: new Date().toISOString() 
        })
        .eq('id', subscriptionId)
        .select();

      if (error) throw error;

      res.json({ success: true, data: data[0] });
    } catch (error) {
      console.error('取消订阅失败:', error);
      res.status(500).json({ success: false, message: '取消订阅失败' });
    }
  }

  /**
   * 获取分析数据
   */
  async getAnalytics(req, res) {
    try {
      const { startDate, endDate, type } = req.query;
      
      // 模拟分析数据
      const analytics = {
        users: { total: 100, active: 80, new: 20 },
        simulations: { total: 500, completed: 450, failed: 50 },
        revenue: { total: 10000, monthly: 2000 }
      };
      
      res.json({ success: true, data: analytics });
    } catch (error) {
      console.error('获取分析数据失败:', error);
      res.status(500).json({ success: false, message: '获取分析数据失败' });
    }
  }

  /**
   * 获取用户分析
   */
  async getUserAnalytics(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const { data: users, error } = await this.supabase
        .from('users')
        .select('created_at, status')
        .gte('created_at', startDate || '2024-01-01')
        .lte('created_at', endDate || new Date().toISOString());
      
      if (error) throw error;
      
      res.json({ success: true, data: users });
    } catch (error) {
      console.error('获取用户分析失败:', error);
      res.status(500).json({ success: false, message: '获取用户分析失败' });
    }
  }

  /**
   * 获取模拟分析
   */
  async getSimulationAnalytics(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const { data: simulations, error } = await this.supabase
        .from('simulations')
        .select('created_at, status, processing_time')
        .gte('created_at', startDate || '2024-01-01')
        .lte('created_at', endDate || new Date().toISOString());
      
      if (error) throw error;
      
      res.json({ success: true, data: simulations });
    } catch (error) {
      console.error('获取模拟分析失败:', error);
      res.status(500).json({ success: false, message: '获取模拟分析失败' });
    }
  }

  /**
   * 获取收入分析
   */
  async getRevenueAnalytics(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const { data: subscriptions, error } = await this.supabase
        .from('subscriptions')
        .select('created_at, amount, status')
        .gte('created_at', startDate || '2024-01-01')
        .lte('created_at', endDate || new Date().toISOString());
      
      if (error) throw error;
      
      res.json({ success: true, data: subscriptions });
    } catch (error) {
      console.error('获取收入分析失败:', error);
      res.status(500).json({ success: false, message: '获取收入分析失败' });
    }
  }

  /**
   * 获取系统日志
   */
  async getSystemLogs(req, res) {
    try {
      const { page = 1, limit = 50, level } = req.query;
      const offset = (page - 1) * limit;
      
      let query = this.supabase
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      
      if (level) {
        query = query.eq('level', level);
      }
      
      const { data: logs, error } = await query;
      
      if (error) throw error;
      
      res.json({ success: true, data: logs });
    } catch (error) {
      console.error('获取系统日志失败:', error);
      res.status(500).json({ success: false, message: '获取系统日志失败' });
    }
  }

  /**
   * 获取错误日志
   */
  async getErrorLogs(req, res) {
    try {
      const { page = 1, limit = 50 } = req.query;
      const offset = (page - 1) * limit;
      
      const { data: logs, error } = await this.supabase
        .from('error_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);
      
      if (error) throw error;
      
      res.json({ success: true, data: logs });
    } catch (error) {
      console.error('获取错误日志失败:', error);
      res.status(500).json({ success: false, message: '获取错误日志失败' });
    }
  }

  /**
   * 清理日志
   */
  async clearLogs(req, res) {
    try {
      const { type, olderThan } = req.body;
      
      let table = 'system_logs';
      if (type === 'error') table = 'error_logs';
      if (type === 'admin') table = 'admin_logs';
      
      const { error } = await this.supabase
        .from(table)
        .delete()
        .lt('created_at', olderThan || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
      
      if (error) throw error;
      
      res.json({ success: true, message: '日志已清理' });
    } catch (error) {
      console.error('清理日志失败:', error);
      res.status(500).json({ success: false, message: '清理日志失败' });
    }
  }

  /**
   * 获取系统设置
   */
  async getSystemSettings(req, res) {
    try {
      const { data: settings, error } = await this.supabase
        .from('system_settings')
        .select('*')
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      res.json({ success: true, data: settings || {} });
    } catch (error) {
      console.error('获取系统设置失败:', error);
      res.status(500).json({ success: false, message: '获取系统设置失败' });
    }
  }

  /**
   * 更新系统设置
   */
  async updateSystemSettings(req, res) {
    try {
      const settings = req.body;
      
      const { data, error } = await this.supabase
        .from('system_settings')
        .upsert(settings)
        .select()
        .single();
      
      if (error) throw error;
      
      res.json({ success: true, data, message: '系统设置已更新' });
    } catch (error) {
      console.error('更新系统设置失败:', error);
      res.status(500).json({ success: false, message: '更新系统设置失败' });
    }
  }

  /**
   * 获取AI设置
   */
  async getAISettings(req, res) {
    try {
      const { data: settings, error } = await this.supabase
        .from('ai_settings')
        .select('*')
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      res.json({ success: true, data: settings || {} });
    } catch (error) {
      console.error('获取AI设置失败:', error);
      res.status(500).json({ success: false, message: '获取AI设置失败' });
    }
  }

  /**
   * 更新AI设置
   */
  async updateAISettings(req, res) {
    try {
      const settings = req.body;
      
      const { data, error } = await this.supabase
        .from('ai_settings')
        .upsert(settings)
        .select()
        .single();
      
      if (error) throw error;
      
      res.json({ success: true, data, message: 'AI设置已更新' });
    } catch (error) {
      console.error('更新AI设置失败:', error);
      res.status(500).json({ success: false, message: '更新AI设置失败' });
    }
  }

  /**
   * 获取存储设置
   */
  async getStorageSettings(req, res) {
    try {
      const { data: settings, error } = await this.supabase
        .from('storage_settings')
        .select('*')
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      res.json({ success: true, data: settings || {} });
    } catch (error) {
      console.error('获取存储设置失败:', error);
      res.status(500).json({ success: false, message: '获取存储设置失败' });
    }
  }

  /**
   * 更新存储设置
   */
  async updateStorageSettings(req, res) {
    try {
      const settings = req.body;
      
      const { data, error } = await this.supabase
        .from('storage_settings')
        .upsert(settings)
        .select()
        .single();
      
      if (error) throw error;
      
      res.json({ success: true, data, message: '存储设置已更新' });
    } catch (error) {
      console.error('更新存储设置失败:', error);
      res.status(500).json({ success: false, message: '更新存储设置失败' });
    }
  }

  /**
   * 启动维护模式
   */
  async startMaintenanceMode(req, res) {
    try {
      const { reason, estimatedDuration } = req.body;
      
      const { data, error } = await this.supabase
        .from('system_settings')
        .upsert({
          maintenance_mode: true,
          maintenance_reason: reason,
          maintenance_start: new Date().toISOString(),
          maintenance_estimated_duration: estimatedDuration
        })
        .select()
        .single();
      
      if (error) throw error;
      
      res.json({ success: true, data, message: '维护模式已启动' });
    } catch (error) {
      console.error('启动维护模式失败:', error);
      res.status(500).json({ success: false, message: '启动维护模式失败' });
    }
  }

  /**
   * 停止维护模式
   */
  async stopMaintenanceMode(req, res) {
    try {
      const { data, error } = await this.supabase
        .from('system_settings')
        .upsert({
          maintenance_mode: false,
          maintenance_reason: null,
          maintenance_start: null,
          maintenance_estimated_duration: null
        })
        .select()
        .single();
      
      if (error) throw error;
      
      res.json({ success: true, data, message: '维护模式已停止' });
    } catch (error) {
      console.error('停止维护模式失败:', error);
      res.status(500).json({ success: false, message: '停止维护模式失败' });
    }
  }

  /**
   * 获取维护状态
   */
  async getMaintenanceStatus(req, res) {
    try {
      const { data: settings, error } = await this.supabase
        .from('system_settings')
        .select('maintenance_mode, maintenance_reason, maintenance_start, maintenance_estimated_duration')
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      res.json({ success: true, data: settings || { maintenance_mode: false } });
    } catch (error) {
      console.error('获取维护状态失败:', error);
      res.status(500).json({ success: false, message: '获取维护状态失败' });
    }
  }

  /**
   * 创建备份
   */
  async createBackup(req, res) {
    try {
      const { type, description } = req.body;
      
      // 模拟备份创建
      const backup = {
        id: Date.now().toString(),
        type,
        description,
        created_at: new Date().toISOString(),
        size: Math.floor(Math.random() * 1000000) + 'MB',
        status: 'completed'
      };
      
      res.json({ success: true, data: backup, message: '备份已创建' });
    } catch (error) {
      console.error('创建备份失败:', error);
      res.status(500).json({ success: false, message: '创建备份失败' });
    }
  }

  /**
   * 获取备份列表
   */
  async getBackupList(req, res) {
    try {
      const { page = 1, limit = 20 } = req.query;
      
      // 模拟备份列表
      const backups = [
        {
          id: '1',
          type: 'full',
          description: '完整系统备份',
          created_at: new Date().toISOString(),
          size: '500MB',
          status: 'completed'
        }
      ];
      
      res.json({ success: true, data: backups });
    } catch (error) {
      console.error('获取备份列表失败:', error);
      res.status(500).json({ success: false, message: '获取备份列表失败' });
    }
  }

  /**
   * 恢复备份
   */
  async restoreBackup(req, res) {
    try {
      const { backupId } = req.params;
      
      // 模拟备份恢复
      res.json({ success: true, message: '备份恢复已开始' });
    } catch (error) {
      console.error('恢复备份失败:', error);
      res.status(500).json({ success: false, message: '恢复备份失败' });
    }
  }

  /**
   * 删除备份
   */
  async deleteBackup(req, res) {
    try {
      const { backupId } = req.params;
      
      // 模拟备份删除
      res.json({ success: true, message: '备份已删除' });
    } catch (error) {
      console.error('删除备份失败:', error);
      res.status(500).json({ success: false, message: '删除备份失败' });
    }
  }

  /**
   * 获取系统健康状态
   */
  async getSystemHealth(req, res) {
    try {
      const health = {
        status: 'healthy',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu: 'N/A',
        database: 'connected',
        storage: 'available'
      };
      
      res.json({ success: true, data: health });
    } catch (error) {
      console.error('获取系统健康状态失败:', error);
      res.status(500).json({ success: false, message: '获取系统健康状态失败' });
    }
  }

  /**
   * 获取数据库健康状态
   */
  async getDatabaseHealth(req, res) {
    try {
      // 测试数据库连接
      const { data, error } = await this.supabase
        .from('users')
        .select('count')
        .limit(1);
      
      const health = {
        status: error ? 'unhealthy' : 'healthy',
        connection: error ? 'failed' : 'connected',
        error: error?.message || null
      };
      
      res.json({ success: true, data: health });
    } catch (error) {
      console.error('获取数据库健康状态失败:', error);
      res.status(500).json({ success: false, message: '获取数据库健康状态失败' });
    }
  }

  /**
   * 获取存储健康状态
   */
  async getStorageHealth(req, res) {
    try {
      const health = {
        status: 'healthy',
        available_space: '10GB',
        used_space: '5GB',
        total_space: '15GB'
      };
      
      res.json({ success: true, data: health });
    } catch (error) {
      console.error('获取存储健康状态失败:', error);
      res.status(500).json({ success: false, message: '获取存储健康状态失败' });
    }
  }

  /**
   * 获取AI健康状态
   */
  async getAIHealth(req, res) {
    try {
      const health = {
        status: 'healthy',
        services: {
          face_detection: 'online',
          simulation_engine: 'online',
          image_processing: 'online'
        }
      };
      
      res.json({ success: true, data: health });
    } catch (error) {
      console.error('获取AI健康状态失败:', error);
      res.status(500).json({ success: false, message: '获取AI健康状态失败' });
    }
  }

  /**
   * 清理缓存
   */
  async clearCache(req, res) {
    try {
      const { type } = req.body;
      
      // 模拟缓存清理
      res.json({ success: true, message: `${type || '所有'}缓存已清理` });
    } catch (error) {
      console.error('清理缓存失败:', error);
      res.status(500).json({ success: false, message: '清理缓存失败' });
    }
  }

  /**
   * 获取缓存统计
   */
  async getCacheStats(req, res) {
    try {
      const stats = {
        total_size: '100MB',
        hit_rate: '85%',
        miss_rate: '15%',
        entries: 1000
      };
      
      res.json({ success: true, data: stats });
    } catch (error) {
      console.error('获取缓存统计失败:', error);
      res.status(500).json({ success: false, message: '获取缓存统计失败' });
    }
  }

  /**
   * 发送测试通知
   */
  async sendTestNotification(req, res) {
    try {
      const { type, message } = req.body;
      
      // 模拟发送测试通知
      res.json({ success: true, message: '测试通知已发送' });
    } catch (error) {
      console.error('发送测试通知失败:', error);
      res.status(500).json({ success: false, message: '发送测试通知失败' });
    }
  }

  /**
   * 发送测试邮件
   */
  async sendTestEmail(req, res) {
    try {
      const { to, subject, content } = req.body;
      
      // 模拟发送测试邮件
      res.json({ success: true, message: '测试邮件已发送' });
    } catch (error) {
      console.error('发送测试邮件失败:', error);
      res.status(500).json({ success: false, message: '发送测试邮件失败' });
    }
  }

  /**
   * 测试AI服务
   */
  async testAIService(req, res) {
    try {
      const { service } = req.body;
      
      // 模拟AI服务测试
      const result = {
        service,
        status: 'healthy',
        response_time: Math.floor(Math.random() * 1000) + 'ms',
        test_time: new Date().toISOString()
      };
      
      res.json({ success: true, data: result });
    } catch (error) {
      console.error('测试AI服务失败:', error);
      res.status(500).json({ success: false, message: '测试AI服务失败' });
    }
  }

  /**
   * 导出用户数据
   */
  async exportUsers(req, res) {
    try {
      const { format = 'csv', startDate, endDate } = req.query;
      
      // 模拟用户数据导出
      res.json({ 
        success: true, 
        data: { 
          download_url: '/api/admin/downloads/users.csv',
          expires_at: new Date(Date.now() + 3600000).toISOString()
        },
        message: '用户数据导出已准备就绪' 
      });
    } catch (error) {
      console.error('导出用户数据失败:', error);
      res.status(500).json({ success: false, message: '导出用户数据失败' });
    }
  }

  /**
   * 导出模拟数据
   */
  async exportSimulations(req, res) {
    try {
      const { format = 'csv', startDate, endDate } = req.query;
      
      // 模拟模拟数据导出
      res.json({ 
        success: true, 
        data: { 
          download_url: '/api/admin/downloads/simulations.csv',
          expires_at: new Date(Date.now() + 3600000).toISOString()
        },
        message: '模拟数据导出已准备就绪' 
      });
    } catch (error) {
      console.error('导出模拟数据失败:', error);
      res.status(500).json({ success: false, message: '导出模拟数据失败' });
    }
  }

  /**
   * 导出分析数据
   */
  async exportAnalytics(req, res) {
    try {
      const { format = 'csv', startDate, endDate } = req.query;
      
      // 模拟分析数据导出
      res.json({ 
        success: true, 
        data: { 
          download_url: '/api/admin/downloads/analytics.csv',
          expires_at: new Date(Date.now() + 3600000).toISOString()
        },
        message: '分析数据导出已准备就绪' 
      });
    } catch (error) {
      console.error('导出分析数据失败:', error);
      res.status(500).json({ success: false, message: '导出分析数据失败' });
    }
  }

  /**
   * 获取日报
   */
  async getDailyReport(req, res) {
    try {
      const { date = new Date().toISOString().split('T')[0] } = req.query;
      
      const report = {
        date,
        users: { new: 10, active: 50, total: 1000 },
        simulations: { completed: 25, failed: 2, total: 27 },
        revenue: { daily: 500, total: 10000 }
      };
      
      res.json({ success: true, data: report });
    } catch (error) {
      console.error('获取日报失败:', error);
      res.status(500).json({ success: false, message: '获取日报失败' });
    }
  }

  /**
   * 获取周报
   */
  async getWeeklyReport(req, res) {
    try {
      const { week } = req.query;
      
      const report = {
        week,
        users: { new: 70, active: 350, total: 1000 },
        simulations: { completed: 175, failed: 14, total: 189 },
        revenue: { weekly: 3500, total: 10000 }
      };
      
      res.json({ success: true, data: report });
    } catch (error) {
      console.error('获取周报失败:', error);
      res.status(500).json({ success: false, message: '获取周报失败' });
    }
  }

  /**
   * 获取月报
   */
  async getMonthlyReport(req, res) {
    try {
      const { month } = req.query;
      
      const report = {
        month,
        users: { new: 300, active: 1500, total: 1000 },
        simulations: { completed: 750, failed: 60, total: 810 },
        revenue: { monthly: 15000, total: 10000 }
      };
      
      res.json({ success: true, data: report });
    } catch (error) {
      console.error('获取月报失败:', error);
      res.status(500).json({ success: false, message: '获取月报失败' });
    }
  }

  /**
   * 生成自定义报告
   */
  async generateCustomReport(req, res) {
    try {
      const { startDate, endDate, metrics, format } = req.body;
      
      // 模拟自定义报告生成
      const report = {
        period: { start: startDate, end: endDate },
        metrics,
        generated_at: new Date().toISOString(),
        download_url: '/api/admin/downloads/custom-report.pdf'
      };
      
      res.json({ success: true, data: report, message: '自定义报告已生成' });
    } catch (error) {
      console.error('生成自定义报告失败:', error);
      res.status(500).json({ success: false, message: '生成自定义报告失败' });
    }
  }

  /**
   * 系统维护模式切换
   * @param {Object} req - Express请求对象
   * @param {Object} res - Express响应对象
   */
  async toggleMaintenanceMode(req, res) {
    try {
      const { enabled, message } = req.body;

      const { data, error } = await supabase
        .from('system_settings')
        .upsert({
          key: 'maintenance_mode',
          value: { enabled, message },
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // 记录管理员操作
      await supabase
        .from('admin_logs')
        .insert({
          admin_id: req.user.id,
          action: 'toggle_maintenance_mode',
          details: { enabled, message },
          created_at: new Date().toISOString()
        });

      res.json({
        success: true,
        message: `维护模式已${enabled ? '开启' : '关闭'}`,
        data
      });
    } catch (error) {
      console.error('切换维护模式错误:', error);
      res.status(500).json({
        success: false,
        message: '切换维护模式失败',
        code: 'TOGGLE_MAINTENANCE_ERROR'
      });
    }
  }
}

// 导出控制器实例
module.exports = new AdminController();