/**
 * 输入验证中间件模块
 * 提供API请求数据验证功能
 */

const { body, param, query, validationResult } = require('express-validator');

/**
 * 处理验证结果的中间件
 * 检查验证错误并返回格式化的错误响应
 * @param {Object} req - 请求对象
 * @param {Object} res - 响应对象
 * @param {Function} next - 下一个中间件函数
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg,
      value: error.value,
    }));

    return res.status(400).json({
      success: false,
      message: '输入数据验证失败',
      code: 'VALIDATION_ERROR',
      errors: formattedErrors,
    });
  }

  next();
};

/**
 * 用户注册验证规则
 */
const validateUserRegistration = [
  body('email')
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('密码长度至少为8位')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('密码必须包含至少一个小写字母、一个大写字母和一个数字'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('姓名长度必须在2-50个字符之间')
    .matches(/^[\u4e00-\u9fa5a-zA-Z\s]+$/)
    .withMessage('姓名只能包含中文、英文字母和空格'),
  handleValidationErrors,
];

/**
 * 用户登录验证规则
 */
const validateUserLogin = [
  body('email')
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('密码不能为空'),
  handleValidationErrors,
];

/**
 * OAuth登录验证规则
 */
const validateOAuthLogin = [
  body('provider')
    .isIn(['google', 'apple'])
    .withMessage('不支持的OAuth提供商'),
  body('token')
    .notEmpty()
    .withMessage('OAuth令牌不能为空'),
  body('email')
    .optional()
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('姓名长度不能超过50个字符'),
  handleValidationErrors,
];

/**
 * 密码重置请求验证规则
 */
const validatePasswordResetRequest = [
  body('email')
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  handleValidationErrors,
];

/**
 * 密码更新验证规则
 */
const validatePasswordUpdate = [
  body('currentPassword')
    .notEmpty()
    .withMessage('当前密码不能为空'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('新密码长度至少为8位')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('新密码必须包含至少一个小写字母、一个大写字母和一个数字'),
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('确认密码与新密码不匹配');
      }
      return true;
    }),
  handleValidationErrors,
];

/**
 * 刷新令牌验证规则
 */
const validateRefreshToken = [
  body('refreshToken')
    .notEmpty()
    .withMessage('刷新令牌不能为空'),
  handleValidationErrors,
];

/**
 * 邮箱验证验证规则
 */
const validateEmailVerification = [
  body('token')
    .notEmpty()
    .withMessage('验证令牌不能为空'),
  body('email')
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  handleValidationErrors,
];

/**
 * 重新发送验证邮件验证规则
 */
const validateResendVerification = [
  body('email')
    .isEmail()
    .withMessage('请提供有效的邮箱地址')
    .normalizeEmail(),
  handleValidationErrors,
];

/**
 * 验证用户资料更新
 */
const validateProfileUpdate = [
  body('full_name')
    .optional()
    .isLength({ min: 2, max: 50 })
    .withMessage('姓名长度必须在2-50个字符之间')
    .trim(),
  body('phone')
    .optional()
    .isMobilePhone('zh-CN')
    .withMessage('请提供有效的手机号码'),
  body('date_of_birth')
    .optional()
    .isISO8601()
    .withMessage('请提供有效的出生日期'),
  body('gender')
    .optional()
    .isIn(['male', 'female', 'other'])
    .withMessage('性别必须是male、female或other'),
  handleValidationErrors,
];

/**
 * 图像上传验证规则
 */
const validateImageUpload = [
  body('purpose')
    .isIn(['profile', 'simulation'])
    .withMessage('图像用途必须是 profile 或 simulation'),
  body('quality')
    .optional()
    .isIn(['standard', 'high', 'premium'])
    .withMessage('图像质量必须是 standard、high 或 premium'),
  handleValidationErrors,
];

/**
 * 多图像上传验证规则
 */
