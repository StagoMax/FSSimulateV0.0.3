/**
 * 加载指示器组件
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Dimensions,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';

interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  color?: string;
  text?: string;
  overlay?: boolean;
  transparent?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  variant?: 'default' | 'dots' | 'pulse' | 'gradient';
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

/**
 * 加载指示器组件
 */
const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'medium',
  color = COLORS.primary,
  text,
  overlay = false,
  transparent = false,
  style,
  textStyle,
  variant = 'default',
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // 点动画值
  const dot1Anim = useRef(new Animated.Value(0)).current;
  const dot2Anim = useRef(new Animated.Value(0)).current;
  const dot3Anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 淡入动画
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // 缩放动画
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 100,
      friction: 8,
      useNativeDriver: true,
    }).start();

    // 旋转动画
    const rotateAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
    );
    rotateAnimation.start();

    // 脉冲动画
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnimation.start();

    // 点动画
    const dotsAnimation = Animated.loop(
      Animated.stagger(200, [
        Animated.sequence([
          Animated.timing(dot1Anim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot1Anim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(dot2Anim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot2Anim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(dot3Anim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot3Anim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    dotsAnimation.start();

    return () => {
      rotateAnimation.stop();
      pulseAnimation.stop();
      dotsAnimation.stop();
    };
  }, []);

  /**
   * 获取加载器大小
   */
  const getLoaderSize = () => {
    switch (size) {
      case 'small':
        return 20;
      case 'medium':
        return 30;
      case 'large':
        return 40;
      default:
        return 30;
    }
  };

  /**
   * 获取文本大小
   */
  const getTextSize = () => {
    switch (size) {
      case 'small':
        return FONT_SIZES.sm;
      case 'medium':
        return FONT_SIZES.md;
      case 'large':
        return FONT_SIZES.lg;
      default:
        return FONT_SIZES.md;
    }
  };

  /**
   * 渲染默认加载器
   */
  const renderDefaultLoader = () => (
    <ActivityIndicator size={getLoaderSize()} color={color} />
  );

  /**
   * 渲染点加载器
   */
  const renderDotsLoader = () => {
    const dotSize = getLoaderSize() / 3;

    return (
      <View style={styles.dotsContainer}>
        <Animated.View
          style={[
            styles.dot,
            {
              width: dotSize,
              height: dotSize,
              backgroundColor: color,
              transform: [{ scale: dot1Anim }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            {
              width: dotSize,
              height: dotSize,
              backgroundColor: color,
              transform: [{ scale: dot2Anim }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            {
              width: dotSize,
              height: dotSize,
              backgroundColor: color,
              transform: [{ scale: dot3Anim }],
            },
          ]}
        />
      </View>
    );
  };

  /**
   * 渲染脉冲加载器
   */
  const renderPulseLoader = () => {
    const loaderSize = getLoaderSize();

    return (
      <Animated.View
        style={[
          styles.pulseLoader,
          {
            width: loaderSize,
            height: loaderSize,
            borderColor: color,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />
    );
  };

  /**
   * 渲染渐变加载器
   */
  const renderGradientLoader = () => {
    const loaderSize = getLoaderSize();
    const rotation = rotateAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '360deg'],
    });

    return (
      <Animated.View
        style={[
          styles.gradientLoader,
          {
            width: loaderSize,
            height: loaderSize,
            transform: [{ rotate: rotation }],
          },
        ]}
      >
        <LinearGradient
          colors={[color, `${color}80`, 'transparent']}
          style={[
            styles.gradientCircle,
            {
              width: loaderSize,
              height: loaderSize,
            },
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>
    );
  };

  /**
   * 渲染加载器
   */
  const renderLoader = () => {
    switch (variant) {
      case 'dots':
        return renderDotsLoader();
      case 'pulse':
        return renderPulseLoader();
      case 'gradient':
        return renderGradientLoader();
      default:
        return renderDefaultLoader();
    }
  };

  /**
   * 渲染内容
   */
  const renderContent = () => (
    <Animated.View
      style={[
        styles.content,
        {
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      {renderLoader()}
      {text && (
        <Text
          style={[
            styles.text,
            {
              fontSize: getTextSize(),
              color: overlay ? COLORS.surface : COLORS.onSurface,
            },
            textStyle,
          ]}
        >
          {text}
        </Text>
      )}
    </Animated.View>
  );

  if (overlay) {
    return (
      <View style={[styles.overlay, transparent && styles.transparentOverlay]}>
        {renderContent()}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {renderContent()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  transparentOverlay: {
    backgroundColor: 'transparent',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    minWidth: 120,
    shadowColor: COLORS.shadow,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  text: {
    marginTop: SPACING.md,
    textAlign: 'center',
    fontWeight: '500',
  },

  // 点加载器样式
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    borderRadius: 50,
    marginHorizontal: 2,
  },

  // 脉冲加载器样式
  pulseLoader: {
    borderRadius: 50,
    borderWidth: 2,
  },

  // 渐变加载器样式
  gradientLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientCircle: {
    borderRadius: 50,
  },
});

export default LoadingSpinner;
