import { test, expect } from "@playwright/test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Document, Packer, Paragraph } from "docx";
import { readFile } from "node:fs/promises";

// Freeze the V2 IDs/titles as a compatibility contract; these aren't the
// application registry so removing or miswiring a registered tool fails tests.
const originalTools = [
  ["pdf-compress", "Compress PDF", "pdf"],
  ["pdf-merge", "Merge PDF", "merge"],
  ["pdf-split", "Split & Extract", "pdf"],
  ["docx-to-pdf", "DOCX ↔ PDF", "docx"],
  ["images-to-pdf", "Images to PDF", "image"],
  ["photo-compress", "Photo Compressor", "image"],
  ["pdf-to-images", "PDF to Images", "pdf"],
  ["pdf-reorder", "Reorder & Rotate", "pdf"],
  ["photo-convert", "Resize & Convert", "image"],
  ["pdf-sign", "Sign PDF", "pdf"],
  ["pdf-flatten", "Flatten & Scrub", "pdf"],
  ["pdf-unlock", "Unlock PDF", "pdf"],
  ["pdf-protect", "Protect PDF", "pdf"],
  ["pdf-watermark", "Watermark & Page Numbers", "pdf"],
  ["pdf-rename", "Batch File Renamer", "image"],
];

let pdfBuffer, docxBuffer;

test.beforeAll(async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const text of ["SwiftDocs regression page one", "SwiftDocs regression page two"]) {
    pdf.addPage([300, 400]).drawText(text, { x: 15, y: 350, size: 14, font });
  }
  pdfBuffer = Buffer.from(await pdf.save());
  docxBuffer = await Packer.toBuffer(new Document({
    sections: [{ children: [new Paragraph("SwiftDocs test document")] }],
  }));
});

test.beforeEach(async ({ page }) => {
  // Tests use generated local fixtures and don't depend on third-party fonts.
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.route("https://fonts.gstatic.com/**", (route) => route.abort());
});

function pdfFile(name = "fixture.pdf") {
  return { name, mimeType: "application/pdf", buffer: pdfBuffer };
}

async function imageFile(page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#d93829";
    ctx.fillRect(0, 0, 48, 32);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return { name: "fixture.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

const inspector = (page) => page.locator("main aside:visible");

for (const [id, title, kind] of originalTools) {
  test(`opens and mounts original tool ${id}`, async ({ page }, testInfo) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`/#${id}`);
    await expect(page.getByRole("button", { name: "SwiftDocs Home" })).toBeVisible();
    if (kind === "pdf") {
      await expect(page.getByRole("heading", { name: "Drop a document to begin." })).toBeVisible();
    }
    const files = kind === "merge"
      ? [pdfFile("first.pdf"), pdfFile("second.pdf")]
      : kind === "image"
        ? await imageFile(page)
        : kind === "docx"
          ? { name: "fixture.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: docxBuffer }
          : pdfFile();
    await page.locator('main input[type="file"]').first().setInputFiles(files);
    await expect(inspector(page).getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    if (kind === "pdf" && testInfo.project.name === "mobile") {
      await expect(page.getByRole("navigation", { name: "Command dock" })).toHaveCSS("opacity", "0");
      await inspector(page).getByRole("button", { name: `Close ${title}`, exact: true }).click();
      await expect(page.getByRole("navigation", { name: "Command dock" })).toHaveCSS("opacity", "1");
      await expect(page.getByRole("heading", { name: "fixture.pdf" })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test("drawer and command palette expose every original tool, including search and category navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^All \d+ tools$/ }).click();
  const drawer = page.getByRole("dialog", { name: "All studio tools" });
  for (const [, title] of originalTools) {
    await expect(drawer.getByRole("button", { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })).toBeVisible();
  }
  await drawer.getByRole("button", { name: "Images & Batch", exact: true }).click();
  await expect(drawer.getByRole("button", { name: /Photo Compressor/ })).toBeVisible();
  await expect(drawer.getByRole("button", { name: /^Merge PDF/ })).toHaveCount(0);
  await drawer.getByRole("button", { name: "All Tools", exact: true }).click();
  await drawer.getByPlaceholder(/^Search \d+ tools/).fill("watermark");
  await drawer.getByRole("button", { name: /^Watermark & Page Numbers/ }).click();
  await expect(page).toHaveURL(/#pdf-watermark$/);
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  for (const [, title] of originalTools) {
    await expect(palette.getByRole("button", { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })).toBeVisible();
  }
  await palette.getByPlaceholder("Type a tool or command...").fill("sign pdf");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#pdf-sign$/);
  await expect(page.getByRole("heading", { name: "Drop a document to begin." })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#pdf-watermark$/);
});

test("merge downloads a valid four-page PDF", async ({ page }) => {
  await page.goto("/#pdf-merge");
  await page.locator('main input[type="file"]').first().setInputFiles([pdfFile("a.pdf"), pdfFile("b.pdf")]);
  await inspector(page).getByRole("button", { name: "Merge 2 PDFs", exact: true }).click();
  await expect(inspector(page).getByRole("heading", { name: "Export ready" })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await inspector(page).getByRole("button", { name: "Download PDF", exact: true }).click();
  const download = await downloadPromise;
  const result = await PDFDocument.load(await readFile(await download.path()));
  expect(result.getPageCount()).toBe(4);
});

test("image-to-PDF chains a real generated file into the shared compression canvas", async ({ page }) => {
  await page.goto("/#images-to-pdf");
  await page.locator('main input[type="file"]').first().setInputFiles(await imageFile(page));
  await inspector(page).getByRole("button", { name: "Convert 1 image", exact: true }).click();
  await expect(inspector(page).getByRole("heading", { name: "Export ready" })).toBeVisible();
  await inspector(page).getByRole("button", { name: "Compress PDF", exact: true }).click();
  await expect(page).toHaveURL(/#pdf-compress$/);
  await expect(inspector(page).getByRole("heading", { name: "Compress PDF" })).toBeVisible();
  await inspector(page).getByRole("button", { name: "Compress PDF", exact: true }).click();
  await expect(inspector(page).getByRole("heading", { name: "Export ready" })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await inspector(page).getByRole("button", { name: /^(Download PDF|Download compressed anyway)$/ }).click();
  const download = await downloadPromise;
  const result = await PDFDocument.load(await readFile(await download.path()));
  expect(result.getPageCount()).toBe(1);
});
