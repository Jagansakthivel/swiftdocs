import { useState, useEffect, useRef } from "react";
import { PDFDocument } from "pdf-lib";
import { zipSync } from "fflate";
import { CaretLeft, CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  StudioPrimaryButton,
  MetricReadout,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

const SPLIT_MODES = [
  { value: "selected", label: "Extract selected pages" },
  { value: "burst", label: "Burst all pages (ZIP)" },
];

function parsePageRange(input, totalPages) {
  const clean = input.trim();
  if (!clean) return { valid: true, pages: [] };
  const result = new Set();
  const parts = clean.split(",");
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part.includes("-")) {
      const bounds = part.split("-").map((s) => Number(s.trim()));
      if (
        bounds.length !== 2 ||
        !Number.isInteger(bounds[0]) ||
        !Number.isInteger(bounds[1]) ||
        bounds[0] < 1 ||
        bounds[1] > totalPages ||
        bounds[0] > bounds[1]
      ) {
        return {
          valid: false,
          error: `Invalid range "${part}". Use pages between 1 and ${totalPages}.`,
        };
      }
      for (let p = bounds[0]; p <= bounds[1]; p++) result.add(p);
    } else {
      const num = Number(part);
      if (!Number.isInteger(num) || num < 1 || num > totalPages) {
        return {
          valid: false,
          error: `Invalid page "${part}". Must be between 1 and ${totalPages}.`,
        };
      }
      result.add(num);
    }
  }
  return { valid: true, pages: Array.from(result).sort((a, b) => a - b) };
}

function formatPagesToRange(pagesSet) {
  return Array.from(pagesSet)
    .sort((a, b) => a - b)
    .join(", ");
}

