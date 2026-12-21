# API CONTRACTS — TEACHING OS

Turunan ARCHITECTURE.md bagian 4, dilengkapi agar tidak ada yang perlu ditebak agent.
Setiap perubahan API WAJIB memperbarui file ini (Technical Governance).

## Konvensi

- JSON, kecuali unduhan file.
- Sukses: `{ "success": true, "data": ... }`
- Gagal: `{ "success": false, "error": { "code": "<KODE>", "message": "<teks untuk pengguna>", "details"?: ... } }`
- Kode error baku: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404; juga untuk data milik
  pengguna lain, agar keberadaannya tidak bocor), `VALIDATION_ERROR` (400, `details` = hasil Zod),
  `CONFLICT` (409), `RATE_LIMITED` (429), `AI_UNAVAILABLE` (503), `AI_INVALID_OUTPUT` (502), `INTERNAL` (500).
- Setiap handler, urutannya: (1) ambil sesi Supabase, (2) validasi input dengan Zod, (3) cek kepemilikan
  di server, (4) jalankan logika lewat service, (5) kembalikan respons. Pesan error tidak membocorkan detail internal.
- Daftar yang bisa tumbuh panjang (`projects`, `ai-generations`, `audits`, `versions`) mendukung `?limit` (default 20, maks 100) dan `?cursor`. Daftar anak berurutan dalam satu proyek/modul (`objectives`, `activities`, `assessment_items`) dikembalikan terurut berdasarkan `sequence_number`.
- Semua tanggal ISO 8601 UTC.
- Server Actions boleh dipakai untuk form internal, tetapi logikanya tetap di `services/` dan kontraknya sama.

## 4.0 Profile
- `GET /api/profile` — ambil profil dan identitas sekolah pengguna yang sedang login.
- `PATCH /api/profile` — perbarui `full_name`, `institution`, `subject`, `school_name`, `school_address`, `teacher_nip`, `principal_name`.
- `GET/POST/DELETE /api/profile/logo` — ambil signed URL, unggah (multipart `file`, PNG/JPEG/WebP maks 2 MB ke bucket private `school-assets`), atau hapus logo sekolah.

## 4.1 Project
- `POST /api/projects` — body: `name`, `education_level`, `phase`, `grade`, `subject`, `topic`,
  `allocation_minutes`, opsional `description`, `learner_characteristics`, `learning_model`, `facilities`,
  `curriculum_version_id`. → `{ id, name }`
- `GET /api/projects` — proyek milik pengguna (tanpa yang soft-deleted).
- `GET /api/projects/[id]`
- `PATCH /api/projects/[id]` — field parsial.
- `DELETE /api/projects/[id]` — soft delete. Wajib konfirmasi eksplisit via body `{ "confirm": true }` (atau fallback `?confirm=true` bila klien/proxy membuang body pada `DELETE`). Mengembalikan jumlah dependensi (modul, TP) yang ikut tersembunyi.

## 4.2 Curriculum
- `GET /api/curriculum/versions` — resmi + milik pengguna.
- `POST /api/curriculum/versions` — buat versi kurikulum milik pengguna (name, version, effective_year, source_name, source_url).
- `POST /api/curriculum/versions/[id]/outcomes` · `GET` · `PATCH /api/outcomes/[id]` · `DELETE /api/outcomes/[id]` (CP).
- `GET/POST /api/curriculum/versions/[id]/references` · `PATCH/DELETE /api/curriculum/references/[id]` (referensi sumber dan halaman; data resmi `created_by is null` bersifat read-only).
- `POST /api/projects/[id]/objectives` — body: `code`, `description`, `learning_outcome_id`. → TP
- `GET /api/projects/[id]/objectives` — urut `sequence_number`.
- `PATCH /api/objectives/[id]` — jika `approval_status = approved`, perubahan `description` hanya lewat permintaan pengguna eksplisit (bukan AI).
- `DELETE /api/objectives/[id]` — gagal `CONFLICT` jika masih dipakai aktivitas/soal, kecuali `?force=true` dari pengguna.
- `PUT /api/projects/[id]/objectives/order` — body: array id berurutan.
- ATP: `POST/GET /api/projects/[id]/pathways`, `PUT /api/pathways/[id]/items`.

## 4.3 Module
- `POST /api/projects/[id]/modules` — body: `title`. Membuat modul + section kosong untuk tiap `section_type`.
- `GET /api/projects/[id]/modules`
- `GET /api/modules/[id]` — modul + semua section.
- `PATCH /api/modules/[id]`
- `POST /api/modules/[id]/duplicate`
- `POST /api/modules/[id]/versions` — snapshot. `GET /api/modules/[id]/versions`.
- `POST /api/modules/[id]/sections` — hanya untuk section kustom bila nanti dibutuhkan; section standar sudah dibuat otomatis.
- `PATCH /api/sections/[id]` — body: `content` (divalidasi sesuai `section_type`), `status`. Mendukung `If-Match: <updated_at>`; jika tidak cocok → `CONFLICT` (mencegah autosave dua tab saling menimpa).

## 4.4 AI
- `POST /api/ai/generate-module`
  - Input: `project_id`, `module_id`, `generation_type` (`module_section` | `assessment_items` | `activities`),
    `section_type`?, `context` (opsional, tambahan dari pengguna).
  - Server membangun konteks dari database (bukan dari klien) agar tidak bisa dipalsukan.
  - Output: `{ generation_id, content, validation_status, approval_status: "pending" }`
  - **Tidak menulis ke section/dokumen final.**
- `POST /api/ai/generations/[id]/approve` — body: opsional `edited_content` dan `target_assessment_id` (wajib untuk `generation_type = assessment_items`; server memverifikasi asesmen target berasal dari `project_id`/`module_id` yang sama dengan generasi AI). Baru di sini konten diterapkan ke target sesuai `generation_type` (`module_sections` untuk `module_section`, `assessment_items` berstatus `draft` untuk `assessment_items`, `activities` untuk `activities`). Jika target berupa `module_section` yang sudah `approved`, buat `module_versions` snapshot dulu.
- `POST /api/ai/generations/[id]/reject`
- `GET /api/projects/[id]/ai-generations` — riwayat.

## 4.5 Audit
- `POST /api/modules/[id]/audit` → `{ audit_id, status, summary, findings: [...] }`
- `GET /api/modules/[id]/audits`
- `PATCH /api/audits/[id]/findings/[index]` — ubah `status` temuan (resolved/dismissed).

## 4.6 Activities & Assessments (Phase 6–7)
- `GET/POST /api/modules/[id]/activities` · `PATCH/DELETE /api/activities/[id]` · `PUT /api/modules/[id]/activities/order` · `PUT /api/activities/[id]/objectives`
- `GET/POST /api/modules/[id]/assessments` · `PATCH/DELETE /api/assessments/[id]`
- `POST /api/assessments/[id]/items` · `PATCH/DELETE /api/items/[id]` · `PUT /api/items/[id]/objectives`
- `PUT /api/assessments/[id]/rubric`

## 4.7 Document
- `POST /api/modules/[id]/export` — body: `{ "format": "docx" | "pdf" }` → `{ export_id, status, download_url }`
  (signed URL berumur pendek; dibuat ulang lewat `GET /api/exports/[id]/download`).
- `GET /api/modules/[id]/exports` — riwayat ekspor modul (`?limit`, default 20, maks 100).
- `GET /api/modules/[id]/preview` — data untuk pratinjau (struktur dokumen netral `TeachingModuleDocument`).
