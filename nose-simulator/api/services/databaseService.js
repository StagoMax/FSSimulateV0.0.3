/**
 * 数据库服务模块
 * 处理Supabase数据库连接、查询和事务管理
 */

const { createClient } = require('@supabase/supabase-js');
const { AppError } = require('../middleware/errorHandler');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 数据库服务类
 */
class DatabaseService {
  /**
   * 获取Supabase客户端实例
   * @returns {Object} Supabase客户端
   */
  static getClient() {
    return supabase;
  }

  /**
   * 测试数据库连接
   * @returns {Promise<boolean>} 连接测试结果
   */
  static async testConnection() {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('count')
        .limit(1);

      return !error;
    } catch (error) {
      console.error('数据库连接测试失败:', error);
      return false;
    }
  }

  /**
   * 执行原始SQL查询
   * @param {string} query - SQL查询语句
   * @param {Array} params - 查询参数
   * @returns {Promise<Object>} 查询结果
   */
  static async executeQuery(query, params = []) {
    try {
      const { data, error } = await supabase.rpc('execute_sql', {
        query,
        params,
      });

      if (error) {
        throw new Error(error.message);
      }

      return { success: true, data };
    } catch (error) {
      console.error('SQL查询执行失败:', error);
      throw new AppError(
        `数据库查询失败: ${error.message}`,
        500,
        'DATABASE_QUERY_FAILED',
      );
    }
  }

  /**
   * 用户相关数据库操作
   */
  static users = {
    /**
     * 创建用户
     * @param {Object} userData - 用户数据
     * @returns {Promise<Object>} 创建结果
     */
    async create(userData) {
      try {
        const { data, error } = await supabase
          .from('users')
          .insert([userData])
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('创建用户失败:', error);
        throw new AppError(
          `创建用户失败: ${error.message}`,
          500,
          'USER_CREATION_FAILED',
        );
      }
    },

    /**
     * 根据ID获取用户
     * @param {string} userId - 用户ID
     * @returns {Promise<Object>} 用户数据
     */
    async findById(userId) {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', userId)
          .single();

        if (error && error.code !== 'PGRST116') {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('获取用户失败:', error);
        throw new AppError(
          `获取用户失败: ${error.message}`,
          500,
          'USER_FETCH_FAILED',
        );
      }
    },

    /**
     * 根据邮箱获取用户
     * @param {string} email - 邮箱地址
     * @returns {Promise<Object>} 用户数据
     */
    async findByEmail(email) {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('email', email)
          .single();

        if (error && error.code !== 'PGRST116') {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('根据邮箱获取用户失败:', error);
        throw new AppError(
          `根据邮箱获取用户失败: ${error.message}`,
          500,
          'USER_FETCH_BY_EMAIL_FAILED',
        );
      }
    },

    /**
     * 更新用户
     * @param {string} userId - 用户ID
     * @param {Object} updateData - 更新数据
     * @returns {Promise<Object>} 更新结果
     */
    async update(userId, updateData) {
      try {
        const { data, error } = await supabase
          .from('users')
          .update(updateData)
          .eq('id', userId)
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('更新用户失败:', error);
        throw new AppError(
          `更新用户失败: ${error.message}`,
          500,
          'USER_UPDATE_FAILED',
        );
      }
    },

    /**
     * 删除用户
     * @param {string} userId - 用户ID
     * @returns {Promise<boolean>} 删除结果
     */
    async delete(userId) {
      try {
        const { error } = await supabase
          .from('users')
          .delete()
          .eq('id', userId);

        if (error) {
          throw new Error(error.message);
        }

        return true;
      } catch (error) {
        console.error('删除用户失败:', error);
        throw new AppError(
          `删除用户失败: ${error.message}`,
          500,
          'USER_DELETE_FAILED',
        );
      }
    },

    /**
     * 获取用户统计信息
     * @param {string} userId - 用户ID
     * @returns {Promise<Object>} 统计信息
     */
    async getStats(userId) {
      try {
        // 获取图像数量
        const { count: imageCount } = await supabase
          .from('images')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('deleted', false);

        // 获取模拟数量
        const { count: simulationCount } = await supabase
          .from('simulations')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId);

        // 获取完成的模拟数量
        const { count: completedSimulations } = await supabase
          .from('simulations')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('status', 'completed');

        return {
          imageCount: imageCount || 0,
          simulationCount: simulationCount || 0,
          completedSimulations: completedSimulations || 0,
        };
      } catch (error) {
        console.error('获取用户统计失败:', error);
        throw new AppError(
          `获取用户统计失败: ${error.message}`,
          500,
          'USER_STATS_FAILED',
        );
      }
    },
  };

  /**
   * 图像相关数据库操作
   */
  static images = {
    /**
     * 创建图像记录
     * @param {Object} imageData - 图像数据
     * @returns {Promise<Object>} 创建结果
     */
    async create(imageData) {
      try {
        const { data, error } = await supabase
          .from('images')
          .insert([imageData])
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('创建图像记录失败:', error);
        throw new AppError(
          `创建图像记录失败: ${error.message}`,
          500,
          'IMAGE_CREATION_FAILED',
        );
      }
    },

    /**
     * 获取用户图像列表
     * @param {string} userId - 用户ID
     * @param {Object} options - 查询选项
     * @returns {Promise<Object>} 图像列表
     */
    async findByUser(userId, options = {}) {
      try {
        const {
          page = 1,
          limit = 20,
          sortBy = 'created_at',
          sortOrder = 'desc',
          includeDeleted = false,
        } = options;

        let query = supabase
          .from('images')
          .select('*')
          .eq('user_id', userId);

        if (!includeDeleted) {
          query = query.eq('deleted', false);
        }

        query = query
          .order(sortBy, { ascending: sortOrder === 'asc' })
          .range((page - 1) * limit, page * limit - 1);

        const { data, error, count } = await query;

        if (error) {
          throw new Error(error.message);
        }

        return {
          data: data || [],
          pagination: {
            page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit),
          },
        };
      } catch (error) {
        console.error('获取用户图像列表失败:', error);
        throw new AppError(
          `获取用户图像列表失败: ${error.message}`,
          500,
          'IMAGE_FETCH_FAILED',
        );
      }
    },

    /**
     * 根据ID获取图像
     * @param {string} imageId - 图像ID
     * @returns {Promise<Object>} 图像数据
     */
    async findById(imageId) {
      try {
        const { data, error } = await supabase
          .from('images')
          .select('*')
          .eq('id', imageId)
          .single();

        if (error && error.code !== 'PGRST116') {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('获取图像失败:', error);
        throw new AppError(
          `获取图像失败: ${error.message}`,
          500,
          'IMAGE_FETCH_BY_ID_FAILED',
        );
      }
    },

    /**
     * 更新图像
     * @param {string} imageId - 图像ID
     * @param {Object} updateData - 更新数据
     * @returns {Promise<Object>} 更新结果
     */
    async update(imageId, updateData) {
      try {
        const { data, error } = await supabase
          .from('images')
          .update(updateData)
          .eq('id', imageId)
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('更新图像失败:', error);
        throw new AppError(
          `更新图像失败: ${error.message}`,
          500,
          'IMAGE_UPDATE_FAILED',
        );
      }
    },

    /**
     * 软删除图像
     * @param {string} imageId - 图像ID
     * @returns {Promise<boolean>} 删除结果
     */
    async softDelete(imageId) {
      try {
        const { error } = await supabase
          .from('images')
          .update({
            deleted: true,
            deleted_at: new Date().toISOString(),
          })
          .eq('id', imageId);

        if (error) {
          throw new Error(error.message);
        }

        return true;
      } catch (error) {
        console.error('软删除图像失败:', error);
        throw new AppError(
          `软删除图像失败: ${error.message}`,
          500,
          'IMAGE_SOFT_DELETE_FAILED',
        );
      }
    },

    /**
     * 永久删除图像
     * @param {string} imageId - 图像ID
     * @returns {Promise<boolean>} 删除结果
     */
    async hardDelete(imageId) {
      try {
        const { error } = await supabase
          .from('images')
          .delete()
          .eq('id', imageId);

        if (error) {
          throw new Error(error.message);
        }

        return true;
      } catch (error) {
        console.error('永久删除图像失败:', error);
        throw new AppError(
          `永久删除图像失败: ${error.message}`,
          500,
          'IMAGE_HARD_DELETE_FAILED',
        );
      }
    },
  };

  /**
   * 模拟相关数据库操作
   */
  static simulations = {
    /**
     * 创建模拟记录
     * @param {Object} simulationData - 模拟数据
     * @returns {Promise<Object>} 创建结果
     */
    async create(simulationData) {
      try {
        const { data, error } = await supabase
          .from('simulations')
          .insert([simulationData])
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('创建模拟记录失败:', error);
        throw new AppError(
          `创建模拟记录失败: ${error.message}`,
          500,
          'SIMULATION_CREATION_FAILED',
        );
      }
    },

    /**
     * 获取用户模拟列表
     * @param {string} userId - 用户ID
     * @param {Object} options - 查询选项
     * @returns {Promise<Object>} 模拟列表
     */
    async findByUser(userId, options = {}) {
      try {
        const {
          page = 1,
          limit = 20,
          status,
          sortBy = 'created_at',
          sortOrder = 'desc',
        } = options;

        let query = supabase
          .from('simulations')
          .select(`
            *,
            images!simulations_image_id_fkey(*)
          `)
          .eq('user_id', userId);

        if (status) {
          query = query.eq('status', status);
        }

        query = query
          .order(sortBy, { ascending: sortOrder === 'asc' })
          .range((page - 1) * limit, page * limit - 1);

        const { data, error, count } = await query;

        if (error) {
          throw new Error(error.message);
        }

        return {
          data: data || [],
          pagination: {
            page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit),
          },
        };
      } catch (error) {
        console.error('获取用户模拟列表失败:', error);
        throw new AppError(
          `获取用户模拟列表失败: ${error.message}`,
          500,
          'SIMULATION_FETCH_FAILED',
        );
      }
    },

    /**
     * 根据ID获取模拟
     * @param {string} simulationId - 模拟ID
     * @returns {Promise<Object>} 模拟数据
     */
    async findById(simulationId) {
      try {
        const { data, error } = await supabase
          .from('simulations')
          .select(`
            *,
            images!simulations_image_id_fkey(*),
            generation_logs(*)
          `)
          .eq('id', simulationId)
          .single();

        if (error && error.code !== 'PGRST116') {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('获取模拟失败:', error);
        throw new AppError(
          `获取模拟失败: ${error.message}`,
          500,
          'SIMULATION_FETCH_BY_ID_FAILED',
        );
      }
    },

    /**
     * 更新模拟
     * @param {string} simulationId - 模拟ID
     * @param {Object} updateData - 更新数据
     * @returns {Promise<Object>} 更新结果
     */
    async update(simulationId, updateData) {
      try {
        const { data, error } = await supabase
          .from('simulations')
          .update(updateData)
          .eq('id', simulationId)
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('更新模拟失败:', error);
        throw new AppError(
          `更新模拟失败: ${error.message}`,
          500,
          'SIMULATION_UPDATE_FAILED',
        );
      }
    },

    /**
     * 删除模拟
     * @param {string} simulationId - 模拟ID
     * @returns {Promise<boolean>} 删除结果
     */
    async delete(simulationId) {
      try {
        const { error } = await supabase
          .from('simulations')
          .delete()
          .eq('id', simulationId);

        if (error) {
          throw new Error(error.message);
        }

        return true;
      } catch (error) {
        console.error('删除模拟失败:', error);
        throw new AppError(
          `删除模拟失败: ${error.message}`,
          500,
          'SIMULATION_DELETE_FAILED',
        );
      }
    },
  };

  /**
   * 生成日志相关数据库操作
   */
  static generationLogs = {
    /**
     * 创建生成日志
     * @param {Object} logData - 日志数据
     * @returns {Promise<Object>} 创建结果
     */
    async create(logData) {
      try {
        const { data, error } = await supabase
          .from('generation_logs')
          .insert([logData])
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('创建生成日志失败:', error);
        throw new AppError(
          `创建生成日志失败: ${error.message}`,
          500,
          'LOG_CREATION_FAILED',
        );
      }
    },

    /**
     * 获取模拟的生成日志
     * @param {string} simulationId - 模拟ID
     * @returns {Promise<Array>} 日志列表
     */
    async findBySimulation(simulationId) {
      try {
        const { data, error } = await supabase
          .from('generation_logs')
          .select('*')
          .eq('simulation_id', simulationId)
          .order('created_at', { ascending: true });

        if (error) {
          throw new Error(error.message);
        }

        return data || [];
      } catch (error) {
        console.error('获取生成日志失败:', error);
        throw new AppError(
          `获取生成日志失败: ${error.message}`,
          500,
          'LOG_FETCH_FAILED',
        );
      }
    },

    /**
     * 更新生成日志
     * @param {string} logId - 日志ID
     * @param {Object} updateData - 更新数据
     * @returns {Promise<Object>} 更新结果
     */
    async update(logId, updateData) {
      try {
        const { data, error } = await supabase
          .from('generation_logs')
          .update(updateData)
          .eq('id', logId)
          .select()
          .single();

        if (error) {
          throw new Error(error.message);
        }

        return data;
      } catch (error) {
        console.error('更新生成日志失败:', error);
        throw new AppError(
          `更新生成日志失败: ${error.message}`,
          500,
          'LOG_UPDATE_FAILED',
        );
      }
    },
  };

  /**
   * 执行事务
   * @param {Function} transactionFn - 事务函数
   * @returns {Promise<any>} 事务结果
   */
  static async executeTransaction(transactionFn) {
    try {
      // Supabase不直接支持事务，这里模拟事务行为
      // 在实际应用中，可以使用数据库函数或存储过程来实现事务
      return await transactionFn(supabase);
    } catch (error) {
      console.error('事务执行失败:', error);
      throw new AppError(
        `事务执行失败: ${error.message}`,
        500,
        'TRANSACTION_FAILED',
      );
    }
  }

  /**
   * 获取数据库统计信息
   * @returns {Promise<Object>} 统计信息
   */
  static async getStats() {
    try {
      // 获取用户总数
      const { count: userCount } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });

      // 获取图像总数
      const { count: imageCount } = await supabase
        .from('images')
        .select('*', { count: 'exact', head: true })
        .eq('deleted', false);

      // 获取模拟总数
      const { count: simulationCount } = await supabase
        .from('simulations')
        .select('*', { count: 'exact', head: true });

      // 获取完成的模拟数
      const { count: completedSimulations } = await supabase
        .from('simulations')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'completed');

      return {
        users: userCount || 0,
        images: imageCount || 0,
        simulations: simulationCount || 0,
        completedSimulations: completedSimulations || 0,
      };
    } catch (error) {
      console.error('获取数据库统计失败:', error);
      throw new AppError(
        `获取数据库统计失败: ${error.message}`,
        500,
        'DATABASE_STATS_FAILED',
      );
    }
  }

  /**
   * 清理过期数据
   * @param {Object} options - 清理选项
   * @returns {Promise<Object>} 清理结果
   */
  static async cleanup(options = {}) {
    try {
      const {
        deleteOldLogs = true,
        deleteOldImages = true,
        logRetentionDays = 30,
        imageRetentionDays = 90,
      } = options;

      const results = {
        deletedLogs: 0,
        deletedImages: 0,
      };

      // 清理旧日志
      if (deleteOldLogs) {
        const logCutoffDate = new Date();
        logCutoffDate.setDate(logCutoffDate.getDate() - logRetentionDays);

        const { count } = await supabase
          .from('generation_logs')
          .delete()
          .lt('created_at', logCutoffDate.toISOString());

        results.deletedLogs = count || 0;
      }

      // 清理旧的已删除图像
      if (deleteOldImages) {
        const imageCutoffDate = new Date();
        imageCutoffDate.setDate(imageCutoffDate.getDate() - imageRetentionDays);

        const { count } = await supabase
          .from('images')
          .delete()
          .eq('deleted', true)
          .lt('deleted_at', imageCutoffDate.toISOString());

        results.deletedImages = count || 0;
      }

      return results;
    } catch (error) {
      console.error('数据库清理失败:', error);
      throw new AppError(
        `数据库清理失败: ${error.message}`,
        500,
        'DATABASE_CLEANUP_FAILED',
      );
    }
  }
}

module.exports = DatabaseService;
