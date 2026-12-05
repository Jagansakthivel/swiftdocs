import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FilePdf,
  Sun,
  Moon,
  Info,
  ShieldCheck,
  GithubLogo,
  LinkedinLogo,
  ArrowUpRight,
  Command,
} from "@phosphor-icons/react";
import { AUTHOR_LINKS } from "../data/tools";

export default function StudioHeader({
  darkMode,
  onToggleTheme,
  onGoHome,
  onOpenCommandPalette,
}) {
  const [openPopover, setOpenPopover] = useState(null); // "privacy" | "info" | null
  const headerRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const handleOutside = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenPopover(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpenPopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const popoverTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.14, ease: [0.22, 1, 0.36, 1] };

  return (
    <header
      ref={headerRef}
      className="relative z-30 flex h-14 shrink-0 items-center justify-between px-4 sm:px-6"
    >
      {/* Left: Brand Identity */}
      <button
        type="button"
        onClick={onGoHome}
        className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-btn px-1.5 text-left transition-transform duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal active:translate-y-[1px]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-signal text-white shadow-sm">
          <FilePdf size={16} weight="bold" />
        </span>
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
          SwiftDocs
        </span>
      </button>

      {/* Right: Local-only status, Theme toggle, Info & shortcuts */}
      <div className="relative flex items-center gap-1.5 sm:gap-2">
        {/* Interactive Local-only Status */}
        <button
          type="button"
          onClick={() =>
            setOpenPopover((prev) => (prev === "privacy" ? null : "privacy"))
          }
          aria-expanded={openPopover === "privacy"}
          aria-label="Local-only processing details"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-floating px-3 text-xs font-medium text-ink-secondary shadow-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="inline-flex h-2 w-2 rounded-full bg-savings" />
          </span>
          <span>Local only</span>
        </button>

        {/* Desktop Command Palette Hint / Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette (Ctrl+K)"
          className="hidden min-h-[44px] items-center gap-1.5 rounded-full border border-hairline bg-floating px-3 text-xs font-medium text-ink-secondary shadow-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal md:inline-flex"
        >
          <Command size={13} weight="bold" />
          <span className="font-mono text-[11px] tabular-nums">⌘K</span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-floating text-ink-secondary shadow-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          {darkMode ? (
            <Sun size={17} weight="regular" />
          ) : (
            <Moon size={17} weight="regular" />
          )}
        </button>

        {/* Desktop Shortcuts & Studio Info Trigger */}
        <button
          type="button"
          onClick={() =>
            setOpenPopover((prev) => (prev === "info" ? null : "info"))
          }
          aria-expanded={openPopover === "info"}
          aria-label="Studio shortcuts and information"
          className="hidden h-11 w-11 items-center justify-center rounded-full border border-hairline bg-floating text-ink-secondary shadow-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal md:inline-flex"
        >
          <Info size={17} weight="regular" />
        </button>

        {/* Privacy Popover */}
        <AnimatePresence>
          {openPopover === "privacy" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4 }}
              transition={popoverTransition}
              role="dialog"
              aria-label="Browser-local processing"
              className="absolute right-0 top-12 z-50 w-[280px] rounded-popover border border-hairline bg-floating p-4 shadow-floating"
            >
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-ink">
                <ShieldCheck size={16} weight="fill" className="text-savings" />
                <span>Browser-Local Processing</span>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                All document operations run directly inside your browser using
                JavaScript, HTML5 Canvas, PDF.js, and pdf-lib. Your files stay in
                local memory and are never uploaded to any server.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Studio Info & Shortcuts Popover (280px, 14px radius) */}
        <AnimatePresence>
          {openPopover === "info" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4 }}
              transition={popoverTransition}
              role="dialog"
              aria-label="Studio shortcuts and credits"
              className="absolute right-0 top-12 z-50 w-[280px] rounded-popover border border-hairline bg-floating p-4 shadow-floating"
            >
              <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-attribution">
                Keyboard Shortcuts
              </div>
              <ul className="space-y-2 text-xs">
                <li className="flex items-center justify-between text-ink">
                  <span>Command palette</span>
                  <kbd className="rounded bg-chip px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                    Ctrl / ⌘K
                  </kbd>
                </li>
                <li className="flex items-center justify-between text-ink">
                  <span>Paste document</span>
                  <kbd className="rounded bg-chip px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                    Ctrl / ⌘V
                  </kbd>
                </li>
                <li className="flex items-center justify-between text-ink">
                  <span>Close overlay</span>
                  <kbd className="rounded bg-chip px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                    Esc
                  </kbd>
                </li>
              </ul>

              <div className="my-3.5 h-px bg-hairline" />

              <div className="space-y-1">
                <div className="text-xs font-semibold text-ink">
                  SwiftDocs Studio
                </div>
                <div className="text-xs text-ink-secondary">
                  Local processing · Built by Jagan
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <a
                  href={AUTHOR_LINKS.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-2.5 text-xs font-medium text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  <GithubLogo size={14} weight="regular" />
                  <span>GitHub</span>
                  <ArrowUpRight size={11} weight="bold" />
                </a>
                <a
                  href={AUTHOR_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-2.5 text-xs font-medium text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  <LinkedinLogo size={14} weight="regular" />
                  <span>LinkedIn</span>
                  <ArrowUpRight size={11} weight="bold" />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
