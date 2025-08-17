/**
 * Supabase数据库服务模块
 * 提供数据库连接、查询、事务等基础功能
 */

const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

class SupabaseService {
  constructor() {
    this.supabaseUrl = process.env.SUPABASE_URL;
    this.supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    this.supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

    if (!this.supabaseUrl || !this.supabaseServiceKey) {
      throw new Error('Supabase配置缺失：需要SUPABASE_URL和SUPABASE_SERVICE_ROLE_KEY');
    }

    // 服务端客户端（具有完整权限）
    this.adminClient = createClient(this.supabaseUrl, this.supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 匿名客户端（用于公共操作）
    this.anonClient = createClient(this.supabaseUrl, this.supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  /**
   * 获取管理员客户端
   * @returns {Object} Supabase管理员客户端
   */
  getAdminClient() {
    return this.adminClient;
  }

  /**
   * 获取匿名客户端
   * @returns {Object} Supabase匿名客户端
   */
  getAnonClient() {
    return this.anonClient;
  }

  /**
   * 获取用户客户端（带认证）
   * @param {string} accessToken - 用户访问令牌
   * @returns {Object} 带用户认证的Supabase客户端
   */
  getUserClient(accessToken) {
    const client = createClient(this.supabaseUrl, this.supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });
    return client;
  }

  /**
   * 测试数据库连接
   * @returns {Promise<Object>} 连接测试结果
   */
  async testConnection() {
    try {
      const { data, error } = await this.adminClient
        .from('users')
        .select('count')
        .limit(1);

      if (error) {
        return {
          success: false,
          message: '数据库连接失败',
          error: error.message,
        };
      }

      return {
        success: true,
        message: '数据库连接正常',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        success: false,
        message: '数据库连接异常',
        error: error.message,
      };
    }
  }

  /**
   * 执行原始SQL查询
   * @param {string} query - SQL查询语句
   * @param {Array} params - 查询参数
   * @returns {Promise<Object>} 查询结果
   */
  async executeQuery(query, params = []) {
    try {
      const { data, error } = await this.adminClient.rpc('execute_sql', {
        query,
        params,
      });

      if (error) {
        throw new Error(error.message);
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      console.error('SQL查询执行错误:', error);
      return {
        success: false,
        message: 'SQL查询执行失败',
        error: error.message,
      };
    }
  }

  /**
   * 开始事务
   * @returns {Promise<Object>} 事务客户端
   */
  async beginTransaction() {
    // Supabase不直接支持事务，这里返回管理员客户端
    // 在实际应用中，可以使用数据库函数来实现事务逻辑
    return this.adminClient;
  }

  /**
   * 提交事务
   * @param {Object} transaction - 事务对象
   * @returns {Promise<boolean>} 提交结果
   */
  async commitTransaction(transaction) {
    // Supabase事务通过数据库函数处理
    return true;
  }

  /**
   * 回滚事务
   * @param {Object} transaction - 事务对象
   * @returns {Promise<boolean>} 回滚结果
   */
  async rollbackTransaction(transaction) {
    // Supabase事务通过数据库函数处理
    return true;
  }

  /**
   * 创建用户
   * @param {Object} userData - 用户数据
   * @returns {Promise<Object>} 创建结果
   */
  async createUser(userData) {
    try {
      const { data, error } = await this.adminClient.auth.admin.createUser({
        email: userData.email,
        password: userData.password,
        email_confirm: true,
        user_metadata: {
          full_name: userData.fullName,
          avatar_url: userData.avatarUrl,
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      // 创建用户资料记录
      const { error: profileError } = await this.adminClient
        .from('users')
        .insert({
          id: data.user.id,
          email: userData.email,
          full_name: userData.fullName,
          avatar_url: userData.avatarUrl,
          plan: 'free',
          created_at: new Date().toISOString(),
        });

      if (profileError) {
        // 如果创建资料失败，删除已创建的认证用户
        await this.adminClient.auth.admin.deleteUser(data.user.id);
        throw new Error(profileError.message);
      }

      return {
        success: true,
        data: {
          user: data.user,
          session: data.session,
        },
      };
    } catch (error) {
      console.error('创建用户错误:', error);
      return {
        success: false,
        message: '创建用户失败',
        error: error.message,
      };
    }
  }

  /**
   * 通过邮箱获取用户
   * @param {string} email - 用户邮箱
   * @returns {Promise<Object>} 用户信息
   */
  async getUserByEmail(email) {
    try {
      const { data, error } = await this.adminClient
        .from('users')
        .select('*')
        .eq('email', email)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return {
            success: false,
            message: '用户不存在',
            code: 'USER_NOT_FOUND',
          };
        }
        throw new Error(error.message);
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      console.error('获取用户错误:', error);
      return {
        success: false,
        message: '获取用户失败',
        error: error.message,
      };
    }
  }

  /**
   * 通过ID获取用户
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 用户信息
   */
  async getUserById(userId) {
    try {
      const { data, error } = await this.adminClient
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return {
            success: false,
            message: '用户不存在',
            code: 'USER_NOT_FOUND',
          };
        }
        throw new Error(error.message);
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      console.error('获取用户错误:', error);
      return {
        success: false,
        message: '获取用户失败',
        error: error.message,
      };
    }
  }

  /**
   * 更新用户信息
   * @param {string} userId - 用户ID
   * @param {Object} updateData - 更新数据
   * @returns {Promise<Object>} 更新结果
   */
  async updateUser(userId, updateData) {
    try {
      const { data, error } = await this.adminClient
        .from('users')
        .update({
          ...updateData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        throw new Error(error.message);
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      console.error('更新用户错误:', error);
      return {
        success: false,
        message: '更新用户失败',
        error: error.message,
      };
    }
  }

  /**
   * 删除用户
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteUser(userId) {
    try {
      // 删除用户相关数据
      await this.adminClient.from('generation_history').delete().eq('user_id', userId);
      await this.adminClient.from('images').delete().eq('user_id', userId);
      await this.adminClient.from('user_sessions').delete().eq('user_id', userId);
      await this.adminClient.from('user_plans').delete().eq('user_id', userId);

      // 删除用户资料
      const { error: profileError } = await this.adminClient
        .from('users')
        .delete()
        .eq('id', userId);

      if (profileError) {
        throw new Error(profileError.message);
      }

      // 删除认证用户
      const { error: authError } = await this.adminClient.auth.admin.deleteUser(userId);

      if (authError) {
        console.warn('删除认证用户失败:', authError.message);
      }

      return {
        success: true,
        message: '用户删除成功',
      };
    } catch (error) {
      console.error('删除用户错误:', error);
      return {
        success: false,
        message: '删除用户失败',
        error: error.message,
      };
    }
  }

  /**
   * 验证JWT令牌
   * @param {string} token - JWT令牌
   * @returns {Promise<Object>} 验证结果
   */
  async verifyToken(token) {
    try {
      const { data, error } = await this.adminClient.auth.getUser(token);

      if (error) {
        return {
          success: false,
          message: '令牌验证失败',
          error: error.message,
        };
      }

      return {
        success: true,
        data: data.user,
      };
    } catch (error) {
      console.error('令牌验证错误:', error);
      return {
        success: false,
        message: '令牌验证异常',
        error: error.message,
      };
    }
  }

  /**
   * 刷新访问令牌
   * @param {string} refreshToken - 刷新令牌
   * @returns {Promise<Object>} 刷新结果
   */
  async refreshAccessToken(refreshToken) {
    try {
      const { data, error } = await this.adminClient.auth.refreshSession({
        refresh_token: refreshToken,
      });

      if (error) {
        return {
          success: false,
          message: '令牌刷新失败',
          error: error.message,
        };
      }

      return {
        success: true,
        data: {
          session: data.session,
          user: data.user,
        },
      };
    } catch (error) {
      console.error('令牌刷新错误:', error);
      return {
        success: false,
        message: '令牌刷新异常',
        error: error.message,
      };
    }
  }

  /**
   * 生成安全的随机字符串
   * @param {number} length - 字符串长度
   * @returns {string} 随机字符串
   */
  generateSecureRandom(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 获取数据库统计信息
   * @returns {Promise<Object>} 统计信息
   */
  async getDatabaseStats() {
    try {
      const [usersCount, imagesCount, simulationsCount] = await Promise.all([
        this.adminClient.from('users').select('count').single(),
        this.adminClient.from('images').select('count').single(),
        this.adminClient.from('generation_history').select('count').single(),
      ]);

      return {
        success: true,
        data: {
          users: usersCount.data?.count || 0,
          images: imagesCount.data?.count || 0,
          simulations: simulationsCount.data?.count || 0,
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      console.error('获取数据库统计错误:', error);
      return {
        success: false,
        message: '获取数据库统计失败',
        error: error.message,
      };
    }
  }

  /**
   * 执行数据库健康检查
   * @returns {Promise<Object>} 健康检查结果
   */
  async healthCheck() {
    try {
      const startTime = Date.now();

      const { data, error } = await this.adminClient
        .from('users')
        .select('count')
        .limit(1);

      const responseTime = Date.now() - startTime;

      if (error) {
        return {
          success: false,
          status: 'unhealthy',
          message: '数据库查询失败',
          error: error.message,
          responseTime,
        };
      }

      return {
        success: true,
        status: 'healthy',
        message: '数据库运行正常',
        responseTime,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        success: false,
        status: 'error',
        message: '数据库健康检查异常',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// 创建单例实例
const supabaseService = new SupabaseService();

module.exports = supabaseService;
