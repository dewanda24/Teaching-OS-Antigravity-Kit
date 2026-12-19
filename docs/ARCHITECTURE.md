# TEACHING OS — Technical Development Blueprint (ARCHITECTURE)

Version 1.0 · Basis: PRD v1.0 · Model: Solo Developer · Arsitektur: Modular Monolith · Target: MVP 0.1

---

## 0. KEPUTUSAN YANG DIKUNCI (tambahan dari pemilik proyek)

Bagian ini mengesampingkan ambiguitas di PRD/Blueprint. Jangan diubah tanpa persetujuan pemilik.

| # | Keputusan | Alasan |
|---|---|---|
| D1 | **Database client: Supabase JS + SQL migration.** BUKAN Prisma, BUKAN Drizzle. | PRD 11.2 menyebut "Prisma atau Drizzle", Blueprint 1.1 menyebut Supabase JS. Blueprint yang menang. Supabase JS menjaga RLS tetap aktif untuk user yang login. |
| D2 | **Urutan implementasi mengikuti 10 phase di bagian 9 dokumen ini.** Roadmap 7 fase di PRD hanya peta waktu. | Blueprint dinyatakan "wajib". |
| D3 | **ATP** dibuat di Phase 3 sebagai `learning_pathways` + `learning_pathway_items` (urutan TP). Spesifikasi di DATABASE.md. | PRD menyebut ATP; Blueprint tidak punya tabelnya. |
| D4 | **`curriculum_references`** dibuat di Phase 3 sebagai tabel terpisah (sumber/rujukan yang bisa dikutip). Spesifikasi di DATABASE.md. | PRD 12.1 memuatnya; AI-GUIDELINES melarang referensi yang tidak berasal dari tabel ini. |
| D5 | **Agent tidak boleh mengarang data kurikulum.** Satu-satunya sumber CP resmi adalah berkas di `data/curriculum/` yang diberikan pemilik (saat ini `informatika-cp.json`, Fase D–F). Agent hanya boleh memuatnya, tidak mengubah teksnya, dan tidak menambah dari ingatan. Catatan dan hal yang perlu diverifikasi ada di `docs/curriculum/INFORMATIKA-CP.md`. | PRD prinsip 6 dan 10.2. |
| D6 | **Provider LLM:** kode hanya bergantung pada interface `AIProvider`, satu implementasi dipilih lewat env. Default usulan: Anthropic (Claude). Pemilik dapat menggantinya; hanya `services/ai/providers/` yang berubah. Detail di AI-GUIDELINES.md. | Blueprint hanya menulis "LLM API". |
| D7 | **Riwayat versi modul** memakai tabel `module_versions` (snapshot jsonb), bukan hanya kolom `version_number`. | FR-020 menuntut riwayat versi; Blueprint tidak punya tabelnya. |
| D8 | **Kepemilikan CP buatan pengguna:** `curriculum_versions.created_by` (null = data resmi, read-only dari aplikasi; terisi = milik pengguna itu). | Blueprint tidak menyebut pemilik; tanpa ini RLS tidak bisa benar. |
| D9 | **Field input proyek tambahan:** `learner_characteristics`, `learning_model`, `facilities`, `curriculum_version_id` pada `projects`. | PRD §5.C mewajibkan input ini; Blueprint tidak punya kolomnya. |
| D10 | **Identitas sekolah** disimpan di `profiles` (school_name, school_address, school_logo_path, dst.). | PRD §5.G (identitas sekolah di dokumen); Blueprint hanya punya `institution`. |
| D11 | **Model pembelajaran** disimpan sebagai `text` (daftar saran di UI: PBL, PjBL, Discovery, Inquiry, Cooperative, Direct Instruction), bukan enum, agar "model lain dapat ditambahkan". | PRD §5.D. |
| D12 | **Soft delete hanya** `projects` dan `modules`; tabel anak hard delete via cascade. Hapus proyek wajib konfirmasi dan menampilkan jumlah dependensi. | PRD §12.2 "soft delete bila dibutuhkan"; FR-006. |
| D13 | **Section modul ada 12 jenis** (11 Blueprint + `profile_dimensions` dari PRD §5.C). Section standar dibuat otomatis saat modul dibuat. | PRD output modul memuat "profil/dimensi relevan". |
| D14 | **Konflik autosave:** `PATCH /api/sections/[id]` memakai `If-Match: <updated_at>`; ketidakcocokan → `CONFLICT`. | Mencegah dua tab saling menimpa (PRD §14.3). |
| D15 | **Rate limit AI** memakai tabel `ai_usage_daily` dan env `AI_DAILY_REQUEST_LIMIT`; angka batas diputuskan pemilik setelah melihat biaya nyata. | Blueprint §8.3 mewajibkan rate limiting tanpa menyebut mekanisme. |
| D16 | **Dokumen turunan** DATABASE.md, API-CONTRACTS.md, AI-GUIDELINES.md adalah spesifikasi rinci. Bila bertentangan dengan bagian 3–5 dokumen ini, dokumen rinci yang menang (mereka sudah memuat D3–D15). | Blueprint §2 menyebut ketiganya tetapi tidak menuliskannya. |

