# TEACHING OS — Project Rules (selalu aktif)

## Sumber kebenaran
- Sebelum task apa pun, baca: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`.
- Baca juga dokumen rinci yang relevan: `docs/DATABASE.md` (task yang menyentuh tabel/migration),
  `docs/API-CONTRACTS.md` (task API), `docs/AI-GUIDELINES.md` (task AI). Dokumen rinci menang atas ringkasan.
- Task aktif ditentukan oleh `docs/PROGRESS.md`. Jangan memilih task sendiri di luar daftar itu.
- Jika spesifikasi bertentangan, ambigu, atau tidak ada: **BERHENTI dan tanya saya.** Jangan menebak.
- Bagian "Keputusan yang dikunci" di ARCHITECTURE.md bersifat final.

## Tech stack (TERKUNCI)
Next.js App Router, TypeScript, React, Tailwind CSS, shadcn/ui, Lucide, Supabase (PostgreSQL + Auth + Storage),
**Supabase JS sebagai database client (DILARANG memakai Prisma atau Drizzle)**, Zod, React Hook Form, TipTap,
Vercel. Dilarang mengganti teknologi atau menambah dependensi besar tanpa persetujuan saya. Untuk
dependensi kecil, sebutkan alasannya di Implementation Plan.

## Cara kerja
1. Kerjakan HANYA satu task per sesi, sesuai ID di PROGRESS.md.
2. Ikuti urutan phase di ARCHITECTURE.md bagian 9. Jangan menyentuh phase berikutnya. Phase 5 (AI)
   tidak boleh dimulai sebelum Phase 1–4 berstatus DONE.
3. Untuk setiap task: tulis Implementation Plan dulu (file yang dibuat/diubah, perubahan database,
   risiko, test), lalu **tunggu persetujuan saya** sebelum menulis kode.
4. Dilarang menghapus atau menulis ulang fitur yang sudah berjalan tanpa izin saya.
5. Jika diminta memperbaiki satu hal, perbaiki hanya itu. Jangan refactor, redesign, atau merapikan
   file lain.
6. Jangan membuat folder atau modul kosong untuk fitur yang belum dikerjakan.
7. Jangan membuat data dummy sebagai data resmi. Jangan membuat atau mengarang CP/TP kurikulum.
   CP resmi hanya dari `data/curriculum/*.json` (disalin persis, tidak diubah). Field bernilai
   `TODO_PEMILIK` harus diisi pemilik; jangan ditebak. Data contoh untuk test harus jelas berlabel "contoh/test".
8. Jangan membuat fitur "Advanced Modules" (LKPD Studio, Media Studio, Teaching Simulator, kolaborasi,
   LMS, mobile app). Itu di luar MVP.

## Database
- Setiap perubahan schema WAJIB lewat file migration di `supabase/migrations/` dan persetujuan saya.
  Jangan mengubah schema lewat dashboard atau cara lain.
- Semua tabel data pengguna: UUID, foreign key, `created_at`/`updated_at`, **RLS aktif** dengan policy kepemilikan.
- Perubahan yang menyentuh beberapa tabel memakai transaksi.
- Jangan mengandalkan filter frontend sebagai keamanan.

## Keamanan
- Setiap API route: autentikasi + cek kepemilikan + validasi Zod di server.
- API key dan service role key hanya di server. Jangan pernah `NEXT_PUBLIC_` untuk secret.
- Jangan membaca, mencetak, atau meng-commit `.env` / `.env.local`. Gunakan `.env.example`.
- Jangan mencatat password atau secret di log.

## Aturan AI (untuk fitur yang dibangun)
- Hasil AI selalu berstatus **draft** sampai guru menyetujui. Tidak boleh menimpa konten final.
- Output AI harus terstruktur dan lolos validasi schema Zod sebelum disimpan.
- Panggilan AI hanya dari server, lewat interface `AIProvider`.
- AI tidak boleh mengarang referensi atau dokumen kurikulum resmi.

## UI
- Gunakan token warna dan gaya di PRD bagian 13. Jangan mengubah desain global saat mengerjakan satu fitur.
- Setiap fitur punya state: kosong, loading, success, error. Pesan error menjelaskan tindakan yang bisa dilakukan.
- Menu modul yang belum ada disembunyikan atau diberi label "segera hadir", bukan tombol mati.

## Perintah terminal
- Boleh: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `git status`, `git diff`, `git add`, `git commit`.
- Minta izin dulu untuk: install dependensi, menjalankan migration, `git push`, `git merge`.
- DILARANG: `rm -rf`, `git push --force`, `git reset --hard`, perintah yang menyentuh database produksi.

## Definition of Done
Fitur selesai hanya jika: kebutuhan terpenuhi, UI berjalan, data tersimpan, validasi berjalan,
error handling ada, keamanan diperiksa, test dasar lolos, tidak merusak fitur lain, dokumentasi
(PROGRESS.md dan DEVELOPMENT-LOG.md) diperbarui.

## Di akhir setiap task, laporkan
1. File yang dibuat/diubah. 2. Yang belum selesai. 3. Keputusan yang perlu saya ambil.
4. Hasil lint/typecheck/test. Jangan menyatakan "selesai" jika ada yang gagal.
