# AI GUIDELINES — TEACHING OS

Aturan membangun dan memakai fitur AI. Berlaku untuk Phase 5 dan semua fitur yang memanggil LLM.
Turunan PRD §10 dan ARCHITECTURE bagian 5.

## 1. Prinsip

1. AI adalah asisten; guru yang memutuskan. Semua hasil AI berstatus **draft** sampai disetujui.
2. AI tidak pernah menjadi sumber kebenaran: tidak mengarang CP, regulasi, atau referensi.
3. Semua panggilan AI terjadi di server, lewat interface `AIProvider`.
4. Hasil AI hanya disimpan ke konten final setelah lolos validasi schema **dan** disetujui pengguna.

## 2. Provider (keputusan D6, bisa diganti pemilik)

- Kode bisnis hanya bergantung pada interface:
  ```ts
  interface AIProvider {
    name: string
    generateText(req: TextRequest): Promise<TextResult>
    generateStructured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>>  // memakai schema Zod
    checkAvailability(): Promise<boolean>
  }
  ```
- Implementasi awal: **satu** provider saja, dipilih lewat env `AI_PROVIDER` dan `AI_MODEL`. Default yang
  diusulkan: Anthropic (Claude) karena mendukung output terstruktur dengan baik dan bahasa Indonesia.
  Jika pemilik memilih provider lain, cukup ganti implementasi di `services/ai/providers/`.
- Jangan menulis kode khusus-provider di luar `services/ai/providers/`.
- API key hanya di env server (`AI_API_KEY`), tanpa awalan `NEXT_PUBLIC_`.
- Model, timeout, dan batas token adalah konfigurasi, bukan angka yang ditanam di kode.

## 3. Struktur kode

```
src/services/ai/
  providers/   implementasi AIProvider
  prompts/     template prompt, satu file per generation_type, ber-versi
  schemas/     schema Zod output per generation_type / section_type
  generators/  orkestrasi pipeline per jenis generasi
  validators/  validasi tambahan di luar schema (lihat §5)
  types/
```

## 4. Pipeline (wajib berurutan)

1. Validasi input (Zod) dan kepemilikan proyek/modul.
2. Cek rate limit harian (`ai_usage_daily`); tolak dengan `RATE_LIMITED` jika lewat.
3. Bangun konteks dari **database**: identitas proyek, fase/kelas, alokasi waktu, CP, TP, karakteristik
   peserta didik, sarana, section lain yang sudah ada. Jangan percaya konteks dari klien.
4. Bangun prompt dari template ber-versi. Catat `prompt_version`.
5. Panggil provider dengan `generateStructured` + schema output.
6. Validasi schema; satu kali retry otomatis jika tidak valid; setelah itu `AI_INVALID_OUTPUT`.
7. Validasi tambahan (§5).
8. Simpan ke `ai_generations` (input, output, provider, model, prompt_version, status) dengan
   `approval_status = pending`.
9. Tampilkan sebagai **draft preview**. Pengguna: setujui, edit lalu setujui, atau tolak.
10. Hanya saat disetujui, konten ditulis ke `module_sections` (didahului snapshot versi bila section sudah `approved`).

Kegagalan di langkah mana pun tetap dicatat di `ai_generations` (`validation_status = failed`, `error_message`)
dan tidak menyentuh konten pengguna. UI menampilkan pesan yang menjelaskan apa yang bisa dilakukan.

## 5. Aturan konten pedagogis

Validator tambahan (rule-based, tanpa AI) memeriksa hasil sebelum ditampilkan:
- Tujuan pembelajaran dalam output berasal dari/selaras dengan TP proyek; AI tidak membuat kode TP baru.
- Total `duration_minutes` aktivitas yang dihasilkan tidak melebihi `allocation_minutes` proyek.
- Setiap butir soal yang dihasilkan menunjuk ke minimal satu TP proyek.
- Tidak ada URL atau kutipan referensi yang tidak berasal dari `curriculum_references` atau input pengguna.
  Section `references` hanya boleh diisi dari referensi yang ada, atau diberi label "perlu diverifikasi guru".
- Bahasa Indonesia baku; istilah Informatika konsisten.

Prompt harus menginstruksikan: jangan mengarang sumber, nyatakan asumsi, dan beri alasan singkat untuk
rekomendasi penting (Explainable AI).

## 6. Privasi dan biaya

- Kirim ke provider hanya data yang dibutuhkan prompt. Jangan kirim email, NIP, nama sekolah, atau data
  profil kecuali memang bagian dari output yang diminta.
- Tidak ada panggilan AI otomatis berulang; setiap panggilan dipicu aksi pengguna.
- Catat penggunaan token per panggilan di `ai_generations.token_usage`.
- Batas harian per pengguna dikonfigurasi lewat env (`AI_DAILY_REQUEST_LIMIT`); angkanya diputuskan pemilik berdasarkan biaya nyata.

## 7. Evaluasi kualitas (PRD §10.5, §18)

Tetapkan satu **golden case**: Informatika, SMA, Fase E, materi Variabel, 2 JP, TP "Peserta didik mampu
menjelaskan konsep variabel dan mengidentifikasi penggunaan variabel dalam program sederhana."
Simpan input golden case di `tests/fixtures/` (berlabel contoh/test, bukan data kurikulum resmi).
Test otomatis memeriksa **bentuk** (schema lolos, durasi tidak melebihi alokasi, soal terpetakan ke TP);
**kebenaran konsep dan kualitas bahasa diperiksa manusia** (pemilik) pada tiap perubahan prompt.

## 8. Versi prompt

Setiap template punya `PROMPT_VERSION` (mis. `module_section.v1`). Mengubah teks prompt = menaikkan versi dan
mencatat alasan di DEVELOPMENT-LOG.md. Versi lama tetap bisa dilacak lewat `ai_generations.prompt_version`.
