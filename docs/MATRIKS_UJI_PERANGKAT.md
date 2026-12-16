# Matriks Uji Perangkat - Aplikasi Kelangan (P12)

Isi kolom **Hasil Nyata**, **Status (Lulus/Gagal)**, dan **Nama File Bukti Screenshot** setelah menjalankan pengujian langsung pada HP Android fisik.

- **Nama Mahasiswa / Kelompok:** `[ISI NAMA / NIM]`
- **Perangkat Uji:** `[ISI MEREK & VERSI ANDROID]`
- **Mode Uji Tahap 1-2:** Expo Go (SDK 58)
- **Mode Uji Tahap 3:** APK Development Build (`id.ac.unimus.kelangan.lab`)

---

## A. Uji Tahap 1 & 2 (Aplikasi Lokal: Kamera, Draf, & Notifikasi Lokal)

| No | Skenario Uji | Langkah Pengujian | Hasil yang Diharapkan | Hasil Nyata | Status | Bukti Screenshot |
|---|---|---|---|---|---|---|
| 1 | Foto dan draf baru | Tekan **Laporkan**, isi nama barang & lokasi, buka kamera, tunggu indikator **Kamera siap**, ambil foto, pilih **Pakai foto**, lalu **Simpan draf**. | Draf tampil di daftar dengan foto 16:9 dan pita lokasi; pesan sukses tampil. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-01-draf-berfoto.png` |
| 2 | Ambil ulang foto | Di layar pratinjau kamera, tekan **Ambil ulang**, potret objek lain, pilih **Pakai foto**, lalu simpan. | Foto terakhir yang dipilih dipakai dan menggantikan foto lama di penyimpanan aplikasi. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-02-ambil-ulang.png` |
| 3 | Izin kamera ditolak | Isi nama & lokasi barang, buka kamera, tolak izin kamera, lalu tekan **Kembali ke formulir**. | Pesan izin tampil jelas dan isian nama/lokasi pada formulir tetap tersedia. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-03-izin-ditolak.png` |
| 4 | Persistensi antarsesi | Tutup paksa aplikasi (Expo Go / APK), buka kembali aplikasi, lalu buka draf yang tersimpan. | Daftar draf dan foto pada detail draf tetap tampil utuh karena foto tersimpan di `Paths.document/temu-photos`. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-04-antarsesi.png` |
| 5 | Pengingat lokal 15 detik | Buka draf tersimpan -> **Atur pengingat** -> pilih **Ingatkan dalam 15 detik**, tekan tombol Home Android, tunggu notifikasi muncul lalu ketuk. | Notifikasi muncul di panel Android pada kanal `pengingat`, dan mengetuknya langsung membuka detail draf yang dituju. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-05-notif-panel.png`, `bukti-06-buka-draf.png` |
| 6 | Ubah & batalkan pengingat | Jadwalkan 15 detik, ubah ke 1 jam (atau tekan **Batalkan pengingat**), lalu tunggu lebih dari 15 detik. | Jadwal lama dibatalkan otomatis (ID `draft:<id>`) sehingga tidak memicu notifikasi ganda. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-07-batal-pengingat.png` |
| 7 | Hapus draf & ketuk pengingat lama | Jadwalkan pengingat, hapus draf (konfirmasi Hapus), atau uji saat draf sudah tidak ada. | Jadwal pengingat dibatalkan, berkas foto dihapus; jika intent draf lama masuk, aplikasi membuka daftar draf dengan pesan aman. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-08-hapus-draf.png` |

---

## B. Uji Tahap 3 (Server LAN, 3 Peran, & Push Notification)

| No | Skenario Uji | Langkah Pengujian | Hasil yang Diharapkan | Hasil Nyata | Status | Bukti Screenshot |
|---|---|---|---|---|---|---|
| 8 | Koneksi server LAN `/health` | Jalankan `npm.cmd run server`, buka `http://<IPv4-Laptop>:8787/health` dari browser HP. | Browser HP menampilkan `{"ok":true}`. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-09-health.png` |
| 9 | Kondisi gagal: Expo Go menolak push | Di Expo Go, masuk sebagai Pemilik dan ketuk **Daftarkan HP untuk push**. | Muncul pesan error terarah: *"Gunakan APK development build untuk menguji push."* | `[ISI SETELAH UJI]` | `[ ]` | `bukti-10-tolak-expogo.png` |
| 10 | Penemu kirim laporan berfoto | Di APK, masuk tab **Layanan bersama** dengan kode Penemu, kirim draf berfoto. | Laporan tercatat di server dan muncul di daftar laporan tercatat; pengiriman ulang dengan draf sama tidak membuat duplikat. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-11-laporan-masuk.png` |
| 11 | Pemilik daftar push & ajukan klaim | Masuk sebagai Pemilik, tekan **Daftarkan HP untuk push**, izinkan notifikasi, pilih barang, isi ciri pembeda (>= 5 karakter), kirim klaim. | HP terdaftar di server; klaim muncul dengan status **Menunggu verifikasi**. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-12-klaim-pemilik.png` |
| 12 | Petugas tinjau & setujui klaim | Masuk sebagai Petugas, buka detail klaim, baca ciri pembeda, tekan **Setujui klaim**. | Status berubah menjadi **Disetujui**, barang hilang dari daftar terbuka, dan server menyimpan tiket pengiriman Expo Push. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-13-keputusan-petugas.png` |
| 13 | Push diterima & membuka detail | Perhatikan panel notifikasi HP Pemilik, ketuk pesan **Klaim disetujui**, masuk dengan kode Pemilik jika sesi belum aktif. | Panel Android menampilkan pesan push; setelah masuk, aplikasi otomatis membuka detail klaim berstatus **Disetujui** dari server. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-14-push-pemilik.png`, `bukti-15-detail-disetujui.png` |
| 14 | Tanda terima & serah terima barang | Di layar Petugas, tekan **Periksa tanda terima push**, lalu tekan **Catat barang sudah diambil**; muat ulang di sisi Pemilik. | Status push menampilkan tanda terima layanan push Android; status akhir berubah menjadi **Sudah diambil** di kedua sisi. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-16-receipt-diambil.png` |

---

## C. Uji Tampilan, Tema, & Kondisi Gagal Lainnya

| No | Skenario Uji | Langkah Pengujian | Hasil yang Diharapkan | Hasil Nyata | Status | Bukti Screenshot |
|---|---|---|---|---|---|---|
| 15 | Light Mode & Dark Mode | Ketuk ikon matahari/bulan di header pada tab Draf, Formulir, dan Layanan Bersama. | Seluruh teks, badge, tombol, dan input tetap terbaca jelas (kontras tinggi) tanpa tampilan pecah. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-17-dark-mode.png` |
| 16 | Kode peran salah / server mati | Masukkan kode peran acak atau matikan server lalu tekan **Masuk**. | Muncul banner error jelas (kode peran tidak sesuai atau koneksi gagal/timeout) tanpa aplikasi crash. | `[ISI SETELAH UJI]` | `[ ]` | `bukti-18-error-koneksi.png` |
| 17 | Uji otomatis backend (`npm.cmd test`) | Jalankan `npm.cmd test` di terminal laptop. | Seluruh asersi `server/server.test.mjs` lulus (exit code 0). | Lulus (terverifikasi saat build) | `[x]` | Log terminal |
