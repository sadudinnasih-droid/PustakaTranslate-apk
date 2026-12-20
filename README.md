# PustakaTranslate v3.5 — Proyek Capacitor Android (GitHub Actions)

Paket ini berisi proyek **Capacitor 6** siap upload ke GitHub untuk membangun file **APK Android** (`PustakaTranslate-v3.5-debug.apk`) secara otomatis lewat **GitHub Actions**, tanpa perlu menginstall Android Studio di komputer.

## Isi Proyek

```text
├── .github/workflows/build-apk.yml   # Otomatisasi build APK di GitHub Actions
├── assets/icon/                      # Ikon PustakaTranslate (adaptive & legacy mipmap)
├── scripts/patch-android.js          # Menambah izin Android, largeHeap, versionCode & ikon
├── www/
│   ├── index.html                    # Aplikasi PustakaTranslate v3.5 (MIME .epub siap Android)
│   └── capacitor-bridge.js           # Bridge APK: simpan/bagikan file & tombol Back Android
├── capacitor.config.json             # appId: com.pustakatranslate.app
├── package.json                      # Dependency Capacitor 6 & plugin resmi
└── .gitignore
```

## Penyesuaian Khusus APK Android yang Sudah Dipasang

- **Ekspor / Unduh file (`.epub`, `.pdf`, `.html`, `.md`, `.txt`)**: WebView Android tidak mendukung link unduh `blob:` biasa. File `www/capacitor-bridge.js` otomatis mengalihkan `triggerDownload()` ke `@capacitor/filesystem` (tersimpan di `Dokumen/PustakaTranslate/`) sekaligus membuka menu **Share/Simpan** Android (`@capacitor/share`).
- **Pilih file `.epub` di HP**: Menambahkan MIME `application/epub+zip,application/octet-stream` pada input `.epub` agar file `.epub` tidak berwarna abu-abu di file manager Android.
- **Tombol Back Android**: Menutup pratinjau cetak / modal terlebih dahulu, kembali dari halaman Proses EPUB/PDF ke Beranda, dan meminimalkan aplikasi (bukan menutup paksa) saat proses terjemahan/OCR sedang berjalan.
- **Memori & Koneksi**: `scripts/patch-android.js` otomatis mengaktifkan `android:largeHeap="true"` (membantu render PDF resolusi tinggi & ekspor A4 `html2canvas`/`jsPDF`), `WAKE_LOCK`, `POST_NOTIFICATIONS`, serta `usesCleartextTraffic="true"` (jika memakai proxy lokal `http://`).

## Cara Upload ke GitHub & Build APK

### 1. Buat Repository Baru di GitHub
1. Buka GitHub → **New repository** (misalnya: `pustakatranslate-apk`).
2. Pilih **Public** atau **Private**, lalu klik **Create repository**.

### 2. Upload Semua File (Penting tentang folder `.github`)
**Cara A — Lewat Git / GitHub Desktop (Paling disarankan)**
Ekstrak zip ini, lalu push seluruh isinya (termasuk folder tersembunyi `.github/` dan `.gitignore`):
```bash
git init
git add .
git commit -m "Initial PustakaTranslate Capacitor project"
git branch -M main
git remote add origin https://github.com/USERNAME/pustakatranslate-apk.git
git push -u origin main
```

**Cara B — Lewat Browser GitHub ("Upload files")**
- Seret & lepas semua file di dalam folder zip (`package.json`, `capacitor.config.json`, `www/`, `scripts/`, `assets/`, `README.md`) lalu klik **Commit changes**.
- Browser terkadang **melewati folder tersembunyi `.github/`**. Setelah upload selesai, cek apakah `.github/workflows/build-apk.yml` sudah muncul di repo. Jika belum ada:
  1. Klik **Add file → Create new file**.
  2. Ketik nama file persis: `.github/workflows/build-apk.yml`
  3. Salin isi file `.github/workflows/build-apk.yml` dari zip, lalu **Commit changes**.

### 3. Jalankan Build & Unduh APK
1. Buka tab **Actions** di repository GitHub kamu.
2. Workflow **Build Android APK (Capacitor)** otomatis berjalan (atau klik workflow tersebut → **Run workflow**).
3. Tunggu sekitar 3–6 menit sampai ikon berubah menjadi **centang hijau**.
4. Klik hasil run tersebut → gulir ke bagian **Artifacts** → unduh **`PustakaTranslate-v3.5-APK`**.
5. Ekstrak file zip artifact tersebut, maka kamu akan mendapatkan **`PustakaTranslate-v3.5-debug.apk`**.
6. Pindahkan ke HP Android dan install (izinkan *"Install dari sumber tidak dikenal"* jika diminta).

## Cara Memperbarui Aplikasi Nanti
- Ganti `www/index.html` dengan versi terbaru (pastikan tetap menyertakan `<script src="capacitor-bridge.js"></script>` sebelum `</body>`).
- Push/upload ke branch `main`, lalu unduh APK terbaru di tab **Actions**.
- **Catatan upgrade APK Debug**: Setiap run baru di GitHub Actions memakai keystore debug sementara yang berbeda. Jika Android menolak update karena *signature conflict*, ekspor/cadangkan dulu hasil proyekmu, uninstall APK lama, lalu install APK baru. Jika ingin bisa update langsung tanpa uninstall, kamu bisa menambahkan keystore rilis milik sendiri ke **GitHub Secrets** dan mengganti perintah build ke `assembleRelease`.

## Catatan Fitur
- **Dialog Cetak (`window.print`)**: Di dalam WebView APK Android, dialog cetak sistem bawaan sering tidak tersedia. Gunakan tombol **Unduh .PDF Langsung** atau **Unduh .HTML** lalu buka file HTML di Chrome untuk mencetak A4.
- **Koneksi Internet**: PustakaTranslate memuat library CDN (`JSZip`, `PDF.js`, `html2canvas`, `jsPDF`, Google Fonts) dan memanggil API `api.ezkielyna.store`, jadi perangkat perlu koneksi internet saat memproses file.
- **Latar Belakang**: Saat aplikasi diminimalkan, mekanisme Web Worker + Wake Lock + Audio Senyap membantu menjaga proses tetap berjalan, dan seluruh progres (termasuk file PDF) otomatis tersimpan di IndexedDB.
