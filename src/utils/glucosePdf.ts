import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ageInYears, healthRecordPdfLines, TREATMENT_LABELS } from "@/services/healthRecord";
import type { UserProfile } from "@/services/profile";
import { getPeriodLabel, type Measurement, type PeriodId } from "@/types/measurement";

// Colunas da tabela de papel que a pessoa leva ao médico.
const COLUMNS: { title: string; periods: PeriodId[] }[] = [
  { title: "EM JEJUM", periods: ["jejum"] },
  { title: "DURANTE A MANHÃ", periods: ["cafe_manha", "antes_cafe", "depois_cafe"] },
  { title: "ANTES DO ALMOÇO", periods: ["antes_almoco"] },
  { title: "GLICEMIA 2H APÓS O ALMOÇO", periods: ["depois_almoco"] },
  { title: "DURANTE A TARDE", periods: ["cafe_tarde"] },
  { title: "ANTES DO JANTAR", periods: ["antes_jantar"] },
  { title: "AO DEITAR", periods: ["antes_dormir"] },
];
const TABLE_PERIODS = new Set(COLUMNS.flatMap((column) => column.periods));

function formatDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  return `${day}/${month}/${year}`;
}

function eachDay(startDate: string, endDate: string) {
  const days: string[] = [];
  const cursor = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  while (cursor <= end) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");
    days.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function formatReading(item: Measurement) {
  return item.insulinUnits
    ? `${item.glucoseValue} (${item.insulinUnits}U)`
    : String(item.glucoseValue);
}

function byTime(a: Measurement, b: Measurement) {
  return (a.time || "").localeCompare(b.time || "");
}

export function measurementsInPeriod(
  measurements: Measurement[],
  startDate: string,
  endDate: string,
) {
  // Filtra pela data da medição, não pela data em que o registro foi salvo.
  return measurements.filter((item) => item.date >= startDate && item.date <= endDate);
}

export function buildGlucoseDiaryPdf(
  measurements: Measurement[],
  startDate: string,
  endDate: string,
  profile: UserProfile,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Diário de glicemia", 14, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const header = [
    profile.name.trim() && `Nome: ${profile.name.trim()}`,
    ageInYears(profile.birthDate) !== undefined && `Idade: ${ageInYears(profile.birthDate)} anos`,
    `Diabetes: ${profile.diabetesType}`,
    `Período: ${formatDate(startDate)} a ${formatDate(endDate)}`,
    profile.treatment && `Tratamento: ${TREATMENT_LABELS[profile.treatment]}`,
    `Meta: ${profile.targetMin}–${profile.targetMax} mg/dL`,
  ].filter(Boolean);
  doc.text(header.join("   |   "), 14, 23);

  // Ficha clínica (anamnese) em duas colunas, só com os campos preenchidos.
  let tableY = 28;
  const clinical = healthRecordPdfLines(profile.healthRecord);
  if (clinical.length) {
    doc.setFont("helvetica", "bold");
    doc.text("Ficha clínica", 14, 30);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const half = Math.ceil(clinical.length / 2);
    const colWidth = (pageWidth - 28) / 2 - 4;
    const left = doc.splitTextToSize(clinical.slice(0, half).join("\n"), colWidth);
    const right = doc.splitTextToSize(clinical.slice(half).join("\n"), colWidth);
    doc.text(left, 14, 35);
    doc.text(right, 14 + colWidth + 8, 35);
    const rows = Math.max(left.length, right.length);
    let bottom = 35 + rows * 4;
    const updated = profile.healthRecord.updatedAt;
    if (updated) {
      doc.setTextColor(110);
      doc.text(`Atualizada em ${new Date(updated).toLocaleDateString("pt-BR")}`, 14, bottom + 1);
      doc.setTextColor(0);
      bottom += 5;
    }
    doc.setFontSize(10);
    tableY = bottom + 2;
  }

  const body = eachDay(startDate, endDate).map((day) => {
    const ofDay = measurements.filter((item) => item.date === day).sort(byTime);
    return [
      formatDate(day),
      ...COLUMNS.map((column) =>
        ofDay
          .filter((item) => column.periods.includes(item.period))
          .map(formatReading)
          .join("\n"),
      ),
    ];
  });

  autoTable(doc, {
    startY: tableY,
    head: [["DATA", ...COLUMNS.map((column) => column.title)]],
    body,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      halign: "center",
      valign: "middle",
      minCellHeight: 8,
    },
    headStyles: { fillColor: [200, 200, 200], textColor: 20, fontStyle: "bold", fontSize: 8 },
    columnStyles: { 0: { cellWidth: 24 } },
  });

  let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Períodos que não têm coluna na tabela (após jantar, madrugada, outro).
  const others = measurements
    .filter((item) => !TABLE_PERIODS.has(item.period))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  if (others.length) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Outras medições (horários sem coluna na tabela)", 14, y);
    doc.setFont("helvetica", "normal");
    autoTable(doc, {
      startY: y + 3,
      head: [["DATA", "HORA", "MOMENTO", "GLICEMIA", "OBSERVAÇÃO"]],
      body: others.map((item) => [
        formatDate(item.date),
        item.time ?? "",
        getPeriodLabel(item.period),
        formatReading(item),
        item.notes ?? "",
      ]),
      theme: "grid",
      styles: { fontSize: 8 },
      headStyles: { fillColor: [200, 200, 200], textColor: 20, fontStyle: "bold" },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  if (y > doc.internal.pageSize.getHeight() - 20) {
    doc.addPage();
    y = 16;
  }

  const values = measurements.map((item) => item.glucoseValue);
  const inTarget = values.filter((v) => v >= profile.targetMin && v <= profile.targetMax).length;
  doc.setFontSize(9);
  if (values.length) {
    const average = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
    doc.text(
      `Medições: ${values.length}   Média: ${average} mg/dL   Mínima: ${Math.min(...values)}   Máxima: ${Math.max(...values)}   Na meta: ${Math.round((inTarget / values.length) * 100)}%   (U = unidades de insulina)`,
      14,
      y,
    );
  }
  doc.setTextColor(110);
  doc.text(
    "Gerado pelo NIVELO, um diário pessoal. Não é dispositivo médico.",
    pageWidth - 14,
    doc.internal.pageSize.getHeight() - 8,
    { align: "right" },
  );

  return doc;
}
