import { motion, useReducedMotion } from "framer-motion";
import { DotsThree } from "@phosphor-icons/react";
import { TOOLS, DESKTOP_DOCK_IDS, MOBILE_DOCK_IDS } from "../data/tools";

export default function FloatingDock({
  activeToolId,
  onSelectTool,
  onOpenMore,
  hidden = false,
}) {
  const shouldReduceMotion = useReducedMotion();

  const desktopTools = DESKTOP_DOCK_IDS.map((id) =>
    TOOLS.find((t) => t.id === id)
  ).filter(Boolean);

  const mobileTools = MOBILE_DOCK_IDS.map((id) =>
    TOOLS.find((t) => t.id === id)
  ).filter(Boolean);

  const renderDockButton = (tool) => {
    const Icon = tool.icon;
    const isActive = activeToolId === tool.id;
    return (
      <motion.button
        key={tool.id}
        type="button"
        onClick={() => onSelectTool(tool.id)}
        aria-pressed={isActive}
        aria-label={tool.title}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.06 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
        transition={{ type: "spring", stiffness: 450, damping: 30 }}
        className={`relative inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal sm:px-3.5 ${
          isActive
            ? "text-white"
            : "text-ink-secondary hover:text-ink"
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="dock-active-pill"
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 460, damping: 34 }
            }
            className="absolute inset-0 rounded-full bg-signal shadow-sm"
          />
        )}
        <Icon size={16} weight={isActive ? "bold" : "regular"} className="relative z-10 shrink-0" />
        <span className="relative z-10 hidden sm:inline">{tool.shortTitle}</span>
      </motion.button>
    );
  };

  return (
    <motion.nav
      aria-label="Command dock"
      initial={false}
      animate={{
        y: hidden ? "140%" : "0%",
        opacity: hidden ? 0 : 1,
      }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.16, ease: "easeIn" }
      }
      style={{
        paddingBottom: "max(16px, env(safe-area-inset-bottom))",
      }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3"
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border border-hairline bg-floating/95 p-1.5 shadow-floating backdrop-blur-md">
        {/* Desktop items */}
        <div className="hidden items-center gap-0.5 md:flex">
          {desktopTools.map(renderDockButton)}
        </div>

        {/* Mobile items */}
        <div className="flex items-center gap-0.5 md:hidden">
          {mobileTools.map(renderDockButton)}
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-hairline" />

        <motion.button
          type="button"
          onClick={onOpenMore}
          aria-label="All 15 tools"
          whileHover={shouldReduceMotion ? undefined : { scale: 1.06 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-chip hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal sm:px-3.5"
        >
          <DotsThree size={18} weight="bold" />
          <span>More</span>
        </motion.button>
      </div>
    </motion.nav>
  );
}
