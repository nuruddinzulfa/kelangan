import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as N from 'expo-notifications';

export const channels = { draft: 'pengingat', claim: 'klaim' };

N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function setupChannelSafe(id, config) {
  try {
    await N.setNotificationChannelAsync(id, {
      ...config,
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
      showBadge: false,
    });
    return true;
  } catch {
    return false;
  }
}

async function setupAndroidChannels() {
  if (Platform.OS !== 'android') return true;
  const draftOk = await setupChannelSafe(channels.draft, {
    name: 'Pengingat draf',
    description: 'Pengingat lokal untuk melengkapi atau mengirim draf temuan.',
    importance: N.AndroidImportance.HIGH,
  });
  await setupChannelSafe(channels.claim, {
    name: 'Perubahan klaim',
    description: 'Pemberitahuan saat petugas menyetujui klaim barang.',
    importance: N.AndroidImportance.DEFAULT,
  });
  return draftOk;
}

export async function ensurePermission() {
  let draftChannelReady = await setupAndroidChannels();

  let permission = await N.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await N.requestPermissionsAsync();
  }
  if (!permission.granted) {
    throw new Error(
      'Izin notifikasi belum diberikan. Periksa pengaturan HP.',
    );
  }

  if (Platform.OS === 'android' && !draftChannelReady) {
    draftChannelReady = await setupAndroidChannels();
  }

  return draftChannelReady;
}

function reminderId(draftId) {
  return 'draft:' + draftId;
}

export async function cancelReminder(draftId) {
  try {
    await N.cancelScheduledNotificationAsync(reminderId(draftId));
  } catch {
    // Abaikan jika belum ada jadwal sebelumnya untuk ID ini.
  }
}

export async function remind(draft, seconds) {
  const draftChannelReady = await ensurePermission();
  await cancelReminder(draft.id);

  const label = draft.title ? ` (${draft.title})` : '';
  const content = {
    title: 'Lengkapi laporan temuan',
    body: `Ketuk untuk membuka draf yang disimpan${label}.`,
    data: { kind: 'draft', id: draft.id },
  };

  const baseTrigger = {
    type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
    seconds,
  };

  try {
    await N.scheduleNotificationAsync({
      identifier: reminderId(draft.id),
      content,
      trigger:
        Platform.OS === 'android' && draftChannelReady
          ? { ...baseTrigger, channelId: channels.draft }
          : baseTrigger,
    });
  } catch (err) {
    if (Platform.OS === 'android' && draftChannelReady) {
      await N.scheduleNotificationAsync({
        identifier: reminderId(draft.id),
        content,
        trigger: baseTrigger,
      });
      return;
    }
    throw err;
  }
}

export async function registerPush() {
  if (Constants.executionEnvironment === 'storeClient') {
    throw new Error('Gunakan APK development build untuk menguji push.');
  }
  await ensurePermission();
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ||
    Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Project ID EAS belum diatur.');
  return (await N.getExpoPushTokenAsync({ projectId })).data;
}
