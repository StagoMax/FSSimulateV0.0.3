/**
 * 模拟管理路由
 * 处理AI鼻整形模拟相关的API端点
 */

const express = require('express');
const simulationController = require('../controllers/simulationController');
const { authMiddleware } = require('../middleware/auth');
const validationMiddleware = require('../middleware/validation');
const rateLimitMiddleware = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * @route POST /api/simulations
 * @desc 创建新的模拟任务
 * @access Private
 */
router.post('/',
  authMiddleware.authenticate,
  rateLimitMiddleware.simulationLimiter,
  validationMiddleware.validateCreateSimulation,
  simulationController.createSimulation,
);

/**
 * @route GET /api/simulations
 * @desc 获取用户模拟历史列表
 * @access Private
 */
router.get('/',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationQuery,
  simulationController.getUserSimulations,
);

/**
 * @route GET /api/simulations/:simulationId
 * @desc 获取单个模拟的详细信息
 * @access Private
 */
router.get('/:simulationId',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationId,
  simulationController.getSimulation,
);

/**
 * @route GET /api/simulations/:simulationId/progress
 * @desc 获取模拟任务的当前进度
 * @access Private
 */
router.get('/:simulationId/progress',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationId,
  simulationController.getSimulationProgress,
);

/**
 * @route POST /api/simulations/:simulationId/cancel
 * @desc 取消模拟任务
 * @access Private
 */
router.post('/:simulationId/cancel',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationId,
  simulationController.cancelSimulation,
);

/**
 * @route POST /api/simulations/:simulationId/retry
 * @desc 重新处理失败的模拟任务
 * @access Private
 */
router.post('/:simulationId/retry',
  authMiddleware.authenticate,
  rateLimitMiddleware.simulationLimiter,
  validationMiddleware.validateSimulationId,
  simulationController.retrySimulation,
);

/**
 * @route DELETE /api/simulations/:simulationId
 * @desc 删除单个模拟记录
 * @access Private
 */
router.delete('/:simulationId',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationId,
  simulationController.deleteSimulation,
);

/**
 * @route DELETE /api/simulations
 * @desc 批量删除模拟记录
 * @access Private
 */
router.delete('/',
  authMiddleware.authenticate,
  validationMiddleware.validateBatchDeleteSimulations,
  simulationController.deleteMultipleSimulations,
);

/**
 * @route GET /api/simulations/:simulationId/download
 * @desc 下载模拟结果图像
 * @access Private
 */
router.get('/:simulationId/download',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationDownload,
  simulationController.downloadSimulationResult,
);

/**
 * @route GET /api/simulations/stats/user
 * @desc 获取用户模拟统计信息
 * @access Private
 */
router.get('/stats/user',
  authMiddleware.authenticate,
  simulationController.getSimulationStats,
);

/**
 * @route GET /api/simulations/types
 * @desc 获取模拟类型列表
 * @access Public
 */
router.get('/types',
  simulationController.getSimulationTypes,
);

/**
 * @route GET /api/simulations/statuses
 * @desc 获取模拟状态列表
 * @access Public
 */
router.get('/statuses',
  simulationController.getSimulationStatuses,
);

/**
 * @route GET /api/simulations/types/:type/defaults
 * @desc 获取指定模拟类型的默认参数
 * @access Public
 */
router.get('/types/:type/defaults',
  validationMiddleware.validateSimulationType,
  simulationController.getDefaultParameters,
);

/**
 * @route GET /api/simulations/types/:type/estimate
 * @desc 获取指定模拟类型的预估处理时间
 * @access Public
 */
router.get('/types/:type/estimate',
  validationMiddleware.validateSimulationType,
  simulationController.getEstimatedProcessingTime,
);

/**
 * @route POST /api/simulations/:simulationId/share
 * @desc 生成模拟结果分享链接
 * @access Private
 */
