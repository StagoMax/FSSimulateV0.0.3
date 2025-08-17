/**
 * 模拟服务
 * 处理AI模拟相关的API调用和数据处理
 */

import { apiClient, ApiResponse, ApiError } from './apiClient';
import { ImageUploadResponse } from './imageService';

// 模拟类型枚举
export enum SimulationType {
  SUBTLE = 'subtle',     // 微调
  MODERATE = 'moderate', // 中度
  DRAMATIC = 'dramatic', // 显著
}

// 模拟状态枚举
export enum SimulationStatus {
  PENDING = 'pending',       // 等待中
  PROCESSING = 'processing', // 处理中
  COMPLETED = 'completed',   // 已完成
  FAILED = 'failed',         // 失败
  CANCELLED = 'cancelled',   // 已取消
}

// 模拟进度阶段枚举
export enum SimulationStage {
  UPLOADING = 'uploading',           // 上传图片
  ANALYZING = 'analyzing',           // 分析图片
  MODELING = 'modeling',             // AI建模
  GENERATING = 'generating',         // 生成效果
  FINALIZING = 'finalizing',         // 最终处理
}

// 模拟请求接口
export interface SimulationRequest {
  image_url: string;
  simulation_type: SimulationType;
  user_preferences?: {
    nose_shape?: string;
    bridge_height?: string;
    tip_projection?: string;
    nostril_width?: string;
    custom_notes?: string;
  };
  options?: {
    high_quality?: boolean;
    include_analysis?: boolean;
    generate_multiple?: boolean;
  };
}

// 模拟响应接口
export interface SimulationResponse {
  id: string;
  status: SimulationStatus;
  stage: SimulationStage;
  progress: number; // 0-100
  original_image_url: string;
  result_image_url?: string;
  simulation_type: SimulationType;
  analysis?: SimulationAnalysis;
  created_at: string;
  updated_at: string;
  estimated_completion?: string;
  error_message?: string;
}

// 模拟分析接口
export interface SimulationAnalysis {
  face_detection: {
    confidence: number;
    landmarks: {
      nose_tip: { x: number; y: number };
      nose_bridge: Array<{ x: number; y: number }>;
      nostrils: Array<{ x: number; y: number }>;
    };
    measurements: {
      nose_width: number;
      nose_height: number;
      bridge_height: number;
      tip_projection: number;
    };
  };
  recommendations: {
    suitable_procedures: string[];
    improvement_areas: string[];
    technical_notes: string[];
    risk_factors: string[];
  };
  quality_assessment: {
    image_quality: number; // 0-100
    lighting_quality: number;
    angle_suitability: number;
    resolution_adequacy: number;
    overall_score: number;
  };
}

// 模拟历史记录接口
export interface SimulationHistory {
  id: string;
  user_id: string;
  original_image_url: string;
  result_image_url: string;
  simulation_type: SimulationType;
  status: SimulationStatus;
  analysis: SimulationAnalysis;
  created_at: string;
  updated_at: string;
  is_favorite: boolean;
  notes?: string;
}

// 模拟统计接口
export interface SimulationStats {
  total_simulations: number;
  completed_simulations: number;
  this_week_simulations: number;
  this_month_simulations: number;
  favorite_simulations: number;
  simulation_types: Record<SimulationType, number>;
  average_processing_time: number; // 秒
  success_rate: number; // 0-100
}

// 批量模拟请求接口
export interface BatchSimulationRequest {
  simulations: Array<{
    image_url: string;
    simulation_type: SimulationType;
    user_preferences?: SimulationRequest['user_preferences'];
  }>;
  options?: {
    priority?: 'low' | 'normal' | 'high';
    notify_on_completion?: boolean;
    batch_name?: string;
  };
}

// 批量模拟响应接口
export interface BatchSimulationResponse {
  batch_id: string;
  simulations: SimulationResponse[];
  total_count: number;
  completed_count: number;
  failed_count: number;
  overall_progress: number;
  estimated_completion: string;
  created_at: string;
}

/**
 * 模拟服务类
 */
class SimulationService {
  private readonly baseUrl = '/simulations';
  private readonly maxRetries = 3;
  private readonly retryDelay = 1000; // 1秒

  /**
   * 创建新的模拟
   */
  public async createSimulation(
    request: SimulationRequest,
  ): Promise<ApiResponse<SimulationResponse>> {
    try {
      // 验证请求参数
      this.validateSimulationRequest(request);

      const response = await apiClient.post<SimulationResponse>(
        this.baseUrl,
        request,
      );

      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('创建模拟失败，请重试', 500);
    }
  }

