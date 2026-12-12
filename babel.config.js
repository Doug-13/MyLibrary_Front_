module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // Reanimated 4: o plugin mudou para o pacote react-native-worklets.
    'react-native-worklets/plugin', // sempre por último
  ],
};
