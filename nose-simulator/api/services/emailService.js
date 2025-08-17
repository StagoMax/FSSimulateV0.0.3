/**
 * 邮件服务模块
 * 处理邮件发送和模板管理功能
 */

const nodemailer = require('nodemailer');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');
const handlebars = require('handlebars');

// 初始化Supabase客户端
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

/**
 * 邮件服务类
 * 管理邮件发送、模板和配置
 */
class EmailService {
  constructor() {
    this.transporter = null;
    this.templates = new Map();
    this.isInitialized = false;

    this.emailTypes = {
      welcome: '欢迎邮件',
      verification: '邮箱验证',
      password_reset: '密码重置',
      simulation_completed: '模拟完成',
      subscription_confirmation: '订阅确认',
      subscription_expiry: '订阅到期提醒',
      payment_receipt: '支付收据',
      account_update: '账户更新',
      promotional: '推广邮件',
    };

    this.initializeTransporter();
    this.loadEmailTemplates();
  }

  /**
   * 初始化邮件传输器
   */
  async initializeTransporter() {
    try {
      // 根据配置选择邮件服务提供商
      const emailProvider = process.env.EMAIL_PROVIDER || 'smtp';

      let transportConfig;

      switch (emailProvider) {
        case 'gmail':
          transportConfig = {
            service: 'gmail',
            auth: {
              user: process.env.GMAIL_USER,
              pass: process.env.GMAIL_APP_PASSWORD,
            },
          };
          break;

        case 'sendgrid':
          transportConfig = {
            host: 'smtp.sendgrid.net',
            port: 587,
            secure: false,
            auth: {
              user: 'apikey',
              pass: process.env.SENDGRID_API_KEY,
            },
          };
          break;

        case 'smtp':
        default:
          transportConfig = {
            host: process.env.SMTP_HOST,
            port: parseInt(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD,
            },
          };
          break;
      }

      this.transporter = nodemailer.createTransport(transportConfig);

      // 验证连接
      await this.transporter.verify();
      this.isInitialized = true;

      console.log('邮件服务初始化成功');
    } catch (error) {
      console.error('邮件服务初始化失败:', error);
      this.isInitialized = false;
    }
  }

  /**
   * 加载邮件模板
   */
  async loadEmailTemplates() {
    try {
      const templatesDir = path.join(__dirname, '../templates/email');

      // 确保模板目录存在
      try {
        await fs.access(templatesDir);
      } catch {
        await fs.mkdir(templatesDir, { recursive: true });
        await this.createDefaultTemplates(templatesDir);
      }

      // 加载所有模板文件
      const templateFiles = await fs.readdir(templatesDir);

      for (const file of templateFiles) {
        if (file.endsWith('.hbs') || file.endsWith('.html')) {
          const templateName = path.basename(file, path.extname(file));
          const templatePath = path.join(templatesDir, file);
          const templateContent = await fs.readFile(templatePath, 'utf-8');

          // 编译Handlebars模板
          const compiledTemplate = handlebars.compile ? handlebars.compile(templateContent) : handlebars.default.compile(templateContent);
          this.templates.set(templateName, compiledTemplate);
        }
      }

      console.log(`已加载 ${this.templates.size} 个邮件模板`);
    } catch (error) {
      console.error('加载邮件模板失败:', error);
    }
  }

