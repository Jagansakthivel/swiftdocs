import { useState, useEffect, useRef } from "react";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { CaretLeft, CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  SegmentedTabs,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

const POSITION_OPTIONS = [
  { value: "center", label: "Center (Diagonal)" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
];

const TARGET_OPTIONS = [
  { value: "all", label: "All pages" },
  { value: "skip-first", label: "Skip first page" },
];

export default function WatermarkPdfStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [pdfHandle, setPdfHandle] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [mode, setMode] = useState("watermark"); // 'watermark' | 'numbers'
  const [text, setText] = useState("DRAFT");
  const [position, setPosition] = useState("center");
  const [opacity, setOpacity] = useState(20);
  const [pageTarget, setPageTarget] = useState("all");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const canvasRef = useRef(null);
  const file = activeDocument?.ext === "pdf" ? activeDocument.file : null;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let handle = null;
    setError("");
    setOutput(null);

    loadPdfDocument(file)
      .then((h) => {
        if (cancelled) {
          h.destroy();
          return;
        }
        handle = h;
        setPdfHandle(h);
        setNumPages(h.numPages);
        setCurrentPage(1);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load PDF. If encrypted, unlock it first.");
        }
      });

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [file, setOutput]);

  useEffect(() => {
    if (!pdfHandle?.pdfDoc || !canvasRef.current) return;
    renderPdfPageToCanvas(
      pdfHandle.pdfDoc,
      currentPage,
      canvasRef.current,
      0.55 * zoom
    ).catch(() => {});
  }, [pdfHandle, currentPage, zoom]);

  const applyOverlay = async () => {
    if (!file || processing.active) return;
    if (mode === "watermark" && !text.trim()) {
      setError("Enter watermark text.");
      return;
    }

    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Stamping PDF pages...",
    });

    try {
      const buf = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(buf);
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const total = pdfDoc.getPageCount();
      const alpha = Math.max(0.05, Math.min(1, opacity / 100));

      for (let i = 0; i < total; i++) {
        if (pageTarget === "skip-first" && i === 0) continue;
        const page = pdfDoc.getPage(i);
        const { width, height } = page.getSize();

        if (mode === "watermark") {
          const wmText = text.trim();
          const fontSize = position === "center" ? 54 : 24;
          const textW = font.widthOfTextAtSize(wmText, fontSize);

          if (position === "center") {
            page.drawText(wmText, {
              x: Math.max(20, (width - textW * 0.7) / 2),
              y: height * 0.42,
              size: fontSize,
              font,
              color: rgb(0.25, 0.25, 0.25),
              opacity: alpha,
              rotate: degrees(32),
            });
          } else {
            page.drawText(wmText, {
              x: (width - textW) / 2,
              y: position === "top" ? height - 48 : 36,
              size: fontSize,
              font,
              color: rgb(0.25, 0.25, 0.25),
              opacity: alpha,
            });
          }
        } else {
          const label = `${i + 1} / ${total}`;
          const fontSize = 11;
          const textW = font.widthOfTextAtSize(label, fontSize);
          page.drawText(label, {
            x: (width - textW) / 2,
            y: position === "top" ? height - 32 : 28,
            size: fontSize,
            font,
            color: rgb(0.2, 0.2, 0.2),
            opacity: Math.max(0.35, alpha),
          });
        }
      }

      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const baseName = file.name.replace(/\.pdf$/i, "");
      const finalName = `${baseName}_${mode === "watermark" ? "watermarked" : "numbered"}.pdf`;
      const generatedFile = new File([blob], finalName, {
        type: "application/pdf",
      });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount: total,
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(err?.message || "Failed to apply overlay to PDF.");
    } finally {
      setProcessing({ active: false, progress: 0, total: 0, label: "" });
    }
  };

  const handleDownload = () => {
    if (!output?.url) return;
    const a = document.createElement("a");
    a.href = output.url;
    a.download = output.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleResetOutput = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setOutput(null);
    setConfirmReset(false);
  };

  const isExportReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );

  const showOverlayOnCurrentPage =
    !(pageTarget === "skip-first" && currentPage === 1);

  return (
    <>
      {isExportReady ? (
        <DocumentCanvas
          file={output.file}
          output={null}
          viewMode="pages"
          selectedPage={1}
          onSelectPage={() => {}}
          hasInspector={true}
          onCloseDocument={resetSession}
        />
      ) : (
        <WorkspaceCanvas
          title={file?.name || "Watermark & Page Numbers"}
          subtitle={`Page ${currentPage} of ${numPages || "…"}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          <div className="flex flex-col items-center gap-4">
            <ProofCard indexLabel={String(currentPage).padStart(2, "0")}>
              <div className="relative overflow-hidden">
                <canvas ref={canvasRef} className="block rounded-[2px]" />

                {/* Live Overlay Preview */}
                {showOverlayOnCurrentPage && mode === "watermark" && text.trim() && (
                  <div
                    aria-hidden="true"
                    style={{ opacity: opacity / 100 }}
                    className={`pointer-events-none absolute inset-x-0 flex justify-center font-bold tracking-wider text-[#141413] ${
                      position === "center"
                        ? "top-1/2 -translate-y-1/2 -rotate-12 text-3xl sm:text-4xl"
                        : position === "top"
                        ? "top-5 text-base"
                        : "bottom-5 text-base"
                    }`}
                  >
                    {text}
                  </div>
                )}

                {showOverlayOnCurrentPage && mode === "numbers" && (
                  <div
                    aria-hidden="true"
                    style={{ opacity: Math.max(0.35, opacity / 100) }}
                    className={`pointer-events-none absolute inset-x-0 flex justify-center font-mono text-xs text-[#141413] ${
                      position === "top" ? "top-4" : "bottom-4"
                    }`}
                  >
                    {currentPage} / {numPages || 1}
                  </div>
                )}
              </div>
            </ProofCard>

            {numPages > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(currentPage).padStart(2, "0")} /{" "}
                  {String(numPages).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= numPages}
                  onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                  aria-label="Next page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretRight size={15} weight="bold" />
                </button>
              </div>
            )}
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={isExportReady ? "Export ready" : "Watermark & Page Numbers"}
        headerAction={
          isExportReady && (
            <button
              type="button"
              onClick={handleResetOutput}
              className="text-[12px] font-medium text-ink-secondary hover:text-ink"
            >
              {confirmReset ? "Confirm?" : "Reset"}
            </button>
          )
        }
        onCloseMobile={onCloseMobileSheet}
        processing={processing}
        footer={
          isExportReady ? (
            <StudioPrimaryButton onClick={handleDownload}>
              Download PDF
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={applyOverlay}
              disabled={!file || processing.active}
            >
              {processing.active
                ? "Applying..."
                : mode === "watermark"
                ? "Apply watermark"
                : "Apply page numbers"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <StudioField label="Mode">
              <SegmentedTabs
                layoutId="watermark-mode-pill"
                ariaLabel="Overlay mode"
                value={mode}
                onChange={setMode}
                tabs={[
                  { value: "watermark", label: "Watermark" },
                  { value: "numbers", label: "Page numbers" },
                ]}
              />
            </StudioField>

            {mode === "watermark" && (
              <StudioField label="Text" htmlFor="wm-text-input">
                <StudioInput
                  id="wm-text-input"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="DRAFT"
                />
              </StudioField>
            )}

            <StudioField label="Position" htmlFor="wm-pos-select">
              <StudioSelect
                id="wm-pos-select"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                options={POSITION_OPTIONS}
              />
            </StudioField>

            <StudioField
              label={`Opacity · ${opacity}%`}
              htmlFor="wm-opacity-slider"
            >
              <input
                id="wm-opacity-slider"
                type="range"
                min={10}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[#D93829]"
              />
            </StudioField>

            <StudioField label="Pages" htmlFor="wm-target-select">
              <StudioSelect
                id="wm-target-select"
                value={pageTarget}
                onChange={(e) => setPageTarget(e.target.value)}
                options={TARGET_OPTIONS}
              />
            </StudioField>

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
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <MetricReadout
                label="Output size"
                value={formatBytes(output.size)}
              />
              <MetricReadout label="Pages" value={String(output.pageCount)} />
            </div>

            <div className="text-[11px] text-[#2E8540] dark:text-[#34C759]">
              {output.name} · Ready to save
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() =>
                    chainFilesToTool([output.file], "pdf-compress")
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Compress</span>
                  <CaretRight size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => chainFilesToTool([output.file], "pdf-protect")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Protect</span>
                  <CaretRight size={11} weight="bold" />
                </button>
              </div>
            </div>
          </>
        )}
      </StudioInspector>
    </>
  );
}
