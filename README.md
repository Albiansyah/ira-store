This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Checkout dan pembayaran

Produksi menggunakan `https://www.irastore.web.id`. Jalankan perubahan database dan deploy aplikasi dalam satu jendela rilis karena migrasi mencabut akses browser lama ke tabel katalog, stok, dan pesanan.

1. Pastikan migrasi sebelumnya sudah diterapkan, lalu terapkan `202612150001_checkout_safety.sql` dan `202612150002_store_recommendations.sql` dari folder migrasi, berurutan. Pesanan terikat ke ID pemilik dari sesi pelanggan.
2. Atur `APP_BASE_URL=https://www.irastore.web.id` di hosting. Set `BORDERPAY_API_KEY` sesuai mode dan `BORDERPAY_WEBHOOK_TOKEN` sesuai token terbaru dari BorderPay. Gunakan URL webhook `https://www.irastore.web.id/api/payments/borderpay/callback`.
3. Di pengaturan provider Email pada Supabase Auth, nonaktifkan **Confirm email** supaya sign-up langsung mendapat sesi. Gunakan origin toko sebagai Site URL dan izinkan redirect `/reset-password` untuk pemulihan kata sandi. Terapkan migrasi kedua dan deploy sebelum menonaktifkan konfirmasi karena akses mitra lama berbasis email harus sudah diputus. Untuk PPOB aktifkan `DIGIFLAZZ_WEBHOOK_SECRET` dan arahkan webhook Digiflazz ke `https://www.irastore.web.id/api/webhook/digiflazz`.
4. Uji dengan mode test, database uji, dan data uji. Coba daftar dan langsung masuk, tambahkan beberapa produk, ulangi checkout dengan tagihan yang sama, bayar, cek status webhook, lalu buka Pesanan Saya. Kirim ulang webhook dan cek pembayaran, stok, serta komisi tercatat sekali. Pastikan akun kedua tidak melihat pesanan uji dan browser tamu tidak memperoleh data sensitif.
5. Untuk pesanan tamu lama, periksa kepemilikan secara manual melalui bantuan. Jangan memindahkan pesanan berdasarkan email akun saja. Pertahankan webhook Pakasir sampai pesanan Pakasir lama selesai. Ganti kredensial stok dan tautan file lama yang sempat dapat dibaca publik melalui penyedia asalnya.


### Harga Gmail dan rekomendasi

- Di admin, buka daftar produk Gmail dan pilih **Ubah Harga**. Tab toko yang aktif memperbarui harga lewat Supabase Realtime. Jika koneksi Realtime terputus, katalog tetap diperiksa setiap 5 detik.
- Di admin, buka **Katalog ? Rekomendasi Keranjang**. Pilih kategori pemicu, judul, lalu kategori atau produk tujuan. Aturan **Semua produk** dipakai bila kategori yang dipilih belum punya rekomendasi yang berlaku.


### Rilis PPOB, token PLN, dan voucher game

