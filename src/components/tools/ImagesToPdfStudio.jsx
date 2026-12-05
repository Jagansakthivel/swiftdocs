import { useState, useEffect, useRef, useCallback } from "react";
import { PDFDocument } from "pdf-lib";
import {
  ArrowLeft,
  ArrowRight,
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
  StudioSelect,
  StudioPrimaryButton,
  MetricReadout,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

const LAYOUT_OPTIONS = [
  { value: "a4", label: "Standard A4 (Auto-Fit)" },
  { value: "fit", label: "Fit to Image Size" },
];

const MARGIN_OPTIONS = [
  { value: "none", label: "No margin (0 pt)" },
  { value: "small", label: "Small margin" },
  { value: "large", label: "Large margin" },
];

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

export default function ImagesToPdfStudio({ onCloseMobileSheet }) {
  const {
    documents,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [items, setItems] = useState([]);
  const [pageLayout, setPageLayout] = useState("a4"); // 'a4' | 'fit'
  const [marginPreset, setMarginPreset] = useState("small"); // 'none' | 'small' | 'large'
  const [outputName, setOutputName] = useState("SwiftDocs_Images.pdf");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const addInputRef = useRef(null);
  const itemsRef = useRef([]);
  const seededKeyRef = useRef("");
  itemsRef.current = items;

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => {
        if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      });
    };
  }, []);

  // Seed from DocumentSessionContext when compatible image files are present
  useEffect(() => {
    const imgDocs = documents.filter((d) => IMAGE_EXTENSIONS.has(d.ext));
    if (imgDocs.length === 0) return;

    const key = imgDocs.map((d) => d.id).join(",");
    if (seededKeyRef.current === key) return;
    seededKeyRef.current = key;

    setItems((prev) => {
      prev.forEach((it) => {
        if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      });
      return imgDocs.map((doc, idx) => ({
        id: doc.id || `${Date.now()}-${idx}`,
        file: doc.file,
        previewUrl: URL.createObjectURL(doc.file),
      }));
    });
    setSelectedIndex(0);
    setOutput(null);
    setError("");
  }, [documents, setOutput]);

  const handleAddFiles = useCallback(
    (fileList) => {
      const files = Array.from(fileList || []).filter((f) => {
        const ext = f.name.toLowerCase().split(".").pop();
        return IMAGE_EXTENSIONS.has(ext);
      });
      if (files.length === 0) {
        setError("Select JPG, PNG, or WebP images.");
        return;
      }
      setError("");
      setOutput(null);
      const mapped = files.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setItems((prev) => [...prev, ...mapped]);
    },
    [setOutput]
  );

  const moveItem = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setItems((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(index, 1);
      updated.splice(nextIndex, 0, moved);
      return updated;
    });
    setSelectedIndex(nextIndex);
    setOutput(null);
  };

  const removeItem = (id, idx) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((i) => i.id !== id);
      return next;
    });
    setSelectedIndex((prevIdx) => Math.max(0, Math.min(prevIdx, items.length - 2)));
    if (idx === selectedIndex) setSelectedIndex(0);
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
    setSelectedIndex(index);
    setOutput(null);
  };

  // Preserved exact canvas-to-PDF-bytes converter from ImagesToPdf.jsx
  const imageFileToJpgOrPngBytes = (file) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");

        if (file.type !== "image/png") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        const targetMime =
          file.type === "image/png" ? "image/png" : "image/jpeg";
        canvas.toBlob(
          async (blob) => {
            if (!blob) return reject(new Error("Canvas conversion failed"));
            const buffer = await blob.arrayBuffer();
            resolve({
              bytes: buffer,
              isPng: targetMime === "image/png",
            });
          },
          targetMime,
          0.92
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Could not decode ${file.name}`));
      };
      img.src = url;
    });

  const buildPdf = async () => {
    if (items.length === 0 || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 0,
      total: items.length,
      label: `Converting 0 of ${items.length}`,
    });

    try {
      const pdfDoc = await PDFDocument.create();
      const A4_W = 595.28;
      const A4_H = 841.89;
      const marginMap = { none: 0, small: 24, large: 54 };
      const margin = marginMap[marginPreset] ?? 24;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        setProcessing({
          active: true,
          progress: i + 1,
          total: items.length,
          label: `Embedding image ${i + 1} of ${items.length}`,
        });

        const { bytes, isPng } = await imageFileToJpgOrPngBytes(item.file);
        const embeddedImg = isPng
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);

        const imgW = embeddedImg.width;
        const imgH = embeddedImg.height;

        if (pageLayout === "fit") {
          const page = pdfDoc.addPage([imgW + margin * 2, imgH + margin * 2]);
          page.drawImage(embeddedImg, {
            x: margin,
            y: margin,
            width: imgW,
            height: imgH,
          });
        } else {
          const isLandscape = imgW > imgH;
          const pageW = isLandscape ? A4_H : A4_W;
          const pageH = isLandscape ? A4_W : A4_H;

          const availW = pageW - margin * 2;
          const availH = pageH - margin * 2;
          const scale = Math.min(availW / imgW, availH / imgH);

          const drawW = imgW * scale;
          const drawH = imgH * scale;
          const x = (pageW - drawW) / 2;
          const y = (pageH - drawH) / 2;

          const page = pdfDoc.addPage([pageW, pageH]);
          page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });
        }
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "SwiftDocs_Images").replace(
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
        pageCount: items.length,
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(
        err?.message || "Failed to generate PDF from images. Please try again."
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

  const totalSize = items.reduce((sum, it) => sum + (it.file?.size || 0), 0);
  const marginPxPreview =
    marginPreset === "none" ? 0 : marginPreset === "large" ? 22 : 12;

  const isGeneratedPdfReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );

  // If no images yet, show clean intake prompt inside the spatial canvas
  if (items.length === 0) {
    return (
      <WorkspaceCanvas
        title="Images to PDF"
        subtitle="Select JPG, PNG, or WebP images"
        hasInspector={false}
      >
        <input
          ref={addInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          multiple
          onChange={(e) => {
            handleAddFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
        <div className="w-full max-w-[380px] rounded-[2px] bg-[#FCFBF9] p-8 text-[#141413] shadow-paper ring-1 ring-black/[0.05]">
          <div className="border-b border-black/[0.08] pb-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
            IMAGE CONVERTER
          </div>
          <h2 className="mt-6 text-[24px] font-semibold leading-tight tracking-tight">
            Add images to assemble a PDF.
          </h2>
          <p className="mt-2 text-[13px] text-[#5C5A55]">
            JPG, PNG, or WebP. Arrange order and page margins locally.
          </p>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 text-[13px] font-medium text-white hover:bg-[#2A2A28]"
          >
            Browse images
          </button>
        </div>
      </WorkspaceCanvas>
    );
  }

  const activeItem = items[selectedIndex] || items[0];

  const renderProofCard = (item, idx, compact = false) => {
    const isSelected = idx === selectedIndex;
    const width = compact ? 240 : Math.round(230 * zoom);
    const height = compact ? 320 : Math.round(310 * zoom);

    return (
      <ProofCard
        key={item.id}
        indexLabel={String(idx + 1).padStart(2, "0")}
        selected={isSelected}
        onClick={() => setSelectedIndex(idx)}
        className="group"
      >
        <div
          draggable={!compact && !isGeneratedPdfReady}
          onDragStart={() => setDraggedIndex(idx)}
          onDragOver={(e) => handleDragOver(e, idx)}
          onDragEnd={() => setDraggedIndex(null)}
          style={{ width: `${width}px`, height: `${height}px` }}
          className="flex flex-col justify-between p-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#6E6B64]">
              IMAGE / PAGE PROOF
            </span>
            {!compact && (
              <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveItem(idx, -1);
                  }}
                  aria-label={`Move ${item.file.name} left`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#F4F2ED] text-[#141413] hover:bg-[#EAE6DF] disabled:opacity-30"
                >
                  <ArrowLeft size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveItem(idx, 1);
                  }}
                  aria-label={`Move ${item.file.name} right`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#F4F2ED] text-[#141413] hover:bg-[#EAE6DF] disabled:opacity-30"
                >
                  <ArrowRight size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeItem(item.id, idx);
                  }}
                  aria-label={`Remove ${item.file.name}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#F4F2ED] text-[#D93829] hover:bg-[#D93829]/10"
                >
                  <Trash size={11} weight="bold" />
                </button>
              </div>
            )}
          </div>

          {/* Live margin/layout preview */}
          <div
            className="my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#F4F2ED]/60"
            style={{ padding: `${marginPxPreview}px` }}
          >
            <img
              src={item.previewUrl}
              alt={item.file.name}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[10px] text-[#141413]">
              {item.file.name}
            </span>
            <span className="shrink-0 font-mono text-[9px] tabular-nums text-[#6E6B64]">
              {String(idx + 1).padStart(2, "0")}
            </span>
          </div>
        </div>
      </ProofCard>
    );
  };

  return (
    <>
      <input
        ref={addInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        multiple
        onChange={(e) => {
          handleAddFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* When PDF is generated, preview the REAL generated PDF with its own filename & size */}
      {isGeneratedPdfReady ? (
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
          title={`${items.length} ${items.length === 1 ? "image" : "images"}`}
          subtitle={`${items.length} ${items.length === 1 ? "page" : "pages"} · ${formatBytes(totalSize)}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          {/* Desktop Horizontal Image Proof Spread */}
          <div className="no-scrollbar hidden max-w-full items-start gap-7 overflow-x-auto px-2 py-2 md:flex">
            {items.map((item, idx) => renderProofCard(item, idx, false))}
          </div>

          {/* Mobile Single-Image Proof + Prev/Next + Overview */}
          <div className="flex w-full flex-col items-center gap-4 md:hidden">
            {activeItem && renderProofCard(activeItem, selectedIndex, true)}

            {items.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
                  aria-label="Previous image"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:text-ink disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(selectedIndex + 1).padStart(2, "0")} /{" "}
                  {String(items.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={selectedIndex >= items.length - 1}
                  onClick={() =>
                    setSelectedIndex((i) => Math.min(items.length - 1, i + 1))
                  }
                  aria-label="Next image"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:text-ink disabled:opacity-30"
                >
                  <CaretRight size={15} weight="bold" />
                </button>
              </div>
            )}

            {/* Mobile Image Overview & Reorder */}
            <div className="w-full max-w-[342px]">
              <button
                type="button"
                onClick={() => setOverviewOpen((o) => !o)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-[12px] border border-hairline bg-floating px-4 py-3 text-left shadow-sm"
              >
                <span className="text-[13px] font-medium text-ink">
                  Image overview
                </span>
                <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                  <span>{items.length} images</span>
                  <CaretRight
                    size={12}
                    weight="bold"
                    className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                  />
                </span>
              </button>

              {overviewOpen && (
                <div className="mt-2 divide-y divide-hairline rounded-[12px] border border-hairline bg-floating px-3 py-1 shadow-sm">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex min-h-[44px] items-center justify-between gap-2 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className="min-w-0 flex-1 truncate text-left font-mono text-ink"
                      >
                        {String(idx + 1).padStart(2, "0")} · {item.file.name}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label={`Move ${item.file.name} up`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label={`Move ${item.file.name} down`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded bg-chip text-ink disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id, idx)}
                          aria-label={`Remove ${item.file.name}`}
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

      {/* Contextual Inspector (Desktop 320px / Mobile Sheet) */}
      <StudioInspector
        title={isGeneratedPdfReady ? "Export ready" : "Images to PDF"}
        headerAction={
          isGeneratedPdfReady && (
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
          isGeneratedPdfReady ? (
            <StudioPrimaryButton onClick={handleDownload}>
              Download PDF
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={buildPdf}
              disabled={items.length === 0 || processing.active}
            >
              {processing.active
                ? "Converting..."
                : `Convert ${items.length} ${items.length === 1 ? "image" : "images"}`}
            </StudioPrimaryButton>
          )
        }
      >
        {!isGeneratedPdfReady ? (
          <>
            <StudioField label="Output filename" htmlFor="images-pdf-name">
              <StudioInput
                id="images-pdf-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="SwiftDocs_Images.pdf"
              />
            </StudioField>

            <StudioField label="Page layout" htmlFor="images-pdf-layout">
              <StudioSelect
                id="images-pdf-layout"
                value={pageLayout}
                onChange={(e) => setPageLayout(e.target.value)}
                options={LAYOUT_OPTIONS}
              />
            </StudioField>

            <StudioField label="Page margin" htmlFor="images-pdf-margin">
              <StudioSelect
                id="images-pdf-margin"
                value={marginPreset}
                onChange={(e) => setMarginPreset(e.target.value)}
                options={MARGIN_OPTIONS}
              />
            </StudioField>

            <StudioField label="Image sequence">
              <StudioPrimaryButton
                variant="secondary"
                onClick={() => addInputRef.current?.click()}
              >
                <Plus size={14} weight="bold" />
                <span>Add images</span>
              </StudioPrimaryButton>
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
              <MetricReadout
                label="Pages"
                value={String(output.pageCount)}
              />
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
                  <span>Compress PDF</span>
                  <CaretRight size={11} weight="bold" />
                </button>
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
              </div>
            </div>
          </>
        )}
      </StudioInspector>
    </>
  );
}
