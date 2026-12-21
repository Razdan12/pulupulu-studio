export type PromptCategory =
  | 'Mulai dari Nol'
  | 'Data Stories'
  | 'Template & Grammar'
  | 'Karakter & Cerita'
  | 'Gaya & Arahan Seni'
  | 'Long Scroll & Format'
  | 'Narasi & Audio'
  | 'Perbaikan & Tooling';

export interface ExamplePrompt {
  id: number;
  category: PromptCategory;
  titleId: string;
  aspect: '9:16' | '16:9' | 'Bebas';
  duration: string;
  templateTag?: string;
  promptEn: string;
  whyItWorksId: string;
}

export interface FailedPromptExample {
  badPrompt: string;
  whyItFails: string;
  betterAlternative: string;
}

export const PROMPT_CATEGORIES: PromptCategory[] = [
  'Mulai dari Nol',
  'Data Stories',
  'Template & Grammar',
  'Karakter & Cerita',
  'Gaya & Arahan Seni',
  'Long Scroll & Format',
  'Narasi & Audio',
  'Perbaikan & Tooling',
];

export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  // Mulai dari Nol (1–4)
  {
    id: 1,
    category: 'Mulai dari Nol',
    titleId: 'Pengumuman Langganan Kopi 15 Detik',
    aspect: '9:16',
    duration: '15 dtk',
    templateTag: 'y5_kinetic_type',
    promptEn: 'Make a 15-second vertical film for Instagram announcing our new coffee subscription. English, no narration, bold type on a cream background, one line per shot, ends with our name. Save it to ~/films/coffee.',
    whyItWorksId: 'Memenuhi 7 elemen wajib: subjek jelas, tanpa narasi, gaya warna tegas, ritme 1 baris/shot, dan path simpan.',
  },
  {
    id: 2,
    category: 'Mulai dari Nol',
    titleId: 'Explainer Alur Transaksi Kartu Kredit',
    aspect: '16:9',
    duration: '45 dtk',
    templateTag: 'y3_whiteboard',
    promptEn: 'Build a 45-second 16:9 explainer with narration about how a credit card transaction travels from the shop to the bank. Plain English, calm pace, diagram-led — no stock photos. Save to ~/films/card-flow.',
    whyItWorksId: 'Menegaskan diagram-led dan menolak stock photo sehingga agen langsung memilih visual vektor yang paling dikuasai.',
  },
  {
    id: 3,
    category: 'Mulai dari Nol',
    titleId: 'Siklus Air Bahasa Indonesia untuk Anak 12 Tahun',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 'y1_kurzgesagt',
    promptEn: 'I need a 30-second vertical film about the water cycle for 12-year-olds, Indonesian narration, friendly and warm, with the words on screen matching exactly what the voice says. Save to ~/films/water-cycle.',
    whyItWorksId: 'Menentukan audiens spesifik (12 tahun), bahasa Indonesia penuh, dan aturan sinkronisasi caption verbatim.',
  },
  {
    id: 4,
    category: 'Mulai dari Nol',
    titleId: 'Tiga Varian Warna Pesan Privasi + Contact Sheet',
    aspect: '9:16',
    duration: '3 × 8 dtk',
    templateTag: 'y5_kinetic_type',
    promptEn: 'Make three 8-second vertical variants of the same message — "your data stays on your device" — with different colour directions, then render them all and show me a contact sheet.',
    whyItWorksId: 'Memanfaatkan kekuatan kode HTML untuk iterasi cepat banyak arah warna sekaligus sebelum render panjang.',
  },

  // Data Stories (5–8)
  {
    id: 5,
    category: 'Data Stories',
    titleId: 'Cerita Data Tabel Angka per Beat',
    aspect: '9:16',
    duration: '40 dtk',
    templateTag: 't3_finance_chart',
    promptEn: 'Make a 40-second vertical data story from this table: [paste numbers]. Animate one bar per beat, put the real value on screen while the voice says it as words, and hold the final comparison for two seconds. English narration. Save to ~/films/revenue.',
    whyItWorksId: 'Memisahkan digit di layar dan pelafalan kata di audio, serta meminta jeda 2 detik di akhir agar audiens sempat membaca.',
  },
  {
    id: 6,
    category: 'Data Stories',
    titleId: 'CSV ke Grafik Garis + Callout Penurunan Terbesar',
    aspect: '16:9',
    duration: '30 dtk',
    templateTag: 't3_finance_chart',
    promptEn: 'Turn this CSV into a 16:9 animated chart film — line chart drawing left to right, then a callout on the biggest drop, with a two-second hold at the end. No narration, music only.',
    whyItWorksId: 'Hanya menyorot satu temuan paling penting (penurunan terbesar) sesuai disiplin grammar finance chart.',
  },
  {
    id: 7,
    category: 'Data Stories',
    titleId: 'Template Finance-Chart Kuartalan Bersih',
    aspect: '9:16',
    duration: '15 dtk',
    templateTag: 't3_finance_chart',
    promptEn: 'Use the finance-chart template for a 15-second vertical film of this quarter\'s numbers [paste], clean grid, one annotation only, no decorative noise.',
    whyItWorksId: 'Menyebut nama template secara langsung agar arsitektur visual langsung terkunci rapi.',
  },
  {
    id: 8,
    category: 'Data Stories',
    titleId: 'Pertumbuhan Populasi 1960–2025 dengan Verifikasi Sumber',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 't3_finance_chart',
    promptEn: 'Show my country\'s population growth 1960–2025 as a vertical film with a running counter and a shape that fills as the number rises. Verify the numbers against the source before rendering.',
    whyItWorksId: 'Memaksa verifikasi fakta angka sebelum masuk tahap render sehingga mencegah kesalahan data permanen.',
  },

  // Template & Grammar (9–18)
  {
    id: 9,
    category: 'Template & Grammar',
    titleId: 'Kurzgesagt: Di Dalam Baterai Litium',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 'y1_kurzgesagt',
    promptEn: 'Use the kurzgesagt template to make a 30-second vertical film about what is inside a lithium battery: the glowing planet is the concept, each part a satellite node, and the camera goes into one node.',
    whyItWorksId: 'Menerjemahkan metafora planet-satelit khas Kurzgesagt ke topik teknis secara konkret.',
  },
  {
    id: 10,
    category: 'Template & Grammar',
    titleId: 'Kinetic-Type: Kutipan Tanpa Gambar',
    aspect: '9:16',
    duration: '20 dtk',
    templateTag: 'y5_kinetic_type',
    promptEn: 'Use the kinetic-type template for a 20-second vertical film of this quote [paste quote] — the words are the visuals, no images at all, progress track on the right, highlighter on the punch word.',
    whyItWorksId: 'Memastikan fokus 100% pada tipografi tanpa godaan agen menambahkan ikon dekoratif.',
  },
  {
    id: 11,
    category: 'Template & Grammar',
    titleId: 'Vox-Collage: Mengapa Harga Rumah Mahal',
    aspect: '16:9',
    duration: '40 dtk',
    templateTag: 'y2_vox',
    promptEn: 'Use the vox-collage template for a 40-second 16:9 explainer about why housing got expensive — screenshots and note cards taped to a paper desk, red string, highlighter marking the one number that matters.',
    whyItWorksId: 'Menggunakan bahasa material fisik meja investigasi dengan satu angka penegas.',
  },
  {
    id: 12,
    category: 'Template & Grammar',
    titleId: 'Whiteboard: Fotosintesis & Pull-Back Akhir',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 'y3_whiteboard',
    promptEn: 'Use the whiteboard template for a 30-second vertical explainer about photosynthesis: a marker writes each sentence as it is said, doodles an icon beside it, arrows between causes, circles the key point, pulls back to show the whole board.',
    whyItWorksId: 'Menjelaskan urutan gerak spidol hingga kamera mundur di akhir sesuai kartu grammar Y3.',
  },
  {
    id: 13,
    category: 'Template & Grammar',
    titleId: 'Math-3B1B: Cara Neural Network Belajar',
    aspect: '16:9',
    duration: '40 dtk',
    templateTag: 't1_3b1b',
    promptEn: 'Use the math-3b1b template for a 40-second film about how a neural network learns — black board, one idea at a time, an equation transforming into the next, symbols colour-matched to what is drawn.',
    whyItWorksId: 'Menjaga konsistensi warna antara simbol persamaan dan diagram geometrinya.',
  },
  {
    id: 14,
    category: 'Template & Grammar',
    titleId: 'Keynote-UI: Peluncuran Produk Vertikal',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 't2_keynote_ui',
    promptEn: 'Use the keynote-ui template for a 30-second vertical launch film: dark glowing backdrop, glass cards springing in, one screenshot with a highlight box, one big number counting up.',
    whyItWorksId: 'Membatasi satu screenshot dan satu angka besar agar antarmuka produk tetap menjadi pusat perhatian.',
  },
  {
    id: 15,
    category: 'Template & Grammar',
    titleId: 'UI-Space: Lapisan Dashboard 3D Depth',
    aspect: '16:9',
    duration: '25 dtk',
    templateTag: 't2_keynote_ui',
    promptEn: 'Use the ui-space template for a 25-second 16:9 film of our dashboard: cut the screenshot into layers that fly apart in depth, rebuild the parts that change in code, camera pushes into one comment and settles flat.',
    whyItWorksId: 'Memisahkan lapisan statis (screenshot) dari elemen dinamis (kode HTML) sehingga performa render tetap ringan.',
  },
  {
    id: 16,
    category: 'Template & Grammar',
    titleId: 'Object-3D: Hero Shot Logo di Studio',
    aspect: '9:16',
    duration: '20 dtk',
    templateTag: 't2_keynote_ui',
    promptEn: 'Use the object-3d template for a 20-second vertical hero shot of our logo as a real object in a lit studio — low swinging reveal, then a push into a detail, then a hero frame with the name.',
    whyItWorksId: 'Menentukan tiga ketukan kamera yang jelas: reveal rendah -> dorong ke detail -> frame hero.',
  },
  {
    id: 17,
    category: 'Template & Grammar',
    titleId: 'Talking-Head: Overlay Transparan Premiere',
    aspect: '9:16',
    duration: 'Bebas',
    templateTag: 'y6_presenter_explainer',
    promptEn: 'Use the talking-head template to package the video in assets/talk.mp4: name plate, two count-up number cards, keyword callouts, a chapter card and a corner badge, each landing on a spoken word, laid out for 9:16 and kept off the speaker\'s face. Also export the transparent overlay for Premiere.',
    whyItWorksId: 'Mengatur zona aman agar grafik tidak menutupi wajah pembicara sekaligus mengekspor overlay alpha.',
  },
  {
    id: 18,
    category: 'Template & Grammar',
    titleId: 'Blank Template: Opener Minimalis 12 Detik',
    aspect: '16:9',
    duration: '12 dtk',
    templateTag: 'y5_kinetic_type',
    promptEn: 'Use the blank template and build a 12-second opener from nothing but type and colour — I want to see the smallest film that still follows the whole contract.',
    whyItWorksId: 'Cara terbaik menguji seluruh kontrak pipeline dari nol tanpa beban aset berat.',
  },

  // Karakter & Cerita (19–20)
  {
    id: 19,
    category: 'Karakter & Cerita',
    titleId: 'Storytime: Hari Pertama Kerja (Karakter Kustom)',
    aspect: '9:16',
    duration: '25 dtk',
    templateTag: 'y4_storytime',
    promptEn: 'Use the storytime template for a 25-second vertical story about my first day at a new job — but do not reuse its stick-bean character: design my own flat-vector character and keep it consistent in every shot (same outfit, same proportions). English narration.',
    whyItWorksId: 'Melarang daur ulang karakter generik dan mewajibkan konsistensi pakaian serta proporsi lintas shot.',
  },
  {
    id: 20,
    category: 'Karakter & Cerita',
    titleId: 'Cerita Pendek Karakter Vektor Ekspresif',
    aspect: '9:16',
    duration: '30 dtk',
    templateTag: 'y4_storytime',
    promptEn: 'Make a 30-second vertical story with one simple character who wants something and does not get it until the last shot. Flat vector, expressive but not detailed, no faces beyond dots and brows.',
    whyItWorksId: 'Memberi struktur dramatis sederhana sambil menjaga gaya wajah tetap realistis bagi vektor datar.',
  },

  // Gaya & Arahan Seni (21–24)
  {
    id: 21,
    category: 'Gaya & Arahan Seni',
    titleId: 'Sejarah Lingkaran dalam Gaya Bauhaus',
    aspect: '9:16',
    duration: '20 dtk',
    templateTag: 'y5_kinetic_type',
    promptEn: 'Make a 20-second vertical film in Bauhaus style about the history of the circle, using only flat colour, geometric shapes and typography. Check references/art-motion/style-recipes/ and follow the recipe properly.',
    whyItWorksId: 'Mengarahkan agen membaca resep asli di folder style-recipes alih-alih menebak gaya Bauhaus sendiri.',
  },
  {
    id: 22,
    category: 'Gaya & Arahan Seni',
    titleId: 'Perbandingan 3 Gaya: Bauhaus, Ukiyo-e & Vaporwave',
    aspect: '9:16',
    duration: '3 × 12 dtk',
    templateTag: 'y1_kurzgesagt',
    promptEn: 'Do the same subject in ukiyo-e style, then in vaporwave style, and show me the three side by side so I can pick. Keep each under 12 seconds.',
    whyItWorksId: 'Membatasi durasi di bawah 12 detik untuk eksplorasi cepat perbandingan arah seni.',
  },
  {
    id: 23,
    category: 'Gaya & Arahan Seni',
    titleId: 'Ekstrak Sistem Visual dari Still Referensi',
    aspect: '16:9',
    duration: '15 dtk',
    templateTag: 'y2_vox',
    promptEn: 'Read a still from this film I like [attach image] and build a 15-second scene that matches its palette, paper texture and type weight. Do not copy its content, only its visual system.',
    whyItWorksId: 'Memisahkan sistem visual (palet, tekstur, bobot tipografi) dari konten agar orisinal.',
  },
  {
    id: 24,
    category: 'Gaya & Arahan Seni',
    titleId: 'Penemuan Kontainer Kapal Gaya Cetak 1960-an',
    aspect: '9:16',
    duration: '25 dtk',
    templateTag: 'y2_vox',
    promptEn: 'Make a 25-second vertical film about the invention of the shipping container in a 1960s editorial print style: halftone, muted ink, sans-serif captions, camera moves like a magazine spread turning.',
    whyItWorksId: 'Memberi instruksi material dan perilaku kamera yang spesifik dalam satu kalimat.',
  },

  // Long Scroll & Format (25–26)
  {
    id: 25,
    category: 'Long Scroll & Format',
    titleId: 'Film Long-Scroll 60 Detik Tanpa Potongan',
    aspect: '9:16',
    duration: '60 dtk',
    templateTag: 'y1_kurzgesagt',
    promptEn: 'Make a 60-second long-scroll film: one continuous vertical world the camera travels down, chapter after chapter, no cuts. Narration in English, and the camera must never stop moving.',
    whyItWorksId: 'Mengaktifkan panduan khusus 11-long-scroll-film.md dengan kamera vertikal berkelanjutan.',
  },
  {
    id: 26,
    category: 'Long Scroll & Format',
    titleId: 'Fork Proyek Vertikal ke Lanskap 16:9',
    aspect: '16:9',
    duration: 'Bebas',
    promptEn: 'Take the project in ~/films/bees and om fork it to 16:9 — re-layout properly for landscape, do not just letterbox it.',
    whyItWorksId: 'Memanfaatkan perintah om fork untuk menata ulang komposisi responsif, bukan sekadar memberi bar hitam.',
  },

  // Narasi & Audio (27–29)
  {
    id: 27,
    category: 'Narasi & Audio',
    titleId: 'Pipeline Narasi Terukur dari Nol (Barcode)',
    aspect: '16:9',
    duration: '35 dtk',
    templateTag: 'y6_presenter_explainer',
    promptEn: 'Write a 35-second English narration about the invention of the barcode, split it into beats, synthesise it, then measure every phrase and build the film from the measured timeline. Do not guess a single duration.',
    whyItWorksId: 'Mengunci aturan emas #2: setiap durasi visual diturunkan langsung dari timeline audio terukur.',
  },
  {
    id: 28,
    category: 'Narasi & Audio',
    titleId: 'Rekam Ulang Lebih Tenang & Rapikan Jeda 200 ms',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Re-record this narration in a calmer voice and tighten the pauses between beats by about 200 ms, then re-time the picture to the new audio.',
    whyItWorksId: 'Memanfaatkan cache per baris DeepSeek TTS dan sinkronisasi ulang otomatis dari timeline.json baru.',
  },
  {
    id: 29,
    category: 'Narasi & Audio',
    titleId: 'Audit Keterucapan Naskah Sebelum Sintesis',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Read my script aloud and tell me which sentences are unspeakable before you synthesise anything.',
    whyItWorksId: 'Mendeteksi kalimat terlalu panjang atau kaku sebelum mengeluarkan biaya TTS dan waktu render.',
  },

  // Perbaikan & Tooling (30–41)
  {
    id: 30,
    category: 'Perbaikan & Tooling',
    titleId: 'Punch-Up 15 Detik Tengah yang Terasa Mati',
    aspect: '16:9',
    duration: 'Bebas',
    promptEn: 'Punch up ~/films/card-flow. The middle 15 seconds are dead — the camera drifts and nothing happens. Find the beats where the narration says something happens and make the picture react to it.',
    whyItWorksId: 'Mengubah keluhan abstrak menjadi tugas beat-level motion yang konkret.',
  },
  {
    id: 31,
    category: 'Perbaikan & Tooling',
    titleId: 'Jalankan om qa & Perbaiki Pop / Dead Time',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Run om qa on this render and fix what it reports: pops, dead time, hard cuts. Show me the before/after contact sheets.',
    whyItWorksId: 'Meminta bukti visual before/after, bukan sekadar klaim verbal bahwa masalah sudah beres.',
  },
  {
    id: 32,
    category: 'Perbaikan & Tooling',
    titleId: 'Diagnosa Frame Hitam Menit 12–18 via Render Traps',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Every frame from 12 to 18 seconds is black. Diagnose it against references/render-traps.md, fix the cause rather than removing the scene, and prove it with stills at 12, 15 and 18 seconds.',
    whyItWorksId: 'Mencegah agen "curang" menghapus adegan rusak dan mewajibkan bukti still pada detik tepat.',
  },
  {
    id: 33,
    category: 'Perbaikan & Tooling',
    titleId: 'Perbaiki Suara Narasi Hilang Saat Muxing',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'The narration is missing in the final MP4. Check how it was muxed — it has to be -map 0:v:0 -map 1:a:0 — and re-deliver with scripts/deliver_check.py.',
    whyItWorksId: 'Langsung menunjuk akar bug muxing dan skrip validasi resminya.',
  },
  {
    id: 34,
    category: 'Perbaikan & Tooling',
    titleId: 'Bersihkan Kebocoran Bahasa Lewat lang-audit.py',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Some Indonesian is still on screen in the English version. Run scripts/lang-audit.py and remove every line it flags, including strings inside <script>.',
    whyItWorksId: 'Menangkap kebocoran string dinamis di dalam JavaScript yang sering terlewat pemeriksaan visual.',
  },
  {
    id: 35,
    category: 'Perbaikan & Tooling',
    titleId: 'Ambil Aset Merek Produk dengan om grab',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Grab the materials from this product page — logo, screenshots, colours, fonts — with om grab, then tell me what you actually got before proposing a film.',
    whyItWorksId: 'Memastikan agen memeriksa aset asli sebelum merancang cerita yang tidak punya bahan.',
  },
  {
    id: 36,
    category: 'Perbaikan & Tooling',
    titleId: 'Uji Kontras 4 Palet Keuangan lewat om swatch',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Render om swatch direction cards for four palettes you think suit a finance product, and tell me which one fails the contrast warnings.',
    whyItWorksId: 'Menguji keterbacaan dan kontras warna sebelum menyusun keseluruhan adegan.',
  },
  {
    id: 37,
    category: 'Perbaikan & Tooling',
    titleId: 'Pasang Watermark Halus & Kartu Kreator',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Add a discreet watermark "by Alucard0x1" to the delivered MP4 using scripts/add_watermark.py, and a creator card with a portrait and its licence credit using scripts/add_creator_card.py.',
    whyItWorksId: 'Mematuhi standar atribusi dan kredit lisensi pada hasil akhir pengiriman.',
  },
  {
    id: 38,
    category: 'Perbaikan & Tooling',
    titleId: 'Musik Skor Lokal, Ducking 12 dB & Target -15 LUFS',
    aspect: 'Bebas',
    duration: '20 dtk',
    promptEn: 'Generate a 20-second cinematic score with om sound under the narration, duck it by about 12 dB while the voice speaks, and confirm the loudness ends up around -15 LUFS.',
    whyItWorksId: 'Memberi angka kuantitatif (12 dB ducking, -15 LUFS) yang bisa diverifikasi secara objektif.',
  },
  {
    id: 39,
    category: 'Perbaikan & Tooling',
    titleId: 'Tambahkan Font Anton & Playfair Display',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Add "Anton" and "Playfair Display" to the project with om fonts add, then re-render the titles with them.',
    whyItWorksId: 'Memasang font secara lokal lewat CLI agar deterministik saat dirender Chrome headless.',
  },
  {
    id: 40,
    category: 'Perbaikan & Tooling',
    titleId: 'Ekspor Paket Shareable GIF <=10 MB & HTML Player',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Export a shareable package: a <=10 MB GIF and a standalone HTML player with the project source, via om share and om export html.',
    whyItWorksId: 'Memudahkan peninjauan lintas perangkat dan arsip kode sumber dalam satu paket.',
  },
  {
    id: 41,
    category: 'Perbaikan & Tooling',
    titleId: 'Revisi Point-to-Edit Interaktif di om studio',
    aspect: 'Bebas',
    duration: 'Bebas',
    promptEn: 'Open om studio. I will click the elements I want changed; apply each comment with om look and om done, and re-render when the queue is empty.',
    whyItWorksId: 'Alur revisi paling efisien: umpan balik langsung terikat ke selektor elemen DOM.',
  },
];

