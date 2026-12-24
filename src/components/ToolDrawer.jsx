import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  MagnifyingGlass,
  X,
  GithubLogo,
  LinkedinLogo,
  ArrowUpRight,
  CaretRight,
  Sun,
  Moon,
} from "@phosphor-icons/react";
import { TOOLS, TOOL_CATEGORIES, AUTHOR_LINKS } from "../data/tools";

export default function ToolDrawer({
  open,
  onClose,
  activeToolId,
  onSelectTool,
  darkMode = false,
  onToggleTheme,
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
          aria-label="All studio tools"
        >
          {/* Restrained Backdrop (no excessive blur) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/25"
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
            className="relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-[24px] rounded-b-none border border-black/[0.08] bg-white shadow-floating dark:border-[#2E2C29] dark:bg-[#1C1B19] md:max-h-[78dvh] md:max-w-[640px] md:rounded-[20px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-4 dark:border-[#2E2C29]">
              <div>
                <h2 className="text-[16px] font-semibold text-[#141413] dark:text-[#F4F2ED]">
                  All Studio Tools
                </h2>
                <p className="text-xs text-[#5C5A55] dark:text-[#A6A29A]">
                  {TOOLS.length} local utilities · Session stays intact
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close tool drawer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#5C5A55] transition-colors hover:bg-[#F4F2ED] hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] dark:text-[#A6A29A] dark:hover:bg-[#262522] dark:hover:text-[#F4F2ED]"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            {/* Search & Category Filter */}
            <div className="space-y-3 border-b border-black/[0.08] px-5 py-3.5 dark:border-[#2E2C29]">
              <div className="relative">
                <MagnifyingGlass
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5C5A55] dark:text-[#A6A29A]"
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${TOOLS.length} tools...`}
                  className="h-11 w-full rounded-[12px] border border-black/[0.08] bg-[#F4F2ED] pl-10 pr-4 text-sm text-[#141413] placeholder:text-[#6E6B64] focus:border-[#D93829] focus:outline-none dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED] dark:placeholder:text-[#8E8B84] dark:focus:border-[#D93829]"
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
                      className={`min-h-[36px] shrink-0 rounded-[10px] px-3 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#141413] text-white dark:bg-[#F4F2ED] dark:text-[#121110]"
                          : "bg-[#F4F2ED] text-[#5C5A55] hover:text-[#141413] dark:bg-[#262522] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Editorial List Rows (no repetitive bordered containers) */}
            <div className="flex-1 overflow-y-auto px-5 py-2 [scrollbar-color:rgba(0,0,0,0.2)_transparent] [scrollbar-width:thin] dark:[scrollbar-color:rgba(255,255,255,0.2)_transparent]">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#5C5A55] dark:text-[#A6A29A]">
                  No matching tools found for "{query}".
                </p>
              ) : (
                <div className="divide-y divide-black/[0.06] dark:divide-[#2E2C29]">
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
                        className="group flex min-h-[56px] w-full items-center gap-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829]"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors ${
                            isActive
                              ? "bg-[#D93829] text-white"
                              : "bg-[#F4F2ED] text-[#141413] group-hover:bg-[#EAE6DF] dark:bg-[#262522] dark:text-[#F4F2ED] dark:group-hover:bg-[#363430]"
                          }`}
                        >
                          <Icon size={20} weight="regular" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-[#141413] dark:text-[#F4F2ED]">
                            {tool.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[12px] text-[#5C5A55] dark:text-[#A6A29A]">
                            {tool.description}
                          </span>
                        </span>
                        <CaretRight
                          size={14}
                          weight="bold"
                          className="shrink-0 text-[#6E6B64] transition-transform group-hover:translate-x-0.5 dark:text-[#8E8B84]"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Mobile Developer Credits & Theme Toggle inside More Drawer */}
              <div className="mt-4 border-t border-black/[0.08] pt-4 dark:border-[#2E2C29] md:hidden">
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                    className="mb-3 flex min-h-[44px] w-full items-center justify-between rounded-[8px] border border-black/[0.08] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#141413] transition-colors hover:border-black/[0.18] dark:border-[#2E2C29] dark:bg-[#232220] dark:text-[#F4F2ED]"
                  >
                    <span className="inline-flex items-center gap-2">
                      {darkMode ? <Sun size={15} weight="bold" /> : <Moon size={15} weight="bold" />}
                      {darkMode ? "Light studio theme" : "Dark studio theme"}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#6E6B64] dark:text-[#8E8B84]">
                      {darkMode ? "Dark" : "Light"}
                    </span>
                  </button>
                )}
                <div className="mb-2.5 flex items-center justify-between text-xs text-[#5C5A55] dark:text-[#A6A29A]">
                  <span>SwiftDocs Studio · Local processing</span>
                  <span>Built by Jagan</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={AUTHOR_LINKS.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-black/[0.08] bg-[#F4F2ED] px-3 text-xs font-medium text-[#141413] dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED]"
                  >
                    <GithubLogo size={15} />
                    <span>GitHub</span>
                    <ArrowUpRight size={12} />
                  </a>
                  <a
                    href={AUTHOR_LINKS.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-black/[0.08] bg-[#F4F2ED] px-3 text-xs font-medium text-[#141413] dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED]"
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
