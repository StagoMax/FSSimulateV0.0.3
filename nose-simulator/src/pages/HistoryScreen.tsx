/**
 * 历史记录页面组件
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppDispatch, RootState } from '../store';
import { getSimulationHistory, deleteSimulation } from '../store/slices/simulationSlice';
import { MainTabParamList, RootStackParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import LoadingSpinner from '../components/LoadingSpinner';
import CustomButton from '../components/CustomButton';

const { width } = Dimensions.get('window');
const ITEM_WIDTH = (width - SPACING.xl * 3) / 2;

type HistoryScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'History'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface SimulationItem {
  id: string;
  originalImageUrl: string;
  resultImageUrl: string;
  simulationType: string;
  createdAt: string;
  analysis?: string;
}

/**
 * 历史记录页面组件
 */
const HistoryScreen: React.FC = () => {
  const navigation = useNavigation<HistoryScreenNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  const { history: userSimulations = [], loading: isLoading } = useSelector((state: RootState) => state.simulation);

  const [refreshing, setRefreshing] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  /**
   * 页面聚焦时刷新数据
   */
  useFocusEffect(
    useCallback(() => {
      loadSimulations();
    }, []),
  );

  /**
   * 加载模拟历史
   */
  const loadSimulations = async () => {
    try {
      await dispatch(getSimulationHistory()).unwrap();
    } catch (error: any) {
      console.error('加载历史记录失败:', error);
    }
  };

  /**
   * 下拉刷新
   */
  const onRefresh = async () => {
    setRefreshing(true);
    await loadSimulations();
    setRefreshing(false);
  };

  /**
   * 格式化日期
   */
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      return '今天';
    } else if (diffDays === 2) {
      return '昨天';
    } else if (diffDays <= 7) {
      return `${diffDays - 1}天前`;
    } else {
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  };

  /**
   * 获取模拟类型显示名称
   */
  const getSimulationTypeName = (type: string): string => {
    switch (type) {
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
   * 切换选择模式
   */
  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedItems([]);
  };

  /**
   * 切换项目选择状态
   */
  const toggleItemSelection = (itemId: string) => {
    setSelectedItems(prev => {
      if (prev.includes(itemId)) {
        return prev.filter(id => id !== itemId);
      } else {
        return [...prev, itemId];
      }
    });
  };

  /**
   * 全选/取消全选
   */
  const toggleSelectAll = () => {
    const simulations = userSimulations || [];
    if (selectedItems.length === simulations.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(simulations.map(item => item.id));
    }
  };

  /**
   * 删除选中的项目
   */
  const deleteSelectedItems = () => {
    Alert.alert(
      '确认删除',
      `确定要删除选中的 ${selectedItems.length} 个模拟记录吗？此操作不可撤销。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              for (const itemId of selectedItems) {
                await dispatch(deleteSimulation(itemId)).unwrap();
              }
              setSelectedItems([]);
              setIsSelectionMode(false);
              Alert.alert('删除成功', '选中的模拟记录已删除');
            } catch (error: any) {
              Alert.alert('删除失败', error.message || '删除过程中出现错误');
            }
          },
        },
      ],
    );
  };

  /**
   * 查看模拟详情
   */
  const viewSimulationDetail = (item: SimulationItem) => {
    if (isSelectionMode) {
      toggleItemSelection(item.id);
      return;
    }

    // 导航到详情页面（这里可以创建一个详情页面）
    Alert.alert(
      '模拟详情',
      `模拟类型: ${getSimulationTypeName(item.simulationType)}\n创建时间: ${formatDate(item.createdAt)}${item.analysis ? `\n\nAI分析: ${item.analysis}` : ''}`,
      [
        { text: '关闭' },
        { text: '重新模拟', onPress: () => navigation.navigate('Simulation', { imageUri: item.originalImageUrl }) },
      ],
    );
  };

  /**
   * 渲染历史记录项
   */
  const renderHistoryItem = ({ item }: { item: SimulationItem }) => {
    const isSelected = selectedItems.includes(item.id);

    return (
      <TouchableOpacity
        style={[
          styles.historyItem,
          isSelected && styles.historyItemSelected,
        ]}
        onPress={() => viewSimulationDetail(item)}
        onLongPress={() => {
          if (!isSelectionMode) {
            setIsSelectionMode(true);
            toggleItemSelection(item.id);
          }
        }}
        activeOpacity={0.8}
      >
        {/* 选择指示器 */}
        {isSelectionMode && (
          <View style={styles.selectionIndicator}>
            <Ionicons
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={isSelected ? COLORS.primary : COLORS.textSecondary}
            />
          </View>
        )}

        {/* 对比图片 */}
        <View style={styles.imageComparison}>
          <Image
            source={{ uri: item.originalImageUrl }}
            style={styles.comparisonImage}
            resizeMode="cover"
          />
          <View style={styles.arrowContainer}>
            <Ionicons name="arrow-forward" size={16} color={COLORS.primary} />
          </View>
          <Image
            source={{ uri: item.resultImageUrl }}
            style={styles.comparisonImage}
            resizeMode="cover"
          />
        </View>

        {/* 信息 */}
        <View style={styles.itemInfo}>
          <Text style={styles.itemType}>{getSimulationTypeName(item.simulationType)}</Text>
          <Text style={styles.itemDate}>{formatDate(item.createdAt)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  /**
   * 渲染空状态
   */
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="time-outline" size={64} color={COLORS.textSecondary} />
      <Text style={styles.emptyTitle}>暂无历史记录</Text>
      <Text style={styles.emptyDescription}>
        您还没有进行过任何模拟{'\n'}
        点击下方按钮开始您的第一次模拟
      </Text>
      <CustomButton
        title="开始模拟"
        onPress={() => navigation.navigate('Upload')}
        style={styles.emptyButton}
        icon="camera-outline"
      />
    </View>
  );

  /**
   * 渲染选择模式工具栏
   */
  const renderSelectionToolbar = () => {
    if (!isSelectionMode) return null;

    return (
      <View style={styles.selectionToolbar}>
        <TouchableOpacity
          style={styles.toolbarButton}
          onPress={toggleSelectAll}
        >
          <Ionicons
            name={selectedItems.length === userSimulations.length ? 'checkbox' : 'square-outline'}
            size={20}
            color={COLORS.primary}
          />
          <Text style={styles.toolbarButtonText}>
            {selectedItems.length === (userSimulations || []).length ? '取消全选' : '全选'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.selectionCount}>
          已选择 {selectedItems.length} 项
        </Text>

        <TouchableOpacity
          style={[styles.toolbarButton, selectedItems.length === 0 && styles.toolbarButtonDisabled]}
          onPress={deleteSelectedItems}
          disabled={selectedItems.length === 0}
        >
          <Ionicons
            name="trash-outline"
            size={20}
            color={selectedItems.length === 0 ? COLORS.textSecondary : COLORS.error}
          />
          <Text style={[
            styles.toolbarButtonText,
            selectedItems.length === 0 ? styles.toolbarButtonTextDisabled : { color: COLORS.error },
          ]}>
            删除
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 头部 */}
      <LinearGradient colors={COLORS.gradient.primary} style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>历史记录</Text>
            <Text style={styles.headerSubtitle}>
              {(userSimulations || []).length > 0 ? `共 ${(userSimulations || []).length} 条记录` : '暂无记录'}
            </Text>
          </View>

          {(userSimulations || []).length > 0 && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={toggleSelectionMode}
            >
              <Ionicons
                name={isSelectionMode ? 'close' : 'ellipsis-vertical'}
                size={24}
                color={COLORS.surface}
              />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* 选择模式工具栏 */}
      {renderSelectionToolbar()}

      {/* 内容区域 */}
      <View style={styles.content}>
        {isLoading && !refreshing ? (
          <LoadingSpinner />
        ) : (userSimulations || []).length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={userSimulations || []}
            renderItem={renderHistoryItem}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[COLORS.primary]}
                tintColor={COLORS.primary}
              />
            }
          />
        )}
      </View>
    </View>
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
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  headerButton: {
    padding: SPACING.sm,
  },
  selectionToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.outline,
  },
  toolbarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  toolbarButtonDisabled: {
    opacity: 0.5,
  },
  toolbarButtonText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },
  toolbarButtonTextDisabled: {
    color: COLORS.textSecondary,
  },
  selectionCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  content: {
    flex: 1,
  },
  listContent: {
    padding: SPACING.lg,
  },
  row: {
    justifyContent: 'space-between',
  },
  historyItem: {
    width: ITEM_WIDTH,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  historyItemSelected: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  selectionIndicator: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    zIndex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  imageComparison: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm,
  },
  comparisonImage: {
    width: (ITEM_WIDTH - SPACING.sm * 2 - 20) / 2,
    height: (ITEM_WIDTH - SPACING.sm * 2 - 20) / 2 * 4 / 3,
    borderRadius: BORDER_RADIUS.sm,
  },
  arrowContainer: {
    width: 20,
    alignItems: 'center',
  },
  itemInfo: {
    padding: SPACING.md,
    paddingTop: SPACING.sm,
  },
  itemType: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
  },
  itemDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  emptyDescription: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  emptyButton: {
    minWidth: 150,
  },
});

export default HistoryScreen;
