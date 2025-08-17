/**
 * 自定义输入框组件
 */

import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';

interface CustomInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  disabled?: boolean;
  secureTextEntry?: boolean;
  leftIcon?: string;
  rightIcon?: string;
  onRightIconPress?: () => void;
  variant?: 'default' | 'outlined' | 'filled';
  size?: 'small' | 'medium' | 'large';
  multiline?: boolean;
  numberOfLines?: number;
  style?: ViewStyle;
  inputStyle?: TextStyle;
  labelStyle?: TextStyle;
  errorStyle?: TextStyle;
  required?: boolean;
  helperText?: string;
}

/**
 * 自定义输入框组件
 */
const CustomInput: React.FC<CustomInputProps> = ({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  disabled = false,
  secureTextEntry = false,
  leftIcon,
  rightIcon,
  onRightIconPress,
  variant = 'default',
  size = 'medium',
  multiline = false,
  numberOfLines = 1,
  style,
  inputStyle,
  labelStyle,
  errorStyle,
  required = false,
  helperText,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(!secureTextEntry);

  /**
   * 获取容器样式
   */
  const getContainerStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.container,
      ...styles[`${size}Container`],
    };

    switch (variant) {
      case 'outlined':
        return {
          ...baseStyle,
          ...styles.outlinedContainer,
          borderColor: error
            ? COLORS.error
            : isFocused
              ? COLORS.primary
              : COLORS.outline,
        };
      case 'filled':
        return {
          ...baseStyle,
          ...styles.filledContainer,
          backgroundColor: disabled ? COLORS.surfaceVariant : COLORS.surface,
        };
      default:
        return {
          ...baseStyle,
          ...styles.defaultContainer,
          borderBottomColor: error
            ? COLORS.error
            : isFocused
              ? COLORS.primary
              : COLORS.outline,
        };
    }
  };

  /**
   * 获取输入框样式
   */
  const getInputStyle = (): TextStyle => {
    const baseStyle: TextStyle = {
      ...styles.input,
      ...styles[`${size}Input`],
      color: disabled ? COLORS.onSurfaceVariant : COLORS.onSurface,
    };

    if (multiline) {
      return {
        ...baseStyle,
        ...styles.multilineInput,
        minHeight: numberOfLines * 20 + 20,
      };
    }

    return baseStyle;
  };

  /**
   * 获取标签样式
   */
  const getLabelStyle = (): TextStyle => {
    return {
      ...styles.label,
      color: error
        ? COLORS.error
        : isFocused
          ? COLORS.primary
          : COLORS.onSurfaceVariant,
    };
  };

  /**
   * 获取图标大小
   */
  const getIconSize = (): number => {
    switch (size) {
      case 'small':
        return 18;
      case 'medium':
        return 20;
      case 'large':
        return 24;
      default:
        return 20;
    }
  };

  /**
   * 处理焦点变化
   */
  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  /**
   * 切换密码可见性
   */
  const togglePasswordVisibility = () => {
    setIsPasswordVisible(!isPasswordVisible);
  };

  /**
   * 渲染左侧图标
   */
  const renderLeftIcon = () => {
    if (!leftIcon) return null;

    return (
      <View style={styles.leftIconContainer}>
        <Ionicons
          name={leftIcon as any}
          size={getIconSize()}
          color={error ? COLORS.error : isFocused ? COLORS.primary : COLORS.onSurfaceVariant}
        />
      </View>
    );
  };

  /**
   * 渲染右侧图标
   */
  const renderRightIcon = () => {
    // 密码输入框的眼睛图标
    if (secureTextEntry) {
      return (
        <TouchableOpacity
          style={styles.rightIconContainer}
          onPress={togglePasswordVisibility}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
            size={getIconSize()}
            color={isFocused ? COLORS.primary : COLORS.onSurfaceVariant}
          />
        </TouchableOpacity>
      );
    }

    // 自定义右侧图标
    if (rightIcon) {
      return (
        <TouchableOpacity
          style={styles.rightIconContainer}
          onPress={onRightIconPress}
          activeOpacity={0.7}
          disabled={!onRightIconPress}
        >
          <Ionicons
            name={rightIcon as any}
            size={getIconSize()}
            color={error ? COLORS.error : isFocused ? COLORS.primary : COLORS.onSurfaceVariant}
          />
        </TouchableOpacity>
      );
    }

    return null;
  };

  return (
    <View style={[styles.wrapper, style]}>
      {/* 标签 */}
      {label && (
        <Text style={[getLabelStyle(), labelStyle]}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}

      {/* 输入框容器 */}
      <View style={getContainerStyle()}>
        {renderLeftIcon()}

        <TextInput
          style={[getInputStyle(), inputStyle]}
          placeholder={placeholder}
          placeholderTextColor={COLORS.onSurfaceVariant}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={!disabled}
          secureTextEntry={secureTextEntry && !isPasswordVisible}
          multiline={multiline}
          numberOfLines={numberOfLines}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...props}
        />

        {renderRightIcon()}
      </View>

      {/* 错误信息 */}
      {error && (
        <Text style={[styles.errorText, errorStyle]}>{error}</Text>
      )}

      {/* 帮助文本 */}
      {helperText && !error && (
        <Text style={styles.helperText}>{helperText}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: SPACING.md,
  },

  // 标签样式
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    marginBottom: SPACING.xs,
  },
  required: {
    color: COLORS.error,
  },

  // 容器样式
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.md,
  },
  smallContainer: {
    minHeight: 40,
  },
  mediumContainer: {
    minHeight: 48,
  },
  largeContainer: {
    minHeight: 56,
  },

  // 变体样式
  defaultContainer: {
    borderBottomWidth: 1,
    backgroundColor: 'transparent',
  },
  outlinedContainer: {
    borderWidth: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: SPACING.md,
  },
  filledContainer: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
  },

  // 输入框样式
  input: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    paddingVertical: SPACING.sm,
  },
  smallInput: {
    fontSize: FONT_SIZES.sm,
  },
  mediumInput: {
    fontSize: FONT_SIZES.md,
  },
  largeInput: {
    fontSize: FONT_SIZES.lg,
  },
  multilineInput: {
    textAlignVertical: 'top',
    paddingTop: SPACING.md,
  },

  // 图标容器
  leftIconContainer: {
    marginRight: SPACING.sm,
  },
  rightIconContainer: {
    marginLeft: SPACING.sm,
    padding: SPACING.xs,
  },

  // 错误和帮助文本
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.error,
    marginTop: SPACING.xs,
  },
  helperText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.onSurfaceVariant,
    marginTop: SPACING.xs,
  },
});

export default CustomInput;
