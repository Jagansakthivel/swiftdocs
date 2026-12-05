/**
 * Shared spatial workspace canvas with document header, inspector clearance,
 * and optional desktop bottom-left zoom controls.
 */
export default function WorkspaceCanvas({
  title,
  subtitle,
  hasInspector = true,
  zoom,
  onZoomChange,
  children,
}) {
  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden transition-[padding] duration-200 ${
        hasInspector ? "md:pr-[356px]" : ""
      }`}
    >
      {/* Document Header */}
      <div className="shrink-0 px-5 pt-2 sm:px-7">
        <h1 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-[#141413] dark:text-[#F4F2ED]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 font-mono text-[12px] tabular-nums text-[#5C5A55] dark:text-[#A6A29A]">
            {subtitle}
          </p>
        )}
      </div>

      {/* Main Scrollable/Centered Canvas */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 pb-28 pt-3 sm:px-7">
        {children}
      </div>

      {/* Desktop Bottom-Left Zoom Controls (raised above dock on 768px tablet) */}
      {typeof zoom === "number" && onZoomChange && (
        <div className="fixed bottom-[104px] left-5 z-20 hidden flex-col items-start gap-0.5 md:flex lg:bottom-5 lg:left-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onZoomChange(Math.max(0.6, +(zoom - 0.15).toFixed(2)))
              }
              aria-label="Zoom out"
              className="inline-flex h-7 w-7 items-center justify-center text-sm text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
            >
              –
            </button>
            <span className="min-w-[38px] text-center font-mono text-[12px] tabular-nums text-[#141413] dark:text-[#F4F2ED]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                onZoomChange(Math.min(2, +(zoom + 0.15).toFixed(2)))
              }
              aria-label="Zoom in"
              className="inline-flex h-7 w-7 items-center justify-center text-sm text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => onZoomChange(1)}
            className="pl-1 text-[11px] text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
          >
            Fit to canvas
          </button>
        </div>
      )}
    </div>
  );
}