function SplitPageThumb({ pdfDoc, pageNumber, scale }) {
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

export default function SplitPdfStudio({ onCloseMobileSheet }) {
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
  const [mode, setMode] = useState("selected"); // 'selected' | 'burst'
  const [selectedPages, setSelectedPages] = useState(new Set([1]));
  const [rangeText, setRangeText] = useState("1");
  const [outputName, setOutputName] = useState("extracted.pdf");
  const [mobilePage, setMobilePage] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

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
        const initial = new Set([1]);
        setSelectedPages(initial);
        setRangeText("1");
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
  }, [file, setOutput]);

  const togglePage = (pageNum) => {
    setError("");
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      setRangeText(formatPagesToRange(next));
      return next;
    });
  };

  const handleRangeChange = (val) => {
    setRangeText(val);
    if (!numPages) return;
    const parsed = parsePageRange(val, numPages);
    if (parsed.valid) {
      setError("");
      setSelectedPages(new Set(parsed.pages));
    } else {
      setError(parsed.error);
    }
  };

  const selectAll = () => {
    const all = new Set(Array.from({ length: numPages }, (_, i) => i + 1));
    setSelectedPages(all);
    setRangeText(formatPagesToRange(all));
    setError("");
  };

  const clearSelection = () => {
    setSelectedPages(new Set());
    setRangeText("");
  };

  const runSplit = async () => {
    if (!file || processing.active) return;
    if (mode === "selected") {
      const parsed = parsePageRange(rangeText, numPages);
      if (!parsed.valid) {
        setError(parsed.error);
        return;
      }
      if (parsed.pages.length === 0) {
        setError("Select at least one page to extract.");
        return;
      }
    }

    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: mode === "selected" ? "Extracting pages..." : "Bursting pages...",
    });

    try {
      const arrayBuffer = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(arrayBuffer);
      const baseName = file.name.replace(/\.pdf$/i, "");

      if (mode === "selected") {
        const outDoc = await PDFDocument.create();
        const sortedIndices = Array.from(selectedPages)
          .sort((a, b) => a - b)
          .map((p) => p - 1);

        const copiedPages = await outDoc.copyPages(srcDoc, sortedIndices);
        copiedPages.forEach((p) => outDoc.addPage(p));

        const pdfBytes = await outDoc.save();
        const blob = new Blob([pdfBytes], { type: "application/pdf" });
        const cleanName = (outputName.trim() || `${baseName}_extracted`).replace(
          /\.pdf$/i,
          ""
        );
        const finalName = `${cleanName}.pdf`;
        const generatedFile = new File([blob], finalName, {
          type: "application/pdf",
        });

        setOutput({
          blob,
          file: generatedFile,
          name: finalName,
          size: blob.size,
          pageCount: sortedIndices.length,
          mimeType: "application/pdf",
        });
      } else {
        const zipFiles = {};
        for (let i = 0; i < numPages; i++) {
          const singleDoc = await PDFDocument.create();
          const [copied] = await singleDoc.copyPages(srcDoc, [i]);
          singleDoc.addPage(copied);
          const singleBytes = await singleDoc.save();
          const pad = String(i + 1).padStart(String(numPages).length, "0");
          zipFiles[`${baseName}_page_${pad}.pdf`] = new Uint8Array(singleBytes);
        }

        const zipped = zipSync(zipFiles, { level: 1 });
        const zipBlob = new Blob([zipped], { type: "application/zip" });
        const zipName = `${baseName}_all_pages.zip`;

        setOutput({
          blob: zipBlob,
          name: zipName,
          size: zipBlob.size,
          pageCount: numPages,
          mimeType: "application/zip",
        });
      }
    } catch (err) {
      setError(err?.message || "Failed to split PDF.");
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

  const isPdfExportReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );
  const isZipExportReady = Boolean(
    output?.blob && output?.mimeType === "application/zip"
  );

  return (
    <>
      {isPdfExportReady ? (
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
          title={file?.name || "Split & Extract"}
          subtitle={`${numPages} ${numPages === 1 ? "page" : "pages"} · ${selectedPages.size} selected`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          {/* Desktop Selectable Page Spread (Matches T03-desktop) */}
          <div className="no-scrollbar hidden max-w-full items-start gap-7 overflow-x-auto px-2 py-2 md:flex">
            {pdfHandle?.pdfDoc &&
              Array.from({ length: numPages }, (_, idx) => idx + 1).map(
                (pageNum) => {
                  const isSelected =
                    mode === "burst" || selectedPages.has(pageNum);
                  return (
                    <ProofCard
                      key={pageNum}
                      indexLabel={
                        isSelected
                          ? `${String(pageNum).padStart(2, "0")} · Selected`
                          : String(pageNum).padStart(2, "0")
                      }
                      selected={isSelected}
                      onClick={() => mode === "selected" && togglePage(pageNum)}
                    >
                      <SplitPageThumb
                        pdfDoc={pdfHandle.pdfDoc}
                        pageNumber={pageNum}
                        scale={0.44 * zoom}
                      />
                    </ProofCard>
                  );
                }
              )}
          </div>

          {/* Mobile Single-Page Preview + Multi-Select Overview */}
          <div className="flex w-full flex-col items-center gap-4 md:hidden">
            {pdfHandle?.pdfDoc && (
              <ProofCard
                indexLabel={
                  selectedPages.has(mobilePage)
                    ? `${String(mobilePage).padStart(2, "0")} · Selected`
                    : String(mobilePage).padStart(2, "0")
                }
                selected={selectedPages.has(mobilePage)}
                onClick={() => mode === "selected" && togglePage(mobilePage)}
              >
                <SplitPageThumb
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
                    Page selection
                  </span>
                  <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                    <span>{selectedPages.size} selected</span>
                    <CaretRight
                      size={12}
                      weight="bold"
                      className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                    />
                  </span>
                </button>

                {overviewOpen && (
                  <div className="mt-2 space-y-2 rounded-[12px] border border-hairline bg-floating p-3 shadow-sm">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={selectAll}
                        className="font-medium text-ink hover:text-[#D93829]"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={clearSelection}
                        className="text-ink-secondary hover:text-ink"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: numPages }, (_, i) => i + 1).map(
                        (p) => {
                          const active = selectedPages.has(p);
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
                  </div>
                )}
              </div>
            )}
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={output ? "Export ready" : "Split & Extract"}
        headerAction={
          output && (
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
          output ? (
            <StudioPrimaryButton onClick={handleDownload}>
              {isZipExportReady ? "Download ZIP" : "Download PDF"}
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={runSplit}
              disabled={
                !file ||
                processing.active ||
                (mode === "selected" && selectedPages.size === 0)
              }
            >
              {processing.active
                ? "Processing..."
                : mode === "selected"
                ? `Extract ${selectedPages.size} ${selectedPages.size === 1 ? "page" : "pages"}`
                : `Burst ${numPages} pages (ZIP)`}
            </StudioPrimaryButton>
          )
        }
      >
        {!output ? (
          <>
            <StudioField label="Mode" htmlFor="split-mode-select">
              <StudioSelect
                id="split-mode-select"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                options={SPLIT_MODES}
              />
            </StudioField>

            {mode === "selected" && (
              <>
                <StudioField label="Page range" htmlFor="split-page-range">
                  <StudioInput
                    id="split-page-range"
                    value={rangeText}
                    onChange={(e) => handleRangeChange(e.target.value)}
                    placeholder="e.g. 1, 3 or 1-3"
                  />
                </StudioField>

                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="font-medium text-ink-secondary hover:text-ink"
                  >
                    Select all ({numPages})
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-ink-secondary hover:text-ink"
                  >
                    Clear selection
                  </button>
                </div>

                <StudioField label="Output filename" htmlFor="split-output-name">
                  <StudioInput
                    id="split-output-name"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    placeholder="extracted.pdf"
                  />
                </StudioField>
              </>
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

            {isPdfExportReady && (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] text-ink-secondary">Continue in</div>
                <div className="flex flex-wrap items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() =>
                      chainFilesToTool([output.file], "pdf-protect")
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                  >
                    <span>Protect PDF</span>
                    <CaretRight size={11} weight="bold" />
                  </button>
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
                </div>
              </div>
            )}
          </>
        )}
      </StudioInspector>
    </>
  );
}
