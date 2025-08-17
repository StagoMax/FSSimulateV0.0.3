/**
 * 模拟服务模块
 * 处理鼻整形模拟的业务逻辑和数据管理
 */

const { createClient } = require('@supabase/supabase-js');
const aiService = require('./aiService');
const imageService = require('./imageService');
const crypto = require('crypto');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * 模拟服务类
 * 管理鼻整形模拟的创建、处理和存储
 */
class SimulationService {
  constructor() {
    this.simulationTypes = {
      rhinoplasty: '完整鼻整形',
      nose_reduction: '鼻部缩小',
      nose_augmentation: '鼻部增强',
      nose_refinement: '鼻部精修'
    };
    
    this.simulationStatuses = {
      pending: '等待处理',
      processing: '处理中',
      completed: '已完成',
      failed: '处理失败',
      cancelled: '已取消'
    };
    
    this.defaultParameters = {
      noseShape: 'natural',
      intensity: 0.7,
      style: 'natural',
      quality: 'standard',
      adjustmentAreas: ['bridge', 'tip', 'nostrils']
    };
  }

  /**
   * 创建新的模拟任务
   * @param {string} userId - 用户ID
   * @param {Object} simulationData - 模拟数据
   * @returns {Promise<Object>} 创建结果
   */
  async createSimulation(userId, simulationData) {
    try {
      const {
        imageId,
        simulationType,
        parameters = {}
      } = simulationData;
      
      // 验证图像是否存在且属于用户
      const imageInfo = await this.validateUserImage(userId, imageId);
      
      // 合并参数
      const finalParameters = {
        ...this.defaultParameters,
        ...parameters
      };
      
      // 生成模拟ID
      const simulationId = this.generateSimulationId();
      
      // 创建模拟记录
      const { data: simulation, error: createError } = await supabase
        .from('simulations')
        .insert({
          id: simulationId,
          user_id: userId,
          image_id: imageId,
          simulation_type: simulationType,
          parameters: finalParameters,
          status: 'pending',
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (createError) {
        throw new Error(`创建模拟记录失败: ${createError.message}`);
      }
      
      // 异步处理模拟
      this.processSimulationAsync(simulation, imageInfo);
      
      return {
        success: true,
        simulationId,
        status: 'pending',
        estimatedTime: this.getEstimatedProcessingTime(simulationType),
        message: '模拟任务已创建，正在处理中...'
      };
    } catch (error) {
      console.error('创建模拟错误:', error);
      throw new Error(`创建模拟失败: ${error.message}`);
    }
  }

  /**
   * 获取模拟详情
   * @param {string} simulationId - 模拟ID
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 模拟详情
   */
  async getSimulation(simulationId, userId) {
    try {
      const { data: simulation, error } = await supabase
        .from('simulations')
        .select(`
          *,
          images!simulations_image_id_fkey (
            id,
            original_name,
            file_path,
            bucket,
            thumbnails
          )
        `)
        .eq('id', simulationId)
        .eq('user_id', userId)
        .single();
      
      if (error) {
        if (error.code === 'PGRST116') {
          throw new Error('模拟记录不存在');
        }
        throw new Error(`查询模拟失败: ${error.message}`);
      }
      
      // 添加结果图像URL
      if (simulation.result_image_path) {
        simulation.resultImageUrl = imageService.getPublicUrl(
          'simulation-results',
          simulation.result_image_path
        );
      }
      
      // 添加原始图像URL
      if (simulation.images) {
        simulation.originalImageUrl = imageService.getPublicUrl(
          simulation.images.bucket,
          simulation.images.file_path
        );
        simulation.originalThumbnails = imageService.getThumbnailUrls(
          simulation.images.bucket,
          simulation.images.file_path
        );
      }
      
      return {
        success: true,
        simulation
      };
    } catch (error) {
      console.error('获取模拟详情错误:', error);
      throw new Error(`获取模拟详情失败: ${error.message}`);
    }
  }

  /**
   * 获取用户模拟历史
   * @param {string} userId - 用户ID
   * @param {Object} options - 查询选项
   * @returns {Promise<Object>} 模拟历史列表
   */
  async getUserSimulations(userId, options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        status,
        type,
        sortBy = 'created_at',
        sortOrder = 'desc'
      } = options;
      
      let query = supabase
        .from('simulations')
        .select(`
          *,
          images!simulations_image_id_fkey (
            id,
            original_name,
            file_path,
            bucket,
            thumbnails
          )
        `, { count: 'exact' })
        .eq('user_id', userId);
      
      if (status) {
        query = query.eq('status', status);
      }
      
      if (type) {
        query = query.eq('simulation_type', type);
      }
      
      const offset = (page - 1) * limit;
      query = query
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1);
      
      const { data: simulations, error, count } = await query;
      
      if (error) {
        throw new Error(`查询模拟历史失败: ${error.message}`);
      }
      
      // 添加图像URLs
      const simulationsWithUrls = simulations.map(simulation => {
        const result = { ...simulation };
        
        if (simulation.result_image_path) {
          result.resultImageUrl = imageService.getPublicUrl(
            'simulation-results',
            simulation.result_image_path
          );
        }
        
        if (simulation.images) {
          result.originalImageUrl = imageService.getPublicUrl(
            simulation.images.bucket,
            simulation.images.file_path
          );
          result.originalThumbnails = imageService.getThumbnailUrls(
            simulation.images.bucket,
            simulation.images.file_path
          );
        }
        
        return result;
      });
      
      return {
        success: true,
        simulations: simulationsWithUrls,
        pagination: {
          page,
          limit,
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      };
    } catch (error) {
      console.error('获取用户模拟历史错误:', error);
      throw new Error(`获取模拟历史失败: ${error.message}`);
    }
  }

