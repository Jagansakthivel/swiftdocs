import { useState, useEffect, useRef, useCallback } from "react";
import { PDFDocument } from "pdf-lib";
import { CaretLeft, CaretRight, UploadSimple, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  SegmentedTabs,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

export default function SignPdfStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [pdfHandle, setPdfHandle] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [sigMode, setSigMode] = useState("type"); // 'draw' | 'type' | 'upload'
  const [typedName, setTypedName] = useState("A. Morgan");
  const [sigDataUrl, setSigDataUrl] = useState("");
  const [sigBox, setSigBox] = useState({ xPct: 14, yPct: 72, wPct: 36, hPct: 12 });
  const [outputName, setOutputName] = useState("signed.pdf");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const pageCanvasRef = useRef(null);
  const drawCanvasRef = useRef(null);
  const uploadInputRef = useRef(null);
  const stageRef = useRef(null);
  const isDrawingRef = useRef(false);
  const dragStateRef = useRef(null);

  const file = activeDocument?.ext === "pdf" ? activeDocument.file : null;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let handle = null;
    setError("");
    setOutput(null);

    loadPdfDocument(file)
      .then((h) => {
        if (cancelled) {
          h.destroy();
          return;
        }
        handle = h;
        setPdfHandle(h);
        setNumPages(h.numPages);
        setCurrentPage(1);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load PDF. If password-protected, unlock it first.");
        }
      });

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [file, setOutput]);

  useEffect(() => {
    if (!pdfHandle?.pdfDoc || !pageCanvasRef.current) return;
    let cancelled = false;
    const scale = Math.min(0.62 * zoom, (window.innerWidth - 64) / 595);
    renderPdfPageToCanvas(pdfHandle.pdfDoc, currentPage, pageCanvasRef.current, scale).catch(
      () => {}
    );
    return () => {
      cancelled = true;
      void cancelled;
    };
  }, [pdfHandle, currentPage, zoom]);

  // Generate transparent PNG signature when in Type mode
  const buildTypedSignatureUrl = useCallback((text) => {
    const clean = text.trim();
    if (!clean) return "";
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 160;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#141413";
    ctx.font = 'italic 54px "Newsreader", Georgia, serif';
    ctx.textBaseline = "middle";
    ctx.fillText(clean, 24, 84, 432);
    return c.toDataURL("image/png");
  }, []);

  useEffect(() => {
    if (sigMode === "type") {
      setSigDataUrl(buildTypedSignatureUrl(typedName));
    }
  }, [sigMode, typedName, buildTypedSignatureUrl]);

  // Draw pad handlers
  const startDraw = (e) => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d");
    ctx.strokeStyle = "#141413";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) / rect.width) * c.width,
      ((e.clientY - rect.top) / rect.height) * c.height
    );
    isDrawingRef.current = true;
  };

  const moveDraw = (e) => {
    if (!isDrawingRef.current || !drawCanvasRef.current) return;
    const c = drawCanvasRef.current;
    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d");
    ctx.lineTo(
      ((e.clientX - rect.left) / rect.width) * c.width,
      ((e.clientY - rect.top) / rect.height) * c.height
    );
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawingRef.current || !drawCanvasRef.current) return;
    isDrawingRef.current = false;
    setSigDataUrl(drawCanvasRef.current.toDataURL("image/png"));
  };

  const clearDraw = () => {
    const c = drawCanvasRef.current;
    if (c) {
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
    }
    setSigDataUrl("");
  };

  const handleUploadSig = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setSigDataUrl(reader.result);
    };
    reader.readAsDataURL(f);
    e.target.value = "";
  };

  // Drag / Resize overlay on stage
  const startOverlayDrag = (e, mode) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...sigBox },
    };
  };

  const moveOverlayDrag = (e) => {
    const st = dragStateRef.current;
    const stage = stageRef.current;
    if (!st || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - st.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - st.startY) / rect.height) * 100;

    if (st.mode === "move") {
      setSigBox({
        ...st.orig,
        xPct: Math.max(0, Math.min(100 - st.orig.wPct, st.orig.xPct + dxPct)),
        yPct: Math.max(0, Math.min(100 - st.orig.hPct, st.orig.yPct + dyPct)),
      });
    } else {
      setSigBox({
        ...st.orig,
        wPct: Math.max(15, Math.min(80, st.orig.wPct + dxPct)),
        hPct: Math.max(6, Math.min(40, st.orig.hPct + dyPct)),
      });
    }
  };

  const endOverlayDrag = () => {
    dragStateRef.current = null;
  };

  const saveSignedPdf = async () => {
    if (!file || !sigDataUrl || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Embedding signature...",
    });

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const base64 = sigDataUrl.includes(",") ? sigDataUrl.split(",")[1] : sigDataUrl;
      const binStr = atob(base64);
      const sigBytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        sigBytes[i] = binStr.charCodeAt(i);
      }
      const embeddedSig = await pdfDoc.embedPng(sigBytes);

      const page = pdfDoc.getPage(Math.min(currentPage - 1, pdfDoc.getPageCount() - 1));
      const { width: pageW, height: pageH } = page.getSize();

      const drawW = (sigBox.wPct / 100) * pageW;
      const drawH = (sigBox.hPct / 100) * pageH;
      const drawX = (sigBox.xPct / 100) * pageW;
      const drawY = pageH - (sigBox.yPct / 100) * pageH - drawH;

      page.drawImage(embeddedSig, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      });

      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "signed").replace(/\.pdf$/i, "");
      const finalName = `${cleanName}.pdf`;
      const generatedFile = new File([blob], finalName, { type: "application/pdf" });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount: pdfDoc.getPageCount(),
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(err?.message || "Failed to embed signature into PDF.");
    } finally {
      setProcessing({ active: false, progress: 0, total: 0, label: "" });
    }
  };

  const handleDownload = () => {
    if (!output?.url) return;
    const a = document.createElement("a");
    a.href = output.url;
    a.download = output.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleResetOutput = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setOutput(null);
    setConfirmReset(false);
  };

  const isExportReady = Boolean(output?.blob && output?.mimeType === "application/pdf");

  return (
    <>
      <input
        ref={uploadInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        onChange={handleUploadSig}
        className="hidden"
      />

      {isExportReady ? (
        <DocumentCanvas
          file={output.file}
          output={null}
          viewMode="pages"
          selectedPage={1}
          onSelectPage={() => {}}
          hasInspector={true}
          onCloseDocument={resetSession}
        />
      ) : (
        <WorkspaceCanvas
          title={file?.name || "Sign PDF"}
          subtitle={`Page ${currentPage} of ${numPages || "…"}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          <div className="flex flex-col items-center gap-4">
            <ProofCard indexLabel={String(currentPage).padStart(2, "0")}>
              <div
                ref={stageRef}
                onPointerMove={moveOverlayDrag}
                onPointerUp={endOverlayDrag}
                onPointerCancel={endOverlayDrag}
                className="relative select-none touch-none"
              >
                <canvas ref={pageCanvasRef} className="block rounded-[2px]" />

                {sigDataUrl && (
                  <div
                    onPointerDown={(e) => startOverlayDrag(e, "move")}
                    style={{
                      left: `${sigBox.xPct}%`,
                      top: `${sigBox.yPct}%`,
                      width: `${sigBox.wPct}%`,
                      height: `${sigBox.hPct}%`,
                    }}
                    className="absolute z-20 cursor-move border border-[#D93829] bg-white/40 p-1"
                  >
                    <img
                      src={sigDataUrl}
                      alt="Signature placement preview"
                      className="h-full w-full object-contain pointer-events-none"
                    />
                    {/* 4 Corner Resize Handles */}
                    <span className="absolute -left-1 -top-1 h-2 w-2 border border-[#D93829] bg-white" />
                    <span className="absolute -right-1 -top-1 h-2 w-2 border border-[#D93829] bg-white" />
                    <span className="absolute -left-1 -bottom-1 h-2 w-2 border border-[#D93829] bg-white" />
                    <button
                      type="button"
                      aria-label="Resize signature"
                      onPointerDown={(e) => startOverlayDrag(e, "resize")}
                      className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize border border-[#D93829] bg-white"
                    />
                  </div>
                )}
              </div>
            </ProofCard>

            {numPages > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretLeft size={15} weight="bold" />
                </button>
                <span className="font-mono text-[12px] tabular-nums text-ink-secondary">
                  {String(currentPage).padStart(2, "0")} /{" "}
                  {String(numPages).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= numPages}
                  onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                  aria-label="Next page"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary disabled:opacity-30"
                >
                  <CaretRight size={15} weight="bold" />
                </button>
              </div>
            )}
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={isExportReady ? "Export ready" : "Sign PDF"}
        headerAction={
          isExportReady && (
            <button
              type="button"
              onClick={handleResetOutput}
              className="text-[12px] font-medium text-ink-secondary hover:text-ink"
            >
              {confirmReset ? "Confirm?" : "Reset"}
            </button>
          )
        }
        onCloseMobile={onCloseMobileSheet}
        processing={processing}
        footer={
          isExportReady ? (
            <StudioPrimaryButton onClick={handleDownload}>
              Download PDF
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={saveSignedPdf}
              disabled={!file || !sigDataUrl || processing.active}
            >
              {processing.active ? "Signing..." : "Save signed PDF"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <StudioField label="Signature">
              <SegmentedTabs
                layoutId="sign-mode-pill"
                ariaLabel="Signature method"
                value={sigMode}
                onChange={setSigMode}
                tabs={[
                  { value: "draw", label: "Draw" },
                  { value: "type", label: "Type" },
                  { value: "upload", label: "Upload" },
                ]}
              />
            </StudioField>

            {sigMode === "type" && (
              <StudioField label="Signature preview" htmlFor="sign-typed-input">
                <StudioInput
                  id="sign-typed-input"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder="Type your name"
                  className="font-serif text-[18px] italic"
                />
              </StudioField>
            )}

            {sigMode === "draw" && (
              <StudioField label="Draw signature">
                <div className="space-y-1.5">
                  <canvas
                    ref={drawCanvasRef}
                    width={270}
                    height={96}
                    onPointerDown={startDraw}
                    onPointerMove={moveDraw}
                    onPointerUp={endDraw}
                    onPointerLeave={endDraw}
                    className="w-full touch-none rounded-[12px] border border-black/[0.08] bg-[#FCFBF9]"
                  />
                  <button
                    type="button"
                    onClick={clearDraw}
                    className="text-[11px] font-medium text-ink-secondary hover:text-ink"
                  >
                    Clear pad
                  </button>
                </div>
              </StudioField>
            )}

            {sigMode === "upload" && (
              <StudioField label="Signature image">
                <StudioPrimaryButton
                  variant="secondary"
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <UploadSimple size={14} weight="bold" />
                  <span>Upload signature PNG</span>
                </StudioPrimaryButton>
              </StudioField>
            )}

            {/* Accessible Non-Drag Placement Controls */}
            <StudioField label="Placement">
              <div className="space-y-2">
                <div className="font-mono text-[11px] tabular-nums text-ink-secondary">
                  Page {currentPage} · {Math.round(sigBox.wPct)}% ×{" "}
                  {Math.round(sigBox.hPct)}%
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    aria-label="Move signature left"
                    onClick={() =>
                      setSigBox((b) => ({ ...b, xPct: Math.max(0, b.xPct - 4) }))
                    }
                    className="min-h-[34px] rounded-[8px] bg-chip text-xs text-ink"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label="Move signature up"
                    onClick={() =>
                      setSigBox((b) => ({ ...b, yPct: Math.max(0, b.yPct - 4) }))
                    }
                    className="min-h-[34px] rounded-[8px] bg-chip text-xs text-ink"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label="Move signature down"
                    onClick={() =>
                      setSigBox((b) => ({
                        ...b,
                        yPct: Math.min(100 - b.hPct, b.yPct + 4),
                      }))
                    }
                    className="min-h-[34px] rounded-[8px] bg-chip text-xs text-ink"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label="Move signature right"
                    onClick={() =>
                      setSigBox((b) => ({
                        ...b,
                        xPct: Math.min(100 - b.wPct, b.xPct + 4),
                      }))
                    }
                    className="min-h-[34px] rounded-[8px] bg-chip text-xs text-ink"
                  >
                    →
                  </button>
                </div>
              </div>
            </StudioField>

            <StudioField label="Output filename" htmlFor="sign-output-name">
              <StudioInput
                id="sign-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="signed.pdf"
              />
            </StudioField>

            <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
              Visual signature only — not a cryptographic digital signature.
            </p>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[12px] border border-[#D93829]/30 bg-[#D93829]/5 p-3 text-xs text-ink"
              >
                <WarningCircle
                  size={16}
                  weight="fill"
                  className="mt-0.5 shrink-0 text-[#D93829]"
                />
                <span>{error}</span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <MetricReadout
                label="Output size"
                value={formatBytes(output.size)}
              />
              <MetricReadout label="Pages" value={String(output.pageCount)} />
            </div>

            <div className="text-[11px] text-[#2E8540] dark:text-[#34C759]">
              {output.name} · Ready to save
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() => chainFilesToTool([output.file], "pdf-protect")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Protect PDF</span>
                  <CaretRight size={11} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => chainFilesToTool([output.file], "pdf-flatten")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Flatten</span>
                  <CaretRight size={11} weight="bold" />
                </button>
              </div>
            </div>
          </>
        )}
      </StudioInspector>
    </>
  );
}
