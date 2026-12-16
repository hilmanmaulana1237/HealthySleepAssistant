export type SleepCategory = "Dasar Tidur" | "Kebiasaan Sehat" | "Gangguan Tidur";

export interface SleepGuideModule {
  slug: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  category: SleepCategory;
  pdfPages: number[];
  printedRange: string;
  summary: string;
  keyPoints: string[];
  practicalNotes: string[];
  askTopicQuestion: string;
}

export const SLEEP_GUIDE_MODULES: readonly SleepGuideModule[] = [
  {
    slug: "tahapan-tidur",
    shortLabel: "Tahapan Tidur",
    title: "Tahapan Tidur: Non-REM & REM",
    subtitle: "Siklus gelombang otak dan peran tahap tidur restoratif",
    category: "Dasar Tidur",
    pdfPages: [10, 11, 12],
    printedRange: "hlm. 4–6",
    summary:
      "Tidur bukan kondisi mati total, melainkan rangkaian siklus yang terbagi menjadi tidur non-REM (3 tahap) dan tidur REM (rapid eye movement). Satu siklus penuh berlangsung berulang sepanjang malam dengan proporsi REM yang memanjang menjelang pagi.",
    keyPoints: [
      "Tahap 1 non-REM: tidur ringan, mudah terbangun, gerakan mata melambat, detak jantung dan napas mulai melambat.",
      "Tahap 2 non-REM: gelombang otak melambat dengan sesekali lonjakan cepat; menghabiskan sekitar separuh malam.",
      "Tahap 3 non-REM (tidur dalam / Delta): gelombang otak sangat lambat, paling sulit dibangunkan, berperan sebagai fase pemulihan (restoratif).",
      "Tidur REM: pertama muncul sekitar 60–90 menit setelah tertidur; mata bergerak cepat, napas cepat/tidak teratur, otot tubuh lumpuh sementara, dan sebagian besar mimpi terjadi.",
    ],
    practicalNotes: [
      "Menjelang pagi, durasi tidur REM menjadi lebih panjang sedangkan tidur tahap 3 non-REM menjadi lebih singkat.",
      "Kualitas istirahat tidak hanya bergantung pada total jam tidur, tetapi juga keteraturan siklus tahapan tidur.",
    ],
    askTopicQuestion: "Apa bedanya REM dan non-REM?",
  },
  {
    slug: "jam-biologis",
    shortLabel: "Jam Biologis",
    title: "Jam Biologis, Adenosin & Cahaya",
    subtitle: "Mekanisme dorongan tidur dan ritme sirkadian 24 jam",
    category: "Dasar Tidur",
    pdfPages: [13, 14, 15, 16, 17],
    printedRange: "hlm. 7–11",
    summary:
      "Dua proses utama mengatur kapan kita mengantuk dan terjaga: penumpukan adenosin selama terjaga serta jam biologis (suprachiasmatic nucleus) yang merespons cahaya pagi/malam dan mengatur pelepasan hormon melatonin.",
    keyPoints: [
      "Adenosin menumpuk di otak selama Anda terjaga dan memicu dorongan tidur; kadarnya turun kembali saat tidur.",
      "Cahaya memberi sinyal ke jam biologis untuk menghentikan atau memulai produksi melatonin dari kelenjar pineal.",
      "Pekerja sif malam dan pelintas zona waktu (jet lag) sering mengalami ketidakselarasan antara jam biologis dan jadwal aktivitas.",
    ],
    practicalNotes: [
      "Paparan cahaya terang di pagi hari membantu menjaga ritme jam biologis tetap selaras.",
      "Jadwal tidur dan bangun yang konsisten setiap hari membantu tubuh menjaga kewaspadaan alami.",
    ],
    askTopicQuestion: "Kenapa cahaya terkait jam biologis?",
  },
  {
    slug: "manfaat-tidur",
    shortLabel: "Manfaat Tidur",
    title: "Manfaat Tidur bagi Otak, Jantung & Hormon",
    subtitle: "Dampak tidur cukup vs kurang tidur menurut riset NIH",
    category: "Dasar Tidur",
    pdfPages: [18, 19, 20, 21, 22, 23],
    printedRange: "hlm. 12–17",
    summary:
      "Tidur cukup mendukung konsolidasi memori dan pembelajaran, menjaga kestabilan suasana hati, regulasi tekanan darah serta sistem imun, hingga keseimbangan hormon pertumbuhan dan metabolisme glukosa.",
    keyPoints: [
      "Belajar & memori: tidur membantu otak memproses, menyimpan, dan mengaitkan informasi baru yang dipelajari pada siang hari.",
      "Kesehatan jantung: saat tidur sehat, tekanan darah turun secara alami; kurang tidur kronis dikaitkan dengan risiko hipertensi dan gangguan metabolik.",
      "Hormon & imunitas: kurang tidur memengaruhi hormon nafsu makan, respons insulin, serta menurunkan respons antibodi terhadap vaksin.",
      "Keselamatan berkendara: mengantuk saat menyetir (drowsy driving) berisiko tinggi dan tidak dapat diatasi secara andal hanya dengan kopi atau membuka jendela.",
    ],
    practicalNotes: [
      "Jika mengantuk berat saat mengemudi, panduan NIH menyarankan menepi dan beristirahat di tempat aman.",
      "Mahasiswa yang belajar intensif tetap membutuhkan tidur cukup agar memori dapat terkonsolidasi optimal.",
    ],
    askTopicQuestion: "Tidur cukup berhubungan dengan mengingat materi belajar bagaimana?",
  },
  {
    slug: "kebutuhan-tidur",
    shortLabel: "Kebutuhan Tidur",
    title: "Kebutuhan Tidur per Usia & Mitos Tidur",
    subtitle: "Ringkasan acuan durasi NIH edisi 2011 dan pelurusan mitos",
    category: "Kebiasaan Sehat",
    pdfPages: [25, 26, 27, 28, 29, 30],
    printedRange: "hlm. 19–24",
    summary:
      "Menurut panduan NIH edisi 2011, orang dewasa sehat rata-rata tidur sekitar 8–8,5 jam ketika diberi kesempatan penuh, sementara anak usia sekolah dan remaja memerlukan lebih banyak tidur. Lansia tidak membutuhkan lebih sedikit tidur, meskipun tidurnya cenderung lebih ringan.",
    keyPoints: [
      "Orang dewasa (edisi 2011): rata-rata tidur 8 hingga 8,5 jam saat diberi kesempatan tanpa batas (mayoritas memerlukan sekitar 7–8+ jam untuk performa optimal).",
      "Remaja: perubahan hormon pubertas menggeser jam biologis lebih malam; kebutuhan tidur sekitar 9 jam.",
      "Anak usia sekolah: membutuhkan lebih banyak tidur daripada orang dewasa (sekitar 9–10 jam atau lebih).",
      "Utang tidur (sleep debt): tidur lebih lama saat akhir pekan hanya mengganti sebagian kecil utang tidur dan tidak memulihkan dampak kurang tidur kronis sepenuhnya.",
    ],
    practicalNotes: [
      "Tidur siang singkat (maksimal ~20 menit agar tidak pusing saat bangun) bisa membantu sementara, namun bukan pengganti tidur malam yang cukup.",
      "Karena data bersumber dari publikasi Agustus 2011, periksa juga pembaruan pedoman terkini atau konsultasi tenaga kesehatan bila diperlukan.",
    ],
    askTopicQuestion:
      "Menurut panduan NIH edisi 2011, bagaimana kebutuhan tidur orang dewasa dijelaskan?",
  },
  {
    slug: "sleep-hygiene",
    shortLabel: "Sleep Hygiene",
    title: "Tips Tidur Sehat & Faktor Pengganggu",
    subtitle: "Kebiasaan malam dan lingkungan kamar tidur yang mendukung",
    category: "Kebiasaan Sehat",
    pdfPages: [31, 32, 33, 34, 35],
    printedRange: "hlm. 25–29",
    summary:
      "Kafein, nikotin, alkohol, obat tertentu, serta lingkungan kamar tidur yang bising atau terlalu terang dapat mengganggu kualitas tidur. Menerapkan sleep hygiene membantu tubuh masuk ke tidur lebih mudah dan nyenyak.",
    keyPoints: [
      "Kafein menghalangi reseptor adenosin dan efeknya dapat bertahan 6–8 jam; konsumsi kopi di sore hari dapat menyulitkan tidur malam.",
      "Alkohol memang terasa menenangkan di awal, tetapi merusak tidur dalam dan tidur REM serta memicu terbangun di tengah malam.",
      "Tetapkan jadwal tidur dan bangun yang konsisten setiap hari, termasuk akhir pekan.",
      "Jaga kamar tidur tetap gelap, tenang, dan sejuk; jauhkan TV, ponsel, atau komputer serta balikkan arah jam agar tidak memicu kecemasan saat terjaga.",
    ],
    practicalNotes: [
      "Sisihkan waktu relaksasi sebelum tidur (misalnya mandi air hangat atau membaca ringan).",
      "Hindari olahraga berat terlalu dekat dengan jam tidur; lakukan aktivitas fisik rutin di pagi atau sore hari.",
    ],
    askTopicQuestion: "Mengapa kafein dapat mengganggu tidur?",
  },
  {
    slug: "gangguan-tidur",
    shortLabel: "Gangguan Tidur",
    title: "Mengenal Gangguan Tidur Umum & Sleep Diary",
    subtitle: "Insomnia, Sleep Apnea, RLS, Narkolepsi, Parasomnia & catatan tidur",
    category: "Gangguan Tidur",
    pdfPages: [39, 40, 41, 44, 48, 53, 54, 57, 59, 60],
    printedRange: "hlm. 33–54",
    summary:
      "Panduan NIH membahas lima gangguan tidur utama: Insomnia, Sleep Apnea, Restless Legs Syndrome (RLS), Narkolepsi, dan Parasomnia, serta menyarankan penggunaan Sleep Diary selama ~1 minggu sebelum berkonsultasi ke dokter.",
    keyPoints: [
      "Insomnia: kesulitan mulai atau mempertahankan tidur meski ada kesempatan tidur cukup; kronis bila ≥3 malam/minggu selama >1 bulan.",
      "Sleep Apnea: henti napas singkat berulang saat tidur; tidak semua orang mengorok menderita apnea, namun dengkuran keras sering menjadi tanda. CPAP adalah terapi utama untuk kasus sedang-berat.",
      "Restless Legs Syndrome (RLS): sensasi tidak nyaman/kesemutan di kaki saat berbaring yang mereda bila kaki digerakkan.",
      "Narkolepsi & Parasomnia: narkolepsi ditandai kantuk ekstrem siang hari dan dapat disertai katapleksi (kelemahan otot mendadak); parasomnia mencakup berjalan sambil tidur dan teror malam.",
    ],
    practicalNotes: [
      "Catat jam tidur, jam bangun, terbangun malam, kafein, dan kantuk siang di Sleep Diary (hlm. 60) sebelum berdiskusi dengan dokter.",
      "Diagnosis dan pengaturan terapi (termasuk tekanan CPAP atau obat) hanya dapat dilakukan oleh dokter atau spesialis tidur.",
    ],
    askTopicQuestion: "Apa itu sleep apnea menurut panduan NIH?",
  },
] as const;

