# TEACHING OS — Product Requirements Document (PRD)

Version: 1.0 · Status: Draft, siap untuk perencanaan teknis
Tipe: Web-based SaaS · Model pengembangan: Solo Developer + AI Coding Assistant
Target awal: Guru Informatika SMA/SMK
Positioning: *The Operating System for Informatics Teachers*

> Dokumen ini adalah sumber kebenaran produk. Jika ada konflik dengan ARCHITECTURE.md
> pada hal teknis, ARCHITECTURE.md yang menang (lihat bagian "Keputusan yang dikunci").

---

## 1. Ringkasan Eksekutif

Guru mengerjakan banyak hal yang saling berhubungan: memahami kurikulum, merumuskan tujuan
pembelajaran, menyusun modul ajar, merancang aktivitas, membuat asesmen, menyiapkan LKPD, dan
membuat media. Pekerjaan ini tersebar di berbagai aplikasi dan dokumen, sehingga:

- Informasi pembelajaran tersebar.
- Hubungan antara tujuan, kegiatan, dan asesmen sulit dipantau.
- Waktu terbuang untuk pekerjaan administratif.
- Dokumen belum tentu konsisten secara pedagogis.
- Hasil AI sering perlu diperiksa dan diperbaiki kembali.

TEACHING OS adalah platform terpadu yang menghubungkan seluruh proses itu dalam satu workspace.

**Solusi:** referensi kurikulum → perencanaan → modul ajar → aktivitas → asesmen → LKPD → media →
simulasi → audit kualitas → ekspor dokumen.

**AI adalah asisten profesional, bukan pengganti keputusan guru.** Guru tetap mengendalikan konten,
metode, strategi, dan hasil akhir.

**Visi:** operating system digital yang membantu guru mengelola seluruh siklus perencanaan dan
pelaksanaan pembelajaran.

**Misi:** menyederhanakan pekerjaan guru; mengintegrasikan perangkat pembelajaran; meningkatkan
konsistensi tujuan–aktivitas–asesmen; memanfaatkan AI secara bertanggung jawab; membantu
pembelajaran yang lebih bermakna.

## 2. Prinsip Produk

1. **Teacher in Control** — guru pengambil keputusan utama; AI hanya merekomendasikan dan membantu.
2. **Connected Learning Design** — TP, aktivitas, asesmen, dan materi saling terhubung.
3. **Pedagogically Aware** — sistem memperhatikan kesesuaian pedagogis, bukan sekadar menghasilkan teks.
4. **Explainable AI** — AI memberi alasan atas rekomendasi penting; hasil bukan kebenaran mutlak.
5. **Editable by Default** — semua hasil AI dapat ditinjau, diubah, disetujui, atau ditolak.
6. **Source-Grounded Curriculum** — referensi kurikulum punya sumber dan versi jelas.
   **Sistem tidak boleh mengarang CP atau dokumen resmi.**

## 3. Target Pengguna

- **Utama:** Guru Informatika SMA/SMK (laptop atau smartphone, kemampuan teknologi beragam, butuh efisiensi).
- **Sekunder:** mahasiswa PPG Informatika, calon guru, guru pemula, pengembang perangkat pembelajaran, dosen/pendamping.
- **Perluasan (setelah stabil):** mata pelajaran lain, SMP, SD, vokasi, lintas disiplin.
- Fokus awal tetap Informatika SMA/SMK.

## 4. Masalah → Solusi

| Permasalahan | Solusi |
|---|---|
| Perangkat pembelajaran tersebar | Satu workspace terpadu |
| Sulit menyusun modul ajar | AI Module Builder |
| TP tidak terhubung dengan kegiatan | Learning Designer |
| Asesmen kurang sesuai tujuan | Assessment Lab |
| Dokumen tidak konsisten | Module Auditor |
| Membuat LKPD memakan waktu | LKPD Studio *(ditunda)* |
| Sulit menyiapkan media | Media Studio *(ditunda)* |
| Kurang siap menghadapi kelas | Teaching Simulator *(ditunda)* |
| Format dokumen dirapikan berulang | Document Engine |

Nilai utama: TEACHING OS membantu guru **berpikir, merancang, memeriksa, dan mempersiapkan** pembelajaran,
bukan sekadar membuat dokumen.

## 5. Product Scope — Modul Utama (MVP)

### A. Foundation
Registrasi dan login, profil, dashboard, manajemen proyek, pengaturan akun, penyimpanan otomatis, riwayat perubahan dasar.

