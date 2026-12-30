# Piket Dapur Ramadhan MVP

Prototype game time-management dengan frontend Svelte + Phaser dan backend Bun + Hono + SQLite. Phaser menangani render arena, gerak karakter, dan interaksi klik; Svelte menangani HUD, profil, hasil, dan leaderboard. Setiap ronde berlangsung 60 detik; skor dihitung selama waktu tersebut. Ada tiga jalur antrean tanpa batas kapasitas; pelanggan masuk ke jalur acak, sementara jenis tamunya dipilih dengan bobot Santri/Ustadz/Kyai 70%/22%/8%. Kedatangan rata-rata setiap 3,5 detik. Setiap 8 detik, bar kesabaran pelanggan turun lebih cepat, dari laju 1,0× hingga maksimum 1,7×.

Pemain mendapat XP saat melayani pesanan dengan benar: Santri +10, Ustadz +20, dan Kyai +30; pelayanan cepat memberi bonus +5 XP. Salah melayani mengurangi XP masing-masing 3/5/8, sedangkan pelanggan yang pergi mengurangi 2/4/6 XP. XP total disimpan per pemain dan tidak bisa kurang dari nol. Aplikasi induk ePesantren belum terhubung; form profil saat ini hanya untuk demo lokal.

## Screenshot

![Tampilan gameplay Piket Dapur Ramadhan](assets/screenshots/gameplay.png)

## Menjalankan aplikasi

Gunakan Bun 1.2 atau lebih baru. Jalankan backend dan frontend di terminal terpisah:

```sh
cd backend
bun install
bun run dev
```

```sh
cd frontend
bun install
bun run dev
```

Buka `http://localhost:5174`. API berjalan di `http://127.0.0.1:3101`; SQLite dibuat otomatis di `backend/data/piket-dapur.sqlite`.

## Kontrol

- Klik/tap meja bahan atau antrean; karakter otomatis berjalan ke sana dan berinteraksi.
- Klik/tap tong sampah untuk membuang menu yang sedang dibawa.
- Saat bermain di ponsel, arena memakai layout potret satu layar dengan statistik dua kolom.

Skor terbaik dan XP total ditampilkan pada leaderboard per tenant; pemeringkatan tetap berdasarkan skor terbaik. Profil dan skor MVP belum memakai autentikasi atau validasi permainan otoritatif, jadi belum cocok untuk produksi atau kompetisi resmi. Integrasi tiket login dari aplikasi induk direncanakan terpisah.
