# Cinesinema

**Cinesinema** adalah aplikasi web interaktif **3D Cinema Seat POV & Referensi Studio Bioskop Indonesia** berbasis React, TypeScript, dan Three.js. Pengunjung dapat meninjau geometri auditorium studio Indonesia (XXI Deluxe, XXI IMAX, CGV Starium, dan Cinepolis Macro XE) dari sudut pandang atas 3D, langsung duduk di kursi mana saja untuk mengecek pandangan orang pertama (First-Person Seat POV), menghitung metrik ergonomi mata/leher secara real-time, lalu berpindah ke halaman simulasi pemesanan tiket terpisah.

## Fitur Utama

### 1. Halaman Pratinjau Editorial (`/`)
- **Preloader Auditorium 3D ke Hero**: Model WebGL auditorium XXI terbuka di tengah layar saat muat awal, lalu berpindah halus ke sisi kanan Hero dengan kamera potongan arsitektur sudut atas (`topdown`).
- **Pilih Kursi Langsung di Pratinjau Hero**: Klik kursi mana saja pada model 3D untuk langsung turun ke ketinggian mata kursi (`POV Kursi`), atau kembali ke sudut atas studio.
- **Referensi 4 Format Studio Indonesia**: Potongan samping arsitektur (side-elevation cross section) yang menampilkan tinggi layar, kelengkungan, kemiringan tribun, kapasitas, dan kisaran tarif.
- **Kalkulator Ergonomi Baris Real-Time**: Geser slider baris kursi (A sampai K) untuk menghitung jarak ke layar (`meter`), sudut dongak leher (`°`), lebar pandang layar (`FOV °`), dan skor kenyamanan (`/100`) berdasarkan koordinat fisik studio.

### 2. Halaman Simulasi Pesan Tiket (`/pesan`)
- **Stage 3D Bioskop Realistis**: Kursi 5-bagian (`InstancedMesh`: bantalan, sandaran miring, sandaran kepala, sandaran tangan, kaki kursi), tirai beludru proscenium, dinding akustik dengan lampu dinding hangat, papan `KELUAR` menyala, karpet lorong dengan LED tepi tangga, ruang proyektor belakang beserta berkas cahaya, dan layar proyeksi widescreen beranimasi dengan panduan baca subtitel.
- **Tiga Mode Kamera**: `POV Kursi` (geser untuk menoleh + tombol `Luruskan`), `Sudut Atas` (atap otomatis terbuka sebagai cutaway arsitektur), dan `Orbit 3D` (putar & zoom bebas).
- **Sinkronisasi Peta 2D & Pembanding 2 Kursi**: Bandingkan jarak, sudut dongak, dan skor kenyamanan dua kursi sekaligus, plus tombol `Sweet Spot` otomatis dan sakelar lampu auditorium (`Nyalakan Lampu` / `Gelapkan Lampu`).
- **Simulasi E-Ticket QR Lokal**: Pilih film simulasi, jadwal tayang, lalu terbitkan QR E-Ticket lokal tanpa backend pembayaran.

## Referensi Preset Studio

| Studio | Kapasitas | Ukuran Layar | Jenis Layar | Lorong | Kelas VIP |
| --- | --- | --- | --- | --- | --- |
| **XXI Deluxe (Reguler)** | 160 kursi (10 x 16) | 12.6m x 5.3m | Datar | 1 lorong tengah | - |
| **XXI IMAX** | 220 kursi (11 x 20) | 20.4m x 11.0m | Lengkung (R 28m) | 2 lorong samping | - |
| **CGV Starium** | 198 kursi (11 x 18) | 19.2m x 8.1m | Lengkung (R 36m) | 2 lorong samping | 1 baris Sweetbox |
| **Cinepolis Macro XE** | 160 kursi (10 x 16) | 16.8m x 7.1m | Lengkung (R 42m) | 1 lorong tengah | 2 baris VIP Recliner |

> **Catatan**: Seluruh dimensi studio, judul film, dan sistem pemesanan tiket pada aplikasi ini merupakan preset referensi dan simulasi lokal untuk kebutuhan pratinjau visual serta portofolio WebGL, tidak terafiliasi dengan jaringan bioskop resmi mana pun.

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6
- **3D Engine**: Three.js (`InstancedMesh`, `CanvasTexture`, `Raycaster`, `ACESFilmicToneMapping`)
- **Utilities**: `qrcode` (generasi QR E-Ticket lokal)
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
npm run build       # Build produksi ke folder dist/
npm run preview     # Menjalankan preview hasil build produksi
```

## Struktur Proyek

```text
├── index.html
├── vercel.json
├── DESIGN.md
└── src/
    ├── App.tsx                       # Router SPA ringan (/ dan /pesan)
    ├── styles.css                    # Gaya editorial brutalist & halaman pesan
    ├── data/
    │   └── studios.ts                # Preset 4 studio & kalkulasi geometri ergonomi
    ├── pages/
    │   ├── LandingPage.tsx           # Landing page + preloader 3D glide ke hero kanan
    │   └── BookingPage.tsx           # Halaman pesan tiket & pembanding kursi
    └── components/
        ├── CinemaStage3D.tsx         # Auditorium 3D Three.js (intro/topdown/pov/orbit)
        ├── StudioCrossSection.tsx    # Diagram potongan samping arsitektur studio
        ├── SeatMap2D.tsx             # Peta kursi 2D sinkron dengan 3D
        └── BookingModal.tsx          # Modal checkout simulasi + QR E-Ticket
```
