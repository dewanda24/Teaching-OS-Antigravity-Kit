# DATABASE — TEACHING OS

Spesifikasi schema untuk migration. Turunan dari ARCHITECTURE.md bagian 3, dengan celah PRD/Blueprint
yang sudah ditutup (ditandai **[+]** = tambahan di atas Blueprint, lihat ARCHITECTURE keputusan D3–D12).

Agent menulis file migration di `supabase/migrations/` berdasarkan dokumen ini, satu migration per
task, dan **menunggu persetujuan pemilik sebelum menjalankannya**. Jika dokumen ini bertentangan
dengan kebutuhan task, berhenti dan tanya.

## Konvensi umum

- Primary key: `id uuid primary key default gen_random_uuid()`.
- Semua tabel: `created_at timestamptz not null default now()`; tabel yang bisa diedit juga
  `updated_at timestamptz not null default now()` dengan trigger `set_updated_at()`.
- Nama tabel dan kolom: snake_case, bentuk jamak untuk tabel.
- Foreign key selalu eksplisit dengan `on delete` yang disengaja (lihat tiap tabel).
- Status memakai `text` + `check (... in (...))`, bukan enum Postgres (lebih mudah di-migrate).
- RLS **aktif** di semua tabel di `public`. Tanpa policy = tidak ada akses.
- **[+] Soft delete:** hanya `projects` dan `modules` (kolom `deleted_at timestamptz null`). Tabel anak
  memakai hard delete via cascade. Query daftar selalu `where deleted_at is null`.
- **Policy RLS soft delete:** untuk `projects` dan `modules`, pisahkan policy `SELECT` (`deleted_at is null`)
  dari policy `UPDATE` agar perintah soft delete (`UPDATE ... SET deleted_at = now()`) tidak ditolak oleh
  klausa `with check (deleted_at is null)`. Policy `UPDATE` cukup memverifikasi kepemilikan baris
  (`user_id = auth.uid()` atau `owns_project(project_id)`).

## Pola RLS kepemilikan

Tabel turunan proyek tidak membawa `user_id`; kepemilikan ditentukan lewat `projects.user_id`.
Gunakan satu fungsi bantu agar policy tidak berulang dan tidak salah:

```sql
create function public.owns_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects
                 where id = p_project_id and user_id = auth.uid() and deleted_at is null);
$$;
```

Policy standar tabel dengan `project_id`:
```sql
create policy "owner_all" on <table> for all to authenticated
  using (public.owns_project(project_id)) with check (public.owns_project(project_id));
```
Tabel yang hanya punya `module_id` / `assessment_id` memakai fungsi serupa (`owns_module`, `owns_assessment`)
yang naik ke `projects`. `owns_module` juga wajib memeriksa `modules.deleted_at is null` dan `public.owns_project(project_id)`.
Karena fungsi `language sql` memvalidasi tabel saat dibuat, tiap fungsi `owns_*` dibuat pada migration
tabel induknya masing-masing (`owns_project` di `0003`, `owns_module` di `0006`, `owns_assessment` di `0009`).
**Tidak boleh ada policy `using (true)` pada data pengguna.**

---

## A. User

### `profiles`
| kolom | tipe | catatan |
|---|---|---|
| id | uuid PK, FK → auth.users(id) on delete cascade | |
| full_name | text | |
| institution | text | |
| subject | text | default 'Informatika' |
| avatar_url | text | |
| **[+] school_name** | text | untuk header dokumen ekspor |
| **[+] school_address** | text | |
| **[+] teacher_nip** | text null | opsional, untuk tanda tangan |
| **[+] principal_name** | text null | opsional |
| **[+] school_logo_path** | text null | path Storage private (mis. bucket `school-assets`, `{user_id}/logo.{ext}`), bukan URL publik; bucket dibuat saat fitur unggah logo diaktifkan (Phase 9 / P9-T4) |
| created_at, updated_at | | |

Policy: select/update hanya `id = auth.uid()`. Insert lewat trigger `on auth.users insert` (security definer).

## B. Project

### `projects`
Blueprint: id, user_id, name, description, education_level, phase, grade, subject, topic,
allocation_minutes, status, created_at, updated_at. **[+]** tambahan agar input Module Builder PRD §5.C punya tempat:

