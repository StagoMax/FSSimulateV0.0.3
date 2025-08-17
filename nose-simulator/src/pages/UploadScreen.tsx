/**
 * 照片上传页面组件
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
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppDispatch, RootState } from '../store';
import { uploadImage } from '../store/slices/simulationSlice';
import { MainTabParamList, RootStackParamList } from '../navigation/AppNavigator';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from '../components/CustomButton';
import LoadingSpinner from '../components/LoadingSpinner';

const { width } = Dimensions.get('window');

type UploadScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Upload'>,
  NativeStackNavigationProp<RootStackParamList>
>;

/**
 * 照片上传页面组件
 */
const UploadScreen: React.FC = () => {
  const navigation = useNavigation<UploadScreenNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading } = useSelector((state: RootState) => state.simulation);

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<ImagePicker.ImagePickerAsset | null>(null);

  /**
   * 请求相机权限
   */
  const requestCameraPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        '权限需要',
        '需要相机权限才能拍照，请在设置中开启相机权限。',
        [{ text: '确定' }],
      );
      return false;
    }
    return true;
  };

  /**
   * 请求相册权限
   */
  const requestMediaLibraryPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        '权限需要',
        '需要相册权限才能选择照片，请在设置中开启相册权限。',
        [{ text: '确定' }],
      );
      return false;
    }
    return true;
  };

  /**
   * 拍照
   */
  const takePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setImageInfo(asset);
      }
    } catch (error) {
      console.error('拍照失败:', error);
      Alert.alert('错误', '拍照失败，请重试');
    }
  };

  /**
   * 从相册选择照片
   */
  const pickImage = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setImageInfo(asset);
      }
    } catch (error) {
      console.error('选择照片失败:', error);
      Alert.alert('错误', '选择照片失败，请重试');
    }
  };

  /**
   * 显示选择照片的选项
   */
  const showImagePickerOptions = () => {
    Alert.alert(
      '选择照片',
      '请选择获取照片的方式',
      [
        { text: '取消', style: 'cancel' },
        { text: '拍照', onPress: takePhoto },
        { text: '从相册选择', onPress: pickImage },
      ],
      { cancelable: true },
    );
  };

  /**
   * 重新选择照片
   */
  const resetImage = () => {
    setSelectedImage(null);
    setImageInfo(null);
  };

  /**
   * 开始模拟
   */
  const startSimulation = async () => {
    if (!selectedImage || !imageInfo) {
      Alert.alert('提示', '请先选择一张照片');
      return;
    }

    try {
      // 上传图片
      const uploadResult = await dispatch(uploadImage({
        uri: selectedImage,
        name: imageInfo.fileName || 'photo.jpg',
        type: 'image/jpeg',
      })).unwrap();

      // 导航到模拟页面
      navigation.navigate('Simulation', { imageUri: uploadResult.url });
    } catch (error: any) {
      Alert.alert('上传失败', error.message || '图片上传失败，请重试');
    }
  };

  /**
   * 渲染照片预览
   */
  const renderImagePreview = () => {
    if (!selectedImage) return null;

    return (
      <View style={styles.previewContainer}>
        <Image source={{ uri: selectedImage }} style={styles.previewImage} resizeMode="cover" />
        <TouchableOpacity style={styles.resetButton} onPress={resetImage}>
          <Ionicons name="close-circle" size={32} color={COLORS.error} />
        </TouchableOpacity>
      </View>
    );
  };

  /**
   * 渲染上传区域
   */
  const renderUploadArea = () => {
    if (selectedImage) return null;

    return (
      <TouchableOpacity
        style={styles.uploadArea}
        onPress={showImagePickerOptions}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={['rgba(99, 102, 241, 0.1)', 'rgba(99, 102, 241, 0.05)']}
          style={styles.uploadGradient}
        >
          <Ionicons name="cloud-upload-outline" size={64} color={COLORS.primary} />
          <Text style={styles.uploadTitle}>选择或拍摄照片</Text>
          <Text style={styles.uploadDescription}>
            点击此处选择照片或拍摄新照片{'\n'}
            建议使用清晰的正面照片
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 头部 */}
      <LinearGradient colors={COLORS.gradient.primary} style={styles.header}>
        <Text style={styles.headerTitle}>上传照片</Text>
        <Text style={styles.headerSubtitle}>选择一张清晰的正面照片开始模拟</Text>
      </LinearGradient>

      {/* 内容区域 */}
      <View style={styles.content}>
        {/* 上传区域或照片预览 */}
        {renderUploadArea()}
        {renderImagePreview()}

        {/* 操作按钮 */}
        {selectedImage && (
          <View style={styles.actionContainer}>
            <CustomButton
              title="重新选择"
              onPress={showImagePickerOptions}
              variant="outline"
              style={styles.actionButton}
              icon="camera-outline"
            />
            <CustomButton
              title="开始模拟"
              onPress={startSimulation}
              loading={isLoading}
              style={styles.actionButton}
              icon="play-outline"
            />
          </View>
        )}

        {/* 使用提示 */}
        <View style={styles.tipsContainer}>
          <Text style={styles.tipsTitle}>拍照建议</Text>

          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
            <Text style={styles.tipText}>使用正面照片，面部清晰可见</Text>
          </View>

          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
            <Text style={styles.tipText}>确保光线充足，避免阴影</Text>
          </View>

          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
            <Text style={styles.tipText}>保持自然表情，不要遮挡面部</Text>
          </View>

          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.success} />
            <Text style={styles.tipText}>照片分辨率建议在1080p以上</Text>
          </View>
        </View>

        {/* 隐私说明 */}
        <View style={styles.privacyContainer}>
          <Ionicons name="shield-checkmark-outline" size={24} color={COLORS.primary} />
          <View style={styles.privacyContent}>
            <Text style={styles.privacyTitle}>隐私保护</Text>
            <Text style={styles.privacyText}>
              您的照片将被安全加密存储，仅用于AI模拟分析。我们承诺不会将您的照片用于其他用途，您可以随时删除上传的照片。
            </Text>
          </View>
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
  uploadArea: {
    marginBottom: SPACING.xl,
  },
  uploadGradient: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    paddingVertical: SPACING.xxxl,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
  },
  uploadTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  uploadDescription: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  previewContainer: {
    position: 'relative',
    marginBottom: SPACING.xl,
    alignItems: 'center',
  },
  previewImage: {
    width: width - SPACING.xl * 2,
    height: (width - SPACING.xl * 2) * 4 / 3,
    borderRadius: BORDER_RADIUS.lg,
  },
  resetButton: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
  },
  actionContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  actionButton: {
    flex: 1,
  },
  tipsContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  tipsTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.md,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  tipText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  privacyContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  privacyContent: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.onSurface,
    marginBottom: SPACING.xs,
  },
  privacyText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});

export default UploadScreen;
