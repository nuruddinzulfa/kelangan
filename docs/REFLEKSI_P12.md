# Jawaban Refleksi & Penjelasan Arsitektur - Kelangan (P12)

Dokumen ini disiapkan sebagai bahan penjelasan praktikum Pertemuan 12 (modul hal. 55). Sesuaikan gaya bahasanya jika ingin dipindahkan ke laporan praktikum.

---

## 1. Jawaban Pertanyaan Refleksi (Hal. 55)

### Pertanyaan 1
> **Siapa yang memutuskan waktu pengingat lokal? Siapa yang mengetahui klaim sudah disetujui?**

- **Waktu pengingat lokal diputuskan oleh Penemu** langsung pada perangkatnya sendiri melalui layar Formulir Draf (pilihan 15 detik untuk latihan atau 1 jam untuk penggunaan nyata). Karena sifatnya pengingat pribadi atas draf yang belum selesai atau belum dikirim, jadwal disimpan lokal di penjadwal OS Android tanpa melibatkan server.
- **Klaim sudah disetujui pertama kali diputuskan oleh Petugas** dan **dicatat sebagai sumber kebenaran (*source of truth*) di Server Backend** (`server/data/store.json`). Setelah server menyimpan status `approved`, barulah server meminta layanan push (Expo Push Service -> FCM) untuk memberi tahu **Pemilik**, dan Pemilik tetap dapat memverifikasi status terbarunya langsung dari endpoint `GET /claims/:id` pada server meskipun notifikasi tidak muncul.

### Pertanyaan 2
> **Mengapa foto dipindahkan dari cache sebelum rujukannya ditulis ke draf?**

- Foto hasil tangkapan `takePictureAsync` awalnya disimpan Android/Expo di direktori **cache sementara** yang sewaktu-waktu dapat dibersihkan otomatis oleh sistem operasi ketika ruang penyimpanan menipis atau aplikasi dimulai ulang.
- Jika URI cache langsung ditulis ke `AsyncStorage`, draf berisiko memiliki referensi gambar rusak (*broken image*) di sesi berikutnya.
- Di `src/drafts.js` (`preservePhoto`) dan `App.js` (`save`), foto disalin terlebih dahulu ke direktori permanen aplikasi (`Paths.document/temu-photos/<uuid>.jpg`) menggunakan `await new File(uri).copy(destination)` **sebelum** `writeDrafts()` menyimpan JSON ke `AsyncStorage`. Jika penulisan `AsyncStorage` gagal, berkas hasil salinan baru dibersihkan (*rollback*) agar tidak meninggalkan berkas yatim dan tidak merusak draf lama. Selain itu, menyimpan berkas di file system (bukan teks Base64 di `AsyncStorage`) mencegah pembengkakan penyimpanan key-value lokal.

### Pertanyaan 3
> **Jika tiket push diterima layanan, bukti lain apa yang diperlukan untuk menyatakan pesan sudah sampai ke pengguna?**

- **ID Tiket Push (`status: "ok"` dari `/push/send`) hanya membuktikan bahwa Expo Push Service menerima permintaan pengiriman dari server kita**, belum membuktikan pesan sampai ke FCM maupun ke HP Pemilik.
- Bukti lanjutan yang diperlukan secara berjenjang:
  1. **Tanda terima push (*Push Receipt*):** Diperiksa melalui `POST /claims/:id/receipt` (yang memanggil Expo `/push/getReceipts`). Status `"ok"` di sini membuktikan pesan sudah **diterima oleh layanan push Android (FCM)**, namun tetap belum menjamin HP sedang menyala, terhubung internet, atau izin notifikasi diaktifkan.
  2. **Bukti di sisi perangkat Pemilik:** Pesan benar-benar **tampil di panel notifikasi Android** (tangkapan layar panel notifikasi) dan **dibuka/dibaca oleh Pemilik** (mengetuk notifikasi sehingga aplikasi memuat status `Disetujui` terbaru dari server).

---

## 2. Ringkasan Tiga Tempat Penyimpanan Data (Bahan Presentasi / Penjelasan)

| Jenis Data | Lokasi Penyimpanan | Alasan Pemisahan |
|---|---|---|
| **Draf & Foto Lokal** | Metadata JSON di `AsyncStorage` (`temu.barang.drafts.v1`); file JPEG di `Paths.document/temu-photos/` | Memisahkan teks ringan dan berkas biner besar agar pembacaan draf cepat dan foto tetap aman antarsesi. Base64 baru dibentuk saat unggah ke server. |
| **Jadwal Pengingat Lokal** | Penjadwal OS Android (`expo-notifications`, kanal `pengingat`, ID `draft:<id>`) | Tetap dapat memicu notifikasi saat aplikasi ditutup atau di latar belakang; ID tetap memastikan penjadwalan ulang menimpa jadwal lama. |
| **Laporan, Klaim, & Token Push** | Berkas JSON atomik di server (`server/data/store.json` lewat tulis `.tmp` lalu `renameSync`) | Menjadi satu sumber kebenaran bersama bagi Penemu, Pemilik, dan Petugas, sekaligus melindungi data rahasia seperti ciri pembeda (`proof`) agar hanya terbaca oleh Petugas. |

---

## 3. Daftar Periksa Arsip ZIP Bersih Sebelum Dikumpulkan (Hal. 55)

Pastikan berkas dan folder berikut **TIDAK** ikut masuk ke dalam arsip ZIP tugas:
- `node_modules/`
- `.expo/` dan `dist/`
- `.git/`
- `.env` dan `.env.local`
- `server/.env`
- `server/data/`
- `google-services.json`
- `*service-account*.json`

Yang **WAJIB** ada di dalam ZIP / paket pengumpulan:
1. Kode sumber bersih (`App.js`, `index.js`, `app.config.js`, `eas.json`, `package.json`, `.env.example`, `.gitignore`, `.easignore`, `assets/`, `src/`, `server/.env.example`, `server/server.mjs`, `server/server.test.mjs`).
2. Tangkapan layar draf berfoto, panel notifikasi lokal, dan layar draf yang terbuka saat notifikasi diketuk.
3. Matriks uji perangkat yang sudah terisi (`docs/MATRIKS_UJI_PERANGKAT.md`).
4. Bukti Tahap 3 (klaim, keputusan petugas, penerimaan push, dan status sudah diambil).