---

## 1. Technical Decisions

### 1.1 Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Components | shadcn/ui |
| Icons | Lucide |
| Database | PostgreSQL |
| Backend platform | Supabase |
| Authentication | Supabase Auth |
| Database client | Supabase JS (lihat D1) |
| Validation | Zod |
| Forms | React Hook Form |
| Rich text | TipTap |
| AI | LLM API (via abstraksi provider) |
| Document export | DOCX library |
| PDF export | PDF generation / document conversion |
| Version control | Git + GitHub |
| Deployment | Vercel |

Gunakan versi stabil yang kompatibel saat proyek dibuat. Jangan mengunci dependensi pada versi lama
hanya karena mengikuti tutorial.

### 1.2 Architectural Principles

1. Satu aplikasi Next.js.
2. Satu database PostgreSQL.
3. Modul punya batas tanggung jawab yang jelas.
4. Business logic dipisahkan dari UI.
5. AI dipanggil melalui server.
6. Semua data pengguna dilindungi RLS.
7. Validasi dilakukan di server.
8. Database migration disimpan di repository.
9. Fitur baru tidak boleh merusak fitur yang sudah berjalan.

### 1.3 Architecture Overview

```
USER
 └─ NEXT.JS APPLICATION
     ├─ Presentation Layer: Dashboard, Curriculum Hub, Module Builder,
     │   Learning Designer, Assessment Lab, Module Auditor
     ├─ Application Layer: Project, Curriculum, Module, Assessment, Audit services
     └─ Infrastructure Layer: Supabase, AI Provider, Document Generator
```

## 2. Final Project Structure (titik awal, BUKAN untuk dibuat sekaligus)

```
teaching-os/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/ login/ register/
│   │   └── (dashboard)/ dashboard/ projects/ curriculum/ modules/
│   │                    assessments/ settings/
│   │   └── api/ projects/ modules/ ai/
│   ├── components/ ui/ layout/ shared/
│   ├── modules/ foundation/ curriculum-hub/ module-builder/ learning-designer/
│   │            assessment-lab/ module-auditor/ document-engine/
│   ├── services/ ai/ supabase/ document/
│   ├── lib/ utils/ constants/
│   ├── schemas/  types/  hooks/
├── supabase/ migrations/  seed.sql
├── docs/ PRD.md ARCHITECTURE.md DATABASE.md API-CONTRACTS.md AI-GUIDELINES.md DEVELOPMENT-LOG.md PROGRESS.md
├── tests/
├── .env.example  .gitignore  README.md  package.json
```

Setiap folder modul sebaiknya memiliki: `components/`, `actions/` atau `services/`, `schemas/`, `types/`,
`hooks/` jika diperlukan.

