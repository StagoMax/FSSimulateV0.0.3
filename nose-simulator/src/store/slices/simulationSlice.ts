/**
 * 模拟状态管理
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { SimulationRecord, SimulationState, SimulationParameters } from '../../types';
import { supabase } from '../../services/supabase';
import { API_CONFIG } from '../../constants';
import { ImageApi } from '../../services/api';
import axios from 'axios';

// 初始状态
const initialState: SimulationState = {
  currentSimulation: null,
  history: [],
  loading: false,
  error: null,
};

// 异步操作：创建模拟记录
export const createSimulation = createAsyncThunk(
  'simulation/createSimulation',
  async ({
    originalImageId,
    simulationType,
    parameters,
  }: {
    originalImageId: string;
    simulationType: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
    parameters: SimulationParameters;
  }, { rejectWithValue, getState }) => {
    try {
      const state = getState() as any;
      const userId = state.auth.user?.id;

      if (!userId) {
        return rejectWithValue('用户未登录');
      }

      // 创建模拟记录
      const { data, error } = await supabase
        .from('simulation_records')
        .insert({
          user_id: userId,
          original_image_id: originalImageId,
          simulation_type: simulationType,
          parameters,
          status: 'pending',
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建模拟记录失败');
    }
  },
);

// 异步操作：开始AI模拟
export const startSimulation = createAsyncThunk(
  'simulation/startSimulation',
  async ({ simulationId }: { simulationId: string }, { rejectWithValue }) => {
    try {
      // 调用后端API开始模拟
      const response = await axios.post(
        `${API_CONFIG.BASE_URL}/simulation/start`,
        { simulationId },
        {
          timeout: API_CONFIG.TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || '模拟启动失败');
      }

      return response.data.data;
    } catch (error: any) {
      return rejectWithValue(error.message || '模拟启动失败');
    }
  },
);

// 异步操作：获取模拟结果
export const getSimulationResult = createAsyncThunk(
  'simulation/getSimulationResult',
  async ({ simulationId }: { simulationId: string }, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .from('simulation_records')
        .select(`
          *,
          original_image:images!simulation_records_original_image_id_fkey(*),
          result_image:images!simulation_records_result_image_id_fkey(*)
        `)
        .eq('id', simulationId)
        .single();

      if (error) {
        throw error;
      }

      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取模拟结果失败');
    }
  },
);

// 异步操作：获取用户模拟历史
export const getSimulationHistory = createAsyncThunk(
  'simulation/getSimulationHistory',
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as any;
      const userId = state.auth.user?.id;

      if (!userId) {
        return rejectWithValue('用户未登录');
      }

      const { data, error } = await supabase
        .from('simulation_records')
        .select(`
          *,
          original_image:images!simulation_records_original_image_id_fkey(*),
          result_image:images!simulation_records_result_image_id_fkey(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return data || [];
    } catch (error: any) {
      return rejectWithValue(error.message || '获取模拟历史失败');
    }
  },
);

// 异步操作：删除模拟记录
export const deleteSimulation = createAsyncThunk(
  'simulation/deleteSimulation',
  async ({ simulationId }: { simulationId: string }, { rejectWithValue }) => {
    try {
      const { error } = await supabase
        .from('simulation_records')
        .delete()
        .eq('id', simulationId);

      if (error) {
        throw error;
      }

      return simulationId;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除模拟记录失败');
    }
  },
);

// 异步操作：上传图片
export const uploadImage = createAsyncThunk(
  'simulation/uploadImage',
  async ({
    uri,
    name,
    type,
  }: {
    uri: string;
    name: string;
    type: string;
  }, { rejectWithValue }) => {
    try {
      const result = await ImageApi.uploadImage(uri);
      
      if (!result.success) {
        throw new Error(result.message || '图片上传失败');
      }

      return {
        imageId: result.data.imageId,
        url: result.data.imageUrl,
      };
    } catch (error: any) {
      return rejectWithValue(error.message || '图片上传失败');
    }
  },
);

// 异步操作：更新模拟状态
export const updateSimulationStatus = createAsyncThunk(
  'simulation/updateSimulationStatus',
  async ({
    simulationId,
    status,
    resultImageId,
  }: {
    simulationId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    resultImageId?: string;
  }, { rejectWithValue }) => {
    try {
      const updateData: any = { status, updated_at: new Date().toISOString() };
      if (resultImageId) {
        updateData.result_image_id = resultImageId;
      }

      const { data, error } = await supabase
        .from('simulation_records')
        .update(updateData)
        .eq('id', simulationId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新模拟状态失败');
    }
  },
);

// 创建模拟slice
const simulationSlice = createSlice({
  name: 'simulation',
  initialState,
  reducers: {
    // 清除错误
    clearError: (state) => {
      state.error = null;
    },
    // 设置当前模拟
    setCurrentSimulation: (state, action: PayloadAction<SimulationRecord | null>) => {
      state.currentSimulation = action.payload;
    },
    // 重置模拟状态
    resetSimulation: (state) => {
      state.currentSimulation = null;
      state.loading = false;
      state.error = null;
    },
    // 更新模拟参数
    updateSimulationParameters: (state, action: PayloadAction<SimulationParameters>) => {
      if (state.currentSimulation) {
        state.currentSimulation.parameters = {
          ...state.currentSimulation.parameters,
          ...action.payload,
        };
      }
    },
  },
  extraReducers: (builder) => {
    // 创建模拟记录
    builder
      .addCase(createSimulation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createSimulation.fulfilled, (state, action) => {
        state.loading = false;
        state.currentSimulation = action.payload;
        state.error = null;
      })
      .addCase(createSimulation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 开始模拟
      .addCase(startSimulation.pending, (state) => {
        state.loading = true;
        state.error = null;
        if (state.currentSimulation) {
          state.currentSimulation.status = 'processing';
        }
      })
      .addCase(startSimulation.fulfilled, (state, action) => {
        state.loading = false;
        if (state.currentSimulation) {
          state.currentSimulation = { ...state.currentSimulation, ...action.payload };
        }
        state.error = null;
      })
      .addCase(startSimulation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        if (state.currentSimulation) {
          state.currentSimulation.status = 'failed';
        }
      })

      // 获取模拟结果
      .addCase(getSimulationResult.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getSimulationResult.fulfilled, (state, action) => {
        state.loading = false;
        state.currentSimulation = action.payload;
        state.error = null;
      })
      .addCase(getSimulationResult.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 获取模拟历史
      .addCase(getSimulationHistory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getSimulationHistory.fulfilled, (state, action) => {
        state.loading = false;
        state.history = action.payload;
        state.error = null;
      })
      .addCase(getSimulationHistory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 删除模拟记录
      .addCase(deleteSimulation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteSimulation.fulfilled, (state, action) => {
        state.loading = false;
        state.history = state.history.filter(item => item.id !== action.payload);
        if (state.currentSimulation?.id === action.payload) {
          state.currentSimulation = null;
        }
        state.error = null;
      })
      .addCase(deleteSimulation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 上传图片
      .addCase(uploadImage.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(uploadImage.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(uploadImage.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      // 更新模拟状态
      .addCase(updateSimulationStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateSimulationStatus.fulfilled, (state, action) => {
        state.loading = false;
        if (state.currentSimulation?.id === action.payload.id) {
          state.currentSimulation = action.payload;
        }
        // 更新历史记录中的对应项
        const index = state.history.findIndex(item => item.id === action.payload.id);
        if (index !== -1) {
          state.history[index] = action.payload;
        }
        state.error = null;
      })
      .addCase(updateSimulationStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const {
  clearError,
  setCurrentSimulation,
  resetSimulation,
  updateSimulationParameters,
} = simulationSlice.actions;

export default simulationSlice.reducer;
