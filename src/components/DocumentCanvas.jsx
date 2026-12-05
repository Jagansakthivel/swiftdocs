import { useEffect, useRef, useState, useCallback } from "react";
import {
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  X,
} from "@phosphor-icons/react";
import { loadPdfDocument, renderPdfPageToCanvas } from "../utils/pdfRenderer";
import { formatBytes } from "../utils/formatBytes";
import SplitLoupe from "./SplitLoupe";

function PdfPageSheet({
  pdfDoc,
  pageNumber,
  scale,
  isSelected,
  onSelect,
  eager = true,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [rendered, setRendered] = useState(false);
  const [shouldRender, setShouldRender] = useState(eager);

  useEffect(() => {
    if (eager) {
      setShouldRender(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  useEffect(() => {
    if (!pdfDoc || !shouldRender || !canvasRef.current) return;
    let cancelled = false;
    renderPdfPageToCanvas(pdfDoc, pageNumber, canvasRef.current, scale)
      .then(() => {
        if (!cancelled) setRendered(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, scale, shouldRender]);

  return (
    <button
      ref={containerRef}
      type="button"
      onClick={() => onSelect(pageNumber)}
      aria-label={`Select page ${pageNumber}`}
      aria-pressed={isSelected}
      className={`group relative shrink-0 rounded-[4px] bg-paper p-0 text-left shadow-paper transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
        isSelected
          ? "ring-2 ring-signal ring-offset-2 ring-offset-desk"
          : "ring-1 ring-black/[0.06] hover:ring-black/20"
      }`}
    >
      <canvas
        ref={canvasRef}
        className="block rounded-[4px]"
        style={{
          minWidth: rendered ? undefined : `${Math.round(210 * scale)}px`,
          minHeight: rendered ? undefined : `${Math.round(297 * scale)}px`,
        }}
      />
      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-white backdrop-blur-sm">
        {String(pageNumber).padStart(2, "0")}
      </span>
    </button>
  );
}

export default function DocumentCanvas({
  file,
  output,
  viewMode = "pages", // "pages" | "loupe"
  selectedPage,
  onSelectPage,
  onPageCountLoaded,
  hasInspector = false,
  onCloseDocument,
}) {
  const [pdfHandle, setPdfHandle] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [zoom, setZoom] = useState(1);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1440
  );

  const mobileCanvasRef = useRef(null);
  const touchStartXRef = useRef(null);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let activeHandle = null;

    setLoadError("");
    loadPdfDocument(file)
      .then((handle) => {
        if (cancelled) {
          handle.destroy();
          return;
        }
        activeHandle = handle;
        setPdfHandle(handle);
        setNumPages(handle.numPages);
        onPageCountLoaded?.(handle.numPages);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err?.message || "Could not preview PDF. It may be encrypted or malformed."
          );
        }
      });

    return () => {
      cancelled = true;
      activeHandle?.destroy();
    };
  }, [file, onPageCountLoaded]);

  const isMobile = viewportWidth < 768;

  // Compute fit-to-canvas base scale so 3 pages fit cleanly at 1440x900 even with 320px inspector
  const computeBaseScale = useCallback(() => {
    if (isMobile) {
      return Math.min((viewportWidth - 48) / 595, 0.72);
    }
    const reservedRight = hasInspector ? 352 : 48;
    const availableWidth = Math.max(360, viewportWidth - reservedRight - 48);
    // Target 3-page unobstructed spread at 1440px
    const targetPerPage = Math.min(300, (availableWidth - 48) / 3);
    return Math.max(0.32, Math.min(0.65, targetPerPage / 595)) * zoom;
  }, [isMobile, viewportWidth, hasInspector, zoom]);

  const effectiveScale = computeBaseScale();

  // Render active single page on mobile
  useEffect(() => {
    if (!isMobile || !pdfHandle?.pdfDoc || !mobileCanvasRef.current || viewMode === "loupe") {
      return;
    }
    let cancelled = false;
    const scale = Math.min((viewportWidth - 48) / 595, 0.85) * zoom;
    renderPdfPageToCanvas(
      pdfHandle.pdfDoc,
      Math.min(selectedPage, pdfHandle.numPages),
      mobileCanvasRef.current,
      scale
    ).catch(() => {});
    return () => {
      cancelled = true;
      void cancelled;
    };
  }, [isMobile, pdfHandle, selectedPage, viewportWidth, zoom, viewMode]);

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0 && selectedPage < numPages) {
      onSelectPage(selectedPage + 1);
    } else if (delta > 0 && selectedPage > 1) {
      onSelectPage(selectedPage - 1);
    }
  };

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden transition-[padding] duration-200 ${
        hasInspector ? "md:pr-[352px]" : ""
      }`}
    >
      {/* Document Metadata & Zoom Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-xs font-semibold text-ink sm:text-[13px]">
            {file?.name}
          </span>
          <span className="shrink-0 rounded-md bg-chip px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
            {numPages > 0 ? `${numPages}p` : "…"} · {formatBytes(file?.size || 0)}
          </span>
          {onCloseDocument && (
            <button
              type="button"
              onClick={onCloseDocument}
              aria-label="Close active document"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:bg-chip hover:text-ink"
            >
              <X size={14} weight="bold" />
            </button>
          )}
        </div>

        {/* Desktop Pan/Zoom Controls */}
        {viewMode === "pages" && (
          <div className="hidden items-center gap-1 rounded-full border border-hairline bg-floating p-1 shadow-sm md:flex">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:bg-chip hover:text-ink"
            >
              <MagnifyingGlassMinus size={15} />
            </button>
            <span className="min-w-[44px] text-center font-mono text-[11px] tabular-nums text-ink">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:bg-chip hover:text-ink"
            >
              <MagnifyingGlassPlus size={15} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Fit to canvas"
              className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-ink-secondary hover:bg-chip hover:text-ink"
            >
              <ArrowsOutSimple size={13} />
              <span>Fit</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Canvas Area */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 pb-28 pt-2 sm:px-6">
        {loadError ? (
          <div className="max-w-md rounded-inspector border border-hairline bg-floating p-5 text-center text-xs text-ink-secondary shadow-paper">
            {loadError}
          </div>
        ) : viewMode === "loupe" && output?.blob ? (
          <SplitLoupe
            originalFile={file}
            compressedBlob={output.blob}
            pageNumber={selectedPage}
          />
        ) : isMobile ? (
          /* Mobile Single-Page Canvas */
          <div className="flex w-full flex-col items-center gap-3">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative overflow-hidden rounded-[4px] bg-paper shadow-paper ring-1 ring-black/[0.06]"
            >
              <canvas ref={mobileCanvasRef} className="block" />
            </div>

            {/* Centered Previous / Next Page Controls */}
            {numPages > 1 && (
              <div className="flex items-center gap-2 rounded-full border border-hairline bg-floating p-1 shadow-sm">
                <button
                  type="button"
                  disabled={selectedPage <= 1}
                  onClick={() => onSelectPage(selectedPage - 1)}
                  aria-label="Previous page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink disabled:opacity-35"
                >
                  <CaretLeft size={16} weight="bold" />
                </button>
                <span className="min-w-[64px] text-center font-mono text-xs tabular-nums text-ink">
                  {selectedPage} / {numPages}
                </span>
                <button
                  type="button"
                  disabled={selectedPage >= numPages}
                  onClick={() => onSelectPage(selectedPage + 1)}
                  aria-label="Next page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink disabled:opacity-35"
                >
                  <CaretRight size={16} weight="bold" />
                </button>
              </div>
            )}

            {/* Mobile Page Overview Strip (12px radius) */}
            {numPages > 1 && (
              <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-[12px] border border-hairline bg-floating/90 p-1.5 shadow-sm">
                {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSelectPage(p)}
                    aria-label={`Jump to page ${p}`}
                    className={`min-h-[36px] min-w-[36px] rounded-[8px] px-2 font-mono text-xs tabular-nums transition-colors ${
                      p === selectedPage
                        ? "bg-signal font-semibold text-white"
                        : "bg-chip text-ink-secondary"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Desktop Horizontal Proof Spread */
          <div className="no-scrollbar flex max-w-full items-center gap-6 overflow-x-auto px-4 py-4">
            {pdfHandle?.pdfDoc &&
              Array.from({ length: numPages }, (_, idx) => idx + 1).map(
                (pageNum) => (
                  <PdfPageSheet
                    key={`${file?.name}-${pageNum}`}
                    pdfDoc={pdfHandle.pdfDoc}
                    pageNumber={pageNum}
                    scale={effectiveScale}
                    isSelected={pageNum === selectedPage}
                    onSelect={onSelectPage}
                    eager={pageNum <= 12}
                  />
                )
              )}
          </div>
        )}
      </div>
    </div>
  );
}
