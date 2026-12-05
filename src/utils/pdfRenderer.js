import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.js?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * Loads a PDF File or Blob into PDF.js and returns the document handle + cleanup.
 * @param {File|Blob} fileOrBlob
 */
export async function loadPdfDocument(fileOrBlob) {
  const arrayBuffer = await fileOrBlob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  return {
    pdfDoc,
    numPages: pdfDoc.numPages,
    destroy: async () => {
      try {
        await pdfDoc.destroy();
      } catch {
        // Ignore cleanup errors if already destroyed
      }
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

/**
 * Renders a single PDF page onto a target HTMLCanvasElement with cancellation support.
 */
export async function renderPdfPageToCanvas(
  pdfDoc,
  pageNumber,
  canvas,
  scale = 1.25
) {
  if (!pdfDoc || !canvas) return null;
  const page = await pdfDoc.getPage(pageNumber);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale });

  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const renderTask = page.render({
    canvasContext: ctx,
    viewport,
  });

  await renderTask.promise;
  return {
    width: viewport.width,
    height: viewport.height,
  };
}
