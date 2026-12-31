# SiagaWarga

Aplikasi tombol darurat (panic button) untuk **satu perumahan**. Saat ada warga yang mengalami darurat, ia menekan tombol besar di aplikasi, lalu warga lain di perumahan tersebut langsung menerima **panggilan darurat** layar penuh dan dapat menyatakan "SAYA DATANG" untuk membantu.

Aplikasi dirancang ringan dan ramah lansia: teks besar, tombol besar (minimal 56–68 px), kontras tinggi, tema terang, bahasa Indonesia, tanpa library animasi/peta berat. Tampilan mengikuti desain Stitch bernuansa merah-krem. Data warga berasal dari database perumahan **Mutiara Gading Riviera** yang dikelola Ketua RT; **tidak ada pendaftaran mandiri** — warga cukup masuk memakai NIK.

Simulasi peran dalam satu perumahan:

| Peran | Kemampuan |
| --- | --- |
| **Warga** (`user`) | Masuk memakai **NIK** + kata sandi (kata sandi awal = NIK), menekan tombol darurat (ketuk pertama membuka pelindung kaca yang menutup otomatis dalam 5 detik; ketuk kedua langsung mengirim panggilan darurat), memakai pesan darurat kustom, menerima panggilan darurat dari warga lain dengan suara sirine + getaran + layar penuh, menyatakan "SAYA DATANG" / membatalkan bantuan, melihat riwayat panggilan yang dikelompokkan per hari, serta mengubah nomor HP, email, alamat rumah, pesan darurat, dan kata sandi. |
| **Ketua RT** (role internal `admin`) | Semua fitur Warga + menu **Panel Ketua RT**: melihat daftar seluruh warga perumahan beserta jumlah pemakaian tombol darurat, menambah data warga baru lewat tab **Tambah Data Warga**, mengubah dan menghapus data warga dari halaman detail warga, serta mensuspend / mencabut suspend warga biasa (1–90 hari dengan alasan). |
| **Owner** (pemilik aplikasi) | Semua fitur Ketua RT + **Panel Owner** untuk menjadikan warga sebagai Ketua RT atau mencabut peran Ketua RT, serta mengelola (tambah/edit/hapus/suspend) data warga dan Ketua RT. |

Aturan penting:

- **Aplikasi hanya untuk satu perumahan.** Semua akun dan panggilan darurat berada di perumahan yang sama; tidak ada daftar, filter, pemilihan, atau CRUD perumahan di aplikasi maupun API.
- **Data warga** hanya dapat ditambah, diubah, dan dihapus oleh Ketua RT atau Owner. Field data warga: nama warga, NIK (16 digit, unik), nomor telepon, email, dan alamat. Kata sandi awal warga baru sama dengan NIK. Menghapus data warga bersifat permanen dan ikut menghapus riwayat panggilan darurat, respon bantuan, serta laporan suspend yang terkait.
- **Tidak ada pendaftaran mandiri.** Halaman masuk hanya meminta NIK dan kata sandi. Warga dapat mengganti kata sandi di menu Akun.
- Di halaman Akun, warga hanya dapat mengubah **nomor telepon, email, dan alamat rumah**. Nama, NIK, dan perumahan ditampilkan tetapi tidak dapat diubah sendiri.
- Akun yang **disuspend** tetap bisa masuk dan melihat riwayat, tetapi tombol darurat dikunci dan permintaan panggilan darurat ditolak server (`403 SUSPENDED`).
- Ketua RT hanya dapat mengubah, mensuspend, dan menghapus **warga biasa (role `user`)**. Owner dapat mengelola seluruh akun non-owner (warga dan Ketua RT), kecuali akun sendiri. Akun sendiri tidak dapat diubah datanya, disuspend, dihapus, atau diubah perannya dari menu pengurus.
- Setiap warga hanya bisa memiliki **satu panggilan darurat aktif** dalam satu waktu; panggilan aktif bisa diakhiri oleh korban sendiri ("SAYA AMAN") atau oleh Ketua RT/Owner ("TANDAI SELESAI").

## Cara Kerja Panggilan Darurat

