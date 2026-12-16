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
import { captureGpsLocation, formatCoords, openInMaps } from './location';
import { registerPush } from './notifications';
import { radii, spacing, typography, useTheme } from './theme';
import {
  ActionSheet,
  Button,
  Card,
  ClaimProgressStrip,
  CodeSearchBar,
  CopyCodeChip,
  EmptyState,
  FeedbackBanner,
  Field,
  FilterChip,
  GpsInfoRow,
  isExactCodeMatch,
  LocationPhotoCard,
  matchesItemQuery,
  rawShortCode,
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
  finder: 'Kirim draf berfoto dan lokasi GPS ke layanan bersama kampus.',
  owner: 'Daftarkan HP untuk push, cek lokasi GPS barang, dan ajukan klaim.',
  officer: 'Verifikasi ciri pembeda, cek lokasi GPS, kirim keputusan, dan catat pengambilan.',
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
  const [searchQuery, setSearchQuery] = useState('');
  const [myCoords, setMyCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [feedback, setFeedback] = useState({ text: '', tone: 'info' });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const attemptedLink = useRef(null);
  const scrollRef = useRef(null);

  function showMessage(text, tone = 'info') {
    setFeedback({ text, tone });
    if (text) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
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
    setFeedback({ text: '', tone: 'info' });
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

  function login(overrideCode) {
    const candidate = (
      typeof overrideCode === 'string' ? overrideCode : code
    ).trim();
    if (!candidate) {
      showMessage('Masukkan kode peran terlebih dahulu.', 'error');
      return;
    }
    if (candidate.length < 12) {
      showMessage(
        'Kode peran server minimal 12 karakter (Penemu, Pemilik, atau Petugas). Untuk mencari barang dengan kode 6 karakter, gunakan kolom pencarian di tab Draf lokal atau setelah masuk layanan.',
        'error',
      );
      return;
    }
    run(async () => {
      const { role } = await api('/session', candidate);
      const auth = { role, code: candidate };
      setSession(auth);
      setCode('');
      setClaims([]);
      setSelected(null);
      setFilter('all');
      setSearchQuery('');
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
    setSearchQuery('');
    setFeedback({ text: '', tone: 'info' });
    attemptedLink.current = null;
  }

  async function activateMyGps() {
    if (gpsLoading || busy) return;
    setGpsLoading(true);
    setFeedback({ text: '', tone: 'info' });
    try {
      const { coords, label } = await captureGpsLocation();
      setMyCoords(coords);
      showMessage(
        label
          ? `GPS aktif di ${label}. Jarak ke titik penemuan kini ditampilkan.`
          : `GPS aktif (${formatCoords(coords)}). Jarak ke titik penemuan kini ditampilkan.`,
        'success',
      );
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      setGpsLoading(false);
    }
  }

  async function openLocationMaps(coords) {
    try {
      await openInMaps(coords);
    } catch (err) {
      showMessage(err.message, 'error');
    }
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
        coords: draft.coords || null,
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

  function handleOnlineSearch(rawInput) {
    const query = (rawInput ?? searchQuery).trim();
    setSearchQuery(query);
    if (!query) {
      setFeedback({ text: '', tone: 'info' });
      return;
    }

    if (session?.role === 'owner') {
      const exactReport = reports.find((item) => isExactCodeMatch(item, query));
      if (exactReport) {
        showMessage(
          `Barang "${exactReport.title}" (${rawShortCode(exactReport.id)}) ditemukan di daftar barang terbuka.`,
          'success',
        );
        return;
      }
    }

    if (session?.role !== 'finder') {
      const exactClaim = claims.find((item) => isExactCodeMatch(item, query));
      if (exactClaim) {
        run(async () => {
          await openClaim(exactClaim.id);
          showMessage(
            `Detail klaim "${exactClaim.title}" dibuka.`,
            'success',
          );
        });
        return;
      }
    }

    const total =
      reports.filter((item) => matchesItemQuery(item, query)).length +
      claims.filter((item) => matchesItemQuery(item, query)).length;

    if (!total) {
      showMessage(
        `Tidak ada laporan atau klaim yang cocok dengan "${query}".`,
        'error',
      );
      return;
    }
    showMessage(`Ditemukan ${total} data yang cocok dengan "${query}".`, 'success');
  }

  const visibleReports = reports.filter((item) =>
    matchesItemQuery(item, searchQuery),
  );

  const filteredClaims = (
    session?.role === 'officer' && filter !== 'all'
      ? claims.filter((item) =>
          filter === 'done'
            ? item.status === 'collected' || item.status === 'rejected'
            : item.status === filter,
        )
      : claims
  ).filter((item) => matchesItemQuery(item, searchQuery));

  return (
    <KeyboardAvoidingView
      style={sharedStyles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[sharedStyles.scrollBody, { paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <FeedbackBanner
          message={feedback.text}
          tone={feedback.tone}
          onDismiss={() => setFeedback({ text: '', tone: 'info' })}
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
              Masukkan kode akses peran Penemu, Pemilik, atau Petugas (minimal 12 karakter dari server/.env). Kolom ini bukan pencarian kode barang 6 karakter.
            </Text>

            {!!claimLink && (
              <FeedbackBanner
                tone="info"
                message="Notifikasi klaim diterima. Masuk menggunakan kode Pemilik untuk langsung membuka detail klaim."
              />
            )}

            <Field
              label="Kode peran"
              placeholder="Masukkan atau tempel kode peran (min 12 karakter)"
              value={code}
              onChangeText={setCode}
              onPaste={(pasted) => {
                if (!pasted) {
                  showMessage('Papan klip masih kosong.', 'info');
                  return;
                }
                setCode(pasted);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => login()}
              secureTextEntry
              secureToggle
            />

            <Button
              title="Masuk ke layanan"
              icon="login"
              loading={busy}
              disabled={!code.trim()}
              onPress={() => login()}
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
                  title={myCoords ? 'Perbarui GPS saya' : 'Aktifkan GPS saya'}
                  variant="accent"
                  icon="my-location"
                  compact
                  loading={gpsLoading}
                  disabled={busy}
                  onPress={activateMyGps}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Muat ulang"
                  variant="tonal"
                  icon="refresh"
                  compact
                  disabled={busy}
                  onPress={() => run(() => refresh())}
                />
                <Button
                  title="Keluar"
                  variant="outlined"
                  icon="logout"
                  compact
                  disabled={busy}
                  onPress={logout}
                />
              </View>

              {!!myCoords && (
                <Text style={[typography.caption, { color: colors.accentText, fontWeight: '700' }]}>
                  Posisi GPS aktif: {formatCoords(myCoords)}
                </Text>
              )}
            </Card>

            <CodeSearchBar
              label="Cari barang / klaim dengan kode unik"
              placeholder="Tempel kode barang (misal C6BF6D) atau nama"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmit={handleOnlineSearch}
              onClear={() => setFeedback({ text: '', tone: 'info' })}
              onEmptyClipboard={() =>
                showMessage('Papan klip masih kosong. Salin kode barang dulu.', 'info')
              }
            />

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
                      codeId={draft.id}
                      onCodeCopied={(copiedCode) =>
                        showMessage(
                          `Kode unik ${copiedCode} disalin ke papan klip.`,
                          'success',
                        )
                      }
                      coords={draft.coords}
                      myCoords={myCoords}
                      onOpenMaps={() => openLocationMaps(draft.coords)}
                      metaText={
                        draft.photoUri
                          ? 'Siap dikirim ke server bersama foto'
                          : 'Tambah foto di tab Draf sebelum mengirim'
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
                  count={visibleReports.length}
                />

                {!visibleReports.length ? (
                  <Card>
                    <Text style={[typography.body, { color: colors.inkMuted }]}>
                      {reports.length
                        ? 'Tidak ada laporan yang cocok dengan pencarian ini.'
                        : 'Belum ada laporan yang tercatat di server.'}
                    </Text>
                  </Card>
                ) : (
                  visibleReports.map((report) => (
                    <Card key={report.id} style={styles.compactRowCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, gap: 4 }}>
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
                      <CopyCodeChip
                        id={report.id}
                        onCopied={(copiedCode) =>
                          showMessage(
                            `Kode unik ${copiedCode} disalin ke papan klip.`,
                            'success',
                          )
                        }
                      />
                      {!!report.coords && (
                        <GpsInfoRow
                          coords={report.coords}
                          myCoords={myCoords}
                          onOpenMaps={() => openLocationMaps(report.coords)}
                        />
                      )}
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
                  count={visibleReports.length}
                />

                {!visibleReports.length ? (
                  <EmptyState
                    icon="search-off"
                    title={
                      reports.length
                        ? 'Tidak ada barang cocok'
                        : 'Belum ada barang terbuka'
                    }
                    description={
                      reports.length
                        ? `Tidak ada barang terbuka yang cocok dengan "${searchQuery.trim()}".`
                        : 'Barang yang dilaporkan penemu dan belum dipesan akan tampil di sini. Tekan Muat ulang untuk memeriksa lagi.'
                    }
                  />
                ) : (
                  visibleReports.map((report) => (
                    <LocationPhotoCard
                      key={report.id}
                      photoUri={report.photo}
                      title={report.title}
                      place={report.place}
                      note={report.note}
                      codeId={report.id}
                      onCodeCopied={(copiedCode) =>
                        showMessage(
                          `Kode unik ${copiedCode} disalin ke papan klip.`,
                          'success',
                        )
                      }
                      coords={report.coords}
                      myCoords={myCoords}
                      onOpenMaps={() => openLocationMaps(report.coords)}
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
                        ? 'Tidak ada klaim yang cocok dengan filter atau pencarian ini.'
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
                      <CopyCodeChip
                        id={item.reportId || item.id}
                        onCopied={(copiedCode) =>
                          showMessage(
                            `Kode unik ${copiedCode} disalin ke papan klip.`,
                            'success',
                          )
                        }
                      />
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
                      Kode barang {shortCode(selected.reportId || selected.id)} · Klaim {shortCode(selected.id)}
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

                  {!!selected.coords && (
                    <GpsInfoRow
                      coords={selected.coords}
                      myCoords={myCoords}
                      onOpenMaps={() => openLocationMaps(selected.coords)}
                    />
                  )}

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
