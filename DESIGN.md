# DESIGN.md: Sistem Desain Kelangan

## Identitas & Arah Visual

- **Nama Aplikasi:** Kelangan (bahasa Jawa: *kehilangan*)
- **Mode Permukaan:** Operate (aplikasi utilitas Android berbasis Material Design 3)
- **Konsep Visual:** Papan Transit Kampus (*Campus Wayfinding*) yang diturunkan langsung dari logo resmi Kelangan (monogram K dari gabungan pin lokasi dan panah kembali).
- **Dial Liveliness:** `ENERGY 2 / RHYTHM 2 / MOTION 2`

## Palet Warna (Sampling Eksak Logo + Terverifikasi WCAG AA)

Sumber warna utama diambil dari `assets/logo.png`: Navy `#1A375E`, Navy gelap `#122E56`, Marigold `#F59E10`, dan Burnt Amber `#D87708`.

| Token | Light Mode | Dark Mode | Fungsi |
|---|---|---|---|
| `ground` | `#F4F6FA` | `#0C1524` | Kanvas layar |
| `surface` | `#FFFFFF` | `#142238` | Kartu, bottom sheet, input |
| `surfaceTonal` | `#E8EEF5` | `#1C304E` | Container sekunder & active pill |
| `surfaceWarm` | `#FEF6E7` | `#2B2112` | Kartu pengingat & banner push |
| `ink` | `#11223A` | `#F2F5FA` | Teks utama (kontras > 14:1) |
| `inkMuted` | `#4B5C74` | `#A3B4CC` | Metadata & teks bantu (kontras > 6:1) |
| `brand` / `onBrand` | `#1A375E` / `#FFFFFF` | `#7DB1F0` / `#0A182B` | Aksi utama & navigasi aktif |
| `headerBg` / `headerInk` | `#1A375E` / `#FFFFFF` | `#122E56` / `#F2F5FA` | Top App Bar kontekstual |
| `accent` / `onAccent` | `#F59E10` / `#181103` | `#F59E10` / `#181103` | FAB utama, ring rana kamera, highlight peran |
| `accentDeep` | `#D87708` | `#F59E10` | Border fokus input & garis aksen kartu |
| `accentText` | `#944D00` | `#FBB946` | Teks aksen amber di atas permukaan |
| `border` / `borderStrong` | `#CBD6E4` / `#7B8FA8` | `#283D5C` / `#6B88B0` | Pembatas kartu & garis kolom input |

## Tipografi, Spasi, & Radius

- **Font:** Roboto sistem Android mengikuti skala Material 3 (`headline 22/28 Bold`, `title 18/24 Bold`, `section 16/22 Bold`, `body 15/22`, `label 13/18 Bold`, `caption 12/17`).
- **Tepi Konten:** Konsisten `20 dp` kiri dan kanan di seluruh layar gulir.
- **Target Sentuh:** Minimal `48 x 48 dp` pada seluruh tombol, tombol ikon, chip filter, dan tab navigasi, dengan jarak minimal `8 dp`.
- **Variasi Radius:** `badge: 6`, `input: 10`, `button: 10`, `card: 14`, `fab: 16`, `sheet: 20`.

## Signature Moves

1. **Contextual Navy Top Bar + Marka Marigold:** Header `#1A375E` dengan emblem putih logo Kelangan, lencana peran aktif, tombol toggle tema Light/Dark, dan pita marka `#F59E10` (3 dp) di batas bawah.
2. **Pita Koordinat Lokasi (`LocationPhotoCard`):** Foto barang rasio 16:9 dengan *scrim* Navy gelap (`rgba(18, 46, 86, 0.90)`), ikon pin `#F59E10`, dan teks lokasi putih `#FFFFFF` agar kontras tetap AA di atas foto terang maupun gelap.
3. **ActionSheet Operasional:** Modal Bottom Sheet Android untuk jadwal pengingat draf dan formulir ciri pembeda klaim, menjaga layar utama ringkas dan bebas tumpukan tombol.