1. Korban menekan pelindung kaca tombol darurat di Beranda (**ketuk pertama**). Pelindung terbuka dan menampilkan hitung mundur **5 detik**; bila tidak ada tekanan lagi, pelindung menutup sendiri.
2. Dalam 5 detik tersebut, korban menekan **TOMBOL DARURAT** (**ketuk kedua**). Panggilan darurat langsung dikirim tanpa menu konfirmasi, jenis darurat, atau menu kategori. Pesan yang dikirim adalah pesan kustom yang sedang tampil di Beranda (atau pesan darurat bawaan bila kosong).
3. Selama aplikasi terbuka di latar depan, aplikasi warga lain memeriksa `GET /api/emergencies/active` setiap **5 detik**. Panggilan baru dari warga lain di perumahan memunculkan layar penuh **PANGGILAN DARURAT** berisi nama, alamat, pesan, **suara sirine berulang**, getaran (di perangkat native), dan dering visual.
4. Warga yang menolong menekan **SAYA DATANG**; korban melihat daftar penolong di halaman detail (diperbarui tiap **4 detik**) dan bisa menelpon korban lewat tombol **TELEPON KORBAN**.
5. Saat panggilan milik sendiri masih aktif, halaman detail membunyikan **suara sirine + getaran** dan menyediakan tombol **Matikan Sirine** / **Nyalakan Sirine**. Setelah keadaan aman, korban menekan **Tandai Aman Terkendali** lalu **Ya, Saya Aman** (atau Ketua RT/Owner menekan **Tandai Selesai**). Panggilan hilang dari daftar aktif dan warga berhenti menuju lokasi.

> **Catatan keterbatasan:** notifikasi saat ini sepenuhnya berbasis polling di dalam aplikasi (tanpa WebSocket, FCM, atau APNs). Panggilan hanya berbunyi saat aplikasi SiagaWarga sedang terbuka/berjalan di latar depan. Untuk notifikasi saat aplikasi tertutup, diperlukan integrasi push notification (mis. Expo Notifications + FCM/APNs).

## Teknologi

- **Frontend:** Expo SDK 58 (React Native 0.88, React 19, Expo Router dengan protected routes), TypeScript, `fetch` bawaan, `Animated` + `Vibration` bawaan React Native, `expo-audio` untuk suara sirine darurat, `expo-secure-store`, `@expo/vector-icons` (Material Community Icons), serta font lokal `@expo-google-fonts` (Space Grotesk, Instrument Sans, Space Mono).
- **Backend:** Laravel 12 + MySQL + Laravel Sanctum (bearer token), selalu merespons JSON untuk rute `api/*`.
- **Struktur folder utama:**

```text
SiagaWarga/
├─ src/
│  ├─ app/
│  │  ├─ _layout.tsx              # Root layout + proteksi login
│  │  ├─ (auth)/login.tsx         # Masuk dengan NIK + tombol akun demo
│  │  └─ (app)/
│  │     ├─ (tabs)/index.tsx      # Beranda + tombol darurat (pelindung 5 detik)
│  │     ├─ (tabs)/riwayat.tsx    # Riwayat panggilan per hari (Semua/Saya/Warga Lain)
│  │     ├─ (tabs)/kelola.tsx     # Panel Ketua RT: tab Data Warga & Tambah Data Warga
│  │     ├─ (tabs)/akun.tsx       # Data kontak, pesan darurat, kata sandi, keluar
│  │     ├─ emergency/[id].tsx    # Detail darurat, penolong, sirine, SAYA AMAN
│  │     ├─ warga/[id].tsx        # Detail warga, edit, suspend, hapus, ubah peran
│  │     └─ peran.tsx             # Panel Owner: atur peran Ketua RT
│  ├─ components/                 # Komponen UI bersama, resident-form, overlay panggilan
│  ├─ contexts/                   # Auth context & emergency polling context
│  ├─ lib/                        # Klien API, format, storage, hook suara sirine
│  └─ constants/theme.ts          # Warna, tipografi, jarak
├─ assets/images/                 # Ikon aplikasi & splash screen SiagaWarga
├─ assets/sounds/                 # Suara sirine darurat (sirine-darurat.wav)
└─ Backend/                       # API Laravel 12
```

