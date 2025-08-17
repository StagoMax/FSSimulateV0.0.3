/**
 * 文件上传中间件
 */

const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const { AppError } = require('./errorHandler');

/**
 * 生成唯一文件名
 */
const generateFileName = (originalname) => {
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString('hex');
  const extension = path.extname(originalname);
  return `${timestamp}-${randomString}${extension}`;
};

/**
 * 文件过滤器
 */
const fileFilter = (req, file, cb) => {
  // 允许的文件类型
  const allowedTypes = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };

  if (allowedTypes[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new AppError(
      '不支持的文件类型。请上传 JPEG、PNG 或 WebP 格式的图片',
      400,
      'INVALID_FILE_TYPE',
    ), false);
  }
};

/**
 * 内存存储配置（推荐用于云存储）
 */
const memoryStorage = multer.memoryStorage();

/**
 * 磁盘存储配置（用于本地存储）
 */
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = process.env.UPLOAD_PATH || 'uploads';
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const fileName = generateFileName(file.originalname);
    cb(null, fileName);
  },
});

/**
 * 基础上传配置
 */
const createUploadConfig = (storage, options = {}) => {
  const defaultOptions = {
    storage,
    fileFilter,
    limits: {
      fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
      files: 1, // 单次最多上传文件数
    },
  };

  return multer({ ...defaultOptions, ...options });
};

/**
 * 单文件上传中间件（内存存储）
 */
const uploadSingle = createUploadConfig(memoryStorage).single('image');

/**
 * 多文件上传中间件（内存存储）
 */
const uploadMultiple = createUploadConfig(memoryStorage, {
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
    files: 5, // 最多5个文件
  },
}).array('images', 5);

/**
 * 单文件上传中间件（磁盘存储）
 */
const uploadSingleToDisk = createUploadConfig(diskStorage).single('image');

/**
 * 多文件上传中间件（磁盘存储）
 */
const uploadMultipleToDisk = createUploadConfig(diskStorage, {
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
    files: 5,
  },
}).array('images', 5);

/**
 * 头像上传中间件
 */
const uploadAvatar = createUploadConfig(memoryStorage, {
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 1,
  },
}).single('avatar');

/**
 * 处理上传错误的中间件
 */
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    let message = '文件上传失败';
    let code = 'UPLOAD_ERROR';

    switch (err.code) {
      case 'LIMIT_FILE_SIZE':
        message = `文件大小不能超过 ${(parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024) / (1024 * 1024)}MB`;
        code = 'FILE_TOO_LARGE';
        break;
      case 'LIMIT_FILE_COUNT':
        message = '上传文件数量超过限制';
        code = 'TOO_MANY_FILES';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = '意外的文件字段';
        code = 'UNEXPECTED_FILE';
        break;
      case 'LIMIT_PART_COUNT':
        message = '表单部分数量超过限制';
        code = 'TOO_MANY_PARTS';
        break;
      case 'LIMIT_FIELD_KEY':
        message = '字段名称过长';
        code = 'FIELD_NAME_TOO_LONG';
        break;
      case 'LIMIT_FIELD_VALUE':
        message = '字段值过长';
        code = 'FIELD_VALUE_TOO_LONG';
        break;
      case 'LIMIT_FIELD_COUNT':
        message = '字段数量超过限制';
        code = 'TOO_MANY_FIELDS';
        break;
      default:
        message = err.message || '文件上传失败';
    }

    return next(new AppError(message, 400, code));
  }

  // 其他错误直接传递
  next(err);
};

/**
 * 文件验证中间件
 */
const validateUploadedFile = (req, res, next) => {
  if (!req.file && !req.files) {
    return next(new AppError('请选择要上传的文件', 400, 'NO_FILE_UPLOADED'));
  }

  const files = req.files || [req.file];

  for (const file of files) {
    // 验证文件是否为图片
    if (!file.mimetype.startsWith('image/')) {
      return next(new AppError(
        '只能上传图片文件',
        400,
        'INVALID_FILE_TYPE',
      ));
    }

    // 验证文件大小
    const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return next(new AppError(
        `文件大小不能超过 ${maxSize / (1024 * 1024)}MB`,
        400,
        'FILE_TOO_LARGE',
      ));
    }

    // 验证文件内容（基础检查）
    if (file.buffer) {
      // 检查文件头部字节以验证文件类型
      const fileSignatures = {
        'image/jpeg': [0xFF, 0xD8, 0xFF],
        'image/png': [0x89, 0x50, 0x4E, 0x47],
        'image/webp': [0x52, 0x49, 0x46, 0x46],
      };

      const signature = fileSignatures[file.mimetype];
      if (signature) {
        const fileHeader = Array.from(file.buffer.slice(0, signature.length));
        const isValidSignature = signature.every((byte, index) =>
          fileHeader[index] === byte,
        );

        if (!isValidSignature) {
          return next(new AppError(
            '文件内容与文件类型不匹配',
            400,
            'INVALID_FILE_CONTENT',
          ));
        }
      }
    }
  }

  next();
};

/**
 * 创建带错误处理的上传中间件
 */
const createUploadMiddleware = (uploadHandler) => {
  return (req, res, next) => {
    uploadHandler(req, res, (err) => {
      if (err) {
        return handleUploadError(err, req, res, next);
      }
      validateUploadedFile(req, res, next);
    });
  };
};

/**
 * 图片上传中间件（推荐使用）
 */
const uploadImage = createUploadMiddleware(uploadSingle);

/**
 * 多图片上传中间件
 */
const uploadImages = createUploadMiddleware(uploadMultiple);

/**
 * 头像上传中间件
 */
const uploadUserAvatar = createUploadMiddleware(uploadAvatar);

/**
 * 获取文件信息的辅助函数
 */
const getFileInfo = (file) => {
  return {
    originalName: file.originalname,
    fileName: file.filename || generateFileName(file.originalname),
    mimeType: file.mimetype,
    size: file.size,
    buffer: file.buffer,
    path: file.path,
  };
};

/**
 * 清理上传的文件（用于错误处理）
 */
const cleanupUploadedFiles = (files) => {
  if (!files) return;

  const fs = require('fs').promises;
  const filesToClean = Array.isArray(files) ? files : [files];

  filesToClean.forEach(async (file) => {
    if (file.path) {
      try {
        await fs.unlink(file.path);
      } catch (error) {
        console.error('清理文件失败:', error);
      }
    }
  });
};

module.exports = {
  // 主要上传中间件
  uploadImage,
  uploadImages,
  uploadUserAvatar,

  // 原始multer实例
  uploadSingle,
  uploadMultiple,
  uploadSingleToDisk,
  uploadMultipleToDisk,
  uploadAvatar,

  // 错误处理
  handleUploadError,
  validateUploadedFile,

  // 工具函数
  getFileInfo,
  generateFileName,
  cleanupUploadedFiles,

  // 创建自定义上传中间件
  createUploadConfig,
  createUploadMiddleware,
};