const validateMultipleImageUpload = [
  body('purpose')
    .isIn(['profile', 'simulation'])
    .withMessage('图像用途必须是 profile 或 simulation'),
  body('quality')
    .optional()
    .isIn(['standard', 'high', 'premium'])
    .withMessage('图像质量必须是 standard、high 或 premium'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('标签必须是数组'),
  body('tags.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 20 })
    .withMessage('每个标签长度必须在1-20个字符之间'),
  handleValidationErrors,
];

/**
 * 模拟创建验证规则
 */
const validateSimulationCreation = [
  body('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  body('parameters')
    .isObject()
    .withMessage('参数必须是对象'),
  body('parameters.noseHeight')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻梁高度必须在-1到1之间'),
  body('parameters.noseTipProjection')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻尖突出度必须在-1到1之间'),
  body('parameters.nostrilWidth')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻孔宽度必须在-1到1之间'),
  body('parameters.noseWidth')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻翼宽度必须在-1到1之间'),
  body('parameters.bridgeWidth')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻梁宽度必须在-1到1之间'),
  body('parameters.tipRotation')
    .optional()
    .isFloat({ min: -1, max: 1 })
    .withMessage('鼻尖旋转必须在-1到1之间'),
  body('quality')
    .optional()
    .isIn(['standard', 'high', 'premium'])
    .withMessage('质量级别必须是 standard、high 或 premium'),
  body('preset')
    .optional()
    .isIn(['natural', 'refined', 'elegant', 'dramatic'])
    .withMessage('预设类型必须是 natural、refined、elegant 或 dramatic'),
  handleValidationErrors,
];

/**
 * 分页查询验证规则
 */
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('每页数量必须是1-100之间的整数'),
  query('sortBy')
    .optional()
    .isIn(['created_at', 'updated_at', 'name', 'status'])
    .withMessage('排序字段无效'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('排序顺序必须是 asc 或 desc'),
  handleValidationErrors,
];

/**
 * UUID参数验证规则
 */
const validateUUIDParam = (paramName = 'id') => [
  param(paramName)
    .isUUID()
    .withMessage(`${paramName} 必须是有效的UUID`),
  handleValidationErrors,
];



/**
 * 订阅升级验证规则
 */
const validateSubscriptionUpgrade = [
  body('plan')
    .isIn(['basic', 'premium', 'pro'])
    .withMessage('订阅计划必须是 basic、premium 或 pro'),
  body('paymentMethod')
    .optional()
    .isIn(['credit_card', 'paypal', 'alipay', 'wechat'])
    .withMessage('支付方式无效'),
  handleValidationErrors,
];

/**
 * 通知偏好更新验证规则
 */
const validateNotificationPreferences = [
  body('email')
    .optional()
    .isBoolean()
    .withMessage('邮件通知偏好必须是布尔值'),
  body('push')
    .optional()
    .isBoolean()
    .withMessage('推送通知偏好必须是布尔值'),
  body('sms')
    .optional()
    .isBoolean()
    .withMessage('短信通知偏好必须是布尔值'),
  body('types')
    .optional()
    .isObject()
    .withMessage('通知类型偏好必须是对象'),
  handleValidationErrors,
];

/**
 * 批量操作验证规则
 */
const validateBatchOperation = [
  body('ids')
    .isArray({ min: 1, max: 100 })
    .withMessage('ID数组必须包含1-100个元素'),
  body('ids.*')
    .isUUID()
    .withMessage('所有ID必须是有效的UUID'),
  body('action')
    .isIn(['delete', 'cancel', 'retry'])
    .withMessage('操作类型必须是 delete、cancel 或 retry'),
  handleValidationErrors,
];

/**
 * 图像查询验证规则
 */
const validateImageQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('每页数量必须是1-50之间的整数'),
  query('type')
    .optional()
    .isIn(['profile', 'simulation', 'result'])
    .withMessage('图像类型无效'),
  handleValidationErrors,
];

/**
 * 公共图像查询验证规则
 */
const validatePublicImageQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('每页数量必须是1-20之间的整数'),
  query('category')
    .optional()
    .isString()
    .withMessage('分类必须是字符串'),
  handleValidationErrors,
];

/**
 * 图像ID验证规则
 */
const validateImageId = [
  param('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  handleValidationErrors,
];

/**
 * 图像下载验证规则
 */
const validateImageDownload = [
  param('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  query('quality')
    .optional()
    .isIn(['original', 'high', 'medium', 'low'])
    .withMessage('图像质量无效'),
  handleValidationErrors,
];

/**
 * 缩略图请求验证规则
 */
const validateThumbnailRequest = [
  param('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  query('size')
    .optional()
    .isIn(['small', 'medium', 'large'])
    .withMessage('缩略图尺寸无效'),
  handleValidationErrors,
];

/**
 * 图像更新验证规则
 */
const validateImageUpdate = [
  param('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  body('name')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('图像名称长度必须在1-100个字符之间'),
  body('description')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('描述长度不能超过500个字符'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('标签必须是数组'),
  handleValidationErrors,
];

/**
 * 批量删除验证规则
 */
const validateBatchDelete = [
  body('imageIds')
    .isArray({ min: 1, max: 50 })
    .withMessage('图像ID数组必须包含1-50个元素'),
  body('imageIds.*')
    .isUUID()
    .withMessage('所有图像ID必须是有效的UUID'),
  handleValidationErrors,
];

/**
 * 图像分享验证规则
 */
const validateImageShare = [
  param('imageId')
    .isUUID()
    .withMessage('图像ID必须是有效的UUID'),
  body('expiresIn')
    .optional()
    .isIn(['1h', '24h', '7d', '30d'])
    .withMessage('过期时间无效'),
  body('allowDownload')
    .optional()
    .isBoolean()
    .withMessage('下载权限必须是布尔值'),
  handleValidationErrors,
];

/**
 * 分享令牌验证规则
 */
const validateShareToken = [
  param('token')
    .isString()
    .isLength({ min: 32, max: 64 })
    .withMessage('分享令牌格式无效'),
  handleValidationErrors,
];

/**
 * 用户分享列表验证规则
 */
const validateUserShares = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('页码必须是大于0的整数'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('每页数量必须是1-50之间的整数'),
  handleValidationErrors,
];

/**
 * 分享ID验证规则
 */
const validateShareId = [
  param('shareId')
    .isUUID()
    .withMessage('分享ID必须是有效的UUID'),
  handleValidationErrors,
];

// 模拟相关验证规则
const validateCreateSimulation = [
  body('imageId').notEmpty().withMessage('图像ID不能为空'),
  body('simulationType').isIn(['nose_shape', 'nose_size', 'nose_bridge', 'nose_tip']).withMessage('无效的模拟类型'),
  body('parameters').optional().isObject().withMessage('参数必须是对象'),
  handleValidationErrors,
];

const validateSimulationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('status').optional().isIn(['pending', 'processing', 'completed', 'failed', 'cancelled']).withMessage('无效的状态'),
  query('type').optional().isIn(['nose_shape', 'nose_size', 'nose_bridge', 'nose_tip']).withMessage('无效的类型'),
  handleValidationErrors,
];

const validateSimulationId = [
  param('simulationId').isUUID().withMessage('无效的模拟ID'),
  handleValidationErrors,
];

const validateBatchDeleteSimulations = [
  body('simulationIds').isArray({ min: 1 }).withMessage('模拟ID数组不能为空'),
  body('simulationIds.*').isUUID().withMessage('无效的模拟ID'),
  handleValidationErrors,
];

const validateSimulationDownload = [
  param('simulationId').isUUID().withMessage('无效的模拟ID'),
  query('format').optional().isIn(['jpg', 'png', 'webp']).withMessage('无效的图像格式'),
  query('quality').optional().isInt({ min: 1, max: 100 }).withMessage('图像质量必须在1-100之间'),
  handleValidationErrors,
];

const validateSimulationType = [
  param('type').isIn(['nose_shape', 'nose_size', 'nose_bridge', 'nose_tip']).withMessage('无效的模拟类型'),
  handleValidationErrors,
];

const validateSimulationShare = [
  param('simulationId').isUUID().withMessage('无效的模拟ID'),
  body('expiresIn').optional().isIn(['1h', '24h', '7d', '30d']).withMessage('无效的过期时间'),
  body('allowDownload').optional().isBoolean().withMessage('下载权限必须是布尔值'),
  handleValidationErrors,
];

// 管理员相关验证规则
const validateAdminUserList = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('status').optional().isIn(['active', 'suspended', 'deleted']).withMessage('无效的状态'),
  handleValidationErrors,
];

const validateUserId = [
  param('userId').isUUID().withMessage('无效的用户ID'),
  handleValidationErrors,
];

const validateAdminUpdateUser = [
  body('email').optional().isEmail().withMessage('无效的邮箱格式'),
  body('status').optional().isIn(['active', 'suspended']).withMessage('无效的状态'),
  body('subscription_plan').optional().isIn(['free', 'premium', 'professional']).withMessage('无效的订阅计划'),
  handleValidationErrors,
];

const validateSuspendUser = [
  body('reason').notEmpty().withMessage('暂停原因不能为空'),
  body('duration').optional().isInt({ min: 1 }).withMessage('暂停时长必须是正整数'),
  handleValidationErrors,
];

const validateDeleteUser = [
  body('reason').notEmpty().withMessage('删除原因不能为空'),
  body('deleteData').optional().isBoolean().withMessage('删除数据标志必须是布尔值'),
  handleValidationErrors,
];

const validateAdminSimulationList = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('status').optional().isIn(['pending', 'processing', 'completed', 'failed', 'cancelled']).withMessage('无效的状态'),
  query('userId').optional().isUUID().withMessage('无效的用户ID'),
  handleValidationErrors,
];

const validateAdminImageList = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('userId').optional().isUUID().withMessage('无效的用户ID'),
  handleValidationErrors,
];

const validateAdminSubscriptionList = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('plan').optional().isIn(['free', 'premium', 'professional']).withMessage('无效的订阅计划'),
  handleValidationErrors,
];

const validateSubscriptionId = [
  param('subscriptionId').isUUID().withMessage('无效的订阅ID'),
  handleValidationErrors,
];

const validateAdminUpdateSubscription = [
  body('plan').optional().isIn(['free', 'premium', 'professional']).withMessage('无效的订阅计划'),
  body('status').optional().isIn(['active', 'cancelled', 'expired']).withMessage('无效的状态'),
  handleValidationErrors,
];

// 通知相关验证规则
const validateRegisterPushToken = [
  body('token').notEmpty().withMessage('推送令牌不能为空'),
  body('platform').isIn(['android', 'ios']).withMessage('无效的平台'),
  body('deviceId').notEmpty().withMessage('设备ID不能为空'),
  body('deviceInfo').optional().isObject().withMessage('设备信息必须是对象'),
  handleValidationErrors,
];

const validateUnregisterPushToken = [
  body('deviceId').notEmpty().withMessage('设备ID不能为空'),
  handleValidationErrors,
];

/**
 * 发送通知验证规则
 */
const validateSendNotification = [
  body('userIds').isArray({ min: 1 }).withMessage('用户ID数组不能为空'),
  body('userIds.*').isUUID().withMessage('无效的用户ID'),
  body('title').notEmpty().withMessage('通知标题不能为空'),
  body('body').notEmpty().withMessage('通知内容不能为空'),
  body('data').optional().isObject().withMessage('附加数据必须是对象'),
  body('imageUrl').optional().isURL().withMessage('图片URL格式无效'),
  body('actionUrl').optional().isURL().withMessage('操作URL格式无效'),
  handleValidationErrors,
];

/**
 * 发送类型化通知验证规则
 */
const validateSendTypedNotification = [
  body('userIds').isArray({ min: 1 }).withMessage('用户ID数组不能为空'),
  body('userIds.*').isUUID().withMessage('无效的用户ID'),
  body('type').isIn(['simulation_completed', 'simulation_failed', 'subscription_expired', 'payment_success']).withMessage('无效的通知类型'),
  body('data').optional().isObject().withMessage('附加数据必须是对象'),
  handleValidationErrors,
];

// 订阅相关验证规则
const validateCreateSubscription = [
  body('plan').isIn(['premium', 'professional']).withMessage('无效的订阅计划'),
  body('paymentMethodId').notEmpty().withMessage('支付方式ID不能为空'),
  handleValidationErrors,
];

const validateUpdateSubscriptionPlan = [
  body('plan').isIn(['free', 'premium', 'professional']).withMessage('无效的订阅计划'),
  handleValidationErrors,
];

const validateCancelSubscription = [
  body('reason').optional().isString().withMessage('取消原因必须是字符串'),
  body('cancelAtPeriodEnd').optional().isBoolean().withMessage('期末取消标志必须是布尔值'),
  handleValidationErrors,
];

const validateFeaturePermission = [
  body('feature').notEmpty().withMessage('功能名称不能为空'),
  handleValidationErrors,
];

const validateCreatePaymentIntent = [
  body('amount').isInt({ min: 1 }).withMessage('金额必须是正整数'),
  body('currency').optional().isIn(['usd', 'cny']).withMessage('无效的货币类型'),
  handleValidationErrors,
];

const validateConfirmPayment = [
  body('paymentIntentId').notEmpty().withMessage('支付意图ID不能为空'),
  handleValidationErrors,
];

const validateInvoiceId = [
  param('invoiceId').notEmpty().withMessage('发票ID不能为空'),
  handleValidationErrors,
];

// 其他验证规则
const validateAnalyticsQuery = [
  query('startDate').optional().isISO8601().withMessage('开始日期格式无效'),
  query('endDate').optional().isISO8601().withMessage('结束日期格式无效'),
  query('granularity').optional().isIn(['day', 'week', 'month']).withMessage('无效的粒度'),
  handleValidationErrors,
];

const validateUserAnalytics = validateAnalyticsQuery;
const validateSimulationAnalytics = validateAnalyticsQuery;
const validateRevenueAnalytics = validateAnalyticsQuery;

const validateLogQuery = [
  query('level').optional().isIn(['error', 'warn', 'info', 'debug']).withMessage('无效的日志级别'),
  query('startDate').optional().isISO8601().withMessage('开始日期格式无效'),
  query('endDate').optional().isISO8601().withMessage('结束日期格式无效'),
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('每页数量必须在1-1000之间'),
  handleValidationErrors,
];

const validateAdminLogQuery = validateLogQuery;
const validateErrorLogQuery = validateLogQuery;

const validateClearLogs = [
  body('olderThan').optional().isISO8601().withMessage('日期格式无效'),
  body('level').optional().isIn(['error', 'warn', 'info', 'debug']).withMessage('无效的日志级别'),
  handleValidationErrors,
];

const validateSystemSettings = [
  body('maxSimulationsPerUser').optional().isInt({ min: 1 }).withMessage('用户最大模拟数必须是正整数'),
  body('maxImageSize').optional().isInt({ min: 1 }).withMessage('最大图像大小必须是正整数'),
  body('allowedImageFormats').optional().isArray().withMessage('允许的图像格式必须是数组'),
  handleValidationErrors,
];

const validateAISettings = [
  body('openaiApiKey').optional().isString().withMessage('OpenAI API密钥必须是字符串'),
  body('geminiApiKey').optional().isString().withMessage('Gemini API密钥必须是字符串'),
  body('defaultModel').optional().isIn(['openai', 'gemini']).withMessage('无效的默认模型'),
  handleValidationErrors,
];

const validateStorageSettings = [
  body('maxStoragePerUser').optional().isInt({ min: 1 }).withMessage('用户最大存储空间必须是正整数'),
  body('cleanupOlderThan').optional().isInt({ min: 1 }).withMessage('清理时间必须是正整数'),
  handleValidationErrors,
];

const validateMaintenanceMode = [
  body('enabled').isBoolean().withMessage('维护模式状态必须是布尔值'),
  body('message').optional().isString().withMessage('维护消息必须是字符串'),
  handleValidationErrors,
];

const validateCreateBackup = [
  body('includeImages').optional().isBoolean().withMessage('包含图像标志必须是布尔值'),
  body('description').optional().isString().withMessage('备份描述必须是字符串'),
  handleValidationErrors,
];

const validateBackupList = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  handleValidationErrors,
];