  /**
   * 创建默认邮件模板
   * @param {string} templatesDir - 模板目录
   */
  async createDefaultTemplates(templatesDir) {
    const defaultTemplates = {
      welcome: {
        subject: '欢迎使用鼻整形模拟器',
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>欢迎使用鼻整形模拟器</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4f46e5; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 12px 24px; background: #4f46e5; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>欢迎使用鼻整形模拟器</h1>
        </div>
        <div class="content">
            <h2>您好，{{name}}！</h2>
            <p>感谢您注册鼻整形模拟器。我们很高兴您加入我们的社区！</p>
            <p>使用我们的AI技术，您可以：</p>
            <ul>
                <li>上传您的照片进行鼻整形模拟</li>
                <li>查看不同的整形效果</li>
                <li>保存和分享您的模拟结果</li>
            </ul>
            <p>立即开始您的美丽之旅：</p>
            <a href="{{appUrl}}" class="button">开始使用</a>
        </div>
    </div>
</body>
</html>`,
      },

      verification: {
        subject: '验证您的邮箱地址',
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>验证您的邮箱地址</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4f46e5; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 12px 24px; background: #4f46e5; color: white; text-decoration: none; border-radius: 5px; }
        .code { font-size: 24px; font-weight: bold; color: #4f46e5; text-align: center; padding: 20px; background: white; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>验证您的邮箱地址</h1>
        </div>
        <div class="content">
            <h2>您好，{{name}}！</h2>
            <p>请使用以下验证码完成邮箱验证：</p>
            <div class="code">{{verificationCode}}</div>
            <p>验证码将在15分钟后过期。</p>
            <p>如果您没有请求此验证，请忽略此邮件。</p>
        </div>
    </div>
</body>
</html>`,
      },

      password_reset: {
        subject: '重置您的密码',
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>重置您的密码</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4f46e5; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 12px 24px; background: #4f46e5; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>重置您的密码</h1>
        </div>
        <div class="content">
            <h2>您好，{{name}}！</h2>
            <p>我们收到了重置您账户密码的请求。</p>
            <p>点击下面的按钮重置密码：</p>
            <a href="{{resetUrl}}" class="button">重置密码</a>
            <p>此链接将在1小时后过期。</p>
            <p>如果您没有请求重置密码，请忽略此邮件。</p>
        </div>
    </div>
</body>
</html>`,
      },

      simulation_completed: {
        subject: '您的模拟已完成',
        html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>您的模拟已完成</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #10b981; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .button { display: inline-block; padding: 12px 24px; background: #10b981; color: white; text-decoration: none; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>模拟完成！</h1>
        </div>
        <div class="content">
            <h2>您好，{{name}}！</h2>
            <p>您的鼻整形模拟已经完成，快来查看结果吧！</p>
            <p>模拟类型：{{simulationType}}</p>
            <p>处理时间：{{processingTime}}</p>
            <a href="{{resultUrl}}" class="button">查看结果</a>
        </div>
    </div>
</body>
</html>`,
      },
    };

    for (const [templateName, template] of Object.entries(defaultTemplates)) {
      const templatePath = path.join(templatesDir, `${templateName}.hbs`);
      await fs.writeFile(templatePath, template.html, 'utf-8');
    }
  }

  /**
   * 发送邮件
   * @param {string} to - 收件人邮箱
   * @param {string} subject - 邮件主题
   * @param {string} html - HTML内容
   * @param {string} text - 纯文本内容
   * @param {Array} attachments - 附件
   * @returns {Promise<Object>} 发送结果
   */
  async sendEmail(to, subject, html, text = null, attachments = []) {
    try {
      if (!this.isInitialized) {
        throw new Error('邮件服务未初始化');
      }

      const mailOptions = {
        from: {
          name: process.env.EMAIL_FROM_NAME || '鼻整形模拟器',
          address: process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER,
        },
        to,
        subject,
        html,
        text: text || this.htmlToText(html),
        attachments,
      };

      const result = await this.transporter.sendMail(mailOptions);

      // 记录邮件发送历史
      await this.saveEmailHistory({
        to,
        subject,
        status: 'sent',
        messageId: result.messageId,
      });

      return {
        success: true,
        messageId: result.messageId,
        message: '邮件发送成功',
      };
    } catch (error) {
      console.error('发送邮件错误:', error);

      // 记录发送失败
      await this.saveEmailHistory({
        to,
        subject,
        status: 'failed',
        error: error.message,
      });

      throw new Error(`发送邮件失败: ${error.message}`);
    }
  }

