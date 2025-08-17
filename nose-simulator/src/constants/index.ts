/**
 * 应用常量配置
 */

// API配置
export const API_CONFIG = {
  BASE_URL: process.env.API_BASE_URL || 'http://localhost:3000/api',
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3,
};

// Supabase配置
export const SUPABASE_CONFIG = {
  URL: process.env.SUPABASE_URL || 'https://hquiaynjkefdndnaqioh.supabase.co',
  ANON_KEY: process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxdWlheW5qa2VmZG5kbmFxaW9oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ3NTQ0ODIsImV4cCI6MjA3MDMzMDQ4Mn0.2Vl1tjdObl1Z-tcQrvRX_Aa-_m-XhyfnCeyAZ4BfWmc',
  SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
};

// AI服务配置
export const AI_CONFIG = {
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  DEFAULT_MODEL: 'dall-e-3',
  FALLBACK_MODEL: 'gemini-pro-vision',
};

// 第三方登录配置
export const AUTH_CONFIG = {
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID || '',
  REDIRECT_URI: 'nose-simulator://auth',
};

// 应用主题颜色
export const COLORS = {
  primary: '#4A90E2',
  secondary: '#7B68EE',
  accent: '#FF6B6B',
  background: '#F8F9FA',
  surface: '#FFFFFF',
  text: '#2C3E50',
  textSecondary: '#7F8C8D',
  border: '#E1E8ED',
  error: '#E74C3C',
  warning: '#F39C12',
  success: '#27AE60',
  info: '#3498DB',

  // 渐变色
  gradient: {
    primary: ['#4A90E2', '#7B68EE'],
    secondary: ['#FF6B6B', '#FF8E53'],
    background: ['#F8F9FA', '#E9ECEF'],
  },
};

// 字体大小
export const FONT_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// 间距
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

// 边框半径
export const BORDER_RADIUS = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  round: 50,
};

// 图像配置
export const IMAGE_CONFIG = {
  MAX_SIZE: 10 * 1024 * 1024, // 10MB
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  QUALITY: 0.8,
  MAX_WIDTH: 1024,
  MAX_HEIGHT: 1024,
};

// 模拟参数默认值
export const SIMULATION_DEFAULTS = {
  nose_width: 0.5,
  nose_height: 0.5,
  nose_bridge: 0.5,
  nose_tip: 0.5,
  symmetry: 0.5,
  style: 'natural',
};

// 模拟类型
export const SIMULATION_TYPES = {
  NOSE_RESHAPE: 'nose_reshape',
  NOSE_REDUCTION: 'nose_reduction',
  NOSE_AUGMENTATION: 'nose_augmentation',
} as const;

// 状态常量
export const STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;

// 认证提供商
export const AUTH_PROVIDERS = {
  GOOGLE: 'google',
  APPLE: 'apple',
  EMAIL: 'email',
} as const;

// 错误消息
export const ERROR_MESSAGES = {
  NETWORK_ERROR: '网络连接失败，请检查网络设置',
  AUTH_FAILED: '登录失败，请重试',
  UPLOAD_FAILED: '图片上传失败，请重试',
  SIMULATION_FAILED: '模拟生成失败，请重试',
  INVALID_IMAGE: '图片格式不支持或文件过大',
  PERMISSION_DENIED: '权限不足，请检查应用权限设置',
  SERVER_ERROR: '服务器错误，请稍后重试',
};

// 成功消息
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: '登录成功',
  UPLOAD_SUCCESS: '图片上传成功',
  SIMULATION_SUCCESS: '模拟生成成功',
  SAVE_SUCCESS: '保存成功',
};

// 路由路径
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  UPLOAD: '/upload',
  SIMULATION: '/simulation',
  RESULT: '/result',
  HISTORY: '/history',
  PROFILE: '/profile',
  SETTINGS: '/settings',
} as const;

// 存储键名
export const STORAGE_KEYS = {
  USER_TOKEN: 'user_token',
  USER_INFO: 'user_info',
  THEME: 'theme',
  LANGUAGE: 'language',
  SIMULATION_CACHE: 'simulation_cache',
} as const;
