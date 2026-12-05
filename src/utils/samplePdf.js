import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Generates a real 3-page A4 sample PDF in browser memory for offline-first testing.
 * @returns {Promise<File>}
 */
export async function createSamplePdfFile() {
  const pdfDoc = await PDFDocument.create();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const timesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const courier = await pdfDoc.embedFont(StandardFonts.Courier);

  const pages = [
    {
      kicker: "SWIFTDOCS STUDIO SPECIMEN · 01",
      title: "Spatial Paper Architecture",
      subtitle: "Local-first document processing in browser memory",
      body: [
        "This sample A4 document is generated locally in your browser using pdf-lib.",
        "No files are uploaded to any server or external cloud service.",
        "Use the floating command dock below to compress, split, sign, protect,",
        "or inspect individual pages at full studio fidelity.",
      ],
      metrics: [
        ["Format", "ISO 216 A4 (595 × 842 pt)"],
        ["Privacy", "100% Client-Side Memory"],
        ["Pages", "3-Page Proof Spread"],
      ],
    },
    {
      kicker: "SWIFTDOCS STUDIO SPECIMEN · 02",
      title: "Compression & Loupe Fidelity",
      subtitle: "Real raster & structural comparison without simulated filters",
      body: [
        "When you run Compress PDF, SwiftDocs renders and re-encodes pages locally.",
        "The Split Loupe compares the actual rendered original page against the",
        "actual compressed output at identical dimensions and scale.",
        "Vector rules, fine typography, and shaded blocks below help verify detail.",
      ],
      metrics: [
        ["Presets", "Light · Balanced · Extreme"],
        ["Chaining", "Direct Blob handoff to Protect / Split"],
        ["Fonts", "Embedded Standard Typeface Specimen"],
      ],
    },
    {
      kicker: "SWIFTDOCS STUDIO SPECIMEN · 03",
      title: "Workflow Chaining & Export",
      subtitle: "Continue seamlessly across tools without re-uploading",
      body: [
        "Every generated output stays in your active in-memory studio session.",
        "After compressing, you can chain directly into Protect PDF or Split & Extract,",
        "or download the final artifact with preserved filename and MIME type.",
      ],
      metrics: [
        ["Session", "In-Memory Document Store"],
        ["Cleanup", "Automatic Object URL Revocation"],
        ["Offline", "Service Worker Cached"],
      ],
    },
  ];

  pages.forEach((spec, idx) => {
    // Standard A4 in points: 595.28 x 841.89
    const page = pdfDoc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    // Warm paper background
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: rgb(0.988, 0.984, 0.976),
    });

    // Signal-red top accent bar
    page.drawRectangle({
      x: 56,
      y: height - 64,
      width: 28,
      height: 4,
      color: rgb(0.851, 0.22, 0.161),
    });

    // Kicker
    page.drawText(spec.kicker, {
      x: 56,
      y: height - 88,
      size: 9,
      font: courier,
      color: rgb(0.43, 0.42, 0.39),
    });

    // Title
    page.drawText(spec.title, {
      x: 56,
      y: height - 128,
      size: 26,
      font: helveticaBold,
      color: rgb(0.08, 0.08, 0.075),
    });

    // Subtitle
    page.drawText(spec.subtitle, {
      x: 56,
      y: height - 154,
      size: 13,
      font: timesItalic,
      color: rgb(0.36, 0.35, 0.33),
    });

    // Hairline divider
    page.drawLine({
      start: { x: 56, y: height - 178 },
      end: { x: width - 56, y: height - 178 },
      thickness: 0.75,
      color: rgb(0.84, 0.82, 0.79),
    });

    // Body paragraphs
    spec.body.forEach((line, lineIdx) => {
      page.drawText(line, {
        x: 56,
        y: height - 216 - lineIdx * 22,
        size: 11.5,
        font: helvetica,
        color: rgb(0.16, 0.16, 0.15),
      });
    });

    // Specimen grid box for visual compression testing
    const boxY = height - 450;
    page.drawRectangle({
      x: 56,
      y: boxY,
      width: width - 112,
      height: 120,
      color: rgb(0.95, 0.94, 0.92),
      borderColor: rgb(0.84, 0.82, 0.79),
      borderWidth: 0.75,
    });

    spec.metrics.forEach(([label, val], mIdx) => {
      const rowY = boxY + 86 - mIdx * 32;
      page.drawText(label.toUpperCase(), {
        x: 74,
        y: rowY,
        size: 8.5,
        font: courier,
        color: rgb(0.43, 0.42, 0.39),
      });
      page.drawText(val, {
        x: 190,
        y: rowY,
        size: 10.5,
        font: helveticaBold,
        color: rgb(0.08, 0.08, 0.075),
      });
    });

    // Footer index
    page.drawText(`Page ${idx + 1} of ${pages.length} · SwiftDocs Studio`, {
      x: 56,
      y: 48,
      size: 9,
      font: courier,
      color: rgb(0.43, 0.42, 0.39),
    });
  });

  const pdfBytes = await pdfDoc.save();
  return new File([pdfBytes], "SwiftDocs-Studio-Sample.pdf", {
    type: "application/pdf",
  });
}
