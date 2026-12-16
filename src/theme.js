import { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const radii = {
  badge: 6,
  input: 10,
  button: 10,
  card: 14,
  sheet: 20,
  fab: 16,
};

export const typography = {
  headline: { fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: -0.3 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 },
  section: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  caption: { fontSize: 12, lineHeight: 17, fontWeight: '500' },
};

export const lightColors = {
  mode: 'light',
  ground: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceTonal: '#E8EEF5',
  surfaceWarm: '#FEF6E7',
  ink: '#11223A',
  inkMuted: '#4B5C74',
  brand: '#1A375E',
  brandDeep: '#122E56',
  onBrand: '#FFFFFF',
  headerBg: '#1A375E',
  headerInk: '#FFFFFF',
  headerMuted: '#D6E2F0',
  accent: '#F59E10',
  accentDeep: '#D87708',
  accentText: '#944D00',
  accentTextWarm: '#8A4700',
  onAccent: '#181103',
  border: '#CBD6E4',
  borderStrong: '#7B8FA8',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  dangerInk: '#991B1B',
  onDanger: '#FFFFFF',
  successBg: '#DCFCE7',
  successInk: '#14532D',
  scrim: 'rgba(18, 46, 86, 0.90)',
  backdrop: 'rgba(12, 21, 36, 0.56)',
  navBg: '#FFFFFF',
  navIndicator: '#E8EEF5',
  status: {
    pending: { bg: '#FEF3C7', ink: '#854D0E', icon: 'schedule', label: 'Menunggu verifikasi' },
    approved: { bg: '#DCFCE7', ink: '#14532D', icon: 'check-circle-outline', label: 'Disetujui' },
    rejected: { bg: '#FEE2E2', ink: '#991B1B', icon: 'cancel', label: 'Ditolak' },
    collected: { bg: '#E8EEF5', ink: '#1A375E', icon: 'inventory-2', label: 'Sudah diambil' },
    posted: { bg: '#E8EEF5', ink: '#1A375E', icon: 'campaign', label: 'Terbuka' },
    reserved: { bg: '#FEF3C7', ink: '#854D0E', icon: 'bookmark-added', label: 'Dipesan' },
  },
};

export const darkColors = {
  mode: 'dark',
  ground: '#0C1524',
  surface: '#142238',
  surfaceTonal: '#1C304E',
  surfaceWarm: '#2B2112',
  ink: '#F2F5FA',
  inkMuted: '#A3B4CC',
  brand: '#7DB1F0',
  brandDeep: '#1A375E',
  onBrand: '#0A182B',
  headerBg: '#122E56',
  headerInk: '#F2F5FA',
  headerMuted: '#C9D8EB',
  accent: '#F59E10',
  accentDeep: '#F59E10',
  accentText: '#FBB946',
  accentTextWarm: '#FDE68A',
  onAccent: '#181103',
  border: '#283D5C',
  borderStrong: '#6B88B0',
  danger: '#F87171',
  dangerBg: '#3D1418',
  dangerInk: '#FCA5A5',
  onDanger: '#2A070B',
  successBg: '#123524',
  successInk: '#86EFAC',
  scrim: 'rgba(12, 21, 36, 0.92)',
  backdrop: 'rgba(4, 9, 18, 0.72)',
  navBg: '#101C30',
  navIndicator: '#1C304E',
  status: {
    pending: { bg: '#3D2A09', ink: '#FDE68A', icon: 'schedule', label: 'Menunggu verifikasi' },
    approved: { bg: '#123524', ink: '#86EFAC', icon: 'check-circle-outline', label: 'Disetujui' },
    rejected: { bg: '#3D1418', ink: '#FCA5A5', icon: 'cancel', label: 'Ditolak' },
    collected: { bg: '#1A3050', ink: '#BFDBFE', icon: 'inventory-2', label: 'Sudah diambil' },
    posted: { bg: '#1A3050', ink: '#BFDBFE', icon: 'campaign', label: 'Terbuka' },
    reserved: { bg: '#3D2A09', ink: '#FDE68A', icon: 'bookmark-added', label: 'Dipesan' },
  },
};

const ThemeContext = createContext({
  colors: lightColors,
  isDark: false,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [override, setOverride] = useState(null);

  const isDark = override ? override === 'dark' : systemScheme === 'dark';

  const value = useMemo(
    () => ({
      colors: isDark ? darkColors : lightColors,
      isDark,
      toggleTheme: () => setOverride(isDark ? 'light' : 'dark'),
    }),
    [isDark],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
