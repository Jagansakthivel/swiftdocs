import { motion, useReducedMotion } from "framer-motion";

/**
 * Physical paper/image proof card resting on the studio desk.
 */
export default function ProofCard({
  indexLabel,
  selected = false,
  onClick,
  children,
  className = "",
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      layout={!shouldReduceMotion}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="flex shrink-0 flex-col items-start"
    >
      <div
        onClick={onClick}
        className={`relative rounded-[2px] bg-[#FCFBF9] text-[#141413] shadow-paper transition-shadow ${
          onClick ? "cursor-pointer" : ""
        } ${
          selected
            ? "ring-2 ring-[#D93829] ring-offset-2 ring-offset-desk"
            : "ring-1 ring-black/[0.06]"
        } ${className}`}
      >
        {children}
      </div>
      {indexLabel && (
        <span
          className={`mt-2.5 font-mono text-[11px] tabular-nums ${
            selected
              ? "font-medium text-[#D93829]"
              : "text-[#6E6B64] dark:text-[#8E8B84]"
          }`}
        >
          {indexLabel}
        </span>
      )}
    </motion.div>
  );
}
