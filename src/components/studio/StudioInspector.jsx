import { motion, useReducedMotion } from "framer-motion";
import { X } from "@phosphor-icons/react";

/**
 * Shared contextual inspector:
 * - Desktop (>=768px): 320px right-pinned floating panel (20px radius)
 * - Mobile (<768px): bottom-pinned sheet (24px upper corners, max-h-[78dvh], scrollable body + sticky CTA)
 */
export default function StudioInspector({
  title,
  headerAction,
  onCloseMobile,
  processing,
  footer,
  children,
  ariaLabel,
}) {
  const shouldReduceMotion = useReducedMotion();

  const progressPct =
    processing?.active && processing?.total > 0
      ? Math.round((processing.progress / processing.total) * 100)
      : 0;

  return (
    <>
      {/* Desktop Right Inspector (320px, 16px right inset, 20px radius) */}
      <aside
        aria-label={ariaLabel || title}
        className="pointer-events-auto fixed right-4 top-20 z-20 hidden max-h-[calc(100dvh-112px)] w-[320px] flex-col rounded-[20px] border border-black/[0.08] bg-white shadow-floating dark:border-[#2E2C29] dark:bg-[#1C1B19] md:flex"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.06] px-6 pb-3.5 pt-5 dark:border-[#2E2C29]">
          <h2 className="text-[17px] font-semibold tracking-tight text-[#141413] dark:text-[#F4F2ED]">
            {title}
          </h2>
          {headerAction}
        </div>

        {processing?.active && (
          <div className="shrink-0 px-6 pt-3">
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-[#2E2C29]">
              <div
                className="h-full bg-[#D93829] transition-all duration-150"
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
            {processing.label && (
              <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#5C5A55] dark:text-[#A6A29A]">
                {processing.label}
              </p>
            )}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 space-y-2 border-t border-black/[0.06] px-6 pb-5 pt-4 dark:border-[#2E2C29]">
            {footer}
            <p className="text-center text-[11px] text-[#6E6B64] dark:text-[#8E8B84]">
              Local processing
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Bottom-Pinned Contextual Sheet */}
      <motion.aside
        aria-label={ariaLabel || title}
        initial={shouldReduceMotion ? { opacity: 0 } : { y: "100%" }}
        animate={{ y: 0, opacity: 1 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { y: "100%" }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
        }
        className="fixed inset-x-0 bottom-0 z-40 flex max-h-[78dvh] flex-col rounded-t-[24px] rounded-b-none border-t border-black/[0.08] bg-white shadow-floating dark:border-[#2E2C29] dark:bg-[#1C1B19] md:hidden"
      >
        <div className="shrink-0 px-5 pt-3">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-black/[0.12] dark:bg-[#363430]" />
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-[18px] font-semibold tracking-tight text-[#141413] dark:text-[#F4F2ED]">
              {title}
            </h2>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={`Close ${title}`}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#5C5A55] hover:bg-[#F4F2ED] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:bg-[#262522] dark:hover:text-[#F4F2ED]"
              >
                <X size={18} weight="bold" />
              </button>
            )}
          </div>
        </div>

        {processing?.active && (
          <div className="shrink-0 px-5 pb-2">
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-[#2E2C29]">
              <div
                className="h-full bg-[#D93829] transition-all duration-150"
                style={{ width: `${Math.max(8, progressPct)}%` }}
              />
            </div>
            {processing.label && (
              <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#5C5A55] dark:text-[#A6A29A]">
                {processing.label}
              </p>
            )}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-2">
          {children}
        </div>

        {footer && (
          <div
            className="shrink-0 border-t border-black/[0.06] bg-white px-5 pt-3 dark:border-[#2E2C29] dark:bg-[#1C1B19]"
            style={{
              paddingBottom: "max(18px, env(safe-area-inset-bottom))",
            }}
          >
            {footer}
          </div>
        )}
      </motion.aside>
    </>
  );
}