**Jangan membuat semua folder kosong sekaligus. Tambahkan struktur saat modul mulai dikerjakan.**

## 3. Database Design

Prinsip: satu proyek pembelajaran menjadi sumber data bersama bagi modul ajar, aktivitas, asesmen,
audit, dan dokumen.

### 3.1 Entities

**A. User Management** — `profiles`: id (= auth.users.id), full_name, institution, subject, avatar_url, created_at, updated_at.

**B. Project Management** — `projects`: id, user_id, name, description, education_level, phase, grade,
subject, topic, allocation_minutes, status, created_at, updated_at. (Satu proyek dimiliki satu pengguna pada MVP.)

**C. Curriculum Management**
- `curriculum_versions`: id, name, version, effective_year, source_name, source_url, created_at.
- `learning_outcomes` (CP): id, curriculum_version_id, subject, phase, description, source_reference, created_at.
- `learning_objectives` (TP): id, project_id, learning_outcome_id, code, description, sequence_number, created_at, updated_at. (Satu CP punya banyak TP.)

**D. Module Builder**
- `modules`: id, project_id, title, status, version_number, created_at, updated_at.
- `module_sections`: id, module_id, section_type, title, content, sequence_number, status, created_at, updated_at.
- Contoh `section_type`: general_information, initial_competence, learning_objectives,
  meaningful_understanding, trigger_questions, learning_material, learning_activities, assessment,
  enrichment, reflection, references.
- Konten terstruktur boleh JSONB, tetapi tetapkan schema validasi yang jelas.

**E. Learning Designer**
- `activities`: id, project_id, module_id, title, description, activity_type, stage, duration_minutes, sequence_number, created_at, updated_at.
- `activity_objectives`: id, activity_id, learning_objective_id (relasi many-to-many aktivitas ↔ TP).

**F. Assessment Lab**
- `assessments`: id, project_id, module_id, title, assessment_type, description, created_at, updated_at.
- `assessment_items`: id, assessment_id, question_type, question, answer_key, explanation, score, sequence_number.
- `assessment_objectives`: id, assessment_item_id, learning_objective_id.
- `rubrics`: id, assessment_id, title, criteria, created_at, updated_at.

**G. Module Auditor** — `audits`: id, project_id, module_id, audit_type, status, summary, findings, created_at.
Findings menyimpan: kategori masalah, tingkat prioritas, deskripsi, rekomendasi, referensi komponen
yang diperiksa, status penyelesaian.

**H. AI Generation** — `ai_generations`: id, user_id, project_id, module_id, generation_type, provider,
model, input_data, output_data, validation_status, approval_status, created_at.
Simpan hasil generasi dan status persetujuan **terpisah dari konten final**.

**I. Document Engine** — `document_exports`: id, project_id, module_id, format, storage_path, status, created_at.
Jangan menyimpan API key atau informasi rahasia di tabel ini.

### 3.2 Entity Relationships

```
profiles
 └─ projects
     ├─ learning_objectives ── learning_outcomes
     └─ modules
         ├─ module_sections
         ├─ activities ── activity_objectives
         ├─ assessments ── assessment_items ── assessment_objectives
         │              └─ rubrics
         ├─ audits
         └─ document_exports
 └─ ai_generations
```

### 3.3 Database Rules

1. Semua tabel milik pengguna punya mekanisme kepemilikan yang jelas.
2. Terapkan RLS pada data pengguna.
3. Setiap query dibatasi berdasarkan user yang terautentikasi.
4. Jangan mengandalkan filter frontend sebagai keamanan.
5. Gunakan foreign key.
6. Gunakan migration untuk setiap perubahan schema.
7. Gunakan timestamp untuk pencatatan perubahan.
8. Gunakan transaksi untuk perubahan yang melibatkan beberapa tabel.

## 4. API Contracts

