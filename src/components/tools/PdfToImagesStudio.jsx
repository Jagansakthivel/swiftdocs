import { useState, useEffect, useRef } from "react";
import { zipSync } from "fflate";
import { CaretLeft, CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioSelect,
  SegmentedTabs,
  StudioPrimaryButton,
  MetricReadout,
} from "../studio/StudioControls";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

const RANGE_OPTIONS = [
  { value: "all", label: "All pages" },
  { value: "selected", label: "Selected pages" },
];

const FORMAT_OPTIONS = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
];

const SCALE_OPTIONS = [
  { value: "1", label: "72 DPI (1×)" },
  { value: "2", label: "150 DPI (2×)" },
  { value: "3", label: "216 DPI (3×)" },
];

function PdfImgThumb({ pdfDoc, pageNumber, scale }) {
  const canvasRef = useRef(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    renderPdfPageToCanvas(pdfDoc, pageNumber, canvasRef.current, scale)
      .then(() => {
        if (!cancelled) setRendered(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <canvas
      ref={canvasRef}
      className="block rounded-[2px]"
      style={{
        minWidth: rendered ? undefined : `${Math.round(595 * scale)}px`,
        minHeight: rendered ? undefined : `${Math.round(842 * scale)}px`,
      }}
    />
  );
}

export default function PdfToImagesStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    processing,
    setProcessing,
    chainFilesToTool,
  } = useDocumentSession();

  const [pdfHandle, setPdfHandle] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [rangeMode, setRangeMode] = useState("all"); // 'all' | 'selected'
  const [selectedPages, setSelectedPages] = useState(new Set());
  const [format, setFormat] = useState("image/png");
  const [scale, setScale] = useState("2");
  const [downloadMode, setDownloadMode] = useState("zip"); // 'images' | 'zip'
  const [renderedImages, setRenderedImages] = useState([]); // [{ pageNum, blob, file, url, width, height }]
  const [mobilePage, setMobilePage] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");

  const renderedRef = useRef([]);
  renderedRef.current = renderedImages;

  const file = activeDocument?.ext === "pdf" ? activeDocument.file : null;

  useEffect(() => {
    return () => {
      renderedRef.current.forEach((img) => {
        if (img.url) URL.revokeObjectURL(img.url);
      });
    };
  }, []);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let handle = null;
    setError("");
    setRenderedImages((prev) => {
      prev.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      return [];
    });

    loadPdfDocument(file)
      .then((h) => {
        if (cancelled) {
          h.destroy();
          return;
        }
        handle = h;
        setPdfHandle(h);
        setNumPages(h.numPages);
        setSelectedPages(
          new Set(Array.from({ length: h.numPages }, (_, i) => i + 1))
        );
        setMobilePage(1);
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            "Could not load this PDF. If it is password-protected, unlock it first."
          );
        }
      });

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [file]);

  const togglePage = (p) => {
    setRangeMode("selected");
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const targetPages =
    rangeMode === "all"
      ? Array.from({ length: numPages }, (_, i) => i + 1)
      : Array.from(selectedPages).sort((a, b) => a - b);

  const exportImages = async () => {
    if (!pdfHandle?.pdfDoc || targetPages.length === 0 || processing.active) {
      return;
    }
    setError("");
    setRenderedImages((prev) => {
      prev.forEach((p) => p.url && URL.revokeObjectURL(p.url));
      return [];
    });

    const numScale = Number(scale) || 2;
    const extMap = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    const ext = extMap[format] || "png";
    const baseName = file.name.replace(/\.pdf$/i, "");

    setProcessing({
      active: true,
      progress: 0,
      total: targetPages.length,
      label: `Rendering 0 of ${targetPages.length}`,
    });

    try {
      const results = [];
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      for (let i = 0; i < targetPages.length; i++) {
        const pageNum = targetPages[i];
        setProcessing({
          active: true,
          progress: i + 1,
          total: targetPages.length,
          label: `Rendering page ${pageNum} (${i + 1} of ${targetPages.length})`,
        });

        const page = await pdfHandle.pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: numScale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;

        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, format, 0.92)
        );
        const pad = String(pageNum).padStart(String(numPages).length, "0");
        const filename = `${baseName}_page_${pad}.${ext}`;
        const imgFile = new File([blob], filename, { type: format });

        results.push({
          pageNum,
          blob,
          file: imgFile,
          url: URL.createObjectURL(blob),
          filename,
          width: canvas.width,
          height: canvas.height,
        });
      }

      setRenderedImages(results);

      // Trigger download according to selected mode
      if (downloadMode === "zip" && results.length > 1) {
        const zipFiles = {};
        for (const r of results) {
          zipFiles[r.filename] = new Uint8Array(await r.blob.arrayBuffer());
        }
        const zipped = zipSync(zipFiles, { level: 1 });
        const zipBlob = new Blob([zipped], { type: "application/zip" });
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${baseName}_images.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        for (const r of results) {
          const a = document.createElement("a");
          a.href = r.url;
          a.download = r.filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      }
    } catch (err) {
      setError(err?.message || "Failed to render PDF pages to images.");
    } finally {
      setProcessing({ active: false, progress: 0, total: 0, label: "" });
    }
  };

  const totalRenderedSize = renderedImages.reduce(
    (s, r) => s + r.blob.size,
    0
  );

  return (
    <>
      <WorkspaceCanvas
        title={file?.name || "PDF to Images"}
        subtitle={`${numPages} ${numPages === 1 ? "page" : "pages"} · ${targetPages.length} to export`}
        hasInspector={true}
        zoom={zoom}
        onZoomChange={setZoom}
      >
        {/* Desktop Selectable PDF Spread (Matches T07-desktop) */}
        <div className="no-scrollbar hidden max-w-full items-start gap-7 overflow-x-auto px-2 py-2 md:flex">
          {pdfHandle?.pdfDoc &&
            Array.from({ length: numPages }, (_, idx) => idx + 1).map(
              (pageNum) => {
                const isSelected =
                  rangeMode === "all" || selectedPages.has(pageNum);
                return (
                  <ProofCard
                    key={pageNum}
                    indexLabel={String(pageNum).padStart(2, "0")}
                    selected={isSelected}
                    onClick={() => togglePage(pageNum)}
                  >
                    <PdfImgThumb
                      pdfDoc={pdfHandle.pdfDoc}
                      pageNumber={pageNum}
                      scale={0.44 * zoom}
                    />
                  </ProofCard>
                );
              }
            )}
        </div>

        {/* Mobile Single-Page Preview + Page Overview */}
        <div className="flex w-full flex-col items-center gap-4 md:hidden">
          {pdfHandle?.pdfDoc && (
            <ProofCard
              indexLabel={String(mobilePage).padStart(2, "0")}
              selected={
                rangeMode === "all" || selectedPages.has(mobilePage)
              }
              onClick={() => togglePage(mobilePage)}
            >
              <PdfImgThumb
                pdfDoc={pdfHandle.pdfDoc}
                pageNumber={mobilePage}
                scale={0.46}
              />
            </ProofCard>
          )}

          {numPages > 1 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={mobilePage <= 1}
                onClick={() => setMobilePage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
              >
                <CaretLeft size={15} weight="bold" />
              </button>
              <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                {String(mobilePage).padStart(2, "0")} /{" "}
                {String(numPages).padStart(2, "0")}
              </span>
              <button
                type="button"
                disabled={mobilePage >= numPages}
                onClick={() => setMobilePage((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
              >
                <CaretRight size={15} weight="bold" />
              </button>
            </div>
          )}

          {numPages > 0 && (
            <div className="w-full max-w-[342px]">
              <button
                type="button"
                onClick={() => setOverviewOpen((o) => !o)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-[12px] border border-hairline bg-floating px-4 py-3 text-left shadow-sm"
              >
                <span className="text-[13px] font-medium text-ink">
                  Selected pages
                </span>
                <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                  <span>{targetPages.length} pages</span>
                  <CaretRight
                    size={12}
                    weight="bold"
                    className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                  />
                </span>
              </button>

              {overviewOpen && (
                <div className="mt-2 flex flex-wrap gap-1.5 rounded-[12px] border border-hairline bg-floating p-3 shadow-sm">
                  {Array.from({ length: numPages }, (_, i) => i + 1).map(
                    (p) => {
                      const active =
                        rangeMode === "all" || selectedPages.has(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            togglePage(p);
                            setMobilePage(p);
                          }}
                          className={`min-h-[36px] min-w-[36px] rounded-[8px] px-2 font-mono text-xs tabular-nums ${
                            active
                              ? "bg-[#D93829] font-semibold text-white"
                              : "bg-chip text-ink-secondary"
                          }`}
                        >
                          {String(p).padStart(2, "0")}
                        </button>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </WorkspaceCanvas>

      <StudioInspector
        title="PDF to Images"
        onCloseMobile={onCloseMobileSheet}
        processing={processing}
        footer={
          <StudioPrimaryButton
            onClick={exportImages}
            disabled={!file || targetPages.length === 0 || processing.active}
          >
            {processing.active
              ? "Rendering..."
              : `Export ${targetPages.length} ${targetPages.length === 1 ? "image" : "images"}`}
          </StudioPrimaryButton>
        }
      >
        <StudioField label="Page range" htmlFor="pdf-img-range">
          <StudioSelect
            id="pdf-img-range"
            value={rangeMode}
            onChange={(e) => setRangeMode(e.target.value)}
            options={RANGE_OPTIONS}
          />
        </StudioField>

        <StudioField label="Image format" htmlFor="pdf-img-format">
          <StudioSelect
            id="pdf-img-format"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            options={FORMAT_OPTIONS}
          />
        </StudioField>

        <StudioField label="Resolution" htmlFor="pdf-img-scale">
          <StudioSelect
            id="pdf-img-scale"
            value={scale}
            onChange={(e) => setScale(e.target.value)}
            options={SCALE_OPTIONS}
          />
        </StudioField>

        <StudioField label="Download">
          <SegmentedTabs
            layoutId="pdf-img-download-pill"
            ariaLabel="Download mode"
            value={downloadMode}
            onChange={setDownloadMode}
            tabs={[
              { value: "images", label: "Images" },
              { value: "zip", label: "ZIP" },
            ]}
          />
        </StudioField>

        {renderedImages.length > 0 && (
          <div className="space-y-3 border-t border-hairline pt-3">
            <div className="grid grid-cols-2 gap-3">
              <MetricReadout
                label="Exported"
                value={`${renderedImages.length} files`}
                subtext={`${renderedImages[0].width}×${renderedImages[0].height} px`}
              />
              <MetricReadout
                label="Total size"
                value={formatBytes(totalRenderedSize)}
                tone="savings"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex flex-wrap items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() =>
                    chainFilesToTool(
                      renderedImages.map((r) => r.file),
                      "photo-compress"
                    )
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Photo Compress</span>
                  <CaretRight size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    chainFilesToTool(
                      renderedImages.map((r) => r.file),
                      "photo-convert"
                    )
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Resize</span>
                  <CaretRight size={11} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-[#D93829]/30 bg-[#D93829]/5 p-3 text-xs text-ink"
          >
            <WarningCircle
              size={16}
              weight="fill"
              className="mt-0.5 shrink-0 text-[#D93829]"
            />
            <span>{error}</span>
          </div>
        )}
      </StudioInspector>
    </>
  );
}
