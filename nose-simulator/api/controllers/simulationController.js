/**
 * 模拟处理控制器
 * 处理鼻整形模拟相关的API端点
 */

const simulationService = require('../services/simulationService');
const subscriptionService = require('../services/subscriptionService');
const notificationService = require('../services/notificationService');
const imageService = require('../services/imageService');

/**
 * 模拟控制器类
 */
class SimulationController {
  /**
   * 创建新的模拟任务
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async createSimulation(req, res) {
    try {
      const userId = req.user.id;
      const {
        imageId,
        simulationType,
        parameters = {},
        description,
      } = req.body;

      // 验证必填字段
      if (!imageId || !simulationType) {
        return res.status(400).json({
          success: false,
          message: '图像ID和模拟类型为必填项',
        });
      }

      // 验证模拟类型
      const validTypes = simulationService.getSimulationTypes();
      if (!validTypes.includes(simulationType)) {
        return res.status(400).json({
          success: false,
          message: '无效的模拟类型',
        });
      }

      // 检查用户权限和使用限制
      const subscription = await subscriptionService.getUserSubscription(userId);
      const hasPermission = await subscriptionService.checkUserPermission(
        userId,
        'ai_simulation',
      );

      if (!hasPermission.allowed) {
        return res.status(403).json({
          success: false,
          message: hasPermission.reason || '权限不足或已达到使用限制',
        });
      }

      // 验证图像是否存在且属于用户
      const imageInfo = await imageService.getImageInfo(imageId, userId);
      if (!imageInfo.success) {
        return res.status(404).json({
          success: false,
          message: '图像不存在或无权限访问',
        });
      }

      // 创建模拟任务
      const simulation = await simulationService.createSimulation(
        userId,
        imageId,
        simulationType,
        parameters,
        description,
      );

      res.status(201).json({
        success: true,
        message: '模拟任务创建成功',
        data: simulation,
      });
    } catch (error) {
      console.error('创建模拟任务错误:', error);

      if (error.message.includes('图像不存在') || error.message.includes('无权限')) {
        return res.status(404).json({
          success: false,
          message: error.message,
        });
      }

      if (error.message.includes('使用限制') || error.message.includes('权限')) {
        return res.status(403).json({
          success: false,
          message: error.message,
        });
      }

      res.status(500).json({
        success: false,
        message: '创建模拟任务失败',
      });
    }
  }

  /**
   * 获取模拟详情
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSimulation(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 获取模拟详情
      const simulation = await simulationService.getSimulation(simulationId, userId);

      if (!simulation) {
        return res.status(404).json({
          success: false,
          message: '模拟不存在或无权限访问',
        });
      }

      res.json({
        success: true,
        data: simulation,
      });
    } catch (error) {
      console.error('获取模拟详情错误:', error);
      res.status(500).json({
        success: false,
        message: '获取模拟详情失败',
      });
    }
  }

  /**
   * 获取用户模拟历史
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getUserSimulations(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 20,
        status,
        type,
        sortBy = 'created_at',
        sortOrder = 'desc',
        startDate,
        endDate,
      } = req.query;

      // 构建过滤条件
      const filters = {};

      if (status) {
        filters.status = status;
      }

      if (type) {
        filters.type = type;
      }

      if (startDate) {
        filters.startDate = new Date(startDate);
      }

      if (endDate) {
        filters.endDate = new Date(endDate);
      }

      // 获取用户模拟历史
      const result = await simulationService.getUserSimulations(
        userId,
        {
          page: parseInt(page),
          limit: parseInt(limit),
          sortBy,
          sortOrder,
        },
        filters,
      );

      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error) {
      console.error('获取用户模拟历史错误:', error);
      res.status(500).json({
        success: false,
        message: '获取模拟历史失败',
      });
    }
  }

  /**
   * 取消模拟任务
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async cancelSimulation(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 取消模拟任务
      const result = await simulationService.cancelSimulation(simulationId, userId);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message || '无法取消此模拟任务',
        });
      }

      res.json({
        success: true,
        message: '模拟任务已取消',
      });
    } catch (error) {
      console.error('取消模拟任务错误:', error);
      res.status(500).json({
        success: false,
        message: '取消模拟任务失败',
      });
    }
  }

  /**
   * 删除模拟记录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteSimulation(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 删除模拟记录
      const result = await simulationService.deleteSimulation(simulationId, userId);

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message || '模拟不存在或无权限删除',
        });
      }

      res.json({
        success: true,
        message: '模拟记录删除成功',
      });
    } catch (error) {
      console.error('删除模拟记录错误:', error);
      res.status(500).json({
        success: false,
        message: '删除模拟记录失败',
      });
    }
  }

  /**
   * 批量删除模拟记录
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteMultipleSimulations(req, res) {
    try {
      const { simulationIds } = req.body;
      const userId = req.user.id;

      if (!simulationIds || !Array.isArray(simulationIds) || simulationIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: '请提供要删除的模拟ID列表',
        });
      }

      // 批量删除模拟记录
      const results = await simulationService.deleteMultipleSimulations(simulationIds, userId);

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.length - successCount;

      res.json({
        success: true,
        message: `成功删除 ${successCount} 个模拟记录${failedCount > 0 ? `，${failedCount} 个失败` : ''}`,
        data: {
          results,
          summary: {
            total: results.length,
            successful: successCount,
            failed: failedCount,
          },
        },
      });
    } catch (error) {
      console.error('批量删除模拟记录错误:', error);
      res.status(500).json({
        success: false,
        message: '批量删除模拟记录失败',
      });
    }
  }

  /**
   * 获取模拟统计信息
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSimulationStats(req, res) {
    try {
      const userId = req.user.id;

      // 获取模拟统计信息
      const stats = await simulationService.getUserSimulationStats(userId);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('获取模拟统计信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取统计信息失败',
      });
    }
  }

  /**
   * 获取模拟类型列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSimulationTypes(req, res) {
    try {
      const types = simulationService.getSimulationTypes();

      res.json({
        success: true,
        data: types,
      });
    } catch (error) {
      console.error('获取模拟类型列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取模拟类型列表失败',
      });
    }
  }

  /**
   * 获取模拟状态列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSimulationStatuses(req, res) {
    try {
      const statuses = simulationService.getSimulationStatuses();

      res.json({
        success: true,
        data: statuses,
      });
    } catch (error) {
      console.error('获取模拟状态列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取模拟状态列表失败',
      });
    }
  }

  /**
   * 获取默认参数
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getDefaultParameters(req, res) {
    try {
      const { simulationType } = req.params;

      if (!simulationType) {
        return res.status(400).json({
          success: false,
          message: '模拟类型为必填项',
        });
      }

      // 验证模拟类型
      const validTypes = simulationService.getSimulationTypes();
      if (!validTypes.includes(simulationType)) {
        return res.status(400).json({
          success: false,
          message: '无效的模拟类型',
        });
      }

      const defaultParams = simulationService.getDefaultParameters(simulationType);

      res.json({
        success: true,
        data: defaultParams,
      });
    } catch (error) {
      console.error('获取默认参数错误:', error);
      res.status(500).json({
        success: false,
        message: '获取默认参数失败',
      });
    }
  }

  /**
   * 获取预估处理时间
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getEstimatedProcessingTime(req, res) {
    try {
      const { simulationType } = req.params;

      if (!simulationType) {
        return res.status(400).json({
          success: false,
          message: '模拟类型为必填项',
        });
      }

      // 验证模拟类型
      const validTypes = simulationService.getSimulationTypes();
      if (!validTypes.includes(simulationType)) {
        return res.status(400).json({
          success: false,
          message: '无效的模拟类型',
        });
      }

      const estimatedTime = simulationService.getEstimatedProcessingTime(simulationType);

      res.json({
        success: true,
        data: {
          simulationType,
          estimatedTimeMinutes: estimatedTime,
        },
      });
    } catch (error) {
      console.error('获取预估处理时间错误:', error);
      res.status(500).json({
        success: false,
        message: '获取预估处理时间失败',
      });
    }
  }

  /**
   * 重新处理失败的模拟
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async retrySimulation(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 获取模拟详情
      const simulation = await simulationService.getSimulation(simulationId, userId);

      if (!simulation) {
        return res.status(404).json({
          success: false,
          message: '模拟不存在或无权限访问',
        });
      }

      // 检查模拟状态
      if (simulation.status !== 'failed') {
        return res.status(400).json({
          success: false,
          message: '只能重新处理失败的模拟任务',
        });
      }

      // 检查用户权限和使用限制
      const hasPermission = await subscriptionService.checkUserPermission(
        userId,
        'ai_simulation',
      );

      if (!hasPermission.allowed) {
        return res.status(403).json({
          success: false,
          message: hasPermission.reason || '权限不足或已达到使用限制',
        });
      }

      // 重置模拟状态为等待中
      await simulationService.updateSimulationStatus(simulationId, 'pending', {
        error_message: null,
        retry_count: (simulation.retry_count || 0) + 1,
        updated_at: new Date().toISOString(),
      });

      // 异步重新处理
      simulationService.processSimulationAsync(simulationId).catch(error => {
        console.error('重新处理模拟任务错误:', error);
      });

      res.json({
        success: true,
        message: '模拟任务已重新提交处理',
      });
    } catch (error) {
      console.error('重新处理模拟任务错误:', error);
      res.status(500).json({
        success: false,
        message: '重新处理模拟任务失败',
      });
    }
  }

  /**
   * 下载模拟结果
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async downloadSimulationResult(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;
      const { format = 'original' } = req.query;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 获取模拟详情
      const simulation = await simulationService.getSimulation(simulationId, userId);

      if (!simulation) {
        return res.status(404).json({
          success: false,
          message: '模拟不存在或无权限访问',
        });
      }

      // 检查模拟是否已完成
      if (simulation.status !== 'completed' || !simulation.result_image_path) {
        return res.status(400).json({
          success: false,
          message: '模拟尚未完成或无结果图像',
        });
      }

      // 下载结果图像
      const result = await imageService.downloadImageByPath(
        simulation.result_image_path,
        format,
      );

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: '结果图像不存在',
        });
      }

      // 设置响应头
      const filename = `simulation_${simulationId}_result.${result.format || 'jpg'}`;

      res.set({
        'Content-Type': result.contentType,
        'Content-Length': result.buffer.length,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, max-age=3600', // 缓存1小时
      });

      res.send(result.buffer);
    } catch (error) {
      console.error('下载模拟结果错误:', error);
      res.status(500).json({
        success: false,
        message: '下载模拟结果失败',
      });
    }
  }

  /**
   * 获取模拟进度
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSimulationProgress(req, res) {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;

      if (!simulationId) {
        return res.status(400).json({
          success: false,
          message: '模拟ID为必填项',
        });
      }

      // 获取模拟详情
      const simulation = await simulationService.getSimulation(simulationId, userId);

      if (!simulation) {
        return res.status(404).json({
          success: false,
          message: '模拟不存在或无权限访问',
        });
      }

      // 计算进度百分比
      let progress = 0;
      let estimatedTimeRemaining = 0;

      switch (simulation.status) {
        case 'pending':
          progress = 0;
          estimatedTimeRemaining = simulationService.getEstimatedProcessingTime(simulation.type);
          break;
        case 'processing':
          progress = 50; // 假设处理中为50%
          estimatedTimeRemaining = Math.max(0, simulationService.getEstimatedProcessingTime(simulation.type) / 2);
          break;
        case 'completed':
          progress = 100;
          estimatedTimeRemaining = 0;
          break;
        case 'failed':
        case 'cancelled':
          progress = 0;
          estimatedTimeRemaining = 0;
          break;
        default:
          progress = 0;
          estimatedTimeRemaining = 0;
      }

      res.json({
        success: true,
        data: {
          simulationId,
          status: simulation.status,
          progress,
          estimatedTimeRemaining,
          createdAt: simulation.created_at,
          updatedAt: simulation.updated_at,
          errorMessage: simulation.error_message,
        },
      });
    } catch (error) {
      console.error('获取模拟进度错误:', error);
      res.status(500).json({
        success: false,
        message: '获取模拟进度失败',
      });
    }
  }
}

module.exports = new SimulationController();
