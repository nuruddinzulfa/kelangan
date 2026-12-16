import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { api } from './api';
import { encodePhoto } from './drafts';
import { registerPush } from './notifications';
import { radii, spacing, typography, useTheme } from './theme';
import {
  ActionSheet,
  Button,
  Card,
  ClaimProgressStrip,
  EmptyState,
  FeedbackBanner,
  Field,
  FilterChip,
  LocationPhotoCard,
  SectionHeader,
  sharedStyles,
  shortCode,
  StatusBadge,
} from './ui';

const logoSource = require('../assets/logo.png');

const roleNames = {
  finder: 'Penemu',
  owner: 'Pemilik',
  officer: 'Petugas',
};

const roleSubtitles = {
  finder: 'Kirim draf berfoto ke layanan bersama kampus.',
  owner: 'Daftarkan HP untuk push, ajukan klaim, dan pantau status.',
  officer: 'Verifikasi ciri pembeda, kirim keputusan, dan catat pengambilan.',
};

const claimStatusLabels = {
  pending: 'Menunggu verifikasi',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  collected: 'Sudah diambil',
};

export default function Online({ drafts, claimLink, clearLink, onRoleChange }) {
  const { colors } = useTheme();
  const [code, setCode] = useState('');
  const [session, setSession] = useState(null);
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [selected, setSelected] = useState(null);
  const [chosenReport, setChosenReport] = useState(null);
  const [proof, setProof] = useState('');
  const [filter, setFilter] = useState('all');
  const [feedback, setFeedback] = useState({ text: '', tone: 'info' });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const attemptedLink = useRef(null);

  function showMessage(text, tone = 'info') {
    setFeedback({ text, tone });
  }

  useEffect(() => {
    onRoleChange?.(session ? roleNames[session.role] : '');
    return () => onRoleChange?.('');
  }, [session, onRoleChange]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (chosenReport) {
        setChosenReport(null);
        return true;
      }
      if (selected) {
        setSelected(null);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [chosenReport, selected]);

  async function run(task) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    showMessage('');
    try {
      await task();
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function refresh(auth = session) {
    const reportsResult = await api('/reports', auth.code);
    setReports(reportsResult.reports);
    if (auth.role !== 'finder') {
      const claimsResult = await api('/claims', auth.code);
      setClaims(claimsResult.claims);
    }
  }

  async function openClaim(id, auth = session) {
    const data = await api('/claims/' + encodeURIComponent(id), auth.code);
    setSelected(data.claim);
  }

  useEffect(() => {
    if (
      session?.role !== 'owner' ||
      !claimLink ||
      busy ||
      attemptedLink.current === claimLink
    ) {
      return;
    }
    attemptedLink.current = claimLink;
    run(async () => {
      await openClaim(claimLink.id, session);
      clearLink();
    });
  }, [session, claimLink, busy]);

  function login() {
    run(async () => {
      const candidate = code.trim();
      const { role } = await api('/session', candidate);
      const auth = { role, code: candidate };
      setSession(auth);
      setCode('');
      setClaims([]);
      setSelected(null);
      setFilter('all');
      await refresh(auth);
    });
  }

  function logout() {
    setSession(null);
    setSelected(null);
    setChosenReport(null);
    setProof('');
    setReports([]);
    setClaims([]);
    setFilter('all');
    showMessage('');
    attemptedLink.current = null;
  }

  function publish(draft) {
    run(async () => {
      if (!draft.photoUri) {
        throw new Error('Simpan draf dengan foto sebelum mengirim.');
      }
      const result = await api('/reports', session.code, {
        id: draft.id,
        title: draft.title,
        place: draft.place,
        note: draft.note,
        photo: await encodePhoto(draft.photoUri),
      });
      showMessage('Laporan tercatat: ' + result.report.title, 'success');
      await refresh();
    });
  }

  function submitClaim() {
    run(async () => {
      await api('/claims', session.code, {
        reportId: chosenReport.id,
        proof,
      });
      setProof('');
      setChosenReport(null);
      showMessage('Klaim sudah dikirim ke petugas.', 'success');
      await refresh();
    });
  }

  function changeClaim(id, action, decision) {
    run(async () => {
      const result = await api(
        '/claims/' + encodeURIComponent(id) + '/' + action,
        session.code,
        decision ? { decision } : {},
      );
      setSelected(result.claim);
      const push = result.claim.pushStatus;
      showMessage(
        'Status: ' +
          claimStatusLabels[result.claim.status] +
          (push ? '. Push: ' + push : ''),
        'success',
      );
      await refresh();
    });
  }

  const filteredClaims =
    session?.role === 'officer' && filter !== 'all'
      ? claims.filter((item) =>
          filter === 'done'
            ? item.status === 'collected' || item.status === 'rejected'
            : item.status === filter,
        )
      : claims;

  return (
    <KeyboardAvoidingView
      style={sharedStyles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[sharedStyles.scrollBody, { paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <FeedbackBanner
          message={feedback.text}
          tone={feedback.tone}
          onDismiss={() => showMessage('')}
        />

        {!session ? (
          <Card>
            <View style={styles.loginBrandRow}>
              <View style={styles.loginLogoBox}>
                <Image
                  source={logoSource}
                  style={styles.loginLogo}
                  accessibilityLabel="Logo Kelangan"
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[typography.headline, { color: colors.ink }]}>
                  Masuk layanan bersama
                </Text>
                <Text style={[typography.caption, { color: colors.inkMuted }]}>
                  Terhubung ke server lokal kampus via Wi-Fi privat
                </Text>
              </View>
            </View>

            <Text style={[typography.body, { color: colors.inkMuted }]}>
              Masukkan kode peran Penemu, Pemilik, atau Petugas yang dibagikan dosen. Draf lokal di perangkat tetap bisa dipakai tanpa masuk.
            </Text>

            {!!claimLink && (
              <FeedbackBanner
                tone="info"
                message="Notifikasi klaim diterima. Masuk menggunakan kode Pemilik untuk langsung membuka detail klaim."
              />
            )}

            <Field
              label="Kode peran"
              placeholder="Masukkan kode minimal 12 karakter"
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              secureToggle
            />

            <Button
              title="Masuk ke layanan"
              icon="login"
              loading={busy}
              disabled={!code.trim()}
              onPress={login}
            />
          </Card>
        ) : (
          <>
            <Card>
              <View style={styles.sessionTop}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[typography.title, { color: colors.ink }]}>
                    Peran aktif: {roleNames[session.role]}
                  </Text>
                  <Text style={[typography.caption, { color: colors.inkMuted }]}>
                    {roleSubtitles[session.role]}
                  </Text>
                </View>
              </View>

              <View style={sharedStyles.row}>
                <Button
                  title="Muat ulang"
                  variant="tonal"
                  icon="refresh"
                  compact
                  disabled={busy}
                  onPress={() => run(() => refresh())}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Keluar"
                  variant="outlined"
                  icon="logout"
                  compact
                  disabled={busy}
                  onPress={logout}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>

            {session.role === 'finder' && (
              <>
                <SectionHeader title="Kirim draf lokal" count={drafts.length} />

                {!drafts.length ? (
                  <EmptyState
                    icon="inventory"
                    title="Belum ada draf lokal"
                    description="Buat draf berfoto terlebih dahulu pada tab Draf lokal agar dapat dikirim ke server."
                  />
                ) : (
                  drafts.map((draft) => (
                    <LocationPhotoCard
                      key={draft.id}
                      photoUri={draft.photoUri}
                      title={draft.title}
                      place={draft.place}
                      note={draft.note}
                      metaText={
                        draft.photoUri
                          ? `${shortCode(draft.id)} · Siap dikirim ke server`
                          : `${shortCode(draft.id)} · Tambah foto di tab Draf sebelum mengirim`
                      }
                      footer={
                        <Button
                          title="Kirim laporan berfoto"
                          variant="accent"
                          icon="cloud-upload"
                          disabled={busy || !draft.photoUri}
                          onPress={() => publish(draft)}
                        />
                      }
                    />
                  ))
                )}

                <SectionHeader
                  title="Laporan yang sudah tercatat"
                  count={reports.length}
                />

                {!reports.length ? (
                  <Card>
                    <Text style={[typography.body, { color: colors.inkMuted }]}>
                      Belum ada laporan yang tercatat di server.
                    </Text>
                  </Card>
                ) : (
                  reports.map((report) => (
                    <Card key={report.id} style={styles.compactRowCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[typography.bodyStrong, { color: colors.ink }]}>
                            {report.title}
                          </Text>
                          <View style={styles.inlinePlace}>
                            <MaterialIcons
                              name="location-on"
                              size={15}
                              color={colors.accentText}
                            />
                            <Text style={[typography.caption, { color: colors.inkMuted }]}>
                              {report.place}
                            </Text>
                          </View>
                        </View>
                        <StatusBadge statusKey={report.status} />
                      </View>
                    </Card>
                  ))
                )}
              </>
            )}

            {session.role === 'owner' && (
              <>
                <Card warm>
                  <View style={styles.pushHeader}>
                    <MaterialIcons
                      name="notifications-active"
                      size={22}
                      color={colors.accentTextWarm}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[typography.section, { color: colors.ink }]}>
                        Notifikasi keputusan klaim
                      </Text>
                      <Text style={[typography.caption, { color: colors.accentTextWarm }]}>
                        Daftarkan HP pada APK development build agar menerima push saat petugas menyetujui klaim.
                      </Text>
                    </View>
                  </View>
                  <Button
                    title="Daftarkan HP untuk push"
                    variant="accent"
                    icon="phonelink-ring"
                    disabled={busy}
                    onPress={() =>
                      run(async () => {
                        const pushToken = await registerPush();
                        await api('/device', session.code, { pushToken });
                        showMessage(
                          'HP terdaftar untuk menerima perubahan klaim.',
                          'success',
                        );
                      })
                    }
                  />
                </Card>

                <SectionHeader
                  title="Barang yang bisa diklaim"
                  count={reports.length}
                />

                {!reports.length ? (
                  <EmptyState
                    icon="search-off"
                    title="Belum ada barang terbuka"
                    description="Barang yang dilaporkan penemu dan belum dipesan akan tampil di sini. Tekan Muat ulang untuk memeriksa lagi."
                  />
                ) : (
                  reports.map((report) => (
                    <LocationPhotoCard
                      key={report.id}
                      photoUri={report.photo}
                      title={report.title}
                      place={report.place}
                      note={report.note}
                      statusKey={report.status}
                      footer={
                        <Button
                          title="Ajukan klaim"
                          icon="assignment-turned-in"
                          disabled={busy}
                          onPress={() => {
                            setChosenReport(report);
                            setProof('');
                          }}
                        />
                      }
                    />
                  ))
                )}
              </>
            )}

            {session.role !== 'finder' && (
              <>
                <SectionHeader
                  title="Daftar klaim"
                  count={filteredClaims.length}
                />

                {session.role === 'officer' && (
                  <View style={sharedStyles.row}>
                    {[
                      { key: 'all', label: 'Semua' },
                      { key: 'pending', label: 'Menunggu' },
                      { key: 'approved', label: 'Disetujui' },
                      { key: 'done', label: 'Selesai' },
                    ].map((chip) => (
                      <FilterChip
                        key={chip.key}
                        label={chip.label}
                        selected={filter === chip.key}
                        onPress={() => setFilter(chip.key)}
                      />
                    ))}
                  </View>
                )}

                {!filteredClaims.length ? (
                  <Card>
                    <Text style={[typography.body, { color: colors.inkMuted }]}>
                      {claims.length
                        ? 'Tidak ada klaim pada filter status ini.'
                        : 'Belum ada klaim yang diajukan.'}
                    </Text>
                  </Card>
                ) : (
                  filteredClaims.map((item) => (
                    <Card key={item.id} style={styles.compactRowCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={[typography.bodyStrong, { color: colors.ink }]}>
                            {item.title}
                          </Text>
                          <View style={styles.inlinePlace}>
                            <MaterialIcons
                              name="location-on"
                              size={15}
                              color={colors.accentText}
                            />
                            <Text style={[typography.caption, { color: colors.inkMuted }]}>
                              {item.place}
                            </Text>
                          </View>
                        </View>
                        <StatusBadge statusKey={item.status} />
                      </View>
                      <Button
                        title="Lihat detail klaim"
                        variant="tonal"
                        icon="open-in-new"
                        compact
                        disabled={busy}
                        onPress={() => run(() => openClaim(item.id))}
                      />
                    </Card>
                  ))
                )}
              </>
            )}

            {selected && (
              <Card style={{ borderColor: colors.brand, borderWidth: 1.5 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[typography.title, { color: colors.ink }]}>
                      {selected.title}
                    </Text>
                    <Text style={[typography.caption, { color: colors.inkMuted }]}>
                      Kode klaim {shortCode(selected.id)}
                    </Text>
                  </View>
                  <StatusBadge statusKey={selected.status} />
                </View>

                <ClaimProgressStrip status={selected.status} />

                <View style={styles.detailMetaBlock}>
                  <View style={styles.inlinePlace}>
                    <MaterialIcons
                      name="location-on"
                      size={17}
                      color={colors.accentText}
                    />
                    <Text style={[typography.body, { color: colors.ink }]}>
                      Lokasi temuan: {selected.place}
                    </Text>
                  </View>

                  {session.role === 'officer' && (
                    <>
                      <View
                        style={[
                          styles.proofBox,
                          {
                            backgroundColor: colors.surfaceTonal,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text style={[typography.label, { color: colors.brand }]}>
                          Ciri pembeda dari pemilik
                        </Text>
                        <Text style={[typography.body, { color: colors.ink }]}>
                          {selected.proof}
                        </Text>
                      </View>

                      {!!selected.pushStatus && (
                        <View style={styles.inlinePlace}>
                          <MaterialIcons
                            name="notifications"
                            size={17}
                            color={colors.brand}
                          />
                          <Text style={[typography.caption, { color: colors.inkMuted, flex: 1 }]}>
                            Status push: {selected.pushStatus}
                          </Text>
                        </View>
                      )}
                    </>
                  )}
                </View>

                {session.role === 'officer' && selected.status === 'pending' && (
                  <View style={sharedStyles.row}>
                    <Button
                      title="Setujui klaim"
                      variant="accent"
                      icon="check-circle"
                      disabled={busy}
                      style={{ flex: 1 }}
                      onPress={() =>
                        changeClaim(selected.id, 'decision', 'approved')
                      }
                    />
                    <Button
                      title="Tolak klaim"
                      variant="danger"
                      icon="cancel"
                      disabled={busy}
                      style={{ flex: 1 }}
                      onPress={() =>
                        changeClaim(selected.id, 'decision', 'rejected')
                      }
                    />
                  </View>
                )}

                {session.role === 'officer' && selected.status === 'approved' && (
                  <View style={{ gap: spacing.sm }}>
                    <Button
                      title="Catat barang sudah diambil"
                      variant="primary"
                      icon="inventory-2"
                      disabled={busy}
                      onPress={() => changeClaim(selected.id, 'collect')}
                    />
                    {!selected.ticket && (
                      <Button
                        title="Coba kirim push lagi"
                        variant="tonal"
                        icon="send"
                        disabled={busy}
                        onPress={() => changeClaim(selected.id, 'notify')}
                      />
                    )}
                    {!!selected.ticket && (
                      <Button
                        title="Periksa tanda terima push"
                        variant="outlined"
                        icon="receipt-long"
                        disabled={busy}
                        onPress={() => changeClaim(selected.id, 'receipt')}
                      />
                    )}
                  </View>
                )}

                <Button
                  title="Tutup detail"
                  variant="outlined"
                  compact
                  onPress={() => setSelected(null)}
                />
              </Card>
            )}
          </>
        )}
      </ScrollView>

      <ActionSheet
        visible={Boolean(chosenReport)}
        title={chosenReport ? `Klaim: ${chosenReport.title}` : 'Ajukan klaim'}
        subtitle={
          chosenReport
            ? `Lokasi temuan: ${chosenReport.place}`
            : ''
        }
        onClose={() => setChosenReport(null)}
      >
        <Field
          label="Ciri pembeda untuk petugas"
          placeholder="Sebutkan tanda khusus yang hanya diketahui pemilik"
          hint="Minimal 5 karakter. Hanya petugas yang dapat membaca ciri pembeda ini."
          value={proof}
          onChangeText={setProof}
          maxLength={300}
          multiline
        />
        <Button
          title="Kirim klaim"
          variant="accent"
          icon="send"
          loading={busy}
          disabled={proof.trim().length < 5}
          onPress={submitClaim}
        />
        <Button
          title="Batal"
          variant="outlined"
          disabled={busy}
          onPress={() => setChosenReport(null)}
        />
      </ActionSheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loginBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  loginLogoBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD6E4',
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginLogo: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pushHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  compactRowCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  inlinePlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  detailMetaBlock: {
    gap: spacing.sm,
  },
  proofBox: {
    padding: spacing.md,
    borderRadius: radii.input,
    borderWidth: 1,
    gap: 4,
  },
});
