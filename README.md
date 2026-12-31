# SiagaWarga

Aplikasi tombol darurat (panic button) untuk warga perumahan. Saat ada warga yang mengalami darurat, ia menekan satu tombol besar di aplikasi, lalu warga lain di perumahan yang sama langsung menerima **panggilan darurat** layar penuh dan dapat menyatakan "SAYA DATANG" untuk membantu.

Aplikasi dirancang ringan dan ramah lansia: teks besar, tombol besar (minimal 56–68 px), kontras tinggi, tema terang, bahasa Indonesia, tanpa library animasi/peta berat. Tampilan mengikuti desain Stitch bernuansa merah-krem. Data awal (3 perumahan, akun demo, dan riwayat) diisi lewat seeder; pengurus dapat menambah, mengubah, dan menghapus perumahan langsung dari aplikasi.

## Fitur

| Peran | Kemampuan |
| --- | --- |
| **Warga** | Menekan tombol darurat (pilih jenis: Keamanan, Kebakaran, Darurat Medis, Darurat Lain + pesan yang bisa diubah), memakai pesan darurat kustom, menerima panggilan darurat dari warga lain, menyatakan "SAYA DATANG" / membatalkan bantuan, melihat riwayat panggilan sendiri dan warga lain, mengubah profil, pesan darurat, dan kata sandi. |
| **Admin** | Semua fitur Warga + menu **Kelola**: melihat daftar warga di perumahannya sendiri beserta jumlah pemakaian tombol darurat, mensuspend / mencabut suspend warga biasa (1–90 hari dengan alasan), serta menambah, mengubah, dan menghapus data perumahan (penghapusan ditolak bila perumahan masih memiliki warga). |
| **Owner** | Semua fitur Admin + akses seluruh perumahan (filter per perumahan), menjadikan warga sebagai Admin atau mencabut peran Admin, serta mensuspend warga non-owner lintas perumahan. |

Aturan penting:

- Akun yang **disuspend** tetap bisa masuk dan melihat riwayat, tetapi tombol darurat dikunci dan permintaan panggilan darurat ditolak server (`403 SUSPENDED`).
- Admin hanya dapat mensuspend **warga biasa (role `user`)** di perumahan yang sama dengan dirinya. Owner dapat mensuspend warga/admin di perumahan mana pun, kecuali sesama Owner. Akun sendiri tidak dapat disuspend atau diubah perannya.
- Setiap warga hanya bisa memiliki **satu panggilan darurat aktif** dalam satu waktu; panggilan aktif bisa diakhiri oleh korban sendiri ("SAYA AMAN") atau oleh Admin/Owner di perumahan yang sama ("TANDAI SELESAI").

## Cara Kerja Panggilan Darurat

1. Korban membuka pelindung kaca tombol darurat di Beranda (ketuk pertama), lalu menekan **TOMBOL DARURAT** (ketuk kedua), memilih jenis darurat, memeriksa/mengubah pesan, lalu menekan **KIRIM PANGGILAN DARURAT**.
2. Selama aplikasi terbuka di latar depan, aplikasi warga lain memeriksa `GET /api/emergencies/active` setiap **5 detik**. Panggilan baru dari warga lain di perumahan yang sama memunculkan layar penuh **PANGGILAN DARURAT** berisi nama, alamat, pesan, dan getaran (di perangkat native) + dering visual.
3. Warga yang menolong menekan **SAYA DATANG**; korban melihat daftar penolong di halaman detail (diperbarui tiap **4 detik**) dan bisa menelpon korban lewat tombol **TELEPON KORBAN**.
4. Setelah keadaan aman, korban menekan **Tandai Aman Terkendali** lalu **Ya, Saya Aman** (atau pengurus menekan **Tandai Selesai**). Panggilan hilang dari daftar aktif dan warga berhenti menuju lokasi.

> **Catatan keterbatasan:** notifikasi saat ini sepenuhnya berbasis polling di dalam aplikasi (tanpa WebSocket, FCM, atau APNs). Panggilan hanya berbunyi saat aplikasi SiagaWarga sedang terbuka/berjalan di latar depan. Untuk notifikasi saat aplikasi tertutup, diperlukan integrasi push notification (mis. Expo Notifications + FCM/APNs).

## Teknologi

