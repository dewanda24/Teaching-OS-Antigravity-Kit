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

## 2026-12-19 — P1-T1 Inisialisasi Next.js, TypeScript, Tailwind CSS, src/, dan ESLint
- Dikerjakan: Inisialisasi proyek Next.js 16.5.3 (App Router), React 19.3.1, TypeScript 6.0.3 (`strict: true`, path alias `@/*`), Tailwind CSS 4.3.5 (`@tailwindcss/postcss`), ESLint 9 (`eslint-config-next` flat config), `.gitignore`, dan halaman awal `src/app/`.
- File utama yang diubah: `package.json`, `package-lock.json`, `.gitignore`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `docs/PROGRESS.md`, `docs/DEVELOPMENT-LOG.md`.
- Migration (jika ada): Tidak ada.
- Keputusan yang diambil / perlu diambil: Menambahkan script `typecheck` sejak P1-T1 agar konsisten dengan workflow `finish-task`. Keputusan selanjutnya: persetujuan merge branch `feature/P1-T1-nextjs-setup` ke `develop` sebelum memulai `P1-T2`.
- Belum selesai / utang teknis: Test runner (`npm run test`) baru akan disiapkan di `P1-T4`; `.env.example` dan pembaruan `README.md` di `P1-T3`.
- Hasil lint / typecheck / test: `npm run lint` lolos (0 error, 0 warning); `npm run typecheck` lolos (0 error); `npm run build` lolos; `npm run test` belum berlaku (P1-T4).
