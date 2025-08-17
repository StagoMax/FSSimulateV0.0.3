/**
 * BottomSheet底部弹出层组件
 * 用于显示选项列表、操作菜单等
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  BackHandler,
  PanGestureHandler,
  State,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { hideBottomSheet } from '../store/slices/uiSlice';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/**
 * BottomSheet选项接口
 */
export interface BottomSheetOption {
  id: string;
  title: string;
  icon?: string;
  color?: string;
  onPress: () => void;
  disabled?: boolean;
}

/**
 * BottomSheet组件属性接口
 */
interface BottomSheetProps {
  maxHeight?: number;
  enableSwipeDown?: boolean;
}

/**
 * BottomSheet底部弹出层组件
 * 显示选项列表和操作菜单
 */
const BottomSheet: React.FC<BottomSheetProps> = ({
  maxHeight = screenHeight * 0.6,
  enableSwipeDown = true,
}) => {
  const dispatch = useDispatch();
  const { bottomSheet } = useSelector((state: RootState) => state.ui);
  const translateY = useRef(new Animated.Value(maxHeight)).current;
  const opacityValue = useRef(new Animated.Value(0)).current;
  const gestureRef = useRef(null);

  /**
   * 显示BottomSheet动画
   */
  const showBottomSheet = () => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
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
   * 隐藏BottomSheet动画
   */
  const hideBottomSheetAnimation = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: maxHeight,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacityValue, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      dispatch(hideBottomSheet());
    });
  };

  /**
   * 处理选项点击
   */
  const handleOptionPress = (option: BottomSheetOption) => {
    if (!option.disabled) {
      option.onPress();
      hideBottomSheetAnimation();
    }
  };

  /**
   * 处理背景点击
   */
  const handleBackdropPress = () => {
    hideBottomSheetAnimation();
  };

  /**
   * 处理手势滑动
   */
  const handleGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: translateY } }],
    { useNativeDriver: true },
  );

  /**
   * 处理手势状态变化
   */
  const handleHandlerStateChange = (event: any) => {
    if (event.nativeEvent.oldState === State.ACTIVE) {
      const { translationY, velocityY } = event.nativeEvent;

      // 如果向下滑动距离超过阈值或速度足够快，则关闭
      if (translationY > 100 || velocityY > 500) {
        hideBottomSheetAnimation();
      } else {
        // 否则回弹到原位置
        Animated.spring(translateY, {
          toValue: 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      }
    }
  };

  /**
   * 处理Android返回键
   */
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (bottomSheet.visible) {
        hideBottomSheetAnimation();
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [bottomSheet.visible]);

  /**
   * BottomSheet显示效果处理
   */
  useEffect(() => {
    if (bottomSheet.visible) {
      translateY.setValue(maxHeight);
      opacityValue.setValue(0);
      showBottomSheet();
    }
  }, [bottomSheet.visible]);

  if (!bottomSheet.visible) {
    return null;
  }

  const SheetContent = (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY }],
          maxHeight,
        },
      ]}
    >
      {/* 拖拽指示器 */}
      {enableSwipeDown && (
        <View style={styles.dragIndicator} />
      )}

      {/* 标题 */}
      {bottomSheet.title && (
        <View style={styles.header}>
          <Text style={styles.title}>{bottomSheet.title}</Text>
        </View>
      )}

      {/* 选项列表 */}
      <View style={styles.optionsContainer}>
        {bottomSheet.options?.map((option, index) => (
          <TouchableOpacity
            key={option.id}
            style={[
              styles.option,
              option.disabled && styles.optionDisabled,
              index === bottomSheet.options!.length - 1 && styles.lastOption,
            ]}
            onPress={() => handleOptionPress(option)}
            disabled={option.disabled}
          >
            {option.icon && (
              <Ionicons
                name={option.icon as any}
                size={24}
                color={option.disabled ? COLORS.textDisabled : (option.color || COLORS.text)}
                style={styles.optionIcon}
              />
            )}
            <Text
              style={[
                styles.optionText,
                option.color && { color: option.color },
                option.disabled && styles.optionTextDisabled,
              ]}
            >
              {option.title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 取消按钮 */}
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={hideBottomSheetAnimation}
      >
        <Text style={styles.cancelText}>取消</Text>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <Modal
      visible={bottomSheet.visible}
      transparent
      animationType="none"
      statusBarTranslucent
    >
      <Animated.View
        style={[
          styles.backdrop,
          { opacity: opacityValue },
        ]}
      >
        <TouchableOpacity
          style={styles.backdropTouchable}
          activeOpacity={1}
          onPress={handleBackdropPress}
        />

        {enableSwipeDown ? (
          <PanGestureHandler
            ref={gestureRef}
            onGestureEvent={handleGestureEvent}
            onHandlerStateChange={handleHandlerStateChange}
          >
            {SheetContent}
          </PanGestureHandler>
        ) : (
          SheetContent
        )}
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    flex: 1,
  },
  container: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    paddingBottom: SPACING.lg,
  },
  dragIndicator: {
    width: 40,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  optionsContainer: {
    paddingHorizontal: SPACING.lg,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  lastOption: {
    borderBottomWidth: 0,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionIcon: {
    marginRight: SPACING.md,
  },
  optionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    flex: 1,
  },
  optionTextDisabled: {
    color: COLORS.textDisabled,
  },
  cancelButton: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingVertical: SPACING.lg,
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    fontWeight: '500',
  },
});

export default BottomSheet;
