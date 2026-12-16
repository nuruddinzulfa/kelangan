import { Linking } from 'react-native';
import * as Location from 'expo-location';

function cleanCoords(coords) {
  if (!coords) return null;
  const latitude = Number(coords.latitude);
  const longitude = Number(coords.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export function formatCoords(coords) {
  const valid = cleanCoords(coords);
  if (!valid) return '';
  return `${valid.latitude.toFixed(5)}, ${valid.longitude.toFixed(5)}`;
}

export async function captureGpsLocation() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Izin lokasi GPS belum diberikan. Periksa pengaturan HP.');
  }

  let position = null;
  try {
    position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
  } catch {
    position = await Location.getLastKnownPositionAsync();
  }

  const coords = cleanCoords(position?.coords);
  if (!coords) {
    throw new Error('Lokasi GPS belum terdeteksi. Aktifkan GPS HP lalu coba lagi.');
  }

  let label = '';
  try {
    const places = await Location.reverseGeocodeAsync(coords);
    const first = places?.[0];
    if (first) {
      const parts = [
        first.name,
        first.street,
        first.district || first.subregion,
        first.city,
      ].filter((part, idx, arr) => part && arr.indexOf(part) === idx);
      label = parts.slice(0, 3).join(', ').slice(0, 100);
    }
  } catch {
    // Tetap gunakan koordinat jika reverse geocode gagal atau offline.
  }

  return { coords, label };
}

export async function openInMaps(coords) {
  const valid = cleanCoords(coords);
  if (!valid) {
    throw new Error('Koordinat GPS tidak tersedia.');
  }
  const url = `https://www.google.com/maps/search/?api=1&query=${valid.latitude},${valid.longitude}`;
  await Linking.openURL(url);
}

export function formatDistance(fromCoords, toCoords) {
  const a = cleanCoords(fromCoords);
  const b = cleanCoords(toCoords);
  if (!a || !b) return '';

  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const lat1 = a.latitude * rad;
  const lat2 = b.latitude * rad;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const meters = 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

  if (meters < 1000) {
    return `${Math.round(meters)} m dari posisimu`;
  }
  return `${(meters / 1000).toFixed(2)} km dari posisimu`;
}
