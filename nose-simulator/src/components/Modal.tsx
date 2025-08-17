/**
 * Modal对话框组件
 * 用于显示确认、警告等模态对话框
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal as RNModal,
  TouchableOpacity,
  Animated,
  Dimensions,
  BackHandler,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { hideModal } from '../store/slices/uiSlice';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from './CustomButton';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/**
 * Modal组件属性接口
 */
interface ModalProps {
  animationType?: 'slide' | 'fade' | 'none';
  transparent?: boolean;
}

/**
 * Modal对话框组件
 * 显示各种类型的模态对话框
 */
const Modal: React.FC<ModalProps> = ({
  animationType = 'fade',
  transparent = true,
}) => {
  const dispatch = useDispatch();
  const { modal } = useSelector((state: RootState) => state.ui);
  const scaleValue = useRef(new Animated.Value(0)).current;
  const opacityValue = useRef(new Animated.Value(0)).current;

  /**
   * 获取Modal图标
   */
  const getIcon = () => {
    switch (modal.type) {
      case 'success':
        return 'checkmark-circle';
      case 'error':
        return 'close-circle';
      case 'warning':
        return 'warning';
      case 'info':
      default:
        return 'information-circle';
    }
  };

  /**
   * 获取Modal图标颜色
   */
  const getIconColor = () => {
    switch (modal.type) {
      case 'success':
        return COLORS.success;
      case 'error':
        return COLORS.error;
      case 'warning':
        return COLORS.warning;
      case 'info':
      default:
        return COLORS.info;
    }
  };

  /**
   * 显示Modal动画
   */
  const showModal = () => {
    Animated.parallel([
      Animated.spring(scaleValue, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(opacityValue, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  /**
   * 隐藏Modal动画
   */
  const hideModalAnimation = () => {
    Animated.parallel([
      Animated.timing(scaleValue, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityValue, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      dispatch(hideModal());
    });
  };

  /**
   * 处理确认按钮点击
   */
  const handleConfirm = () => {
    if (modal.onConfirm) {
      modal.onConfirm();
    }
    hideModalAnimation();
  };

  /**
   * 处理取消按钮点击
   */
  const handleCancel = () => {
    if (modal.onCancel) {
      modal.onCancel();
    }
    hideModalAnimation();
  };

  /**
   * 处理背景点击
   */
  const handleBackdropPress = () => {
    // 只有在有取消回调时才允许点击背景关闭
    if (modal.onCancel) {
      handleCancel();
    }
  };

  /**
   * 处理Android返回键
   */
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (modal.visible) {
        handleCancel();
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [modal.visible]);

  /**
   * Modal显示效果处理
   */
  useEffect(() => {
    if (modal.visible) {
      scaleValue.setValue(0);
      opacityValue.setValue(0);
      showModal();
    }
  }, [modal.visible]);

  if (!modal.visible) {
    return null;
  }

  const iconName = getIcon();
  const iconColor = getIconColor();

  return (
    <RNModal
      visible={modal.visible}
      transparent={transparent}
      animationType={animationType}
      statusBarTranslucent
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={handleBackdropPress}
      >
        <Animated.View
          style={[
            styles.container,
            {
              opacity: opacityValue,
              transform: [{ scale: scaleValue }],
            },
          ]}
        >
          <TouchableOpacity activeOpacity={1}>
            <View style={styles.modal}>
              {/* 图标 */}
              <View style={styles.iconContainer}>
                <Ionicons
                  name={iconName as any}
                  size={48}
                  color={iconColor}
                />
              </View>

              {/* 标题 */}
              <Text style={styles.title}>{modal.title}</Text>

              {/* 内容 */}
              <Text style={styles.content}>{modal.content}</Text>

              {/* 按钮组 */}
              <View style={styles.buttonContainer}>
                {modal.cancelText && (
                  <CustomButton
                    title={modal.cancelText}
                    variant="outline"
                    size="medium"
                    onPress={handleCancel}
                    style={styles.button}
                  />
                )}

                <CustomButton
                  title={modal.confirmText || '确认'}
                  variant="primary"
                  size="medium"
                  onPress={handleConfirm}
                  style={[
                    styles.button,
                    modal.cancelText && styles.confirmButton,
                  ]}
                />
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </RNModal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  container: {
    width: '100%',
    maxWidth: 320,
  },
  modal: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  iconContainer: {
    marginBottom: SPACING.lg,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  content: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  buttonContainer: {
    flexDirection: 'row',
    width: '100%',
  },
  button: {
    flex: 1,
  },
  confirmButton: {
    marginLeft: SPACING.sm,
  },
});

export default Modal;
