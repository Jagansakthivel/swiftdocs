import { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.js?url";
import { PDFDocument } from "pdf-lib";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import StudioInspector from "./studio/StudioInspector";
import {
  StudioField,
  SegmentedTabs,
  MetricReadout,
  StudioPrimaryButton,
} from "./studio/StudioControls";
import { formatBytes } from "../utils/formatBytes";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Exact discrete presets preserved from PdfCompressor.jsx
const PRESETS = [
  {
    id: "light",
    label: "Light",
    scale: 1.5,
    quality: 0.8,
  },
  {
    id: "balanced",
    label: "Balanced",
    scale: 1.15,
    quality: 0.6,
  },
  {
    id: "extreme",
    label: "Extreme",
    scale: 0.9,
    quality: 0.4,
  },
];

export default function CompressionInspector({
  file,
  pageCount,
  output,
  setOutput,
  processing,
  setProcessing,
  viewMode,
  setViewMode,
  onChainToTool,
  onCloseInspector,
}) {
  const [presetId, setPresetId] = useState("balanced");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const activePreset =
    PRESETS.find((p) => p.id === presetId) || PRESETS[1];

  const runCompression = async () => {
    if (!file || processing.active) return;

    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 0,
      total: pageCount || 1,
      label: "Preparing pages...",
    });

    let loadingTask = null;
    let pdf = null;

    try {
      const arrayBuffer = await file.arrayBuffer();
      loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      pdf = await loadingTask.promise;
      const totalPages = pdf.numPages;

      setProcessing({
        active: true,
        progress: 0,
        total: totalPages,
        label: `Compressing 0 of ${totalPages}`,
      });

      const newPdf = await PDFDocument.create();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        setProcessing({
          active: true,
          progress: pageNum,
          total: totalPages,
          label: `Compressing ${pageNum} of ${totalPages}`,
        });

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: activePreset.scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;

        const jpegDataUrl = canvas.toDataURL("image/jpeg", activePreset.quality);
        const jpegBytes = await fetch(jpegDataUrl).then((r) => r.arrayBuffer());
        const embeddedImage = await newPdf.embedJpg(jpegBytes);

        const origViewport = page.getViewport({ scale: 1 });
        const newPage = newPdf.addPage([origViewport.width, origViewport.height]);
        newPage.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height,
        });
      }

      const compressedBytes = await newPdf.save();
      const blob = new Blob([compressedBytes], { type: "application/pdf" });
      const baseName = file.name.replace(/\.pdf$/i, "");

      setOutput({
        blob,
        name: `${baseName}-compressed.pdf`,
        size: blob.size,
        pageCount: totalPages,
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(
        err?.message ||
          "Could not compress this PDF. If it is password-protected, unlock it first."
      );
    } finally {
      try {
        await pdf?.destroy();
        await loadingTask?.destroy();
      } catch {
        // Ignore cleanup error
      }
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

  const handleDownloadOriginal = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleResetOutput = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setOutput(null);
    setViewMode("pages");
    setConfirmReset(false);
  };

  const originalSize = file?.size || 0;
  const outputSize = output?.size || 0;
  const isLargerThanOriginal = Boolean(output && outputSize >= originalSize);
  const savingsPercent =
    output && originalSize > 0
      ? Math.round(((originalSize - outputSize) / originalSize) * 100)
      : null;

  return (
    <StudioInspector
      title={output ? "Export ready" : "Compress PDF"}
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
      onCloseMobile={onCloseInspector}
      processing={processing}
      footer={
        !output ? (
          <StudioPrimaryButton
            onClick={runCompression}
            disabled={!file || processing.active}
          >
            {processing.active ? "Compressing..." : "Compress PDF"}
          </StudioPrimaryButton>
        ) : isLargerThanOriginal ? (
          <div className="space-y-2">
            <StudioPrimaryButton onClick={handleDownloadOriginal}>
              Keep smaller original
            </StudioPrimaryButton>
            <StudioPrimaryButton variant="secondary" onClick={handleDownload}>
              Download compressed anyway
            </StudioPrimaryButton>
          </div>
        ) : (
          <StudioPrimaryButton onClick={handleDownload}>
            Download PDF
          </StudioPrimaryButton>
        )
      }
    >
      {!output && (
        <StudioField label="Quality">
          <SegmentedTabs
            layoutId="compress-quality-pill"
            ariaLabel="Compression quality preset"
            value={presetId}
            onChange={setPresetId}
            tabs={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
          />
        </StudioField>
      )}

      <div className="grid grid-cols-2 gap-4">
        <MetricReadout label="Original" value={formatBytes(originalSize)} />
        {output ? (
          <MetricReadout
            label="Output"
            value={formatBytes(outputSize)}
            tone={isLargerThanOriginal ? "signal" : "savings"}
            subtext={
              isLargerThanOriginal
                ? `+${Math.abs(savingsPercent)}% larger`
                : `-${savingsPercent}% smaller`
            }
          />
        ) : (
          <MetricReadout
            label="Output"
            value="Pending"
            subtext="Calculated after processing"
          />
        )}
      </div>

      {output && (
        <div className="text-[11px] text-ink-secondary">
          {isLargerThanOriginal
            ? "Original is smaller · Keep original recommended"
            : `${output.pageCount} pages · Ready to save`}
        </div>
      )}

      <StudioField label="Preview mode">
        <SegmentedTabs
          layoutId="loupe-mode-pill"
          ariaLabel="Preview mode"
          value={viewMode}
          onChange={setViewMode}
          tabs={[
            { value: "pages", label: "Pages" },
            { value: "loupe", label: "Split Loupe", disabled: !output },
          ]}
        />
      </StudioField>

      {/* Honest lossy rasterization disclosure */}
      {!output && (
        <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
          Pages are rasterized locally into JPEG images. Selectable text,
          hyperlinks, and interactive form fields will be flattened in the
          compressed copy.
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

      {output && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] text-ink-secondary">Continue in</div>
          <div className="flex items-center gap-[8px]">
            <button
              type="button"
              onClick={() => onChainToTool("pdf-protect")}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
            >
              <span>Protect PDF</span>
              <CaretRight size={11} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => onChainToTool("pdf-split")}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
            >
              <span>Split</span>
              <CaretRight size={11} weight="bold" />
            </button>
          </div>
        </div>
      )}
    </StudioInspector>
  );
}
