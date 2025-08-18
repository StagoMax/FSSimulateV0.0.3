/**
 * 主页组件
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppDispatch, RootState } from '../store';
import { getSimulationHistory } from '../store/slices/simulationSlice';
import { MainTabParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from '../components/CustomButton';

const { width } = Dimensions.get('window');

type HomeScreenNavigationProp = BottomTabNavigationProp<MainTabParamList, 'Home'>;

/**
 * 功能卡片数据
 */
const FEATURE_CARDS = [
  {
    id: 'upload',
    title: '上传照片',
    description: '选择或拍摄您的照片',
    icon: 'camera-outline',
    color: COLORS.primary,
    route: 'Upload' as keyof MainTabParamList,
  },
  {
    id: 'history',
    title: '历史记录',
    description: '查看您的模拟历史',
    icon: 'time-outline',
    color: COLORS.secondary,
    route: 'History' as keyof MainTabParamList,
  },
  {
    id: 'profile',
    title: '个人资料',
    description: '管理您的账户信息',
    icon: 'person-outline',
    color: COLORS.accent,
    route: 'Profile' as keyof MainTabParamList,
  },
];

/**
 * 主页组件
 */
const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const { history: simulations = [], loading: isLoading } = useSelector((state: RootState) => state.simulation);

  useEffect(() => {
    // 获取用户的模拟历史
    dispatch(getSimulationHistory());
  }, [dispatch]);

  /**
   * 导航到指定页面
   */
  const navigateToScreen = (route: keyof MainTabParamList) => {
    navigation.navigate(route);
  };

  /**
   * 开始新的模拟
   */
  const startNewSimulation = () => {
    navigation.navigate('Upload');
  };

  /**
   * 渲染功能卡片
   */
  const renderFeatureCard = (item: typeof FEATURE_CARDS[0]) => (
    <TouchableOpacity
      key={item.id}
      style={styles.featureCard}
      onPress={() => navigateToScreen(item.route)}
      activeOpacity={0.8}
    >
      <View style={[styles.featureIconContainer, { backgroundColor: item.color }]}>
        <Ionicons name={item.icon as any} size={32} color={COLORS.surface} />
      </View>
      <Text style={styles.featureTitle}>{item.title}</Text>
      <Text style={styles.featureDescription}>{item.description}</Text>
    </TouchableOpacity>
  );

  /**
   * 渲染统计信息
   */
  const renderStats = () => {
    const simulationsArray = simulations || [];
    const totalSimulations = simulationsArray.length;
    const recentSimulations = simulationsArray.filter(
      sim => new Date(sim.created_at).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000,
    ).length;

    return (
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{totalSimulations}</Text>
          <Text style={styles.statLabel}>总模拟次数</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{recentSimulations}</Text>
          <Text style={styles.statLabel}>本周模拟</Text>
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 头部欢迎区域 */}
      <LinearGradient colors={COLORS.gradient.primary} style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeText}>欢迎回来</Text>
            <Text style={styles.userName}>{user?.user_metadata?.full_name || user?.email || '用户'}</Text>
          </View>
          <TouchableOpacity style={styles.avatarContainer}>
            <Ionicons name="person" size={24} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {/* 统计信息 */}
        {renderStats()}
      </LinearGradient>

      {/* 主要操作区域 */}
      <View style={styles.content}>
        {/* 快速开始 */}
        <View style={styles.quickStartContainer}>
          <Text style={styles.sectionTitle}>开始新的模拟</Text>
          <Text style={styles.sectionDescription}>
            上传您的照片，体验AI驱动的鼻整形模拟效果
          </Text>
          <CustomButton
            title="立即开始"
            onPress={startNewSimulation}
            style={styles.startButton}
            icon="camera-outline"
          />
        </View>

        {/* 功能卡片 */}
        <View style={styles.featuresContainer}>
          <Text style={styles.sectionTitle}>功能导航</Text>
          <View style={styles.featureGrid}>
            {FEATURE_CARDS.map(renderFeatureCard)}
          </View>
        </View>

        {/* 最近活动 */}
        {(simulations || []).length > 0 && (
          <View style={styles.recentContainer}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近活动</Text>
              <TouchableOpacity onPress={() => navigateToScreen('History')}>
                <Text style={styles.viewAllText}>查看全部</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentList}
            >
              {(simulations || []).slice(0, 5).map((simulation) => (
                <TouchableOpacity
                  key={simulation.id}
                  style={styles.recentItem}
                  activeOpacity={0.8}
                >
                  <Image
                    source={{ uri: simulation.original_image_url }}
                    style={styles.recentImage}
                    resizeMode="cover"
                  />
                  <Text style={styles.recentDate}>
                    {new Date(simulation.created_at).toLocaleDateString('zh-CN')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 使用提示 */}
        <View style={styles.tipsContainer}>
          <Text style={styles.sectionTitle}>使用提示</Text>
          <View style={styles.tipItem}>
            <Ionicons name="bulb-outline" size={20} color={COLORS.primary} />
            <Text style={styles.tipText}>选择清晰的正面照片可以获得更好的模拟效果</Text>
          </View>
          <View style={styles.tipItem}>
            <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
            <Text style={styles.tipText}>您的照片将被安全加密存储，隐私得到保护</Text>
          </View>
          <View style={styles.tipItem}>
            <Ionicons name="star-outline" size={20} color={COLORS.primary} />
            <Text style={styles.tipText}>AI模拟结果仅供参考，实际效果请咨询专业医生</Text>
          </View>
        </View>
      </View>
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
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  welcomeContainer: {
    flex: 1,
  },
  welcomeText: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: SPACING.xs,
  },
  userName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: SPACING.lg,
  },
  content: {
    padding: SPACING.xl,
  },
  quickStartContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    marginBottom: SPACING.xl,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.onSurface,
    marginBottom: SPACING.sm,
  },
  sectionDescription: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: SPACING.lg,
  },
  startButton: {
    marginTop: SPACING.md,
  },
  featuresContainer: {
    marginBottom: SPACING.xl,
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
  },
  featureCard: {
    width: (width - SPACING.xl * 2 - SPACING.md) / 2,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  featureIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  featureTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  featureDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  recentContainer: {
    marginBottom: SPACING.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  viewAllText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '500',
  },
  recentList: {
    paddingRight: SPACING.xl,
  },
  recentItem: {
    marginRight: SPACING.md,
    alignItems: 'center',
  },
  recentImage: {
    width: 80,
    height: 80,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.sm,
  },
  recentDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  tipsContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  tipText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});

export default HomeScreen;
