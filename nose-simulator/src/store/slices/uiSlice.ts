/**
 * UI状态管理
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UIState } from '../../types';

// 初始状态
const initialState: UIState = {
  theme: 'light',
  language: 'zh',
  loading: false,
  toast: {
    visible: false,
    message: '',
    type: 'info',
  },
  modal: {
    visible: false,
    title: '',
    content: '',
    type: 'info',
  },
  bottomSheet: {
    visible: false,
    content: null,
  },
  tabBarVisible: true,
  headerVisible: true,
  statusBarStyle: 'dark',
};

// 创建UI slice
const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    // 设置主题
    setTheme: (state, action: PayloadAction<'light' | 'dark'>) => {
      state.theme = action.payload;
      state.statusBarStyle = action.payload === 'dark' ? 'light' : 'dark';
    },

    // 设置语言
    setLanguage: (state, action: PayloadAction<'zh' | 'en'>) => {
      state.language = action.payload;
    },

    // 设置全局加载状态
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    // 显示Toast消息
    showToast: (state, action: PayloadAction<{
      message: string;
      type?: 'success' | 'error' | 'warning' | 'info';
      duration?: number;
    }>) => {
      state.toast = {
        visible: true,
        message: action.payload.message,
        type: action.payload.type || 'info',
        duration: action.payload.duration,
      };
    },

    // 隐藏Toast消息
    hideToast: (state) => {
      state.toast.visible = false;
    },

    // 显示模态框
    showModal: (state, action: PayloadAction<{
      title: string;
      content: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      confirmText?: string;
      cancelText?: string;
      onConfirm?: () => void;
      onCancel?: () => void;
    }>) => {
      state.modal = {
        visible: true,
        title: action.payload.title,
        content: action.payload.content,
        type: action.payload.type || 'info',
        confirmText: action.payload.confirmText,
        cancelText: action.payload.cancelText,
        onConfirm: action.payload.onConfirm,
        onCancel: action.payload.onCancel,
      };
    },

    // 隐藏模态框
    hideModal: (state) => {
      state.modal.visible = false;
    },

    // 显示底部弹出层
    showBottomSheet: (state, action: PayloadAction<{
      content: any;
      height?: number;
      onClose?: () => void;
    }>) => {
      state.bottomSheet = {
        visible: true,
        content: action.payload.content,
        height: action.payload.height,
        onClose: action.payload.onClose,
      };
    },

    // 隐藏底部弹出层
    hideBottomSheet: (state) => {
      state.bottomSheet.visible = false;
      state.bottomSheet.content = null;
    },

    // 设置底部标签栏可见性
    setTabBarVisible: (state, action: PayloadAction<boolean>) => {
      state.tabBarVisible = action.payload;
    },

    // 设置头部导航栏可见性
    setHeaderVisible: (state, action: PayloadAction<boolean>) => {
      state.headerVisible = action.payload;
    },

    // 设置状态栏样式
    setStatusBarStyle: (state, action: PayloadAction<'light' | 'dark'>) => {
      state.statusBarStyle = action.payload;
    },

    // 重置UI状态
    resetUI: (state) => {
      state.loading = false;
      state.toast.visible = false;
      state.modal.visible = false;
      state.bottomSheet.visible = false;
      state.bottomSheet.content = null;
      state.tabBarVisible = true;
      state.headerVisible = true;
    },

    // 显示成功消息
    showSuccess: (state, action: PayloadAction<string>) => {
      state.toast = {
        visible: true,
        message: action.payload,
        type: 'success',
        duration: 3000,
      };
    },

    // 显示错误消息
    showError: (state, action: PayloadAction<string>) => {
      state.toast = {
        visible: true,
        message: action.payload,
        type: 'error',
        duration: 4000,
      };
    },

    // 显示警告消息
    showWarning: (state, action: PayloadAction<string>) => {
      state.toast = {
        visible: true,
        message: action.payload,
        type: 'warning',
        duration: 3500,
      };
    },

    // 显示信息消息
    showInfo: (state, action: PayloadAction<string>) => {
      state.toast = {
        visible: true,
        message: action.payload,
        type: 'info',
        duration: 3000,
      };
    },

    // 显示确认对话框
    showConfirm: (state, action: PayloadAction<{
      title: string;
      content: string;
      onConfirm?: () => void;
      onCancel?: () => void;
      confirmText?: string;
      cancelText?: string;
    }>) => {
      state.modal = {
        visible: true,
        title: action.payload.title,
        content: action.payload.content,
        type: 'warning',
        confirmText: action.payload.confirmText || '确认',
        cancelText: action.payload.cancelText || '取消',
        onConfirm: action.payload.onConfirm,
        onCancel: action.payload.onCancel,
      };
    },

    // 显示加载对话框
    showLoadingModal: (state, action: PayloadAction<string>) => {
      state.modal = {
        visible: true,
        title: '请稍候',
        content: action.payload,
        type: 'info',
      };
      state.loading = true;
    },

    // 隐藏加载对话框
    hideLoadingModal: (state) => {
      state.modal.visible = false;
      state.loading = false;
    },
  },
});

export const {
  setTheme,
  setLanguage,
  setLoading,
  showToast,
  hideToast,
  showModal,
  hideModal,
  showBottomSheet,
  hideBottomSheet,
  setTabBarVisible,
  setHeaderVisible,
  setStatusBarStyle,
  resetUI,
  showSuccess,
  showError,
  showWarning,
  showInfo,
  showConfirm,
  showLoadingModal,
  hideLoadingModal,
} = uiSlice.actions;

export default uiSlice.reducer;
