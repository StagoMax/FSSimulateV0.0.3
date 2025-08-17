/**
 * 图像选择器组件
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  Modal,
  Dimensions,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePickerExpo from 'expo-image-picker';
import { COLORS, FONT_SIZES, SPACING, BORDER_RADIUS } from '../constants';
import CustomButton from './CustomButton';
import LoadingSpinner from './LoadingSpinner';

interface ImagePickerProps {
  onImageSelected: (imageUri: string) => void;
  selectedImage?: string;
  placeholder?: string;
  style?: ViewStyle;
  disabled?: boolean;
  aspectRatio?: [number, number];
  quality?: number;
  allowsEditing?: boolean;
  showPreview?: boolean;
  previewSize?: number;
}

const { width: screenWidth } = Dimensions.get('window');

/**
 * 图像选择器组件
 */
const ImagePicker: React.FC<ImagePickerProps> = ({
  onImageSelected,
  selectedImage,
  placeholder = '点击选择图片',
  style,
  disabled = false,
  aspectRatio = [1, 1],
  quality = 0.8,
  allowsEditing = true,
  showPreview = true,
  previewSize = 200,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  /**
   * 请求相机权限
   */
  const requestCameraPermission = async (): Promise<boolean> => {
    try {
      const { status } = await ImagePickerExpo.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          '权限需要',
          '需要相机权限才能拍照，请在设置中开启相机权限。',
          [
            { text: '取消', style: 'cancel' },
            { text: '去设置', onPress: () => ImagePickerExpo.requestCameraPermissionsAsync() },
          ],
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('请求相机权限失败:', error);
      return false;
    }
  };

  /**
   * 请求相册权限
   */
  const requestMediaLibraryPermission = async (): Promise<boolean> => {
    try {
      const { status } = await ImagePickerExpo.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          '权限需要',
          '需要相册权限才能选择照片，请在设置中开启相册权限。',
          [
            { text: '取消', style: 'cancel' },
            { text: '去设置', onPress: () => ImagePickerExpo.requestMediaLibraryPermissionsAsync() },
          ],
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('请求相册权限失败:', error);
      return false;
    }
  };

  /**
   * 拍照
   */
  const takePhoto = async () => {
    try {
      setIsModalVisible(false);
      setIsLoading(true);

      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        setIsLoading(false);
        return;
      }

      const result = await ImagePickerExpo.launchCameraAsync({
        mediaTypes: ImagePickerExpo.MediaTypeOptions.Images,
        allowsEditing,
        aspect: aspectRatio,
        quality,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        onImageSelected(result.assets[0].uri);
      }
    } catch (error) {
      console.error('拍照失败:', error);
      Alert.alert('错误', '拍照失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 从相册选择
   */
  const pickFromLibrary = async () => {
    try {
      setIsModalVisible(false);
      setIsLoading(true);

      const hasPermission = await requestMediaLibraryPermission();
      if (!hasPermission) {
        setIsLoading(false);
        return;
      }

      const result = await ImagePickerExpo.launchImageLibraryAsync({
        mediaTypes: ImagePickerExpo.MediaTypeOptions.Images,
        allowsEditing,
        aspect: aspectRatio,
        quality,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        onImageSelected(result.assets[0].uri);
      }
    } catch (error) {
      console.error('选择照片失败:', error);
      Alert.alert('错误', '选择照片失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 显示选择模态框
   */
  const showImagePicker = () => {
    if (disabled) return;
    setIsModalVisible(true);
  };

  /**
   * 移除图片
   */
  const removeImage = () => {
    Alert.alert(
      '确认删除',
      '确定要删除这张图片吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => onImageSelected(''),
        },
      ],
    );
  };

  /**
   * 渲染图片预览
   */
  const renderImagePreview = () => {
    if (!selectedImage || !showPreview) return null;

    return (
      <View style={styles.previewContainer}>
        <Image
          source={{ uri: selectedImage }}
          style={[
            styles.previewImage,
            {
              width: previewSize,
              height: previewSize,
            },
          ]}
          resizeMode="cover"
        />
        <TouchableOpacity
          style={styles.removeButton}
          onPress={removeImage}
          activeOpacity={0.8}
        >
          <Ionicons name="close-circle" size={24} color={COLORS.error} />
        </TouchableOpacity>
      </View>
    );
  };

  /**
   * 渲染选择按钮
   */
  const renderPickerButton = () => {
    if (selectedImage && showPreview) return null;

    return (
      <TouchableOpacity
        style={[styles.pickerButton, disabled && styles.disabledButton, style]}
        onPress={showImagePicker}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={disabled ? [COLORS.surfaceVariant, COLORS.surfaceVariant] : COLORS.gradient.primary}
          style={styles.gradientButton}
        >
          <Ionicons
            name="camera-outline"
            size={32}
            color={disabled ? COLORS.onSurfaceVariant : COLORS.onPrimary}
          />
          <Text
            style={[
              styles.placeholderText,
              { color: disabled ? COLORS.onSurfaceVariant : COLORS.onPrimary },
            ]}
          >
            {placeholder}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  /**
   * 渲染选择模态框
   */
  const renderModal = () => (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setIsModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>选择图片</Text>
          <Text style={styles.modalSubtitle}>请选择图片来源</Text>

          <View style={styles.optionsContainer}>
            <TouchableOpacity style={styles.option} onPress={takePhoto}>
              <View style={styles.optionIcon}>
                <Ionicons name="camera" size={24} color={COLORS.primary} />
              </View>
              <Text style={styles.optionText}>拍照</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.option} onPress={pickFromLibrary}>
              <View style={styles.optionIcon}>
                <Ionicons name="images" size={24} color={COLORS.primary} />
              </View>
              <Text style={styles.optionText}>从相册选择</Text>
            </TouchableOpacity>
          </View>

          <CustomButton
            title="取消"
            onPress={() => setIsModalVisible(false)}
            variant="outline"
            style={styles.cancelButton}
          />
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {renderImagePreview()}
      {renderPickerButton()}
      {renderModal()}

      {/* 加载指示器 */}
      {isLoading && (
        <LoadingSpinner
          overlay
          text="处理中..."
          variant="gradient"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },

  // 选择按钮样式
  pickerButton: {
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.outline,
    borderStyle: 'dashed',
  },
  disabledButton: {
    opacity: 0.5,
  },
  gradientButton: {
    paddingVertical: SPACING.xl * 2,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    minWidth: screenWidth - SPACING.xl * 2,
  },
  placeholderText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    marginTop: SPACING.md,
    textAlign: 'center',
  },

  // 预览样式
  previewContainer: {
    position: 'relative',
    marginBottom: SPACING.lg,
  },
  previewImage: {
    borderRadius: BORDER_RADIUS.lg,
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },

  // 模态框样式
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    width: '100%',
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.onSurface,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  modalSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },

  // 选项样式
  optionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: SPACING.xl,
  },
  option: {
    alignItems: 'center',
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primaryContainer,
    minWidth: 100,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  optionText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.onPrimaryContainer,
    textAlign: 'center',
  },

  // 取消按钮
  cancelButton: {
    marginTop: SPACING.md,
  },
});

export default ImagePicker;
