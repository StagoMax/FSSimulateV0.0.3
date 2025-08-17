/**
 * 系统管理路由模块
 * 处理系统状态、配置、监控等管理相关API
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateSystemConfig } = require('../middleware/validation');
const SystemService = require('../services/systemService');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

// 系统操作速率限制
const systemActionLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 每15分钟最多100次操作
  message: {
    success: false,
    message: '系统操作过于频繁，请稍后再试',
    code: 'SYSTEM_ACTION_RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 获取系统健康状态
 * GET /api/system/health
 */
router.get('/health', async (req, res) => {
  try {
    const health = await SystemService.getHealthStatus();

    const statusCode = health.status === 'healthy' ? 200 : 503;

    res.status(statusCode).json({
      success: health.status === 'healthy',
      data: health,
    });
  } catch (error) {
    console.error('获取系统健康状态错误:', error);
    res.status(500).json({
      success: false,
      message: '获取系统健康状态失败',
      code: 'GET_HEALTH_STATUS_FAILED',
    });
  }
});

/**
 * 获取系统信息
 * GET /api/system/info
 */
router.get('/info',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const systemInfo = {
        server: {
          platform: os.platform(),
          arch: os.arch(),
          nodeVersion: process.version,
          uptime: process.uptime(),
          pid: process.pid,
          environment: process.env.NODE_ENV || 'development',
        },
        memory: {
          total: os.totalmem(),
          free: os.freemem(),
          used: os.totalmem() - os.freemem(),
          process: process.memoryUsage(),
        },
        cpu: {
          cores: os.cpus().length,
          model: os.cpus()[0]?.model || 'Unknown',
          loadAverage: os.loadavg(),
        },
        network: {
          hostname: os.hostname(),
          interfaces: Object.keys(os.networkInterfaces()),
        },
      };

      res.json({
        success: true,
        data: systemInfo,
      });
    } catch (error) {
      console.error('获取系统信息错误:', error);
      res.status(500).json({
        success: false,
        message: '获取系统信息失败',
        code: 'GET_SYSTEM_INFO_FAILED',
      });
    }
  },
);

/**
 * 获取系统统计信息
 * GET /api/system/stats
 */
router.get('/stats',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const stats = await SystemService.getSystemStats();

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('获取系统统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取系统统计失败',
        code: 'GET_SYSTEM_STATS_FAILED',
      });
    }
  },
);

/**
 * 获取系统配置
 * GET /api/system/config
 */
router.get('/config',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const config = await SystemService.getSystemConfig();

      res.json({
        success: true,
        data: config,
      });
    } catch (error) {
      console.error('获取系统配置错误:', error);
      res.status(500).json({
        success: false,
        message: '获取系统配置失败',
        code: 'GET_SYSTEM_CONFIG_FAILED',
      });
    }
  },
);

/**
 * 更新系统配置
 * PUT /api/system/config
 */
router.put('/config',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  validateSystemConfig,
  async (req, res) => {
    try {
      const result = await SystemService.updateSystemConfig(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: result.message,
          code: result.code,
        });
      }

      res.json({
        success: true,
        message: '系统配置更新成功',
        data: result.data,
      });
    } catch (error) {
      console.error('更新系统配置错误:', error);
      res.status(500).json({
        success: false,
        message: '更新系统配置失败',
        code: 'UPDATE_SYSTEM_CONFIG_FAILED',
      });
    }
  },
);

/**
 * 获取系统日志
 * GET /api/system/logs
 */
router.get('/logs',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const {
        level = 'all',
        limit = 100,
        offset = 0,
        startDate,
        endDate,
      } = req.query;

      const logs = await SystemService.getSystemLogs({
        level,
        limit: parseInt(limit),
        offset: parseInt(offset),
        startDate,
        endDate,
      });

      res.json({
        success: true,
        data: logs,
      });
    } catch (error) {
      console.error('获取系统日志错误:', error);
      res.status(500).json({
        success: false,
        message: '获取系统日志失败',
        code: 'GET_SYSTEM_LOGS_FAILED',
      });
    }
  },
);

/**
 * 清理系统日志
 * DELETE /api/system/logs
 */
router.delete('/logs',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { olderThan } = req.query;

      const result = await SystemService.cleanupLogs(olderThan);

      res.json({
        success: true,
        message: '日志清理完成',
        data: result,
      });
    } catch (error) {
      console.error('清理系统日志错误:', error);
      res.status(500).json({
        success: false,
        message: '清理系统日志失败',
        code: 'CLEANUP_LOGS_FAILED',
      });
    }
  },
);

/**
 * 获取数据库状态
 * GET /api/system/database
 */
router.get('/database',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const dbStatus = await SystemService.getDatabaseStatus();

      res.json({
        success: true,
        data: dbStatus,
      });
    } catch (error) {
      console.error('获取数据库状态错误:', error);
      res.status(500).json({
        success: false,
        message: '获取数据库状态失败',
        code: 'GET_DATABASE_STATUS_FAILED',
      });
    }
  },
);

/**
 * 获取缓存状态
 * GET /api/system/cache
 */