  /**
   * 使用模板发送邮件
   * @param {string} to - 收件人邮箱
   * @param {string} templateName - 模板名称
   * @param {Object} data - 模板数据
   * @param {string} subject - 邮件主题（可选）
   * @returns {Promise<Object>} 发送结果
   */
  async sendTemplateEmail(to, templateName, data = {}, subject = null) {
    try {
      const template = this.templates.get(templateName);

      if (!template) {
        throw new Error(`模板 ${templateName} 不存在`);
      }

      // 添加默认数据
      const templateData = {
        appUrl: process.env.FRONTEND_URL || 'https://localhost:3000',
        supportEmail: process.env.SUPPORT_EMAIL || 'support@example.com',
        companyName: '鼻整形模拟器',
        year: new Date().getFullYear(),
        ...data,
      };

      const html = template(templateData);
      const emailSubject = subject || this.getDefaultSubject(templateName);

      return await this.sendEmail(to, emailSubject, html);
    } catch (error) {
      console.error('发送模板邮件错误:', error);
      throw new Error(`发送模板邮件失败: ${error.message}`);
    }
  }

  /**
   * 发送欢迎邮件
   * @param {string} to - 收件人邮箱
   * @param {string} name - 用户姓名
   * @returns {Promise<Object>} 发送结果
   */
  async sendWelcomeEmail(to, name) {
    return await this.sendTemplateEmail(to, 'welcome', { name });
  }

  /**
   * 发送验证邮件
   * @param {string} to - 收件人邮箱
   * @param {string} name - 用户姓名
   * @param {string} verificationCode - 验证码
   * @returns {Promise<Object>} 发送结果
   */
  async sendVerificationEmail(to, name, verificationCode) {
    return await this.sendTemplateEmail(to, 'verification', {
      name,
      verificationCode,
    });
  }

  /**
   * 发送密码重置邮件
   * @param {string} to - 收件人邮箱
   * @param {string} name - 用户姓名
   * @param {string} resetUrl - 重置链接
   * @returns {Promise<Object>} 发送结果
   */
  async sendPasswordResetEmail(to, name, resetUrl) {
    return await this.sendTemplateEmail(to, 'password_reset', {
      name,
      resetUrl,
    });
  }

  /**
   * 发送模拟完成邮件
   * @param {string} to - 收件人邮箱
   * @param {string} name - 用户姓名
   * @param {Object} simulationData - 模拟数据
   * @returns {Promise<Object>} 发送结果
   */
  async sendSimulationCompletedEmail(to, name, simulationData) {
    return await this.sendTemplateEmail(to, 'simulation_completed', {
      name,
      simulationType: simulationData.type,
      processingTime: simulationData.processingTime,
      resultUrl: `${process.env.FRONTEND_URL}/simulation/${simulationData.id}`,
    });
  }

  /**
   * 批量发送邮件
   * @param {Array} recipients - 收件人列表
   * @param {string} subject - 邮件主题
   * @param {string} html - HTML内容
   * @returns {Promise<Object>} 发送结果
   */
  async sendBulkEmails(recipients, subject, html) {
    try {
      const results = [];

      for (const recipient of recipients) {
        try {
          const result = await this.sendEmail(recipient, subject, html);
          results.push({
            email: recipient,
            ...result,
          });
        } catch (error) {
          console.error(`发送给 ${recipient} 的邮件失败:`, error);
          results.push({
            email: recipient,
            success: false,
            error: error.message,
          });
        }

        // 添加延迟以避免速率限制
        await this.delay(100);
      }

      const successCount = results.filter(r => r.success).length;

      return {
        success: true,
        results,
        summary: {
          total: recipients.length,
          successful: successCount,
          failed: recipients.length - successCount,
        },
      };
    } catch (error) {
      console.error('批量发送邮件错误:', error);
      throw new Error(`批量发送邮件失败: ${error.message}`);
    }
  }

