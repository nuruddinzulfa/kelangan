const fs = require('node:fs');

const firebaseFile = './google-services.json';
const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
const lanBuild = process.env.TEMU_LAN_BUILD === '1';

module.exports = ({ config }) => ({
  ...config,
  name: 'Kelangan',
  slug: 'kelangan',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'kelangan',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#FFFFFF',
  },
  android: {
    ...config.android,
    package: 'id.ac.unimus.kelangan.lab',
    softwareKeyboardLayoutMode: 'resize',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#FFFFFF',
    },
    ...(fs.existsSync(firebaseFile)
      ? { googleServicesFile: firebaseFile }
      : {}),
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
  },
  plugins: [
    ['expo-camera', { recordAudioAndroid: false }],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Kelangan menggunakan GPS untuk menandai lokasi penemuan barang di kampus.',
      },
    ],
    ['expo-notifications', { defaultChannel: 'klaim', color: '#1A375E' }],
    [
      'expo-build-properties',
      {
        android: { usesCleartextTraffic: lanBuild },
      },
    ],
  ],
  extra: {
    ...config.extra,
    eas: { ...config.extra?.eas, ...(projectId ? { projectId } : {}) },
  },
});
