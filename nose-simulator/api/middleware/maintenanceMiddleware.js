/**
 * 维护模式中间件模块
 * 用于在系统维护期间阻止用户访问
 */

const { createClient } = require('@supabase/supabase-js');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// 维护模式状态缓存
let maintenanceStatus = {
  enabled: false,
  message: '系统正在维护中，请稍后再试',
  estimatedEndTime: null,
  lastChecked: null,
  cacheDuration: 60000, // 1分钟缓存
};

/**
 * 维护模式中间件
 * 检查系统是否处于维护模式，如果是则阻止访问
 * @param {Object} req - Express请求对象
 * @param {Object} res - Express响应对象
 * @param {Function} next - Express下一个中间件函数
 */
const maintenanceMiddleware = async (req, res, next) => {
  try {
    // 跳过某些端点的维护检查
    const skipPaths = [
      '/health',
      '/api/health',
      '/api/admin/maintenance',
      '/api/admin/maintenance/status',
      '/api/admin/maintenance/stop',
    ];
    
    if (skipPaths.some(path => req.path === path || req.path.startsWith(path))) {
      return next();
    }
    
    // 检查维护状态（使用缓存）
    const now = Date.now();
    if (!maintenanceStatus.lastChecked || 
        (now - maintenanceStatus.lastChecked) > maintenanceStatus.cacheDuration) {
      await updateMaintenanceStatus();
    }
    
    // 如果处于维护模式，返回维护页面
    if (maintenanceStatus.enabled) {
      return res.status(503).json({
        success: false,
        error: 'MAINTENANCE_MODE',
        message: maintenanceStatus.message,
        estimatedEndTime: maintenanceStatus.estimatedEndTime,
        retryAfter: getRetryAfterSeconds(),
      });
    }
    
    next();
  } catch (error) {
    console.error('维护模式检查失败:', error);
    // 如果检查失败，允许请求继续（避免因维护检查故障导致服务不可用）
    next();
  }
};

/**
 * 更新维护状态
 * 从数据库获取最新的维护模式配置
 */
async function updateMaintenanceStatus() {
  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'maintenance_mode')
      .single();
    
    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('获取维护状态失败:', error);
      return;
    }
    
    if (data && data.value) {
      const settings = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
      maintenanceStatus = {
        ...maintenanceStatus,
        enabled: settings.enabled || false,
        message: settings.message || '系统正在维护中，请稍后再试',
        estimatedEndTime: settings.estimatedEndTime || null,
        lastChecked: Date.now(),
      };
    } else {
      // 如果没有设置，默认为非维护模式
      maintenanceStatus = {
        ...maintenanceStatus,
        enabled: false,
        lastChecked: Date.now(),
      };
    }
  } catch (error) {
    console.error('更新维护状态异常:', error);
  }
}

/**
 * 计算重试等待时间（秒）
 * @returns {number} 重试等待时间
 */
function getRetryAfterSeconds() {
  if (maintenanceStatus.estimatedEndTime) {
    const endTime = new Date(maintenanceStatus.estimatedEndTime).getTime();
    const now = Date.now();
    const diffSeconds = Math.max(0, Math.floor((endTime - now) / 1000));
    return diffSeconds;
  }
  
  // 默认30分钟后重试
  return 30 * 60;
}

/**
 * 启用维护模式
 * @param {Object} options - 维护模式选项
 * @param {string} options.message - 维护消息
 * @param {string} options.estimatedEndTime - 预计结束时间
 * @returns {Promise<boolean>} 是否成功启用
 */
async function enableMaintenanceMode(options = {}) {
  try {
    const settings = {
      enabled: true,
      message: options.message || '系统正在维护中，请稍后再试',
      estimatedEndTime: options.estimatedEndTime || null,
      startTime: new Date().toISOString(),
    };
    
    const { error } = await supabase
      .from('system_settings')
      .upsert({
        key: 'maintenance_mode',
        value: settings,
        updated_at: new Date().toISOString(),
      });
    
    if (error) {
      console.error('启用维护模式失败:', error);
      return false;
    }
    
    // 更新本地缓存
    maintenanceStatus = {
      ...maintenanceStatus,
      enabled: true,
      message: settings.message,
      estimatedEndTime: settings.estimatedEndTime,
      lastChecked: Date.now(),
    };
    
    console.log('维护模式已启用:', settings);
    return true;
  } catch (error) {
    console.error('启用维护模式异常:', error);
    return false;
  }
}

/**
 * 禁用维护模式
 * @returns {Promise<boolean>} 是否成功禁用
 */
async function disableMaintenanceMode() {
  try {
    const settings = {
      enabled: false,
      endTime: new Date().toISOString(),
    };
    
    const { error } = await supabase
      .from('system_settings')
      .upsert({
        key: 'maintenance_mode',
        value: settings,
        updated_at: new Date().toISOString(),
      });
    
    if (error) {
      console.error('禁用维护模式失败:', error);
      return false;
    }
    
    // 更新本地缓存
    maintenanceStatus = {
      ...maintenanceStatus,
      enabled: false,
      lastChecked: Date.now(),
    };
    
    console.log('维护模式已禁用');
    return true;
  } catch (error) {
    console.error('禁用维护模式异常:', error);
    return false;
  }
}

/**
 * 获取维护模式状态
 * @returns {Object} 维护模式状态
 */
function getMaintenanceStatus() {
  return {
    enabled: maintenanceStatus.enabled,
    message: maintenanceStatus.message,
    estimatedEndTime: maintenanceStatus.estimatedEndTime,
    retryAfter: getRetryAfterSeconds(),
  };
}

/**
 * 强制刷新维护状态缓存
 */
async function refreshMaintenanceStatus() {
  maintenanceStatus.lastChecked = null;
  await updateMaintenanceStatus();
}

module.exports = {
  maintenanceMiddleware,
  enableMaintenanceMode,
  disableMaintenanceMode,
  getMaintenanceStatus,
  refreshMaintenanceStatus,
};