  /**
   * 获取邮件发送统计
   * @param {number} days - 统计天数
   * @returns {Promise<Object>} 统计信息
   */
  async getEmailStats(days = 30) {
    try {
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const { data: emails, error } = await supabase
        .from('email_history')
        .select('status, type, created_at')
        .gte('created_at', startDate.toISOString());

      if (error) {
        throw new Error(`查询邮件统计失败: ${error.message}`);
      }

      const stats = {
        total: emails.length,
        sent: emails.filter(e => e.status === 'sent').length,
        failed: emails.filter(e => e.status === 'failed').length,
        byType: {},
        byDay: {},
      };

      // 按类型统计
      emails.forEach(email => {
        if (!stats.byType[email.type]) {
          stats.byType[email.type] = { total: 0, sent: 0, failed: 0 };
        }
        stats.byType[email.type].total++;
        stats.byType[email.type][email.status]++;
      });

      // 按日期统计
      emails.forEach(email => {
        const date = new Date(email.created_at).toISOString().split('T')[0];
        if (!stats.byDay[date]) {
          stats.byDay[date] = { total: 0, sent: 0, failed: 0 };
        }
        stats.byDay[date].total++;
        stats.byDay[date][email.status]++;
      });

      return {
        success: true,
        stats,
      };
    } catch (error) {
      console.error('获取邮件统计错误:', error);
      throw new Error(`获取邮件统计失败: ${error.message}`);
    }
  }

  /**
   * 测试邮件配置
   * @param {string} testEmail - 测试邮箱
   * @returns {Promise<Object>} 测试结果
   */
  async testEmailConfiguration(testEmail) {
    try {
      if (!this.isInitialized) {
        throw new Error('邮件服务未初始化');
      }

      const testSubject = '邮件配置测试';
      const testHtml = `
        <h2>邮件配置测试</h2>
        <p>如果您收到此邮件，说明邮件配置正常工作。</p>
        <p>测试时间：${new Date().toLocaleString()}</p>
      `;

      return await this.sendEmail(testEmail, testSubject, testHtml);
    } catch (error) {
      console.error('测试邮件配置错误:', error);
      throw new Error(`测试邮件配置失败: ${error.message}`);
    }
  }

  /**
   * 获取服务状态
   * @returns {Object} 服务状态
   */
  getServiceStatus() {
    return {
      success: true,
      status: {
        initialized: this.isInitialized,
        transporter: !!this.transporter,
        templatesLoaded: this.templates.size,
        supportedTypes: Object.keys(this.emailTypes),
      },
    };
  }

  /**
   * 获取默认邮件主题
   * @param {string} templateName - 模板名称
   * @returns {string} 默认主题
   */
  getDefaultSubject(templateName) {
    const subjects = {
      welcome: '欢迎使用鼻整形模拟器',
      verification: '验证您的邮箱地址',
      password_reset: '重置您的密码',
      simulation_completed: '您的模拟已完成',
      subscription_confirmation: '订阅确认',
      subscription_expiry: '订阅即将到期',
      payment_receipt: '支付收据',
      account_update: '账户更新通知',
      promotional: '特别优惠',
    };

    return subjects[templateName] || '通知';
  }

  /**
   * HTML转纯文本
   * @param {string} html - HTML内容
   * @returns {string} 纯文本内容
   */
  htmlToText(html) {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 保存邮件发送历史
   * @param {Object} emailData - 邮件数据
   */
  async saveEmailHistory(emailData) {
    try {
      await supabase
        .from('email_history')
        .insert({
          to_email: emailData.to,
          subject: emailData.subject,
          status: emailData.status,
          message_id: emailData.messageId,
          error_message: emailData.error,
          created_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('保存邮件历史错误:', error);
    }
  }

  /**
   * 延迟函数
   * @param {number} ms - 延迟毫秒数
   */
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = new EmailService();