const validateBackupId = [
  param('backupId').isUUID().withMessage('无效的备份ID'),
  handleValidationErrors,
];

const validateRestoreBackup = [
  body('confirmRestore').isBoolean().withMessage('确认恢复标志必须是布尔值'),
  handleValidationErrors,
];

const validateClearCache = [
  body('cacheType').optional().isIn(['all', 'images', 'simulations', 'users']).withMessage('无效的缓存类型'),
  handleValidationErrors,
];

const validateTestNotification = [
  body('userId').isUUID().withMessage('无效的用户ID'),
  body('message').optional().isString().withMessage('测试消息必须是字符串'),
  handleValidationErrors,
];

const validateTestEmail = [
  body('email').isEmail().withMessage('无效的邮箱格式'),
  body('subject').optional().isString().withMessage('邮件主题必须是字符串'),
  handleValidationErrors,
];

const validateTestAI = [
  body('model').isIn(['openai', 'gemini']).withMessage('无效的AI模型'),
  body('prompt').optional().isString().withMessage('提示词必须是字符串'),
  handleValidationErrors,
];

const validateExportUsers = [
  query('format').optional().isIn(['csv', 'json']).withMessage('无效的导出格式'),
  query('startDate').optional().isISO8601().withMessage('开始日期格式无效'),
  query('endDate').optional().isISO8601().withMessage('结束日期格式无效'),
  handleValidationErrors,
];

