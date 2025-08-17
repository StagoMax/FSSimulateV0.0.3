/**
 * 个人资料页面组件
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Switch,
  Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import * as ImagePicker from 'expo-image-picker';
import { AppDispatch, RootState } from '../store';
import { logout, updateProfile } from '../store/slices/authSlice';
import { MainTabParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from '../components/CustomButton';
import LoadingSpinner from '../components/LoadingSpinner';

type ProfileScreenNavigationProp = BottomTabNavigationProp<MainTabParamList, 'Profile'>;

interface SettingItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  type: 'navigation' | 'switch' | 'action';
  value?: boolean;
  onPress?: () => void;
  onValueChange?: (value: boolean) => void;
  color?: string;
}

/**
 * 个人资料页面组件
 */
const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<ProfileScreenNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  const { user, isLoading } = useSelector((state: RootState) => state.auth);
  const { userSimulations } = useSelector((state: RootState) => state.simulation);

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);

  /**
   * 更换头像
   */
  const changeAvatar = async () => {
    Alert.alert(
      '更换头像',
      '请选择头像来源',
      [
        { text: '取消', style: 'cancel' },
        { text: '拍照', onPress: takePhoto },
        { text: '从相册选择', onPress: pickImage },
      ],
    );
  };

  /**
   * 拍照
   */
  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('权限需要', '需要相机权限才能拍照');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await updateUserAvatar(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('错误', '拍照失败，请重试');
    }
  };

  /**
   * 从相册选择
   */
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('权限需要', '需要相册权限才能选择照片');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await updateUserAvatar(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('错误', '选择照片失败，请重试');
    }
  };

  /**
   * 更新用户头像
   */
  const updateUserAvatar = async (avatarUri: string) => {
    try {
      await dispatch(updateProfile({ avatar: avatarUri })).unwrap();
      Alert.alert('成功', '头像更新成功');
    } catch (error: any) {
      Alert.alert('更新失败', error.message || '头像更新失败，请重试');
    }
  };

  /**
   * 编辑个人信息
   */
  const editProfile = () => {
    Alert.alert('功能开发中', '个人信息编辑功能即将上线，敬请期待！');
  };

  /**
   * 退出登录
   */
  const handleLogout = () => {
    Alert.alert(
      '确认退出',
      '确定要退出登录吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '退出',
          style: 'destructive',
          onPress: async () => {
            try {
              await dispatch(logout()).unwrap();
            } catch (error: any) {
              Alert.alert('退出失败', error.message || '退出登录失败，请重试');
            }
          },
        },
      ],
    );
  };

  /**
   * 打开外部链接
   */
  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('错误', '无法打开链接');
    });
  };

  /**
   * 设置项配置
   */
  const settingsSections = [
    {
      title: '通用设置',
      items: [
        {
          id: 'notifications',
          title: '推送通知',
          subtitle: '接收模拟完成和系统消息',
          icon: 'notifications-outline',
          type: 'switch' as const,
          value: notificationsEnabled,
          onValueChange: setNotificationsEnabled,
        },
        {
          id: 'darkMode',
          title: '深色模式',
          subtitle: '使用深色主题界面',
          icon: 'moon-outline',
          type: 'switch' as const,
          value: darkModeEnabled,
          onValueChange: setDarkModeEnabled,
        },
        {
          id: 'autoSave',
          title: '自动保存',
          subtitle: '自动保存模拟结果到历史记录',
          icon: 'save-outline',
          type: 'switch' as const,
          value: autoSaveEnabled,
          onValueChange: setAutoSaveEnabled,
        },
      ],
    },
    {
      title: '帮助与支持',
      items: [
        {
          id: 'help',
          title: '使用帮助',
          subtitle: '查看使用指南和常见问题',
          icon: 'help-circle-outline',
          type: 'navigation' as const,
          onPress: () => Alert.alert('帮助', '使用帮助功能即将上线'),
        },
        {
          id: 'feedback',
          title: '意见反馈',
          subtitle: '向我们反馈问题和建议',
          icon: 'chatbubble-outline',
          type: 'navigation' as const,
          onPress: () => Alert.alert('反馈', '意见反馈功能即将上线'),
        },
        {
          id: 'contact',
          title: '联系我们',
          subtitle: '获取技术支持和客服帮助',
          icon: 'mail-outline',
          type: 'navigation' as const,
          onPress: () => openLink('mailto:support@nosesimulator.com'),
        },
      ],
    },
    {
      title: '关于',
      items: [
        {
          id: 'privacy',
          title: '隐私政策',
          subtitle: '了解我们如何保护您的隐私',
          icon: 'shield-outline',
          type: 'navigation' as const,
          onPress: () => openLink('https://nosesimulator.com/privacy'),
        },
        {
          id: 'terms',
          title: '服务条款',
          subtitle: '查看使用条款和协议',
          icon: 'document-text-outline',
          type: 'navigation' as const,
          onPress: () => openLink('https://nosesimulator.com/terms'),
        },
        {
          id: 'version',
          title: '版本信息',
          subtitle: 'v1.0.0',
          icon: 'information-circle-outline',
          type: 'navigation' as const,
          onPress: () => Alert.alert('版本信息', 'Nose Simulator v1.0.0\n\n© 2024 Nose Simulator Team'),
        },
      ],
    },
  ];

  /**
   * 渲染用户信息卡片
   */
  const renderUserCard = () => (
    <View style={styles.userCard}>
      <TouchableOpacity style={styles.avatarContainer} onPress={changeAvatar}>
        <Image
          source={{
            uri: user?.avatar || 'https://via.placeholder.com/100x100/6366f1/ffffff?text=User',
          }}
          style={styles.avatar}
        />
        <View style={styles.avatarOverlay}>
          <Ionicons name="camera" size={20} color={COLORS.surface} />
        </View>
      </TouchableOpacity>

      <View style={styles.userInfo}>
        <Text style={styles.userName}>{user?.name || '用户'}</Text>
        <Text style={styles.userEmail}>{user?.email || 'user@example.com'}</Text>

        <TouchableOpacity style={styles.editButton} onPress={editProfile}>
          <Ionicons name="create-outline" size={16} color={COLORS.primary} />
          <Text style={styles.editButtonText}>编辑资料</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  /**
   * 渲染统计信息
   */
  const renderStats = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statItem}>
        <Text style={styles.statNumber}>{userSimulations?.length || 0}</Text>
        <Text style={styles.statLabel}>总模拟次数</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.statItem}>
        <Text style={styles.statNumber}>
          {userSimulations?.filter(s => {
            const date = new Date(s.createdAt);
            const now = new Date();
            const diffTime = Math.abs(now.getTime() - date.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays <= 7;
          }).length || 0}
        </Text>
        <Text style={styles.statLabel}>本周模拟</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.statItem}>
        <Text style={styles.statNumber}>
          {user?.createdAt ? Math.ceil((new Date().getTime() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0}
        </Text>
        <Text style={styles.statLabel}>使用天数</Text>
      </View>
    </View>
  );

  /**
   * 渲染设置项
   */
  const renderSettingItem = (item: SettingItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.settingItem}
      onPress={item.onPress}
      disabled={item.type === 'switch'}
      activeOpacity={0.8}
    >
      <View style={styles.settingLeft}>
        <View style={[styles.settingIcon, { backgroundColor: item.color || `${COLORS.primary}20` }]}>
          <Ionicons
            name={item.icon as any}
            size={20}
            color={item.color || COLORS.primary}
          />
        </View>
        <View style={styles.settingContent}>
          <Text style={styles.settingTitle}>{item.title}</Text>
          {item.subtitle && (
            <Text style={styles.settingSubtitle}>{item.subtitle}</Text>
          )}
        </View>
      </View>

      <View style={styles.settingRight}>
        {item.type === 'switch' ? (
          <Switch
            value={item.value}
            onValueChange={item.onValueChange}
            trackColor={{ false: COLORS.outline, true: `${COLORS.primary}40` }}
            thumbColor={item.value ? COLORS.primary : COLORS.surface}
          />
        ) : (
          <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
        )}
      </View>
    </TouchableOpacity>
  );

  /**
   * 渲染设置分组
   */
  const renderSettingsSection = (section: { title: string; items: SettingItem[] }) => (
    <View key={section.title} style={styles.settingsSection}>
      <Text style={styles.sectionTitle}>{section.title}</Text>
      <View style={styles.sectionContent}>
        {section.items.map(renderSettingItem)}
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 头部 */}
      <LinearGradient colors={COLORS.gradient.primary} style={styles.header}>
        <Text style={styles.headerTitle}>个人资料</Text>
      </LinearGradient>

      {/* 内容区域 */}
      <View style={styles.content}>
        {/* 用户信息卡片 */}
        {renderUserCard()}

        {/* 统计信息 */}
        {renderStats()}

        {/* 设置分组 */}
        {settingsSections.map(renderSettingsSection)}

        {/* 退出登录按钮 */}
        <View style={styles.logoutContainer}>
          <CustomButton
            title="退出登录"
            onPress={handleLogout}
            variant="outline"
            style={styles.logoutButton}
            textStyle={styles.logoutButtonText}
            icon="log-out-outline"
            loading={isLoading}
          />
        </View>
      </View>

      {/* 加载指示器 */}
      {isLoading && <LoadingSpinner overlay />}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: 50,
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  content: {
    padding: SPACING.xl,
  },
  userCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.lg,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
  },
  userEmail: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  editButtonText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: COLORS.outline,
    marginHorizontal: SPACING.md,
  },
  settingsSection: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.md,
    marginLeft: SPACING.sm,
  },
  sectionContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.outline,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
  },
  settingSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  settingRight: {
    marginLeft: SPACING.md,
  },
  logoutContainer: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  logoutButton: {
    borderColor: COLORS.error,
  },
  logoutButtonText: {
    color: COLORS.error,
  },
});

export default ProfileScreen;
