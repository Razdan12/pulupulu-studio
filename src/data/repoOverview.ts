export interface WorkflowStep {
  step: number;
  title: string;
  shortTitle: string;
  command: string;
  summary: string;
  artifactIn: string;
  artifactOut: string;
  gateNote: string;
}

export interface QualityGate {
  id: string;
  name: string;
  command: string;
  proves: string;
  onFailure: string;
  category: 'Preflight' | 'Konten' | 'Audio' | 'Delivery';
}

export interface RenderTrap {
  id: string;
  symptom: string;
  cause: string;
  fix: string;
  impact: 'Tinggi' | 'Kritis';
}

export interface HardRule {
  index: string;
  rule: string;
  reason: string;
}

export interface CapabilityItem {
  title: string;
  detail: string;
  supported: boolean;
}

export const REPO_META = {
  repoName: 'Alucard0x1/pulupulu-motion',
  repoUrl: 'https://github.com/Alucard0x1/pulupulu-motion.git',
  license: 'MIT (2026)',
  rendererCli: 'huashu-motion@0.5.1 (perintah: om)',
  coreParadigm: 'Film adalah halaman web (HTML + GSAP) yang dirender frame-by-frame di Chrome lokal lalu di-mux ke MP4 lewat FFmpeg.',
  stats: [
    { label: 'Resep Gaya Seni', value: '57', note: '36 produksi terukur · 18 riset · 3 ekstensi' },
    { label: 'Grammar Animasi', value: '9', note: '3 teknis (t1–t3) · 6 editorial (y1–y6)' },
    { label: 'Skrip Audit & TTS', value: '29', note: 'Python QA, DeepSeek TTS & delivery gate' },
    { label: 'Contoh Prompt', value: '41', note: 'Siap pakai lintas 8 kategori produksi' },
  ],
};

