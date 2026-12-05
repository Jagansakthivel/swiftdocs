import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MagnifyingGlass, Sun, Moon, Sparkle, ArrowRight } from "@phosphor-icons/react";
import { TOOLS } from "../data/tools";

export default function CommandPalette({
  open,
  onClose,
  onSelectTool,
  onToggleTheme,
  onTrySample,
  darkMode,
}) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const quickActions = [
    {
      id: "action-sample",
      title: "Load sample A4 PDF",
      subtitle: "Generate a 3-page specimen document locally",
      icon: Sparkle,
      run: () => {
        onTrySample();
        onClose();
      },
    },
    {
      id: "action-theme",
      title: darkMode ? "Switch to light studio" : "Switch to dark studio",
      subtitle: "Toggle desk appearance",
      icon: darkMode ? Sun : Moon,
      run: () => {
        onToggleTheme();
        onClose();
      },
    },
  ];

  const q = query.trim().toLowerCase();
  const matchedTools = TOOLS.filter(
    (t) =>
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q)
  ).map((t) => ({
    id: t.id,
    title: t.title,
    subtitle: t.description,
    icon: t.icon,
    run: () => {
      onSelectTool(t.id);
      onClose();
    },
  }));

  const matchedActions = quickActions.filter(
    (a) =>
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.subtitle.toLowerCase().includes(q)
  );

  const items = [...matchedTools, ...matchedActions];

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) =>
          items.length ? (i - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter" && items[selectedIndex]) {
        e.preventDefault();
        items[selectedIndex].run();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, items, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.12 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -8 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -8 }
            }
            transition={{ duration: shouldReduceMotion ? 0 : 0.14 }}
            className="relative z-10 w-full max-w-[540px] overflow-hidden rounded-inspector border border-hairline bg-floating shadow-floating"
          >
            <div className="flex items-center gap-3 border-b border-hairline px-4">
              <MagnifyingGlass size={18} className="shrink-0 text-ink-secondary" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a tool or command..."
                className="h-13 w-full bg-transparent py-3.5 text-sm text-ink placeholder:text-ink-attribution focus:outline-none"
              />
              <kbd className="rounded bg-chip px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                ESC
              </kbd>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-secondary">
                  No matching commands.
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.run}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-btn px-3 py-2 text-left transition-colors ${
                        active ? "bg-chip text-ink" : "text-ink-secondary"
                      }`}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 ${active ? "text-signal" : ""}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-ink">
                          {item.title}
                        </div>
                        <div className="truncate text-[11px] text-ink-secondary">
                          {item.subtitle}
                        </div>
                      </div>
                      {active && (
                        <ArrowRight size={14} className="shrink-0 text-signal" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
