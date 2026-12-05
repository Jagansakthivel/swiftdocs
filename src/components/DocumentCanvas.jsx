import { useEffect, useRef, useState, useCallback } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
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
    <div className="flex shrink-0 flex-col items-start">
      <button
        ref={containerRef}
        type="button"
        onClick={() => onSelect(pageNumber)}
        aria-label={`Select page ${pageNumber}`}
        aria-pressed={isSelected}
        className={`group relative rounded-[2px] bg-paper p-0 text-left shadow-paper transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
          isSelected
            ? "ring-2 ring-signal ring-offset-2 ring-offset-desk"
            : "ring-1 ring-black/[0.05] hover:ring-black/20"
        }`}
      >
        <canvas
          ref={canvasRef}
          className="block rounded-[2px]"
          style={{
            minWidth: rendered ? undefined : `${Math.round(595 * scale)}px`,
            minHeight: rendered ? undefined : `${Math.round(842 * scale)}px`,
          }}
        />
      </button>
      {/* Page Index Stamp below page on desk (Matches F2) */}
      <span className="mt-2.5 font-mono text-[11px] tabular-nums text-ink-attribution">
        {String(pageNumber).padStart(2, "0")}
      </span>
    </div>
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
}) {
  const [pdfHandle, setPdfHandle] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [zoom, setZoom] = useState(1);
  const [overviewOpen, setOverviewOpen] = useState(false);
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

  // Compute fit-to-canvas base scale so 3 pages fit cleanly at 1440x900 with 320px inspector
  const computeBaseScale = useCallback(() => {
    if (isMobile) {
      return Math.min((viewportWidth - 96) / 595, 0.56);
    }
    const reservedRight = hasInspector ? 360 : 56;
    const availableWidth = Math.max(360, viewportWidth - reservedRight - 80);
    const targetPerPage = Math.min(285, (availableWidth - 72) / 3);
    return Math.max(0.26, Math.min(0.58, targetPerPage / 595)) * zoom;
  }, [isMobile, viewportWidth, hasInspector, zoom]);

  const effectiveScale = computeBaseScale();

  // Render active single page on mobile
  useEffect(() => {
    if (!isMobile || !pdfHandle?.pdfDoc || !mobileCanvasRef.current || viewMode === "loupe") {
      return;
    }
    let cancelled = false;
    const scale = Math.min((viewportWidth - 110) / 595, 0.52) * zoom;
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
        hasInspector ? "md:pr-[356px]" : ""
      }`}
    >
      {/* Document Header (Matches F2, F3, M2, M3, M4) */}
      <div className="shrink-0 px-5 pt-2 sm:px-7">
        <h1 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-ink">
          {file?.name}
        </h1>
        <p className="mt-0.5 font-mono text-[12px] tabular-nums text-ink-secondary">
          {viewMode === "loupe"
            ? `Page ${selectedPage} of ${numPages || "…"}  /  ${formatBytes(file?.size || 0)}`
            : `${numPages || "…"} ${numPages === 1 ? "page" : "pages"}  /  ${formatBytes(file?.size || 0)}`}
        </p>
      </div>

      {/* Main Canvas Area */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 pb-28 pt-3 sm:px-7">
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
          /* Mobile Single-Page Canvas (Matches M2) */
          <div className="flex w-full flex-col items-center gap-4">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative overflow-hidden rounded-[2px] bg-paper shadow-paper ring-1 ring-black/[0.05]"
            >
              <canvas ref={mobileCanvasRef} className="block" />
            </div>

            {/* Centered Previous / Next Page Controls */}
            {numPages > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={selectedPage <= 1}
                  onClick={() => onSelectPage(selectedPage - 1)}
                  aria-label="Previous page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:text-ink disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(selectedPage).padStart(2, "0")} &nbsp;/&nbsp;{" "}
                  {String(numPages).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={selectedPage >= numPages}
                  onClick={() => onSelectPage(selectedPage + 1)}
                  aria-label="Next page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:text-ink disabled:opacity-30"
                >
                  <CaretRight size={15} weight="bold" />
                </button>
              </div>
            )}

            {/* Mobile Page Overview Card (12px radius, Matches M2) */}
            {numPages > 0 && (
              <div className="w-full max-w-[342px]">
                <button
                  type="button"
                  onClick={() => setOverviewOpen((o) => !o)}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-[12px] border border-hairline bg-floating px-4 py-3 text-left shadow-sm"
                >
                  <span className="text-[13px] font-medium text-ink">
                    Page overview
                  </span>
                  <span className="flex items-center gap-1 text-[12px] text-ink-secondary">
                    <span>
                      {numPages} {numPages === 1 ? "page" : "pages"}
                    </span>
                    <CaretRight
                      size={12}
                      weight="bold"
                      className={`transition-transform ${overviewOpen ? "rotate-90" : ""}`}
                    />
                  </span>
                </button>

                {overviewOpen && numPages > 1 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 rounded-[12px] border border-hairline bg-floating p-2.5 shadow-sm">
                    {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          onSelectPage(p);
                          setOverviewOpen(false);
                        }}
                        className={`min-h-[36px] min-w-[36px] rounded-[8px] px-2 font-mono text-xs tabular-nums ${
                          p === selectedPage
                            ? "bg-[#EAE6DF] font-semibold text-signal dark:bg-[#2A2825]"
                            : "bg-chip text-ink-secondary"
                        }`}
                      >
                        {String(p).padStart(2, "0")}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Desktop Horizontal Proof Spread (Matches F2) */
          <div className="no-scrollbar flex max-w-full items-start gap-7 overflow-x-auto px-2 py-2">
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

      {/* Desktop Bottom-Left Zoom Controls (Matches F2 & F3; raised above dock on 768px tablet) */}
      <div className="fixed bottom-[104px] left-5 z-20 hidden flex-col items-start gap-0.5 md:flex lg:bottom-5 lg:left-7">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
            aria-label="Zoom out"
            className="inline-flex h-7 w-7 items-center justify-center text-sm text-ink-secondary hover:text-ink"
          >
            –
          </button>
          <span className="min-w-[38px] text-center font-mono text-[12px] tabular-nums text-ink">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
            aria-label="Zoom in"
            className="inline-flex h-7 w-7 items-center justify-center text-sm text-ink-secondary hover:text-ink"
          >
            +
          </button>
        </div>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="pl-1 text-[11px] text-ink-secondary hover:text-ink"
        >
          Fit to canvas
        </button>
      </div>
    </div>
  );
}
