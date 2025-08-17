/**
 * 注册页面组件
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppDispatch, RootState } from '../store';
import { registerWithEmail, loginWithGoogle, loginWithApple } from '../store/slices/authSlice';
import { RootStackParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomInput from '../components/CustomInput';
import CustomButton from '../components/CustomButton';
import LoadingSpinner from '../components/LoadingSpinner';

type RegisterScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Register'>;

/**
 * 注册页面组件
 */
const RegisterScreen: React.FC = () => {
  const navigation = useNavigation<RegisterScreenNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error } = useSelector((state: RootState) => state.auth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeToTerms, setAgreeToTerms] = useState(false);

  /**
   * 验证输入数据
   */
  const validateInputs = (): boolean => {
    if (!fullName.trim()) {
      Alert.alert('提示', '请输入您的姓名');
      return false;
    }

    if (!email.trim()) {
      Alert.alert('提示', '请输入邮箱地址');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      Alert.alert('提示', '请输入有效的邮箱地址');
      return false;
    }

    if (!password.trim()) {
      Alert.alert('提示', '请输入密码');
      return false;
    }

    if (password.length < 6) {
      Alert.alert('提示', '密码长度至少为6位');
      return false;
    }

    if (password !== confirmPassword) {
      Alert.alert('提示', '两次输入的密码不一致');
      return false;
    }

    if (!agreeToTerms) {
      Alert.alert('提示', '请同意用户协议和隐私政策');
      return false;
    }

    return true;
  };

  /**
   * 处理邮箱注册
   */
  const handleEmailRegister = async () => {
    if (!validateInputs()) {
      return;
    }

    try {
      await dispatch(registerWithEmail({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
      })).unwrap();

      Alert.alert(
        '注册成功',
        '请检查您的邮箱并点击验证链接完成注册',
        [{ text: '确定', onPress: () => navigation.navigate('Login') }],
      );
    } catch (error: any) {
      Alert.alert('注册失败', error.message || '注册过程中发生错误');
    }
  };

  /**
   * 处理Google注册
   */
  const handleGoogleRegister = async () => {
    try {
      await dispatch(loginWithGoogle()).unwrap();
    } catch (error: any) {
      Alert.alert('注册失败', error.message || 'Google注册失败');
    }
  };

  /**
   * 处理Apple注册
   */
  const handleAppleRegister = async () => {
    try {
      await dispatch(loginWithApple()).unwrap();
    } catch (error: any) {
      Alert.alert('注册失败', error.message || 'Apple注册失败');
    }
  };

  /**
   * 导航到登录页面
   */
  const navigateToLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <LinearGradient colors={COLORS.gradient.primary} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 头部标题 */}
          <View style={styles.header}>
            <Text style={styles.title}>创建账户</Text>
            <Text style={styles.subtitle}>加入我们，开启您的美容模拟之旅</Text>
          </View>

          {/* 注册表单 */}
          <View style={styles.formContainer}>
            {/* 姓名输入 */}
            <CustomInput
              label="姓名"
              value={fullName}
              onChangeText={setFullName}
              placeholder="请输入您的姓名"
              leftIcon="person-outline"
            />

            {/* 邮箱输入 */}
            <CustomInput
              label="邮箱地址"
              value={email}
              onChangeText={setEmail}
              placeholder="请输入您的邮箱地址"
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon="mail-outline"
            />

            {/* 密码输入 */}
            <CustomInput
              label="密码"
              value={password}
              onChangeText={setPassword}
              placeholder="请输入密码（至少6位）"
              secureTextEntry={!showPassword}
              leftIcon="lock-closed-outline"
              rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              onRightIconPress={() => setShowPassword(!showPassword)}
            />

            {/* 确认密码输入 */}
            <CustomInput
              label="确认密码"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="请再次输入密码"
              secureTextEntry={!showConfirmPassword}
              leftIcon="lock-closed-outline"
              rightIcon={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
              onRightIconPress={() => setShowConfirmPassword(!showConfirmPassword)}
            />

            {/* 用户协议 */}
            <TouchableOpacity
              style={styles.termsContainer}
              onPress={() => setAgreeToTerms(!agreeToTerms)}
            >
              <Ionicons
                name={agreeToTerms ? 'checkbox' : 'square-outline'}
                size={20}
                color={agreeToTerms ? COLORS.primary : COLORS.textSecondary}
              />
              <Text style={styles.termsText}>
                我已阅读并同意
                <Text style={styles.termsLink}>《用户协议》</Text>
                和
                <Text style={styles.termsLink}>《隐私政策》</Text>
              </Text>
            </TouchableOpacity>

            {/* 注册按钮 */}
            <CustomButton
              title="注册"
              onPress={handleEmailRegister}
              loading={isLoading}
              style={styles.registerButton}
            />

            {/* 分割线 */}
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>或</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* 第三方注册 */}
            <View style={styles.socialLoginContainer}>
              <TouchableOpacity
                style={styles.socialButton}
                onPress={handleGoogleRegister}
                disabled={isLoading}
              >
                <Ionicons name="logo-google" size={24} color={COLORS.error} />
                <Text style={styles.socialButtonText}>Google</Text>
              </TouchableOpacity>

              {Platform.OS === 'ios' && (
                <TouchableOpacity
                  style={styles.socialButton}
                  onPress={handleAppleRegister}
                  disabled={isLoading}
                >
                  <Ionicons name="logo-apple" size={24} color={COLORS.onSurface} />
                  <Text style={styles.socialButtonText}>Apple</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* 登录提示 */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>已有账户？</Text>
            <TouchableOpacity onPress={navigateToLogin}>
              <Text style={styles.loginLink}>立即登录</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* 加载指示器 */}
        {isLoading && <LoadingSpinner overlay />}
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxxl,
    paddingBottom: SPACING.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xxxl,
  },
  title: {
    fontSize: FONT_SIZES.xxxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    textAlign: 'center',
    marginBottom: SPACING.sm,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 22,
  },
  formContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    marginBottom: SPACING.xl,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: SPACING.lg,
    gap: SPACING.sm,
  },
  termsText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  termsLink: {
    color: COLORS.primary,
    fontWeight: '500',
  },
  registerButton: {
    marginBottom: SPACING.xl,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginHorizontal: SPACING.md,
  },
  socialLoginContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  socialButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.onSurface,
    fontWeight: '500',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  loginText: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  loginLink: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    fontWeight: 'bold',
    textDecorationLine: 'underline',
  },
});

export default RegisterScreen;
