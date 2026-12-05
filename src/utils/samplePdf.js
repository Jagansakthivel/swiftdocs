import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Renders a realistic raster studio figure plate onto an HTMLCanvasElement
 * and returns PNG bytes for embedding into the sample PDF.
 */
async function createStudioFigurePng(seedIndex) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");

  // Warm paper/studio plate background
  ctx.fillStyle = "#F4F1EA";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(20, 20, 19, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 40; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 40; y < canvas.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Soft tonal photographic gradient bands (realistic continuous-tone raster content)
  const grad = ctx.createLinearGradient(80, 60, 880, 480);
  if (seedIndex === 0) {
    grad.addColorStop(0, "#D93829");
    grad.addColorStop(0.5, "#8E4B3E");
    grad.addColorStop(1, "#2A2825");
  } else if (seedIndex === 1) {
    grad.addColorStop(0, "#2F4F4F");
    grad.addColorStop(0.55, "#6E6B64");
    grad.addColorStop(1, "#D93829");
  } else {
    grad.addColorStop(0, "#141413");
    grad.addColorStop(0.6, "#5C5A55");
    grad.addColorStop(1, "#C9C3B8");
  }

  ctx.fillStyle = grad;
  ctx.fillRect(72, 64, 816, 360);

  // Add subtle paper grain noise so PNG is realistic continuous-tone imagery
  const imgData = ctx.getImageData(72, 64, 816, 360);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = ((i * 2654435761) % 19) - 9;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(imgData, 72, 64);

  // Caption bar
  ctx.fillStyle = "#141413";
  ctx.font = "600 20px sans-serif";
  ctx.fillText(
    `FIG. 0${seedIndex + 1} — STUDIO SPECIMEN PLATE (960 × 540)`,
    72,
    470
  );

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Generates a realistic 3-page A4 mixed-content (text + embedded raster figures)
 * sample PDF in browser memory for offline-first testing and real compression.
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
      kicker: "STUDIO / 2026",
      title: "Field notes",
      subtitle: "A collection of spatial paper observations",
      body: [
        "This 3-page A4 specimen combines crisp vector typography with embedded",
        "raster plates, matching real-world reports and scanned studio proofs.",
        "All processing stays inside browser memory with zero server uploads.",
      ],
    },
    {
      kicker: "STUDIO / 2026",
      title: "Material study",
      subtitle: "Surface elevation, ink contrast & tonal plates",
      body: [
        "Use Compress PDF to re-encode embedded imagery across Light, Balanced,",
        "or Extreme presets, then inspect the real output in Split Loupe.",
      ],
    },
    {
      kicker: "STUDIO / 2026",
      title: "Research index",
      subtitle: "Workflow chaining without re-uploading",
      body: [
        "Generated outputs remain in your active session so you can chain",
        "directly into Protect PDF or Split & Extract in one click.",
      ],
    },
  ];

  for (let idx = 0; idx < pages.length; idx++) {
    const spec = pages[idx];
    const page = pdfDoc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: rgb(0.988, 0.984, 0.976),
    });

    page.drawText(spec.kicker, {
      x: 56,
      y: height - 72,
      size: 9,
      font: courier,
      color: rgb(0.43, 0.42, 0.39),
    });

    page.drawText(spec.title, {
      x: 56,
      y: height - 114,
      size: 28,
      font: helveticaBold,
      color: rgb(0.08, 0.08, 0.075),
    });

    page.drawText(spec.subtitle, {
      x: 56,
      y: height - 140,
      size: 13,
      font: timesItalic,
      color: rgb(0.36, 0.35, 0.33),
    });

    page.drawLine({
      start: { x: 56, y: height - 162 },
      end: { x: width - 56, y: height - 162 },
      thickness: 0.75,
      color: rgb(0.84, 0.82, 0.79),
    });

    spec.body.forEach((line, lineIdx) => {
      page.drawText(line, {
        x: 56,
        y: height - 196 - lineIdx * 20,
        size: 11,
        font: helvetica,
        color: rgb(0.16, 0.16, 0.15),
      });
    });

    // Embed realistic raster specimen plate
    const pngBytes = await createStudioFigurePng(idx);
    const embeddedPng = await pdfDoc.embedPng(pngBytes);
    const imgWidth = width - 112;
    const imgHeight = (imgWidth * 540) / 960;
    page.drawImage(embeddedPng, {
      x: 56,
      y: height - 290 - imgHeight,
      width: imgWidth,
      height: imgHeight,
    });

    page.drawText(String(idx + 1).padStart(2, "0"), {
      x: width - 74,
      y: 44,
      size: 9,
      font: courier,
      color: rgb(0.43, 0.42, 0.39),
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new File([pdfBytes], "SwiftDocs-Studio-Sample.pdf", {
    type: "application/pdf",
  });
}