router.post('/:simulationId/share',
  authMiddleware.authenticate,
  validationMiddleware.validateSimulationShare,
  async (req, res) => {
    try {
      const { simulationId } = req.params;
      const userId = req.user.id;
      const { expiresIn = '24h', allowDownload = false } = req.body;

      // 验证模拟所有权和状态
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      const { data: simulation, error } = await supabase
        .from('simulations')
        .select('*')
        .eq('id', simulationId)
        .eq('user_id', userId)
        .eq('status', 'completed')
        .single();

      if (error || !simulation) {
        return res.status(404).json({
          success: false,
          message: '模拟不存在、无权限访问或未完成',
        });
      }

      // 生成分享令牌
      const crypto = require('crypto');
      const shareToken = crypto.randomBytes(32).toString('hex');

      // 计算过期时间
      const expiresAt = new Date();
      const timeMap = {
        '1h': 1 * 60 * 60 * 1000,
        '24h': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000,
      };

      expiresAt.setTime(expiresAt.getTime() + (timeMap[expiresIn] || timeMap['24h']));

      // 保存分享记录
      const { data: shareRecord, error: shareError } = await supabase
        .from('simulation_shares')
        .insert({
          simulation_id: simulationId,
          user_id: userId,
          share_token: shareToken,
          expires_at: expiresAt.toISOString(),
          allow_download: allowDownload,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (shareError) {
        console.error('创建分享记录错误:', shareError);
        return res.status(500).json({
          success: false,
          message: '创建分享链接失败',
        });
      }

      // 生成分享URL
      const baseUrl = process.env.APP_URL || 'http://localhost:3000';
      const shareUrl = `${baseUrl}/shared/simulation/${shareToken}`;

      res.json({
        success: true,
        data: {
          shareUrl,
          shareToken,
          expiresAt: expiresAt.toISOString(),
          allowDownload,
        },
      });
    } catch (error) {
      console.error('生成分享链接错误:', error);
      res.status(500).json({
        success: false,
        message: '生成分享链接失败',
      });
    }
  },
);

/**
 * @route GET /api/simulations/shared/:shareToken
 * @desc 访问分享的模拟结果
 * @access Public
 */
router.get('/shared/:shareToken',
  validationMiddleware.validateShareToken,
  async (req, res) => {
    try {
      const { shareToken } = req.params;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 查找分享记录
      const { data: shareRecord, error } = await supabase
        .from('simulation_shares')
        .select(`
          *,
          simulations (
            id,
            simulation_type,
            parameters,
            result_image_path,
            processing_time,
            created_at,
            images (
              id,
              file_name,
              file_path
            )
          )
        `)
        .eq('share_token', shareToken)
        .single();

      if (error || !shareRecord) {
        return res.status(404).json({
          success: false,
          message: '分享链接不存在或已失效',
        });
      }

      // 检查是否过期
      if (new Date() > new Date(shareRecord.expires_at)) {
        return res.status(410).json({
          success: false,
          message: '分享链接已过期',
        });
      }

      // 更新访问次数
      await supabase
        .from('simulation_shares')
        .update({
          access_count: (shareRecord.access_count || 0) + 1,
          last_accessed_at: new Date().toISOString(),
        })
        .eq('id', shareRecord.id);

      res.json({
        success: true,
        data: {
          simulation: shareRecord.simulations,
          allowDownload: shareRecord.allow_download,
          expiresAt: shareRecord.expires_at,
        },
      });
    } catch (error) {
      console.error('访问分享模拟错误:', error);
      res.status(500).json({
        success: false,
        message: '访问分享模拟失败',
      });
    }
  },
);

/**
 * @route GET /api/simulations/shared/:shareToken/download
 * @desc 下载分享的模拟结果
 * @access Public
 */
router.get('/shared/:shareToken/download',
  validationMiddleware.validateShareToken,
  async (req, res) => {
    try {
      const { shareToken } = req.params;
      const { format = 'original' } = req.query;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 查找分享记录
      const { data: shareRecord, error } = await supabase
        .from('simulation_shares')
        .select(`
          *,
          simulations (
            id,
            simulation_type,
            result_image_path
          )
        `)
        .eq('share_token', shareToken)
        .single();

      if (error || !shareRecord) {
        return res.status(404).json({
          success: false,
          message: '分享链接不存在或已失效',
        });
      }

      // 检查是否过期
      if (new Date() > new Date(shareRecord.expires_at)) {
        return res.status(410).json({
          success: false,
          message: '分享链接已过期',
        });
      }

      // 检查是否允许下载
      if (!shareRecord.allow_download) {
        return res.status(403).json({
          success: false,
          message: '此分享不允许下载',
        });
      }

      // 从存储下载文件
      const { data: fileData, error: downloadError } = await supabase.storage
        .from('simulations')
        .download(shareRecord.simulations.result_image_path);

      if (downloadError) {
        console.error('下载文件错误:', downloadError);
        return res.status(500).json({
          success: false,
          message: '下载文件失败',
        });
      }

      // 更新下载次数
      await supabase
        .from('simulation_shares')
        .update({
          download_count: (shareRecord.download_count || 0) + 1,
        })
        .eq('id', shareRecord.id);

      // 设置响应头
      const fileName = `simulation_${shareRecord.simulations.id}_${shareRecord.simulations.simulation_type}.jpg`;
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

      // 将Blob转换为Buffer并发送
      const arrayBuffer = await fileData.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      res.send(buffer);
    } catch (error) {
      console.error('下载分享模拟错误:', error);
      res.status(500).json({
        success: false,
        message: '下载分享模拟失败',
      });
    }
  },
);

/**
 * @route GET /api/simulations/user/:userId/shares
 * @desc 获取用户的模拟分享记录
 * @access Private
 */
router.get('/user/:userId/shares',
  authMiddleware.authenticate,
  validationMiddleware.validateUserShares,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const currentUserId = req.user.id;

      // 只能查看自己的分享记录
      if (userId !== currentUserId && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: '权限不足',
        });
      }

      const {
        page = 1,
        limit = 20,
        status = 'all',
      } = req.query;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      let query = supabase
        .from('simulation_shares')
        .select(`
          *,
          simulations (
            id,
            simulation_type,
            created_at
          )
        `, { count: 'exact' })
        .eq('user_id', userId);

      // 根据状态过滤
      if (status === 'active') {
        query = query.gt('expires_at', new Date().toISOString());
      } else if (status === 'expired') {
        query = query.lt('expires_at', new Date().toISOString());
      }

      // 分页
      const offset = (parseInt(page) - 1) * parseInt(limit);
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + parseInt(limit) - 1);

      const { data: shares, error, count } = await query;

      if (error) {
        console.error('获取分享记录错误:', error);
        return res.status(500).json({
          success: false,
          message: '获取分享记录失败',
        });
      }

      res.json({
        success: true,
        data: shares,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      });
    } catch (error) {
      console.error('获取分享记录错误:', error);
      res.status(500).json({
        success: false,
        message: '获取分享记录失败',
      });
    }
  },
);