export const CAPABILITIES: CapabilityItem[] = [
  {
    title: 'Tipografi Kinetik & Kartu Bab',
    detail: 'Judul besar, angka penghitung, kutipan editorial, dan struktur bab yang mendarat tepat di ketukan suara.',
    supported: true,
  },
  {
    title: 'Film Explainer Terukur',
    detail: 'Satu beat, satu kalimat, satu visual utama yang disinkronkan dari durasi audio terukur, bukan tebakan.',
    supported: true,
  },
  {
    title: 'Data Stories & Peta SVG',
    detail: 'Grafik batang, garis, area, perbandingan angka jujur dari nol, dan peta vektor yang digambar secara progresif.',
    supported: true,
  },
  {
    title: 'Film Peluncuran & UI Produk',
    detail: 'Antarmuka sebagai ilustrasi, kartu fitur melayang dengan pegas ringan, dan b-roll dari bentuk geometris.',
    supported: true,
  },
  {
    title: 'Film Gaya Seni (57 Resep)',
    detail: 'Rendering prosedural Canvas/SVG untuk Bauhaus, ukiyo-e, Ghibli, vaporwave, 8-bit, hingga lukisan gua.',
    supported: true,
  },
  {
    title: 'Revisi Point-to-Edit (om studio)',
    detail: 'Pratinjau lokal di browser: klik elemen yang kurang tepat, agen memperbaikinya secara presisi lalu render ulang.',
    supported: true,
  },
  {
    title: 'Cuplikan Video Nyata / Stock Footage',
    detail: 'Ditolak tegas. Menggambar tiruan materi arsip dianggap masalah keaslian sumber, bukan pilihan gaya.',
    supported: false,
  },
  {
    title: 'Wajah Manusia Asli & Lip-Sync',
    detail: 'Tidak mendukung kemiripan wajah asli, anatomi tubuh realistis bersendi penuh, atau sinkronisasi bibir.',
    supported: false,
  },
  {
    title: 'Gerakan Fisik Tubuh Berkelanjutan',
    detail: 'Aksi fisik kompleks pada tubuh manusia/hewan berada di luar kekuatan vektor datar dan GSAP.',
    supported: false,
  },
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: 1,
    title: 'Menyusun Brief Terstruktur',
    shortTitle: 'Brief',
    command: 'om grab <url> · om swatch',
    summary: 'Menetapkan subjek, audiens, platform & rasio, bahasa, serta mode narasi. Jika ada versi lama yang ditolak, path dan alasannya wajib dicatat sebagai larangan eksplisit beserta uji pembuktiannya.',
    artifactIn: 'Permintaan pengguna & referensi visual (opsional)',
    artifactOut: 'Brief produksi & daftar larangan terukur',
    gateNote: 'Wajib menolak subjek kosong dan meluruskan referensi gaya sebelum menulis kode.',
  },
  {
    step: 2,
    title: 'Storyboard Sebelum HTML',
    shortTitle: 'Storyboard',
    command: 'python scripts/audit_numbers.py beats.json',
    summary: 'Satu beat = satu kalimat = satu shot. Memisahkan kolom say (teks yang dibacakan suara) dan caption (teks di layar memakai angka digit seperti 05/1995 atau 10 days).',
    artifactIn: 'Brief produksi tervalidasi',
    artifactOut: 'beats.json (say + caption per beat) & MANIFEST.md',
    gateNote: 'audit_numbers.py memastikan tidak ada angka dieja huruf yang bocor ke caption layar.',
  },
  {
    step: 3,
    title: 'Sintesis Narasi & Pengukuran Durasi',
    shortTitle: 'Narasi & Ukur',
    command: 'python scripts/deepseek_voice.py beats beats.json film/assets/voice.wav --voice stella --timeline timeline.json',
    summary: 'Audio disintesis terlebih dahulu lalu diukur per frasa. Durasi film mengikuti hasil pengukuran bicara, bukan sebaliknya. Jika terlalu panjang, potong naskah — jangan pernah mempercepat tempo suara.',
    artifactIn: 'beats.json',
    artifactOut: 'voice.wav & timeline.json (timestamp akurat per beat)',
    gateNote: 'deepseek_voice.py gate memverifikasi tiap frasa lewat ASR dan memeriksa clipping di atas 0 dBFS.',
  },
  {
    step: 4,
    title: 'Membangun Halaman Film (HTML + GSAP)',
    shortTitle: 'Bangun HTML',
    command: 'om check . · python scripts/lang-audit.py film/index.html --lang id',
    summary: 'Membangun adegan berbasis timeline.json dengan atribut kontrak data-*. Ikon diambil dari satu famili vektor konsisten (bukan digambar asal) dan aset bergambar dikomisi lalu dipasang sebagai panel.',
    artifactIn: 'timeline.json, materials.md, aset visual',
    artifactOut: 'film/index.html + aset lokal terverifikasi',
    gateNote: 'lang-audit.py memeriksa seluruh teks termasuk literal di dalam blok <script>.',
  },
  {
    step: 5,
    title: 'Inspeksi Still Frame Sebelum Render',
    shortTitle: 'Cek Still',
    command: 'om still . --at 2 --at 12 --at 24',
    summary: 'Mengambil tangkapan frame pada titik kunci sebelum membuang waktu merender ratusan hingga ribuan frame. Memperbaiki frame butuh detik; memperbaiki film 1 menit butuh render penuh.',
    artifactIn: 'film/index.html',
    artifactOut: 'Contact sheet still frame per adegan',
    gateNote: 'Menangkap frame hitam, kontras gagal, atau teks terpotong sejak dini.',
  },
  {
    step: 6,
    title: 'Render Deterministik Frame-by-Frame',
    shortTitle: 'Render',
    command: 'om render . --chunk 60 --software',
    summary: 'Chrome headless merender frame secara deterministik (bukan real-time capture). Untuk film >2 menit, render per shot dengan cache terpisah dan worker paralel (2 worker optimal 4,3x lebih cepat).',
    artifactIn: 'film/index.html terverifikasi',
    artifactOut: 'out/film-vN.mp4 (video bersih tanpa stutter)',
    gateNote: 'Wajib stempel data-om-signature="off" agar watermark tool tidak muncul di frame akhir.',
  },
  {
    step: 7,
    title: 'Mixing Audio, Ducking & Explicit Mux',
    shortTitle: 'Mix & Mux',
    command: 'python scripts/deliver_check.py --video out/film-vN.mp4 --audio assets/mix.wav --out out/final.mp4',
    summary: 'Musik latar di-duck sekitar 12 dB saat narasi berbicara, dinormalisasi dua tahap ke -16 LUFS / -1.5 dBTP, lalu digabung dengan stream-copy video memakai -map 0:v:0 -map 1:a:0.',
    artifactIn: 'Video hasil render + voice.wav + musik/SFX',
    artifactOut: 'out/final.mp4',
    gateNote: 'Mencegah bug klasik -shortest tanpa map yang menghilangkan suara narasi.',
  },
  {
    step: 8,
    title: 'Audit File & Verifikasi Gerak Nyata',
    shortTitle: 'Audit & QA',
    command: 'python scripts/video_audit.py out/final.mp4 && om qa out/final.mp4',
    summary: 'Memeriksa integritas dekode, frame beku, keheningan panjang, EBU R128 loudness, frame hitam, dan single-frame pops. review_pack.py mengukur apakah minimal >2% piksel berubah per beat 0,4 detik.',
    artifactIn: 'out/final.mp4 & timeline.json',
    artifactOut: 'Laporan QA, triptych diff & strip 8 fps',
    gateNote: 'video_fixtures.py menguji 7 klip rusak sengaja agar gerbang QA terbukti diskriminatif.',
  },
  {
    step: 9,
    title: 'Pengiriman & Paket Revisi',
    shortTitle: 'Delivery',
    command: 'om share · om export html · om studio',
    summary: 'Menyerahkan MP4 final (disertai preview <=13 MB untuk chat), kredit lisensi aset di end card, serta membuka om studio bila pengguna ingin revisi tunjuk-dan-ubah.',
    artifactIn: 'out/final.mp4 lolos seluruh gate',
    artifactOut: 'MP4 final, preview ringan, paket HTML/GIF',
    gateNote: 'Laporan jujur atas aset yang digambar vs bersumber asli serta catatan QA.',
  },
];

