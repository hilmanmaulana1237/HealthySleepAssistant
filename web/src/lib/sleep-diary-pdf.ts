import { jsPDF } from "jspdf";

export function downloadSleepDiaryTemplatePdf(): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Template Jurnal Tidur (Sleep Diary)", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "Dimodelkan dari NIH 'Your Guide to Healthy Sleep' (Revisi 2011, PDF hlm. 60 / buku hlm. 54).",
    14,
    24,
  );
  doc.text(
    "Catat selama ~7 hari sebagai bahan diskusi edukatif bersama dokter atau tenaga kesehatan.",
    14,
    29,
  );

  const rows: Array<[string, string, string]> = [
    ["Tanggal (Hari)", "Senin (Contoh)*", "Selasa / Rabu / dst."],
    ["PAGI: Jam mulai tidur semalam", "23:00", ""],
    ["PAGI: Jam bangun pagi ini", "07:00", ""],
    ["PAGI: Perkiraan total jam tidur", "8 jam", ""],
    ["PAGI: Jumlah terbangun & total waktu terjaga", "5x (2 jam)", ""],
    ["PAGI: Lama waktu hingga tertidur", "30 menit", ""],
    ["PAGI: Obat yang diminum semalam", "Tidak ada", ""],
    ["PAGI: Rasa segar saat bangun (1=Segar, 2=Agak lelah, 3=Ngantuk)", "2", ""],
    ["MALAM: Jumlah minuman berkafein & jam konsumsi", "1 gelas (20:00)", ""],
    ["MALAM: Minuman beralkohol & jam konsumsi", "Tidak ada", ""],
    ["MALAM: Tidur siang (jam & durasi)", "15:30 (45 mnt)", ""],
    ["MALAM: Olahraga hari ini (jam & durasi)", "Tidak ada", ""],
    ["MALAM: Rasa kantuk siang (1=Sangat ngantuk .. 4=Sangat segar)", "2", ""],
  ];

  let y = 37;
  const col1 = 102;
  const col2 = 38;
  const col3 = 42;
  const rowH = 12;

  doc.setFont("helvetica", "bold");
  doc.setFillColor(235, 234, 250);
  doc.rect(14, y, col1 + col2 + col3, 9, "F");
  doc.text("Pertanyaan Pencatatan", 16, y + 6);
  doc.text("Contoh*", 14 + col1 + 2, y + 6);
  doc.text("Catatan Anda", 14 + col1 + col2 + 2, y + 6);
  y += 9;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  for (const [label, ex, blank] of rows) {
    doc.rect(14, y, col1, rowH);
    doc.rect(14 + col1, y, col2, rowH);
    doc.rect(14 + col1 + col2, y, col3, rowH);
    const wrapped = doc.splitTextToSize(label, col1 - 4) as string[];
    doc.text(wrapped, 16, y + 5);
    doc.text(ex, 14 + col1 + 2, y + 6);
    if (blank) {
      doc.text(blank, 14 + col1 + col2 + 2, y + 6);
    }
    y += rowH;
  }

  doc.setFontSize(8);
  doc.text(
    "*Catatan: Dokumen ini hanya alat bantu edukasi pribadi dan tidak disimpan ke server HealthySleep.",
    14,
    y + 8,
  );

  doc.save("sleep-diary-healthysleep.pdf");
}
