/**
 * 应用核心数据类型定义
 */

// 用户相关类型
export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  provider: 'google' | 'apple' | 'email';
  created_at: string;
  updated_at: string;
}

// 用户会话类型
export interface UserSession {
  id: string;
  user_id: string;
  session_token: string;
  expires_at: string;
  created_at: string;
}

// 模拟记录类型
export interface SimulationRecord {
  id: string;
  user_id: string;
  original_image_id: string;
  result_image_id: string;
  simulation_type: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
  parameters: SimulationParameters;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
}

// 模拟参数类型
export interface SimulationParameters {
  nose_width?: number;
  nose_height?: number;
  nose_bridge?: number;
  nose_tip?: number;
  symmetry?: number;
  style?: string;
}

// 图像类型
export interface Image {
  id: string;
  user_id: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  width: number;
  height: number;
  created_at: string;
}

// 生成日志类型
export interface GenerationLog {
  id: string;
  simulation_id: string;
  provider: 'openai' | 'gemini';
  model: string;
  prompt: string;
  response_data: any;
  status: 'success' | 'error';
  error_message?: string;
  processing_time: number;
  created_at: string;
}

// 提示词模板类型
export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  template: string;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// API响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// 认证状态类型
export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  loading: boolean;
  error: string | null;
}

// 应用状态类型
export interface AppState {
  auth: AuthState;
  simulation: SimulationState;
  ui: UIState;
}

// 模拟状态类型
export interface SimulationState {
  currentSimulation: SimulationRecord | null;
  history: SimulationRecord[];
  loading: boolean;
  error: string | null;
}

// UI状态类型
export interface UIState {
  theme: 'light' | 'dark';
  language: 'zh' | 'en';
  loading: boolean;
}

// 导航参数类型
export type RootStackParamList = {
  '(tabs)': undefined;
  login: undefined;
  register: undefined;
  upload: undefined;
  simulation: { imageUri: string };
  result: { simulationId: string };
  profile: undefined;
  history: undefined;
  settings: undefined;
};

// 标签页参数类型
export type TabParamList = {
  index: undefined;
  upload: undefined;
  history: undefined;
  profile: undefined;
};
