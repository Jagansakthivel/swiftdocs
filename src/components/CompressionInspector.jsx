import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.js?url";
import { PDFDocument } from "pdf-lib";
import {
  DownloadSimple,
  ArrowCounterClockwise,
  X,
  LockKey,
  Scissors,
  WarningCircle,
  CheckCircle,
} from "@phosphor-icons/react";
import { formatBytes } from "../utils/formatBytes";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Exact discrete presets preserved from PdfCompressor.jsx
const PRESETS = [
  {
    id: "light",
    label: "Light",
    subtitle: "High clarity · Best for text & forms",
    scale: 1.5,
    quality: 0.8,
  },
  {
    id: "balanced",
    label: "Balanced",
    subtitle: "Recommended · Great quality & size",
    scale: 1.15,
    quality: 0.6,
  },
  {
    id: "extreme",
    label: "Extreme",
    subtitle: "Smallest file size · Strict limits",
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
  const shouldReduceMotion = useReducedMotion();

  const presetIndex = PRESETS.findIndex((p) => p.id === presetId);
  const activePreset = PRESETS[presetIndex] || PRESETS[1];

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
  const savingsPercent =
    output && originalSize > 0
      ? Math.round(((originalSize - outputSize) / originalSize) * 100)
      : null;

  const progressPct =
    processing.active && processing.total > 0
      ? Math.round((processing.progress / processing.total) * 100)
      : 0;

  const inspectorBody = (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Compress PDF</h2>
          <p className="text-[11px] text-ink-secondary">
            {output ? "Export ready" : "Discrete quality presets"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {output && (
            <button
              type="button"
              onClick={handleResetOutput}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-chip px-2.5 text-xs font-medium text-ink-secondary hover:bg-chip hover:text-ink"
            >
              <ArrowCounterClockwise size={13} />
              <span>{confirmReset ? "Confirm reset?" : "Reset"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCloseInspector}
            aria-label="Close compression inspector"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-chip hover:text-ink"
          >
            <X size={17} weight="bold" />
          </button>
        </div>
      </div>

      {/* Signal-red 2px progress hairline */}
      {processing.active && (
        <div className="space-y-1.5">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-hairline">
            <div
              className="h-full bg-signal transition-all duration-150"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
          <p className="font-mono text-[11px] tabular-nums text-ink-secondary">
            {processing.label}
          </p>
        </div>
      )}

      {/* Pages / Split Loupe Segmented Toggle */}
      <div className="relative grid grid-cols-2 rounded-btn bg-chip p-1">
        {[
          { id: "pages", label: "Pages" },
          { id: "loupe", label: "Split Loupe", disabled: !output },
        ].map((tab) => {
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.disabled}
              onClick={() => setViewMode(tab.id)}
              className={`relative min-h-[38px] rounded-[9px] text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                active ? "text-ink" : "text-ink-secondary hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="loupe-mode-pill"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 450, damping: 34 }
                  }
                  className="absolute inset-0 rounded-[9px] bg-floating shadow-sm"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Preset Selector (Desktop Slider + Discrete Chips) */}
      {!output && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">Quality preset</span>
            <span className="font-mono text-[11px] text-ink-secondary">
              {activePreset.label}
            </span>
          </div>

          {/* Discrete 3-stop range mapped strictly to Light / Balanced / Extreme */}
          <input
            type="range"
            min={0}
            max={2}
            step={1}
            value={presetIndex}
            aria-label="Compression quality preset"
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (PRESETS[idx]) setPresetId(PRESETS[idx].id);
            }}
            className="hidden w-full accent-[#D93829] md:block"
          />

          <div className="grid grid-cols-3 gap-1.5">
            {PRESETS.map((p) => {
              const selected = p.id === presetId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`min-h-[44px] rounded-chip border px-2 text-xs font-medium transition-colors ${
                    selected
                      ? "border-signal bg-signal/10 text-signal"
                      : "border-chip-border bg-chip text-ink-secondary hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-ink-secondary">
            {activePreset.subtitle}
          </p>
        </div>
      )}

      {/* Tabular Metrics */}
      <div className="space-y-2 rounded-btn border border-hairline bg-chip/60 p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-ink-secondary">Original size</span>
          <span className="font-mono font-medium tabular-nums text-ink">
            {formatBytes(originalSize)}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-ink-secondary">Output</span>
          {output ? (
            <span className="flex items-center gap-1.5 font-mono font-semibold tabular-nums text-ink">
              <span>{formatBytes(outputSize)}</span>
              {savingsPercent !== null && (
                <span
                  className={
                    savingsPercent >= 0 ? "text-savings" : "text-signal"
                  }
                >
                  {savingsPercent >= 0
                    ? `-${savingsPercent}%`
                    : `+${Math.abs(savingsPercent)}%`}
                </span>
              )}
            </span>
          ) : (
            <span className="font-mono text-[11px] text-ink-attribution">
              Output pending
            </span>
          )}
        </div>

        {output && (
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Pages</span>
            <span className="font-mono tabular-nums text-ink">
              {output.pageCount}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-btn border border-signal/30 bg-signal/5 p-3 text-xs text-ink"
        >
          <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-signal" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary Action or Export + Chaining */}
      {!output ? (
        <button
          type="button"
          onClick={runCompression}
          disabled={!file || processing.active}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-btn bg-signal px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-signal-hover disabled:opacity-50"
        >
          {processing.active ? "Compressing..." : "Compress PDF"}
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-savings">
            <CheckCircle size={15} weight="fill" />
            <span>Ready to save</span>
          </div>

          {savingsPercent !== null && savingsPercent < 0 && (
            <p className="text-[11px] text-ink-secondary">
              Note: Output is larger than the original because this PDF already
              uses compact vector streams.
            </p>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-btn bg-signal px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-signal-hover"
          >
            <DownloadSimple size={17} weight="bold" />
            <span>Download PDF</span>
          </button>

          {/* Workflow Chaining (10px radius, 8px spacing, >=44px target) */}
          <div className="pt-1">
            <div className="mb-2 text-[11px] font-medium text-ink-secondary">
              Continue in
            </div>
            <div className="flex items-center gap-[8px]">
              <button
                type="button"
                onClick={() => onChainToTool("pdf-protect")}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-3 text-xs font-medium text-ink transition-colors hover:border-signal hover:text-signal"
              >
                <LockKey size={14} />
                <span>Protect PDF</span>
              </button>
              <button
                type="button"
                onClick={() => onChainToTool("pdf-split")}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-3 text-xs font-medium text-ink transition-colors hover:border-signal hover:text-signal"
              >
                <Scissors size={14} />
                <span>Split</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Right Inspector (320px width, 16px right inset, 20px radius) */}
      <aside
        aria-label="Compression inspector"
        className="pointer-events-auto fixed right-4 top-16 z-20 hidden w-[320px] rounded-inspector border border-hairline bg-floating p-5 shadow-floating md:block"
      >
        {inspectorBody}
      </aside>

      {/* Mobile Bottom-Pinned Contextual Sheet (24px upper corners, square bottom corners) */}
      <motion.aside
        aria-label="Compression controls"
        initial={shouldReduceMotion ? { opacity: 0 } : { y: "100%" }}
        animate={{ y: 0, opacity: 1 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { y: "100%" }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
        }
        style={{
          paddingBottom: "max(20px, env(safe-area-inset-bottom))",
        }}
        className="fixed inset-x-0 bottom-0 z-40 max-h-[75dvh] overflow-y-auto rounded-t-sheet rounded-b-none border-t border-hairline bg-floating px-5 pt-5 shadow-floating md:hidden"
      >
        {inspectorBody}
      </motion.aside>
    </>
  );
}