- **Frontend:** Expo SDK 58 (React Native 0.88, React 19, Expo Router dengan protected routes), TypeScript, `fetch` bawaan, `Animated` + `Vibration` bawaan React Native, `expo-secure-store`, `@expo/vector-icons` (Material Community Icons), serta font lokal `@expo-google-fonts` (Space Grotesk, Instrument Sans, Space Mono).
- **Backend:** Laravel 12 + MySQL + Laravel Sanctum (bearer token), selalu merespons JSON untuk rute `api/*`.
- **Struktur folder utama:**

```text
SiagaWarga/
├─ src/
│  ├─ app/
│  │  ├─ _layout.tsx              # Root layout + proteksi login
│  │  ├─ (auth)/login.tsx         # Masuk + tombol akun demo
│  │  ├─ (auth)/register.tsx      # Daftar akun baru
│  │  └─ (app)/
│  │     ├─ (tabs)/index.tsx      # Beranda + tombol darurat + modal konfirmasi
│  │     ├─ (tabs)/riwayat.tsx    # Riwayat panggilan (Semua/Saya/Warga Lain)
│  │     ├─ (tabs)/kelola.tsx     # Daftar warga & menu pengurus (Admin/Owner)
│  │     ├─ (tabs)/akun.tsx       # Profil, pesan darurat, kata sandi, keluar
│  │     ├─ emergency/[id].tsx    # Detail darurat, penolong, SAYA AMAN
│  │     ├─ perumahan.tsx         # CRUD perumahan (Admin/Owner)
│  │     ├─ warga/[id].tsx        # Detail warga, suspend, ubah peran
│  │     └─ peran.tsx             # Atur peran Admin (Owner)
│  ├─ components/                 # Komponen UI bersama & overlay panggilan masuk
│  ├─ contexts/                   # Auth context & emergency polling context
│  ├─ lib/                        # Klien API, format tanggal/telepon, storage
│  └─ constants/theme.ts          # Warna, tipografi, jarak
├─ assets/images/                 # Ikon aplikasi & splash screen SiagaWarga
op└─ Backend/                       # API Laravel 12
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

   Perintah `migrate:fresh` akan **menghapus seluruh tabel** lalu membuat ulang dan mengisi data demo. Jalankan ulang perintah ini kapan pun ingin mengembalikan data demo ke kondisi awal.

6. Jalankan server API:

   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   ```

   Gunakan `--host=0.0.0.0` agar server bisa diakses dari HP di jaringan Wi-Fi yang sama. Izinkan port 8000 bila muncul prompt Windows Firewall. Cek cepat: `http://localhost:8000/api/perumahan` harus mengembalikan daftar perumahan.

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

Semua akun demo memakai kata sandi **`password`**. Di halaman masuk juga tersedia tombol "COBA AKUN DEMO" untuk langsung masuk.

| Peran | Nama | No. HP | Keterangan |
| --- | --- | --- | --- |
| Owner | Budi Santoso | `081200000001` | Akses penuh, atur peran Admin, semua perumahan |
| Admin | Siti Rahayu | `081200000002` | Admin Perumahan Griya Asri |
| Warga | Ahmad Fauzi | `081200000003` | Punya pesan darurat kustom, cocok sebagai korban |
| Warga | Dewi Lestari | `081200000004` | Cocok sebagai warga penolong |
| Warga | Joko Prasetyo | `081200000005` | Sedang disuspend 3 hari (tombol darurat terkunci) |

Data dummy mencakup 3 perumahan (Perumahan Griya Asri – Bandung, Perumahan Bumi Indah – Tangerang, Perumahan Taman Harmoni – Surakarta), 12 akun warga/admin/owner, dan 16 riwayat panggilan selesai. Akun pengurus perumahan lain: Rina Marlina (`081200000011`, Admin Bumi Indah) dan Agus Setiawan (`081200000021`, Admin Taman Harmoni).

### Mencoba Alur Darurat (2 perangkat / 2 jendela)

1. Masuk sebagai **Ahmad** (`081200000003`) di perangkat/jendela pertama.
2. Masuk sebagai **Dewi** (`081200000004`) di perangkat kedua, atau di jendela penyamaran (incognito) browser yang sama. Pastikan keduanya satu perumahan (Griya Asri).
3. Di perangkat Ahmad, buka pelindung kaca lalu tekan **TOMBOL DARURAT** → pilih jenis darurat → tekan **KIRIM PANGGILAN DARURAT**.
4. Dalam ±5 detik perangkat Dewi menampilkan layar penuh **PANGGILAN DARURAT** (getaran aktif di HP). Tekan **SAYA DATANG**.
5. Perangkat Ahmad memperlihatkan Dewi di daftar penolong (diperbarui tiap ±4 detik). Tekan **Tandai Aman Terkendali** → **Ya, Saya Aman** untuk mengakhiri.
6. Untuk menguji pengurus: masuk sebagai **Siti** (Admin) atau **Budi** (Owner), buka **Akun** → **Panel Admin** (Owner juga bisa membuka **Panel Owner** dari Akun): pilih warga → **Suspend** / **Cabut Suspend**, atau buka tab **Data Perumahan** untuk CRUD perumahan. Owner dapat menjadikan/mencabut Admin lewat **Panel Owner**.

