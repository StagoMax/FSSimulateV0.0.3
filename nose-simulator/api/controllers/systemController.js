/**
 * 系统控制器
 */

const { createClient } = require('@supabase/supabase-js');
const { AppError, catchAsync } = require('../middleware/errorHandler');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 健康检查
 */
exports.healthCheck = catchAsync(async (req, res, next) => {
  const healthStatus = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: process.env.npm_package_version || '1.0.0',
    services: {
      database: 'unknown',
      storage: 'unknown',
      ai: 'unknown',
    },
    system: {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        system: Math.round(os.totalmem() / 1024 / 1024),
      },
      cpu: {
        cores: os.cpus().length,
        loadAverage: os.loadavg(),
      },
    },
  };

  try {
    // 检查数据库连接
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .limit(1);

    healthStatus.services.database = error ? 'error' : 'healthy';
  } catch (error) {
    healthStatus.services.database = 'error';
  }

  try {
    // 检查存储服务
    const { data, error } = await supabase.storage
      .from('images')
      .list('', { limit: 1 });

    healthStatus.services.storage = error ? 'error' : 'healthy';
  } catch (error) {
    healthStatus.services.storage = 'error';
  }

  // 检查AI服务配置
  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  const hasGemini = !!process.env.GOOGLE_API_KEY;
  healthStatus.services.ai = (hasOpenAI || hasGemini) ? 'healthy' : 'warning';

  // 确定整体状态
  const hasErrors = Object.values(healthStatus.services).includes('error');
  if (hasErrors) {
    healthStatus.status = 'degraded';
  }

  const statusCode = healthStatus.status === 'healthy' ? 200 : 503;

  res.status(statusCode).json({
    success: healthStatus.status === 'healthy',
    data: healthStatus,
  });
});

/**
 * 获取系统信息
 */
exports.getSystemInfo = catchAsync(async (req, res, next) => {
  // 只有管理员可以访问详细系统信息
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  const systemInfo = {
    server: {
      environment: process.env.NODE_ENV,
      nodeVersion: process.version,
      platform: os.platform(),
      arch: os.arch(),
      uptime: process.uptime(),
      pid: process.pid,
    },
    memory: {
      heap: process.memoryUsage(),
      system: {
        total: os.totalmem(),
        free: os.freemem(),
        used: os.totalmem() - os.freemem(),
      },
    },
    cpu: {
      cores: os.cpus().length,
      model: os.cpus()[0]?.model,
      loadAverage: os.loadavg(),
    },
    network: {
      hostname: os.hostname(),
      interfaces: os.networkInterfaces(),
    },
    configuration: {
      port: process.env.PORT,
      supabaseUrl: process.env.SUPABASE_URL ? 'configured' : 'missing',
      openaiKey: process.env.OPENAI_API_KEY ? 'configured' : 'missing',
      geminiKey: process.env.GOOGLE_API_KEY ? 'configured' : 'missing',
    },
  };

  res.status(200).json({
    success: true,
    data: systemInfo,
  });
});

/**
 * 获取系统统计
 */
