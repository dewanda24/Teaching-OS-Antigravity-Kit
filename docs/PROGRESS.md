# PROGRESS — TEACHING OS

Agent WAJIB membaca file ini di awal setiap sesi dan memperbaruinya di akhir setiap task.
Hanya SATU task yang boleh berstatus `IN PROGRESS` dalam satu waktu.

Status: `TODO` · `IN PROGRESS` · `REVIEW` · `DONE` · `BLOCKED`

**Task aktif saat ini:** P4-T1 *(catatan: P3-T10 tetap BLOCKED menunggu TODO_PEMILIK di informatika-cp.json)*

Urutan phase mengikuti docs/ARCHITECTURE.md bagian 9. Jangan melompati phase.
Task di bawah adalah usulan pemecahan; pemilik proyek boleh mengubahnya.

---

## Phase 1 — Project Setup
- [x] **P1-T1** `DONE` Inisialisasi Next.js (App Router, TypeScript, Tailwind), `src/` directory, ESLint
- [x] **P1-T2** `DONE` Pasang shadcn/ui, font Inter, token warna dari PRD 13.2 (Primary #4338CA dst.)
- [x] **P1-T3** `DONE` `.env.example`, `.gitignore`, README dasar, script `lint`, `typecheck`, `test`
- [x] **P1-T4** `DONE` Setup test runner (mis. Vitest) dengan satu test contoh
- [x] **P1-T5** `DONE` Hubungkan remote GitHub dan push branch `main` & `develop`

## Phase 2 — Foundation
- [x] **P2-T1** `DONE` Buat project Supabase, pasang Supabase JS, klien server dan browser (tanpa service role di browser)
- [x] **P2-T2** `DONE` Migration helper (`set_updated_at`, fungsi `owns_*`) + `profiles` (termasuk identitas sekolah) + RLS + trigger buat profil saat register
- [x] **P2-T3** `DONE` Halaman register, login, logout, password recovery (Supabase Auth, Zod, React Hook Form)
- [x] **P2-T4** `DONE` Middleware/proteksi route dashboard dan session handling
- [x] **P2-T5** `DONE` Layout dashboard + navigasi (modul belum tersedia disembunyikan / "segera hadir")
- [x] **P2-T6** `DONE` Halaman profil pengguna
- [x] **P2-T7** `DONE` Migration `projects` (kolom lengkap sesuai DATABASE.md, soft delete) + RLS
- [x] **P2-T8** `DONE` API + UI project: create, list, detail, update
- [x] **P2-T9** `DONE` Delete project dengan konfirmasi dan cek dependensi
- [x] **P2-T10** `DONE` Test: auth, project CRUD, ownership isolation (user A tidak bisa akses data user B)

## Phase 3 — Curriculum Hub
- [x] **P3-T1** `DONE` Migration `curriculum_versions`, `learning_outcomes` + RLS
- [x] **P3-T2** `DONE` Migration `learning_objectives` + RLS
- [x] **P3-T3** `DONE` UI pilih jenjang, fase, kelas, mapel di proyek
- [x] **P3-T4** `DONE` CRUD CP (input manual pengguna, dengan sumber dan versi)
- [x] **P3-T5** `DONE` CRUD TP + relasi ke CP + urutan
- [x] **P3-T6** `DONE` API `/api/projects/[id]/objectives`, `/api/objectives/[id]`
- [x] **P3-T7** `DONE` Migration `curriculum_references` + CRUD referensi (sumber dan halaman)
- [ ] **P3-T10** `BLOCKED` Muat CP resmi dari `data/curriculum/informatika-cp.json` ke database (`curriculum_versions.created_by = null`, hanya entri `in_mvp_scope: true`). Skrip seed deterministik dan idempoten; jangan mengubah teks. **Menunggu pemilik mengisi `TODO_PEMILIK` (nomor/judul regulasi, versi, tahun, URL) dan memeriksa catatan di `docs/curriculum/INFORMATIKA-CP.md`.**
- [x] **P3-T8** `DONE` Migration `learning_pathways` + `learning_pathway_items`, UI urutan TP (ATP)
- [x] **P3-T9** `DONE` Test CP/TP/ATP CRUD dan isolasi kepemilikan (termasuk: data resmi `created_by is null` tidak bisa diubah dari aplikasi)

## Phase 4 — Module Builder
- [ ] **P4-T1** `TODO` Migration `modules`, `module_sections`, `module_versions` + RLS
- [ ] **P4-T2** `TODO` Schema Zod untuk 12 `section_type` (format tiptap vs structured, lihat DATABASE.md)
- [ ] **P4-T3** `TODO` Buat modul (section standar dibuat otomatis) + daftar modul per proyek
- [ ] **P4-T4** `TODO` Layout Module Builder 3 panel (kiri navigasi, tengah editor, kanan placeholder AI)
- [ ] **P4-T5** `TODO` Editor TipTap per section, simpan manual
- [ ] **P4-T6** `TODO` Autosave + indikator status simpan + deteksi konflik (`If-Match`)
- [ ] **P4-T7** `TODO` Duplikasi modul, "Simpan versi" (snapshot ke `module_versions`), lihat riwayat versi
- [ ] **P4-T8** `TODO` Test pembuatan modul dan update section

## Phase 5 — AI Integration
Prasyarat: Phase 1–4 DONE. Baca docs/AI-GUIDELINES.md. Konfirmasi provider ke pemilik (default usulan: Anthropic, ARCHITECTURE D6).
- [ ] **P5-T1** `TODO` Interface `AIProvider` + satu implementasi provider (env `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`)
- [ ] **P5-T2** `TODO` Migration `ai_generations` + `ai_usage_daily` + RLS; rate limit harian
- [ ] **P5-T3** `TODO` Prompt builder + prompt version
- [ ] **P5-T4** `TODO` Schema output Zod + validator
- [ ] **P5-T5** `TODO` `POST /api/ai/generate-module` (auth, ownership, rate limit, hasil = draft)
- [ ] **P5-T6** `TODO` UI generate per section, preview draft, approve / edit / reject
- [ ] **P5-T7** `TODO` Regenerate satu section, riwayat generasi
- [ ] **P5-T8** `TODO` Penanganan gagal/timeout, test validasi output AI
- [ ] **P5-T9** `TODO` Validator pedagogis (AI-GUIDELINES §5) + fixture golden case "Variabel" di `tests/fixtures/`

## Phase 6 — Learning Designer
- [ ] **P6-T1** `TODO` Migration `activities`, `activity_objectives` + RLS
- [ ] **P6-T2** `TODO` CRUD aktivitas + urutan (drag atau tombol naik/turun)
- [ ] **P6-T3** `TODO` Durasi + hitung total vs alokasi waktu proyek
- [ ] **P6-T4** `TODO` Mapping aktivitas ↔ TP
- [ ] **P6-T5** `TODO` Test activity mapping dan perhitungan durasi

## Phase 7 — Assessment Lab
- [ ] **P7-T1** `TODO` Migration `assessments`, `assessment_items`, `assessment_objectives`, `rubrics` + RLS
- [ ] **P7-T2** `TODO` CRUD asesmen + butir soal (pilihan ganda, uraian dulu)
- [ ] **P7-T3** `TODO` Kunci jawaban, pembahasan, skor
- [ ] **P7-T4** `TODO` Rubrik
- [ ] **P7-T5** `TODO` Mapping soal ↔ TP
- [ ] **P7-T6** `TODO` Generate soal dengan AI (memakai pipeline Phase 5)
- [ ] **P7-T7** `TODO` Test assessment mapping

## Phase 8 — Module Auditor
- [ ] **P8-T1** `TODO` Migration `audits` + RLS
- [ ] **P8-T2** `TODO` Rule engine + RULE-001 s/d RULE-007 (satu rule satu test)
- [ ] **P8-T3** `TODO` `POST /api/modules/[id]/audit`
- [ ] **P8-T4** `TODO` UI temuan: severity, penjelasan, rekomendasi, tombol ke bagian terkait
- [ ] **P8-T5** `TODO` Status penyelesaian temuan

## Phase 9 — Document Engine
- [ ] **P9-T1** `TODO` Migration `document_exports` + Supabase Storage + RLS storage
- [ ] **P9-T2** `TODO` Struktur dokumen dari data modul (terpisah dari template dan rendering)
- [ ] **P9-T3** `TODO` Ekspor DOCX (heading, tabel, header/footer, nomor halaman, margin)
- [ ] **P9-T4** `TODO` Identitas sekolah di dokumen
- [ ] **P9-T5** `TODO` Ekspor PDF
- [ ] **P9-T6** `TODO` Pratinjau dokumen
- [ ] **P9-T7** `TODO` Test ekspor DOCX/PDF + penanganan gagal

## Phase 10 — Testing & Deployment
- [ ] **P10-T1** `TODO` Test end-to-end kasus "Variabel Informatika" (PRD bagian 18)
- [ ] **P10-T2** `TODO` Security review (RLS semua tabel, secret, rate limit)
- [ ] **P10-T3** `TODO` UI refinement, accessibility, responsif
- [ ] **P10-T4** `TODO` Dokumentasi: README, DATABASE.md, API-CONTRACTS.md, AI-GUIDELINES.md
- [ ] **P10-T5** `TODO` Deploy ke Vercel + env produksi

---

## Catatan keputusan terbuka
(Agent menulis pertanyaan yang butuh keputusan pemilik di sini, bukan menebak.)

- —