export const HARD_RULES: HardRule[] = [
  {
    index: '01',
    rule: 'Caption layar = kalimat yang diucapkan persis',
    reason: 'Satu-satunya perbedaan yang diizinkan hanyalah notasi angka: layar menampilkan digit ringkas (502, 05/1995), sedangkan narasi mengucapkannya sebagai kata.',
  },
  {
    index: '02',
    rule: 'Ukur audio dulu sebelum menyusun visual',
    reason: 'Timeline yang ditebak manual akan meleset dari suara dalam tiga beat pertama. timeline.json adalah satu-satunya sumber kebenaran durasi.',
  },
  {
    index: '03',
    rule: 'Jangan pernah memadatkan bicara demi angka bulat',
    reason: 'Memaksa naskah 70 detik masuk ke 60,0 detik membuat suara tergesa-gesa. Durasi boleh dinegosiasi; keterbacaan ritme tidak.',
  },
  {
    index: '04',
    rule: 'Mux video dan audio dengan mapping stream eksplisit',
    reason: 'om render menyematkan trek musik bawaan; memakai flag -shortest tanpa -map 0:v:0 -map 1:a:0 sering mempertahankan musik dan membuang suara narasi.',
  },
  {
    index: '05',
    rule: 'Audit bahasa dilakukan secara mekanis, bukan mata',
    reason: 'Template seni sering menyisakan string bahasa lain di dalam kode <script>. lang-audit.py memblokir build jika satu kata asing pun lolos.',
  },
  {
    index: '06',
    rule: 'Hindari raster ulang SVG raksasa setiap frame',
    reason: 'Menggerakkan atau men-scale strip SVG 4400 px penuh setiap frame melumpuhkan Chrome headless. Gerakkan prop kecil atau layer bitmap ter-cache.',
  },
];

