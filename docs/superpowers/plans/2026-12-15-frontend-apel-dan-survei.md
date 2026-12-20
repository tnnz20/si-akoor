# SI-AKOOR: Frontend Apel dan Survei — Rencana Implementasi

> **Catatan historis:** Dokumen ini adalah draf MVP awal (`/admin/apel`, `/survey`, dan role switcher). Implementasi pada PR #4 berevolusi menjadi rute `/dashboard`, `/dashboard/admin/apel`, dan `/dashboard/survey` di bawah `dashboard-layout.tsx` tanpa role switcher.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Tujuan:** Admin dapat memilih rekaman, mengoreksi contoh transkrip, dan mencatat presensi. Admin dan pegawai dapat mengisi survei kepuasan.

**Arsitektur:** `/admin/apel` dan `/survey` berbagi layout aplikasi, terpisah dari landing dan login. Data fiktif dan status formulir berada di memori browser. Apel dan survei dapat diimplementasikan dan diuji terpisah setelah layout tersedia.

**Stack:** Stack repo yang ada: React Router, React, TypeScript, Tailwind CSS, shadcn/ui, dan Sonner.

**Spesifikasi:** Draf MVP dalam percakapan, diringkas di bawah. Tidak ada dokumen desain terpisah.

## Batasan

- Satu sesi apel, tanpa riwayat atau penyimpanan setelah muat ulang. Gunakan pegawai fiktif.
- Rekaman dibuat di luar aplikasi. Tidak ada akses mikrofon, unggahan ke server, transkripsi sungguhan, perubahan DB, autentikasi, atau paket baru.
- Gunakan token `app/app.css`, komponen `app/components/ui/`, dan pola notifikasi `app/layouts/home-layout.tsx`. Pratinjau di `app/components/home/hero-section.tsx` menjadi acuan dashboard. Jangan ubah tema, landing, atau login.
- Gunakan teks Bahasa Indonesia. Setiap kontrol punya label, fokus terlihat, dan status tidak bergantung pada warna.

## Task 1 — Layout dan peran demo

**Berkas:** Ubah `app/routes.ts` dan `app/constants/navigation.ts`. Buat `app/layouts/dashboard-layout.tsx`, `app/routes/admin-apel.tsx`, dan `app/routes/survey.tsx`.

- [ ] Catat kondisi awal: kedua URL fitur belum tersedia; `/` dan `/login` tetap bisa dibuka.
- [ ] Daftarkan kedua URL dalam layout aplikasi. Render judul halaman masing-masing dan pasang satu Toaster di layout.
- [ ] Tambahkan label **Mode Demo** dan pilihan **Admin Demo** serta **Pegawai Demo**. Gunakan pegawai sebagai default. Simpan pilihan di layout selama navigasi, bukan di kredensial login.
- [ ] Tampilkan menu **Survei Kepuasan** untuk kedua peran dan **Kelola Apel** untuk admin. Jika pegawai membuka URL admin langsung, tampilkan pesan untuk memilih Admin Demo, bukan formulir. Ini pembatasan tampilan, bukan otorisasi.
- [ ] Uji kedua URL langsung, pergantian peran, navigasi antarmenu, dan regresi `/` serta `/login`.

## Task 2 — File audio dan transkrip

**Berkas:** Ubah `app/routes/admin-apel.tsx`. Buat `app/constants/apel.ts` untuk teks contoh dan, pada Task 3, pegawai fiktif.

- [ ] Di halaman admin, tambahkan pemilih `.wav`/`.mp3`. Validasi ekstensi tanpa membedakan huruf besar dan kecil serta tolak ukuran nol. Tampilkan nama dan ukuran file valid. Jangan kirim isi file.
- [ ] Setelah pemilihan valid, kosongkan transkrip lama dan mulai simulasi otomatis. Tampilkan **Memproses**, **Selesai**, atau **Gagal**. Sediakan kontrol demo untuk memicu kegagalan secara deterministik dan tombol **Coba lagi** untuk file yang sama.
- [ ] Batalkan timer saat pilihan berubah atau halaman ditinggalkan. Hasil file lama tidak boleh muncul jika file baru dipilih.
- [ ] Saat sukses, isi textarea berlabel **Contoh transkrip** dengan teks fiktif yang bisa diedit. Beri tahu bahwa teks bukan hasil membaca audio.
- [ ] Uji `.wav`, `.MP3`, `.txt`, file kosong, gagal lalu coba lagi, serta ganti file saat proses berjalan. Pastikan tidak ada permintaan jaringan untuk audio.

