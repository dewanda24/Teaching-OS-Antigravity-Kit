# Teaching OS — Antigravity Starter Kit

Isi paket ini disalin ke ROOT folder proyek Anda (folder yang akan dibuka di Antigravity).

```
teaching-os/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md      (sudah memuat keputusan terkunci D1–D16)
│   ├── DATABASE.md          (schema rinci, pola RLS, urutan migration)
│   ├── API-CONTRACTS.md     (endpoint, format error, aturan handler)
│   ├── AI-GUIDELINES.md     (provider, pipeline, validasi, privasi)
│   ├── curriculum/INFORMATIKA-CP.md   (catatan sumber CP + hal yang perlu Anda verifikasi)
│   ├── PROGRESS.md
│   └── DEVELOPMENT-LOG.md
├── data/curriculum/informatika-cp.json   (CP resmi Fase D–F, disalin persis dari PDF Anda)
└── .agent/
    ├── rules/teaching-os.md
    └── workflows/
        ├── start-task.md
        └── finish-task.md
```

## Langkah setup

1. Buat folder `teaching-os`, jalankan `git init`.
2. Salin seluruh isi paket ini ke folder itu (pastikan folder `.agent` ikut tersalin, karena diawali titik dan sering tersembunyi).
3. `git add . && git commit -m "chore: add project docs and agent rules"`.
4. Buka folder `teaching-os` di Antigravity (satu workspace = satu proyek).
5. Di Settings Antigravity: pilih mode **Planning**, Review policy **minta persetujuan**, Terminal policy
   **minta persetujuan** (atau allowlist). Nama menu bisa berbeda antarversi.
6. Pastikan rule `teaching-os.md` aktif (Always On). Jika Antigravity versi Anda memakai lokasi lain
   untuk rules/workflows (misalnya `.agents/` atau panel Customizations), pindahkan file ke sana
   dengan isi yang sama.
7. Mulai dengan prompt di bawah.

## Prompt pembuka (Phase 1, task pertama)

```
/start-task P1-T1
```

Setelah Implementation Plan muncul dan Anda setuju, balas "setuju, lanjutkan". Setelah selesai:

```
/finish-task
```

Commit, lalu buka percakapan BARU untuk task berikutnya.

## Kebiasaan yang menjaga agent tetap di jalur

- Satu task kecil per percakapan.
- Commit sebelum setiap task, supaya bisa `git reset` jika agent melenceng.
- Baca diff sebelum menerima perubahan; cari file yang tidak Anda minta untuk diubah.
- Jika agent bertanya, jawab. Jangan suruh ia "terserah".
- Jangan meletakkan secret di file yang bisa dibaca agent.