### B. Curriculum Hub
Pemilihan jenjang, fase, kelas, mata pelajaran. Pengelolaan CP, TP, dan ATP. Referensi dokumen kurikulum.
Penanda sumber dan versi.
Ketentuan: data resmi harus punya sumber; pengguna dapat memasukkan data sendiri; **AI tidak boleh
mengarang isi CP**; perubahan kurikulum dapat dibedakan berdasarkan versi.

### C. Module Builder
- **Input:** identitas pembelajaran, jenjang & fase, mata pelajaran, materi, CP, TP, alokasi waktu,
  karakteristik peserta didik, pendekatan/model pembelajaran, sarana & prasarana.
- **Output:** informasi umum, kompetensi awal, profil/dimensi relevan, tujuan pembelajaran, pemahaman
  bermakna, pertanyaan pemantik, materi, langkah pembelajaran, asesmen, pengayaan & remedial,
  refleksi guru & peserta didik, sumber belajar.
- **Fitur:** generate dengan AI, generate per bagian, edit manual, regenerate bagian tertentu,
  simpan sebagai draft, duplikasi modul, riwayat versi, persetujuan sebelum masuk dokumen final.

### D. Learning Designer
Tambah/urutkan aktivitas, atur durasi, hubungkan aktivitas dengan TP, tentukan model/metode/media,
atur kegiatan pembukaan-inti-penutup, hitung total alokasi waktu.
Model yang disiapkan: Problem Based Learning, Project Based Learning, Discovery, Inquiry,
Cooperative Learning, Direct Instruction, dan model lain yang dapat ditambahkan.

### E. Assessment Lab
- **Jenis asesmen:** diagnostik, formatif, sumatif.
- **Jenis instrumen:** pilihan ganda, benar/salah, isian singkat, uraian, praktik, proyek, observasi.
- **Fitur:** generate soal, edit soal, kunci jawaban, pembahasan, rubrik, kriteria ketercapaian,
  pemetaan soal terhadap TP, ekspor instrumen.

### F. Module Auditor
Aspek: kesesuaian CP–TP, TP–aktivitas, aktivitas–asesmen; kecukupan alokasi waktu; kejelasan instruksi;
kesesuaian metode dengan tujuan; ketersediaan media; keterukuran indikator keberhasilan.
Hasil audit: temuan, prioritas, penjelasan masalah, bagian terdampak, rekomendasi, tombol untuk
meninjau bagian terkait. **Auditor tidak boleh sekadar memberi skor tanpa penjelasan.**

### G. Document Engine
Ekspor DOCX dan PDF, template dokumen, identitas sekolah, header/footer, nomor halaman, tabel, format
heading, pratinjau sebelum ekspor. Dokumen harus dapat dipakai dan diedit kembali di aplikasi pengolah dokumen.

## 6. Advanced Modules (TIDAK wajib MVP — jangan dibangun dulu)

- **LKPD Studio:** generate LKPD dari TP dan aktivitas, lembar instruksi, aktivitas individu/kelompok, pertanyaan pemantik, lembar pengamatan, ruang jawaban, rubrik sederhana, ekspor.
- **Media Studio:** ide media, storyboard, prompt animasi/video/ilustrasi, diagram, presentasi, contoh interaktif. Tahap awal hanya perancang dan pembuat prompt.
- **Teaching Simulator:** naskah mengajar, simulasi pertanyaan peserta didik, prediksi miskonsepsi, skenario kelas, latihan respons guru, pengatur waktu, refleksi.
- **Future:** kolaborasi antarguru, template marketplace, bank perangkat, integrasi LMS, analitik, aplikasi mobile, multi-subject.

## 7. Definisi MVP

**Wajib:** Login & profil · Dashboard · Project management · Input CP dan TP · Module Builder ·
Learning Designer dasar · Assessment Lab dasar · Module Auditor dasar · Ekspor DOCX · Ekspor PDF.

**Ditunda:** LKPD Studio lengkap, Media Studio lengkap, Teaching Simulator, kolaborasi real-time,
marketplace, integrasi LMS, aplikasi Android/iOS, video generation langsung.

**MVP Success Scenario** — seorang guru Informatika dapat:
1. Login → 2. Membuat proyek pembelajaran → 3. Memilih fase dan kelas → 4. Memasukkan CP dan TP →
5. Membuat modul ajar dengan AI → 6. Mengedit modul → 7. Menyusun aktivitas → 8. Membuat asesmen →
9. Menjalankan audit → 10. Mengekspor ke DOCX/PDF.

