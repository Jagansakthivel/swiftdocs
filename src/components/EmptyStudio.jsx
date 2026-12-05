import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { FilePlus, Sparkle, WarningCircle, ArrowUpRight } from "@phosphor-icons/react";
import { AUTHOR_LINKS } from "../data/tools";
import { createSamplePdfFile } from "../utils/samplePdf";

export default function EmptyStudio({
  isDraggingGlobal,
  error,
  onFilesSelected,
}) {
  const inputRef = useRef(null);
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const handleSample = async () => {
    if (isGeneratingSample) return;
    setIsGeneratingSample(true);
    try {
      const sampleFile = await createSamplePdfFile();
      onFilesSelected([sampleFile]);
    } finally {
      setIsGeneratingSample(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-24 pt-2 sm:pb-28">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.jpg,.jpeg,.png,.webp"
        onChange={(e) => {
          if (e.target.files?.length) {
            onFilesSelected(e.target.files);
          }
          e.target.value = "";
        }}
        className="hidden"
      />

      {/* Physical A4 Paper Sheet */}
      <motion.section
        aria-label="Document intake sheet"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                y: isDraggingGlobal ? -8 : 0,
                scale: isDraggingGlobal ? 1.015 : 1,
              }
        }
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className={`relative flex w-full max-w-[410px] flex-col justify-between rounded-[4px] bg-paper p-7 text-[#141413] shadow-paper transition-shadow sm:p-9 ${
          isDraggingGlobal
            ? "ring-2 ring-signal ring-offset-2 ring-offset-desk"
            : "ring-1 ring-black/[0.06]"
        }`}
        style={{
          minHeight: "min(520px, calc(100dvh - 230px))",
          maxHeight: "calc(100dvh - 200px)",
        }}
      >
        {/* Top Metadata */}
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#6E6B64]">
            PRIVATE WORKSPACE.
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
        </div>

        {/* Center Editorial Prompt & Actions */}
        <div className="my-auto py-4">
          <h1 className="font-serif text-[28px] font-normal leading-[1.16] tracking-[-0.02em] text-[#141413] sm:text-[32px]">
            Drop a document to begin.
          </h1>
          <p className="mt-2.5 text-[13px] leading-relaxed text-[#5C5A55]">
            PDF, DOCX, JPG, PNG, or WebP. Processed locally in browser memory.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-btn border border-signal/30 bg-signal/5 px-3 py-2.5 text-xs text-[#141413]"
            >
              <WarningCircle
                size={16}
                weight="fill"
                className="mt-0.5 shrink-0 text-signal"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-btn bg-signal px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-signal-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2"
            >
              <FilePlus size={17} weight="bold" />
              <span>Browse files</span>
            </button>

            <button
              type="button"
              onClick={handleSample}
              disabled={isGeneratingSample}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-btn border border-black/10 bg-[#F4F2ED] px-4 py-2.5 text-[13px] font-medium text-[#141413] transition-colors hover:bg-[#EAE7E0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal disabled:opacity-60"
            >
              <Sparkle size={15} weight="regular" className="text-signal" />
              <span>{isGeneratingSample ? "Creating..." : "Try sample PDF"}</span>
            </button>
          </div>

          <p className="mt-3.5 hidden items-center gap-1.5 text-[11px] text-[#6E6B64] md:flex">
            <span>Or press</span>
            <kbd className="rounded border border-black/10 bg-[#F4F2ED] px-1.5 py-0.5 font-mono text-[10px] text-[#5C5A55]">
              Ctrl / ⌘V
            </kbd>
            <span>to paste a file from clipboard</span>
          </p>
        </div>

        {/* Bottom A4 Dimensions Metadata */}
        <div className="flex items-center justify-between border-t border-black/[0.06] pt-3 font-mono text-[10px] tabular-nums text-[#6E6B64]">
          <span>210 × 297 mm</span>
          <span>ISO A4 · READY</span>
        </div>
      </motion.section>

      {/* Empty-State-Only Attribution */}
      <p className="mt-4 text-center text-[12px] text-ink-attribution">
        Files never leave your device ·{" "}
        <a
          href={AUTHOR_LINKS.github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-medium text-ink-secondary underline-offset-2 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          <span>Built by Jagan</span>
          <ArrowUpRight size={11} weight="bold" />
        </a>
      </p>
    </div>
  );
}