  /**
   * 删除模拟记录
   * @param {string} simulationId - 模拟ID
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteSimulation(simulationId, userId) {
    try {
      // 获取模拟记录
      const { data: simulation, error: fetchError } = await supabase
        .from('simulations')
        .select('result_image_path')
        .eq('id', simulationId)
        .eq('user_id', userId)
        .single();
      
      if (fetchError) {
        if (fetchError.code === 'PGRST116') {
          throw new Error('模拟记录不存在');
        }
        throw new Error(`查询模拟记录失败: ${fetchError.message}`);
      }
      
      // 删除结果图像
      if (simulation.result_image_path) {
        try {
          await imageService.deleteImage(
            'simulation-results',
            simulation.result_image_path,
            userId
          );
        } catch (error) {
          console.error('删除结果图像失败:', error);
        }
      }
      
      // 删除模拟记录
      const { error: deleteError } = await supabase
        .from('simulations')
        .delete()
        .eq('id', simulationId)
        .eq('user_id', userId);
      
      if (deleteError) {
        throw new Error(`删除模拟记录失败: ${deleteError.message}`);
      }
      
      return {
        success: true,
        message: '模拟记录删除成功'
      };
    } catch (error) {
      console.error('删除模拟错误:', error);
      throw new Error(`删除模拟失败: ${error.message}`);
    }
  }

  /**
   * 取消模拟任务
   * @param {string} simulationId - 模拟ID
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 取消结果
   */
  async cancelSimulation(simulationId, userId) {
    try {
      const { data: simulation, error: updateError } = await supabase
        .from('simulations')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString(),
          error_message: '用户取消'
        })
        .eq('id', simulationId)
        .eq('user_id', userId)
        .in('status', ['pending', 'processing'])
        .select()
        .single();
      
      if (updateError) {
        if (updateError.code === 'PGRST116') {
          throw new Error('模拟记录不存在或无法取消');
        }
        throw new Error(`取消模拟失败: ${updateError.message}`);
      }
      
