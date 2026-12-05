import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { WarningCircle, ArrowUpRight } from "@phosphor-icons/react";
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
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-28 pt-2">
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

      {/* Physical A4 Paper Sheet: 410x580px on 1440x900 desktop, strict portrait 210/297 ratio */}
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
        className={`relative flex shrink-0 grow-0 self-center flex-col justify-between overflow-y-auto rounded-[2px] bg-[#FCFBF9] p-5 text-[#141413] shadow-paper transition-shadow sm:p-[34px] ${
          isDraggingGlobal
            ? "ring-2 ring-[#D93829] ring-offset-2 ring-offset-desk"
            : "ring-1 ring-black/[0.05]"
        }`}
        style={{
          width:
            "min(410px, calc(100vw - 48px), calc((100dvh - 210px) * 210 / 297))",
          aspectRatio: "210 / 297",
        }}
      >
        {/* 1. PRIVATE WORKSPACE metadata + 2. Hairline divider */}
        <div className="shrink-0 border-b border-black/[0.08] pb-2 sm:pb-3">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6E6B64]">
            PRIVATE WORKSPACE
          </span>
        </div>

        {/* Center Content Hierarchy */}
        <div className="my-auto py-2 sm:py-3">
          {/* 3. Headline (deliberate two-line) */}
          <h1 className="text-[22px] font-semibold leading-[1.14] tracking-[-0.025em] text-[#141413] sm:text-[31px]">
            Drop a document
            <br />
            to begin.
          </h1>

          {/* 4. Supported file guidance */}
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#5C5A55] sm:mt-2.5 sm:text-[13px]">
            PDF, Word or images. Always local.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-2.5 flex items-start gap-2 rounded-[12px] border border-[#D93829]/30 bg-[#D93829]/5 px-3 py-2 text-xs text-[#141413]"
            >
              <WarningCircle
                size={16}
                weight="fill"
                className="mt-0.5 shrink-0 text-[#D93829]"
              />
              <span>{error}</span>
            </div>
          )}

          {/* 5. Ink-colored Browse files button (full-width stacked) */}
          <div className="mt-4 flex flex-col items-center sm:mt-6">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2A2A28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] focus-visible:ring-offset-2 sm:min-h-[46px]"
            >
              Browse files
            </button>

            {/* 6. Try sample PDF text action beneath the button */}
            <button
              type="button"
              onClick={handleSample}
              disabled={isGeneratingSample}
              className="mt-2.5 inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-[#141413] transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] disabled:opacity-50 sm:mt-3.5"
            >
              <span>{isGeneratingSample ? "Creating..." : "Try sample PDF"}</span>
              <ArrowUpRight size={13} weight="bold" />
            </button>

            {/* 7. Clipboard paste guidance */}
            <p className="mt-1 hidden text-[11px] text-[#6E6B64] md:block">
              or paste from clipboard
            </p>
          </div>
        </div>

        {/* 8. Bottom hairline and A4 dimensions */}
        <div className="flex shrink-0 items-center justify-between border-t border-black/[0.08] pt-2 font-mono text-[10px] tabular-nums text-[#6E6B64] sm:pt-3">
          <span>A4 &nbsp;/&nbsp; 210 × 297 MM</span>
          <span className="hidden sm:inline">01</span>
        </div>
      </motion.section>

      {/* Empty-State-Only Attribution below paper sheet */}
      <p className="mt-4 text-center text-[12px] text-[#6E6B64] dark:text-[#8E8B84]">
        Files never leave your device ·{" "}
        <a
          href={AUTHOR_LINKS.github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 underline-offset-2 hover:text-[#141413] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] dark:hover:text-[#F4F2ED]"
        >
          <span>Built by Jagan</span>
          <ArrowUpRight size={11} weight="bold" />
        </a>
      </p>
    </div>
  );
}