  /**
   * 获取模拟状态
   */
  public async getSimulationStatus(
    simulationId: string,
  ): Promise<ApiResponse<SimulationResponse>> {
    try {
      return await apiClient.get<SimulationResponse>(
        `${this.baseUrl}/${simulationId}`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('获取模拟状态失败', 500);
    }
  }

  /**
   * 轮询模拟状态直到完成
   */
  public async waitForSimulationCompletion(
    simulationId: string,
    onProgress?: (simulation: SimulationResponse) => void,
    timeout: number = 300000, // 5分钟超时
  ): Promise<SimulationResponse> {
    const startTime = Date.now();
    let retryCount = 0;

    while (Date.now() - startTime < timeout) {
      try {
        const response = await this.getSimulationStatus(simulationId);

        if (!response.success || !response.data) {
          throw new ApiError('获取模拟状态失败', 500);
        }

        const simulation = response.data;
        onProgress?.(simulation);

        // 检查是否完成
        if (simulation.status === SimulationStatus.COMPLETED) {
          return simulation;
        }

        // 检查是否失败
        if (simulation.status === SimulationStatus.FAILED) {
          throw new ApiError(
            simulation.error_message || '模拟处理失败',
            400,
          );
        }

        // 检查是否取消
        if (simulation.status === SimulationStatus.CANCELLED) {
          throw new ApiError('模拟已被取消', 400);
        }

        // 重置重试计数
        retryCount = 0;

        // 等待后再次检查
        await this.delay(2000); // 2秒间隔
      } catch (error) {
        retryCount++;

        if (retryCount >= this.maxRetries) {
          if (error instanceof ApiError) {
            throw error;
          }
          throw new ApiError('模拟状态检查失败', 500);
        }

        // 等待后重试
        await this.delay(this.retryDelay * retryCount);
      }
    }

    throw new ApiError('模拟处理超时，请稍后查看结果', 408);
  }

  /**
   * 取消模拟
   */
  public async cancelSimulation(
    simulationId: string,
  ): Promise<ApiResponse<void>> {
    try {
      return await apiClient.patch<void>(
        `${this.baseUrl}/${simulationId}/cancel`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('取消模拟失败', 500);
    }
  }

  /**
   * 删除模拟记录
   */
  public async deleteSimulation(
    simulationId: string,
  ): Promise<ApiResponse<void>> {
    try {
      return await apiClient.delete<void>(
        `${this.baseUrl}/${simulationId}`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('删除模拟记录失败', 500);
    }
  }

  /**
   * 获取用户模拟历史
   */
  public async getUserSimulations(
    params?: {
      page?: number;
      limit?: number;
      status?: SimulationStatus;
      simulation_type?: SimulationType;
      start_date?: string;
      end_date?: string;
      is_favorite?: boolean;
    },
  ): Promise<ApiResponse<{
    simulations: SimulationHistory[];
    total: number;
    page: number;
    limit: number;
    has_more: boolean;
  }>> {
    try {
      const queryParams = new URLSearchParams();

      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, value.toString());
          }
        });
      }

      const url = queryParams.toString()
        ? `${this.baseUrl}/history?${queryParams.toString()}`
        : `${this.baseUrl}/history`;