      return {
        success: true,
        message: '模拟任务已取消'
      };
    } catch (error) {
      console.error('取消模拟错误:', error);
      throw new Error(`取消模拟失败: ${error.message}`);
    }
  }

  /**
   * 批量删除模拟记录
   * @param {Array} simulationIds - 模拟ID数组
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteMultipleSimulations(simulationIds, userId) {
    try {
      const results = [];
      
      for (const simulationId of simulationIds) {
        try {
          const result = await this.deleteSimulation(simulationId, userId);
          results.push({
            simulationId,
            ...result
          });
        } catch (error) {
          console.error(`删除模拟 ${simulationId} 失败:`, error);
          results.push({
            simulationId,
            success: false,
            error: error.message
          });
        }
      }
      
      const successCount = results.filter(r => r.success).length;
      
      return {
        success: true,
        results,
        summary: {
          total: simulationIds.length,
          successful: successCount,
          failed: simulationIds.length - successCount
        }
      };
    } catch (error) {
      console.error('批量删除模拟错误:', error);
      throw new Error(`批量删除失败: ${error.message}`);
    }
  }

  /**
   * 获取用户模拟统计信息
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 统计信息
   */
  async getUserSimulationStats(userId) {
    try {
      const { data: simulations, error } = await supabase
        .from('simulations')
        .select('status, simulation_type, created_at')
        .eq('user_id', userId);
      
      if (error) {
        throw new Error(`查询统计信息失败: ${error.message}`);
      }
      
      const stats = {
        total: simulations.length,
        byStatus: {},
        byType: {},
        thisMonth: 0,
        thisWeek: 0
      };
      
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      simulations.forEach(simulation => {
        // 按状态统计
        stats.byStatus[simulation.status] = (stats.byStatus[simulation.status] || 0) + 1;
        
        // 按类型统计
        stats.byType[simulation.simulation_type] = (stats.byType[simulation.simulation_type] || 0) + 1;
        
        // 时间统计
        const createdAt = new Date(simulation.created_at);
        if (createdAt >= monthStart) {
          stats.thisMonth++;
        }
        if (createdAt >= weekStart) {
          stats.thisWeek++;
        }
      });
      
      return {
        success: true,
        stats
      };
    } catch (error) {
      console.error('获取用户模拟统计错误:', error);
      throw new Error(`获取统计信息失败: ${error.message}`);
    }
  }

  /**
   * 获取模拟状态列表
   * @returns {Object} 状态列表
   */
  getSimulationStatuses() {
    return {
      success: true,
      statuses: Object.entries(this.simulationStatuses).map(([key, value]) => ({
        key,
        label: value
      }))
    };
  }

  /**
   * 获取模拟类型列表
   * @returns {Object} 类型列表
   */
  getSimulationTypes() {
    return {
      success: true,
      types: Object.entries(this.simulationTypes).map(([key, value]) => ({
        key,
        label: value
      }))
    };
  }

  /**
   * 获取默认参数
   * @returns {Object} 默认参数
   */
  getDefaultParameters() {
    return {
      success: true,
      parameters: this.defaultParameters
    };
  }

  /**
   * 异步处理模拟
   * @param {Object} simulation - 模拟记录
   * @param {Object} imageInfo - 图像信息
   */
  async processSimulationAsync(simulation, imageInfo) {
    try {
      // 更新状态为处理中
      await this.updateSimulationStatus(simulation.id, 'processing');
      
      // 下载原始图像
      const imageResult = await imageService.downloadImage(
        imageInfo.bucket,
        imageInfo.file_path
      );
      
      if (!imageResult.success) {
        throw new Error('下载原始图像失败');
      }
      
      // 调用AI服务生成模拟
      const aiResult = await aiService.generateNoseSimulation(
        imageResult.buffer,
        {
          simulationType: simulation.simulation_type,
          ...simulation.parameters
        }
      );
      
      if (!aiResult.success) {
        throw new Error('AI模拟生成失败');
      }
      
      // 上传结果图像
      const uploadResult = await imageService.uploadImage(
        aiResult.generatedImage,
        `simulation_${simulation.id}_result.jpg`,
        simulation.user_id,
        'simulation-results',
        {
          simulationId: simulation.id,
          simulationType: simulation.simulation_type,
          originalImageId: simulation.image_id
        }
      );
      
      if (!uploadResult.success) {
        throw new Error('上传结果图像失败');
      }
      
      // 更新模拟记录
      await supabase
        .from('simulations')
        .update({
          status: 'completed',
          result_image_path: uploadResult.filePath,
          result_image_id: uploadResult.imageId,
          ai_analysis: aiResult.originalAnalysis,
          processing_time: Date.now() - new Date(simulation.created_at).getTime(),
          updated_at: new Date().toISOString()
        })
        .eq('id', simulation.id);
      
      console.log(`模拟 ${simulation.id} 处理完成`);
    } catch (error) {
      console.error(`模拟 ${simulation.id} 处理失败:`, error);
      
      // 更新状态为失败
      await this.updateSimulationStatus(
        simulation.id,
        'failed',
        error.message
      );
    }
  }

  /**
   * 更新模拟状态
   * @param {string} simulationId - 模拟ID
   * @param {string} status - 新状态
   * @param {string} errorMessage - 错误消息（可选）
   */
  async updateSimulationStatus(simulationId, status, errorMessage = null) {
    try {
      const updateData = {
        status,
        updated_at: new Date().toISOString()
      };
      
      if (errorMessage) {
        updateData.error_message = errorMessage;
      }
      
      await supabase
        .from('simulations')
        .update(updateData)
        .eq('id', simulationId);
    } catch (error) {
      console.error('更新模拟状态错误:', error);
    }
  }

  /**
   * 验证用户图像
   * @param {string} userId - 用户ID
   * @param {string} imageId - 图像ID
   * @returns {Promise<Object>} 图像信息
   */
  async validateUserImage(userId, imageId) {
    try {
      const { data: image, error } = await supabase
        .from('images')
        .select('*')
        .eq('id', imageId)
        .eq('user_id', userId)
        .single();
      
      if (error) {
        if (error.code === 'PGRST116') {
          throw new Error('图像不存在或无权限访问');
        }
        throw new Error(`验证图像失败: ${error.message}`);
      }
      
      return image;
    } catch (error) {
      console.error('验证用户图像错误:', error);
      throw error;
    }
  }

  /**
   * 生成模拟ID
   * @returns {string} 模拟ID
   */
  generateSimulationId() {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(6).toString('hex');
    return `sim_${timestamp}_${random}`;
  }

  /**
   * 获取预估处理时间
   * @param {string} simulationType - 模拟类型
   * @returns {number} 预估时间（秒）
   */
  getEstimatedProcessingTime(simulationType) {
    const times = {
      rhinoplasty: 120,
      nose_reduction: 90,
      nose_augmentation: 100,
      nose_refinement: 80
    };
    
    return times[simulationType] || 90;
  }
}

module.exports = new SimulationService();