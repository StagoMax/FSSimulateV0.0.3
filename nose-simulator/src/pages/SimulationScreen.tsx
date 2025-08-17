/**
 * AI模拟页面组件
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Dimensions,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppDispatch, RootState } from '../store';
import { startSimulation, getSimulationResult } from '../store/slices/simulationSlice';
import { RootStackParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS, SIMULATION_TYPES } from '../constants';
import CustomButton from '../components/CustomButton';
import LoadingSpinner from '../components/LoadingSpinner';

const { width } = Dimensions.get('window');

type SimulationScreenRouteProp = RouteProp<RootStackParamList, 'Simulation'>;
type SimulationScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Simulation'>;

/**
 * 模拟类型选项
 */
const simulationOptions = [
  {
    id: SIMULATION_TYPES.SUBTLE,
    title: '微调',
    description: '轻微调整，保持自然',
    icon: 'leaf-outline',
    color: COLORS.success,
  },
  {
    id: SIMULATION_TYPES.MODERATE,
    title: '中度',
    description: '明显改善，平衡美观',
    icon: 'flower-outline',
    color: COLORS.primary,
  },
  {
    id: SIMULATION_TYPES.DRAMATIC,
    title: '显著',
    description: '大幅改变，追求完美',
    icon: 'diamond-outline',
    color: COLORS.warning,
  },
];

/**
 * AI模拟页面组件
 */