## Prasyarat

- PHP **8.2+** dengan ekstensi `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`
- **Composer** 2
- **MySQL 8** atau MariaDB (mis. lewat Laragon/XAMPP)
- **Node.js 20+** dan npm
- Untuk uji di HP: aplikasi **Expo Go** (semua modul yang dipakai kompatibel dengan Expo Go, belum perlu development build)

## Menyiapkan Backend (Laravel)

1. Pastikan MySQL sudah berjalan.

2. Buat basis data kosong bernama `siagawarga_db` (utf8mb4):

   ```sql
   CREATE DATABASE siagawarga_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Siapkan proyek Laravel:

   ```bash
   cd Backend
   composer install
   copy .env.example .env        # Windows (PowerShell/CMD)
   # cp .env.example .env        # macOS/Linux
   php artisan key:generate
   ```

4. Periksa bagian database di `Backend/.env` (default sudah disesuaikan):

   ```env
   APP_URL=http://localhost:8000
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=siagawarga_db
   DB_USERNAME=root
   DB_PASSWORD=
   ```

5. Jalankan migrasi + isi data dummy:

   ```bash
   php artisan migrate:fresh --seed
   ```

   Perintah `migrate:fresh` akan **menghapus seluruh tabel** lalu membuat ulang dan mengisi data demo (termasuk kolom `nik` dan kata sandi awal = NIK). Jalankan ulang perintah ini kapan pun ingin mengembalikan data demo ke kondisi awal.

6. Jalankan server API:

   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   ```

   Gunakan `--host=0.0.0.0` agar server bisa diakses dari HP di jaringan Wi-Fi yang sama. Izinkan port 8000 bila muncul prompt Windows Firewall. Cek cepat: `http://localhost:8000/api/me` harus mengembalikan JSON `401` (server berjalan).

> `php artisan serve` hanya untuk pengembangan/demo. Untuk produksi gunakan web server seperti Nginx/Apache + PHP-FPM.

## Menyiapkan Frontend (Expo)

1. Dari folder root proyek:

   ```bash
   npm install
   ```

2. Jalankan aplikasi:

   ```bash
   npx expo start
   ```

   Lalu tekan `w` untuk membuka di browser, `a` untuk emulator Android, atau pindai QR code dengan Expo Go di HP.

3. **Alamat API** ditentukan otomatis oleh `src/lib/api.ts`:

   - Web: `http://<hostname-halaman>:8000/api`
   - Expo Go (native): `http://<IP-komputer-dari-Metro>:8000/api`
   - Emulator Android tanpa hostUri: `http://10.0.2.2:8000/api`

   Bila alamat otomatis tidak cocok (mis. berbeda jaringan, memakai `--tunnel`, atau server di mesin lain), buat file `.env` di root proyek:

   ```env
   EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api
   ```

   Ganti `192.168.1.10` dengan IP komputer yang menjalankan Laravel, lalu mulai ulang Metro (`npx expo start -c`). Jalankan Expo dalam mode LAN (bawaan) agar HP bisa menjangkau kedua server.

## Akun Demo

Semua akun demo masuk memakai **NIK**, dengan **kata sandi awal sama dengan NIK**. Di halaman masuk tersedia tombol "Coba akun demo" yang otomatis mengisi NIK dan kata sandi awal.

| Peran | Nama | NIK (kata sandi awal) | Keterangan |
| --- | --- | --- | --- |
| Owner | Budi Santoso | `3273010101700001` | Pemilik aplikasi, akses penuh & atur peran Ketua RT |
| Ketua RT | Siti Rahayu | `3273010201750002` | Pengurus RT Mutiara Gading Riviera, kelola/tambah/edit/hapus & suspend data warga |
| Warga | Ahmad Fauzi | `3273010301800003` | Punya pesan darurat kustom, cocok sebagai korban |
| Warga | Dewi Lestari | `3273010401810004` | Cocok sebagai warga penolong |
| Warga | Joko Prasetyo | `3273010501820005` | Sedang disuspend 3 hari (tombol darurat terkunci) |

