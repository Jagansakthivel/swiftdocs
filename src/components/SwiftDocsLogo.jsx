export function SwiftDocsMark({ size = 28, variant = "primary" }) {
  const bgFill =
    variant === "mono-dark"
      ? "#141413"
      : variant === "mono-light"
      ? "#F4F2ED"
      : "#D93829";
  const shearFill = variant === "mono-light" ? "#141413" : "#FFFFFF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="7.5" fill={bgFill} />
      <polygon points="8,9 24,9 18.2,14.8 9.2,14.8" fill={shearFill} />
      <polygon points="13.8,17.2 22.8,17.2 24,23 8,23" fill={shearFill} />
    </svg>
  );
}

export default function SwiftDocsLogo({
  variant = "primary", // "primary" | "icon" | "mono-dark" | "mono-light"
  size = 28,
}) {
  if (variant === "icon") {
    return <SwiftDocsMark size={size} variant="primary" />;
  }

  return (
    <span className="inline-flex items-center gap-2.5">
      <SwiftDocsMark size={size} variant={variant} />
      <span
        className={`text-[18px] font-bold tracking-[-0.03em] ${
          variant === "mono-light"
            ? "text-[#F4F2ED]"
            : variant === "mono-dark"
            ? "text-[#141413]"
            : "text-[#141413] dark:text-[#F4F2ED]"
        }`}
      >
        SwiftDocs
      </span>
    </span>
  );
}