      return await apiClient.get(url);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('获取模拟历史失败', 500);
    }
  }

  /**
   * 获取模拟统计
   */
  public async getSimulationStats(): Promise<ApiResponse<SimulationStats>> {
    try {
      return await apiClient.get<SimulationStats>(
        `${this.baseUrl}/stats`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('获取统计数据失败', 500);
    }
  }

  /**
   * 收藏/取消收藏模拟
   */
  public async toggleSimulationFavorite(
    simulationId: string,
    isFavorite: boolean,
  ): Promise<ApiResponse<void>> {
    try {
      return await apiClient.patch<void>(
        `${this.baseUrl}/${simulationId}/favorite`,
        { is_favorite: isFavorite },
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('更新收藏状态失败', 500);
    }
  }

  /**
   * 添加模拟备注
   */
  public async addSimulationNotes(
    simulationId: string,
    notes: string,
  ): Promise<ApiResponse<void>> {
    try {
      return await apiClient.patch<void>(
        `${this.baseUrl}/${simulationId}/notes`,
        { notes },
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('添加备注失败', 500);
    }
  }

  /**
   * 批量创建模拟
   */
  public async createBatchSimulation(
    request: BatchSimulationRequest,
  ): Promise<ApiResponse<BatchSimulationResponse>> {
    try {
      // 验证批量请求
      if (!request.simulations || request.simulations.length === 0) {
        throw new ApiError('批量模拟请求不能为空', 400);
      }

      if (request.simulations.length > 10) {
        throw new ApiError('单次批量模拟不能超过10个', 400);
      }

      // 验证每个模拟请求
      request.simulations.forEach((sim, index) => {
        try {
          this.validateSimulationRequest(sim);
        } catch (error) {
          throw new ApiError(
            `第${index + 1}个模拟请求无效: ${error instanceof ApiError ? error.message : '参数错误'}`,
            400,
          );
        }
      });

      return await apiClient.post<BatchSimulationResponse>(
        `${this.baseUrl}/batch`,
        request,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('创建批量模拟失败', 500);
    }
  }

  /**
   * 获取批量模拟状态
   */
  public async getBatchSimulationStatus(
    batchId: string,
  ): Promise<ApiResponse<BatchSimulationResponse>> {
    try {
      return await apiClient.get<BatchSimulationResponse>(
        `${this.baseUrl}/batch/${batchId}`,
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('获取批量模拟状态失败', 500);
    }
  }

  /**
   * 批量删除模拟
   */
  public async deleteMultipleSimulations(
    simulationIds: string[],
  ): Promise<ApiResponse<{
    deleted_count: number;
    failed_ids: string[];
  }>> {
    try {
      if (!simulationIds || simulationIds.length === 0) {
        throw new ApiError('删除列表不能为空', 400);
      }

      return await apiClient.delete(
        `${this.baseUrl}/batch`,
        { simulation_ids: simulationIds },
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('批量删除失败', 500);
    }
  }

  /**
   * 获取模拟类型信息
   */
  public getSimulationTypeInfo(type: SimulationType): {
    name: string;
    description: string;
    intensity: string;
    estimatedTime: string;
    features: string[];
  } {
    const typeInfo = {
      [SimulationType.SUBTLE]: {
        name: '微调',
        description: '轻微调整鼻部形状，保持自然外观',
        intensity: '轻度',
        estimatedTime: '2-3分钟',
        features: ['细微调整', '自然效果', '保持原有特征'],
      },
      [SimulationType.MODERATE]: {
        name: '中度',
        description: '适度改善鼻部轮廓，平衡美观与自然',
        intensity: '中度',
        estimatedTime: '3-5分钟',
        features: ['明显改善', '平衡效果', '优化比例'],
      },
      [SimulationType.DRAMATIC]: {
        name: '显著',
        description: '大幅改变鼻部形状，追求理想效果',
        intensity: '高度',
        estimatedTime: '5-8分钟',
        features: ['显著变化', '理想效果', '完美比例'],
      },
    };

    return typeInfo[type];
  }

  /**
   * 获取模拟阶段信息
   */
  public getSimulationStageInfo(stage: SimulationStage): {
    name: string;
    description: string;
    estimatedDuration: number; // 秒
  } {
    const stageInfo = {
      [SimulationStage.UPLOADING]: {
        name: '上传图片',
        description: '正在上传和验证图片',
        estimatedDuration: 10,
      },
      [SimulationStage.ANALYZING]: {
        name: '分析图片',
        description: 'AI正在分析面部特征和鼻部结构',
        estimatedDuration: 30,
      },
      [SimulationStage.MODELING]: {
        name: 'AI建模',
        description: '构建3D模型并计算最佳方案',
        estimatedDuration: 60,
      },
      [SimulationStage.GENERATING]: {
        name: '生成效果',
        description: '生成模拟效果图',
        estimatedDuration: 90,
      },
      [SimulationStage.FINALIZING]: {
        name: '最终处理',
        description: '优化图片质量并生成报告',
        estimatedDuration: 20,
      },
    };

    return stageInfo[stage];
  }

  /**
   * 验证模拟请求参数
   */
  private validateSimulationRequest(request: Partial<SimulationRequest>): void {
    if (!request.image_url) {
      throw new ApiError('图片URL不能为空', 400);
    }

    if (!request.simulation_type) {
      throw new ApiError('模拟类型不能为空', 400);
    }

    if (!Object.values(SimulationType).includes(request.simulation_type)) {
      throw new ApiError('无效的模拟类型', 400);
    }

    // 验证图片URL格式
    try {
      new URL(request.image_url);
    } catch {
      throw new ApiError('无效的图片URL格式', 400);
    }
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 计算模拟进度百分比
   */
  public calculateProgress(stage: SimulationStage, stageProgress: number = 0): number {
    const stageWeights = {
      [SimulationStage.UPLOADING]: 5,
      [SimulationStage.ANALYZING]: 15,
      [SimulationStage.MODELING]: 30,
      [SimulationStage.GENERATING]: 40,
      [SimulationStage.FINALIZING]: 10,
    };

    const stages = Object.values(SimulationStage);
    const currentStageIndex = stages.indexOf(stage);

    let totalProgress = 0;

    // 计算已完成阶段的进度
    for (let i = 0; i < currentStageIndex; i++) {
      totalProgress += stageWeights[stages[i]];
    }

    // 加上当前阶段的进度
    totalProgress += (stageWeights[stage] * stageProgress) / 100;

    return Math.min(Math.round(totalProgress), 100);
  }

  /**
   * 格式化处理时间
   */
  public formatProcessingTime(seconds: number): string {
    if (seconds < 60) {
      return `${seconds}秒`;
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      return remainingSeconds > 0
        ? `${minutes}分${remainingSeconds}秒`
        : `${minutes}分钟`;
    } else {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      return minutes > 0
        ? `${hours}小时${minutes}分钟`
        : `${hours}小时`;
    }
  }
}

// 导出单例实例
export const simulationService = new SimulationService();
export default simulationService;