1. Terapkan migrasi `202612150003_digiflazz_delivery.sql` setelah dua migrasi checkout sebelumnya. Set `DIGIFLAZZ_USERNAME`, `DIGIFLAZZ_API_KEY`, `DIGIFLAZZ_WEBHOOK_SECRET`, dan `DIGIFLAZZ_TARGET_SECRET` (minimal 32 karakter acak) di hosting. Set `DIGIFLAZZ_IS_PRODUCTION=false` untuk pengujian bersama BorderPay test dan `true` hanya untuk rilis yang memakai BorderPay live. Cek nickname MLBB dan Free Fire menggunakan kontrak [ihsangan/valid](https://github.com/ihsangan/valid). Mode test dapat memakai endpoint demo dari README repo. Untuk produksi, isi `VALID_NICKNAME_BASE_URL` dengan URL HTTPS yang disetujui untuk trafik toko. Repo sumber berlisensi CC BY-NC-SA 4.0, jadi minta izin pemilik sebelum menyalin atau menjalankan kodenya untuk tujuan komersial. Daftar region yang didukung mengikuti layanan tersebut.
2. Atur webhook Digiflazz ke `https://www.irastore.web.id/api/webhook/digiflazz` dengan secret yang sama. Jalankan Sinkronisasi PPOB dari admin. Sinkronisasi mengubah data biaya dan ketersediaan dari penyedia. Harga jual, aturan tujuan, serta aktivasi produk dikelola di admin.
3. Di halaman produk PPOB admin, set jenis tujuan dan batas biaya untuk SKU yang akan dibuka. Untuk MLBB pilih format gabungan ID + zone atau format bertitik sesuai spesifikasi SKU penyedia. Isi awalan operator hanya saat SKU memerlukannya. Voucher kode di halaman ini memakai SKU Digiflazz yang menerima nomor HP sebagai tujuan dan mengembalikan kode di SN. Pasca bayar dan game lain belum menggunakan alur ini. Di mode live, checkout memeriksa saldo Digiflazz terhadap batas biaya pesanan dan pesanan yang masih berjalan.
4. Jadwalkan GET `/api/cron/digiflazz` sekitar setiap lima menit untuk pengiriman tertunda dan pengecekan pembayaran PPOB ketika webhook BorderPay terlambat dan GET `/api/cron/digiflazz?task=catalog` secara berkala (setidaknya setiap hari) untuk ketersediaan. Gunakan header `Authorization: Bearer <CRON_SECRET>`. Fallback selama status dibuka dan tindakan **Perbarui Status Digiflazz** di detail admin tetap menggunakan referensi yang sama. Katalog yang lebih tua dari 26 jam tidak dipakai untuk penjualan baru.
5. Uji fixture prepaid Digiflazz untuk sukses, gagal, pending lalu sukses, dan pending lalu gagal. Uji username valid dan invalid MLBB/Free Fire, zone yang salah, token tujuan kedaluwarsa, respons webhook berulang, serta rekonsiliasi tanpa tab pembeli. Setelah seluruh uji sandbox lulus, gunakan SKU nominal kecil dan tujuan milik toko untuk memastikan produk benar-benar diterima sebelum membuka SKU kepada pembeli.
6. Pesanan lama tanpa snapshot tujuan, pengiriman yang melewati batas retry, dan respons konflik perlu diperiksa lewat detail pesanan dan dashboard Digiflazz. Jika gagal permanen, selesaikan penggantian atau pengembalian dana dari sistem pembayaran setelah memastikan produk belum terkirim. Status gagal tidak memicu pembelian ulang otomatis.


### IndoSMM

**Harga massal** tersedia setelah migrasi `202612150005_smm_bulk_pricing.sql` diterapkan. Di **Admin → SMM → Layanan & harga → Atur Harga Massal**, pilih platform dan kata kunci opsional. Buat pratinjau sebelum menerapkan harga tetap atau markup ke layanan yang cocok di semua halaman. Pilihan **Hanya layanan draf** aktif secara default. Penerapan harga tidak mengubah status publikasi.

1. Terapkan migrasi `202612150004_indosmm.sql` setelah migrasi checkout sebelumnya. Masukkan API key akun IndoSMM sebagai `INDOSMM_API_KEY` di environment server.
2. Buka **Admin ? SMM ? Layanan & harga**. Sinkronkan layanan, simpan kurs sesuai mata uang akun penyedia, lalu pilih platform tujuan dan atur harga jual. Untuk IDR kursnya 1. Untuk USD admin mengisi kurs Rp/USD. Admin dapat memilih harga tetap per 1.000 unit atau markup persentase atas modal. Contoh Rp10.000 modal per 1.000 dengan markup 20% menghasilkan Rp12.000 per 1.000. Pesanan 250 unit menjadi Rp3.000.
3. Aktifkan layanan terpilih setelah sesuaikan harga, domain tujuan, dan batas jumlah. Sinkronisasi menyimpan layanan baru sebagai draf dan mempertahankan pengaturan jual. Versi ini mendukung layanan **Default** dengan tautan dan jumlah. Harga dan saldo dinilai kembali sebelum penerbitan tagihan dan sebelum order dikirim.
4. Jadwalkan GET `/api/cron/smm` setiap lima menit untuk pembayaran dan pengiriman tertunda. Jadwalkan GET `/api/cron/smm?task=catalog` setidaknya setiap hari untuk memperbarui rate. Gunakan `Authorization: Bearer <CRON_SECRET>`. Katalog yang lebih tua dari 26 jam tidak dipakai untuk checkout baru.
5. Set `INDOSMM_ENABLE_ORDERS=true` hanya saat siap menerima pesanan IndoSMM dengan BorderPay live. Gunakan fixture API untuk menguji penolakan, timeout, pengiriman sebagian, dan selesai. Lakukan uji penerimaan live yang disetujui sebelum membuka layanan. Timeout permintaan tambah pesanan masuk pemeriksaan dan tidak dikirim ulang otomatis. Cocokkan referensi melalui detail pesanan admin setelah memeriksa layanan, tautan, dan jumlah pada dashboard IndoSMM.


## Katalog iStore.com

- Terapkan `supabase/migrations/202612130002_catalog_logos_and_ai.sql` di database aplikasi. Migrasi menambahkan kolom logo dan bucket publik khusus gambar. Upload dan perubahan URL produk hanya lewat API dengan sesi admin.
- Admin masuk memakai `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di environment server. Atur `ADMIN_SESSION_SECRET` ke nilai acak untuk menandatangani sesi. Jika kredensial pernah dikirim sebagai `NEXT_PUBLIC_`, ganti password produksi dan hapus variabel publik lama.
- Di sidebar admin, buka **Upload logo bulk**, atau buka **Kelola produk** di kategori terkait untuk thumbnail satuan. Pilih satu atau beberapa logo PNG, JPG, atau WebP sampai 1 MB per file. Nama file yang sama dengan ID produk atau nama produk unik dipasangkan otomatis. Periksa semua pilihan sebelum menyimpan.
- Tambah **Produk AI** atau **Langganan AI** sebagai draf. Isi periode akses di deskripsi dan aktifkan saat siap dipublikasikan. Pembayaran menggunakan checkout Border Pay yang sama. Aktivasi layanan dilakukan oleh admin lewat WhatsApp. Pembelian tidak membuat penagihan periodik otomatis.
- Pemakaian nama iStore.com pada antarmuka tidak mengubah domain yang terhubung ke hosting. Pakai origin deployment yang benar di `APP_BASE_URL`.


## Operasional toko

- Jalankan `supabase/migrations/202612130003_store_support.sql` untuk mengaktifkan form laporan dan pengaturan banner. Laporan hanya dapat dibaca dan diperbarui oleh admin.
- Gunakan sidebar admin untuk mengelola harga dan ketersediaan per kategori. Stok akun Gmail bisa ditambah, diedit, dan dihapus dari submenu **Stok akun Gmail**. Stok yang sudah terpakai tidak boleh diedit. Sinkronisasi PPOB menghitung ulang harga berdasarkan harga penyedia.
- Pada submenu **Banner**, pilih komunitas atau flash sale. Flash sale memerlukan waktu selesai, dan harga produk diatur pada submenu produk. Banner berhenti tampil ketika waktunya berakhir.
- Pada submenu **Laporan pelanggan**, ubah status menjadi Baru, Ditinjau, atau Selesai. Bubble bantuan berisi jawaban otomatis berbasis topik dan mengarahkan pelanggan ke form atau cek transaksi.
- **Cek transaksi** hanya memerlukan kode pesanan dan membaca status internal setiap lima detik selama pembayaran atau pengiriman masih diproses.
- **Masuk / Daftar** menggunakan Supabase Auth email. Toko menggunakan pendaftaran tanpa konfirmasi email. Email tetap diperlukan untuk masuk dan pemulihan kata sandi.


## Login terpadu dan katalog admin

- Gunakan `/account` untuk masuk. Kredensial admin dicek server sebelum alur autentikasi pelanggan. Akses mitra memakai ID akun yang terhubung ke profil mitra.
- Mitra lama perlu menghubungi bantuan untuk menghubungkan profil setelah kepemilikan diperiksa. Pencairan saldo lewat dashboard mitra membutuhkan `supabase/migrations/202612130004_affiliate_identity.sql`.
- Kelola nama, harga normal, harga promo, status, dan gambar per produk dari submenu kategorinya. Untuk produk dengan riwayat pesanan, nonaktifkan produk agar riwayat tetap dapat ditampilkan. Unggah logo asli memakai penyimpanan dari migrasi katalog. Thumbnail di etalase memakai gambar yang diunggah admin. Produk tanpa upload ditampilkan tanpa thumbnail.