> Di browser web, getaran tidak tersedia sehingga panggilan masuk hanya memakai dering visual. Getaran (`Vibration`) bekerja di perangkat Android/iOS.

## Ringkasan API

Semua respons berupa JSON. Rute terautentikasi memakai header `Authorization: Bearer <token>` (token dari Sanctum). Kolom `per_page` pada riwayat dibatasi maksimal 50.

| Metode & Path | Akses | Keterangan |
| --- | --- | --- |
| `POST /api/login` | Publik | Body `identifier` (HP/email) + `password` → `{ message, token, user }` |
| `POST /api/register` | Publik | Daftar warga baru (langsung mendapat token) |
| `GET /api/perumahan` | Publik | Daftar perumahan untuk pendaftaran |
| `GET /api/me` | Login | Profil pengguna saat ini |
| `POST /api/logout` | Login | Hapus token aktif |
| `PUT /api/profile` | Login | Ubah `name`, `alamat`, `panic_message` |
| `PUT /api/profile/password` | Login | Ubah kata sandi (wajib kata sandi saat ini) |
| `GET /api/emergencies/active` | Login | Panggilan aktif di perumahan pengguna |
| `GET /api/emergencies?scope=all\|mine\|others&page=1&per_page=15` | Login | Riwayat panggilan (berhalaman) |
| `POST /api/emergencies` | Login | Kirim panggilan darurat (`category`, `message` opsional) |
| `GET /api/emergencies/{id}` | Login | Detail panggilan + daftar penolong |
| `POST /api/emergencies/{id}/respond` | Login | Menyatakan datang (hanya warga lain di perumahan sama) |
| `DELETE /api/emergencies/{id}/respond` | Login | Membatalkan bantuan |
| `POST /api/emergencies/{id}/resolve` | Login | Akhiri panggilan (korban atau Admin/Owner perumahan sama) |
| `GET /api/admin/residents?perumahan_id=` | Admin/Owner | Daftar warga + statistik panggilan (`perumahan_id` hanya untuk Owner) |
| `POST /api/admin/residents/{user}/suspend` | Admin/Owner | Body `reason` + `days` (1–90) |
| `DELETE /api/admin/residents/{user}/suspend` | Admin/Owner | Cabut suspend |
| `GET/POST/PUT/DELETE /api/admin/perumahan[/{id}]` | Admin/Owner | CRUD perumahan (hapus ditolak `422` bila masih ada warga) |
| `PUT /api/owner/users/{user}/role` | Owner | Body `role`: `admin` atau `user` |

## Pengujian & Pemeriksaan

```bash
# Backend: 9 feature test (alur panic → respond → selesai, suspend,
# perumahan, peran, statistik, respons 401 JSON)
cd Backend
php artisan test

# Frontend (dari root proyek)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint (expo lint)
npx expo export --platform web   # uji bundel produksi web
```

## Pemecahan Masalah

- **`SQLSTATE[HY000] [2002] ... refused`** saat migrasi: MySQL belum berjalan. Nyalakan MySQL (mis. melalui Laragon/XAMPP).
- **Aplikasi menampilkan "Tidak Dapat Terhubung"**: pastikan Laravel berjalan di port 8000 dengan `--host=0.0.0.0`, HP dan komputer berada di Wi-Fi yang sama, firewall mengizinkan port 8000, dan `EXPO_PUBLIC_API_URL` (bila diisi) mengarah ke IP yang benar.
- **Perubahan kode tidak muncul**: Metro berjalan dalam mode CI/tanpa watch atau cache lama; jalankan ulang `npx expo start -c`.
- **Ingin mengulang demo dari awal**: jalankan `cd Backend && php artisan migrate:fresh --seed`, lalu keluarkan/masuk kembali akun di aplikasi bila perlu.
- **Keamanan produksi**: ganti kata sandi akun demo, atur `APP_DEBUG=false`, gunakan HTTPS, dan batasi CORS sesuai domain aplikasi.
