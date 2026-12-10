// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const variant = process.env.APP_VARIANT === 'viewer' ? 'viewer' : 'entry';
const config = getDefaultConfig(__dirname);
const upstreamResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'bp-variant') {
    return { type: 'sourceFile', filePath: path.resolve(__dirname, 'src', variant, 'register.ts') };
  }
  if (variant === 'entry' && moduleName.startsWith('@react-native-firebase/')) {
    throw new Error(
      `The entry variant must never import ${moduleName}. Firebase is viewer-only (src/viewer).`,
    );
  }
  return (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
