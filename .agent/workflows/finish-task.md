---
description: Tutup task - verifikasi, perbarui dokumentasi, commit
---

1. Jalankan `npm run lint`, `npm run typecheck`, dan `npm run test`. Jika ada yang gagal, perbaiki hanya yang berkaitan dengan task ini. Jangan lanjut sebelum hijau.
2. Jalankan `git diff --stat` dan periksa: apakah ada file di luar scope task? Jika ada, kembalikan atau tanyakan kepada saya.
3. Cek Definition of Done di rules satu per satu dan laporkan hasilnya (ya / tidak / tidak berlaku).
4. Untuk fitur yang menyentuh data pengguna: pastikan RLS aktif dan pemeriksaan kepemilikan ada di server.
5. Perbarui `docs/PROGRESS.md`: ubah status task, set "Task aktif saat ini" ke task berikutnya.
6. Tambahkan entri di bagian atas `docs/DEVELOPMENT-LOG.md` sesuai format.
7. Jika API atau schema berubah, perbarui `docs/API-CONTRACTS.md` atau `docs/DATABASE.md`.
8. `git add` file yang relevan dan `git commit` dengan pesan jelas, mis. `feat(P2-T3): add login and register pages`.
9. Jangan `git push` atau merge sebelum saya menyetujui.
10. Laporkan ringkasan: file yang diubah, hasil test, yang belum selesai, dan keputusan yang perlu saya ambil.
