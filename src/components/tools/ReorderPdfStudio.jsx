import { useState, useEffect, useRef } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  Copy,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioPrimaryButton,
  MetricReadout,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

function ReorderPageThumb({ pdfDoc, origPageNum, rotation, scale }) {
  const canvasRef = useRef(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    renderPdfPageToCanvas(pdfDoc, origPageNum, canvasRef.current, scale)
      .then(() => {
        if (!cancelled) setRendered(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, origPageNum, scale]);

  return (
    <div
      className="flex items-center justify-center overflow-hidden p-1 transition-transform duration-150"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <canvas
        ref={canvasRef}
        className="block rounded-[2px]"
        style={{
          minWidth: rendered ? undefined : `${Math.round(595 * scale)}px`,
          minHeight: rendered ? undefined : `${Math.round(842 * scale)}px`,
        }}
      />
    </div>
  );
}

export default function ReorderPdfStudio({ onCloseMobileSheet }) {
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
  const [pages, setPages] = useState([]); // [{ id, origPageNum, rotation }]
  const [selectedId, setSelectedId] = useState(null);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [outputName, setOutputName] = useState("reordered.pdf");
  const [zoom, setZoom] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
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
        const list = Array.from({ length: h.numPages }, (_, i) => ({
          id: `pg-${i + 1}-${Math.random().toString(36).slice(2, 6)}`,
          origPageNum: i + 1,
          rotation: 0,
        }));
        setPages(list);
        setSelectedId(list[0]?.id || null);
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

  const selectedIndex = Math.max(
    0,
    pages.findIndex((p) => p.id === selectedId)
  );
  const selectedPage = pages[selectedIndex] || pages[0] || null;

  const rotateSelected = (delta) => {
    if (!selectedPage) return;
    setPages((prev) =>
      prev.map((p) =>
        p.id === selectedPage.id
          ? { ...p, rotation: (p.rotation + delta + 360) % 360 }
          : p
      )
    );
    setOutput(null);
  };

  const duplicateSelected = () => {
    if (!selectedPage) return;
    const copy = {
      id: `pg-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      origPageNum: selectedPage.origPageNum,
      rotation: selectedPage.rotation,
    };
    setPages((prev) => {
      const next = [...prev];
      next.splice(selectedIndex + 1, 0, copy);
      return next;
    });
    setSelectedId(copy.id);
    setOutput(null);
  };

  const removePage = (id) => {
    if (pages.length <= 1) {
      setError("A PDF must contain at least one page.");
      return;
    }
    setError("");
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const next = prev.filter((p) => p.id !== id);
      if (id === selectedId) {
        const fallback = next[Math.min(idx, next.length - 1)];
        setSelectedId(fallback?.id || null);
      }
      return next;
    });
    setOutput(null);
  };

  const movePage = (index, direction) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(nextIdx, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(draggedIndex, 1);
      next.splice(index, 0, moved);
      return next;
    });
    setDraggedIndex(index);
    setOutput(null);
  };

  const saveDocument = async () => {
    if (!file || pages.length === 0 || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Rebuilding PDF pages...",
    });

    try {
      const arrayBuffer = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(arrayBuffer);
      const outDoc = await PDFDocument.create();

      const copiedPages = await outDoc.copyPages(
        srcDoc,
        pages.map((p) => p.origPageNum - 1)
      );

      copiedPages.forEach((page, i) => {
        const extraRot = pages[i].rotation;
        if (extraRot !== 0) {
          const currentRot = page.getRotation().angle;
          page.setRotation(degrees((currentRot + extraRot) % 360));
        }
        outDoc.addPage(page);
      });

      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "reordered").replace(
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
        pageCount: pages.length,
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(err?.message || "Failed to export reordered PDF.");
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
          title={file?.name || "Reorder & Rotate"}
          subtitle={`${pages.length} ${pages.length === 1 ? "page" : "pages"} · ${selectedPage ? "1 selected" : "none selected"}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          {/* Desktop Spatial Organization Canvas (Matches T08-desktop) */}
          <div className="no-scrollbar hidden max-w-full items-start gap-7 overflow-x-auto px-2 py-4 md:flex">
            {pdfHandle?.pdfDoc &&
              pages.map((item, idx) => {
                const isSelected = item.id === selectedPage?.id;
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDraggedIndex(idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDragEnd={() => setDraggedIndex(null)}
                    className="relative"
                  >
                    <ProofCard
                      indexLabel={`Drag to reorder · ${String(idx + 1).padStart(2, "0")}`}
                      selected={isSelected}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <ReorderPageThumb
                        pdfDoc={pdfHandle.pdfDoc}
                        origPageNum={item.origPageNum}
                        rotation={item.rotation}
                        scale={0.44 * zoom}
                      />

                      {/* Floating quick-action toolbar on selected page */}
                      {isSelected && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute -bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141413] shadow-floating"
                        >
                          <button
                            type="button"
                            onClick={() => rotateSelected(-90)}
                            aria-label="Rotate left 90 degrees"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#F4F2ED]"
                          >
                            <ArrowCounterClockwise size={13} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => rotateSelected(90)}
                            aria-label="Rotate right 90 degrees"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#F4F2ED]"
                          >
                            <ArrowClockwise size={13} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={duplicateSelected}
                            className="rounded px-1.5 py-0.5 hover:bg-[#F4F2ED]"
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => removePage(item.id)}
                            className="rounded px-1.5 py-0.5 text-[#D93829] hover:bg-[#D93829]/10"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </ProofCard>
                  </div>
                );
              })}
          </div>

          {/* Mobile Single-Page Preview + Reorder Overview */}
          <div className="flex w-full flex-col items-center gap-4 md:hidden">
            {pdfHandle?.pdfDoc && selectedPage && (
              <ProofCard
                indexLabel={`Page ${String(selectedIndex + 1).padStart(2, "0")} · ${selectedPage.rotation}°`}
                selected={true}
              >
                <ReorderPageThumb
                  pdfDoc={pdfHandle.pdfDoc}
                  origPageNum={selectedPage.origPageNum}
                  rotation={selectedPage.rotation}
                  scale={0.44}
                />
              </ProofCard>
            )}

            {pages.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedId(pages[selectedIndex - 1]?.id)}
                  aria-label="Previous page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(selectedIndex + 1).padStart(2, "0")} /{" "}
                  {String(pages.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={selectedIndex >= pages.length - 1}
                  onClick={() => setSelectedId(pages[selectedIndex + 1]?.id)}
                  aria-label="Next page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretRight size={15} weight="bold" />
                </button>
              </div>
            )}

            <div className="w-full max-w-[342px]">
              <button
                type="button"
                onClick={() => setOverviewOpen((o) => !o)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-[12px] border border-hairline bg-floating px-4 py-3 text-left shadow-sm"
              >
                <span className="text-[13px] font-medium text-ink">
                  Page order
                </span>
                <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                  <span>{pages.length} pages</span>
                  <CaretRight
                    size={12}
                    weight="bold"
                    className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                  />
                </span>
              </button>

              {overviewOpen && (
                <div className="mt-2 divide-y divide-hairline rounded-[12px] border border-hairline bg-floating px-3 py-1 shadow-sm">
                  {pages.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex min-h-[44px] items-center justify-between gap-2 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className="min-w-0 flex-1 truncate text-left font-mono text-ink"
                      >
                        {String(idx + 1).padStart(2, "0")} (orig{" "}
                        {p.origPageNum}) · {p.rotation}°
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePage(idx, -1)}
                          aria-label={`Move page ${idx + 1} earlier`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === pages.length - 1}
                          onClick={() => movePage(idx, 1)}
                          aria-label={`Move page ${idx + 1} later`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={isExportReady ? "Export ready" : "Reorder & Rotate"}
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
              onClick={saveDocument}
              disabled={!file || pages.length === 0 || processing.active}
            >
              {processing.active ? "Saving..." : "Save document"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">Selected page</div>
              <div className="text-[13px] font-medium tabular-nums text-ink">
                {String(selectedIndex + 1).padStart(2, "0")} · Drag or use arrows
              </div>
              {pages.length > 1 && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={selectedIndex === 0}
                    onClick={() => movePage(selectedIndex, -1)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-[10px] border border-chip-border bg-chip text-xs font-medium text-ink disabled:opacity-35"
                  >
                    Move earlier
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex >= pages.length - 1}
                    onClick={() => movePage(selectedIndex, 1)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-[10px] border border-chip-border bg-chip text-xs font-medium text-ink disabled:opacity-35"
                  >
                    Move later
                  </button>
                </div>
              )}
            </div>

            <StudioField label="Rotation">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => rotateSelected(-90)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-chip-border bg-chip text-xs font-medium text-ink hover:border-[#D93829]"
                >
                  <ArrowCounterClockwise size={14} weight="bold" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => rotateSelected(90)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-chip-border bg-chip text-xs font-medium text-ink hover:border-[#D93829]"
                >
                  <ArrowClockwise size={14} weight="bold" />
                  <span>+90°</span>
                </button>
              </div>
            </StudioField>

            <StudioField label="Page actions">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={duplicateSelected}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-chip-border bg-chip text-xs font-medium text-ink hover:border-[#D93829]"
                >
                  <Copy size={14} />
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectedPage && removePage(selectedPage.id)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-chip-border bg-chip text-xs font-medium text-[#D93829] hover:border-[#D93829]"
                >
                  <Trash size={14} />
                  <span>Remove</span>
                </button>
              </div>
            </StudioField>

            <StudioField label="Output filename" htmlFor="reorder-output-name">
              <StudioInput
                id="reorder-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="reordered.pdf"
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
              {output.name} · Ready to save or chain
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex flex-wrap items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() =>
                    chainFilesToTool([output.file], "pdf-watermark")
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Watermark</span>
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
          </>
        )}
      </StudioInspector>
    </>
  );
}
