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

## Pembayaran Border Pay

Checkout baru menggunakan QRIS pada project Istore (`istore-wfy1s3fj`). Siapkan konfigurasi server dari `.env.example`.

1. Jalankan migrasi `supabase/migrations/202612130001_payment_fulfillment.sql` pada database target. Gunakan proyek Supabase uji dengan stok dan nomor WhatsApp uji untuk simulasi.
2. Masukkan API key test dari project Istore ke `BORDERPAY_API_KEY` dan verification token dari konfigurasi webhook ke `BORDERPAY_WEBHOOK_TOKEN`. Atur `APP_BASE_URL` ke origin toko.
3. Pasang endpoint `/api/payments/borderpay/callback` di dashboard Border Pay menggunakan URL HTTPS publik yang menuju aplikasi. Terapkan token terbaru jika pengaturan webhook disimpan ulang.
4. Buat satu pesanan uji, simulasikan pembayaran, lalu cek status pesanan, WhatsApp, stok, dan komisi. Ulangi delivery webhook untuk memeriksa bahwa stok dan komisi tercatat sekali. Gunakan API key live setelah hasil sandbox diverifikasi.
5. Biarkan kredensial dan endpoint webhook Pakasir tersedia sampai pesanan lama selesai. Checkout baru hanya menggunakan Border Pay.

Panduan desain mengacu pada [Unslop karya Damir Sokolovsky](https://github.com/heydamir/unslop) dan [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).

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
- **Masuk / Daftar** menggunakan Supabase Auth email. Untuk produksi, aktifkan provider email dan masukkan URL `/account` toko ke daftar redirect Auth agar konfirmasi email kembali ke halaman akun.


## Login terpadu dan katalog admin

- Gunakan `/account` untuk masuk. Kredensial admin dicek server sebelum alur autentikasi pelanggan. Pengguna yang sudah terverifikasi dan terdaftar sebagai mitra diarahkan ke dashboard mitra.
- Mitra yang sebelumnya masuk hanya dengan alamat email perlu membuat akun dengan email yang sama dan menyelesaikan konfirmasi email. Pencairan saldo lewat dashboard mitra membutuhkan `supabase/migrations/202612130004_affiliate_identity.sql`.
- Kelola nama, harga normal, harga promo, status, dan gambar per produk dari submenu kategorinya. Untuk produk dengan riwayat pesanan, nonaktifkan produk agar riwayat tetap dapat ditampilkan. Unggah logo asli memakai penyimpanan dari migrasi katalog. Thumbnail di etalase memakai gambar yang diunggah admin. Produk tanpa upload ditampilkan tanpa thumbnail.