Alur ini harus berjalan tanpa intervensi manual terhadap database atau kode aplikasi.

## 8. User Journey

Login → Dashboard → Create Project → Curriculum Setup → Module Builder → Learning Designer →
Assessment Lab → Module Auditor → Document Export.

1. Create Project: tentukan identitas pembelajaran.
2. Curriculum Setup: pilih/masukkan CP dan TP.
3. Generate Module: pilih komponen yang dibuat dengan AI.
4. Review and Edit: periksa hasil dan revisi.
5. Design Activities: rancang aktivitas dan hubungkan dengan TP.
6. Create Assessment: buat instrumen sesuai tujuan.
7. Audit: sistem memeriksa konsistensi.
8. Export: hasilkan dokumen final.

## 9. Functional Requirements

**Foundation:** FR-001 registrasi · FR-002 login/logout · FR-003 kelola profil · FR-004 buat proyek ·
FR-005 ubah nama & deskripsi proyek · FR-006 hapus proyek dengan konfirmasi · FR-007 lihat daftar proyek ·
FR-008 simpan perubahan otomatis.

**Curriculum Hub:** FR-009 tentukan jenjang dan fase · FR-010 masukkan CP · FR-011 buat TP ·
FR-012 hubungkan TP dengan CP · FR-013 ubah dan hapus TP · FR-014 sistem menyimpan sumber dan versi referensi.

**Module Builder:** FR-015 buat modul kosong · FR-016 generate modul dengan AI · FR-017 pilih bagian yang
dihasilkan · FR-018 edit hasil AI · FR-019 generate ulang bagian tertentu · FR-020 simpan draft dan versi modul.

**Learning Designer:** FR-021 tambah aktivitas · FR-022 ubah urutan · FR-023 atur durasi ·
FR-024 hubungkan aktivitas dengan TP · FR-025 sistem menghitung total waktu.

**Assessment Lab:** FR-026 buat instrumen asesmen · FR-027 generate soal dengan AI · FR-028 edit soal ·
FR-029 tambah kunci jawaban · FR-030 buat rubrik · FR-031 hubungkan instrumen dengan TP.

**Module Auditor:** FR-032 periksa kelengkapan modul · FR-033 hubungan TP–aktivitas ·
FR-034 hubungan TP–asesmen · FR-035 alokasi waktu · FR-036 tampilkan temuan dan rekomendasi.

**Document Engine:** FR-037 ekspor DOCX · FR-038 ekspor PDF · FR-039 pratinjau dokumen ·
FR-040 pertahankan struktur heading, tabel, dan format dasar.

## 10. AI System Requirements

**AI bertugas:** membantu menyusun modul; memberi rekomendasi kegiatan; menghasilkan soal; menyusun
rubrik; memberi alternatif metode; membantu audit kualitas; membantu menghasilkan materi pendukung.

**AI tidak boleh:** mengarang dokumen resmi kurikulum; mengubah CP/TP yang sudah disetujui tanpa izin;
menganggap rekomendasinya pasti benar; menghapus konten pengguna secara otomatis; menimpa dokumen
final tanpa persetujuan; menghasilkan referensi palsu.

**Alur generasi:** input pengguna → validasi kelengkapan data → ambil konteks proyek → susun prompt →
AI menghasilkan output terstruktur → validasi struktur output → tampil sebagai draft →
pengguna menyetujui atau mengedit → hasil disimpan.

**Arsitektur AI:** abstraksi provider; pisahkan prompt templates, provider configuration, AI generation
service, output schemas, validation, generation history.
Setiap hasil AI menyimpan: jenis generasi, waktu, input, model/provider, status validasi, status persetujuan.

**Evaluasi kualitas:** uji dengan contoh Informatika nyata (Fase E, materi variabel, alokasi 2 JP, TP
terukur, aktivitas, asesmen sesuai). Evaluasi: ketepatan konsep, keterukuran tujuan, relevansi kegiatan,
kelayakan waktu, kualitas bahasa.

## 11. Arsitektur Sistem

Modular Monolith (mudah dikembangkan sendiri, deployment sederhana, mudah dipahami, tetap bisa
berkembang). Stack lengkap ada di ARCHITECTURE.md.

## 12. Database Requirements

Entity inti: users, profiles, projects, curriculum_versions, curriculum_references, learning_outcomes,
learning_objectives, modules, module_sections, activities, activity_objectives, assessments,
assessment_items, rubrics, audits, ai_generations, document_exports.