export const FAILED_PROMPTS: FailedPromptExample[] = [
  {
    badPrompt: 'Buatkan saya video viral.',
    whyItFails: 'Tidak ada subjek, format, maupun durasi — agen terpaksa menebak dan hasilnya hampir pasti ditolak.',
    betterAlternative: 'Sebutkan topik konkret, audiens, rasio aspek (9:16/16:9), dan perkiraan durasi.',
  },
  {
    badPrompt: 'Gunakan foto wajah asli orang ini lalu animasikan ekspresinya.',
    whyItFails: 'Di luar kapabilitas alat. Pengganti gambar vektor untuk wajah asli menciptakan masalah keaslian.',
    betterAlternative: 'Gunakan format talking-head overlay di atas video asli atau karakter vektor datar fiktif.',
  },
  {
    badPrompt: 'Buat tepat 60,0 detik, padatkan suara narasinya supaya muat.',
    whyItFails: 'Suara terkompresi terdengar terburu-buru dan mekanis. Durasi harus mengikuti bicara terukur.',
    betterAlternative: 'Tulis "sekitar 60 detik" dan biarkan naskah dipangkas bila melewati target.',
  },
  {
    badPrompt: 'Pakai stock footage orang berjalan di kantor.',
    whyItFails: 'Repositori tidak memiliki stock footage, dan tiruan kolase generik terlihat murahan.',
    betterAlternative: 'Minta diagram vektor, UI-as-illustration, atau salah satu dari 57 resep gaya seni.',
  },
  {
    badPrompt: 'Buat saja supaya kelihatan profesional dan keren.',
    whyItFails: 'Kata sifat tidak memberi instruksi teknis apa pun kepada agen.',
    betterAlternative: 'Sebutkan resep gaya, nama grammar (mis. vox-collage), palet warna, atau perintah om qa.',
  },
  {
    badPrompt: 'Langsung render saja, jangan tanya apa-apa.',
    whyItFails: 'Menghilangkan pos pemeriksaan still frame tempat 80% kesalahan visual bisa dicegah dalam hitungan detik.',
    betterAlternative: 'Minta pratinjau om still pada 3 titik waktu kunci sebelum render penuh.',
  },
];
