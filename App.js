import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { MaterialIcons } from '@expo/vector-icons';
import CameraScreen from './src/CameraScreen';
import Online from './src/Online';
import {
  emptyDraft,
  preservePhoto,
  readDrafts,
  removePhoto,
  writeDrafts,
} from './src/drafts';
import { captureGpsLocation, openInMaps } from './src/location';
import { cancelReminder, remind } from './src/notifications';
import { radii, spacing, ThemeProvider, typography, useTheme } from './src/theme';
import {
  ActionSheet,
  AppHeader,
  BottomNav,
  Button,
  Card,
  CodeSearchBar,
  CopyCodeChip,
  EmptyState,
  FeedbackBanner,
  Field,
  formatShortDate,
  GpsInfoRow,
  isExactCodeMatch,
  LocationPhotoCard,
  matchesItemQuery,
  rawShortCode,
  SectionHeader,
  sharedStyles,
  shortCode,
} from './src/ui';

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <KelanganApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function KelanganApp() {
  const { colors } = useTheme();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState('list');
  const [form, setForm] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState({ text: '', tone: 'info' });
  const [working, setWorking] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [intent, setIntent] = useState(null);
  const [claimLink, setClaimLink] = useState(null);
  const [reminderTarget, setReminderTarget] = useState(null);
  const [onlineRoleLabel, setOnlineRoleLabel] = useState('');
  const seen = useRef(new Set());
  const lock = useRef(false);
  const listScrollRef = useRef(null);
  const formScrollRef = useRef(null);

  function showMessage(text, tone = 'info') {
    setFeedback({ text, tone });
    if (text) {
      if (screen === 'form') {
        formScrollRef.current?.scrollTo({ y: 0, animated: true });
      } else if (screen === 'list') {
        listScrollRef.current?.scrollTo({ y: 0, animated: true });
      }
    }
  }

  useEffect(() => {
    readDrafts()
      .then((savedItems) => {
        setItems(savedItems);
        setLoaded(true);
      })
      .catch((err) => {
        setLoaded(true);
        showMessage('Penyimpanan tidak bisa dibuka: ' + err.message, 'error');
      });

    function receive(response) {
      const request = response?.notification?.request;
      const data = request?.content?.data;
      if (
        !request ||
        typeof data?.id !== 'string' ||
        !['draft', 'claim'].includes(data.kind)
      ) {
        return;
      }
      const key = request.identifier + ':' + response.notification.date;
      if (seen.current.has(key)) return;
      seen.current.add(key);
      setIntent(data);
    }

    const sub = Notifications.addNotificationResponseReceivedListener(receive);
    if (typeof Notifications.getLastNotificationResponse === 'function') {
      try {
        const last = Notifications.getLastNotificationResponse();
        if (last) receive(last);
      } catch {
        // Abaikan jika platform tidak menyediakan respons terakhir sinkron.
      }
    } else if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
      Notifications.getLastNotificationResponseAsync()
        .then(receive)
        .catch(() => {});
    }

    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!loaded || !intent || working) return;
    setIntent(null);
    if (intent.kind === 'draft') {
      const found = items.find((item) => item.id === intent.id);
      setForm(found ? { ...found } : null);
      setScreen(found ? 'form' : 'list');
      setReminderTarget(null);
      showMessage(
        found ? '' : 'Draf dari pengingat sudah tidak tersedia.',
        found ? 'info' : 'error',
      );
    } else {
      setClaimLink(intent);
      setScreen('online');
    }
  }, [intent, items, loaded, working]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reminderTarget) {
        setReminderTarget(null);
        return true;
      }
      if (screen === 'camera') {
        setScreen('form');
        return true;
      }
      if (screen === 'form') {
        if (!working) {
          showMessage('');
          setScreen('list');
        }
        return true;
      }
      if (screen === 'online') {
        if (!working) {
          showMessage('');
          setScreen('list');
        }
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [reminderTarget, screen, working]);

  async function action(task) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setFeedback({ text: '', tone: 'info' });
    try {
      await task();
    } catch (error) {
      showMessage(error.message, 'error');
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }

  function open(draft) {
    setForm({ coords: null, ...draft });
    setFeedback({ text: '', tone: 'info' });
    setReminderTarget(null);
    setScreen('form');
  }

  function save() {
    action(async () => {
      if (!form.title.trim() || !form.place.trim()) {
        throw new Error('Isi nama barang dan lokasi penemuan.');
      }
      const old = items.find((item) => item.id === form.id);
      const copied = Boolean(form.photoUri && form.photoUri !== old?.photoUri);
      const uri = copied ? await preservePhoto(form.photoUri) : form.photoUri;
      const draft = {
        ...form,
        title: form.title.trim(),
        place: form.place.trim(),
        note: form.note.trim(),
        coords: form.coords || null,
        photoUri: uri,
        updatedAt: new Date().toISOString(),
      };
      const next = [draft, ...items.filter((item) => item.id !== draft.id)];
      try {
        await writeDrafts(next);
      } catch (err) {
        if (copied) removePhoto(uri);
        throw err;
      }
      if (copied) removePhoto(old?.photoUri);
      setItems(next);
      setForm(draft);
      setReminderTarget(null);
      setScreen('list');
      showMessage(
        `Draf "${draft.title}" tersimpan (kode ${rawShortCode(draft.id)}).`,
        'success',
      );
    });
  }

  async function pickGpsForForm() {
    if (gpsLoading || working) return;
    setGpsLoading(true);
    setFeedback({ text: '', tone: 'info' });
    try {
      const { coords, label } = await captureGpsLocation();
      setForm((item) => ({
        ...item,
        coords,
        place: item.place.trim() ? item.place : label || `${coords.latitude}, ${coords.longitude}`,
      }));
      showMessage(
        label
          ? `Lokasi GPS dicatat: ${label}`
          : 'Koordinat GPS berhasil dicatat pada draf.',
        'success',
      );
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      setGpsLoading(false);
    }
  }

  async function openDraftMaps(coords) {
    try {
      await openInMaps(coords);
    } catch (err) {
      showMessage(err.message, 'error');
    }
  }

  function deleteDraft(draft) {
    Alert.alert('Hapus draf?', draft.title || 'Draf tanpa judul', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () =>
          action(async () => {
            await cancelReminder(draft.id);
            const next = items.filter((item) => item.id !== draft.id);
            await writeDrafts(next);
            removePhoto(draft.photoUri);
            setItems(next);
            setReminderTarget(null);
            setScreen('list');
            showMessage('Draf dihapus.', 'info');
          }),
      },
    ]);
  }

  const saved = items.find((item) => item.id === form?.id);

  function schedule(seconds, label) {
    const target = reminderTarget || saved;
    if (!target) return;
    action(async () => {
      await remind(target, seconds);
      setReminderTarget(null);
      showMessage(
        `Pengingat ${label} untuk "${target.title}" dijadwalkan. Cek panel notifikasi Android.`,
        'success',
      );
    });
  }

  function cancelActiveReminder() {
    const target = reminderTarget || saved;
    if (!target) return;
    action(async () => {
      await cancelReminder(target.id);
      setReminderTarget(null);
      showMessage(`Jadwal pengingat "${target.title}" dibatalkan.`, 'info');
    });
  }

  function handleSearchSubmit(rawInput) {
    const query = (rawInput ?? searchQuery).trim();
    setSearchQuery(query);
    if (!query) {
      showMessage('', 'info');
      return;
    }

    const exact = items.find((item) => isExactCodeMatch(item, query));
    if (exact) {
      open(exact);
      showMessage(
        `Barang berkode ${rawShortCode(exact.id)} ditemukan.`,
        'success',
      );
      return;
    }

    const matches = items.filter((item) => matchesItemQuery(item, query));
    if (!matches.length) {
      showMessage(
        `Barang dengan kode atau kata "${query}" tidak ditemukan di draf lokal.`,
        'error',
      );
      return;
    }

    showMessage(
      `Ditemukan ${matches.length} draf yang cocok dengan "${query}".`,
      'success',
    );
  }

  const visibleItems = items.filter((item) => matchesItemQuery(item, searchQuery));

  if (screen === 'camera') {
    return (
      <View style={[sharedStyles.screen, { backgroundColor: '#0A111D' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#0A111D" />
        <CameraScreen
          onBack={() => setScreen('form')}
          onPhoto={(photoUri) => {
            setForm((item) => ({ ...item, photoUri }));
            setScreen('form');
          }}
        />
      </View>
    );
  }

  const headerProps =
    screen === 'form'
      ? {
          title: saved ? 'Detail draf' : 'Catat temuan baru',
          subtitle: saved
            ? `Kode ${shortCode(form.id)} · Diperbarui ${formatShortDate(saved.updatedAt)}`
            : 'Tersimpan lokal di perangkat',
          showBack: true,
          onBack: () => {
            if (!working) {
              setFeedback({ text: '', tone: 'info' });
              setScreen('list');
            }
          },
        }
      : screen === 'online'
        ? {
            title: 'Kelangan',
            subtitle: 'Layanan bersama kampus',
            roleLabel: onlineRoleLabel,
          }
        : {
            title: 'Kelangan',
            subtitle: 'Draf lokal temuan kampus',
          };

  return (
    <View style={[sharedStyles.screen, { backgroundColor: colors.ground }]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.headerBg} />
      <AppHeader {...headerProps} />

      {screen === 'online' ? (
        <Online
          drafts={items}
          claimLink={claimLink}
          clearLink={() => setClaimLink(null)}
          onRoleChange={setOnlineRoleLabel}
        />
      ) : screen === 'list' ? (
        <View style={sharedStyles.screen}>
          <ScrollView
            ref={listScrollRef}
            contentContainerStyle={sharedStyles.scrollBody}
            keyboardShouldPersistTaps="handled"
          >
            <FeedbackBanner
              message={feedback.text}
              tone={feedback.tone}
              onDismiss={() => setFeedback({ text: '', tone: 'info' })}
            />

            <CodeSearchBar
              label="Cari barang dengan kode unik"
              placeholder="Ketik / tempel kode (misal C6BF6D) atau nama"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmit={handleSearchSubmit}
              onClear={() => setFeedback({ text: '', tone: 'info' })}
              onEmptyClipboard={() =>
                showMessage('Papan klip masih kosong. Salin kode barang dulu.', 'info')
              }
            />

            <SectionHeader
              title={searchQuery.trim() ? 'Hasil pencarian' : 'Draf tersimpan'}
              count={visibleItems.length}
            />

            {!loaded ? (
              <Card style={styles.loadingCard}>
                <ActivityIndicator size="small" color={colors.brand} />
                <Text style={[typography.body, { color: colors.inkMuted }]}>
                  Memuat draf dari penyimpanan perangkat...
                </Text>
              </Card>
            ) : !items.length ? (
              <EmptyState
                icon="add-a-photo"
                title="Belum ada draf temuan"
                description="Potret barang yang ditemukan dan catat lokasinya agar mudah dilaporkan ke layanan bersama."
                actionTitle="Laporkan barang temuan"
                onAction={() => open(emptyDraft())}
              />
            ) : !visibleItems.length ? (
              <EmptyState
                icon="search-off"
                title="Barang tidak ditemukan"
                description={`Tidak ada draf yang cocok dengan "${searchQuery.trim()}". Periksa kembali kode unik atau tampilkan semua draf.`}
                actionTitle="Tampilkan semua draf"
                onAction={() => {
                  setSearchQuery('');
                  setFeedback({ text: '', tone: 'info' });
                }}
              />
            ) : (
              visibleItems.map((draft) => (
                <LocationPhotoCard
                  key={draft.id}
                  photoUri={draft.photoUri}
                  title={draft.title}
                  place={draft.place}
                  note={draft.note}
                  codeId={draft.id}
                  onCodeCopied={(copiedCode) =>
                    showMessage(
                      `Kode unik ${copiedCode} disalin ke papan klip.`,
                      'success',
                    )
                  }
                  coords={draft.coords}
                  onOpenMaps={() => openDraftMaps(draft.coords)}
                  metaText={`Diperbarui ${formatShortDate(draft.updatedAt)}`}
                  onPress={() => open(draft)}
                  footer={
                    <View style={styles.draftCardFooter}>
                      <Button
                        title="Pengingat"
                        variant="outlined"
                        icon="notifications-active"
                        compact
                        disabled={working}
                        onPress={() => setReminderTarget(draft)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        title="Buka draf"
                        variant="tonal"
                        icon="edit"
                        compact
                        onPress={() => open(draft)}
                        style={{ flex: 1 }}
                      />
                    </View>
                  }
                />
              ))
            )}
          </ScrollView>

          {loaded && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Laporkan barang temuan"
              onPress={() => open(emptyDraft())}
              android_ripple={{ color: 'rgba(24,17,3,0.18)' }}
              style={({ pressed }) => [
                sharedStyles.fab,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}
            >
              <MaterialIcons name="add-a-photo" size={20} color={colors.onAccent} />
              <Text style={[typography.bodyStrong, { color: colors.onAccent }]}>
                Laporkan
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        <KeyboardAvoidingView
          style={sharedStyles.screen}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            ref={formScrollRef}
            contentContainerStyle={[sharedStyles.scrollBody, { paddingBottom: 48 }]}
            keyboardShouldPersistTaps="handled"
          >
            <FeedbackBanner
              message={feedback.text}
              tone={feedback.tone}
              onDismiss={() => setFeedback({ text: '', tone: 'info' })}
            />

            <View
              style={[
                styles.formPhotoCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {form.photoUri ? (
                <View style={styles.formPhotoFrame}>
                  <Image
                    style={styles.formPhotoImage}
                    source={{ uri: form.photoUri }}
                    resizeMode="cover"
                    accessibilityLabel="Pratinjau barang temuan"
                  />
                  {!!form.place.trim() && (
                    <View style={[styles.formPhotoScrim, { backgroundColor: colors.scrim }]}>
                      <MaterialIcons name="location-on" size={16} color={colors.accent} />
                      <Text
                        style={[typography.caption, { color: '#FFFFFF', fontWeight: '700', flex: 1 }]}
                        numberOfLines={1}
                      >
                        {form.place.trim()}
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View
                  style={[
                    styles.formPhotoEmpty,
                    { backgroundColor: colors.surfaceTonal },
                  ]}
                >
                  <MaterialIcons name="photo-camera" size={30} color={colors.brand} />
                  <Text style={[typography.bodyStrong, { color: colors.ink }]}>
                    Foto barang belum diambil
                  </Text>
                  <Text style={[typography.caption, { color: colors.inkMuted, textAlign: 'center' }]}>
                    Foto diperlukan sebelum draf dapat dikirim ke layanan bersama.
                  </Text>
                </View>
              )}

              <View style={styles.formPhotoAction}>
                <Button
                  title={form.photoUri ? 'Ambil ulang foto' : 'Buka kamera'}
                  variant={form.photoUri ? 'tonal' : 'accent'}
                  icon="photo-camera"
                  disabled={working}
                  onPress={() => setScreen('camera')}
                />
              </View>
            </View>

            <Card>
              <View style={styles.formHeaderRow}>
                <Text style={[typography.section, { color: colors.ink }]}>
                  Data temuan
                </Text>
                <CopyCodeChip
                  id={form.id}
                  onCopied={(copiedCode) =>
                    showMessage(
                      `Kode unik ${copiedCode} disalin ke papan klip.`,
                      'success',
                    )
                  }
                />
              </View>

              <Field
                label="Nama barang"
                placeholder="Contoh: Kotak earbud putih"
                value={form.title}
                maxLength={80}
                onChangeText={(title) =>
                  setForm((item) => ({ ...item, title }))
                }
              />

              <Field
                label="Lokasi penemuan"
                placeholder="Contoh: Ruang 201 Gedung F"
                hint="Tulis nama ruangan/gedung atau gunakan GPS agar pemilik dan petugas bisa membuka titik peta."
                value={form.place}
                maxLength={100}
                onChangeText={(place) =>
                  setForm((item) => ({ ...item, place }))
                }
              />

              <Button
                title={
                  form.coords
                    ? 'Perbarui titik lokasi GPS'
                    : 'Ambil lokasi GPS sekarang'
                }
                variant="tonal"
                icon="my-location"
                loading={gpsLoading}
                disabled={working}
                onPress={pickGpsForForm}
              />

              {!!form.coords && (
                <GpsInfoRow
                  coords={form.coords}
                  onOpenMaps={() => openDraftMaps(form.coords)}
                  onRemove={() =>
                    setForm((item) => ({ ...item, coords: null }))
                  }
                />
              )}

              <Field
                label="Catatan umum"
                placeholder="Catatan singkat tanpa detail rahasia pemilik"
                hint="Simpan ciri khusus untuk diverifikasi petugas saat klaim."
                value={form.note}
                maxLength={300}
                multiline
                onChangeText={(note) =>
                  setForm((item) => ({ ...item, note }))
                }
              />

              <Button
                title="Simpan draf"
                icon="save"
                loading={working}
                onPress={save}
              />
            </Card>

            {saved && (
              <Card warm>
                <View style={styles.reminderHeader}>
                  <MaterialIcons
                    name="notifications-active"
                    size={22}
                    color={colors.accentTextWarm}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[typography.section, { color: colors.ink }]}>
                      Pengingat & pengelolaan draf
                    </Text>
                    <Text style={[typography.caption, { color: colors.accentTextWarm }]}>
                      Jadwalkan pengingat lokal Android agar draf segera dilengkapi atau dikirim.
                    </Text>
                  </View>
                </View>

                <View style={styles.savedActionRow}>
                  <Button
                    title="Atur pengingat"
                    variant="accent"
                    icon="alarm-add"
                    disabled={working}
                    style={{ flex: 1 }}
                    onPress={() => setReminderTarget(saved)}
                  />
                  <Button
                    title="Hapus draf"
                    variant="danger"
                    icon="delete-outline"
                    disabled={working}
                    onPress={() => deleteDraft(saved)}
                  />
                </View>
              </Card>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <ActionSheet
        visible={Boolean(reminderTarget)}
        title={
          reminderTarget
            ? `Pengingat: ${reminderTarget.title}`
            : 'Jadwalkan pengingat draf'
        }
        subtitle="Geser ke atas atau bawah jika perlu. Menjadwalkan ulang otomatis mengganti pengingat sebelumnya."
        onClose={() => setReminderTarget(null)}
      >
        <Button
          title="Ingatkan dalam 15 detik (latihan)"
          variant="accent"
          icon="timer"
          loading={working}
          onPress={() => schedule(15, '15 detik')}
        />
        <Button
          title="Ingatkan dalam 1 jam"
          variant="primary"
          icon="schedule"
          disabled={working}
          onPress={() => schedule(3600, '1 jam')}
        />
        <Button
          title="Batalkan pengingat"
          variant="outlined"
          icon="notifications-off"
          disabled={working}
          onPress={cancelActiveReminder}
        />
      </ActionSheet>

      {(screen === 'list' || screen === 'online') && (
        <BottomNav
          activeTab={screen === 'online' ? 'online' : 'drafts'}
          disabled={working}
          onSelect={(tab) => {
            setFeedback({ text: '', tone: 'info' });
            setScreen(tab === 'online' ? 'online' : 'list');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  draftCardFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  formPhotoCard: {
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  formPhotoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    position: 'relative',
  },
  formPhotoImage: {
    width: '100%',
    height: '100%',
  },
  formPhotoScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  formPhotoEmpty: {
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  formPhotoAction: {
    padding: spacing.md,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  savedActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