Prinsip: UUID sebagai identifier; relasi kepemilikan; RLS; tidak ada API key di frontend; timestamp
created/updated; bedakan draft dan konten yang disetujui; soft delete bila perlu; simpan versi
kurikulum dan sumber referensi. Skema rinci, relasi, indeks, dan migration ditentukan **sebelum**
fitur utama dibangun.

## 13. UI/UX Requirements

- **Gaya:** premium SaaS, modern, minimal, profesional, bersih, berorientasi produktivitas.
- **Warna:** Primary `#4338CA` · Secondary `#2563EB` · Accent `#8B5CF6` · Background `#F8FAFC` ·
  Surface `#FFFFFF` · Text `#172033` · Border `#E2E8F0`.
- **Tipografi:** Inter. **Radius:** 10–16px.
- **Navigasi utama:** Dashboard, My Projects, Curriculum Hub, Module Builder, Learning Designer,
  Assessment Lab, LKPD Studio, Media Studio, Teaching Simulator, Module Auditor, Settings.
  **Untuk MVP, modul yang belum tersedia disembunyikan atau ditampilkan sebagai "segera hadir", bukan tombol yang tidak berfungsi.**
- **Module Builder layout:** Left panel (navigasi bagian modul, status kelengkapan) · Center
  (editor, form, pratinjau) · Right panel (AI Assistant, referensi kurikulum, validasi, rekomendasi).
- **Responsif:** desktop, laptop, tablet, smartphone. Prioritas pengeditan di desktop; fungsi utama
  harus dapat diakses dari smartphone.

## 14. Non-Functional Requirements

- **Performance:** halaman responsif, interaksi tidak lambat, loading data dioptimalkan, proses AI
  menampilkan status loading, tidak ada permintaan AI berulang tanpa kebutuhan.
- **Security:** auth aman, authorization per pengguna, RLS, secret API hanya di server, validasi
  input, proteksi akses lintas akun, rate limiting endpoint AI.
- **Reliability:** autosave dengan indikator, penanganan kegagalan AI dan ekspor, riwayat generasi,
  draft tidak hilang saat error.
- **Accessibility:** kontras memadai, navigasi keyboard, label input jelas, komponen konsisten, heading benar.
- **Maintainability:** kode modular, TypeScript, validasi skema, dokumentasi teknis, testing fitur
  inti, naming konsisten, tidak menumpuk logika di satu file.

## 15. Aturan UX & Produk

1. Pengguna tahu kapan konten sedang disimpan.
2. Hasil AI selalu berstatus draft sampai disetujui.
3. Pengguna dapat membatalkan perubahan penting.
4. Data yang sudah disetujui tidak boleh ditimpa diam-diam.
5. AI harus memahami konteks proyek.
6. Sistem menampilkan sumber ketika menggunakan referensi kurikulum.
7. Pesan error menjelaskan masalah dan tindakan yang dapat dilakukan.
8. Setiap fitur punya kondisi kosong, loading, success, dan error.
9. Pengguna dapat mengedit konten tanpa bergantung pada AI.
10. Sistem menghindari pengulangan input yang sudah tersimpan.

## 16. Roadmap (estimasi ±10 minggu, 3–5 jam efektif/hari)

> Catatan: urutan implementasi yang mengikat ada di ARCHITECTURE.md bagian 9 (10 phase).
> Tabel ini hanya peta waktu produk.

| Fase PRD | Minggu | Isi | Output |
|---|---|---|---|
| 0 Product Foundation | 1 | Finalisasi PRD, arsitektur, GitHub, design system, Next.js, Supabase, DB awal | Aplikasi dasar berjalan |
| 1 Foundation | 2 | Auth, dashboard, profile, project management, autosave dasar | Pengguna dapat membuat dan mengelola proyek |
| 2 Curriculum Hub | 3 | Input CP, TP, relasi CP–TP, fase & kelas, referensi kurikulum | Data pembelajaran tersimpan |
| 3 Module Builder | 4–5 | Form modul, struktur bagian, AI integration, generate per bagian, edit & simpan, riwayat | Modul ajar dapat dibuat dan diedit |
| 4 Learning Designer & Assessment | 6–7 | Activity builder, alokasi waktu, TP mapping, assessment builder, question editor, rubrik | Perangkat pembelajaran terhubung |
| 5 Module Auditor & Export | 8–9 | Rule-based audit, temuan & rekomendasi, document template, DOCX, PDF | Modul dapat diperiksa dan diekspor |
| 6 Testing & Deployment | 10 | Integration & security testing, UI refinement, bug fixing, dokumentasi, deployment | MVP online |

