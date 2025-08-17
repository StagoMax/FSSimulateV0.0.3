/**
 * 模拟结果展示组件
 */

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Alert,
  Share,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import ViewShot from 'react-native-view-shot';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from './CustomButton';
import LoadingSpinner from './LoadingSpinner';

interface SimulationResultProps {
  originalImage: string;
  resultImage: string;
  simulationType: 'subtle' | 'moderate' | 'dramatic';
  analysisReport?: {
    confidence: number;
    improvements: string[];
    recommendations: string[];
    technicalDetails: {
      processingTime: number;
      modelVersion: string;
      accuracy: number;
    };
  };
  onSave?: () => void;
  onShare?: () => void;
  onRetry?: () => void;
  style?: ViewStyle;
  showAnalysis?: boolean;
  showActions?: boolean;
}

const { width: screenWidth } = Dimensions.get('window');
const imageWidth = (screenWidth - SPACING.xl * 3) / 2;

/**
 * 模拟结果展示组件
 */
const SimulationResult: React.FC<SimulationResultProps> = ({
  originalImage,
  resultImage,
  simulationType,
  analysisReport,
  onSave,
  onShare,
  onRetry,
  style,
  showAnalysis = true,
  showActions = true,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [showComparison, setShowComparison] = useState(true);
  const viewShotRef = useRef<ViewShot>(null);

  /**
   * 获取模拟类型显示文本
   */
  const getSimulationTypeText = () => {
    switch (simulationType) {
      case 'subtle':
        return '微调';
      case 'moderate':
        return '中度';
      case 'dramatic':
        return '显著';
      default:
        return '未知';
    }
  };

  /**
   * 获取模拟类型颜色
   */
  const getSimulationTypeColor = () => {
    switch (simulationType) {
      case 'subtle':
        return COLORS.success;
      case 'moderate':
        return COLORS.warning;
      case 'dramatic':
        return COLORS.error;
      default:
        return COLORS.primary;
    }
  };

  /**
   * 保存图片到相册
   */
  const saveToGallery = async () => {
    try {
      setIsLoading(true);

      // 请求媒体库权限
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限需要', '需要相册权限才能保存图片');
        return;
      }

      // 截图保存
      if (viewShotRef.current) {
        const uri = await viewShotRef.current.capture();
        await MediaLibrary.saveToLibraryAsync(uri);
        Alert.alert('保存成功', '图片已保存到相册');
        onSave?.();
      } else {
        // 直接保存结果图片
        await MediaLibrary.saveToLibraryAsync(resultImage);
        Alert.alert('保存成功', '图片已保存到相册');
        onSave?.();
      }
    } catch (error) {
      console.error('保存图片失败:', error);
      Alert.alert('保存失败', '保存图片失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 分享结果
   */
  const shareResult = async () => {
    try {
      setIsLoading(true);

      let shareUri = resultImage;

      // 如果有截图组件，先截图
      if (viewShotRef.current) {
        shareUri = await viewShotRef.current.capture();
      }

      await Share.share({
        message: `看看我的鼻整形模拟效果！使用${getSimulationTypeText()}调整方案。`,
        url: shareUri,
      });

      onShare?.();
    } catch (error) {
      console.error('分享失败:', error);
      Alert.alert('分享失败', '分享失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 渲染对比视图
   */
  const renderComparisonView = () => (
    <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 0.9 }}>
      <View style={styles.comparisonContainer}>
        {/* 标题 */}
        <View style={styles.titleContainer}>
          <Text style={styles.title}>模拟结果对比</Text>
          <View style={[styles.typeBadge, { backgroundColor: `${getSimulationTypeColor()}20` }]}>
            <Text style={[styles.typeText, { color: getSimulationTypeColor() }]}>
              {getSimulationTypeText()}调整
            </Text>
          </View>
        </View>

        {/* 图片对比 */}
        <View style={styles.imagesContainer}>
          <View style={styles.imageWrapper}>
            <Image source={{ uri: originalImage }} style={styles.image} resizeMode="cover" />
            <Text style={styles.imageLabel}>原图</Text>
          </View>

          <View style={styles.divider}>
            <Ionicons name="arrow-forward" size={24} color={COLORS.primary} />
          </View>

          <View style={styles.imageWrapper}>
            <Image source={{ uri: resultImage }} style={styles.image} resizeMode="cover" />
            <Text style={styles.imageLabel}>模拟效果</Text>
          </View>
        </View>

        {/* 置信度 */}
        {analysisReport && (
          <View style={styles.confidenceContainer}>
            <Text style={styles.confidenceLabel}>AI置信度</Text>
            <View style={styles.confidenceBar}>
              <LinearGradient
                colors={[COLORS.success, COLORS.warning, COLORS.error]}
                style={[
                  styles.confidenceProgress,
                  { width: `${analysisReport.confidence}%` },
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              />
            </View>
            <Text style={styles.confidenceValue}>{analysisReport.confidence}%</Text>
          </View>
        )}
      </View>
    </ViewShot>
  );

  /**
   * 渲染单图视图
   */
  const renderSingleView = () => (
    <View style={styles.singleContainer}>
      <Image source={{ uri: showComparison ? originalImage : resultImage }} style={styles.singleImage} resizeMode="cover" />
      <View style={styles.switchContainer}>
        <TouchableOpacity
          style={[styles.switchButton, showComparison && styles.activeSwitch]}
          onPress={() => setShowComparison(true)}
        >
          <Text style={[styles.switchText, showComparison && styles.activeSwitchText]}>原图</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switchButton, !showComparison && styles.activeSwitch]}
          onPress={() => setShowComparison(false)}
        >
          <Text style={[styles.switchText, !showComparison && styles.activeSwitchText]}>效果图</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  /**
   * 渲染分析报告
   */
  const renderAnalysisReport = () => {
    if (!showAnalysis || !analysisReport) return null;

    return (
      <View style={styles.analysisContainer}>
        <Text style={styles.analysisTitle}>AI分析报告</Text>

        {/* 改进点 */}
        {analysisReport.improvements.length > 0 && (
          <View style={styles.analysisSection}>
            <Text style={styles.sectionTitle}>主要改进</Text>
            {analysisReport.improvements.map((improvement, index) => (
              <View key={index} style={styles.listItem}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                <Text style={styles.listText}>{improvement}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 建议 */}
        {analysisReport.recommendations.length > 0 && (
          <View style={styles.analysisSection}>
            <Text style={styles.sectionTitle}>专业建议</Text>
            {analysisReport.recommendations.map((recommendation, index) => (
              <View key={index} style={styles.listItem}>
                <Ionicons name="bulb" size={16} color={COLORS.warning} />
                <Text style={styles.listText}>{recommendation}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 技术详情 */}
        <View style={styles.technicalDetails}>
          <Text style={styles.sectionTitle}>技术详情</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>处理时间:</Text>
            <Text style={styles.detailValue}>{analysisReport.technicalDetails.processingTime}秒</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>模型版本:</Text>
            <Text style={styles.detailValue}>{analysisReport.technicalDetails.modelVersion}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>准确度:</Text>
            <Text style={styles.detailValue}>{analysisReport.technicalDetails.accuracy}%</Text>
          </View>
        </View>
      </View>
    );
  };

  /**
   * 渲染操作按钮
   */
  const renderActions = () => {
    if (!showActions) return null;

    return (
      <View style={styles.actionsContainer}>
        <CustomButton
          title="保存到相册"
          onPress={saveToGallery}
          icon="download-outline"
          variant="primary"
          style={styles.actionButton}
          loading={isLoading}
        />

        <CustomButton
          title="分享结果"
          onPress={shareResult}
          icon="share-outline"
          variant="outline"
          style={styles.actionButton}
          loading={isLoading}
        />

        {onRetry && (
          <CustomButton
            title="重新模拟"
            onPress={onRetry}
            icon="refresh-outline"
            variant="text"
            style={styles.actionButton}
          />
        )}
      </View>
    );
  };

  return (
    <ScrollView style={[styles.container, style]} showsVerticalScrollIndicator={false}>
      {renderComparisonView()}
      {renderAnalysisReport()}
      {renderActions()}

      {/* 加载指示器 */}
      {isLoading && (
        <LoadingSpinner
          overlay
          text="处理中..."
          variant="gradient"
        />
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // 对比视图样式
  comparisonContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    margin: SPACING.md,
  },
  titleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.onSurface,
  },
  typeBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  typeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },

  // 图片对比样式
  imagesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  imageWrapper: {
    alignItems: 'center',
  },
  image: {
    width: imageWidth,
    height: imageWidth,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.sm,
  },
  imageLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
    fontWeight: '500',
  },
  divider: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: SPACING.sm,
  },

  // 置信度样式
  confidenceContainer: {
    alignItems: 'center',
  },
  confidenceLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
    marginBottom: SPACING.xs,
  },
  confidenceBar: {
    width: '100%',
    height: 8,
    backgroundColor: COLORS.outline,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: SPACING.xs,
  },
  confidenceProgress: {
    height: '100%',
    borderRadius: 4,
  },
  confidenceValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  // 单图视图样式
  singleContainer: {
    alignItems: 'center',
    padding: SPACING.lg,
  },
  singleImage: {
    width: screenWidth - SPACING.xl * 2,
    height: screenWidth - SPACING.xl * 2,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.lg,
  },
  switchContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.outline,
    borderRadius: BORDER_RADIUS.md,
    padding: 2,
  },
  switchButton: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
  },
  activeSwitch: {
    backgroundColor: COLORS.primary,
  },
  switchText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
    fontWeight: '500',
  },
  activeSwitchText: {
    color: COLORS.onPrimary,
  },

  // 分析报告样式
  analysisContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    margin: SPACING.md,
  },
  analysisTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.onSurface,
    marginBottom: SPACING.lg,
  },
  analysisSection: {
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.md,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
  },
  listText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
    marginLeft: SPACING.sm,
    lineHeight: 20,
  },

  // 技术详情样式
  technicalDetails: {
    backgroundColor: COLORS.surfaceVariant,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  detailLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
  },
  detailValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.onSurface,
  },

  // 操作按钮样式
  actionsContainer: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  actionButton: {
    marginBottom: SPACING.sm,
  },
});

export default SimulationResult;