export function getSleepModule(slug: string): SleepGuideModule {
  return SLEEP_GUIDE_MODULES.find((m) => m.slug === slug) ?? SLEEP_GUIDE_MODULES[0]!;
}

export interface SleepMythItem {
  myth: string;
  fact: string;
  pdfPage: number;
}

export const SLEEP_MYTHS: readonly SleepMythItem[] = [
  {
    myth: "Menonton TV atau bermain gawai di tempat tidur membantu cepat tertidur.",
    fact: "Layar dan rangsangan cahaya di kamar tidur justru menjadi pengganggu yang mengurangi waktu tidur yang dibutuhkan.",
    pdfPage: 35,
  },
  {
    myth: "Orang lanjut usia membutuhkan lebih sedikit jam tidur daripada orang dewasa muda.",
    fact: "Tidak ada bukti lansia butuh tidur lebih sedikit; pola tidur memang menjadi lebih ringan sehingga lebih mudah terbangun.",
    pdfPage: 26,
  },
  {
    myth: "Kurang tidur di hari kerja bisa dilunasi penuh dengan tidur lama di akhir pekan.",
    fact: "Tidur akhir pekan hanya mengganti sebagian utang tidur jangka pendek dan tidak memulihkan performa maupun metabolisme sepenuhnya.",
    pdfPage: 27,
  },
  {
    myth: "Mengorok selalu hal sepele dan tidak ada kaitannya dengan gangguan tidur.",
    fact: "Tidak semua pengorok mengalami sleep apnea, tetapi dengkuran keras dan sering merupakan salah satu tanda utama sleep apnea.",
    pdfPage: 36,
  },
];