export const QUALITY_GATES: QualityGate[] = [
  {
    id: 'doctor',
    name: 'Preflight Lingkungan',
    command: 'python scripts/doctor.py',
    proves: 'Node >= 22, Google Chrome, FFmpeg di PATH, dan Python 3.9+ siap digunakan.',
    onFailure: 'Hentikan proses dan laporkan dependensi lokal yang belum terpasang.',
    category: 'Preflight',
  },
  {
    id: 'check',
    name: 'Kontrak Halaman Komposisi',
    command: 'om check .',
    proves: 'Atribut kontrak data-* valid dan tidak ada referensi file lokal yang hilang.',
    onFailure: 'Perbaiki struktur HTML dan path aset sebelum menjalankan render.',
    category: 'Preflight',
  },
  {
    id: 'lang-audit',
    name: 'Gerbang Satu Bahasa',
    command: 'python scripts/lang-audit.py film/index.html --lang id',
    proves: 'Tidak ada teks bahasa asing tersisa, termasuk string literal di dalam <script>.',
    onFailure: 'Terjemahkan seluruh baris yang ditandai lalu jalankan ulang audit.',
    category: 'Konten',
  },
  {
    id: 'audit-numbers',
    name: 'Audit Notasi Angka',
    command: 'python scripts/audit_numbers.py beats.json',
    proves: 'Tidak ada nama bulan atau angka terucap yang bocor ke kolom caption layar.',
    onFailure: 'Ubah caption menjadi digit (mis. 05/1995) sambil menjaga teks say tetap alami.',
    category: 'Konten',
  },
  {
    id: 'audit-assets',
    name: 'Audit Kepadatan Aset',
    command: 'python scripts/audit_assets.py MANIFEST.md --min 10',
    proves: 'Setiap adegan mendefinisikan minimal 10 aset unik tanpa daur ulang malas antar adegan.',
    onFailure: 'Tambahkan elemen visual spesifik atau gabungkan adegan yang terlalu tipis.',
    category: 'Konten',
  },
  {
    id: 'voice-gate',
    name: 'Verifikasi ASR Suara',
    command: 'python scripts/deepseek_voice.py gate beats.json --voice stella',
    proves: 'Setiap frasa TTS ditranskripsi ulang oleh ASR sesuai kata aslinya tanpa terpotong.',
    onFailure: 'Tulis ulang frasa yang sulit diucapkan; jangan pernah kirim fragmen rusak.',
    category: 'Audio',
  },
  {
    id: 'deliver-check',
    name: 'Mux & Validasi File Final',
    command: 'python scripts/deliver_check.py out/film.mp4 --timeline timeline.json',
    proves: 'Resolusi, frame rate, durasi audio, true peak (<= -1.5 dBTP), dan stream video valid.',
    onFailure: 'Lakukan re-mux dengan mapping eksplisit atau normalisasi loudnorm dua tahap.',
    category: 'Delivery',
  },
  {
    id: 'video-audit',
    name: 'Sweep Bytes Menyeluruh',
    command: 'python scripts/video_audit.py out/film.mp4 --static-camera',
    proves: 'Lolos uji decode, freeze hold, dead air, EBU R128 loudness (-16 LUFS), dan black spans.',
    onFailure: 'Perbaiki adegan bermasalah pada timestamp tepat yang dilaporkan skrip.',
    category: 'Delivery',
  },
  {
    id: 'qa-pops',
    name: 'Deteksi Single-Frame Pop',
    command: 'om qa out/film.mp4',
    proves: 'Tidak ada elemen yang berkedip 1 frame secara tidak sengaja di sepanjang durasi.',
    onFailure: 'Cari elemen dengan keyframe tumpang tindih atau z-index melompat.',
    category: 'Delivery',
  },
];

