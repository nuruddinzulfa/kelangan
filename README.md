# Kelangan

**Kelangan** (bahasa Jawa: *kehilangan*) adalah aplikasi Android layanan barang hilang dan temuan kampus berbasis React Native + Expo SDK 58 dan backend Node.js murni untuk Praktikum Pemrograman Mobile Pertemuan 12.

Aplikasi ini menggabungkan tiga peran dalam satu alur kerja:
1. **Penemu:** Memotret barang temuan, menyimpan draf lokal berfoto, menjadwalkan pengingat lokal Android, lalu mengirim laporan ke layanan bersama.
2. **Pemilik:** Mendaftarkan perangkat untuk push notification, melihat barang berstatus terbuka, mengajukan klaim dengan ciri pembeda rahasia, dan memantau status klaim.
3. **Petugas:** Meninjau ciri pembeda, memutuskan persetujuan atau penolakan klaim (otomatis memicu push ke pemilik saat disetujui), memeriksa tanda terima push, dan mencatat penyerahan barang.

## Struktur Folder

```text
kelangan/
  App.js                 # Navigasi utama, daftar & formulir draf, BackHandler, respons notifikasi
  index.js               # Entry point Expo
  app.config.js          # Konfigurasi Expo, ikon/splash Kelangan, izin alarm & plugin native
  eas.json               # Profil build APK development build
  package.json           # Dependensi Expo SDK 58 & skrip npm
  .env.example           # Contoh variabel klien (EXPO_PUBLIC_API_URL, EXPO_PUBLIC_EAS_PROJECT_ID)
  assets/                # Ikon launcher, adaptive icon, splash, dan logo resmi Kelangan
  src/
    theme.js             # Token warna Light/Dark dari logo Kelangan, tipografi Material 3, radius
    ui.js                # Komponen UI bersama (AppHeader, BottomNav, LocationPhotoCard, ActionSheet, dll.)
    CameraScreen.js      # Layar kamera full-bleed tanpa suara rana, izin kamera, shutter lock, pratinjau
    drafts.js            # Persistensi draf AsyncStorage + salin foto permanen ke Paths.document
    location.js          # Akses GPS, reverse geocode, buka Google Maps, dan hitung jarak untuk 3 peran
    notifications.js     # Kanal Android (pengingat, klaim), pengingat lokal, registrasi Expo Push
    api.js               # Klien HTTP fetch dengan Bearer token dan timeout 12 detik
    Online.js            # Layar Layanan Bersama 3 peran dengan GPS, salin kode, & pencarian kode unik
  server/
    .env.example         # Contoh konfigurasi port, host, dan 3 kode peran
    server.mjs           # Backend HTTP Node.js murni dengan penyimpanan atomik JSON & Expo Push
    server.test.mjs      # Uji otomatis alur lengkap backend menggunakan node:test
  docs/
    MATRIKS_UJI_PERANGKAT.md  # Template matriks pengujian perangkat HP Android
    REFLEKSI_P12.md           # Draft jawaban pertanyaan refleksi & checklist arsip ZIP
  DESIGN.md              # Dokumentasi sistem desain Kelangan
```

## Menjalankan Tahap 1 & 2 (Expo Go di HP Android)

Prasyarat: Node.js `>= 22`, HP Android dengan **Expo Go (SDK 58)** pada Wi-Fi yang sama dengan laptop.

Pada Windows PowerShell (jika `npm.ps1` diblokir oleh ExecutionPolicy, gunakan `npm.cmd` dan `npx.cmd`):

```powershell
npm.cmd install
npx.cmd expo start --go --lan
```

Pindai QR dari aplikasi Expo Go di HP Android. Jika jaringan LAN memblokir koneksi Metro, jalankan:

```powershell
npx.cmd expo start --go --tunnel
```

## Menjalankan Uji Otomatis Backend

```powershell
npm.cmd test
```

## Menjalankan Tahap 3 (Server LAN, 3 Peran, & Push Notification)

### 1. Jalankan Server Backend di Laptop

```powershell
Copy-Item server/.env.example server/.env
```

Edit `server/.env` dan isi `TEMU_FINDER_CODE`, `TEMU_OWNER_CODE`, serta `TEMU_OFFICER_CODE` dengan tiga kode berbeda (masing-masing minimal 12 karakter). Jalankan server pada terminal pertama:

```powershell
npm.cmd run server
```

Cari alamat IPv4 Wi-Fi laptop dengan `ipconfig`, lalu uji dari browser HP ke `http://<IPv4-Laptop>:8787/health` hingga menampilkan `{"ok":true}`.

### 2. Hubungkan Aplikasi ke Server LAN

```powershell
Copy-Item .env.example .env
```

Isi `EXPO_PUBLIC_API_URL=http://<IPv4-Laptop>:8787`, simpan, lalu mulai ulang Metro:

```powershell
npx.cmd expo start --go --lan --clear
```

### 3. Setup Firebase FCM V1 & Build APK Development Build (Untuk Push Notification)

Expo Go tidak mendukung remote push notification Android. Untuk menguji tombol **Daftarkan HP untuk push**:

1. Buat proyek di Firebase Console, tambahkan aplikasi Android dengan package `id.ac.unimus.kelangan.lab`, lalu unduh `google-services.json` ke folder root proyek.
2. Buat dan unduh kunci *Service Account* JSON (FCM V1) dari Firebase Project Settings.
3. Hubungkan proyek ke akun Expo (EAS):
   ```powershell
   npx.cmd eas-cli@latest login
   npx.cmd eas-cli@latest init
   ```
   Masukkan Project ID yang tercetak ke `.env` (`EXPO_PUBLIC_EAS_PROJECT_ID`) dan sebagai nilai cadangan di `app.config.js`.
4. Unggah kunci *Service Account* FCM V1 ke EAS:
   ```powershell
   npx.cmd eas-cli@latest credentials --platform android
   ```
5. Bangun dan pasang APK *development build*:
   ```powershell
   npx.cmd eas-cli@latest build --platform android --profile development
   ```
6. Setelah APK terpasang di HP Android, jalankan Metro dalam mode *dev client*:
   ```powershell
   npx.cmd expo start --dev-client --lan
   ```

## Keamanan Berkas Rahasia

Berkas `.env`, `server/.env`, `server/data/`, `google-services.json`, dan `*service-account*.json` sudah dikecualikan di `.gitignore` dan `.easignore`. Pastikan berkas tersebut tidak ikut dikemas saat membuat arsip ZIP tugas.
