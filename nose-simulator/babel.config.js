module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-worklets/plugin',
      'react-native-reanimated/plugin', // 保持reanimated插件，因为项目可能仍在使用
    ],
  };
};