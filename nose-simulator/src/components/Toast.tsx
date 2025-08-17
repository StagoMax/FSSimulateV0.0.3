/**
 * Toast通知组件
 * 用于显示全局消息提示
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { hideToast } from '../store/slices/uiSlice';
import { COLORS, FONT_SIZES, SPACING } from '../constants';

const { width: screenWidth } = Dimensions.get('window');

/**
 * Toast组件属性接口
 */
interface ToastProps {
  position?: 'top' | 'bottom';
  offset?: number;
}

/**
 * Toast通知组件
 * 显示全局消息提示，支持成功、错误、警告、信息等类型
 */
const Toast: React.FC<ToastProps> = ({
  position = 'top',
  offset = Platform.OS === 'ios' ? 60 : 40,
}) => {
  const dispatch = useDispatch();
  const { toast } = useSelector((state: RootState) => state.ui);
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * 获取Toast图标
   */
  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return 'checkmark-circle-outline';
      case 'error':
        return 'close-circle-outline';
      case 'warning':
        return 'warning-outline';
      case 'info':
      default:
        return 'information-circle-outline';
    }
  };

  /**
   * 获取Toast颜色
   */
  const getColors = () => {
    switch (toast.type) {
      case 'success':
        return {
          background: COLORS.success,
          icon: COLORS.white,
          text: COLORS.white,
        };
      case 'error':
        return {
          background: COLORS.error,
          icon: COLORS.white,
          text: COLORS.white,
        };
      case 'warning':
        return {
          background: COLORS.warning,
          icon: COLORS.white,
          text: COLORS.white,
        };
      case 'info':
      default:
        return {
          background: COLORS.info,
          icon: COLORS.white,
          text: COLORS.white,
        };
    }
  };

  /**
   * 显示Toast动画
   */
  const showToast = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  /**
   * 隐藏Toast动画
   */
  const hideToastAnimation = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: position === 'top' ? -100 : 100,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      dispatch(hideToast());
    });
  };

  /**
   * 手动关闭Toast
   */
  const handleClose = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    hideToastAnimation();
  };

  /**
   * Toast显示效果处理
   */
  useEffect(() => {
    if (toast.visible) {
      // 重置动画值
      translateY.setValue(position === 'top' ? -100 : 100);
      opacity.setValue(0);

      // 显示Toast
      showToast();

      // 设置自动隐藏定时器
      const duration = toast.duration || 3000;
      timeoutRef.current = setTimeout(() => {
        hideToastAnimation();
      }, duration);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [toast.visible, toast.message, toast.type]);

  if (!toast.visible) {
    return null;
  }

  const colors = getColors();
  const iconName = getIcon();

  return (
    <Animated.View
      style={[
        styles.container,
        {
          [position]: offset,
          backgroundColor: colors.background,
          transform: [{ translateY }],
          opacity,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.content}
        onPress={handleClose}
        activeOpacity={0.9}
      >
        <Ionicons
          name={iconName as any}
          size={24}
          color={colors.icon}
          style={styles.icon}
        />

        <Text
          style={[
            styles.message,
            { color: colors.text },
          ]}
          numberOfLines={3}
        >
          {toast.message}
        </Text>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleClose}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons
            name="close"
            size={20}
            color={colors.icon}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 9999,
    borderRadius: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    minHeight: 56,
  },
  icon: {
    marginRight: SPACING.sm,
  },
  message: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    lineHeight: 20,
  },
  closeButton: {
    marginLeft: SPACING.sm,
    padding: SPACING.xs,
  },
});

export default Toast;
