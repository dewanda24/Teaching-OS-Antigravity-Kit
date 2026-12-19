-- supabase/seed.sql
-- Dihasilkan secara deterministik dari data/curriculum/informatika-cp.json (P3-T10).
-- HANYA memuat entri in_mvp_scope = true (Fase E & F) dengan created_by = null (read-only).
-- Teks description disalin PERSIS dari sumber resmi; JANGAN diubah manual.

begin;

insert into public.curriculum_versions (
  id, name, version, effective_year, source_name, source_url, created_by
) values (
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Capaian Pembelajaran Mata Pelajaran Informatika',
  '046/H/KR/2025',
  2025,
  'Keputusan Kepala BSKAP Kemendikdasmen Nomor 046/H/KR/2025 tentang Capaian Pembelajaran pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
  'https://kurikulum.kemendikdasmen.go.id',
  null
) on conflict (id) do nothing;

insert into public.curriculum_references (
  id, curriculum_version_id, title, reference_type, source_name, source_url, page_or_section, note, created_by
) values (
  'da2580b2-3d40-5d53-a065-0619720431eb',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Capaian Pembelajaran Mata Pelajaran Informatika (046/H/KR/2025)',
  'regulation',
  'Keputusan Kepala BSKAP Kemendikdasmen Nomor 046/H/KR/2025 tentang Capaian Pembelajaran pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
  'https://kurikulum.kemendikdasmen.go.id',
  'Bagian XI. Capaian Pembelajaran Informatika (Fase E–F)',
  '9._INFORMATIKA.pdf (10 halaman, dimulai dari bagian XI. Capaian Pembelajaran Informatika)',
  null
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  'f806a270-1ac7-54dc-80df-ab83bed85559',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'E',
  'Berpikir Komputasional',
  'Memahami konsep struktur data dan algoritma standar; menerapkan proses komputasi yang dilakukan manusia secara mandiri atau berkelompok untuk mendapatkan data yang berkualitas; menerapkan algoritma dan struktur data standar untuk menghasilkan berbagai solusi dalam menyelesaikan persoalan; menuliskan solusi rancangan program sederhana dalam format pseudocode yang dekat dengan bahasa komputer; memahami model dan menyimulasikan dinamika Input-Process-Output dalam sebuah komputer Von Neumann, serta memahami peran sistem operasi.',
  'Capaian Pembelajaran Informatika, bagian XI.D.2.1 (Fase E, elemen Berpikir Komputasional)'
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  '8ee89987-8211-5fc3-a16c-ac04ff6fc3be',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'E',
  'Literasi Digital',
  'Memahami penggunaan mesin pencari dengan variabel yang lebih banyak; mengetahui ekosistem periksa fakta untuk memilah fakta dan bukan; menggunakan cara membaca lateral untuk mengevaluasi berbagai informasi digital; memahami pemanfaatan perangkat teknologi yang lebih beragam untuk pengolah dokumen, lembar kerja, dan presentasi; memahami konsep dan penerapan serta konfigurasi keamanan dasar untuk konektivitas jaringan data lokal dan internet baik kabel maupun nirkabel; memahami pemanfaatan media digital untuk produksi dan diseminasi konten, partisipasi dan kolaborasi; menghargai hak atas kekayaan intelektual, mengenal profesi bidang Informatika, memahami penerapan digitalisasi budaya Indonesia, menyaring konten negatif di dunia digital; menerapkan pengelolaan kata sandi dengan manajer kata sandi, dan menerapkan autentikasi dua langkah secara sederhana, serta menerapkan konfigurasi privasi dan keamanan pada akun platform digital.',
  'Capaian Pembelajaran Informatika, bagian XI.D.2.2 (Fase E, elemen Literasi Digital)'
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  'eaec95b5-2a77-55d0-8b87-0dee51def110',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'F',
  'Berpikir Komputasional',
  'Memahami alur proses pengembangan program atau produk teknologi digital; menganalisis persoalan yang bisa menghasilkan lebih dari satu solusi dengan pemahamannya terhadap beberapa strategi algoritmik untuk menghasilkan beberapa alternatif solusi dari satu persoalan dengan memberikan justifikasi efisiensi, kelebihan, dan keterbatasan dari setiap alternatif solusi; mampu memilih dan menerapkan solusi terbaik, paling efisien, dan optimal dengan merancang struktur data yang lebih kompleks dan abstrak; serta mengenali berbagai model jaringan komputer serta mampu melakukan pengiriman data antar perangkat dalam jaringan komputer dan troubleshooting permasalahan jaringan komputer.',
  'Capaian Pembelajaran Informatika, bagian XI.D.3.1 (Fase F, elemen Berpikir Komputasional)'
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  '12b32224-718f-511e-bfec-34d9f0eecb96',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'F',
  'Literasi Digital',
  'Memahami penggunaan mesin pencari untuk melakukan riset; mengevaluasi kebenaran konten menggunakan verifikasi teks, gambar, dan video; menggunakan cara membaca lateral untuk mengevaluasi informasi digital yang kompleks; merancang kebutuhan sistem komputer sesuai kebutuhan pengguna; memahami konsep dan penerapan serta konfigurasi keamanan lanjut untuk konektivitas jaringan data lokal dan internet baik kabel maupun nirkabel; mengkreasi konten digital dengan peralatan dan metode yang bervariasi; memahami hukum dan perundang-undangan terkait isu digital di Indonesia; memahami pemanfaatan teknologi digital dalam demokrasi; menerapkan pengelolaan kata sandi dengan manajer kata sandi dan autentikasi dua langkah dengan beragam moda; serta memahami pemanfaatan platform loka pasar, perbankan digital, dompet digital beserta aspek keamanannya.',
  'Capaian Pembelajaran Informatika, bagian XI.D.3.2 (Fase F, elemen Literasi Digital)'
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  '3d085719-1457-513f-8b65-f73304c89ace',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'F',
  'Analisis Data',
  'Memanfaatkan sumber data yang terbuka, terpercaya, dan legal untuk mengolah data untuk pengambilan keputusan dan prediksi secara efektif, efisien, dan optimal tanpa atau dengan komputer.',
  'Capaian Pembelajaran Informatika, bagian XI.D.3.3 (Fase F, elemen Analisis Data)'
) on conflict (id) do nothing;

insert into public.learning_outcomes (
  id, curriculum_version_id, subject, phase, element, description, source_reference
) values (
  '9cccdb2d-475b-5568-8a69-9e64d33ecb80',
  '4e0ebbc9-13d8-551e-945b-3e9c393323b0',
  'Informatika',
  'F',
  'Algoritma dan Pemrograman',
  'Memahami konsep strategi algoritmik; mengembangkan program komputer terstruktur dalam notasi algoritma atau notasi lain berdasarkan strategi algoritmik yang tepat; mengembangkan, melakukan pemeliharaan, dan penyempurnaan algoritma standar ke dalam kode sumber program dengan memperhatikan kualitasnya; merancang dan mengimplementasikan sebuah program yang menggunakan struktur data kompleks dan tepat menggunakan library atau perangkat yang tersedia.',
  'Capaian Pembelajaran Informatika, bagian XI.D.3.4 (Fase F, elemen Algoritma dan Pemrograman)'
) on conflict (id) do nothing;

commit;