export type AgeGroupId = "dewasa" | "remaja" | "anak" | "lansia";

export interface AgeSleepSpec {
  id: AgeGroupId;
  label: string;
  shortLabel: string;
  durationSummary: string;
  recommendedHours: number;
  pdfPage: number;
  printedPage: number;
  note: string;
}

export const AGE_SLEEP_SPECS: readonly AgeSleepSpec[] = [
  {
    id: "dewasa",
    label: "Dewasa (18–64 th)",
    shortLabel: "Dewasa",
    durationSummary: "8–8,5 jam (rata-rata bebas NIH 2011)",
    recommendedHours: 8,
    pdfPage: 25,
    printedPage: 19,
    note: "Mayoritas orang dewasa membutuhkan sekitar 7,5–8,5 jam tidur berkualitas setiap malam (acuan edukasi NIH edisi 2011).",
  },
  {
    id: "remaja",
    label: "Remaja",
    shortLabel: "Remaja",
    durationSummary: "Sekitar 9 jam / malam",
    recommendedHours: 9,
    pdfPage: 25,
    printedPage: 19,
    note: "Perubahan hormon pubertas menggeser jam biologis remaja ke malam hari, namun kebutuhan tidurnya tetap sekitar 9 jam.",
  },
  {
    id: "anak",
    label: "Anak Usia Sekolah",
    shortLabel: "Anak Sekolah",
    durationSummary: "9–10+ jam / malam",
    recommendedHours: 10,
    pdfPage: 25,
    printedPage: 19,
    note: "Anak usia sekolah membutuhkan durasi tidur lebih panjang dibandingkan orang dewasa untuk tumbuh kembang dan belajar.",
  },
  {
    id: "lansia",
    label: "Lansia (65+ th)",
    shortLabel: "Lansia",
    durationSummary: "Tetap ~8 jam (pola lebih ringan)",
    recommendedHours: 8,
    pdfPage: 26,
    printedPage: 20,
    note: "Lansia tidak membutuhkan tidur lebih sedikit, tetapi fase tidur dalam berkurang sehingga lebih sering terbangun malam.",
  },
];

