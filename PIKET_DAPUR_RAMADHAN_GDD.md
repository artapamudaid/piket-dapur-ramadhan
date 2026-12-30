# Game Design Document (GDD): Piket Dapur Ramadhan

## 1. Informasi Dasar
- **Judul Game:** Piket Dapur Ramadhan
- **Genre:** Time Management / Arcade Action (Inspirasi: *Pizza Frenzy* & *Overcooked*)
- **Frontend:** Svelte dengan JavaScript untuk UI dan Phaser untuk arena game (web app responsif)
- **Backend:** Bun dengan Hono (REST API)
- **Database:** SQLite
- **Target Platform:** Web Browser (Desktop & Mobile)
- **Mode:** Single Player (Prototipe) -> Multiplayer Co-op / Versus (Tahap Lanjut)

## 2. Alur Cerita (Story) & Progres Level
Pemain berperan sebagai santri tim piket dapur umum pesantren yang bertugas menyiapkan takjil dan hidangan berbuka sebelum azan Maghrib berkumandang.
- **Level 1 (Hari Pertama Puasa):** Adaptasi awal; 3 loket antrean, menu siap saji (Kurma, Kolak, Gorengan).
- **Level 2 (Bukber Akbar Asrama):** Sistem memasak di kompor dengan *progress bar* dan risiko masakan gosong.
- **Level 3 (Kunjungan Wali Santri):** Pesanan paket kombo (2–3 item dalam satu nampan) dan *bar* kesabaran tamu.
- **Level 4 (Malam Nuzulul Qur'an):** Rintangan lantai licin (tumpahan air/minyak) dan sistem cuci piring kotor.
- **Level 5 (Puncak Malam Takbiran):** Gelombang pesanan cepat, tamu spesial (Ustadz/Kiai), dan gas kompor habis.

## 3. Sistem Ekonomi (Koin Kas Dapur)
- **Pesanan Biasa (1 Item):** +10 Koin
- **Pesanan Paket Kombo (2–3 Item):** +25 Koin
- **Tip Cepat (Kesabaran > 70%):** +5 Koin
- **Bonus Tamu Spesial (Ustadz/Kiai):** +30 Koin
- **Penalti Salah Menu / Tamu Kabur:** -5 Koin (minimal 0)

## 4. Sistem Upgrade Alat (Toko Koperasi Dapur)

| Nama Alat | Level 1 (Awal) | Upgrade Lv. 2 | Upgrade Lv. 3 (Maks) |
| :--- | :--- | :--- | :--- |
| **Sandal Jepit Turbo** *(Kecepatan Jalan)* | `280 px/detik` (Gratis) | **50 Koin** (`340 px/detik`) | **120 Koin** (`400 px/detik`) |
| **Nampan Tingkat** *(Kapasitas Bawa)* | `1 Item` (Gratis) | **80 Koin** (`2 Item`) | **180 Koin** (`3 Item`) |
| **Kompor Tekanan Tinggi** *(Durasi Masak)* | `4.0 detik` (Gratis) | **70 Koin** (`2.8 detik`) | **150 Koin** (`1.8 detik`) |
| **Kipas Angin Loket** *(Laju Kesabaran)* | `100%` (Gratis) | **60 Koin** (`80%`) | **140 Koin** (`60%`) |
| **Meja Racik Luas** *(Jarak Interaksi)* | `75 px` (Gratis) | **40 Koin** (`95 px`) | **100 Koin** (`115 px`) |

## 5. Struktur Data State (JavaScript)
```javascript
const gameState = {
    day: 1,
    coins: 0,
    upgrades: {
        sandal: { level: 1, max: 3, costs:, values: [280, 340, 400] },
        nampan: { level: 1, max: 3, costs:, values: [1, 2, 3] },
        kompor: { level: 1, max: 3, costs:, values: [4000, 2800, 1800] },
        kipas:  { level: 1, max: 3, costs:, values: [1.0, 0.8, 0.6] },
        meja:   { level: 1, max: 3, costs:, values: [75, 95, 115] }
    }
};
```

## 6. Arsitektur Aplikasi
- Svelte menangani menu, HUD, profil, hasil ronde, dan leaderboard; Phaser menangani render arena, karakter, animasi permainan, dan input klik/tap.
- Backend Bun + Hono menyediakan REST API untuk menyimpan dan mengambil progres permainan.
- SQLite menyimpan progres pemain, koin, hari, dan level upgrade agar data tetap tersedia setelah halaman dimuat ulang.
- Logika permainan utama untuk prototipe berjalan di frontend; backend digunakan untuk persistensi progres. Rancang API agar dapat dikembangkan untuk multiplayer di tahap berikutnya.

### Cakupan Mini MVP
- Satu ronde permainan berdurasi 60 detik: pemain mengambil Kurma, Kolak, atau Gorengan, lalu mengantarkan pesanan yang cocok ke salah satu dari tiga jalur antrean.
- Pelanggan datang terus selama ronde dan tidak ada batas kapasitas antrean. Jalur yang menerima pelanggan dipilih acak; jenis tamu dipilih dengan bobot 70% Santri, 22% Ustadz, dan 8% Kyai.
- Kedatangan berlangsung rata-rata setiap 3,5 detik (variasi ±0,1 detik). Setiap 8 detik laju pengurangan kesabaran meningkat 0,1×, dari 1,0× hingga maksimum 1,7×.
- Pemain mengeklik/mengetuk meja bahan atau loket; karakter otomatis berjalan cepat dan berinteraksi dalam jangkauan, tidak perlu tepat di tengah. UI permainan mobile memakai layout potret satu layar. Skor, bonus cepat/combo, penalti pesanan salah/kedaluwarsa, dan tong sampah tersedia di ronde.
- XP benar melayani: Santri +10, Ustadz +20, Kyai +30; layanan cepat menambah +5 XP. Salah melayani mengurangi 3/5/8 XP, pelanggan yang pergi mengurangi 2/4/6 XP. XP total disimpan per pemain, dengan batas minimum 0; leaderboard tetap diurutkan menurut skor terbaik dan menampilkan XP total.
- Profil demo mendukung jenis akun Santri, Pegawai, dan Pengelola. Klasemen menampilkan skor terbaik dan dapat difilter menurut jenis akun; data dibatasi per tenant.
- Profil dan skor MVP belum memakai autentikasi aplikasi induk atau validasi skor otoritatif. Identitas demo berasal dari browser, sehingga fitur ini hanya untuk prototipe lokal.

### Integrasi dengan Aplikasi Induk ePesantren
- Aplikasi induk saat ini menggunakan CodeIgniter 3, database MySQL, session CodeIgniter dengan driver database, dan konfigurasi tenant melalui `TENANT_SLUG`. Login menyimpan status `logged` serta ID pengguna `uid` pada session.
- Pengguna membuka game dari aplikasi induk setelah login. Game tidak membaca database MySQL atau tabel session aplikasi induk secara langsung, dan tidak berbagi cookie session CodeIgniter.
- Tambahkan endpoint peluncuran di aplikasi induk. Endpoint ini memeriksa session login dan izin bermain, lalu membuat tiket acak yang singkat masa berlakunya dan hanya bisa digunakan sekali. Aplikasi induk memetakan tiket ke tenant dan ID pengguna di sisi server, bukan dari input browser.
- Backend Bun + Hono menukar tiket ke endpoint aplikasi induk melalui koneksi server-ke-server. Setelah tiket terverifikasi dan ditandai sudah digunakan, backend game membuat session game sendiri untuk Svelte.
- Simpan progres game di SQLite dengan identitas gabungan tenant dan ID pengguna aplikasi induk, misalnya `(tenant_slug, parent_user_id)`. Dengan begitu, ID pengguna yang sama di tenant berbeda tetap terisolasi dan tidak memerlukan tabel user global.
- Jika tiket tidak valid/kedaluwarsa, session induk tidak aktif, atau pengguna tidak berhak bermain, tolak akses. Jangan mengirim password, cookie session induk, atau kredensial database ke frontend/game.
- Game dapat dibuka lewat tautan dari aplikasi induk pada tab/halaman sendiri. Integrasi iframe opsional dan memerlukan konfigurasi keamanan browser serta cookie lintas situs yang sesuai.

---

## 7. AI Coding Agent Prompt (Command untuk Generate / Lanjut Coding)
Salin prompt di bawah ini ke AI Coding Agent (Cursor, Windsurf, GitHub Copilot, atau ChatGPT/Gemini) saat ingin mengeksekusi kode:

> **Prompt Command:**
> "Bertindaklah sebagai Senior Full-Stack JavaScript Developer. Berdasarkan spesifikasi GDD 'Piket Dapur Ramadhan' di atas, bangun aplikasi game web menggunakan Svelte dengan JavaScript untuk UI dan Phaser untuk arena gameplay, Bun sebagai runtime backend, Hono untuk REST API, dan SQLite untuk database. Gunakan Svelte untuk menu, HUD, profil, hasil, dan leaderboard; gunakan Phaser Scene untuk render dapur, karakter, interaksi, dan animasi game.
>
> Implementasikan fitur secara modular sebagai komponen dan halaman Svelte:
> 1. Halaman menu utama dengan tombol Mulai Piket.
> 2. Halaman dapur top-down dengan kontrol klik/tap: pilih meja bahan atau loket, lalu karakter otomatis berjalan dan melakukan interaksi. Tampilkan 3 jalur antrean tanpa batas kapasitas; setiap pelanggan ditempatkan acak ke satu jalur dan jenis tamu dipilih dengan bobot 70% Santri, 22% Ustadz, 8% Kyai. Kedatangan rata-rata tiap 3,5 detik. Bar kesabaran berlaku per pelanggan dan lajunya meningkat setiap 8 detik hingga 1,7×. Sediakan 3 Meja Bahan (Kurma, Kolak, Gorengan) dan 1 Tong Sampah. Terapkan sistem kapasitas nampan sesuai level upgrade, skor/koin, combo beruntun, dan timer 60 detik per hari.
> 3. Halaman toko yang muncul otomatis saat timer habis. Tampilkan total Koin Kas Dapur dan upgrade alat (Sandal, Nampan, Kompor, Kipas, Meja), termasuk level saat ini dan harga upgrade berikutnya. Sediakan tombol 'Lanjut Hari Berikutnya'.
> 4. Buat backend Bun + Hono dengan REST API untuk mengambil dan menyimpan progres permainan. Simpan hari, koin, dan level upgrade di SQLite; lanjut hari berikutnya harus mempertahankan progres tersebut.
> 5. Siapkan integrasi login dengan aplikasi induk ePesantren. Aplikasi induk (CodeIgniter 3) harus memvalidasi session login dan izin pengguna, lalu menerbitkan tiket peluncuran acak, singkat masa berlakunya, dan sekali pakai yang terikat ke tenant serta ID pengguna. Backend game menukar tiket melalui endpoint server-ke-server aplikasi induk, lalu membuat session game sendiri. Sediakan kontrak endpoint dan konfigurasi environment yang dibutuhkan; jangan membaca database/session induk secara langsung, menerima identitas tenant dari browser sebagai otoritas, atau mengekspos tiket jangka panjang ke frontend.
> 6. Simpan progres dengan kunci tenant dan ID pengguna induk agar data antar-tenant terisolasi. Jika aplikasi induk atau endpoint penukaran tiket belum tersedia, gunakan adapter/mock lokal yang eksplisit dan dokumentasikan kontrak integrasi yang perlu dibuat di aplikasi induk.
> 7. Untuk mini MVP mandiri, sediakan profil demo Santri/Pegawai/Pengelola dan klasemen tenant-scoped. Tandai mode demo dengan jelas; jangan menganggap profil browser sebagai autentikasi produksi.
> 
> Pisahkan UI, logika permainan, dan akses API secara rapi. Tangani kondisi loading dan error API dengan jelas. Rancang backend dan struktur state agar dapat dikembangkan untuk mode multiplayer melalui WebSocket di tahap berikutnya."