export const RENDER_TRAPS: RenderTrap[] = [
  {
    id: 'raw-svg-div',
    symptom: 'Adegan tampil kosong atau hitam tanpa pesan error apa pun.',
    cause: 'Menulis tag <g>, <rect>, atau <path> langsung ke dalam <div> tanpa pembungkus <svg viewBox>.',
    fix: 'Bungkus setiap fragmen vektor di dalam elemen <svg viewBox="..."> miliknya sendiri.',
    impact: 'Kritis',
  },
  {
    id: 'fe-turbulence',
    symptom: 'Render macet di frame 1 atau kecepatan jatuh drastis di bawah 1 fps.',
    cause: 'Menggunakan filter feTurbulence secara per-frame di SVG inline atau latar CSS, maupun drop-shadow pada layer yang bertransformasi.',
    fix: 'Panggang (bake) tekstur noise dan bayangan menjadi ubin PNG statis sekali saja, lalu animasikan <div> pembungkusnya.',
    impact: 'Kritis',
  },
  {
    id: 'repeat-infinite',
    symptom: 'Film 87 detik diam-diam membengkak menjadi 117 detik atau gagal selesai.',
    cause: 'Memakai repeat: -1 pada tween GSAP yang membuat timeline dianggap tak berhingga oleh renderer.',
    fix: 'Hitung jumlah putaran secara eksplisit sesuai total durasi timeline.json (repeat: N).',
    impact: 'Kritis',
  },
  {
    id: 'stale-chrome',
    symptom: 'Semua render timeout di frame pertama, termasuk template kosong bawaan CLI.',
    cause: 'Sisa profil om-chrome-* di folder Temp dan proses Chrome headless yatim dari render sebelumnya yang gagal.',
    fix: 'Bersihkan folder Temp om-chrome-* dan hentikan khusus proses Chrome headless (jangan matikan browser utama pengguna).',
    impact: 'Tinggi',
  },
  {
    id: 'svg-text-webfont',
    symptom: 'Render lambat dan teks vektor terasa bergetar halus saat kamera bergerak.',
    cause: 'Memakai webfont di dalam <text> SVG inline memaksa browser me-raster ulang seluruh layer di tiap frame.',
    fix: 'Letakkan tipografi sebagai elemen HTML biasa di atas kanvas atau ubah judul hero menjadi path statis.',
    impact: 'Tinggi',
  },
  {
    id: 'odd-dimensions',
    symptom: 'File preview MP4 berukuran 0 byte dan proses x264 berhenti diam-diam.',
    cause: 'Memberikan resolusi ganjil seperti scale=720:405 kepada encoder x264 yang wajib dimensi genap.',
    fix: 'Selalu pakai scale=720:-2 dan gunakan -movflags +faststart serta stream-copy saat mux agar tidak re-encode dua kali.',
    impact: 'Tinggi',
  },
  {
    id: 'missing-signature-off',
    symptom: 'Frame terakhir video klien memunculkan watermark "Made with ...".',
    cause: 'Elemen utama film tidak memiliki atribut data-om-signature="off".',
    fix: 'Selalu tambahkan data-om-signature="off" pada kontainer root komposisi HTML.',
    impact: 'Tinggi',
  },
];

export const AGENT_SETUP = [
  {
    agent: 'Claude Code',
    path: '~/.claude/skills/pulupulu-motion',
    trigger: 'Ketik /pulupulu-motion atau cukup minta dibuatkan film motion graphics.',
  },
  {
    agent: 'Codex CLI',
    path: '~/.agents/skills/pulupulu-motion',
    trigger: 'Terbaca otomatis dari direktori global maupun .agents/skills/ di dalam repo tim.',
  },
  {
    agent: 'Gemini CLI',
    path: '~/.gemini/commands/film.toml',
    trigger: 'Panggil perintah kustom TOML yang mengarahkan agen membaca SKILL.md secara utuh.',
  },
  {
    agent: 'Cursor',
    path: '.cursor/rules/pulupulu-motion.mdc',
    trigger: 'Aktif lewat AGENTS.md atau aturan proyek Cursor agar agen mematuhi seluruh gerbang QA.',
  },
];
