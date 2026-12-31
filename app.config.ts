import type { ConfigContext, ExpoConfig } from 'expo/config';
// The same validated domain/credential inputs drive the server association files.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { linkConfiguration } = require('./server/guest/associations.cjs');

export default ({ config }: ConfigContext): ExpoConfig => {
  const links = linkConfiguration(process.env);
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || 'e29cd10b-5a97-46d3-9803-bbb96cbfade9';
  return ({
  ...config,
  name: 'Squad Beacon',
  slug: 'Squad-Beacon',
  runtimeVersion: { policy: 'fingerprint' },
  updates: { ...config.updates, url: `https://u.expo.dev/${projectId}`, fallbackToCacheTimeout: 0 },
  userInterfaceStyle: 'automatic',
  ios: { ...config.ios, bundleIdentifier: 'com.squadbeacon.app',...(links.apple ? {associatedDomains:[...new Set([...(config.ios?.associatedDomains ?? []),`applinks:${links.host}`])]} : {}) },
  android: { ...config.android,
    blockedPermissions: [...new Set([...(config.android?.blockedPermissions ?? []),
      "android.permission.WRITE_CONTACTS", "android.permission.RECORD_AUDIO", "android.permission.CAMERA",
      "android.permission.ACCESS_BACKGROUND_LOCATION", "android.permission.FOREGROUND_SERVICE_LOCATION"])],
    package: 'com.squadbeacon.app',...(links.android ? {intentFilters:[...(config.android?.intentFilters ?? []),{action:'VIEW',autoVerify:true,category:['BROWSABLE','DEFAULT'],data:[{scheme:'https',host:links.host,pathPrefix:'/g/'}]}]} : {}) },
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-maps',
      {
        androidGoogleMapsApiKey:
          process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() ||
          config.android?.config?.googleMaps?.apiKey,
      },
    ],
    ['expo-web-browser'],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Use your location to find nearby plans, set a meeting point or share with people you choose.',
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    'expo-notifications',
    [
      'expo-image-picker',
      {
        photosPermission: 'Choose photos or videos for your profile, Beacon icons and shared memories.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    'expo-image',
  ],
  extra: {
    ...config.extra,
    cartoBasemapsApiKey:
      process.env.EXPO_PUBLIC_CARTO_BASEMAPS_API_KEY?.trim() || undefined,
    eas: { projectId },
  },
});
};