| kolom | tipe | catatan |
|---|---|---|
| user_id | uuid FK → profiles(id) on delete cascade | |
| name | text not null | |
| description | text | |
| education_level | text check in ('SMA','SMK') | |
| phase | text check in ('E','F') | Informatika SMA/SMK |
| grade | text | 'X','XI','XII' |
| subject | text not null default 'Informatika' | |
| topic | text | materi |
| allocation_minutes | int check (> 0) | |
| status | text check in ('draft','active','archived') default 'draft' | |
| **[+] learner_characteristics** | text | karakteristik peserta didik |
| **[+] learning_model** | text null | PBL, PjBL, Discovery, Inquiry, Cooperative, Direct Instruction, lainnya (lihat D11) |
| **[+] facilities** | text | sarana dan prasarana |
| **[+] curriculum_version_id** | uuid null FK → curriculum_versions(id) on delete set null | kurikulum acuan proyek (**ditambahkan lewat `ALTER TABLE projects` di `0004_curriculum` Phase 3**, bukan di `0003_projects`) |
| **[+] deleted_at** | timestamptz null | soft delete |

Satu proyek = satu pemilik (MVP). Index: `(user_id, deleted_at, updated_at desc)`.

## C. Curriculum

### `curriculum_versions`
Blueprint: id, name, version, effective_year, source_name, source_url, created_at.
**[+] created_by** `uuid null FK → profiles(id)`: `null` = data resmi (hanya dimasukkan pemilik/admin
lewat migration atau seed yang disetujui); terisi = milik pengguna itu (CP buatan sendiri).

RLS: select jika `created_by is null or created_by = auth.uid()`. Insert/update/delete hanya jika
`created_by = auth.uid()`. Data resmi tidak bisa diubah dari aplikasi.

### `learning_outcomes` (CP)
id, curriculum_version_id FK on delete cascade, subject, phase, **[+] element** text null (elemen CP),
description, source_reference text (halaman/butir di dokumen sumber), created_at.
RLS mengikuti `curriculum_versions` induknya.

### `[+] curriculum_references` (D4 — dibuat di Phase 3)
Sumber/dokumen rujukan yang bisa dikutip.
id, curriculum_version_id FK on delete cascade, title, reference_type check in
('regulation','curriculum_document','guideline','other'), source_name, source_url, page_or_section,
note, created_by (aturan sama dengan `curriculum_versions`), created_at.

### `learning_objectives` (TP)
Blueprint: id, project_id, learning_outcome_id, code, description, sequence_number, created_at, updated_at.
- project_id FK on delete cascade; learning_outcome_id `uuid not null` FK on delete **restrict** (CP yang dipakai TP tidak boleh dihapus diam-diam).
- **[+] approval_status** check in ('draft','approved') default 'draft' — PRD §10.2: AI tidak boleh mengubah TP yang sudah disetujui.
- unique `(project_id, code)`.
- RLS: `owns_project(project_id)`.

### `[+] learning_pathways` (ATP — D3, dibuat di Phase 3)
Alur Tujuan Pembelajaran = urutan TP.
id, project_id FK cascade, name, description, created_at, updated_at.
### `[+] learning_pathway_items`
id, pathway_id FK cascade, learning_objective_id FK cascade, sequence_number int, unique `(pathway_id, learning_objective_id)`.
RLS via pathway → project.

## D. Module Builder

### `modules`
id, project_id FK cascade, title, status check in ('draft','in_review','approved') default 'draft',
version_number int default 1, **[+] deleted_at**, created_at, updated_at.

### `module_sections`
id, module_id FK cascade, section_type (check, daftar di bawah), title, content jsonb, sequence_number,
status check in ('empty','draft','approved') default 'empty', created_at, updated_at.
unique `(module_id, section_type)`.

`section_type` yang valid (11 dari Blueprint **+ [+] 1 dari PRD §5.C**):
general_information, initial_competence, **[+] profile_dimensions** (profil/dimensi relevan),
learning_objectives, meaningful_understanding, trigger_questions, learning_material, learning_activities,
assessment, enrichment **(mencakup pengayaan dan remedial)**, reflection **(guru dan peserta didik)**, references.
(Total 12; `enrichment` dan `reflection` cukup, jangan pecah tanpa keputusan.)

Bentuk `content` jsonb **wajib** punya Zod schema per `section_type` di `src/schemas/`. Konten HTML dari
TipTap disimpan sebagai `{ "format": "tiptap", "doc": {...} }`; konten terstruktur (mis. daftar
pertanyaan pemantik) sebagai `{ "format": "structured", "data": {...} }`.

### `[+] module_versions` (FR-020 riwayat versi)
id, module_id FK cascade, version_number int, snapshot jsonb (modul + semua section saat itu),
label text null, created_by uuid, created_at. unique `(module_id, version_number)`.
Snapshot dibuat saat pengguna menekan "Simpan versi" atau sebelum menerapkan hasil AI ke section yang
sudah `approved`. RLS via modul → proyek. Tidak ada update; hanya insert dan select.

## E. Learning Designer

