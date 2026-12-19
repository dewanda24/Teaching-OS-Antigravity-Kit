# Teaching OS

**The Operating System for Informatics Teachers** — platform SaaS terpadu bagi Guru Informatika SMA/SMK untuk menghubungkan seluruh alur penyusunan perangkat pembelajaran: referensi kurikulum (CP/TP/ATP), modul ajar, aktivitas pembelajaran, asesmen, audit kualitas pedagogis, hingga ekspor dokumen DOCX dan PDF.

## Tech Stack (Terkunci)

- **Framework:** Next.js App Router, React, TypeScript (`strict: true`)
- **UI & Styling:** Tailwind CSS v4, shadcn/ui, Lucide, font Inter
- **Backend & Database:** Supabase (PostgreSQL + Auth + Storage) dengan **Supabase JS** (RLS aktif di semua tabel pengguna; tanpa Prisma/Drizzle)
- **Validasi & Form:** Zod, React Hook Form
- **Editor:** TipTap
- **Deployment:** Vercel

## Prasyarat & Setup Lokal

1. Pastikan **Node.js** (LTS / 20+) dan **npm** terpasang.
2. Instal dependensi:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env.local` dan lengkapi variabel yang dibutuhkan (jangan pernah commit `.env.local` atau memaparkan secret dengan awalan `NEXT_PUBLIC_`).
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

## Perintah Utama

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server development Next.js |
| `npm run build` | Membangun production build Next.js |
| `npm run start` | Menjalankan hasil production build |
| `npm run lint` | Menjalankan ESLint |
| `npm run typecheck` | Memeriksa tipe TypeScript (`tsc --noEmit`) |
| `npm run test` | Menjalankan suite pengujian |

## Dokumentasi & Sumber Kebenaran

- [docs/PRD.md](docs/PRD.md) — Product Requirements Document
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Blueprint teknis & keputusan terkunci (`D1`–`D16`)
- [docs/DATABASE.md](docs/DATABASE.md) — Schema rinci, pola RLS, dan urutan migration
- [docs/API-CONTRACTS.md](docs/API-CONTRACTS.md) — Kontrak endpoint, kode error, dan aturan handler
- [docs/AI-GUIDELINES.md](docs/AI-GUIDELINES.md) — Abstraksi provider AI, pipeline, validator pedagogis, dan privasi
- [docs/curriculum/INFORMATIKA-CP.md](docs/curriculum/INFORMATIKA-CP.md) — Catatan sumber CP resmi (`data/curriculum/informatika-cp.json`)
- [docs/PROGRESS.md](docs/PROGRESS.md) — Daftar task dan status progres per phase
- [docs/DEVELOPMENT-LOG.md](docs/DEVELOPMENT-LOG.md) — Catatan kronologis pengembangan

## Aturan Alur Kerja

- Aturan proyek aktif: `.agent/rules/teaching-os.md` (workflow di `.agent/workflows/start-task.md` dan `.agent/workflows/finish-task.md`).
- Branching: `main`, `develop`, dan `feature/<id-task>-<nama-singkat>`.
- Kerjakan berurutan mengikuti 10 Phase di `docs/ARCHITECTURE.md` bagian 9. Jangan melompati phase atau mengarang data kurikulum resmi.
