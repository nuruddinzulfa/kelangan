import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatCoords, formatDistance } from './location';
import { radii, spacing, typography, useTheme } from './theme';

const logoSource = require('../assets/logo.png');

export function AppHeader({
  title = 'Kelangan',
  subtitle,
  showBack,
  onBack,
  roleLabel,
}) {
  const { colors, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ backgroundColor: colors.headerBg, paddingTop: insets.top }}>
      <View style={styles.headerRow}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={onBack}
            android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
            style={({ pressed }) => [
              styles.headerIconBtn,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.headerInk} />
          </Pressable>
        ) : (
          <View style={styles.logoBadge}>
            <Image
              source={logoSource}
              style={styles.logoImage}
              accessibilityLabel="Logo Kelangan"
            />
          </View>
        )}

        <View style={styles.headerTextWrap}>
          <Text
            style={[typography.headline, { color: colors.headerInk }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {!!subtitle && (
            <Text
              style={[typography.caption, { color: colors.headerMuted }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>

        {!!roleLabel && (
          <View
            style={[
              styles.rolePill,
              { backgroundColor: colors.accent },
            ]}
          >
            <Text style={[typography.caption, { color: colors.onAccent, fontWeight: '800' }]}>
              {roleLabel}
            </Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
          onPress={toggleTheme}
          android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
          style={({ pressed }) => [
            styles.headerIconBtn,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <MaterialIcons
            name={isDark ? 'light-mode' : 'dark-mode'}
            size={22}
            color={colors.headerInk}
          />
        </Pressable>
      </View>
      <View style={[styles.headerAccentBar, { backgroundColor: colors.accent }]} />
    </View>
  );
}

export function BottomNav({ activeTab, onSelect, disabled }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const items = [
    { key: 'drafts', label: 'Draf lokal', icon: 'inventory' },
    { key: 'online', label: 'Layanan bersama', icon: 'hub' },
  ];

  return (
    <View
      style={[
        styles.bottomNav,
        {
          backgroundColor: colors.navBg,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, spacing.sm),
        },
      ]}
    >
      {items.map((item) => {
        const selected = activeTab === item.key;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: Boolean(disabled) }}
            disabled={disabled}
            onPress={() => onSelect(item.key)}
            style={({ pressed }) => [
              styles.bottomNavItem,
              { opacity: disabled ? 0.45 : pressed ? 0.78 : 1 },
            ]}
          >
            <View
              style={[
                styles.bottomNavPill,
                selected && { backgroundColor: colors.navIndicator },
              ]}
            >
              <MaterialIcons
                name={item.icon}
                size={22}
                color={selected ? colors.brand : colors.inkMuted}
              />
            </View>
            <Text
              style={[
                typography.caption,
                {
                  color: selected ? colors.brand : colors.inkMuted,
                  fontWeight: selected ? '800' : '600',
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  icon,
  compact,
  style,
}) {
  const { colors } = useTheme();
  const isDisabled = Boolean(disabled || loading);

  const paletteMap = {
    primary: {
      bg: colors.brand,
      fg: colors.onBrand,
      border: 'transparent',
    },
    accent: {
      bg: colors.accent,
      fg: colors.onAccent,
      border: 'transparent',
    },
    tonal: {
      bg: colors.surfaceTonal,
      fg: colors.brand,
      border: 'transparent',
    },
    outlined: {
      bg: 'transparent',
      fg: colors.ink,
      border: colors.borderStrong,
    },
    danger: {
      bg: colors.dangerBg,
      fg: colors.dangerInk,
      border: 'transparent',
    },
  };

  const scheme = paletteMap[variant] || paletteMap.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      disabled={isDisabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(128,128,128,0.18)' }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: scheme.bg,
          borderColor: scheme.border,
          borderWidth: scheme.border === 'transparent' ? 0 : 1.5,
          opacity: isDisabled ? 0.45 : pressed ? 0.86 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={scheme.fg} />
      ) : (
        !!icon && <MaterialIcons name={icon} size={19} color={scheme.fg} />
      )}
      <Text
        style={[
          styles.buttonText,
          { color: scheme.fg },
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  maxLength,
  value = '',
  secureToggle,
  secureTextEntry,
  onPaste,
  ...props
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  const isSecure = secureToggle ? hidden : Boolean(secureTextEntry);

  async function handlePaste() {
    const pasted = (await Clipboard.getStringAsync()).trim();
    if (onPaste) onPaste(pasted);
  }

  return (
    <View style={styles.fieldWrap}>
      <View style={styles.fieldLabelRow}>
        <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
        {typeof maxLength === 'number' && (
          <Text style={[typography.caption, { color: colors.inkMuted }]}>
            {value.length}/{maxLength}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: colors.surface,
            borderColor: focused ? colors.accentDeep : colors.borderStrong,
            borderWidth: focused ? 2 : 1.25,
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.inkMuted}
          value={value}
          maxLength={maxLength}
          secureTextEntry={isSecure}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            props.multiline && styles.inputMultiline,
            { color: colors.ink },
          ]}
          {...props}
        />
        {!!onPaste && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Tempel ke ' + label}
            onPress={handlePaste}
            style={({ pressed }) => [
              styles.inputActionBtn,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <MaterialIcons name="content-paste" size={20} color={colors.brand} />
          </Pressable>
        )}
        {secureToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan kode peran' : 'Sembunyikan kode peran'}
            onPress={() => setHidden((prev) => !prev)}
            style={styles.inputActionBtn}
          >
            <MaterialIcons
              name={hidden ? 'visibility' : 'visibility-off'}
              size={20}
              color={colors.inkMuted}
            />
          </Pressable>
        )}
      </View>

      {!!hint && (
        <Text style={[typography.caption, { color: colors.inkMuted }]}>
          {hint}
        </Text>
      )}
    </View>
  );
}

export function CopyCodeChip({ id, onCopied }) {
  const { colors } = useTheme();
  const code = rawShortCode(id);
  if (!code) return null;

  async function copyCode() {
    await Clipboard.setStringAsync(code);
    onCopied?.(code);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Salin kode unik ${code}`}
      onPress={copyCode}
      android_ripple={{ color: 'rgba(128,128,128,0.18)' }}
      style={({ pressed }) => [
        styles.copyChip,
        {
          backgroundColor: colors.surfaceWarm,
          borderColor: colors.accentDeep,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <MaterialIcons name="tag" size={16} color={colors.accentTextWarm} />
      <Text
        style={[
          typography.label,
          { color: colors.accentTextWarm, letterSpacing: 0.6 },
        ]}
      >
        {code}
      </Text>
      <View style={[styles.copyChipDivider, { backgroundColor: colors.accentDeep }]} />
      <MaterialIcons name="content-copy" size={15} color={colors.accentTextWarm} />
      <Text style={[typography.caption, { color: colors.accentTextWarm, fontWeight: '700' }]}>
        Salin
      </Text>
    </Pressable>
  );
}

export function CodeSearchBar({
  label = 'Cari barang dengan kode unik',
  placeholder = 'Ketik atau tempel kode, misal C6BF6D',
  value,
  onChangeText,
  onSubmit,
  onClear,
  onEmptyClipboard,
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  async function pasteAndSearch() {
    const raw = (await Clipboard.getStringAsync()).trim();
    if (!raw) {
      onEmptyClipboard?.();
      return;
    }
    const clean = raw.replace(/^#/, '');
    onChangeText(clean);
    onSubmit?.(clean);
  }

  return (
    <View
      style={[
        styles.searchCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: colors.ground,
            borderColor: focused ? colors.accentDeep : colors.borderStrong,
            borderWidth: focused ? 2 : 1.25,
          },
        ]}
      >
        <View style={styles.searchPrefixIcon}>
          <MaterialIcons name="search" size={20} color={colors.inkMuted} />
        </View>
        <TextInput
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={colors.inkMuted}
          value={value}
          onChangeText={onChangeText}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => onSubmit?.(value)}
          style={[styles.input, { paddingLeft: 0, color: colors.ink }]}
        />
        {!!value && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            onPress={() => {
              onChangeText('');
              onClear?.();
            }}
            style={styles.inputActionBtn}
          >
            <MaterialIcons name="close" size={20} color={colors.inkMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.searchActionRow}>
        <Button
          title="Tempel kode"
          variant="tonal"
          icon="content-paste"
          compact
          onPress={pasteAndSearch}
          style={{ flex: 1 }}
        />
        <Button
          title="Cari barang"
          variant="accent"
          icon="search"
          compact
          onPress={() => onSubmit?.(value)}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

export function GpsInfoRow({ coords, myCoords, onOpenMaps, onRemove }) {
  const { colors } = useTheme();
  const formatted = formatCoords(coords);
  if (!formatted) return null;
  const dist = myCoords ? formatDistance(myCoords, coords) : '';

  return (
    <View
      style={[
        styles.gpsBox,
        { backgroundColor: colors.surfaceTonal, borderColor: colors.border },
      ]}
    >
      <View style={styles.gpsHeaderRow}>
        <MaterialIcons name="gps-fixed" size={18} color={colors.brand} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[typography.caption, { color: colors.ink, fontWeight: '700' }]}>
            GPS: {formatted}
          </Text>
          {!!dist && (
            <Text style={[typography.caption, { color: colors.accentText, fontWeight: '700' }]}>
              Jarak: {dist}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.gpsActionRow}>
        <Button
          title="Buka di Maps"
          variant="primary"
          icon="map"
          compact
          onPress={onOpenMaps}
          style={{ flex: 1 }}
        />
        {!!onRemove && (
          <Button
            title="Hapus GPS"
            variant="outlined"
            icon="location-off"
            compact
            onPress={onRemove}
          />
        )}
      </View>
    </View>
  );
}

export function Card({ children, style, warm }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: warm ? colors.surfaceWarm : colors.surface,
          borderColor: warm ? colors.accentDeep : colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function StatusBadge({ statusKey, customLabel, customIcon }) {
  const { colors } = useTheme();
  const meta = colors.status[statusKey] || {
    bg: colors.surfaceTonal,
    ink: colors.ink,
    icon: customIcon || 'info-outline',
    label: customLabel || statusKey,
  };

  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <MaterialIcons name={customIcon || meta.icon} size={15} color={meta.ink} />
      <Text style={[typography.caption, { color: meta.ink, fontWeight: '700' }]}>
        {customLabel || meta.label}
      </Text>
    </View>
  );
}

export function LocationPhotoCard({
  photoUri,
  place,
  title,
  note,
  metaText,
  statusKey,
  codeId,
  onCodeCopied,
  coords,
  myCoords,
  onOpenMaps,
  footer,
  onPress,
}) {
  const { colors } = useTheme();
  const baseCardStyle = [
    styles.photoCard,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
  ];

  const innerContent = (
    <>
      <View style={[styles.photoFrame, { backgroundColor: colors.surfaceTonal }]}>
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={styles.photoImage}
            resizeMode="cover"
            accessibilityLabel={'Foto ' + title}
          />
        ) : (
          <View style={styles.photoEmpty}>
            <MaterialIcons name="photo-camera" size={28} color={colors.inkMuted} />
            <Text style={[typography.caption, { color: colors.inkMuted }]}>
              Belum ada foto terlampir
            </Text>
          </View>
        )}

        <View style={[styles.locationScrim, { backgroundColor: colors.scrim }]}>
          <MaterialIcons name="location-on" size={16} color={colors.accent} />
          <Text
            style={[typography.caption, { color: '#FFFFFF', fontWeight: '700', flex: 1 }]}
            numberOfLines={1}
          >
            {place || 'Lokasi belum diisi'}
          </Text>
          {!!formatCoords(coords) && (
            <MaterialIcons name="gps-fixed" size={15} color={colors.accent} />
          )}
        </View>
      </View>

      <View style={styles.photoCardBody}>
        <View style={styles.photoCardTopRow}>
          <Text
            style={[typography.title, { color: colors.ink, flex: 1 }]}
            numberOfLines={2}
          >
            {title || 'Tanpa nama barang'}
          </Text>
          {!!statusKey && <StatusBadge statusKey={statusKey} />}
        </View>

        {!!codeId && (
          <View style={styles.codeMetaRow}>
            <CopyCodeChip id={codeId} onCopied={onCodeCopied} />
          </View>
        )}

        {!!note && (
          <Text
            style={[typography.body, { color: colors.inkMuted }]}
            numberOfLines={2}
          >
            {note}
          </Text>
        )}

        {!!metaText && (
          <Text style={[typography.caption, { color: colors.inkMuted }]}>
            {metaText}
          </Text>
        )}

        {!!coords && !!onOpenMaps && (
          <GpsInfoRow
            coords={coords}
            myCoords={myCoords}
            onOpenMaps={onOpenMaps}
          />
        )}

        {!!footer && <View style={styles.photoCardFooter}>{footer}</View>}
      </View>
    </>
  );

  if (!onPress) {
    return <View style={baseCardStyle}>{innerContent}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: 'rgba(128,128,128,0.12)' }}
      style={({ pressed }) => [
        ...baseCardStyle,
        {
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {innerContent}
    </Pressable>
  );
}

export function ClaimProgressStrip({ status }) {
  const { colors } = useTheme();

  if (status === 'rejected') {
    return (
      <View style={[styles.rejectedStrip, { backgroundColor: colors.dangerBg }]}>
        <MaterialIcons name="cancel" size={18} color={colors.dangerInk} />
        <Text style={[typography.label, { color: colors.dangerInk, flex: 1 }]}>
          Klaim ditolak petugas. Barang tidak diserahkan pada klaim ini.
        </Text>
      </View>
    );
  }

  const steps = [
    { key: 'pending', label: 'Menunggu' },
    { key: 'approved', label: 'Disetujui' },
    { key: 'collected', label: 'Diambil' },
  ];
  const currentIndex = Math.max(
    0,
    steps.findIndex((item) => item.key === status),
  );

  return (
    <View style={styles.progressRow}>
      {steps.map((step, index) => {
        const done = index <= currentIndex;
        const isCurrent = index === currentIndex;
        return (
          <View key={step.key} style={styles.progressStep}>
            <View style={styles.progressTop}>
              <View
                style={[
                  styles.progressDot,
                  {
                    backgroundColor: done ? colors.brand : colors.surfaceTonal,
                    borderColor: isCurrent ? colors.accent : 'transparent',
                    borderWidth: isCurrent ? 2.5 : 0,
                  },
                ]}
              >
                <MaterialIcons
                  name={done ? 'check' : 'radio-button-unchecked'}
                  size={14}
                  color={done ? colors.onBrand : colors.inkMuted}
                />
              </View>
              {index < steps.length - 1 && (
                <View
                  style={[
                    styles.progressLine,
                    {
                      backgroundColor:
                        index < currentIndex ? colors.brand : colors.border,
                    },
                  ]}
                />
              )}
            </View>
            <Text
              style={[
                typography.caption,
                {
                  color: done ? colors.ink : colors.inkMuted,
                  fontWeight: isCurrent ? '800' : '600',
                },
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function FeedbackBanner({ message, tone = 'info', onDismiss }) {
  const { colors } = useTheme();
  if (!message) return null;

  const tones = {
    error: { bg: colors.dangerBg, ink: colors.dangerInk, icon: 'error-outline' },
    success: { bg: colors.successBg, ink: colors.successInk, icon: 'check-circle-outline' },
    info: { bg: colors.surfaceTonal, ink: colors.ink, icon: 'info-outline' },
  };
  const active = tones[tone] || tones.info;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: active.bg }]}
    >
      <MaterialIcons name={active.icon} size={20} color={active.ink} />
      <Text style={[typography.body, { color: active.ink, flex: 1 }]}>
        {message}
      </Text>
      {onDismiss && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup pesan"
          onPress={onDismiss}
          style={styles.bannerClose}
        >
          <MaterialIcons name="close" size={18} color={active.ink} />
        </Pressable>
      )}
    </View>
  );
}

export function EmptyState({ icon, title, description, actionTitle, onAction }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.emptyBox,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.emptyIconCircle, { backgroundColor: colors.surfaceTonal }]}>
        <MaterialIcons name={icon} size={28} color={colors.brand} />
      </View>
      <Text style={[typography.title, { color: colors.ink, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text style={[typography.body, { color: colors.inkMuted, textAlign: 'center' }]}>
        {description}
      </Text>
      {!!actionTitle && !!onAction && (
        <Button
          title={actionTitle}
          variant="accent"
          onPress={onAction}
          style={{ marginTop: spacing.xs }}
        />
      )}
    </View>
  );
}

export function SectionHeader({ title, count, action }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleWrap}>
        <Text style={[typography.section, { color: colors.ink }]}>{title}</Text>
        {typeof count === 'number' && (
          <View style={[styles.countPill, { backgroundColor: colors.surfaceTonal }]}>
            <Text style={[typography.caption, { color: colors.brand, fontWeight: '800' }]}>
              {count}
            </Text>
          </View>
        )}
      </View>
      {action}
    </View>
  );
}

export function ActionSheet({ visible, title, subtitle, onClose, children }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.sheetRoot}
      >
        <Pressable
          accessibilityLabel="Tutup panel"
          style={[styles.sheetBackdrop, { backgroundColor: colors.backdrop }]}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheetCard,
            {
              backgroundColor: colors.surface,
              paddingBottom: Math.max(insets.bottom, spacing.xl),
            },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.title, { color: colors.ink }]}>{title}</Text>
              {!!subtitle && (
                <Text style={[typography.caption, { color: colors.inkMuted }]}>
                  {subtitle}
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              onPress={onClose}
              style={styles.sheetCloseBtn}
            >
              <MaterialIcons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            nestedScrollEnabled
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function FilterChip({ label, selected, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.brand : colors.surface,
          borderColor: selected ? colors.brand : colors.borderStrong,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          typography.caption,
          {
            color: selected ? colors.onBrand : colors.ink,
            fontWeight: '700',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function rawShortCode(id) {
  if (!id || typeof id !== 'string') return '';
  return id.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();
}

export function shortCode(id) {
  const raw = rawShortCode(id);
  return raw ? '#' + raw : '';
}

export function matchesItemQuery(item, query) {
  const clean = (query || '').trim().toUpperCase();
  if (!clean) return true;
  const codeQuery = clean.replace(/^#/, '');
  const codes = [
    rawShortCode(item.id),
    rawShortCode(item.reportId),
    (item.id || '').toUpperCase(),
    (item.reportId || '').toUpperCase(),
  ];
  if (codes.some((c) => c && c.includes(codeQuery))) return true;
  const haystack = `${item.title || ''} ${item.place || ''} ${item.note || ''}`.toUpperCase();
  return haystack.includes(clean);
}

export function isExactCodeMatch(item, query) {
  const codeQuery = (query || '').trim().replace(/^#/, '').toUpperCase();
  if (codeQuery.length < 4) return false;
  return (
    rawShortCode(item.id) === codeQuery ||
    rawShortCode(item.reportId) === codeQuery ||
    (item.id || '').toUpperCase() === codeQuery
  );
}

export function formatShortDate(iso) {
  if (!iso) return 'Belum disimpan';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Tersimpan';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

export const sharedStyles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: 112,
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.fab,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});

const styles = StyleSheet.create({
  headerRow: {
    minHeight: 62,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  headerIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    gap: 1,
  },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.badge,
  },
  headerAccentBar: {
    height: 3,
    width: '100%',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  bottomNavItem: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bottomNavPill: {
    paddingHorizontal: 20,
    paddingVertical: 5,
    borderRadius: 16,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonCompact: {
    minHeight: 48,
    paddingHorizontal: 14,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  fieldWrap: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputBox: {
    minHeight: 48,
    borderRadius: radii.input,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputMultiline: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  inputActionBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.button,
    borderWidth: 1.25,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  copyChipDivider: {
    width: 1,
    height: 16,
    opacity: 0.5,
    marginHorizontal: 2,
  },
  searchCard: {
    padding: spacing.lg,
    borderRadius: radii.card,
    borderWidth: 1,
    gap: spacing.sm,
  },
  searchPrefixIcon: {
    width: 40,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 2,
  },
  gpsBox: {
    padding: spacing.md,
    borderRadius: radii.input,
    borderWidth: 1,
    gap: spacing.sm,
  },
  gpsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  gpsActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.card,
    borderWidth: 1,
    gap: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.badge,
    alignSelf: 'flex-start',
  },
  photoCard: {
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 28,
  },
  locationScrim: {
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
  photoCardBody: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  photoCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  codeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  photoCardFooter: {
    marginTop: spacing.xs,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  progressStep: {
    flex: 1,
    gap: 6,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 4,
  },
  rejectedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.input,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.input,
  },
  bannerClose: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  emptyBox: {
    padding: spacing.xxl,
    borderRadius: radii.card,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.md,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.badge,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetCard: {
    maxHeight: '84%',
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sheetCloseBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetScrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.button,
    borderWidth: 1.25,
    justifyContent: 'center',
  },
});
