import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, spacing, typography, useTheme } from './theme';
import { Button, FeedbackBanner } from './ui';

export default function CameraScreen({ onBack, onPhoto }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const camera = useRef(null);
  const capturing = useRef(false);

  async function capture() {
    if (!ready || !camera.current || capturing.current) return;
    capturing.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await camera.current.takePictureAsync({
        quality: 0.35,
        shutterSound: false,
      });
      if (!result?.uri) {
        throw new Error('Kamera tidak mengembalikan foto.');
      }
      setPhoto(result.uri);
    } catch (err) {
      setError(err.message);
    } finally {
      capturing.current = false;
      setBusy(false);
    }
  }

  if (!permission?.granted) {
    const blocked = permission && !permission.canAskAgain;
    return (
      <View
        style={[
          styles.permissionScreen,
          {
            backgroundColor: colors.ground,
            paddingTop: insets.top + spacing.xl,
            paddingBottom: Math.max(insets.bottom, spacing.xl),
          },
        ]}
      >
        <View
          style={[
            styles.permissionCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.permissionIcon,
              { backgroundColor: colors.surfaceTonal },
            ]}
          >
            <MaterialIcons name="photo-camera" size={32} color={colors.brand} />
          </View>
          <Text style={[typography.headline, { color: colors.ink, textAlign: 'center' }]}>
            Izin kamera diperlukan
          </Text>
          <Text style={[typography.body, { color: colors.inkMuted, textAlign: 'center' }]}>
            {blocked
              ? 'Izin kamera ditolak permanen. Buka Pengaturan HP lalu aktifkan izin kamera untuk Kelangan. Isian formulir kamu tetap tersimpan.'
              : 'Kelangan memerlukan akses kamera untuk memotret barang temuan. Isian formulir tetap aman meski kamu kembali.'}
          </Text>
          <FeedbackBanner
            message={error}
            tone="error"
            onDismiss={() => setError('')}
          />
          <View style={styles.permissionActions}>
            <Button
              title="Izinkan kamera"
              icon="photo-camera"
              disabled={!permission?.canAskAgain}
              onPress={() =>
                requestPermission().catch((err) => setError(err.message))
              }
            />
            <Button
              title="Kembali ke formulir"
              variant="outlined"
              icon="arrow-back"
              onPress={onBack}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.cameraRoot}>
      {photo ? (
        <Image
          style={styles.previewImage}
          source={{ uri: photo }}
          resizeMode="contain"
          accessibilityLabel="Pratinjau hasil foto barang temuan"
        />
      ) : (
        <View style={styles.viewfinderWrap}>
          <CameraView
            ref={camera}
            style={styles.cameraView}
            facing="back"
            mute
            animateShutter={false}
            onCameraReady={() => setReady(true)}
            onMountError={(event) => setError(event.message)}
          />
          <View pointerEvents="none" style={styles.guideFrame}>
            <View style={[styles.corner, styles.cornerTL, { borderColor: colors.accent }]} />
            <View style={[styles.corner, styles.cornerTR, { borderColor: colors.accent }]} />
            <View style={[styles.corner, styles.cornerBL, { borderColor: colors.accent }]} />
            <View style={[styles.corner, styles.cornerBR, { borderColor: colors.accent }]} />
          </View>
        </View>
      )}

      <View style={[styles.topOverlay, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke formulir"
          disabled={busy}
          onPress={onBack}
          style={({ pressed }) => [
            styles.overlayBackBtn,
            { opacity: busy ? 0.45 : pressed ? 0.75 : 1 },
          ]}
        >
          <MaterialIcons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>

        <View style={styles.statusChip}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: photo
                  ? '#86EFAC'
                  : ready
                    ? colors.accent
                    : '#A3B4CC',
              },
            ]}
          />
          <Text style={styles.statusChipText}>
            {photo
              ? 'Tinjau foto'
              : busy
                ? 'Memproses foto...'
                : ready
                  ? 'Kamera siap'
                  : 'Menyiapkan kamera...'}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.bottomDock,
          {
            backgroundColor: '#122E56',
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
      >
        {!!error && (
          <FeedbackBanner
            message={error}
            tone="error"
            onDismiss={() => setError('')}
          />
        )}

        {photo ? (
          <View style={styles.reviewActions}>
            <Button
              title="Pakai foto"
              variant="accent"
              icon="check"
              onPress={() => onPhoto(photo)}
            />
            <View style={styles.reviewRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setReady(false);
                  setPhoto('');
                }}
                style={({ pressed }) => [
                  styles.reviewSecondaryBtn,
                  { opacity: pressed ? 0.84 : 1 },
                ]}
              >
                <MaterialIcons name="refresh" size={19} color="#1A375E" />
                <Text style={styles.reviewSecondaryText}>Ambil ulang</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={onBack}
                style={({ pressed }) => [
                  styles.reviewOutlineBtn,
                  { opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={styles.reviewOutlineText}>Kembali</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.shutterRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kembali ke formulir"
              disabled={busy}
              onPress={onBack}
              style={({ pressed }) => [
                styles.sideDockBtn,
                { opacity: busy ? 0.4 : pressed ? 0.75 : 1 },
              ]}
            >
              <Text style={styles.sideDockText}>Batal</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ambil foto"
              accessibilityState={{ disabled: !ready || busy }}
              disabled={!ready || busy}
              onPress={capture}
              style={({ pressed }) => [
                styles.shutterOuter,
                {
                  borderColor: ready ? colors.accent : '#6B88B0',
                  opacity: !ready || busy ? 0.45 : pressed ? 0.85 : 1,
                  transform: [{ scale: pressed && ready && !busy ? 0.94 : 1 }],
                },
              ]}
            >
              <View style={styles.shutterInner}>
                {busy && <ActivityIndicator size="small" color="#1A375E" />}
              </View>
            </Pressable>

            <View style={styles.sideDockBtn} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionScreen: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  permissionCard: {
    padding: spacing.xl,
    borderRadius: radii.card,
    borderWidth: 1,
    gap: spacing.md,
    alignItems: 'center',
  },
  permissionIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionActions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  cameraRoot: {
    flex: 1,
    backgroundColor: '#0A111D',
  },
  viewfinderWrap: {
    flex: 1,
    position: 'relative',
  },
  cameraView: {
    flex: 1,
  },
  previewImage: {
    flex: 1,
    width: '100%',
    backgroundColor: '#0A111D',
  },
  guideFrame: {
    ...StyleSheet.absoluteFillObject,
    marginHorizontal: 32,
    marginVertical: 96,
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderWidth: 3,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overlayBackBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(18, 46, 86, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.badge,
    backgroundColor: 'rgba(18, 46, 86, 0.88)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusChipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  bottomDock: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideDockBtn: {
    minWidth: 72,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideDockText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewActions: {
    gap: spacing.sm,
  },
  reviewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  reviewSecondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.button,
    backgroundColor: '#E8EEF5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  reviewSecondaryText: {
    color: '#1A375E',
    fontSize: 14,
    fontWeight: '700',
  },
  reviewOutlineBtn: {
    minHeight: 48,
    minWidth: 108,
    borderRadius: radii.button,
    borderWidth: 1.5,
    borderColor: '#CBD6E4',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  reviewOutlineText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
