# Cinesinema

**Cinesinema** adalah aplikasi web interaktif **3D Cinema Seat POV & Referensi Studio Bioskop Indonesia** berbasis React, TypeScript, dan Three.js. Pengunjung dapat meninjau geometri 6 format auditorium bioskop Indonesia (XXI Deluxe, XXI IMAX, XXI The Premiere, CGV Starium, CGV Velvet Class, dan Cinepolis Macro XE) beserta pilihan cabang mall nyata, turun langsung ke tinggi mata kursi (`POV Kursi`), membandingkan dua sudut pandang kursi secara visual lewat **Split 2-POV**, menguji **Audio Spasial 3D**, menyalakan heatmap kenyamanan, menguji halangan kepala penonton depan, hingga mengunduh kartu E-Ticket PNG.

## Fitur Utama

### 1. Halaman Pratinjau Editorial (`/`)
- **Preloader Auditorium 3D ke Hero**: Model WebGL auditorium terbuka di tengah layar saat muat awal, lalu berpindah halus ke sisi kanan Hero dengan kamera potongan arsitektur sudut atas (`topdown`).
- **Uji Kursi & Heatmap Langsung di Hero**: Klik kursi langsung di model 3D, aktifkan `Heatmap 3D`, uji `Penonton Depan`, atau ganti ke salah satu dari 6 format studio Indonesia.
- **Referensi 6 Format Studio + Cabang Mall & Filter Kota**: Potongan samping arsitektur (side-elevation cross section) dengan filter kota (`Jakarta`, `Bandung`, `Surabaya`, `Lainnya`) dan tips baris rekomendasi komunitas.
- **Kalkulator Ergonomi Baris Real-Time**: Geser slider baris kursi untuk menghitung jarak ke layar (`meter`), sudut dongak leher (`°`), lebar pandang layar (`FOV °`), dan skor kenyamanan (`/100`).

### 2. Halaman Simulasi Pesan Tiket (`/pesan`)
- **Dual-Camera Split 2-POV Slider**: Render dua sudut pandang 3D sekaligus dalam satu canvas WebGL (`setScissorTest`) dengan garis geser kiri-kanan untuk membandingkan dua kursi secara visual.
- **Tur Sinematik 3D & Export Story WA 9:16 PNG**: Terbangkan kamera otomatis dari ruang proyektor menyusuri lorong berkarpet hingga duduk di Sweet Spot, lalu ekspor jepretan 3D POV kursi menjadi poster vertikal `1080x1920 PNG` lengkap dengan julukan kursi untuk Status WhatsApp / IG Story.
- **Audio Spasial 3D (Web Audio API)**: Tes surround kiri, tengah, kanan, dan subwoofer LFE yang posisi stereo serta redamannya mengikuti koordinat fisik `(x, z)` kursi yang sedang diduduki.
- **Switcher 5 Adegan Proyeksi & 3 Rasio Layar**: Uji `Countdown 3·2·1` proyektor 35mm, `Subtitel 2 Baris`, `Adegan Gelap` (cek silau lampu tangga), `Grid Optik` (cek kelengkungan), dan `Sinematik`, dengan rasio `2.39:1`, `1.90:1`, atau `1.85:1`.
- **Fullscreen Cinema Mode & Navigasi Panah Keyboard**: Tekan `Layar Penuh` untuk tampilan POV bioskop penuh, lalu gunakan tombol panah (`← ↑ ↓ →`) untuk berpindah kursi langsung di dalam 3D.
- **Direktori Cabang Mall Indonesia**: Pilih cabang mall nyata per studio (misal Grand Indonesia XXI, Gandaria City IMAX, Plaza Senayan Premiere, CGV Pacific Place Velvet, Cinepolis Lippo Plaza Jogja) lengkap dengan catatan baris terbaik.
- **Multi-Seat (1 sampai 6 Kursi), Persistensi Lokal & Unduh E-Ticket PNG**: Pilih kursi rombongan, cek peringatan kursi jomblo, simpan riwayat kursi terpesan di `localStorage`, bagikan link POV (`/pesan?studio=...&seat=...`), dan unduh kartu tiket QR berformat PNG.

## Referensi 6 Preset Studio

| Studio | Kapasitas | Ukuran Layar | Jenis Layar | Jenis Kursi | Kisaran Tarif |
| --- | --- | --- | --- | --- | --- |
| **XXI Deluxe (Reguler)** | 160 kursi (10 x 16) | 12.6m x 5.3m | Datar | Standar | Rp 50.000 |
| **XXI IMAX** | 220 kursi (11 x 20) | 20.4m x 11.0m | Lengkung (R 28m) | Standar Curam | Rp 75.000 |
| **XXI The Premiere** | 40 kursi (5 x 8) | 10.8m x 4.6m | Datar | Recliner Lebar | Rp 150.000 |
| **CGV Starium** | 198 kursi (11 x 18) | 19.2m x 8.1m | Lengkung (R 36m) | Standar + Sweetbox | Rp 60.000 - Rp 85.000 |
| **CGV Velvet Class** | 36 kursi (6 x 6) | 11.4m x 4.9m | Datar | Sofa-Bed Lounge | Rp 180.000 |
| **Cinepolis Macro XE** | 160 kursi (10 x 16) | 16.8m x 7.1m | Lengkung (R 42m) | Standar + 2 Baris VIP | Rp 55.000 - Rp 95.000 |

> **Catatan**: Seluruh dimensi studio, judul film, dan sistem pemesanan tiket pada aplikasi ini merupakan preset referensi dan simulasi lokal untuk kebutuhan pratinjau visual serta portofolio WebGL, tidak terafiliasi dengan jaringan bioskop resmi mana pun.

## Tech Stack & Optimasi

- **Frontend**: React 19, TypeScript 5.8, Vite 6
- **3D & Audio**: Three.js (`InstancedMesh`, `setScissorTest`, `CanvasTexture`, `Raycaster`, `ACESFilmicToneMapping`) + Web Audio API (`StereoPannerNode`, `BiquadFilterNode`)
- **Code Splitting**: Vendor chunk terpisah (`vendor-three`, `vendor-react`, `vendor-qrcode`) dan `React.lazy` untuk rute `/pesan`
- **Deployment**: Vercel (`vercel.json` SPA rewrites untuk rute `/` dan `/pesan`)

## Menjalankan Secara Lokal

```bash
git clone https://github.com/AryaKhaslana/Cinesinema.git
cd Cinesinema
npm install
npm run dev
```

Perintah lain:

```bash
npm run typecheck   # Pemeriksaan tipe TypeScript
npm run build       # Build produksi dengan code splitting ke dist/
npm run preview     # Menjalankan preview hasil build produksi
```
