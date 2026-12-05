import { useState, useEffect, useRef, useCallback } from "react";
import { PDFDocument } from "pdf-lib";
import {
  ArrowUp,
  ArrowDown,
  CaretLeft,
  CaretRight,
  Plus,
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

function MergePageThumb({ pdfDoc, pageNumber, scale }) {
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

export default function MergePdfStudio({ onCloseMobileSheet }) {
  const {
    documents,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [items, setItems] = useState([]); // [{ id, file, pageCount, pdfHandle }]
  const [outputName, setOutputName] = useState("merged.pdf");
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const addInputRef = useRef(null);
  const itemsRef = useRef([]);
  const seededKeyRef = useRef("");
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => it.pdfHandle?.destroy?.());
    };
  }, []);

  const loadPdfItems = useCallback(async (fileList) => {
    const files = Array.from(fileList || []).filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    if (files.length === 0) return [];

    const loaded = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const handle = await loadPdfDocument(file);
        loaded.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          pageCount: handle.numPages,
          pdfHandle: handle,
        });
      } catch {
        setError(
          `Could not load "${file.name}". It may be password-protected or corrupted.`
        );
      }
    }
    return loaded;
  }, []);

  // Seed from DocumentSessionContext
  useEffect(() => {
    const pdfDocs = documents.filter((d) => d.ext === "pdf");
    if (pdfDocs.length === 0) return;

    const key = pdfDocs.map((d) => d.id).join(",");
    if (seededKeyRef.current === key) return;
    seededKeyRef.current = key;

    let cancelled = false;
    loadPdfItems(pdfDocs.map((d) => d.file)).then((loaded) => {
      if (cancelled) {
        loaded.forEach((it) => it.pdfHandle?.destroy?.());
        return;
      }
      setItems((prev) => {
        prev.forEach((it) => it.pdfHandle?.destroy?.());
        return loaded;
      });
      setSelectedDocIndex(0);
      setOutput(null);
    });

    return () => {
      cancelled = true;
    };
  }, [documents, loadPdfItems, setOutput]);

  const handleAddFiles = async (fileList) => {
    setError("");
    setOutput(null);
    const loaded = await loadPdfItems(fileList);
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
    }
  };

  const moveItem = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setItems((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(index, 1);
      updated.splice(nextIndex, 0, moved);
      return updated;
    });
    setSelectedDocIndex(nextIndex);
    setOutput(null);
  };

  const removeItem = (id, idx) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      target?.pdfHandle?.destroy?.();
      return prev.filter((it) => it.id !== id);
    });
    if (idx === selectedDocIndex) setSelectedDocIndex(0);
    setOutput(null);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    setItems((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(draggedIndex, 1);
      updated.splice(index, 0, moved);
      return updated;
    });
    setDraggedIndex(index);
    setSelectedDocIndex(index);
    setOutput(null);
  };

  const runMerge = async () => {
    if (items.length < 2 || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 0,
      total: items.length,
      label: `Merging 0 of ${items.length} PDFs`,
    });

    try {
      const mergedPdf = await PDFDocument.create();
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        setProcessing({
          active: true,
          progress: i + 1,
          total: items.length,
          label: `Merging ${i + 1} of ${items.length} PDFs`,
        });
        const arrayBuffer = await item.file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((p) => mergedPdf.addPage(p));
      }

      const mergedBytes = await mergedPdf.save();
      const blob = new Blob([mergedBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "merged").replace(/\.pdf$/i, "");
      const finalName = `${cleanName}.pdf`;
      const generatedFile = new File([blob], finalName, {
        type: "application/pdf",
      });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount: mergedPdf.getPageCount(),
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(
        err?.message || "Something went wrong while merging your PDFs."
      );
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

  const totalPages = items.reduce((sum, it) => sum + it.pageCount, 0);
  const totalSize = items.reduce((sum, it) => sum + (it.file?.size || 0), 0);
  const isMergedReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );

  if (items.length === 0) {
    return (
      <WorkspaceCanvas
        title="Merge PDF"
        subtitle="Select two or more PDFs to combine"
        hasInspector={false}
      >
        <input
          ref={addInputRef}
          type="file"
          accept=".pdf"
          multiple
          onChange={(e) => {
            handleAddFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
        <div className="w-full max-w-[380px] rounded-[2px] bg-[#FCFBF9] p-8 text-[#141413] shadow-paper ring-1 ring-black/[0.05]">
          <div className="border-b border-black/[0.08] pb-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
            MERGE SEQUENCE
          </div>
          <h2 className="mt-6 text-[24px] font-semibold leading-tight tracking-tight">
            Add PDFs to combine.
          </h2>
          <p className="mt-2 text-[13px] text-[#5C5A55]">
            Group and order multiple PDF documents locally in browser memory.
          </p>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 text-[13px] font-medium text-white hover:bg-[#2A2A28]"
          >
            Browse PDFs
          </button>
        </div>
      </WorkspaceCanvas>
    );
  }

  const activeDoc = items[selectedDocIndex] || items[0];
  let runningPageIndex = 0;

  return (
    <>
      <input
        ref={addInputRef}
        type="file"
        accept=".pdf"
        multiple
        onChange={(e) => {
          handleAddFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {isMergedReady ? (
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
          title={`${items.length} ${items.length === 1 ? "document" : "documents"}`}
          subtitle={`${totalPages} ${totalPages === 1 ? "page" : "pages"} · ${formatBytes(totalSize)}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          {/* Desktop Grouped Document Spread (Matches T02-desktop) */}
          <div className="no-scrollbar hidden max-w-full items-start gap-8 overflow-x-auto px-2 py-2 md:flex">
            {items.map((item, docIdx) => {
              const previewPages = Math.min(item.pageCount, 3);
              const startIdx = runningPageIndex;
              runningPageIndex += item.pageCount;

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggedIndex(docIdx)}
                  onDragOver={(e) => handleDragOver(e, docIdx)}
                  onDragEnd={() => setDraggedIndex(null)}
                  className="group flex shrink-0 flex-col gap-2.5"
                >
                  {/* Source filename & page-count group label */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="max-w-[220px] truncate text-[11px] font-medium text-ink-secondary">
                      {item.file.name} · {item.pageCount}{" "}
                      {item.pageCount === 1 ? "page" : "pages"}
                    </span>
                    <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                      <button
                        type="button"
                        disabled={docIdx === 0}
                        onClick={() => moveItem(docIdx, -1)}
                        aria-label={`Move ${item.file.name} earlier`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded bg-floating text-ink shadow-sm disabled:opacity-30"
                      >
                        <ArrowUp size={11} weight="bold" className="-rotate-90" />
                      </button>
                      <button
                        type="button"
                        disabled={docIdx === items.length - 1}
                        onClick={() => moveItem(docIdx, 1)}
                        aria-label={`Move ${item.file.name} later`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded bg-floating text-ink shadow-sm disabled:opacity-30"
                      >
                        <ArrowDown size={11} weight="bold" className="-rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id, docIdx)}
                        aria-label={`Remove ${item.file.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded bg-floating text-[#D93829] shadow-sm"
                      >
                        <Trash size={11} weight="bold" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    {Array.from({ length: previewPages }, (_, pIdx) => (
                      <ProofCard
                        key={`${item.id}-p-${pIdx + 1}`}
                        indexLabel={String(startIdx + pIdx + 1).padStart(2, "0")}
                        selected={docIdx === selectedDocIndex && pIdx === 0}
                        onClick={() => setSelectedDocIndex(docIdx)}
                      >
                        <MergePageThumb
                          pdfDoc={item.pdfHandle?.pdfDoc}
                          pageNumber={pIdx + 1}
                          scale={0.42 * zoom}
                        />
                      </ProofCard>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Single-Document Preview + Sequence Overview */}
          <div className="flex w-full flex-col items-center gap-4 md:hidden">
            {activeDoc && (
              <ProofCard
                indexLabel={`${activeDoc.file.name} · ${activeDoc.pageCount}p`}
                selected={true}
              >
                <MergePageThumb
                  pdfDoc={activeDoc.pdfHandle?.pdfDoc}
                  pageNumber={1}
                  scale={0.46}
                />
              </ProofCard>
            )}

            {items.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={selectedDocIndex <= 0}
                  onClick={() => setSelectedDocIndex((i) => Math.max(0, i - 1))}
                  aria-label="Previous document"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(selectedDocIndex + 1).padStart(2, "0")} /{" "}
                  {String(items.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={selectedDocIndex >= items.length - 1}
                  onClick={() =>
                    setSelectedDocIndex((i) => Math.min(items.length - 1, i + 1))
                  }
                  aria-label="Next document"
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
                  Document sequence
                </span>
                <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                  <span>{items.length} files</span>
                  <CaretRight
                    size={12}
                    weight="bold"
                    className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                  />
                </span>
              </button>

              {overviewOpen && (
                <div className="mt-2 divide-y divide-hairline rounded-[12px] border border-hairline bg-floating px-3 py-1 shadow-sm">
                  {items.map((it, idx) => (
                    <div
                      key={it.id}
                      className="flex min-h-[44px] items-center justify-between gap-2 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDocIndex(idx)}
                        className="min-w-0 flex-1 truncate text-left font-mono text-ink"
                      >
                        {String(idx + 1).padStart(2, "0")} · {it.file.name} (
                        {it.pageCount}p)
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label={`Move ${it.file.name} up`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label={`Move ${it.file.name} down`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(it.id, idx)}
                          aria-label={`Remove ${it.file.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-[#D93829]"
                        >
                          <Trash size={13} />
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
        title={isMergedReady ? "Export ready" : "Merge PDF"}
        headerAction={
          isMergedReady && (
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
          isMergedReady ? (
            <StudioPrimaryButton onClick={handleDownload}>
              Download PDF
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={runMerge}
              disabled={items.length < 2 || processing.active}
            >
              {processing.active
                ? "Merging..."
                : `Merge ${items.length} ${items.length === 1 ? "PDF" : "PDFs"}`}
            </StudioPrimaryButton>
          )
        }
      >
        {!isMergedReady ? (
          <>
            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">
                Document sequence
              </div>
              <div className="text-[13px] font-medium tabular-nums text-ink">
                {items.length} {items.length === 1 ? "file" : "files"} ·{" "}
                {totalPages} {totalPages === 1 ? "page" : "pages"}
              </div>
            </div>

            <StudioField label="Output filename" htmlFor="merge-output-name">
              <StudioInput
                id="merge-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="merged.pdf"
              />
            </StudioField>

            <StudioField label="Add documents">
              <StudioPrimaryButton
                variant="secondary"
                onClick={() => addInputRef.current?.click()}
              >
                <Plus size={14} weight="bold" />
                <span>Add PDF</span>
              </StudioPrimaryButton>
            </StudioField>

            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">Order</div>
              <div className="divide-y divide-hairline rounded-[12px] border border-hairline bg-chip/50 px-3">
                {items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="flex min-h-[38px] items-center justify-between gap-2 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-mono text-ink">
                      {idx + 1}. {it.file.name}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        aria-label={`Move ${it.file.name} up`}
                        className="rounded px-1.5 py-0.5 text-ink-secondary hover:bg-floating disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        aria-label={`Move ${it.file.name} down`}
                        className="rounded px-1.5 py-0.5 text-ink-secondary hover:bg-floating disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {items.length < 2 && (
              <p className="text-[11px] text-[#6E6B64] dark:text-[#8E8B84]">
                Add at least one more PDF to merge.
              </p>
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
              {output.name} · Ready to save or chain
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex flex-wrap items-center gap-[8px]">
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
                  onClick={() => chainFilesToTool([output.file], "pdf-split")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Split</span>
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