/**
 * @route DELETE /api/simulations/shares/:shareId
 * @desc 删除模拟分享记录
 * @access Private
 */
router.delete('/shares/:shareId',
  authMiddleware.authenticate,
  validationMiddleware.validateShareId,
  async (req, res) => {
    try {
      const { shareId } = req.params;
      const userId = req.user.id;

      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 删除分享记录（只能删除自己的）
      const { error } = await supabase
        .from('simulation_shares')
        .delete()
        .eq('id', shareId)
        .eq('user_id', userId);

      if (error) {
        console.error('删除分享记录错误:', error);
        return res.status(500).json({
          success: false,
          message: '删除分享记录失败',
        });
      }

      res.json({
        success: true,
        message: '分享记录已删除',
      });
    } catch (error) {
      console.error('删除分享记录错误:', error);
      res.status(500).json({
        success: false,
        message: '删除分享记录失败',
      });
    }
  },
);

/**
 * @route GET /api/simulations/admin/stats
 * @desc 获取管理员模拟统计信息
 * @access Private (Admin only)
 */
router.get('/admin/stats',
  authMiddleware.authenticate,
  authMiddleware.requireAdmin,
  async (req, res) => {
    try {
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
      );

      // 获取总体统计
      const { data: totalStats, error: totalError } = await supabase
        .from('simulations')
        .select('status, simulation_type, created_at')
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (totalError) {
        console.error('获取统计数据错误:', totalError);
        return res.status(500).json({
          success: false,
          message: '获取统计数据失败',
        });
      }

      // 按状态统计
      const statusStats = totalStats.reduce((acc, sim) => {
        acc[sim.status] = (acc[sim.status] || 0) + 1;
        return acc;
      }, {});

      // 按类型统计
      const typeStats = totalStats.reduce((acc, sim) => {
        acc[sim.simulation_type] = (acc[sim.simulation_type] || 0) + 1;
        return acc;
      }, {});

      // 按日期统计（最近7天）
      const dailyStats = {};
      for (let i = 6; i >= 0; i--) {
        const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const dateStr = date.toISOString().split('T')[0];
        dailyStats[dateStr] = 0;
      }

      totalStats.forEach(sim => {
        const dateStr = sim.created_at.split('T')[0];
        if (dailyStats.hasOwnProperty(dateStr)) {
          dailyStats[dateStr]++;
        }
      });

      res.json({
        success: true,
        data: {
          total: totalStats.length,
          statusStats,
          typeStats,
          dailyStats,
        },
      });
    } catch (error) {
      console.error('获取管理员统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取管理员统计失败',
      });
    }
  },
);

module.exports = router;
