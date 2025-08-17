/**
 * 鼻整形模拟器主应用文件
 * 集成导航、状态管理、错误处理和主题配置
 */

import React, { useEffect } from 'react';
import { StatusBar, Platform, LogBox } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';

// 导入store和持久化配置
import { store, persistor } from './src/store';

// 导入导航器
import AppNavigator from './src/navigation/AppNavigator';

// 导入全局组件
import ErrorBoundary from './src/components/ErrorBoundary';
import Toast from './src/components/Toast';
import Modal from './src/components/Modal';
import BottomSheet from './src/components/BottomSheet';
import LoadingSpinner from './src/components/LoadingSpinner';

// 导入常量
import { COLORS } from './src/constants';

// 导入错误处理
import ErrorHandler from './src/utils/errorHandler';

// 忽略特定警告
LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
  'AsyncStorage has been extracted from react-native',
  'Require cycle:',
]);

// 防止启动画面自动隐藏
SplashScreen.preventAutoHideAsync();

/**
 * 主应用组件
 */
export default function App() {
  // 加载字体
  const [fontsLoaded] = useFonts({
    // 这里可以添加自定义字体
    // 'CustomFont-Regular': require('./assets/fonts/CustomFont-Regular.ttf'),
  });

  /**
   * 应用初始化
   */
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // 等待字体加载完成
        if (fontsLoaded) {
          // 隐藏启动画面
          await SplashScreen.hideAsync();
        }
      } catch (error) {
        ErrorHandler.handle(error, false, 'App initialization');
      }
    };

    initializeApp();
  }, [fontsLoaded]);

  /**
   * 全局错误处理
   * 注意：React Native环境中不支持window对象，错误处理通过ErrorBoundary组件实现
   */
  useEffect(() => {
    // React Native环境中的错误处理主要通过ErrorBoundary组件实现
    // 这里可以添加其他初始化逻辑
    console.log('App initialized successfully');
  }, []);

  // 如果字体还未加载完成，显示加载界面
  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <LoadingSpinner
          visible={true}
          text="正在加载应用..."
          overlay={true}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <ErrorBoundary>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
              <NavigationContainer>
                {/* 状态栏配置 */}
                <StatusBar
                  barStyle={Platform.OS === 'ios' ? 'dark-content' : 'light-content'}
                  backgroundColor={COLORS.primary}
                  translucent={false}
                />

                {/* 主导航器 */}
                <AppNavigator />

                {/* 全局组件 */}
                <Toast />
                <Modal />
                <BottomSheet />
              </NavigationContainer>
            </SafeAreaProvider>
          </GestureHandlerRootView>
        </PersistGate>
      </Provider>
    </ErrorBoundary>
  );
}
