# DEVELOPMENT LOG — TEACHING OS

Catatan kronologis. Agent menambah entri baru di BAGIAN ATAS setiap selesai task (lewat /finish-task).
Jangan menghapus entri lama.

Format entri:

```
## YYYY-MM-DD — <ID task> <judul>
- Dikerjakan:
- File utama yang diubah:
- Migration (jika ada):
- Keputusan yang diambil / perlu diambil:
- Belum selesai / utang teknis:
- Hasil lint / typecheck / test:
```

---

## 2026-12-22 — Pre-P10 Hardening & Polish (validasi target_assessment_id lintas proyek, optimasi 0012 RLS/FK, polish visual PDF, & E2E Variabel Informatika)
- Dikerjakan: Menutup celah validasi lintas-proyek/modul pada `approveAIGeneration()` untuk `assessment_items` (menolak `target_assessment_id` yang tidak berasal dari `project_id`/`module_id` yang sama + unit test); menerapkan migration `0012_rls_and_fk_optimizations.sql` ke Supabase `iwinpulvkxvcaashdilm` (`alter policy` membungkus `auth.uid()` → `(select auth.uid())` pada 18 policy + 6 covering index FK; menurunkan `auth_rls_initplan` dari 18 → **0** dan `unindexed_foreign_keys` dari 6 → **0**); merapikan layout PDF (cegah orphan heading, proporsi lebar kolom tabel via `columnRatios`, dan hilangkan duplikasi `"Rubrik: Rubrik..."` di PDF & DOCX sehingga hasil E2E turun rapi dari 4 halaman menjadi 3 halaman padat); memperbarui dokumentasi `target_assessment_id` di `docs/API-CONTRACTS.md` dan status backlog di `docs/PROGRESS.md`; serta menambahkan suite E2E `tests/e2e/variabel-workflow.test.ts`.
- File utama yang diubah: `supabase/migrations/0012_rls_and_fk_optimizations.sql`, `src/services/ai/generators/generation.service.ts`, `src/services/document/renderers/{pdf,docx}.renderer.ts`, `tests/assessments/assessment-crud-and-mapping.test.ts`, `tests/e2e/variabel-workflow.test.ts`, `docs/API-CONTRACTS.md`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0012_rls_and_fk_optimizations.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`).
- Keputusan yang diambil / perlu diambil: Menunggu izin pemilik untuk `git push origin develop` dan menjalankan sisa **Phase 10 — Testing & Deployment** (isi `.env.local` untuk uji live, UI/a11y polish, finalisasi docs, deploy Vercel).
- Belum selesai / utang teknis: `.env.local` lokal belum tersedia; uji browser live melawan DB/Auth/AI nyata menunggu kredensial pemilik.
- Hasil lint / typecheck / test: `npm run test` lolos (**19 file, 58/58 passed**, termasuk E2E `variabel-workflow.test.ts`); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error). `e2e-variabel.pdf` diverifikasi visual 3 halaman bersih.

## 2026-12-21 — P9-T1 s/d P9-T7 Phase 9: Document Engine (0011_exports + Storage private, struktur dokumen, DOCX/PDF pure Node.js, logo sekolah, pratinjau, tests)
- Dikerjakan: Menerapkan migration `0011_exports.sql` (`document_exports` + 2 bucket private Storage `exports` dan `school-assets` + policy RLS Storage `(storage.foldername(name))[1] = (select auth.uid())::text` di Supabase `iwinpulvkxvcaashdilm`, kini `21/21` tabel `public` aktif RLS); memasang `docx` dan `pdf-lib` (pure Node.js, ramah Vercel Serverless); memisahkan layer data (`src/services/document/document-structure.ts`), template (`src/services/document/document-template.ts`), dan renderers (`docx.renderer.ts`, `pdf.renderer.ts`); membangun service ekspor & logo (`src/services/document/document.service.ts`) serta 5 API routes (`GET /api/modules/[id]/preview`, `POST /api/modules/[id]/export`, `GET /api/modules/[id]/exports`, `GET /api/exports/[id]/download`, `GET/POST/DELETE /api/profile/logo`); membangun halaman pratinjau & ekspor `/modules/[id]/export`, komponen `SchoolLogoUploader` di `/settings`, tombol cepat "Pratinjau & Ekspor" di `ModuleBuilderWorkspace`, serta 2 suite pengujian Vitest (termasuk render biner nyata DOCX & PDF serta uji kegagalan upload storage).
- File utama yang diubah: `package.json`, `package-lock.json`, `supabase/migrations/0011_exports.sql`, `src/schemas/document.ts`, `src/lib/document-error.ts`, `src/services/document/**`, `src/app/api/modules/[id]/{preview,export,exports}/route.ts`, `src/app/api/exports/[id]/download/route.ts`, `src/app/api/profile/logo/route.ts`, `src/modules/document-engine/components/document-export-client.tsx`, `src/app/(dashboard)/modules/[id]/export/page.tsx`, `src/modules/foundation/components/school-logo-uploader.tsx`, `src/app/(dashboard)/settings/page.tsx`, `src/modules/module-builder/components/module-builder-workspace.tsx`, `tests/helpers/mock-supabase.ts`, `tests/document/**`, `docs/API-CONTRACTS.md`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0011_exports.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`, `21/21` tabel `public` aktif RLS + 2 bucket private Storage).
- Keputusan yang diambil / perlu diambil: Menggunakan `docx` dan `pdf-lib` (pure JS/TS, tanpa LibreOffice/Chromium) agar aman di Vercel Serverless. Lanjut ke **Phase 10 — Testing & Deployment** (`P10-T1`..`P10-T5`, sekaligus membereskan backlog audit Phase 1–7).
- Belum selesai / utang teknis: Backlog audit Phase 1–7 tetap tercatat di `docs/PROGRESS.md` untuk dituntaskan di Phase 10.
- Hasil lint / typecheck / test: `npm run test` lolos (18 file, 57/57 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` dijalankan ulang setelah perbaikan inisialisasi `page` di `pdf.renderer.ts` (lolos 0 error).

## 2026-12-21 — P8-T1 s/d P8-T5 Phase 8: Module Auditor (migration audits, RULE-001..007, API, UI temuan & status, tests)
- Dikerjakan: Menerapkan migration `0010_audits.sql` (`audits` + index + RLS `owns_project` & `owns_module` di Supabase `iwinpulvkxvcaashdilm`, kini `20/20` tabel `public` aktif RLS); membangun skema Zod (`src/schemas/audit.ts`), rule engine deterministik (`src/services/audits/rules.engine.ts` mencakup `RULE-001` s/d `RULE-007` + ringkasan tekstual), service (`src/services/audits/audit.service.ts`), 3 route handler API (`POST /api/modules/[id]/audit`, `GET /api/modules/[id]/audits`, `PATCH /api/audits/[id]/findings/[index]`), UI `ModuleAuditorClient` dengan filter severity/status, tombol "Tinjau Bagian Terkait", ubah status (`open`/`resolved`/`dismissed`), dan riwayat audit di `/module-auditor` & `/modules/[id]/audit`; mengaktifkan menu **Module Auditor** di `DashboardShell`, proteksi `/module-auditor` di `route-guard.ts`, serta tombol cepat "Audit Modul" di `ModuleBuilderWorkspace`; menambahkan 2 suite pengujian Vitest (8 test rule engine — minimal 1 per rule `RULE-001`..`RULE-007` + 1 suite API end-to-end & isolasi lintas akun) serta mencatat backlog temuan audit Phase 1–7 di `docs/PROGRESS.md`.
- File utama yang diubah: `supabase/migrations/0010_audits.sql`, `src/schemas/audit.ts`, `src/lib/audit-error.ts`, `src/services/audits/rules.engine.ts`, `src/services/audits/audit.service.ts`, `src/app/api/modules/[id]/audit/route.ts`, `src/app/api/modules/[id]/audits/route.ts`, `src/app/api/audits/[id]/findings/[index]/route.ts`, `src/modules/module-auditor/components/module-auditor-client.tsx`, `src/app/(dashboard)/module-auditor/page.tsx`, `src/app/(dashboard)/modules/[id]/audit/page.tsx`, `src/components/layout/dashboard-shell.tsx`, `src/services/supabase/route-guard.ts`, `src/modules/module-builder/components/module-builder-workspace.tsx`, `tests/helpers/mock-supabase.ts`, `tests/audits/**`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0010_audits.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`, `20/20` tabel `public` aktif RLS).
- Keputusan yang diambil / perlu diambil: Seluruh menu sidebar MVP kini aktif (tidak ada lagi modul bertanda "Segera hadir"); temuan audit Phase 1–7 disimpan di `docs/PROGRESS.md` untuk dibereskan sebelum rilis MVP. Izin `git push origin develop` & rencana Phase 9 (Document Engine).
- Belum selesai / utang teknis: Backlog audit Phase 1–7 dicatat di `docs/PROGRESS.md`.
- Hasil lint / typecheck / test: `npm run test` lolos (16 file, 52/52 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error). `npm run build` belum dijalankan ulang (kendala offline Google Fonts `Inter`).

## 2026-12-21 — P7-T1 s/d P7-T7 Phase 7: Assessment Lab (asesmen, butir soal, rubrik, mapping TP, generate soal AI, tests)
- Dikerjakan: Menyelesaikan migration `0009_assessments.sql` (`assessments`, `assessment_items`, `assessment_objectives`, `rubrics` dengan unique `assessment_id`, helper `owns_assessment()` & `owns_assessment_item()`, RLS aktif di Supabase `iwinpulvkxvcaashdilm`), skema Zod (`src/schemas/assessment.ts` untuk 7 tipe soal dengan prioritas MVP pilihan ganda & uraian, rubrik, dan kriteria ketercapaian), service (`src/services/assessments/assessment.service.ts` dengan kalkulasi total skor, validasi opsi PG ≥2, upsert rubrik, dan validasi TP satu proyek), 6 route handler API (`/api/modules/[id]/assessments`, `/api/assessments/[id]`, `/api/assessments/[id]/items`, `/api/items/[id]`, `/api/items/[id]/objectives`, `/api/assessments/[id]/rubric`), integrasi pipeline AI Phase 5 untuk `assessment_items` (`target_assessment_id` di `approveAIGeneration()` yang membuat butir `draft` + auto-map kode TP valid), UI `AssessmentLabClient` di `/assessment-lab` dan `/modules/[id]/assessments`, aktivasi menu **Assessment Lab** di `DashboardShell`, proteksi `/assessment-lab` di `route-guard.ts`, tombol cepat "Susun Asesmen" di Module Builder, serta 2 suite pengujian Vitest.
- File utama yang diubah: `supabase/migrations/0009_assessments.sql`, `src/schemas/assessment.ts`, `src/lib/assessment-error.ts`, `src/services/assessments/assessment.service.ts`, `src/app/api/modules/[id]/assessments/route.ts`, `src/app/api/assessments/[id]/**`, `src/app/api/items/[id]/**`, `src/services/ai/schemas/generation.schemas.ts`, `src/services/ai/generators/generation.service.ts`, `src/app/api/ai/generations/[id]/approve/route.ts`, `src/modules/assessment-lab/components/assessment-lab-client.tsx`, `src/app/(dashboard)/assessment-lab/page.tsx`, `src/app/(dashboard)/modules/[id]/assessments/page.tsx`, `src/components/layout/dashboard-shell.tsx`, `src/services/supabase/route-guard.ts`, `src/modules/module-builder/components/module-builder-workspace.tsx`, `tests/helpers/mock-supabase.ts`, `tests/assessments/**`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0009_assessments.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`, `19/19` tabel `public` aktif RLS).
- Keputusan yang diambil / perlu diambil: Soal hasil persetujuan AI selalu dibuat sebagai `draft` sampai guru menyetujui tiap butirnya secara eksplisit; kode TP dari AI yang tidak cocok dengan proyek diabaikan secara aman. Izin `git push origin develop` & rencana Phase 8 (Module Auditor).
- Belum selesai / utang teknis: Tidak ada di Phase 7.
- Hasil lint / typecheck / test: `npm run test` lolos (14 file, 43/43 passed; test assessment di-rerun 5/5 setelah perbaikan import `AIServiceError`); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error). `npm run build` tidak dijalankan pada run ini (sebelumnya gagal karena akses offline ke Google Fonts `Inter`).

## 2026-12-21 — P6-T1 s/d P6-T5 Phase 6: Learning Designer (aktivitas, urutan, durasi otomatis, mapping TP, tests)
- Dikerjakan: Menyelesaikan migration `0008_activities.sql` (`activities`, `activity_objectives`, `owns_activity()`, RLS aktif di Supabase `iwinpulvkxvcaashdilm`), skema Zod (`src/schemas/activity.ts`), service (`src/services/activities/activity.service.ts` dengan derivasi `project_id` di server, perhitungan durasi per tahap `opening`/`core`/`closing` vs alokasi proyek, dan deteksi TP belum terpetakan), API routes (`/api/modules/[id]/activities`, `/api/activities/[id]`, `/api/modules/[id]/activities/order`, `/api/activities/[id]/objectives`), UI `/learning-designer` dan `/modules/[id]/activities` (`LearningDesignerClient`), aktivasi menu **Learning Designer** di `DashboardShell`, proteksi `/learning-designer` di `route-guard.ts`, tombol cepat "Rancang Aktivitas" di Module Builder, serta 2 suite pengujian Vitest.
- File utama yang diubah: `supabase/migrations/0008_activities.sql`, `src/schemas/activity.ts`, `src/lib/activity-error.ts`, `src/services/activities/activity.service.ts`, `src/app/api/modules/[id]/activities/**`, `src/app/api/activities/[id]/**`, `src/modules/learning-designer/components/learning-designer-client.tsx`, `src/app/(dashboard)/learning-designer/page.tsx`, `src/app/(dashboard)/modules/[id]/activities/page.tsx`, `src/components/layout/dashboard-shell.tsx`, `src/services/supabase/route-guard.ts`, `src/modules/module-builder/components/module-builder-workspace.tsx`, `tests/helpers/mock-supabase.ts`, `tests/activities/**`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0008_activities.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`, `15/15` tabel `public` aktif RLS).
- Keputusan yang diambil / perlu diambil: Pengurutan memakai tombol naik/turun (sesuai opsi `P6-T2`) tanpa menambah dependensi drag-and-drop. Izin `git push origin develop` & lanjut ke Phase 7 (Assessment Lab).
- Belum selesai / utang teknis: Tidak ada di Phase 6.
- Hasil lint / typecheck / test: `npm run test` lolos (12 file, 37/37 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` gagal karena jaringan tidak dapat mengakses Google Fonts (`fonts.googleapis.com` untuk `Inter`), bukan error kode Phase 6.

## 2026-12-19 — P5-T1 s/d P5-T9 Phase 5: AI Integration (Google Gemini, Rate Limit Atomik, Validator Pedagogis, UI Draft Preview, & Golden Case)
- Dikerjakan: Menerapkan migration `0007_ai.sql` (`ai_generations`, `ai_usage_daily`, RPC atomik `increment_ai_usage_if_allowed` & `add_ai_token_usage`, RLS) ke Supabase; membangun kontrak `AIProvider` + implementasi `GeminiAIProvider` (header `x-goog-api-key`, timeout `AbortController`, JSON mode), prompt builder ber-versi (`module_section.v1`, `activities.v1`, `assessment_items.v1`), output schema Zod, validator pedagogis rule-based (`AI-GUIDELINES` §5), pipeline 10 langkah dengan 1x auto-retry & auto-snapshot `module_versions` saat menimpa section `approved`, API `/api/ai/generate-module`, `/approve`, `/reject`, `/api/projects/[id]/ai-generations`, UI panel `AIAssistantPanel` di Module Builder, serta fixture golden case "Variabel" (`tests/fixtures/variabel-golden-case.ts`) dan suite test lengkap.
- File utama yang diubah: `supabase/migrations/0007_ai.sql`, `.env.example`, `src/services/ai/**`, `src/lib/ai-error.ts`, `src/app/api/ai/**`, `src/app/api/projects/[id]/ai-generations/route.ts`, `src/modules/module-builder/components/{ai-assistant-panel,module-builder-workspace}.tsx`, `src/app/(dashboard)/modules/[id]/page.tsx`, `tests/fixtures/variabel-golden-case.ts`, `tests/ai/ai-pipeline-and-validator.test.ts`, `tests/helpers/mock-supabase.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0007_ai.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`).
- Keputusan yang diambil / perlu diambil: Pemilik memilih Google Gemini (`AI_PROVIDER=gemini`, `AI_MODEL=gemini-2.5-flash`) sebagai implementasi pertama di balik `AIProvider`; section `general_information` dikecualikan dari `existing_sections_summary` agar nama penyusun/sekolah tidak pernah bocor ke prompt AI (terverifikasi oleh test privasi). Izin `git push origin develop` & lanjut ke Phase 6 (Learning Designer).
- Belum selesai / utang teknis: Pengisian `AI_API_KEY` oleh pemilik di `.env.local` untuk uji generasi Gemini secara live.
- Hasil lint / typecheck / test: `npm run test` lolos (10 file, 34/34 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos (40 route + Proxy).

## 2026-12-19 — P4-T8 Suite pengujian Module Builder (12 section, If-Match 409, duplicate, versions, isolasi)
- Dikerjakan: Memperluas mock Supabase in-memory (`tests/helpers/mock-supabase.ts`, berlabel contoh/test) dan menambahkan 2 suite pengujian Phase 4: `tests/modules/module-builder.test.ts` (validasi 12 `section_type` & 8 Dimensi Profil Lulusan, pembuatan 12 section otomatis, update section & konflik `If-Match`, duplikasi, snapshot versi, isolasi User A vs User B) dan `tests/modules/module-api.test.ts` (route handler 401/409/200/201/404). Seluruh Phase 1–4 kini 100% DONE sehingga Phase 5 (AI Integration) memenuhi prasyarat untuk dimulai.
- File utama yang diubah: `tests/helpers/mock-supabase.ts`, `tests/modules/module-builder.test.ts`, `tests/modules/module-api.test.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0006_modules` sudah aktif di Supabase (`11/11` tabel `public` aktif RLS).
- Keputusan yang diambil / perlu diambil: Izin `git push origin develop`; untuk memulai Phase 5 (AI Integration), pemilik perlu mengonfirmasi pilihan provider AI (`anthropic` default D6, atau `gemini`/`openai`) dan nilai batas harian `AI_DAILY_REQUEST_LIMIT`.
- Belum selesai / utang teknis: Tidak ada di Phase 4.
- Hasil lint / typecheck / test: `npm run test` lolos (9 file, 30/30 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos (36 route + Proxy).

## 2026-12-19 — P4-T4 s/d P4-T7 UI Module Builder 3 panel, editor TipTap & terstruktur, autosave If-Match, duplikasi, dan riwayat versi
- Dikerjakan: Membangun `TiptapSectionEditor` (StarterKit + Placeholder, toolbar format teks & blok kode), `StructuredSectionEditor` (Informasi Umum, 8 Dimensi Profil Lulusan, Pertanyaan Pemantik, dan Referensi terintegrasi `curriculum_references`), `ModuleBuilderWorkspace` 3 panel lengkap dengan autosave debounce 2 detik + indikator status + penanganan konflik `409 CONFLICT` (`If-Match`), dialog Simpan Versi & Riwayat Versi, tombol Duplikasi, halaman `/modules`, `/modules/[id]`, dan `/projects/[id]/modules`, serta mengaktifkan menu **Module Builder** di sidebar dan proteksi `/modules` di `route-guard.ts`.
- File utama yang diubah: `src/modules/module-builder/components/{tiptap-section-editor,structured-section-editor,module-builder-workspace,project-modules-client}.tsx`, `src/app/(dashboard)/modules/{page,[id]/page}.tsx`, `src/app/(dashboard)/projects/[id]/modules/page.tsx`, `src/app/(dashboard)/projects/[id]/page.tsx`, `src/components/layout/dashboard-shell.tsx`, `src/services/supabase/route-guard.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0006_modules.sql`).
- Keputusan yang diambil / perlu diambil: Panel kanan Module Builder menampilkan placeholder AI Assistant berlabel "Segera hadir" (Phase 5) bersama daftar TP proyek nyata agar langsung berguna untuk guru.
- Belum selesai / utang teknis: Suite test Phase 4 (`P4-T8`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P4-T3 API Module Builder (buat modul 12 section, update section If-Match, duplikasi, snapshot versi)
- Dikerjakan: Membuat seluruh 6 route handler API Module Builder (`/api/projects/[id]/modules`, `/api/modules/[id]`, `/api/modules/[id]/sections`, `/api/sections/[id]` dengan header `If-Match: <updated_at>` → `409 CONFLICT`, `/api/modules/[id]/duplicate`, dan `/api/modules/[id]/versions`).
- File utama yang diubah: `src/app/api/projects/[id]/modules/route.ts`, `src/app/api/modules/[id]/route.ts`, `src/app/api/modules/[id]/sections/route.ts`, `src/app/api/sections/[id]/route.ts`, `src/app/api/modules/[id]/duplicate/route.ts`, `src/app/api/modules/[id]/versions/route.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0006_modules.sql`).
- Keputusan yang diambil / perlu diambil: Semua endpoint memverifikasi auth → validasi UUID/Zod → cek kepemilikan proyek/modul (`404 NOT_FOUND` untuk lintas akun).
- Belum selesai / utang teknis: UI daftar modul & Module Builder 3 panel + TipTap + autosave + riwayat versi (`P4-T4`–`P4-T7`), serta suite test (`P4-T8`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P4-T1 & P4-T2 Migration 0006_modules + RLS, instalasi TipTap, dan skema Zod 12 section
- Dikerjakan: Membuat dan menerapkan migration `0006_modules.sql` ke Supabase (`modules`, `module_sections`, `module_versions` append-only, `owns_module()` dengan `revoke execute` dari `anon`, dan RLS soft delete), menginstal dependensi TipTap (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `0 vulnerabilities`), membuat skema Zod lengkap untuk 12 `section_type` termasuk 8 Dimensi Profil Lulusan (`src/schemas/module.ts`), dan membangun `src/services/modules/module.service.ts`.
- File utama yang diubah: `supabase/migrations/0006_modules.sql`, `package.json`, `package-lock.json`, `src/schemas/module.ts`, `src/lib/module-error.ts`, `src/services/modules/module.service.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0006_modules.sql` (sudah aktif di Supabase `iwinpulvkxvcaashdilm`).
- Keputusan yang diambil / perlu diambil: Menggunakan 8 Dimensi Profil Lulusan sesuai `INFORMATIKA-CP.md`; `If-Match: <updated_at>` di `updateModuleSection` mengembalikan `409 CONFLICT` saat konflik tab.
- Belum selesai / utang teknis: Route handler API (`P4-T3`/`P4-T6`/`P4-T7`), UI Module Builder 3 panel + TipTap (`P4-T4`–`P4-T7`), dan suite test (`P4-T8`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P3-T10 Seed CP resmi Informatika (SK BSKAP 046/H/KR/2025) deterministik & idempoten
- Dikerjakan: Melengkapi metadata regulasi resmi (terverifikasi dan disetujui pemilik: SK Kepala BSKAP Kemendikdasmen No. `046/H/KR/2025`, tahun `2025`, URL `https://kurikulum.kemendikdasmen.go.id`) pada `data/curriculum/informatika-cp.json` tanpa mengubah teks CP, membuat generator seed deterministik-idempoten (`src/services/curriculum/official-cp-seed.ts` + `scripts/generate-cp-seed.mjs`), menghasilkan `supabase/seed.sql`, menjalankannya ke Supabase (terverifikasi 1 versi kurikulum resmi, 1 referensi regulasi resmi, 2 CP Fase E, 4 CP Fase F, 0 CP Fase D, idempoten saat dijalankan ulang), serta menambahkan test integritas verbatim `tests/curriculum/official-cp-seed.test.ts`. Seluruh Phase 3 (Curriculum Hub) kini 100% DONE.
- File utama yang diubah: `data/curriculum/informatika-cp.json`, `src/services/curriculum/official-cp-seed.ts`, `scripts/generate-cp-seed.mjs`, `supabase/seed.sql`, `tests/curriculum/official-cp-seed.test.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Seed idempoten `supabase/seed.sql` dijalankan ke Supabase `iwinpulvkxvcaashdilm`.
- Keputusan yang diambil / perlu diambil: Pemilik mengonfirmasi SK BSKAP `046/H/KR/2025` (Fase E 2 elemen + Fase F 4 elemen). Siap push `develop` ke GitHub dan lanjut ke Phase 4 (Module Builder).
- Belum selesai / utang teknis: Tidak ada di Phase 3.
- Hasil lint / typecheck / test: `npm run test` lolos (7 file, 27/27 passed); `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P3-T9 Suite pengujian Curriculum Hub (CP, TP, Referensi, ATP, data resmi read-only, isolasi)
- Dikerjakan: Memperluas mock Supabase in-memory (`tests/helpers/mock-supabase.ts`, berlabel contoh/test) dan menambahkan 2 suite pengujian Phase 3: `tests/curriculum/curriculum-crud-and-isolation.test.ts` & `tests/curriculum/curriculum-api.test.ts` yang memverifikasi CRUD CP/TP/Referensi/ATP, penyembunyian Fase D di MVP, proteksi read-only data resmi (`created_by is null` → `403 FORBIDDEN`), isolasi User A vs User B (`404 NOT_FOUND`), konflik dependensi (`409 CONFLICT`), dan proteksi TP `approved` dari perubahan otomatis AI.
- File utama yang diubah: `tests/helpers/mock-supabase.ts`, `tests/curriculum/curriculum-crud-and-isolation.test.ts`, `tests/curriculum/curriculum-api.test.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0004_curriculum` & `0005_objectives_pathways` sudah aktif di Supabase (`8/8` tabel `public` aktif RLS).
- Keputusan yang diambil / perlu diambil: `P3-T10` (seed CP resmi `data/curriculum/informatika-cp.json`) tetap `BLOCKED` menunggu pemilik melengkapi `TODO_PEMILIK`; izin `git push origin develop` & lanjut ke Phase 4 (Module Builder).
- Belum selesai / utang teknis: `P3-T10` (seed CP resmi) menunggu data regulasi dari pemilik.
- Hasil lint / typecheck / test: `npm run test` lolos (6 file, 25/25 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos (27 route + Proxy).

## 2026-12-19 — P3-T5, P3-T6, & P3-T8 API & UI CRUD TP (relasi CP, urutan, approval) serta ATP
- Dikerjakan: Membuat seluruh route handler TP & ATP (`/api/projects/[id]/objectives`, `/api/objectives/[id]`, `/api/projects/[id]/objectives/order`, `/api/projects/[id]/pathways`, `/api/pathways/[id]/items`) dengan validasi Zod, proteksi `409 CONFLICT` saat TP dipakai aktivitas/soal (kecuali `?force=true`), serta halaman `/projects/[id]/curriculum` (`ProjectCurriculumClient`) untuk mengelola TP, persetujuan `draft`/`approved`, urutan naik/turun, dan penyusunan ATP.
- File utama yang diubah: `src/app/api/projects/[id]/objectives/route.ts`, `src/app/api/projects/[id]/objectives/order/route.ts`, `src/app/api/objectives/[id]/route.ts`, `src/app/api/projects/[id]/pathways/route.ts`, `src/app/api/pathways/[id]/items/route.ts`, `src/modules/curriculum-hub/components/project-curriculum-client.tsx`, `src/app/(dashboard)/projects/[id]/curriculum/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0005_objectives_pathways.sql`).
- Keputusan yang diambil / perlu diambil: Endpoint pengurutan TP dan item ATP menerima baik objek `{ objective_ids: [...] }` maupun array mentah `[...]` agar selaras penuh dengan `API-CONTRACTS.md` §4.2.
- Belum selesai / utang teknis: Suite pengujian Phase 3 (`P3-T9`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P3-T4 & P3-T7 API dan UI CRUD Versi Kurikulum, CP, dan Referensi Kurikulum
- Dikerjakan: Membuat seluruh route handler API untuk versi kurikulum (`/api/curriculum/versions`), CP (`/api/curriculum/versions/[id]/outcomes`, `/api/outcomes/[id]`), dan referensi (`/api/curriculum/versions/[id]/references`, `/api/curriculum/references/[id]`) dengan proteksi data resmi read-only (`403 FORBIDDEN`) dan konflik CP yang masih dipakai TP (`409 CONFLICT`), serta halaman `/curriculum` (`CurriculumHubClient`).
- File utama yang diubah: `src/lib/curriculum-error.ts`, `src/app/api/curriculum/**`, `src/app/api/outcomes/[id]/route.ts`, `src/modules/curriculum-hub/components/curriculum-hub-client.tsx`, `src/app/(dashboard)/curriculum/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0004_curriculum.sql`).
- Keputusan yang diambil / perlu diambil: Guru dapat menambahkan referensi pribadi pada versi kurikulum resmi tanpa bisa mengubah/menghapus referensi resmi (`created_by is null`).
- Belum selesai / utang teknis: CRUD TP (`P3-T5`/`P3-T6`), ATP (`P3-T8`), dan suite test (`P3-T9`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P3-T3 Integrasi kurikulum acuan di proyek dan fondasi Curriculum Service
- Dikerjakan: Membuat skema Zod Curriculum Hub (`src/schemas/curriculum.ts`) & service lengkap (`src/services/curriculum/curriculum.service.ts`), menambahkan `curriculum_version_id` pada skema/service/form proyek (`ProjectForm`, `/projects/new`, `/projects/[id]`), mengaktifkan tautan `Curriculum Hub` (`/curriculum`) di sidebar `DashboardShell` serta menambahkan `/curriculum` pada `PROTECTED_PREFIXES` di `route-guard.ts`.
- File utama yang diubah: `src/schemas/curriculum.ts`, `src/services/curriculum/curriculum.service.ts`, `src/schemas/project.ts`, `src/services/projects/project.service.ts`, `src/modules/foundation/components/project-form.tsx`, `src/app/(dashboard)/projects/{new/page,[id]/page}.tsx`, `src/components/layout/dashboard-shell.tsx`, `src/services/supabase/route-guard.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0004_curriculum.sql`).
- Keputusan yang diambil / perlu diambil: Menambahkan tombol cepat "Kelola TP & ATP" di halaman detail proyek menuju `/projects/[id]/curriculum`.
- Belum selesai / utang teknis: Halaman `/curriculum` (`P3-T4`, `P3-T7`) dan `/projects/[id]/curriculum` (`P3-T5`, `P3-T6`, `P3-T8`) dikerjakan di task berikutnya.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P3-T1 & P3-T2 Migration curriculum, references, learning_objectives, dan learning_pathways + RLS
- Dikerjakan: Membuat dan menerapkan ke Supabase dua migration Phase 3: `0004_curriculum.sql` (`curriculum_versions`, `learning_outcomes`, `curriculum_references`, `ALTER TABLE projects ADD curriculum_version_id`, helper `can_read_curriculum_version`/`owns_curriculum_version`, RLS read-only data resmi `created_by is null`, serta hardening `revoke execute` dari `anon` pada fungsi Phase 2) dan `0005_objectives_pathways.sql` (`learning_objectives`, `learning_pathways`, `learning_pathway_items`, `owns_pathway()`, dan RLS).
- File utama yang diubah: `supabase/migrations/0004_curriculum.sql`, `supabase/migrations/0005_objectives_pathways.sql`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0004_curriculum.sql`, `0005_objectives_pathways.sql` (sudah diterapkan ke Supabase `iwinpulvkxvcaashdilm`, seluruh tabel `rls_enabled: true`).
- Keputusan yang diambil / perlu diambil: Tabel `curriculum_references` dan `learning_pathways(+items)` ikut dibuat dalam `0004` & `0005` sesuai urutan migration di `docs/DATABASE.md`; API & UI masing-masing dikerjakan di `P3-T7` dan `P3-T8`.
- Belum selesai / utang teknis: `P3-T10` (seed CP resmi `informatika-cp.json`) tetap `BLOCKED` menunggu `TODO_PEMILIK`.
- Hasil lint / typecheck / test: Tidak ada perubahan kode TS; verifikasi `list_tables` menunjukkan seluruh 8 tabel `public` aktif RLS.

## 2026-12-19 — P2-T10 Suite pengujian auth, project CRUD, dan ownership isolation
- Dikerjakan: Membuat mock Supabase relasional in-memory (`tests/helpers/mock-supabase.ts`, berlabel contoh/test) dan 3 suite pengujian Vitest: `tests/auth/auth-and-guard.test.ts` (route guard & schema auth), `tests/projects/project-crud-and-isolation.test.ts` (CRUD, dependensi, soft delete, isolasi User A vs User B), dan `tests/projects/project-api.test.ts` (route handler 401/400/404/200/201 + konfirmasi DELETE). Seluruh Phase 2 (Foundation) selesai di kode lokal.
- File utama yang diubah: `tests/helpers/mock-supabase.ts`, `tests/auth/auth-and-guard.test.ts`, `tests/projects/project-crud-and-isolation.test.ts`, `tests/projects/project-api.test.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Belum dijalankan ke remote Supabase (`0001`–`0003` siap di repo menunggu restore `sagaya_exam`).
- Keputusan yang diambil / perlu diambil: Pemilik perlu memutuskan proyek Supabase aktif mana yang di-pause agar `sagaya_exam` bisa di-restore + menjalankan migration `0001`–`0003`, serta izin `git push origin develop`.
- Belum selesai / utang teknis: Eksekusi migration `0001`–`0003` ke Supabase live & pengujian login end-to-end setelah `.env.local` terisi.
- Hasil lint / typecheck / test: `npm run test` lolos (4 file, 19/19 passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos (15 route + Proxy Next.js 16).

## 2026-12-19 — P2-T9 Delete project dengan konfirmasi dan cek dependensi
- Dikerjakan: Membuat komponen `Dialog` (`@radix-ui/react-dialog`) dan `DeleteProjectDialog` yang menampilkan ringkasan jumlah dependensi (modul ajar & TP), mewajibkan centang konfirmasi eksplisit, dan mengirim permintaan soft delete `DELETE /api/projects/[id]` dengan body `{ confirm: true }` serta fallback `?confirm=true`, terintegrasi pada halaman detail `/projects/[id]`.
- File utama yang diubah: `src/components/ui/dialog.tsx`, `src/modules/foundation/components/delete-project-dialog.tsx`, `src/app/(dashboard)/projects/[id]/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menggunakan soft delete sesuai D12; `getProjectDependencies` mengembalikan 0 secara aman jika tabel Phase 3/4 (`learning_objectives`, `modules`) belum dibuat dan otomatis menghitung saat tabel tersedia.
- Belum selesai / utang teknis: Pengujian otomatis auth, project CRUD, dan ownership isolation di `P2-T10`.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T8 API dan UI project (create, list, detail, update)
- Dikerjakan: Membuat konstanta pembelajaran (`src/lib/constants/learning.ts`), skema Zod proyek (`src/schemas/project.ts`), service proyek dengan isolasi `user_id` & cursor pagination (`src/services/projects/project.service.ts`), route handler `/api/projects` & `/api/projects/[id]`, serta UI `/projects`, `/projects/new`, `/projects/[id]`, dan `ProjectForm` (dengan saran model pembelajaran & catatan CP SMK).
- File utama yang diubah: `src/lib/constants/learning.ts`, `src/schemas/project.ts`, `src/services/projects/project.service.ts`, `src/app/api/projects/route.ts`, `src/app/api/projects/[id]/route.ts`, `src/modules/foundation/components/project-form.tsx`, `src/app/(dashboard)/projects/{page,new/page,[id]/page}.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai `0003_projects.sql`).
- Keputusan yang diambil / perlu diambil: `learning_model` memakai input bebas dengan `<datalist>` saran sesuai keputusan D11; proyek milik user lain selalu mengembalikan `404 NOT_FOUND` agar keberadaannya tidak bocor.
- Belum selesai / utang teknis: Dialog konfirmasi hapus & tampilkan jumlah dependensi di UI (`P2-T9`), serta suite test (`P2-T10`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T7 Migration tabel projects, fungsi owns_project, dan RLS soft delete
- Dikerjakan: Membuat `supabase/migrations/0003_projects.sql` berisi tabel `public.projects` (tanpa `curriculum_version_id` yang masuk Phase 3 `0004_curriculum`), indeks `(user_id, deleted_at, updated_at desc)`, trigger `set_updated_at`, fungsi `public.owns_project(uuid)`, serta policy RLS terpisah `SELECT`, `INSERT`, dan `UPDATE` (mengizinkan soft delete `deleted_at = now()` tanpa hard delete dari aplikasi).
- File utama yang diubah: `supabase/migrations/0003_projects.sql`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0003_projects.sql` (ditulis di repo; belum dijalankan ke remote Supabase karena `sagaya_exam` masih `INACTIVE`).
- Keputusan yang diambil / perlu diambil: Menunggu restore `sagaya_exam` dan persetujuan pemilik sebelum menjalankan migration `0001`–`0003`.
- Belum selesai / utang teknis: Menjalankan `0003_projects.sql` ke Supabase setelah proyek aktif.
- Hasil lint / typecheck / test: Tidak ada perubahan kode TS; suite tetap hijau.

## 2026-12-19 — P2-T6 Halaman profil pengguna dan API GET/PATCH /api/profile
- Dikerjakan: Membuat skema Zod profil (`src/schemas/profile.ts`), service profil (`src/services/profiles/profile.service.ts`), route handler `GET/PATCH /api/profile` dengan urutan auth → validasi Zod → service milik `user.id`, serta UI halaman `/settings` lengkap dengan identitas pendidik dan sekolah.
- File utama yang diubah: `src/schemas/profile.ts`, `src/services/profiles/profile.service.ts`, `src/app/api/profile/route.ts`, `src/modules/foundation/components/profile-form.tsx`, `src/app/(dashboard)/settings/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada (memakai tabel `profiles` dari `0002_profiles.sql`).
- Keputusan yang diambil / perlu diambil: Unggah logo sekolah (`school_logo_path`) ditunda ke Phase 9 (`P9-T4`) saat bucket Storage dibuat sesuai `DATABASE.md`.
- Belum selesai / utang teknis: Pengujian live simpan profil setelah database `sagaya_exam` aktif.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T5 Layout dashboard dan navigasi responsif
- Dikerjakan: Membuat `DashboardShell` dengan sidebar desktop & drawer mobile, navigasi aktif (`Dashboard`, `Proyek Saya`, `Pengaturan`), daftar modul mendatang berlabel "Segera hadir" non-interaktif, tombol logout terhubung ke `/api/auth/logout`, `DashboardLayout` dengan cek sesi server (defense-in-depth), `loading.tsx`, dan halaman `/dashboard` lengkap dengan state kosong/error.
- File utama yang diubah: `src/components/layout/dashboard-shell.tsx`, `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/loading.tsx`, `src/app/(dashboard)/dashboard/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Modul yang belum dibangun (Curriculum Hub, Module Builder, Learning Designer, Assessment Lab, Module Auditor) ditampilkan non-interaktif dengan badge "Segera hadir" sesuai PRD §13.
- Belum selesai / utang teknis: Halaman `/settings` (`P2-T6`) dan `/projects` (`P2-T8`) akan disambungkan pada task berikutnya.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T4 Proteksi route dashboard dan session handling (proxy Next.js 16)
- Dikerjakan: Membuat aturan proteksi route (`src/services/supabase/route-guard.ts`), session refresh & cookie sync (`src/services/supabase/session.ts`), serta `src/proxy.ts` (konvensi resmi Next.js 16 pengganti `middleware.ts`) yang melindungi `/dashboard`, `/projects`, dan `/settings` serta mengalihkan pengguna terautentikasi dari `/login`/`/register`/`/forgot-password`.
- File utama yang diubah: `src/services/supabase/route-guard.ts`, `src/services/supabase/session.ts`, `src/proxy.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menggunakan `src/proxy.ts` sesuai standar Next.js 16 dan memisahkan fungsi murni `resolveRouteRedirect()` agar mudah diuji di `P2-T10`.
- Belum selesai / utang teknis: Pengujian unit route guard ditambahkan di `P2-T10`.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T3 Halaman register, login, logout, dan password recovery
- Dikerjakan: Membuat komponen form dasar (`Input`, `Label`, `Textarea`, `Badge`), skema validasi Zod (`src/schemas/auth.ts`), halaman autentikasi `/login`, `/register`, `/forgot-password`, `/reset-password`, callback `/auth/callback`, endpoint `POST /api/auth/logout`, serta menghubungkan tombol landing page ke `/login` & `/register`.
- File utama yang diubah: `src/components/ui/{input,label,textarea,badge}.tsx`, `src/schemas/auth.ts`, `src/app/(auth)/{layout,login/page,register/page,forgot-password/page,reset-password/page}.tsx`, `src/app/auth/callback/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Validasi parameter `redirectTo`/`next` membatasi hanya path relatif internal (dimulai `/` dan bukan `//`) untuk mencegah open redirect.
- Belum selesai / utang teknis: Uji end-to-end dengan Supabase live setelah `sagaya_exam` aktif.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos.

## 2026-12-19 — P2-T2 Migration helper set_updated_at dan tabel profiles + RLS
- Dikerjakan: Membuat file migration `0001_extensions_helpers.sql` (`pgcrypto` + `public.set_updated_at()`) dan `0002_profiles.sql` (tabel `public.profiles` termasuk identitas sekolah, trigger `on_auth_user_created` dengan `security definer`, dan policy RLS `profiles_select_own` & `profiles_update_own`).
- File utama yang diubah: `supabase/migrations/0001_extensions_helpers.sql`, `supabase/migrations/0002_profiles.sql`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): `0001_extensions_helpers.sql`, `0002_profiles.sql` (ditulis di repo; belum dijalankan ke remote Supabase karena proyek `sagaya_exam` masih `INACTIVE`).
- Keputusan yang diambil / perlu diambil: Fungsi `owns_project` diletakkan di `0003_projects.sql` (`P2-T7`) sesuai perbaikan urutan migration di `docs/DATABASE.md`.
- Belum selesai / utang teknis: Menjalankan migration `0001` & `0002` ke database Supabase setelah proyek aktif dan disetujui pemilik.
- Hasil lint / typecheck / test: Tidak ada perubahan kode TS; seluruh suite tetap hijau.

## 2026-12-19 — P2-T1 Pasang Supabase JS, klien server/browser, dan helper API response
- Dikerjakan: Instalasi dependensi Phase 2 (`@supabase/supabase-js`, `@supabase/ssr`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@radix-ui/react-label`, `@radix-ui/react-dialog`, `0 vulnerabilities`), pembuatan klien Supabase browser & server (`src/services/supabase/`) tanpa service role di browser, serta helper respons API baku (`src/lib/api-response.ts`).
- File utama yang diubah: `package.json`, `package-lock.json`, `src/services/supabase/config.ts`, `src/services/supabase/client.ts`, `src/services/supabase/server.ts`, `src/lib/api-response.ts`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Proyek target Supabase `sagaya_exam` (`https://iwinpulvkxvcaashdilm.supabase.co`) masih `INACTIVE` karena batas 2 proyek aktif gratis Supabase; pemilik perlu mem-pause salah satu proyek aktif lain sebelum migration dijalankan ke remote.
- Belum selesai / utang teknis: Pengisian `.env.local` & restore proyek `sagaya_exam` di Supabase setelah kuota proyek aktif tersedia.
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos; `npm run test` lolos (3/3).

## 2026-12-19 — P1-T5 Hubungkan remote GitHub dan push branch main & develop
- Dikerjakan: Menghubungkan remote `origin` ke `https://github.com/dewanda24/Teaching-OS-Antigravity-Kit.git`, lalu mendorong branch `main` dan `develop`. Seluruh Phase 1 (Project Setup) selesai.
- File utama yang diubah: `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menunggu persiapan/konfirmasi proyek Supabase untuk memulai Phase 2 (`P2-T1`).
- Belum selesai / utang teknis: Tidak ada di Phase 1.
- Hasil lint / typecheck / test: Tidak ada perubahan kode sumber; seluruh verifikasi `P1-T4` tetap hijau.

## 2026-12-19 — P1-T4 Setup test runner (Vitest) dengan test contoh
- Dikerjakan: Instalasi `vitest` (v5.1.2, `0 vulnerabilities`), konfigurasi `vitest.config.ts` dengan alias `@/*` → `./src/*`, pembaruan script `test` (`vitest run`) & `test:watch` di `package.json`, serta pembuatan unit test contoh di `tests/lib/utils.test.ts` (3 test case untuk helper `cn()`).
- File utama yang diubah: `vitest.config.ts`, `tests/lib/utils.test.ts`, `package.json`, `package-lock.json`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menggunakan alias path manual di `vitest.config.ts` agar tidak menambah dependensi tambahan yang belum perlu. Keputusan selanjutnya: URL repository GitHub & izin `git push` untuk `P1-T5` (atau lanjut ke Phase 2 bila remote ingin dihubungkan belakangan).
- Belum selesai / utang teknis: Menghubungkan remote GitHub & push branch `main`/`develop` (`P1-T5`).
- Hasil lint / typecheck / test: `npm run test` lolos (1 file, 3/3 test passed); `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos.

## 2026-12-19 — P1-T3 .env.example, .gitignore, README dasar, dan script lint/typecheck/test
- Dikerjakan: Membuat template `.env.example` (memisahkan variabel publik dan server-only tanpa secret), melengkapi `.gitignore` (termasuk `Thumbs.db`, `supabase/.temp/`, proteksi `.env*` kecuali `.env.example`), memperbarui `README.md` menjadi dokumentasi proyek Teaching OS, dan melengkapi script `test` sementara di `package.json` sebelum pemasangan Vitest di `P1-T4`.
- File utama yang diubah: `.env.example`, `.gitignore`, `README.md`, `package.json`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Script `test` sementara mencetak pesan eksplisit hingga Vitest dipasang pada `P1-T4`.
- Belum selesai / utang teknis: Runner Vitest + unit test contoh (`P1-T4`).
- Hasil lint / typecheck / test: `npm run lint` lolos; `npm run typecheck` lolos; `npm run test` berjalan (placeholder P1-T4); `git check-ignore` memverifikasi `.env`/`.env.local` terabaikan dan `.env.example` terlacak.

## 2026-12-19 — P1-T2 Pasang shadcn/ui, font Inter, dan token warna PRD §13
- Dikerjakan: Instalasi dependensi shadcn/ui & Lucide (`lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-slot`), konfigurasi `components.json`, helper `cn()` (`src/lib/utils.ts`), komponen dasar `Button` & `Card`, integrasi font `Inter` via `next/font/google`, serta token warna PRD §13 (`#4338CA`, `#2563EB`, `#8B5CF6`, `#F8FAFC`, `#FFFFFF`, `#172033`, `#E2E8F0`) dan skala radius `10–16px`.
- File utama yang diubah: `components.json`, `src/lib/utils.ts`, `src/components/ui/button.tsx`, `src/components/ui/card.tsx`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `package.json`, `package-lock.json`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Varian `outline` dan `ghost` pada `Button` memakai hover `bg-muted` agar warna `secondary` (`#2563EB`) dan `accent` (`#8B5CF6`) tetap khusus untuk tombol varian masing-masing sesuai palet PRD. Keputusan selanjutnya: persetujuan merge `feature/P1-T2-shadcn-design-tokens` ke `develop`.
- Belum selesai / utang teknis: Test runner (`npm run test`) baru akan disiapkan di `P1-T4`.
- Hasil lint / typecheck / test: `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos; `npm run test` belum berlaku (P1-T4).

## 2026-12-19 — P1-T1 Inisialisasi Next.js, TypeScript, Tailwind CSS, src/, dan ESLint
- Dikerjakan: Inisialisasi proyek Next.js 16.5.3 (App Router), React 19.3.1, TypeScript 6.0.3 (`strict: true`, path alias `@/*`), Tailwind CSS 4.3.5 (`@tailwindcss/postcss`), ESLint 9 (`eslint-config-next` flat config), `.gitignore`, dan halaman awal `src/app/`.
- File utama yang diubah: `package.json`, `package-lock.json`, `.gitignore`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menambahkan script `typecheck` sejak P1-T1 agar konsisten dengan workflow `finish-task`. Keputusan selanjutnya: persetujuan merge branch `feature/P1-T1-nextjs-setup` ke `develop` sebelum memulai `P1-T2`.
- Belum selesai / utang teknis: Test runner (`npm run test`) baru akan disiapkan di `P1-T4`; `.env.example` dan pembaruan `README.md` di `P1-T3`.
- Hasil lint / typecheck / test: `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos; `npm run test` belum berlaku (P1-T4).