Semua endpoint JSON kecuali ekspor file. Format sukses: `{ "success": true, "data": {...} }`.
**Semua endpoint wajib: autentikasi, authorization (cek kepemilikan), validasi Zod.**

**4.1 Project** — `POST /api/projects` (input: name, education_level, phase, grade, subject, topic,
allocation_minutes) · `GET /api/projects` · `GET /api/projects/[id]` · `PATCH /api/projects/[id]` ·
`DELETE /api/projects/[id]` (setelah konfirmasi dan pemeriksaan dependensi).

**4.2 Curriculum** — `POST /api/projects/[id]/objectives` (code, description) ·
`GET /api/projects/[id]/objectives` · `PATCH /api/objectives/[id]`.

**4.3 Module** — `POST /api/projects/[id]/modules` · `GET /api/modules/[id]` (beserta section) ·
`PATCH /api/modules/[id]` · `POST /api/modules/[id]/sections` · `PATCH /api/sections/[id]`.

**4.4 AI** — `POST /api/ai/generate-module`. Input: project_id, generation_type, section_type, context.
Output: generation_id, content, approval_status "pending". **AI menghasilkan draft, bukan langsung mengubah dokumen final.**

**4.5 Audit** — `POST /api/modules/[id]/audit` → `{ status, findings: [], summary }`.

**4.6 Document** — `POST /api/modules/[id]/export` (format: "docx" | "pdf") → `{ export_id, status, download_url }`.

## 5. AI Engine Architecture

**5.1 Struktur:** `services/ai/` → providers/, prompts/, schemas/, generators/, validators/, types/.

**5.2 Provider abstraction:** kontrak `AIProvider` dengan `generateText()`, `generateStructured()`,
`checkAvailability()`. Provider dapat diganti tanpa mengubah business logic modul lain.

**5.3 Pipeline:** USER INPUT → INPUT VALIDATION → PROJECT CONTEXT → PROMPT BUILDER → AI PROVIDER →
STRUCTURED OUTPUT → SCHEMA VALIDATION → DRAFT PREVIEW → USER APPROVAL → SAVE TO MODULE.

**5.4 AI Output Rules:** sesuai schema; format terstruktur; hindari output bebas untuk data yang butuh
konsistensi; validasi sebelum disimpan; catat kegagalan; terapkan batas penggunaan; simpan prompt
version; jangan kirim data sensitif tanpa kebutuhan.

## 6. Module Auditor Engine

**Mulai dengan rule-based auditor sebelum auditor berbasis AI.**

- RULE-001: Modul harus memiliki identitas pembelajaran.
- RULE-002: Modul harus memiliki tujuan pembelajaran.
- RULE-003: Setiap TP harus memiliki aktivitas yang relevan.
- RULE-004: Setiap TP harus memiliki bentuk asesmen yang sesuai.
- RULE-005: Total durasi aktivitas tidak boleh melebihi alokasi waktu tanpa peringatan.
- RULE-006: Setiap asesmen harus memiliki instrumen atau deskripsi penilaian.
- RULE-007: Aktivitas harus memiliki instruksi yang cukup jelas.

Finding: `{ "rule_id": "RULE-003", "severity": "warning", "component": "learning_objective",
"message": "TP belum memiliki aktivitas terkait.", "recommendation": "Tambahkan aktivitas pembelajaran
yang mengukur TP tersebut.", "status": "open" }`

Severity: **Error** (komponen penting tidak valid), **Warning** (potensi ketidaksesuaian), **Info**
(rekomendasi). Skor keseluruhan boleh ditambahkan kemudian; temuan dan penjelasan tetap informasi utama.

## 7. Document Engine

- **DOCX** format utama (guru perlu mengedit): heading, paragraf, tabel, bullet & numbering, header &
  footer, nomor halaman, identitas sekolah, margin.
