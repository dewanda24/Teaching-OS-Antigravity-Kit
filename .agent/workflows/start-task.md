---
description: Mulai satu task dengan aman (baca acuan, buat rencana, tunggu persetujuan)
---

Task yang diminta: gunakan ID dari saya (mis. P2-T3). Jika saya tidak menyebut ID, pakai "Task aktif saat ini" di docs/PROGRESS.md.

1. Baca `docs/PROGRESS.md`, `docs/PRD.md`, dan `docs/ARCHITECTURE.md` (termasuk "Keputusan yang dikunci"), lalu `docs/DATABASE.md`, `docs/API-CONTRACTS.md`, `docs/AI-GUIDELINES.md` bagian yang relevan dengan task.
2. Pastikan task ini tidak melompati phase dan semua prasyaratnya berstatus DONE. Jika tidak, berhenti dan beri tahu saya.
3. Jalankan `git status`. Jika ada perubahan yang belum di-commit, berhenti dan beri tahu saya.
4. Buat branch: `git checkout -b feature/<id-task>-<nama-singkat>` dari `develop`.
5. Tulis **Implementation Plan** berisi:
   - Tujuan task dan apa yang DI LUAR scope
   - Daftar file yang akan dibuat/diubah
   - Perubahan database (nama migration, tabel, kebijakan RLS) jika ada
   - Dependensi baru jika ada, dengan alasan
   - Cara test dan kriteria selesai
   - Risiko dan pertanyaan terbuka
6. **BERHENTI. Jangan menulis kode.** Tunggu saya menjawab "setuju" atau memberi revisi.