### `activities`
id, project_id FK cascade, module_id FK on delete cascade, title, description, instructions text
**[+] (RULE-007 butuh instruksi)**, activity_type text, stage check in ('opening','core','closing'),
**[+] learning_model** text null, **[+] method** text null, **[+] media_resources** text null,
duration_minutes int check (>= 0), sequence_number, created_at, updated_at.
Service wajib memastikan `module_id` milik `project_id` yang sama (berlaku juga pada `assessments`, `audits`, dan `document_exports`).

### `activity_objectives`
id, activity_id FK cascade, learning_objective_id FK cascade, unique `(activity_id, learning_objective_id)`.

## F. Assessment Lab

### `assessments`
id, project_id, module_id FK cascade, title,
assessment_type check in ('diagnostic','formative','summative'), description, created_at, updated_at.

### `assessment_items`
id, assessment_id FK cascade, question_type check in
('multiple_choice','true_false','short_answer','essay','practical','project','observation'),
question text, **[+] options jsonb null** (pilihan ganda), answer_key text, explanation text, score numeric,
sequence_number, created_at, updated_at. **[+] approval_status** ('draft','approved') default 'draft'.

### `assessment_objectives`
id, assessment_item_id FK cascade, learning_objective_id FK cascade, unique pasangan.

### `rubrics`
id, assessment_id FK cascade, title, criteria jsonb (Zod: daftar kriteria, level, deskriptor, skor),
**[+] achievement_criteria** jsonb null (kriteria ketercapaian), created_at, updated_at.

## G. Module Auditor

### `audits`
id, project_id, module_id FK cascade, audit_type check in ('rule_based','ai'), status check in
('running','completed','failed'), summary text, findings jsonb, created_at.

`findings` = array objek dengan bentuk tetap (Zod): `{ rule_id, severity: 'error'|'warning'|'info',
category, component, component_id, message, recommendation, status: 'open'|'resolved'|'dismissed' }`.
`component_id` (uuid, nullable) **[+]** dipakai untuk tombol "tinjau bagian terkait" (PRD §5.F).

## H. AI

### `ai_generations`
id, user_id, project_id FK cascade, module_id null, generation_type, provider, model,
**[+] prompt_version** text (Blueprint 5.4 "simpan prompt version"), input_data jsonb, output_data jsonb,
validation_status check in ('pending','valid','invalid','failed'),
approval_status check in ('pending','approved','rejected','edited'),
**[+] error_message** text null, **[+] token_usage** jsonb null, **[+] target_section_id** uuid null,
created_at.
`input_data` tidak boleh memuat data pribadi di luar yang dibutuhkan prompt.

### `[+] ai_usage_daily` (rate limit dan kontrol biaya)
user_id, usage_date date, request_count int, token_count bigint. PK `(user_id, usage_date)`.
Server memeriksa dan menambah hitungan secara atomik melalui fungsi Postgres RPC (mis. `increment_ai_usage_if_allowed`)
sebelum memanggil provider dan menolak jika melewati batas harian, agar aman dari race condition.

## I. Documents

### `document_exports`
id, project_id, module_id, format check in ('docx','pdf'), storage_path text, status check in
('processing','completed','failed'), **[+] error_message** null, created_at.
File disimpan di Supabase Storage bucket **private** `exports`, path `{user_id}/{export_id}.{ext}`.
Policy storage: hanya pemilik (`(storage.foldername(name))[1] = auth.uid()::text`). `download_url`
berupa signed URL berumur pendek, dibuat di server.

## Urutan migration yang disarankan (selaras Development Order)

| Migration | Phase | Isi |
|---|---|---|
| 0001_extensions_helpers | 2 | ekstensi dasar + trigger helper `set_updated_at()` |
| 0002_profiles | 2 | profiles + trigger register + RLS |
| 0003_projects | 2 | projects (tanpa `curriculum_version_id`) + fungsi `owns_project` + RLS (termasuk policy soft delete) |
| 0004_curriculum | 3 | curriculum_versions, learning_outcomes, curriculum_references + `ALTER TABLE projects ADD curriculum_version_id` |
| 0005_objectives_pathways | 3 | learning_objectives, learning_pathways(+items) |
| 0006_modules | 4 | modules, module_sections, module_versions + fungsi `owns_module` + RLS (termasuk policy soft delete) |
| 0007_ai | 5 | ai_generations, ai_usage_daily + RPC atomik `increment_ai_usage_if_allowed` |
| 0008_activities | 6 | activities, activity_objectives |
| 0009_assessments | 7 | assessments, assessment_items, assessment_objectives, rubrics + fungsi `owns_assessment` |
| 0010_audits | 8 | audits |
| 0011_exports | 9 | document_exports + bucket private `exports` (dan `school-assets` untuk logo) + policy storage |

Setiap migration menyertakan RLS pada tabelnya sendiri; tidak boleh ada tabel tanpa RLS walau sementara.