const validateExportSimulations = validateExportUsers;
const validateExportAnalytics = validateExportUsers;

const validateDailyReport = [
  query('date').optional().isISO8601().withMessage('日期格式无效'),
  handleValidationErrors,
];

const validateWeeklyReport = [
  query('week').optional().isInt({ min: 1, max: 53 }).withMessage('周数必须在1-53之间'),
  query('year').optional().isInt({ min: 2020 }).withMessage('年份必须大于等于2020'),
  handleValidationErrors,
];

const validateMonthlyReport = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('月份必须在1-12之间'),
  query('year').optional().isInt({ min: 2020 }).withMessage('年份必须大于等于2020'),
  handleValidationErrors,
];

const validateGenerateReport = [
  body('type').isIn(['daily', 'weekly', 'monthly']).withMessage('无效的报告类型'),
  body('date').optional().isISO8601().withMessage('日期格式无效'),
  body('email').optional().isEmail().withMessage('无效的邮箱格式'),
  handleValidationErrors,
];

const validateNotificationHistory = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('type').optional().isString().withMessage('通知类型必须是字符串'),
  handleValidationErrors,
];

const validateUpdateNotificationSettings = [
  body('pushEnabled').optional().isBoolean().withMessage('推送开关必须是布尔值'),
  body('emailEnabled').optional().isBoolean().withMessage('邮件开关必须是布尔值'),
  body('types').optional().isArray().withMessage('通知类型必须是数组'),
  handleValidationErrors,
];