Data dummy hanya mencakup **satu perumahan** (Mutiara Gading Riviera), 12 akun (1 Owner, 1 Ketua RT, 10 Warga), dan 16 riwayat panggilan selesai. Akun warga lain: Slamet Riyadi (`3273010601830006`), Rina Marlina (`3273010701760011`), Hendra Gunawan (`3273010801840012`), Maya Sari (`3273010901850013`), Agus Setiawan (`3273011001770021`), Rudi Hartono (`3273011101860022`), dan Lilis Suryani (`3273011201870023`).

### Mencoba Alur Darurat (2 perangkat / 2 jendela)

1. Masuk sebagai **Ahmad** (NIK `3273010301800003`, kata sandi `3273010301800003`) di perangkat/jendela pertama.
2. Masuk sebagai **Dewi** (NIK `3273010401810004`, kata sandi `3273010401810004`) di perangkat kedua, atau di jendela penyamaran (incognito) browser yang sama. Semua akun otomatis berada di perumahan yang sama.
3. Di perangkat Ahmad, ketuk pelindung kaca sekali, lalu dalam 5 detik ketuk **TOMBOL DARURAT** sekali lagi. Panggilan darurat langsung terkirim tanpa dialog konfirmasi. Bila tidak ditekan lagi dalam 5 detik, pelindung menutup sendiri.
4. Dalam ±5 detik perangkat Dewi menampilkan layar penuh **PANGGILAN DARURAT** dengan suara sirine berulang (dan getaran aktif di HP). Tekan **SAYA DATANG** untuk menghentikan panggilan.
5. Perangkat Ahmad memperlihatkan Dewi di daftar penolong (diperbarui tiap ±4 detik). Selama panggilan aktif, sirine di perangkat Ahmad berbunyi dan dapat dimatikan lewat **Matikan Sirine**. Tekan **Tandai Aman Terkendali** → **Ya, Saya Aman** untuk mengakhiri.
6. Untuk menguji pengurus: masuk sebagai **Siti** (Ketua RT, NIK `3273010201750002`) atau **Budi** (Owner, NIK `3273010101700001`), buka **Akun** → **Panel Ketua RT**:
   - Tab **Data Warga**: pilih warga → di halaman detail warga tersedia **Edit Data Warga**, **Suspend** / **Cabut Suspend**, dan **Hapus Data Warga** (dengan konfirmasi; riwayat terkait ikut terhapus).
   - Tab **Tambah Data Warga**: isi nama warga, NIK, nomor telepon, email, dan alamat, lalu simpan. Warga baru otomatis masuk ke satu perumahan dan langsung dapat masuk dengan kata sandi awal = NIK.
   - Owner (Budi) dapat mengatur/mencabut peran **Ketua RT** lewat **Panel Owner**; Ketua RT tidak dapat mengubah peran siapa pun.
   - Di halaman **Akun** → **Ubah Data**, warga hanya dapat mengubah nomor HP, email, dan alamat rumah. NIK dan perumahan ditampilkan tetapi tidak dapat diedit. Warga juga dapat mengganti kata sandi awal di **Pengaturan Siaga**.

> Di browser web, getaran tidak tersedia; panggilan masuk memakai suara sirine (bila diizinkan browser) dan dering visual. Di perangkat Android/iOS, suara sirine dan getaran (`Vibration`) sama-sama aktif, termasuk saat sirine warga sendiri berbunyi di halaman detail darurat.

## Ringkasan API

Semua respons berupa JSON. Rute terautentikasi memakai header `Authorization: Bearer <token>` (token dari Sanctum). Kolom `per_page` pada riwayat dibatasi maksimal 50.