## Task 3 — Presensi dan simpan apel demo

**Berkas:** Ubah `app/routes/admin-apel.tsx` dan `app/constants/apel.ts`.

- [ ] Isi daftar fiktif dengan ID unik dan nama. Buat pilihan eksklusif **Hadir** dan **Tidak hadir** per pegawai. Awal **Belum diisi**; baris yang tidak disentuh tidak dianggap absen.
- [ ] Untuk **Tidak hadir**, tampilkan alasan dan tolak nilai kosong setelah spasi tepi dipangkas. Saat berubah menjadi **Hadir**, kosongkan alasan dan jangan sertakan dalam data simpan.
- [ ] Hitung ringkasan hadir, tidak hadir, dan belum diisi dari status baris yang sama.
- [ ] Tombol **Simpan Apel Demo** menolak transkrip kosong atau belum selesai diproses, status belum diisi, dan absen tanpa alasan. Tampilkan kesalahan dekat isian. Saat valid, beri konfirmasi demo dan jelaskan bahwa data hilang saat muat ulang.
- [ ] Uji tiga pegawai: satu hadir, satu tidak hadir, satu belum diisi. Hitungan harus `1/1/1` dan simpan ditolak. Lengkapi semua status, isi alasan, koreksi transkrip, lalu simpan. Ubah pegawai absen menjadi hadir dan pastikan alasan lama tidak ikut.

## Task 4 — Survei kepuasan

**Berkas:** Ubah `app/routes/survey.tsx`.

- [ ] Tampilkan lima pilihan rating eksklusif (1 **Sangat tidak puas** sampai 5 **Sangat puas**) dan kolom komentar opsional.
- [ ] Tolak pengiriman tanpa rating dan tampilkan pesan di dekat pilihan. Rating valid memulai simulasi pengiriman; nonaktifkan tombol selama proses lalu tampilkan ucapan terima kasih. Bersihkan timer jika pengguna pindah halaman.
- [ ] Uji dari kedua peran: kirim tanpa rating, kirim dengan rating tanpa komentar, dan klik ganda saat proses. Pastikan tidak ada data yang dikirim atau dipersistenkan.

## Task 5 — Verifikasi dan serah terima backend

- [ ] Uji kedua alur pada layar ponsel dan desktop. Gunakan keyboard untuk memilih file, menandai status, mengisi alasan, memilih rating, dan mengirim formulir. Pastikan fokus terlihat dan pesan proses/kesalahan dapat dibaca pembaca layar.
- [ ] Jalankan `npm run format:check`, `npm run lint`, `npm run typecheck`, dan `npm run build` setelah implementasi.
- [ ] Serahkan kebutuhan integrasi berikut ke tim backend. Nama field di bawah adalah usulan kontrak, bukan API yang sudah tersedia:

| Kebutuhan              | Data yang perlu disepakati                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| Daftar pegawai         | ID unik dan nama tampilan                                                                                |
| Unggah dan transkripsi | File WAV/MP3, batas ukuran, ID unggahan, status proses, teks hasil, dan kesalahan yang bisa ditampilkan  |
| Simpan apel            | ID unggahan, transkrip hasil koreksi, daftar ID pegawai dan status, alasan wajib hanya untuk tidak hadir |
| Kirim survei           | Rating integer 1–5, komentar opsional, dan hasil pengiriman                                              |

Backend wajib memvalidasi file dan data, memeriksa otorisasi admin, serta menentukan kebijakan akses dan retensi rekaman. Riwayat apel, rekap survei, dan kebijakan pengisian berulang di luar MVP.
