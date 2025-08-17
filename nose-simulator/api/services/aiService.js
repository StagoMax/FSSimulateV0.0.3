/**
 * AI图像生成服务
 * 集成OpenAI DALL-E 3和Gemini Pro Vision进行鼻整形模拟
 */

const OpenAI = require('openai');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const axios = require('axios');

/**
 * AI服务类
 */
class AIService {
  constructor() {
    // 初始化OpenAI客户端（如果API密钥存在）
    this.openai = process.env.OPENAI_API_KEY ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    }) : null;

    // 初始化Gemini客户端（如果API密钥存在）
    this.gemini = process.env.GOOGLE_API_KEY ? new GoogleGenerativeAI(process.env.GOOGLE_API_KEY) : null;

    // 初始化Supabase客户端
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    );

    // 模拟类型配置
    this.simulationTypes = {
      'nose_reduction': {
        name: '鼻翼缩小',
        description: '缩小鼻翼宽度，使鼻子看起来更精致',
        defaultPrompt: 'Reduce the width of the nose wings, make the nose look more refined and delicate',
        estimatedTime: 30000, // 30秒
        provider: 'openai',
      },
      'nose_bridge': {
        name: '鼻梁调整',
        description: '调整鼻梁高度和形状',
        defaultPrompt: 'Adjust the nose bridge height and shape for a more balanced facial profile',
        estimatedTime: 35000, // 35秒
        provider: 'openai',
      },
      'nose_tip': {
        name: '鼻尖塑形',
        description: '调整鼻尖形状和角度',
        defaultPrompt: 'Reshape the nose tip for a more refined and proportional appearance',
        estimatedTime: 30000, // 30秒
        provider: 'openai',
      },
      'comprehensive': {
        name: '综合整形',
        description: '全面优化鼻部形状',
        defaultPrompt: 'Comprehensive nose reshaping for optimal facial harmony and proportion',
        estimatedTime: 45000, // 45秒
        provider: 'gemini',
      },
    };

    // 图像质量配置
    this.imageConfig = {
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 90,
      format: 'jpeg',
    };
  }

  /**
   * 创建鼻整形模拟
   * @param {string} userId - 用户ID
   * @param {string} imageId - 原始图像ID
   * @param {string} simulationType - 模拟类型
   * @param {Object} parameters - 模拟参数
   * @returns {Promise<Object>} 模拟结果
   */
  async createSimulation(userId, imageId, simulationType, parameters = {}) {
    try {
      // 验证模拟类型
      if (!this.simulationTypes[simulationType]) {
        throw new Error('无效的模拟类型');
      }

      const config = this.simulationTypes[simulationType];

      // 获取原始图像信息
      const { data: imageData, error: imageError } = await this.supabase
        .from('images')
        .select('*')
        .eq('id', imageId)
        .eq('user_id', userId)
        .single();

      if (imageError || !imageData) {
        throw new Error('图像不存在或无权限访问');
      }

      // 创建模拟记录
      const simulationId = crypto.randomUUID();
      const { data: simulation, error: simulationError } = await this.supabase
        .from('simulations')
        .insert({
          id: simulationId,
          user_id: userId,
          image_id: imageId,
          type: simulationType,
          status: 'processing',
          parameters,
          estimated_completion_time: new Date(Date.now() + config.estimatedTime).toISOString(),
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (simulationError) {
        console.error('创建模拟记录错误:', simulationError);
        throw new Error('创建模拟记录失败');
      }

      // 异步处理模拟
      this.processSimulation(simulationId, imageData, config, parameters)
        .catch(error => {
          console.error('处理模拟错误:', error);
          this.updateSimulationStatus(simulationId, 'failed', error.message);
        });

      return {
        success: true,
        data: simulation,
      };
    } catch (error) {
      console.error('创建模拟错误:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * 处理模拟任务
   * @param {string} simulationId - 模拟ID
   * @param {Object} imageData - 图像数据
   * @param {Object} config - 模拟配置
   * @param {Object} parameters - 模拟参数
   */
  async processSimulation(simulationId, imageData, config, parameters) {
    try {
      // 更新状态为处理中
      await this.updateSimulationStatus(simulationId, 'processing');

      // 下载原始图像
      const imageBuffer = await this.downloadImage(imageData.file_path);

      // 预处理图像
      const processedImage = await this.preprocessImage(imageBuffer);

      // 根据提供商选择AI服务
      let resultImageUrl;
      if (config.provider === 'openai') {
        resultImageUrl = await this.generateWithOpenAI(processedImage, config, parameters);
      } else if (config.provider === 'gemini') {
        resultImageUrl = await this.generateWithGemini(processedImage, config, parameters);
      } else {
        throw new Error('不支持的AI提供商');
      }

      // 保存结果图像
      const resultImagePath = await this.saveResultImage(simulationId, resultImageUrl);

      // 更新模拟状态为完成
      await this.updateSimulationStatus(simulationId, 'completed', null, resultImagePath);

      // 发送完成通知
      await this.sendCompletionNotification(simulationId);

    } catch (error) {
      console.error('处理模拟错误:', error);
      await this.updateSimulationStatus(simulationId, 'failed', error.message);
    }
  }

  /**
   * 生成鼻部整形模拟图像
   * @param {Buffer} imageBuffer - 图像缓冲区
   * @param {string} simulationType - 模拟类型
   * @param {string} quality - 图像质量
   * @returns {Promise<string>} 生成的图像URL
   */
  async generateNoseSimulation(imageBuffer, simulationType, quality = 'standard') {
    try {
      // 检查AI服务是否可用
      if (!this.openai && !this.gemini) {
        throw new Error('AI服务未配置：请设置OPENAI_API_KEY或GOOGLE_API_KEY环境变量');
      }

      // 验证输入参数
      if (!imageBuffer || !simulationType) {
        throw new Error('缺少必要的参数：图像数据或模拟类型');
      }

      // 验证模拟类型
      if (!this.simulationTypes[simulationType]) {
        throw new Error(`不支持的模拟类型：${simulationType}`);
      }

      const config = this.simulationTypes[simulationType];

      // 根据提供商选择AI服务
      if (config.provider === 'openai' && this.openai) {
        return await this.generateWithOpenAI(imageBuffer, config, {});
      } else if (config.provider === 'gemini' && this.gemini) {
        return await this.generateWithGemini(imageBuffer, config, {});
      } else {
        throw new Error('所需的AI服务提供商不可用');
      }
    } catch (error) {
      console.error('生成鼻部模拟错误:', error);
      throw error;
    }
  }

  /**
   * 使用OpenAI DALL-E 3生成图像
   * @param {Buffer} imageBuffer - 图像缓冲区
   * @param {Object} config - 配置
   * @param {Object} parameters - 参数
   * @returns {Promise<string>} 生成的图像URL
   */
  async generateWithOpenAI(imageBuffer, config, parameters) {
    try {
      // 检查OpenAI客户端是否可用
      if (!this.openai) {
        throw new Error('OpenAI服务未配置：请设置OPENAI_API_KEY环境变量');
      }

      // 构建提示词
      const prompt = this.buildPrompt(config, parameters);

      // 将图像转换为base64
      const base64Image = imageBuffer.toString('base64');

      // 使用DALL-E 3进行图像编辑
      const response = await this.openai.images.edit({
        image: imageBuffer,
        prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'url',
      });

      if (!response.data || response.data.length === 0) {
        throw new Error('OpenAI未返回生成的图像');
      }

      return response.data[0].url;
    } catch (error) {
      console.error('OpenAI生成错误:', error);
      throw new Error(`OpenAI生成失败: ${error.message}`);
    }
  }

  /**
   * 使用Gemini Pro Vision生成图像
   * @param {Buffer} imageBuffer - 图像缓冲区
   * @param {Object} config - 配置
   * @param {Object} parameters - 参数
   * @returns {Promise<string>} 生成的图像URL
   */
  async generateWithGemini(imageBuffer, config, parameters) {
    try {
      // 检查Gemini客户端是否可用
      if (!this.gemini) {
        throw new Error('Gemini服务未配置：请设置GOOGLE_API_KEY环境变量');
      }

      // 获取Gemini模型
      const model = this.gemini.getGenerativeModel({ model: 'gemini-pro-vision' });

      // 构建提示词
      const prompt = this.buildPrompt(config, parameters);

      // 准备图像数据
      const imagePart = {
        inlineData: {
          data: imageBuffer.toString('base64'),
          mimeType: 'image/jpeg',
        },
      };

      // 生成内容
      const result = await model.generateContent([
        `${prompt} Please provide detailed analysis and suggestions for nose reshaping.`,
        imagePart,
      ]);

      const response = await result.response;
      const analysis = response.text();

      // 注意：Gemini Pro Vision主要用于分析，不能直接生成图像
      // 这里我们使用分析结果来改进OpenAI的提示词
      const enhancedPrompt = `${config.defaultPrompt}. Based on facial analysis: ${analysis}`;

      // 使用增强的提示词调用OpenAI
      const openaiResponse = await this.openai.images.edit({
        image: imageBuffer,
        prompt: enhancedPrompt,
        n: 1,
        size: '1024x1024',
        response_format: 'url',
      });

      if (!openaiResponse.data || openaiResponse.data.length === 0) {
        throw new Error('生成图像失败');
      }

      return openaiResponse.data[0].url;
    } catch (error) {
      console.error('Gemini生成错误:', error);
      throw new Error(`Gemini生成失败: ${error.message}`);
    }
  }

  /**
   * 构建AI提示词
   * @param {Object} config - 配置
   * @param {Object} parameters - 参数
   * @returns {string} 提示词
   */
  buildPrompt(config, parameters) {
    let prompt = config.defaultPrompt;

    // 根据参数调整提示词
    if (parameters.intensity) {
      const intensityMap = {
        'subtle': 'with subtle and natural changes',
        'moderate': 'with moderate adjustments',
        'dramatic': 'with significant transformation',
      };
      prompt += ` ${intensityMap[parameters.intensity] || intensityMap.moderate}`;
    }

    if (parameters.style) {
      const styleMap = {
        'natural': 'maintaining a natural appearance',
        'refined': 'creating a more refined look',
        'elegant': 'achieving an elegant aesthetic',
      };
      prompt += ` ${styleMap[parameters.style] || styleMap.natural}`;
    }

    // 添加通用约束
    prompt += '. Maintain facial harmony and realistic proportions. Ensure the result looks natural and professionally done.';

    return prompt;
  }

  /**
   * 预处理图像
   * @param {Buffer} imageBuffer - 原始图像缓冲区
   * @returns {Promise<Buffer>} 处理后的图像缓冲区
   */
  async preprocessImage(imageBuffer) {
    try {
      // 使用sharp进行图像预处理
      const processedBuffer = await sharp(imageBuffer)
        .resize(this.imageConfig.maxWidth, this.imageConfig.maxHeight, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality: this.imageConfig.quality })
        .toBuffer();

      return processedBuffer;
    } catch (error) {
      console.error('图像预处理错误:', error);
      throw new Error('图像预处理失败');
    }
  }

  /**
   * 下载图像
   * @param {string} filePath - 文件路径
   * @returns {Promise<Buffer>} 图像缓冲区
   */
  async downloadImage(filePath) {
    try {
      // 从Supabase存储下载图像
      const { data, error } = await this.supabase.storage
        .from('images')
        .download(filePath);

      if (error) {
        throw new Error(`下载图像失败: ${error.message}`);
      }

      // 将Blob转换为Buffer
      const arrayBuffer = await data.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      console.error('下载图像错误:', error);
      throw error;
    }
  }

  /**
   * 保存结果图像
   * @param {string} simulationId - 模拟ID
   * @param {string} imageUrl - 图像URL
   * @returns {Promise<string>} 保存的文件路径
   */
  async saveResultImage(simulationId, imageUrl) {
    try {
      // 下载生成的图像
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
      });

      const imageBuffer = Buffer.from(response.data);

      // 生成文件路径
      const fileName = `simulation_${simulationId}_${Date.now()}.jpg`;
      const filePath = `simulations/${fileName}`;

      // 上传到Supabase存储
      const { data, error } = await this.supabase.storage
        .from('images')
        .upload(filePath, imageBuffer, {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (error) {
        throw new Error(`保存图像失败: ${error.message}`);
      }

      return filePath;
    } catch (error) {
      console.error('保存结果图像错误:', error);
      throw error;
    }
  }

  /**
   * 更新模拟状态
   * @param {string} simulationId - 模拟ID
   * @param {string} status - 状态
   * @param {string} errorMessage - 错误消息
   * @param {string} resultImagePath - 结果图像路径
   */
  async updateSimulationStatus(simulationId, status, errorMessage = null, resultImagePath = null) {
    try {
      const updateData = {
        status,
        updated_at: new Date().toISOString(),
      };

      if (status === 'completed') {
        updateData.completed_at = new Date().toISOString();
        updateData.result_image_path = resultImagePath;
      }

      if (status === 'failed' && errorMessage) {
        updateData.error_message = errorMessage;
      }

      const { error } = await this.supabase
        .from('simulations')
        .update(updateData)
        .eq('id', simulationId);

      if (error) {
        console.error('更新模拟状态错误:', error);
      }
    } catch (error) {
      console.error('更新模拟状态错误:', error);
    }
  }

  /**
   * 发送完成通知
   * @param {string} simulationId - 模拟ID
   */
  async sendCompletionNotification(simulationId) {
    try {
      // 获取模拟信息
      const { data: simulation } = await this.supabase
        .from('simulations')
        .select('*, users(email, name)')
        .eq('id', simulationId)
        .single();

      if (!simulation) {
        return;
      }

      // 发送邮件通知
      const emailService = require('./emailService');
      await emailService.sendSimulationCompletedEmail(
        simulation.users.email,
        simulation.users.name,
        {
          simulationId,
          type: simulation.type,
          completedAt: simulation.completed_at,
        },
      );

      // 发送推送通知
      const notificationService = require('./notificationService');
      await notificationService.sendTypedNotification(
        simulation.user_id,
        'simulation_completed',
        {
          simulationId,
          type: simulation.type,
        },
      );
    } catch (error) {
      console.error('发送完成通知错误:', error);
    }
  }

  /**
   * 获取模拟进度
   * @param {string} simulationId - 模拟ID
   * @returns {Promise<Object>} 进度信息
   */
  async getSimulationProgress(simulationId) {
    try {
      const { data: simulation, error } = await this.supabase
        .from('simulations')
        .select('*')
        .eq('id', simulationId)
        .single();

      if (error || !simulation) {
        throw new Error('模拟不存在');
      }

      const now = new Date();
      const createdAt = new Date(simulation.created_at);
      const estimatedCompletion = new Date(simulation.estimated_completion_time);

      const elapsed = now - createdAt;
      const total = estimatedCompletion - createdAt;
      const progress = Math.min(Math.round((elapsed / total) * 100), 95); // 最大95%，完成时才100%

      const remainingTime = Math.max(0, estimatedCompletion - now);

      return {
        success: true,
        data: {
          simulationId,
          status: simulation.status,
          progress: simulation.status === 'completed' ? 100 : progress,
          estimatedRemainingTime: simulation.status === 'completed' ? 0 : remainingTime,
          createdAt: simulation.created_at,
          estimatedCompletionTime: simulation.estimated_completion_time,
          completedAt: simulation.completed_at,
        },
      };
    } catch (error) {
      console.error('获取模拟进度错误:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * 取消模拟
   * @param {string} simulationId - 模拟ID
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 取消结果
   */
  async cancelSimulation(simulationId, userId) {
    try {
      // 检查模拟是否存在且属于用户
      const { data: simulation, error } = await this.supabase
        .from('simulations')
        .select('*')
        .eq('id', simulationId)
        .eq('user_id', userId)
        .single();

      if (error || !simulation) {
        throw new Error('模拟不存在或无权限访问');
      }

      // 检查是否可以取消
      if (simulation.status === 'completed') {
        throw new Error('已完成的模拟无法取消');
      }

      if (simulation.status === 'cancelled') {
        throw new Error('模拟已被取消');
      }

      // 更新状态为已取消
      const { error: updateError } = await this.supabase
        .from('simulations')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', simulationId);

      if (updateError) {
        throw new Error('取消模拟失败');
      }

      return {
        success: true,
        message: '模拟已取消',
      };
    } catch (error) {
      console.error('取消模拟错误:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * 重试失败的模拟
   * @param {string} simulationId - 模拟ID
   * @param {string} userId - 用户ID
   * @returns {Promise<Object>} 重试结果
   */
  async retrySimulation(simulationId, userId) {
    try {
      // 获取原始模拟信息
      const { data: simulation, error } = await this.supabase
        .from('simulations')
        .select('*, images(*)')
        .eq('id', simulationId)
        .eq('user_id', userId)
        .single();

      if (error || !simulation) {
        throw new Error('模拟不存在或无权限访问');
      }

      // 检查是否可以重试
      if (simulation.status !== 'failed') {
        throw new Error('只能重试失败的模拟');
      }

      // 重置模拟状态
      const config = this.simulationTypes[simulation.type];
      const { error: updateError } = await this.supabase
        .from('simulations')
        .update({
          status: 'processing',
          error_message: null,
          estimated_completion_time: new Date(Date.now() + config.estimatedTime).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', simulationId);

      if (updateError) {
        throw new Error('重置模拟状态失败');
      }

      // 异步重新处理
      this.processSimulation(simulationId, simulation.images, config, simulation.parameters)
        .catch(error => {
          console.error('重试模拟错误:', error);
          this.updateSimulationStatus(simulationId, 'failed', error.message);
        });

      return {
        success: true,
        message: '模拟重试已开始',
      };
    } catch (error) {
      console.error('重试模拟错误:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  }

  /**
   * 获取支持的模拟类型
   * @returns {Array} 模拟类型列表
   */
  getSimulationTypes() {
    return Object.entries(this.simulationTypes).map(([key, config]) => ({
      id: key,
      name: config.name,
      description: config.description,
      estimatedTime: config.estimatedTime,
      provider: config.provider,
    }));
  }

  /**
   * 获取服务状态
   * @returns {Promise<Object>} 服务状态
   */
  async getServiceStatus() {
    const status = {
      openai: {
        available: !!process.env.OPENAI_API_KEY,
        configured: !!this.openai,
      },
      gemini: {
        available: !!process.env.GOOGLE_API_KEY,
        configured: !!this.gemini,
      },
      supabase: {
        available: !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY,
        configured: !!this.supabase,
      },
      supportedTypes: this.getSimulationTypes(),
    };

    return status;
  }

  /**
   * 测试AI服务连接
   * @returns {Promise<Object>} 测试结果
   */
  async testAIServices() {
    const results = {
      openai: { success: false, message: '' },
      gemini: { success: false, message: '' },
    };

    // 测试OpenAI
    try {
      if (process.env.OPENAI_API_KEY) {
        const response = await this.openai.models.list();
        results.openai.success = true;
        results.openai.message = `连接成功，可用模型数量: ${response.data.length}`;
      } else {
        results.openai.message = 'API密钥未配置';
      }
    } catch (error) {
      results.openai.message = `连接失败: ${error.message}`;
    }

    // 测试Gemini
    try {
      if (process.env.GOOGLE_API_KEY) {
        const model = this.gemini.getGenerativeModel({ model: 'gemini-pro' });
        const result = await model.generateContent('Hello');
        results.gemini.success = true;
        results.gemini.message = '连接成功';
      } else {
        results.gemini.message = 'API密钥未配置';
      }
    } catch (error) {
      results.gemini.message = `连接失败: ${error.message}`;
    }

    return results;
  }
}

module.exports = new AIService();
