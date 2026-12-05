import { useEffect, useRef, useState } from "react";
import { loadPdfDocument, renderPdfPageToCanvas } from "../utils/pdfRenderer";

export default function SplitLoupe({
  originalFile,
  compressedBlob,
  pageNumber = 1,
}) {
  const [splitPercent, setSplitPercent] = useState(50);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isRendering, setIsRendering] = useState(true);
  const [renderError, setRenderError] = useState("");

  const containerRef = useRef(null);
  const originalCanvasRef = useRef(null);
  const compressedCanvasRef = useRef(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!originalFile || !compressedBlob) return;

    let cancelled = false;
    let origHandle = null;
    let compHandle = null;

    async function renderBoth() {
      setIsRendering(true);
      setRenderError("");
      try {
        [origHandle, compHandle] = await Promise.all([
          loadPdfDocument(originalFile),
          loadPdfDocument(compressedBlob),
        ]);
        if (cancelled) return;

        const targetPage = Math.min(
          Math.max(1, pageNumber),
          origHandle.numPages,
          compHandle.numPages
        );

        // Compute scale to fit comfortably within studio canvas
        const page = await origHandle.pdfDoc.getPage(targetPage);
        const baseViewport = page.getViewport({ scale: 1 });
        const maxWidth = Math.min(540, window.innerWidth - 64);
        const maxHeight = Math.min(620, window.innerHeight - 280);
        const fitScale = Math.min(
          maxWidth / baseViewport.width,
          maxHeight / baseViewport.height,
          1.4
        );

        const [origDim] = await Promise.all([
          renderPdfPageToCanvas(
            origHandle.pdfDoc,
            targetPage,
            originalCanvasRef.current,
            fitScale
          ),
          renderPdfPageToCanvas(
            compHandle.pdfDoc,
            targetPage,
            compressedCanvasRef.current,
            fitScale
          ),
        ]);

        if (!cancelled && origDim) {
          setDimensions({
            width: Math.floor(origDim.width),
            height: Math.floor(origDim.height),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(err?.message || "Unable to render comparison.");
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    }

    renderBoth();

    return () => {
      cancelled = true;
      origHandle?.destroy();
      compHandle?.destroy();
    };
  }, [originalFile, compressedBlob, pageNumber]);

  const updateFromClientX = (clientX) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(0, Math.min(100, Math.round(pct))));
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitPercent((p) => Math.max(0, p - 2));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitPercent((p) => Math.min(100, p + 2));
    } else if (e.key === "Home") {
      e.preventDefault();
      setSplitPercent(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setSplitPercent(100);
    }
  };

  if (renderError) {
    return (
      <div className="rounded-btn border border-signal/30 bg-floating px-4 py-3 text-xs text-ink">
        {renderError}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      {/* Labels positioned 12px above the document, outside page boundary */}
      <div
        className="mb-[12px] flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-ink-secondary"
        style={{ width: dimensions.width ? `${dimensions.width}px` : "100%" }}
      >
        <span>Original</span>
        <span className="font-mono tabular-nums text-ink-attribution">
          Page {String(pageNumber).padStart(2, "0")} · {splitPercent}%
        </span>
        <span>Compressed</span>
      </div>

      {/* Comparison Stage */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative select-none overflow-hidden rounded-[4px] bg-paper shadow-paper ring-1 ring-black/[0.08] touch-none"
        style={{
          width: dimensions.width ? `${dimensions.width}px` : "auto",
          height: dimensions.height ? `${dimensions.height}px` : "auto",
        }}
      >
        {/* Base Layer: Compressed */}
        <canvas ref={compressedCanvasRef} className="block" />

        {/* Clipped Overlay: Original */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
          }}
        >
          <canvas ref={originalCanvasRef} className="block" />
        </div>

        {/* Red Vertical Comparison Divider & Accessible Slider Handle */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Original versus compressed comparison divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={splitPercent}
          onKeyDown={handleKeyDown}
          style={{ left: `${splitPercent}%` }}
          className="absolute inset-y-0 z-20 -ml-[1px] w-[2px] cursor-ew-resize bg-signal focus-visible:outline-none"
        >
          <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-signal text-white shadow-floating">
            <span className="font-mono text-[10px] font-bold">↔</span>
          </div>
        </div>

        {isRendering && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-paper/80 text-xs font-medium text-[#5C5A55]">
            Rendering comparison...
          </div>
        )}
      </div>
    </div>
  );
}