exports.getSystemStats = catchAsync(async (req, res, next) => {
  // 只有管理员可以访问系统统计
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  try {
    // 获取用户统计
    const { data: userStats, error: userError } = await supabase
      .from('users')
      .select('subscription_type, created_at, last_login_at')
      .order('created_at', { ascending: false });

    // 获取图像统计
    const { data: imageStats, error: imageError } = await supabase
      .from('images')
      .select('file_size, created_at, status')
      .order('created_at', { ascending: false });

    // 获取模拟统计
    const { data: simulationStats, error: simError } = await supabase
      .from('simulation_records')
      .select('status, created_at, ai_provider, processing_time')
      .order('created_at', { ascending: false });

    if (userError || imageError || simError) {
      return next(new AppError('获取统计数据失败', 500, 'FETCH_STATS_FAILED'));
    }

    // 计算统计数据
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const stats = {
      users: {
        total: userStats?.length || 0,
        free: userStats?.filter(u => u.subscription_type === 'free').length || 0,
        premium: userStats?.filter(u => u.subscription_type === 'premium').length || 0,
        newToday: userStats?.filter(u => new Date(u.created_at) >= today).length || 0,
        newThisWeek: userStats?.filter(u => new Date(u.created_at) >= thisWeek).length || 0,
        newThisMonth: userStats?.filter(u => new Date(u.created_at) >= thisMonth).length || 0,
        activeToday: userStats?.filter(u => u.last_login_at && new Date(u.last_login_at) >= today).length || 0,
      },
      images: {
        total: imageStats?.length || 0,
        active: imageStats?.filter(i => i.status === 'active').length || 0,
        deleted: imageStats?.filter(i => i.status === 'deleted').length || 0,
        totalSize: imageStats?.reduce((sum, img) => sum + (img.file_size || 0), 0) || 0,
        uploadedToday: imageStats?.filter(i => new Date(i.created_at) >= today).length || 0,
        uploadedThisWeek: imageStats?.filter(i => new Date(i.created_at) >= thisWeek).length || 0,
        uploadedThisMonth: imageStats?.filter(i => new Date(i.created_at) >= thisMonth).length || 0,
      },
      simulations: {
        total: simulationStats?.length || 0,
        completed: simulationStats?.filter(s => s.status === 'completed').length || 0,
        processing: simulationStats?.filter(s => s.status === 'processing').length || 0,
        failed: simulationStats?.filter(s => s.status === 'failed').length || 0,
        pending: simulationStats?.filter(s => s.status === 'pending').length || 0,
        createdToday: simulationStats?.filter(s => new Date(s.created_at) >= today).length || 0,
        createdThisWeek: simulationStats?.filter(s => new Date(s.created_at) >= thisWeek).length || 0,
        createdThisMonth: simulationStats?.filter(s => new Date(s.created_at) >= thisMonth).length || 0,
        avgProcessingTime: simulationStats?.filter(s => s.processing_time)
          .reduce((sum, s, _, arr) => sum + s.processing_time / arr.length, 0) || 0,
      },
      aiProviders: {
        openai: simulationStats?.filter(s => s.ai_provider === 'openai').length || 0,
        gemini: simulationStats?.filter(s => s.ai_provider === 'gemini').length || 0,
      },
    };

    res.status(200).json({
      success: true,
      data: {
        stats,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('获取系统统计失败:', error);
    return next(new AppError('获取系统统计失败', 500, 'FETCH_SYSTEM_STATS_FAILED'));
  }
});

/**
 * 获取系统日志
 */
exports.getSystemLogs = catchAsync(async (req, res, next) => {
  // 只有管理员可以访问系统日志
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  const {
    level = 'info',
    limit = 100,
    startDate,
    endDate,
  } = req.query;

  try {
    // 获取生成日志
    let query = supabase
      .from('generation_logs')
      .select(`
        id,
        simulation_id,
        user_id,
        status,
        message,
        ai_provider,
        processing_time,
        error_details,
        created_at
      `)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));

    if (startDate) {
      query = query.gte('created_at', startDate);
    }
    if (endDate) {
      query = query.lte('created_at', endDate);
    }

    const { data: logs, error } = await query;

    if (error) {
      return next(new AppError('获取日志失败', 500, 'FETCH_LOGS_FAILED'));
    }

    res.status(200).json({
      success: true,
      data: {
        logs,
        total: logs?.length || 0,
      },
    });
  } catch (error) {
    console.error('获取系统日志失败:', error);
    return next(new AppError('获取系统日志失败', 500, 'FETCH_SYSTEM_LOGS_FAILED'));
  }
});

/**
 * 清理系统数据
 */
exports.cleanupSystem = catchAsync(async (req, res, next) => {
  // 只有管理员可以执行系统清理
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  const {
    cleanupType = 'logs', // 'logs', 'deleted_images', 'failed_simulations', 'all'
    olderThanDays = 30,
  } = req.body;

  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
  const cutoffISOString = cutoffDate.toISOString();

  const cleanupResults = {
    logs: 0,
    deletedImages: 0,
    failedSimulations: 0,
    storageFiles: 0,
  };

  try {
    // 清理日志
    if (cleanupType === 'logs' || cleanupType === 'all') {
      const { data: oldLogs, error: fetchError } = await supabase
        .from('generation_logs')
        .select('id')
        .lt('created_at', cutoffISOString);

      if (!fetchError && oldLogs) {
        const { error: deleteError } = await supabase
          .from('generation_logs')
          .delete()
          .lt('created_at', cutoffISOString);

        if (!deleteError) {
          cleanupResults.logs = oldLogs.length;
        }
      }
    }

    // 清理已删除的图像
    if (cleanupType === 'deleted_images' || cleanupType === 'all') {
      const { data: deletedImages, error: fetchError } = await supabase
        .from('images')
        .select('id, file_name')
        .eq('status', 'deleted')
        .lt('deleted_at', cutoffISOString);

      if (!fetchError && deletedImages) {
        // 删除存储文件
        const fileNames = deletedImages.map(img => img.file_name).filter(Boolean);
        if (fileNames.length > 0) {
          await supabase.storage.from('images').remove(fileNames);
          cleanupResults.storageFiles += fileNames.length;
        }

        // 删除数据库记录
        const { error: deleteError } = await supabase
          .from('images')
          .delete()
          .eq('status', 'deleted')
          .lt('deleted_at', cutoffISOString);

        if (!deleteError) {
          cleanupResults.deletedImages = deletedImages.length;
        }
      }
    }

    // 清理失败的模拟
    if (cleanupType === 'failed_simulations' || cleanupType === 'all') {
      const { data: failedSims, error: fetchError } = await supabase
        .from('simulation_records')
        .select('id')
        .eq('status', 'failed')
        .lt('created_at', cutoffISOString);

      if (!fetchError && failedSims) {
        const { error: deleteError } = await supabase
          .from('simulation_records')
          .delete()
          .eq('status', 'failed')
          .lt('created_at', cutoffISOString);

        if (!deleteError) {
          cleanupResults.failedSimulations = failedSims.length;
        }
      }
    }

    res.status(200).json({
      success: true,
      message: '系统清理完成',
      data: {
        cleanupResults,
        cleanupType,
        olderThanDays,
        executedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('系统清理失败:', error);
    return next(new AppError('系统清理失败', 500, 'SYSTEM_CLEANUP_FAILED'));
  }
});

/**
 * 获取API使用统计
 */
exports.getApiUsage = catchAsync(async (req, res, next) => {
  // 只有管理员可以访问API使用统计
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  const {
    startDate,
    endDate,
    groupBy = 'day', // 'hour', 'day', 'week', 'month'
  } = req.query;

  try {
    // 这里可以集成更详细的API使用统计
    // 目前基于现有数据提供基本统计

    let query = supabase
      .from('generation_logs')
      .select('ai_provider, processing_time, created_at');

    if (startDate) {
      query = query.gte('created_at', startDate);
    }
    if (endDate) {
      query = query.lte('created_at', endDate);
    }

    const { data: apiLogs, error } = await query;

    if (error) {
      return next(new AppError('获取API使用数据失败', 500, 'FETCH_API_USAGE_FAILED'));
    }

    // 按提供商分组统计
    const providerStats = {};
    apiLogs?.forEach(log => {
      const provider = log.ai_provider || 'unknown';
      if (!providerStats[provider]) {
        providerStats[provider] = {
          requests: 0,
          totalProcessingTime: 0,
          avgProcessingTime: 0,
        };
      }
      providerStats[provider].requests++;
      providerStats[provider].totalProcessingTime += log.processing_time || 0;
    });

    // 计算平均处理时间
    Object.keys(providerStats).forEach(provider => {
      const stats = providerStats[provider];
      stats.avgProcessingTime = stats.requests > 0
        ? stats.totalProcessingTime / stats.requests
        : 0;
    });

    // 按时间分组（简化版本）
    const timeStats = {};
    apiLogs?.forEach(log => {
      const date = new Date(log.created_at);
      let timeKey;

      switch (groupBy) {
        case 'hour':
          timeKey = date.toISOString().substring(0, 13);
          break;
        case 'day':
          timeKey = date.toISOString().substring(0, 10);
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          timeKey = weekStart.toISOString().substring(0, 10);
          break;
        case 'month':
          timeKey = date.toISOString().substring(0, 7);
          break;
        default:
          timeKey = date.toISOString().substring(0, 10);
      }

      if (!timeStats[timeKey]) {
        timeStats[timeKey] = 0;
      }
      timeStats[timeKey]++;
    });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalRequests: apiLogs?.length || 0,
          totalProviders: Object.keys(providerStats).length,
          avgProcessingTime: apiLogs?.length > 0
            ? apiLogs.reduce((sum, log) => sum + (log.processing_time || 0), 0) / apiLogs.length
            : 0,
        },
        providerStats,
        timeStats,
        period: {
          startDate,
          endDate,
          groupBy,
        },
      },
    });
  } catch (error) {
    console.error('获取API使用统计失败:', error);
    return next(new AppError('获取API使用统计失败', 500, 'FETCH_API_USAGE_FAILED'));
  }
});

/**
 * 系统配置更新
 */
exports.updateSystemConfig = catchAsync(async (req, res, next) => {
  // 只有管理员可以更新系统配置
  if (req.user.role !== 'admin') {
    return next(new AppError('权限不足', 403, 'INSUFFICIENT_PERMISSIONS'));
  }

  const { config } = req.body;

  if (!config || typeof config !== 'object') {
    return next(new AppError('无效的配置数据', 400, 'INVALID_CONFIG'));
  }

  try {
    // 这里可以实现配置更新逻辑
    // 例如更新环境变量、数据库配置等

    // 目前返回成功响应
    res.status(200).json({
      success: true,
      message: '系统配置更新成功',
      data: {
        updatedAt: new Date().toISOString(),
        updatedBy: req.user.id,
      },
    });
  } catch (error) {
    console.error('更新系统配置失败:', error);
    return next(new AppError('更新系统配置失败', 500, 'UPDATE_CONFIG_FAILED'));
  }
});
