import { motion, useReducedMotion } from "framer-motion";
import { DotsThree } from "@phosphor-icons/react";
import { TOOLS, getToolById, DESKTOP_DOCK_IDS, MOBILE_DOCK_IDS } from "../data/tools";

export default function FloatingDock({
  activeToolId,
  onSelectTool,
  onOpenMore,
  hidden = false,
}) {
  const shouldReduceMotion = useReducedMotion();

  const desktopTools = DESKTOP_DOCK_IDS.map((id) =>
    getToolById(id)
  ).filter(Boolean);

  const mobileTools = MOBILE_DOCK_IDS.map((id) =>
    getToolById(id)
  ).filter(Boolean);

  const renderDockButton = (tool) => {
    const Icon = tool.icon;
    const isActive =
      activeToolId === tool.id ||
      (tool.id === "docx-to-pdf" && activeToolId === "images-to-pdf");
    return (
      <motion.button
        key={tool.id}
        type="button"
        onClick={() => onSelectTool(tool.id)}
        aria-pressed={isActive}
        aria-label={tool.title}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
        transition={{ type: "spring", stiffness: 450, damping: 30 }}
        className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] ${
          isActive
            ? "text-[#141413] dark:text-[#F4F2ED]"
            : "text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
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
            className="absolute inset-0 rounded-full bg-[#EAE6DF] dark:bg-[#2A2825]"
          />
        )}
        <Icon
          size={24}
          weight={isActive ? "bold" : "regular"}
          className={`relative z-10 shrink-0 ${isActive ? "text-[#D93829]" : ""}`}
        />
        <span className="relative z-10 leading-none">{tool.shortTitle}</span>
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
        paddingBottom: "max(18px, env(safe-area-inset-bottom))",
      }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3"
    >
      {/* Desktop 6-item dock (~620px x ~78px) / Mobile 5-item dock */}
      <div className="pointer-events-auto w-full max-w-[366px] rounded-full border border-black/[0.08] bg-white px-3 py-1.5 shadow-floating dark:border-[#2E2C29] dark:bg-[#1C1B19] md:w-[min(620px,calc(100vw-32px))] md:max-w-[620px]">
        {/* Desktop 6 equally distributed tools */}
        <div className="hidden min-h-[64px] grid-cols-6 items-center gap-1 md:grid">
          {desktopTools.map(renderDockButton)}
          <motion.button
            type="button"
            onClick={onOpenMore}
            aria-label={`All ${TOOLS.length} tools`}
            whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-medium text-[#5C5A55] transition-colors hover:bg-[#F4F2ED] hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] dark:text-[#A6A29A] dark:hover:bg-[#262522] dark:hover:text-[#F4F2ED]"
          >
            <DotsThree size={24} weight="bold" />
            <span className="leading-none">More</span>
          </motion.button>
        </div>

        {/* Mobile 5 equally distributed tools */}
        <div className="grid min-h-[60px] grid-cols-5 items-center gap-0.5 md:hidden">
          {mobileTools.map(renderDockButton)}
          <motion.button
            type="button"
            onClick={onOpenMore}
            aria-label={`All ${TOOLS.length} tools`}
            whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[11px] font-medium text-[#5C5A55] transition-colors hover:bg-[#F4F2ED] hover:text-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] dark:text-[#A6A29A] dark:hover:bg-[#262522] dark:hover:text-[#F4F2ED]"
          >
            <DotsThree size={24} weight="bold" />
            <span className="leading-none">More</span>
          </motion.button>
        </div>
      </div>
    </motion.nav>
  );
}
