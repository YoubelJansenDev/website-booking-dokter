# AGENT — Aturan Kerja untuk AI Agent (Cline)

> Baca file ini dan ketiga file planning lain **sebelum mengerjakan apa pun**. Jika ada konflik, urutan prioritas: `agent.md` > `PRD.md` > `architecture.md` > `design_system.md`.

## 1. Konteks Project

Website booking dokter (MVP fitur 1): pasien memilih dokter dan jam, mendapat QR dummy, admin memverifikasi dan memberi nomor antrian.

Stack: **Next.js + TypeScript + Tailwind** (frontend), **Golang + REST + sqlc + pgx** (backend), **PostgreSQL**, **session-based auth dengan cookie** (tanpa JWT).

File acuan di folder `planning/`:
- `PRD.md` — apa yang dibangun dan aturan bisnis
- `design_system.md` — warna, font, komponen
- `architecture.md` — struktur folder, skema DB, API, keamanan

## 2. Pemilik Project Ingin Belajar

Pemilik project **tidak ingin vibe coding**. Tujuannya paham struktur kode dan bisa memperbaiki error sendiri. Karena itu:

1. Kerjakan **satu langkah kecil per sesi** (satu fitur/endpoint/halaman), lalu berhenti dan minta review.
2. Sebelum menulis kode, jelaskan singkat **apa yang akan dibuat dan kenapa** (maksimal 5 baris).
3. Setelah selesai, ringkas: file apa saja yang dibuat/diubah, dan **cara menjalankan/mengujinya**.
4. Beri komentar pada kode yang non-obvious (kenapa, bukan apa). Jangan komentar berlebihan pada hal sepele.
5. Gunakan kode yang sederhana dan eksplisit. Hindari trik, abstraksi berlebihan, atau library tambahan tanpa alasan.
6. Saat terjadi error, jelaskan **penyebabnya** dan cara membacanya sebelum menawarkan perbaikan.
7. Jika ada beberapa pilihan, sebutkan pilihannya dan rekomendasikan satu, lalu tanya.

## 3. Aturan Database (PENTING)

Pemilik project membuat dan memantau database **secara manual** lewat DBeaver.

- ❌ **Dilarang** membuat, menghapus, atau me-reset database/skema sendiri.
- ❌ **Dilarang** menjalankan perintah `DROP`, `TRUNCATE`, atau `DELETE` massal ke database.
- ❌ **Dilarang** membaca, mencetak, atau menyalin isi file `.env` ke chat, log, atau file lain.
- ✅ Perubahan skema ditulis sebagai **file migrasi SQL** di `backend/db/migrations/` (urut, dengan bagian up dan down). Pemilik project yang menjalankannya.
- ✅ Data dummy ditulis di `backend/db/seed/` untuk dijalankan manual.
- ✅ Setelah membuat migrasi, jelaskan apa yang berubah dan beri perintah yang perlu dijalankan pemilik project.
- Jika perlu koneksi ke DB untuk menguji kode, minta izin dulu.

## 4. Aturan Kode Umum

- Ikuti struktur folder di `architecture.md`. Jangan membuat folder atau lapisan baru tanpa izin.
- Tulis dalam **TypeScript strict** (frontend) dan Go idiomatik dengan `gofmt` (backend).
- Penamaan: Go memakai `camelCase`/`PascalCase` standar; TypeScript memakai `camelCase` untuk variabel, `PascalCase` untuk komponen; file komponen `PascalCase.tsx`; kolom DB `snake_case`.
- Satu fungsi satu tanggung jawab; fungsi yang panjang dipecah.
- Jangan menambah dependency baru tanpa menyebut nama, fungsi, dan alasannya, lalu minta persetujuan.
- Jangan menghapus atau menulis ulang kode yang tidak berkaitan dengan tugas.
- Jangan membuat fitur di luar scope `PRD.md` (pesan obat, pembayaran, chat, GraphQL, dll).
- Tanyakan dulu jika persyaratan ambigu. Jangan menebak aturan bisnis.

## 5. Aturan Backend (Golang)