| Metode & Path | Akses | Keterangan |
| --- | --- | --- |
| `POST /api/login` | Publik | Body `nik` (16 digit) + `password` → `{ message, token, user }` |
| `GET /api/me` | Login | Profil pengguna saat ini (termasuk `nik`) |
| `POST /api/logout` | Login | Hapus token aktif |
| `PUT /api/profile` | Login | Ubah `phone`, `email`, `alamat`, dan/atau `panic_message`; nama, NIK, dan perumahan tidak diubah |
| `PUT /api/profile/password` | Login | Ubah kata sandi (wajib kata sandi saat ini) |
| `GET /api/emergencies/active` | Login | Panggilan aktif di satu perumahan |
| `GET /api/emergencies?scope=all\|mine\|others&page=1&per_page=15` | Login | Riwayat panggilan (berhalaman) |
| `POST /api/emergencies` | Login | Kirim panggilan darurat (`category`, `message` opsional; dipakai `category: lainnya` untuk tombol darurat) |
| `GET /api/emergencies/{id}` | Login | Detail panggilan + daftar penolong |
| `POST /api/emergencies/{id}/respond` | Login | Menyatakan datang (warga lain di perumahan) |
| `DELETE /api/emergencies/{id}/respond` | Login | Membatalkan bantuan |
| `POST /api/emergencies/{id}/resolve` | Login | Akhiri panggilan (korban, Ketua RT, atau Owner) |
| `GET /api/admin/residents?search=` | Ketua RT/Owner | Daftar seluruh warga + statistik panggilan (pencarian mencakup nama/NIK/email/telepon/alamat) |
| `POST /api/admin/residents` | Ketua RT/Owner | Tambah data warga: `name`, `nik`, `phone`, `email`, `alamat`; otomatis masuk satu perumahan; kata sandi awal = NIK |
| `PUT /api/admin/residents/{user}` | Ketua RT/Owner | Edit data warga (`name`, `nik`, `phone`, `email`, `alamat`) |
| `DELETE /api/admin/residents/{user}` | Ketua RT/Owner | Hapus data warga secara permanen beserta riwayat, respon, dan laporan terkait; Ketua RT hanya untuk warga biasa, bukan Owner/akun sendiri |
| `POST /api/admin/residents/{user}/suspend` | Ketua RT/Owner | Body `reason` + `days` (1–90) |
| `DELETE /api/admin/residents/{user}/suspend` | Ketua RT/Owner | Cabut suspend |
| `PUT /api/owner/users/{user}/role` | Owner | Body `role`: `admin` (Ketua RT) atau `user` (Warga) |

> Endpoint CRUD perumahan (`/api/perumahan` dan `/api/admin/perumahan`) sudah dihapus. Aplikasi hanya memakai satu data perumahan yang diisi oleh seeder.

## Pengujian & Pemeriksaan

```bash
# Backend: feature test (login NIK, profil terbatas, tambah/edit/hapus data warga,
# alur panic → respond → selesai, suspend, peran Ketua RT, satu perumahan, statistik, 401 JSON)
cd Backend
php artisan test

# Frontend (dari root proyek)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint (expo lint)
npx expo export --platform web   # uji bundel produksi web
```

## Pemecahan Masalah

- **`SQLSTATE[HY000] [2002] ... refused`** saat migrasi: MySQL belum berjalan. Nyalakan MySQL (mis. melalui Laragon/XAMPP).
- **Login NIK gagal padahal data benar**: pastikan sudah menjalankan `php artisan migrate:fresh --seed` setelah pembaruan (kolom `nik`, kata sandi awal = NIK, dan satu data perumahan dibuat oleh seeder/migrasi terbaru).
- **Aplikasi menampilkan "Tidak Dapat Terhubung"**: pastikan Laravel berjalan di port 8000 dengan `--host=0.0.0.0`, HP dan komputer berada di Wi-Fi yang sama, firewall mengizinkan port 8000, dan `EXPO_PUBLIC_API_URL` (bila diisi) mengarah ke IP yang benar.
- **Perubahan kode tidak muncul**: Metro berjalan dalam mode CI/tanpa watch atau cache lama; jalankan ulang `npx expo start -c`.
- **Ingin mengulang demo dari awal**: jalankan `cd Backend && php artisan migrate:fresh --seed`, lalu keluarkan/masuk kembali akun di aplikasi bila perlu.
- **Keamanan produksi**: ganti kata sandi awal (NIK) setiap akun, atur `APP_DEBUG=false`, gunakan HTTPS, dan batasi CORS sesuai domain aplikasi.