## 17. Acceptance Criteria MVP

- **Foundation:** daftar & login; buat proyek; data tersimpan benar; **data tidak dapat diakses pengguna lain**.
- **Curriculum:** input CP dan TP; TP dapat dikaitkan dengan CP; referensi & sumber tercatat.
- **Module Builder:** AI menghasilkan modul dari input; hasil AI berstruktur valid; pengguna dapat mengedit; hasil tidak hilang setelah disimpan.
- **Learning Designer:** tambah & urutkan aktivitas; durasi dihitung benar; aktivitas terhubung ke TP.
- **Assessment Lab:** buat & edit soal; kunci jawaban & rubrik tersimpan; instrumen terkait TP.
- **Auditor:** menemukan komponen belum lengkap; mendeteksi beberapa ketidaksesuaian; rekomendasi disertai penjelasan.
- **Document Engine:** DOCX dapat dibuka; PDF dapat dibaca; struktur utama dipertahankan; dokumen layak jadi draft perangkat pembelajaran.

## 18. Testing Strategy (end-to-end)

Test case: **Pembelajaran Variabel Informatika** — Jenjang SMA, Fase E, materi Variabel, alokasi 2 JP,
TP: "Peserta didik mampu menjelaskan konsep variabel dan mengidentifikasi penggunaan variabel dalam
program sederhana."

Langkah: buat proyek → masukkan CP dan TP → generate modul → periksa kebenaran konsep → susun kegiatan →
buat asesmen → jalankan Module Auditor → periksa rekomendasi → ekspor DOCX dan PDF → buka hasil ekspor
dan evaluasi format.

Produk belum berhasil hanya karena menghasilkan teks. Dokumen harus masuk akal secara pedagogis dan
dapat digunakan setelah ditinjau guru.

## 19. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| AI menghasilkan informasi salah | Validasi dan human review |
| CP tidak akurat | Referensi resmi dan input pengguna |
| Scope terlalu besar | Fokus pada MVP |
| Solo developer kewalahan | Prioritas fitur dan milestone |
| Integrasi AI mahal | Batasi penggunaan dan ukur biaya |
| DOCX berantakan | Template dan pengujian dokumen |
| Database sulit dikembangkan | Schema terencana dan migration |
| Kode hasil AI sulit dipahami | Review dan refactoring |
| Fitur tidak saling terhubung | Satu sumber data proyek |
| Ketergantungan pada provider | Provider abstraction |

## 20. Metrik Produk

Activation (proyek pertama, CP/TP terisi) · Completion (modul dihasilkan, alur sampai ekspor) ·
Quality (% modul lolos pemeriksaan dasar, temuan audit diperbaiki, penilaian guru) ·
Efficiency (waktu per modul, jumlah revisi, kemudahan vs alur manual).
Target numerik ditentukan setelah pengujian dengan pengguna nyata; jangan menetapkan angka tanpa baseline.

## 21. Model Bisnis (belum fokus MVP)

Free tier dengan batas AI, premium individual, paket sekolah/institusi/PPG, layanan template.
Keputusan harga setelah validasi kebutuhan pengguna.

## 22. Definition of Done

Fitur selesai hanya jika: (1) kebutuhan didefinisikan, (2) UI dibuat, (3) logika berjalan, (4) data
tersimpan benar, (5) validasi input ada, (6) loading & error state ada, (7) pengujian dasar berhasil,
(8) tidak merusak fitur lain, (9) kode di-commit ke GitHub, (10) dokumentasi diperbarui bila perlu.

## 23. Strategi Produk

Jangka pendek: alat kerja yang benar-benar membantu guru Informatika menyusun perangkat dari awal
sampai dokumen siap ditinjau. Jangka panjang: ekosistem digital siklus kerja guru.
Tahap: 1 Build the Foundation → 2 Connect the Learning Workflow → 3 Integrate AI Intelligence →
4 Expand the Teaching Workspace → 5 Build the Education Ecosystem.

Prinsip penutup: TEACHING OS bukan sekadar AI pembuat modul ajar. Ia adalah workspace yang membantu
guru merancang pembelajaran secara sistematis, mengambil keputusan pedagogis lebih baik, dan
menghasilkan perangkat pembelajaran yang saling terhubung.