const SimulationScreen: React.FC = () => {
  const navigation = useNavigation<SimulationScreenNavigationProp>();
  const route = useRoute<SimulationScreenRouteProp>();
  const dispatch = useDispatch<AppDispatch>();

  const { isLoading, currentSimulation, error } = useSelector((state: RootState) => state.simulation);

  const [selectedType, setSelectedType] = useState<string>(SIMULATION_TYPES.MODERATE);
  const [simulationStarted, setSimulationStarted] = useState(false);
  const [progress, setProgress] = useState(0);

  const { imageUri } = route.params;

  /**
   * 模拟进度动画
   */
  useEffect(() => {
    if (simulationStarted && isLoading) {
      const interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) {
            clearInterval(interval);
            return 90;
          }
          return prev + Math.random() * 10;
        });
      }, 500);

      return () => clearInterval(interval);
    }
  }, [simulationStarted, isLoading]);

  /**
   * 监听模拟完成
   */
  useEffect(() => {
    if (currentSimulation && simulationStarted) {
      setProgress(100);
      setTimeout(() => {
        setSimulationStarted(false);
        setProgress(0);
      }, 1000);
    }
  }, [currentSimulation, simulationStarted]);

  /**
   * 开始AI模拟
   */
  const handleStartSimulation = async () => {
    try {
      setSimulationStarted(true);
      setProgress(0);

      const result = await dispatch(startSimulation({
        imageUrl: imageUri,
        simulationType: selectedType,
      })).unwrap();

      // 获取模拟结果
      await dispatch(getSimulationResult(result.id)).unwrap();
    } catch (error: any) {
      setSimulationStarted(false);
      setProgress(0);
      Alert.alert('模拟失败', error.message || 'AI模拟过程中出现错误，请重试');
    }
  };

  /**
   * 保存结果
   */
  const handleSaveResult = () => {
    Alert.alert(
      '保存成功',
      '模拟结果已保存到您的历史记录中',
      [
        { text: '查看历史', onPress: () => navigation.navigate('MainTab', { screen: 'History' }) },
        { text: '继续模拟', onPress: () => navigation.goBack() },
      ],
    );
  };

  /**
   * 分享结果
   */
  const handleShareResult = () => {
    Alert.alert('分享功能', '分享功能即将上线，敬请期待！');
  };

  /**
   * 渲染模拟类型选择
   */
  const renderSimulationTypes = () => {
    if (simulationStarted || currentSimulation) return null;

    return (
      <View style={styles.typesContainer}>
        <Text style={styles.sectionTitle}>选择模拟程度</Text>
        <View style={styles.typesList}>
          {simulationOptions.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.typeOption,
                selectedType === option.id && styles.typeOptionSelected,
              ]}
              onPress={() => setSelectedType(option.id)}
              activeOpacity={0.8}
            >
              <View style={[styles.typeIcon, { backgroundColor: `${option.color}20` }]}>
                <Ionicons name={option.icon as any} size={24} color={option.color} />
              </View>
              <View style={styles.typeContent}>
                <Text style={[
                  styles.typeTitle,
                  selectedType === option.id && styles.typeTextSelected,
                ]}>
                  {option.title}
                </Text>
                <Text style={[
                  styles.typeDescription,
                  selectedType === option.id && styles.typeTextSelected,
                ]}>
                  {option.description}
                </Text>
              </View>
              {selectedType === option.id && (
                <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  /**
   * 渲染模拟进度
   */
  const renderSimulationProgress = () => {
    if (!simulationStarted) return null;

    return (
      <View style={styles.progressContainer}>
        <Text style={styles.progressTitle}>AI正在分析您的照片...</Text>
        <View style={styles.progressBar}>
          <LinearGradient
            colors={COLORS.gradient.primary}
            style={[styles.progressFill, { width: `${progress}%` }]}
          />
        </View>
        <Text style={styles.progressText}>{Math.round(progress)}%</Text>

        <View style={styles.progressSteps}>
          <View style={styles.progressStep}>
            <Ionicons
              name={progress > 20 ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={progress > 20 ? COLORS.success : COLORS.textSecondary}
            />
            <Text style={styles.progressStepText}>图像分析</Text>
          </View>
          <View style={styles.progressStep}>
            <Ionicons
              name={progress > 50 ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={progress > 50 ? COLORS.success : COLORS.textSecondary}
            />
            <Text style={styles.progressStepText}>AI建模</Text>
          </View>
          <View style={styles.progressStep}>
            <Ionicons
              name={progress > 80 ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={progress > 80 ? COLORS.success : COLORS.textSecondary}
            />
            <Text style={styles.progressStepText}>效果生成</Text>
          </View>
        </View>
      </View>
    );
  };

  /**
   * 渲染模拟结果
   */
  const renderSimulationResult = () => {
    if (!currentSimulation || simulationStarted) return null;

    return (
      <View style={styles.resultContainer}>
        <Text style={styles.sectionTitle}>模拟结果</Text>

        {/* 对比图片 */}
        <View style={styles.comparisonContainer}>
          <View style={styles.imageContainer}>
            <Image source={{ uri: imageUri }} style={styles.comparisonImage} resizeMode="cover" />
            <Text style={styles.imageLabel}>原图</Text>
          </View>

          <View style={styles.vsContainer}>
            <Text style={styles.vsText}>VS</Text>
          </View>

          <View style={styles.imageContainer}>
            <Image
              source={{ uri: currentSimulation.resultImageUrl }}
              style={styles.comparisonImage}
              resizeMode="cover"
            />
            <Text style={styles.imageLabel}>模拟效果</Text>
          </View>
        </View>

        {/* 分析报告 */}
        {currentSimulation.analysis && (
          <View style={styles.analysisContainer}>
            <Text style={styles.analysisTitle}>AI分析报告</Text>
            <Text style={styles.analysisText}>{currentSimulation.analysis}</Text>
          </View>
        )}

        {/* 操作按钮 */}
        <View style={styles.resultActions}>
          <CustomButton
            title="保存结果"
            onPress={handleSaveResult}
            style={styles.resultButton}
            icon="save-outline"
          />
          <CustomButton
            title="分享"
            onPress={handleShareResult}
            variant="outline"
            style={styles.resultButton}
            icon="share-outline"
          />
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 头部 */}
      <LinearGradient colors={COLORS.gradient.primary} style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.surface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>AI模拟</Text>
        <Text style={styles.headerSubtitle}>让AI为您预测整形效果</Text>
      </LinearGradient>

      {/* 内容区域 */}
      <View style={styles.content}>
        {/* 原始图片 */}
        <View style={styles.originalImageContainer}>
          <Image source={{ uri: imageUri }} style={styles.originalImage} resizeMode="cover" />
        </View>

        {/* 模拟类型选择 */}
        {renderSimulationTypes()}

        {/* 模拟进度 */}
        {renderSimulationProgress()}

        {/* 模拟结果 */}
        {renderSimulationResult()}

        {/* 开始按钮 */}
        {!simulationStarted && !currentSimulation && (
          <CustomButton
            title="开始AI模拟"
            onPress={handleStartSimulation}
            loading={isLoading}
            style={styles.startButton}
            icon="play-outline"
          />
        )}
      </View>

      {/* 加载指示器 */}
      {isLoading && !simulationStarted && <LoadingSpinner overlay />}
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
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: SPACING.xl,
    top: 50,
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    marginBottom: SPACING.sm,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  content: {
    padding: SPACING.xl,
  },
  originalImageContainer: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  originalImage: {
    width: width - SPACING.xl * 2,
    height: (width - SPACING.xl * 2) * 4 / 3,
    borderRadius: BORDER_RADIUS.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.lg,
  },
  typesContainer: {
    marginBottom: SPACING.xl,
  },
  typesList: {
    gap: SPACING.md,
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  typeOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: `${COLORS.primary}10`,
  },
  typeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  typeContent: {
    flex: 1,
  },
  typeTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
  },
  typeDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  typeTextSelected: {
    color: COLORS.primary,
  },
  progressContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  progressTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.lg,
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: 4,
    marginBottom: SPACING.md,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: SPACING.lg,
  },
  progressSteps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  progressStep: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  progressStepText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  resultContainer: {
    marginBottom: SPACING.xl,
  },
  comparisonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xl,
    gap: SPACING.md,
  },
  imageContainer: {
    flex: 1,
    alignItems: 'center',
  },
  comparisonImage: {
    width: '100%',
    aspectRatio: 3/4,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.sm,
  },
  imageLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  vsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
  },
  vsText: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  analysisContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  analysisTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.sm,
  },
  analysisText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  resultActions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  resultButton: {
    flex: 1,
  },
  startButton: {
    marginTop: SPACING.lg,
  },
});

export default SimulationScreen;