export interface HygieneChecklistItem {
  id: string;
  label: string;
  pdfPage: number;
}

export const HYGIENE_CHECKLIST: readonly HygieneChecklistItem[] = [
  { id: "jadwal", label: "Bangun & tidur pada jam yang sama setiap hari", pdfPage: 33 },
  { id: "kafein", label: "Menghindari kafein (kopi/teh/kola) 6–8 jam sebelum tidur", pdfPage: 31 },
  { id: "alkohol", label: "Tidak mengonsumsi alkohol atau nikotin menjelang tidur", pdfPage: 34 },
  { id: "kamar", label: "Kamar tidur gelap, tenang, dan bersuhu sejuk", pdfPage: 35 },
  { id: "layar", label: "Menjauhkan TV, ponsel, atau laptop dari tempat tidur", pdfPage: 35 },
  {
    id: "santai",
    label: "Melakukan rutinitas relaksasi sebelum tidur (mis. mandi hangat)",
    pdfPage: 33,
  },
  { id: "nap", label: "Membatasi tidur siang ≤20 menit & tidak terlalu sore", pdfPage: 27 },
  { id: "jam", label: "Membalikkan arah jam agar tidak memicu cemas saat terjaga", pdfPage: 35 },
];

export function computeBedtimeRecommendation(
  wakeTimeHHMM: string,
  hoursNeeded: number,
): {
  bedtime: string;
  windDownTime: string;
  cyclesApprox: number;
} {
  const [hStr, mStr] = wakeTimeHHMM.split(":");
  const wakeHour = Number.parseInt(hStr ?? "6", 10);
  const wakeMin = Number.parseInt(mStr ?? "0", 10);
  const totalWakeMinutes =
    (Number.isFinite(wakeHour) ? wakeHour : 6) * 60 + (Number.isFinite(wakeMin) ? wakeMin : 0);

  const sleepMinutes = Math.round(hoursNeeded * 60);
  const bedTotal = (totalWakeMinutes - sleepMinutes + 1440 * 2) % 1440;
  const windDownTotal = (bedTotal - 30 + 1440) % 1440;

  const fmt = (mins: number) => {
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  };

  return {
    bedtime: fmt(bedTotal),
    windDownTime: fmt(windDownTotal),
    cyclesApprox: Math.round((hoursNeeded * 60) / 90),
  };
}