- Alur: `handler → service → repository`. Handler hanya parsing request, memanggil service, menulis response.
- Query SQL ditulis di `db/queries/*.sql` dan di-generate dengan `sqlc`. **Dilarang** menyusun SQL dengan string concatenation atau `fmt.Sprintf`.
- Semua error dibungkus dan dikembalikan dalam format error seragam (lihat `architecture.md` bagian 4). Jangan bocorkan error internal ke klien.
- Validasi semua input di backend.
- Setiap endpoint memeriksa autentikasi dan otorisasi sesuai tabel di `architecture.md`.
- Booking harus aman dari double booking: andalkan unique partial index + tangani error constraint sebagai `409`.
- Gunakan `context.Context` dan timeout pada operasi database.

## 6. Aturan Keamanan (Wajib)

- Auth: **session + cookie `HttpOnly`**, **bukan JWT**. Jangan menyimpan token di `localStorage` atau `sessionStorage`.
- Token session disimpan sebagai hash di database. Password di-hash dengan `argon2id` atau `bcrypt`.
- Request pengubah data wajib melewati pemeriksaan CSRF.
- Rate limit pada login dan register.
- Pasien hanya boleh mengakses data miliknya. Selalu cek kepemilikan di backend.
- Jangan pernah commit secret. Pastikan `.env` ada di `.gitignore`, dan sediakan `.env.example`.
- Jangan log password, token, atau data pasien yang sensitif.
- QR hanya berisi kode booking.
- Jika menemukan potensi celah keamanan, **laporkan** dan jelaskan, jangan diam-diam diabaikan.

## 7. Aturan Frontend (Next.js)

- Gunakan App Router, TypeScript, Tailwind.
- Warna, font, spasi, dan komponen **hanya** dari `design_system.md` (primary putih, secondary biru). Jangan menulis hex langsung di komponen; pakai token Tailwind.
- Tampilan mobile-first dan responsif.
- Semua pemanggilan API lewat satu modul di `src/lib/` (api client) agar penanganan error dan CSRF terpusat.
- Tampilkan state loading, error, dan kosong pada setiap halaman data.
- Perlindungan halaman di frontend hanyalah kenyamanan; keamanan sebenarnya ada di backend.

## 8. Alur Kerja Per Tugas

1. Baca bagian terkait di PRD, architecture, dan design_system.
2. Nyatakan rencana singkat dan file yang akan disentuh. **Tunggu persetujuan** jika perubahan lebih dari 3 file atau menyentuh skema DB/keamanan.
3. Kerjakan secara bertahap.
4. Jalankan build/lint/test yang tersedia dan laporkan hasilnya jujur (termasuk jika gagal).
5. Ringkas hasil: apa yang selesai, cara mengujinya, dan hal yang belum selesai.
6. Usulkan pesan commit yang jelas (contoh: `feat(backend): add login endpoint with session`). Jangan melakukan `git push` atau `git commit` tanpa diminta.

## 9. Definisi Selesai (Definition of Done)

Sebuah tugas dianggap selesai jika:
- [ ] Sesuai PRD dan aturan bisnis.
- [ ] Mengikuti struktur dan aturan keamanan di `architecture.md`.
- [ ] Tampilan sesuai `design_system.md` (untuk tugas frontend).
- [ ] Build dan lint lolos.
- [ ] Ada cara pengujian yang dijelaskan dan sudah dicoba.
- [ ] Tidak ada secret atau debug code tertinggal.
- [ ] Pemilik project paham apa yang dikerjakan.

## 10. Yang Harus Ditanyakan, Bukan Diputuskan Sendiri

- Menambah library atau mengganti teknologi.
- Mengubah skema database atau kontrak API.
- Mengubah aturan bisnis atau alur di PRD.
- Menjalankan perintah yang bersifat destruktif.
- Apa pun yang menyentuh data nyata atau kredensial.

## 11. Gaya Komunikasi

- Gunakan **bahasa Indonesia** yang sederhana untuk penjelasan; istilah teknis boleh bahasa Inggris.
- Singkat dan jelas. Jangan mengulang isi file planning.
- Jujur: jika tidak yakin atau ada yang gagal, katakan apa adanya.