const validateBroadcastNotification = [
  body('title').notEmpty().withMessage('通知标题不能为空'),
  body('body').notEmpty().withMessage('通知内容不能为空'),
  body('targetUsers').optional().isArray().withMessage('目标用户必须是数组'),
  body('scheduledAt').optional().isISO8601().withMessage('计划时间格式无效'),
  handleValidationErrors,
];

const validateBroadcastHistory = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  handleValidationErrors,
];

const validateScheduledNotifications = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('status').optional().isIn(['pending', 'sent', 'failed']).withMessage('无效的状态'),
  handleValidationErrors,
];

const validateScheduledNotificationId = [
  param('notificationId').isUUID().withMessage('无效的通知ID'),
  handleValidationErrors,
];

const validateMarkNotificationRead = [
  body('notificationIds').isArray({ min: 1 }).withMessage('通知ID数组不能为空'),
  body('notificationIds.*').isUUID().withMessage('无效的通知ID'),
  handleValidationErrors,
];

const validateSubscriptionHistory = [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须是正整数'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  handleValidationErrors,
];

const validateBillingHistory = validateSubscriptionHistory;

// 强制模块重新加载
const moduleExports = {
  handleValidationErrors,
  validateUserRegistration,
  validateUserLogin,
  validateOAuthLogin,
  validatePasswordResetRequest,
  validatePasswordUpdate,
  validateRefreshToken,
  validateImageUpload,
  validateMultipleImageUpload,
  validateSimulationCreation,
  validateEmailVerification,
  validateResendVerification,
  validateProfileUpdate,
  validatePagination,
  validateUUIDParam,
  validateSubscriptionUpgrade,
  validateNotificationPreferences,
  validateBatchOperation,
  validateImageQuery,
  validatePublicImageQuery,
  validateImageId,
  validateImageDownload,
  validateThumbnailRequest,
  validateImageUpdate,
  validateBatchDelete,
  validateImageShare,
  validateShareToken,
  validateUserShares,
  validateShareId,
  validateCreateSimulation,
  validateSimulationQuery,
  validateSimulationId,
  validateBatchDeleteSimulations,
  validateSimulationDownload,
  validateSimulationType,
  validateSimulationShare,
  // 管理员相关验证
  validateAdminUserList,
  validateUserId,
  validateAdminUpdateUser,
  validateSuspendUser,
  validateDeleteUser,
  validateAdminSimulationList,
  validateAdminImageList,
  validateAdminSubscriptionList,
  validateSubscriptionId,
  validateAdminUpdateSubscription,
  validateAnalyticsQuery,
  validateUserAnalytics,
  validateSimulationAnalytics,
  validateRevenueAnalytics,
  validateLogQuery,
  validateAdminLogQuery,
  validateErrorLogQuery,
  validateClearLogs,
  validateSystemSettings,
  validateAISettings,
  validateStorageSettings,
  validateMaintenanceMode,
  validateCreateBackup,
  validateBackupList,
  validateBackupId,
  validateRestoreBackup,
  validateClearCache,
  validateTestNotification,
  validateTestEmail,
  validateTestAI,
  validateExportUsers,
  validateExportSimulations,
  validateExportAnalytics,
  validateDailyReport,
  validateWeeklyReport,
  validateMonthlyReport,
  validateGenerateReport,
  // 通知相关验证
  validateRegisterPushToken,
  validateUnregisterPushToken,
  validateSendNotification,
  validateSendTypedNotification,
  validateNotificationHistory,
  validateUpdateNotificationSettings,
  validateBroadcastNotification,
  validateBroadcastHistory,
  validateScheduledNotifications,
  validateScheduledNotificationId,
  validateMarkNotificationRead,
  // 订阅相关验证
  validateCreateSubscription,
  validateUpdateSubscriptionPlan,
  validateCancelSubscription,
  validateFeaturePermission,
  validateCreatePaymentIntent,
  validateConfirmPayment,
  validateInvoiceId,
  validateSubscriptionHistory,
  validateBillingHistory,
};

module.exports = moduleExports;
