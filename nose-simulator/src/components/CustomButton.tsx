/**
 * 自定义按钮组件
 */

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';

interface CustomButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'text' | 'gradient';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

/**
 * 自定义按钮组件
 */
const CustomButton: React.FC<CustomButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  fullWidth = false,
}) => {
  /**
   * 获取按钮样式
   */
  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.button,
      ...styles[`${size}Button`],
      ...(fullWidth && styles.fullWidth),
    };

    switch (variant) {
      case 'primary':
        return {
          ...baseStyle,
          backgroundColor: COLORS.primary,
          ...styles.primaryButton,
        };
      case 'secondary':
        return {
          ...baseStyle,
          backgroundColor: COLORS.secondary,
          ...styles.secondaryButton,
        };
      case 'outline':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: COLORS.primary,
          ...styles.outlineButton,
        };
      case 'text':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
          ...styles.textButton,
        };
      case 'gradient':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
          ...styles.gradientButton,
        };
      default:
        return baseStyle;
    }
  };

  /**
   * 获取文本样式
   */
  const getTextStyle = (): TextStyle => {
    const baseStyle: TextStyle = {
      ...styles.buttonText,
      ...styles[`${size}Text`],
    };

    switch (variant) {
      case 'primary':
        return {
          ...baseStyle,
          color: COLORS.onPrimary,
        };
      case 'secondary':
        return {
          ...baseStyle,
          color: COLORS.onSecondary,
        };
      case 'outline':
        return {
          ...baseStyle,
          color: COLORS.primary,
        };
      case 'text':
        return {
          ...baseStyle,
          color: COLORS.primary,
        };
      case 'gradient':
        return {
          ...baseStyle,
          color: COLORS.onPrimary,
        };
      default:
        return baseStyle;
    }
  };

  /**
   * 获取图标大小
   */
  const getIconSize = (): number => {
    switch (size) {
      case 'small':
        return 16;
      case 'medium':
        return 20;
      case 'large':
        return 24;
      default:
        return 20;
    }
  };

  /**
   * 渲染按钮内容
   */
  const renderContent = () => {
    const iconSize = getIconSize();
    const iconColor = variant === 'outline' || variant === 'text' ? COLORS.primary : COLORS.onPrimary;

    return (
      <View style={styles.contentContainer}>
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'outline' || variant === 'text' ? COLORS.primary : COLORS.onPrimary}
          />
        ) : (
          <>
            {icon && iconPosition === 'left' && (
              <Ionicons
                name={icon as any}
                size={iconSize}
                color={iconColor}
                style={styles.leftIcon}
              />
            )}
            <Text style={[getTextStyle(), textStyle]}>{title}</Text>
            {icon && iconPosition === 'right' && (
              <Ionicons
                name={icon as any}
                size={iconSize}
                color={iconColor}
                style={styles.rightIcon}
              />
            )}
          </>
        )}
      </View>
    );
  };

  /**
   * 渲染按钮
   */
  const renderButton = () => {
    const buttonStyle = getButtonStyle();
    const isDisabled = disabled || loading;

    if (variant === 'gradient') {
      return (
        <TouchableOpacity
          style={[buttonStyle, style, isDisabled && styles.disabled]}
          onPress={onPress}
          disabled={isDisabled}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={COLORS.gradient.primary}
            style={styles.gradientContainer}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            {renderContent()}
          </LinearGradient>
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={[buttonStyle, style, isDisabled && styles.disabled]}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {renderContent()}
      </TouchableOpacity>
    );
  };

  return renderButton();
};

const styles = StyleSheet.create({
  button: {
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },

  // 按钮大小样式
  smallButton: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 36,
  },
  mediumButton: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    minHeight: 48,
  },
  largeButton: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    minHeight: 56,
  },

  // 按钮变体样式
  primaryButton: {
    shadowColor: COLORS.primary,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  secondaryButton: {
    shadowColor: COLORS.secondary,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  outlineButton: {
    backgroundColor: 'transparent',
  },
  textButton: {
    backgroundColor: 'transparent',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  gradientButton: {
    overflow: 'hidden',
  },

  // 文本样式
  buttonText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  smallText: {
    fontSize: FONT_SIZES.sm,
  },
  mediumText: {
    fontSize: FONT_SIZES.md,
  },
  largeText: {
    fontSize: FONT_SIZES.lg,
  },

  // 内容容器
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 图标样式
  leftIcon: {
    marginRight: SPACING.sm,
  },
  rightIcon: {
    marginLeft: SPACING.sm,
  },

  // 渐变容器
  gradientContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
  },

  // 禁用状态
  disabled: {
    opacity: 0.5,
  },
});

export default CustomButton;
