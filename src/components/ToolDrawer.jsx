import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  MagnifyingGlass,
  X,
  GithubLogo,
  LinkedinLogo,
  ArrowUpRight,
} from "@phosphor-icons/react";
import { TOOLS, TOOL_CATEGORIES, AUTHOR_LINKS } from "../data/tools";

export default function ToolDrawer({
  open,
  onClose,
  activeToolId,
  onSelectTool,
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const inputRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filtered = TOOLS.filter((tool) => {
    const matchesCat = category === "all" || tool.category === category;
    const q = query.trim().toLowerCase();
    const matchesText =
      !q ||
      tool.title.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q);
    return matchesCat && matchesText;
  });

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="All document tools"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          {/* Drawer / Sheet */}
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 28, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 24, scale: 0.98 }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            style={{
              paddingBottom: "max(20px, env(safe-area-inset-bottom))",
            }}
            className="relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-sheet rounded-b-none border border-hairline bg-white shadow-floating dark:bg-[#1C1B19] md:max-h-[78dvh] md:max-w-[720px] md:rounded-inspector"
          >
            {/* Header + Search */}
            <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  All Studio Tools
                </h2>
                <p className="text-xs text-ink-secondary">
                  {TOOLS.length} local utilities · Session stays intact
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close tool drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-chip hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            {/* Search & Category Filter */}
            <div className="space-y-3 border-b border-hairline px-5 py-3.5">
              <div className="relative">
                <MagnifyingGlass
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-secondary"
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search 15 tools (compress, merge, sign, protect...)"
                  className="h-11 w-full rounded-btn border border-hairline bg-chip pl-10 pr-4 text-sm text-ink placeholder:text-ink-attribution focus:border-signal focus:outline-none"
                />
              </div>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {TOOL_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[36px] shrink-0 rounded-chip px-3 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#141413] text-white dark:bg-[#F4F2ED] dark:text-[#121110]"
                          : "bg-chip text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Tool List */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-secondary">
                  No matching tools found for "{query}".
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filtered.map((tool) => {
                    const Icon = tool.icon;
                    const isActive = activeToolId === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          onSelectTool(tool.id);
                          onClose();
                        }}
                        className={`flex min-h-[60px] items-start gap-3 rounded-btn border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
                          isActive
                            ? "border-signal bg-signal/5"
                            : "border-hairline bg-floating hover:border-ink/20 hover:bg-chip/60"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-chip ${
                            isActive
                              ? "bg-signal text-white"
                              : "bg-chip text-ink"
                          }`}
                        >
                          <Icon size={18} weight="regular" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-ink">
                            {tool.title}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-ink-secondary">
                            {tool.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Mobile Developer Credits inside More Drawer */}
              <div className="mt-6 border-t border-hairline pt-4 md:hidden">
                <div className="mb-2.5 flex items-center justify-between text-xs text-ink-secondary">
                  <span>SwiftDocs Studio · Local processing</span>
                  <span>Built by Jagan</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={AUTHOR_LINKS.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-3 text-xs font-medium text-ink"
                  >
                    <GithubLogo size={15} />
                    <span>GitHub</span>
                    <ArrowUpRight size={12} />
                  </a>
                  <a
                    href={AUTHOR_LINKS.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-chip border border-chip-border bg-chip px-3 text-xs font-medium text-ink"
                  >
                    <LinkedinLogo size={15} />
                    <span>LinkedIn</span>
                    <ArrowUpRight size={12} />
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