router.get('/cache',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const cacheStatus = await SystemService.getCacheStatus();

      res.json({
        success: true,
        data: cacheStatus,
      });
    } catch (error) {
      console.error('获取缓存状态错误:', error);
      res.status(500).json({
        success: false,
        message: '获取缓存状态失败',
        code: 'GET_CACHE_STATUS_FAILED',
      });
    }
  },
);

/**
 * 清理缓存
 * DELETE /api/system/cache
 */
router.delete('/cache',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { type = 'all' } = req.query;

      const result = await SystemService.clearCache(type);

      res.json({
        success: true,
        message: '缓存清理完成',
        data: result,
      });
    } catch (error) {
      console.error('清理缓存错误:', error);
      res.status(500).json({
        success: false,
        message: '清理缓存失败',
        code: 'CLEAR_CACHE_FAILED',
      });
    }
  },
);

/**
 * 获取存储状态
 * GET /api/system/storage
 */
router.get('/storage',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const storageStatus = await SystemService.getStorageStatus();

      res.json({
        success: true,
        data: storageStatus,
      });
    } catch (error) {
      console.error('获取存储状态错误:', error);
      res.status(500).json({
        success: false,
        message: '获取存储状态失败',
        code: 'GET_STORAGE_STATUS_FAILED',
      });
    }
  },
);

/**
 * 清理存储
 * DELETE /api/system/storage
 */
router.delete('/storage',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { type = 'temp', olderThan } = req.query;

      const result = await SystemService.cleanupStorage(type, olderThan);

      res.json({
        success: true,
        message: '存储清理完成',
        data: result,
      });
    } catch (error) {
      console.error('清理存储错误:', error);
      res.status(500).json({
        success: false,
        message: '清理存储失败',
        code: 'CLEANUP_STORAGE_FAILED',
      });
    }
  },
);

/**
 * 获取API使用统计
 * GET /api/system/api-stats
 */
router.get('/api-stats',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { period = '24h' } = req.query;

      const stats = await SystemService.getApiStats(period);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('获取API统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取API统计失败',
        code: 'GET_API_STATS_FAILED',
      });
    }
  },
);

/**
 * 获取错误统计
 * GET /api/system/error-stats
 */
router.get('/error-stats',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { period = '24h' } = req.query;

      const stats = await SystemService.getErrorStats(period);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('获取错误统计错误:', error);
      res.status(500).json({
        success: false,
        message: '获取错误统计失败',
        code: 'GET_ERROR_STATS_FAILED',
      });
    }
  },
);

/**
 * 系统备份
 * POST /api/system/backup
 */
router.post('/backup',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { type = 'full', includeFiles = false } = req.body;

      const result = await SystemService.createBackup(type, includeFiles);

      res.json({
        success: true,
        message: '备份创建成功',
        data: result,
      });
    } catch (error) {
      console.error('创建备份错误:', error);
      res.status(500).json({
        success: false,
        message: '创建备份失败',
        code: 'CREATE_BACKUP_FAILED',
      });
    }
  },
);

/**
 * 获取备份列表
 * GET /api/system/backups
 */
router.get('/backups',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const backups = await SystemService.getBackupList();

      res.json({
        success: true,
        data: backups,
      });
    } catch (error) {
      console.error('获取备份列表错误:', error);
      res.status(500).json({
        success: false,
        message: '获取备份列表失败',
        code: 'GET_BACKUP_LIST_FAILED',
      });
    }
  },
);

/**
 * 系统维护模式
 * POST /api/system/maintenance
 */
router.post('/maintenance',
  authenticateToken,
  requireAdmin,
  systemActionLimit,
  async (req, res) => {
    try {
      const { enabled, message, estimatedDuration } = req.body;

      const result = await SystemService.setMaintenanceMode(
        enabled,
        message,
        estimatedDuration,
      );

      res.json({
        success: true,
        message: enabled ? '维护模式已启用' : '维护模式已禁用',
        data: result,
      });
    } catch (error) {
      console.error('设置维护模式错误:', error);
      res.status(500).json({
        success: false,
        message: '设置维护模式失败',
        code: 'SET_MAINTENANCE_MODE_FAILED',
      });
    }
  },
);

/**
 * 获取维护状态
 * GET /api/system/maintenance
 */
router.get('/maintenance', async (req, res) => {
  try {
    const maintenanceStatus = await SystemService.getMaintenanceStatus();

    res.json({
      success: true,
      data: maintenanceStatus,
    });
  } catch (error) {
    console.error('获取维护状态错误:', error);
    res.status(500).json({
      success: false,
      message: '获取维护状态失败',
      code: 'GET_MAINTENANCE_STATUS_FAILED',
    });
  }
});

/**
 * 重启系统服务
 * POST /api/system/restart
 */
router.post('/restart',
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { service = 'all', delay = 5000 } = req.body;

      res.json({
        success: true,
        message: `系统将在 ${delay}ms 后重启`,
        data: {
          service,
          delay,
          scheduledAt: new Date(Date.now() + delay).toISOString(),
        },
      });

      // 延迟重启
      setTimeout(() => {
        SystemService.restartService(service);
      }, delay);
    } catch (error) {
      console.error('重启系统错误:', error);
      res.status(500).json({
        success: false,
        message: '重启系统失败',
        code: 'RESTART_SYSTEM_FAILED',
      });
    }
  },
);

module.exports = router;