- **PDF** melalui konversi atau generator PDF yang menjaga layout.
- Pisahkan: data pembelajaran, struktur dokumen, template desain, proses rendering.
- **Jangan menempatkan seluruh logika ekspor di komponen frontend.**

## 8. Authentication & Security

- Supabase Auth: register, login, logout, session handling, password recovery.
- RLS untuk seluruh tabel data privat.
- API key hanya di environment server. **Jangan memasukkan service role key ke browser.**
- Validasi semua request; verifikasi kepemilikan proyek; batasi akses file; rate limiting pada AI;
  jangan catat password/secret di log; pemeriksaan keamanan sebelum deployment.

## 9. Development Order (WAJIB, berurutan)

| Phase | Nama | Isi |
|---|---|---|
| 1 | Project Setup | Next.js, TypeScript, Tailwind, shadcn/ui, GitHub |
| 2 | Foundation | Supabase, Authentication, Profiles, Projects, Dashboard |
| 3 | Curriculum Hub | CP, TP, relasi data, curriculum references |
| 4 | Module Builder | Module schema, module sections, editor, save & update |
| 5 | AI Integration | Provider, prompt, structured output, validation, approval |
| 6 | Learning Designer | Activities, duration, objective mapping |
| 7 | Assessment Lab | Assessment, questions, answer key, rubrics |
| 8 | Module Auditor | Rule engine, findings, recommendations |
| 9 | Document Engine | DOCX, PDF, preview |
| 10 | Testing & Deployment | — |

**Jangan memulai Phase 5 sebelum data dan struktur modul dasar sudah tersedia.**

## 10. Testing Requirements (minimal)

1. Authentication. 2. Project CRUD. 3. Ownership isolation. 4. CP dan TP CRUD. 5. Module creation.
6. Module section update. 7. AI generation validation. 8. Activity mapping. 9. Assessment mapping.
10. Audit rules. 11. DOCX export. 12. PDF export. 13. End-to-end workflow.
Setiap fitur utama harus punya skenario pengujian.

## 11. Solo Developer Workflow

Branch: `main`, `develop`, `feature/[feature-name]`.
Alur: ambil satu task → baca spesifikasi → buat branch → implementasi → jalankan test → review
perubahan → merge ke develop → integrasi → release ke main.

**Definition of Done:** kebutuhan terpenuhi, UI berjalan, data tersimpan, validasi berjalan, error
handling tersedia, keamanan diperiksa, test dasar berhasil, tidak merusak fitur lain, dokumentasi diperbarui.

## 12. Initial Release Target

LOGIN → CREATE PROJECT → INPUT CP AND TP → CREATE MODULE → GENERATE WITH AI → EDIT MODULE →
CREATE ACTIVITIES → CREATE ASSESSMENT → AUDIT → EXPORT DOCX/PDF.

Target utama bukan banyaknya modul, tetapi **kualitas satu alur kerja dari awal sampai akhir.**

## 13. Technical Governance

- Keputusan arsitektur penting dicatat di docs/ARCHITECTURE.md.
- Perubahan database harus punya migration. Perubahan API memperbarui API-CONTRACTS.md.
- Perubahan prompt memperbarui versi prompt. Perubahan fitur memperbarui dokumentasi.

**AI coding assistant tidak boleh:** menghapus fitur yang sudah berjalan tanpa izin; mengganti
teknologi utama tanpa persetujuan; mengubah schema database secara diam-diam; membuat data dummy
sebagai data resmi; menambahkan dependensi besar tanpa alasan; mengubah desain seluruh aplikasi saat
hanya diminta memperbaiki satu fitur.

## 14. Final Technical Principle

TEACHING OS adalah satu sistem dengan satu sumber data pembelajaran. CP, TP, aktivitas, asesmen,
modul, dan audit saling terhubung. **AI bukan sumber kebenaran tunggal. Guru tetap pengendali proses.**
Arsitektur sederhana untuk satu developer, cukup kuat untuk berkembang menjadi platform pendidikan lebih besar.
