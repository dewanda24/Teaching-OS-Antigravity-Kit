# Referensi Kurikulum — CP Informatika

Sumber: berkas **9._INFORMATIKA.pdf** yang diberikan pemilik proyek (10 halaman, dimulai dari
bagian "XI. Capaian Pembelajaran Informatika"; bagian awal regulasi tidak ada di berkas).
Data siap-seed: `data/curriculum/informatika-cp.json` (teks CP disalin persis dari sumber dan
diverifikasi otomatis terhadap PDF).

**Nomor, judul, dan tahun regulasi TIDAK tertera di berkas ini.** Pemilik harus mengisinya di
`curriculum_version` (field bertanda `TODO_PEMILIK`) sebelum data di-seed. Agent dilarang menebaknya.

## Hal yang perlu pemilik periksa terhadap dokumen asli

1. **Fase E hanya memuat 2 elemen** (2.1 Berpikir Komputasional, 2.2 Literasi Digital) di berkas ini,
   sedangkan Fase F memuat 4 elemen (+ 3.3 Analisis Data, 3.4 Algoritma dan Pemrograman).
   Padahal deskripsi elemen (bagian C) menyebut empat elemen untuk seluruh mata pelajaran, dan
   sumber sendiri menyatakan semua elemen harus tercakup. Mungkin memang begitu bunyi dokumennya,
   mungkin ada bagian yang tidak ikut terpotong di berkas ini. Mohon cek dokumen resmi utuh.
   Data tetap di-seed apa adanya; jangan ditambah dari ingatan.
2. **Judul Fase F** di sumber berbunyi "Pada akhir **Fase E**, murid memiliki kemampuan sebagai berikut"
   (tampak salah ketik; seharusnya Fase F). Teks itu tidak disimpan di data; hanya dicatat di sini.
3. **SMK tidak tercakup.** Berkas ini mengatur Fase D (SMP/MTs/Paket B) dan Fase E–F (SMA/MA/Paket C).
   PRD menyebut target "SMA/SMK". Selama CP untuk SMK belum diberikan, aplikasi hanya boleh menawarkan
   CP resmi untuk SMA; pengguna SMK memasukkan CP sendiri (created_by = pengguna).
4. Fase A, B, C: **tidak ditetapkan** (pembelajaran diintegrasikan dengan mata pelajaran lain).
5. Fase D ada di data dengan `in_mvp_scope: false`; jangan ditampilkan di MVP (proyek hanya fase E/F).

## Kode dan struktur data

| Fase | Kode | Elemen | In MVP |
|---|---|---|---|
| D | 1.1 | Berpikir Komputasional | tidak |
| D | 1.2 | Literasi Digital | tidak |
| E | 2.1 | Berpikir Komputasional | ya |
| E | 2.2 | Literasi Digital | ya |
| F | 3.1 | Berpikir Komputasional | ya |
| F | 3.2 | Literasi Digital | ya |
| F | 3.3 | Analisis Data | ya |
| F | 3.4 | Algoritma dan Pemrograman | ya |

Pemetaan ke database: satu entri = satu baris `learning_outcomes`
(`phase`, `element`, `description`, `source_reference`). `code` pada JSON adalah nomor butir di sumber;
simpan di `source_reference` (kolom `learning_outcomes` tidak punya kolom code, jangan menambah tanpa persetujuan).

## Empat elemen mata pelajaran (bagian C sumber)

Berpikir Komputasional · Literasi Digital · Analisis Data · Algoritma dan Pemrograman.
Semua elemen dicakup dalam pembelajaran, tetapi beban belajar (JP) per elemen tidak harus sama.
Menurut sumber, pencapaian CP dapat dilakukan dengan kasus tematik yang dipetakan ke konsep dan
praktik tiap elemen.

## Implikasi untuk fitur (sudah diterapkan di dokumen lain)

- **Section `profile_dimensions`** memakai **8 dimensi profil lulusan** menurut sumber:
  Keimanan dan Ketakwaan terhadap Tuhan YME, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi,
  Kemandirian, Kesehatan, Komunikasi. Jangan memakai daftar dimensi dari kurikulum lain.
- **Model pembelajaran** yang disebut sumber: inquiry-based, problem-based, project-based learning,
  dengan pendekatan **pembelajaran mendalam**. Daftar saran di UI harus memuat ketiganya.
- Sumber memakai istilah **"murid"**. PRD memakai "peserta didik". Untuk teks yang dihasilkan AI untuk
  guru, ikuti istilah yang dipakai pengguna; untuk kutipan CP, jangan diubah.
- Pembelajaran dapat **unplugged** (tanpa komputer) atau **plugged**; asesmen dan aktivitas tidak boleh
  mengasumsikan komputer selalu tersedia (cek `projects.facilities`).
- Pendidik dapat menentukan tema/kasus sesuai kondisi lokal.
- Kasus uji "Variabel" (PRD §18) bukan kutipan CP. TP-nya adalah contoh buatan, bukan data resmi;
  simpan hanya di `tests/fixtures/` berlabel contoh/test.
