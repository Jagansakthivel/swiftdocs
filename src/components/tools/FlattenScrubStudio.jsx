import { useState, useEffect, useRef } from "react";
import { PDFDocument } from "pdf-lib";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

export default function FlattenScrubStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [numPages, setNumPages] = useState(0);
  const [detectedMeta, setDetectedMeta] = useState([]);
  const [fieldCount, setFieldCount] = useState(0);
  const [flattenForms, setFlattenForms] = useState(true);
  const [removeMetadata, setRemoveMetadata] = useState(true);
  const [outputName, setOutputName] = useState("cleaned.pdf");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const canvasRef = useRef(null);
  const file = activeDocument?.ext === "pdf" ? activeDocument.file : null;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let handle = null;
    setError("");
    setOutput(null);

    (async () => {
      try {
        const buf = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(buf);
        if (cancelled) return;

        setNumPages(pdfDoc.getPageCount());
        let fields = 0;
        try {
          fields = pdfDoc.getForm().getFields().length;
        } catch {
          fields = 0;
        }
        setFieldCount(fields);

        const found = [];
        if (pdfDoc.getTitle()) found.push("Title");
        if (pdfDoc.getAuthor()) found.push("Author");
        if (pdfDoc.getSubject()) found.push("Subject");
        if (pdfDoc.getCreator()) found.push("Creator");
        if (pdfDoc.getProducer()) found.push("Producer");
        setDetectedMeta(found);

        handle = await loadPdfDocument(file);
        if (cancelled) {
          handle.destroy();
          return;
        }
        if (canvasRef.current) {
          await renderPdfPageToCanvas(
            handle.pdfDoc,
            1,
            canvasRef.current,
            0.46 * zoom
          );
        }
      } catch {
        if (!cancelled) {
          setError("Could not inspect PDF. If encrypted, unlock it first.");
        }
      }
    })();

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [file, zoom, setOutput]);

  const applyCleanup = async () => {
    if (!file || (!flattenForms && !removeMetadata) || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Cleaning PDF...",
    });

    try {
      const buf = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(buf);

      if (flattenForms) {
        try {
          pdfDoc.getForm().flatten();
        } catch {
          // No interactive form to flatten
        }
      }

      if (removeMetadata) {
        pdfDoc.setTitle("");
        pdfDoc.setAuthor("");
        pdfDoc.setSubject("");
        pdfDoc.setKeywords([]);
        pdfDoc.setCreator("");
        pdfDoc.setProducer("");
      }

      const outBytes = await pdfDoc.save();
      const blob = new Blob([outBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "cleaned").replace(/\.pdf$/i, "");
      const finalName = `${cleanName}.pdf`;
      const generatedFile = new File([blob], finalName, {
        type: "application/pdf",
      });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount: pdfDoc.getPageCount(),
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(err?.message || "Failed to flatten and scrub PDF.");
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

  const isExportReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );

  const metaSummary =
    detectedMeta.length > 0 ? detectedMeta.join(" · ") : "None detected";

  return (
    <>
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
          title={file?.name || "Flatten & Scrub"}
          subtitle={`${numPages || "…"} ${numPages === 1 ? "page" : "pages"} · ${formatBytes(file?.size || 0)}`}
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          <div className="flex flex-wrap items-center justify-center gap-7 px-2 py-2">
            <ProofCard indexLabel="01">
              <canvas ref={canvasRef} className="block rounded-[2px]" />
            </ProofCard>

            {/* Real Detected Inspection Summary Card */}
            <div className="w-full max-w-[340px] rounded-[16px] border border-hairline bg-floating p-5 shadow-paper">
              <h3 className="text-[15px] font-semibold text-ink">
                Inspection summary
              </h3>
              <div className="mt-4 space-y-3">
                <div>
                  <div className="text-[11px] text-ink-secondary">
                    Detected metadata
                  </div>
                  <div className="mt-0.5 text-[13px] font-medium text-ink">
                    {metaSummary}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-ink-secondary">
                    Interactive fields
                  </div>
                  <div className="mt-0.5 font-mono text-[13px] tabular-nums text-ink">
                    {fieldCount} {fieldCount === 1 ? "form field" : "form fields"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={isExportReady ? "Export ready" : "Flatten & Scrub"}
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
              onClick={applyCleanup}
              disabled={
                !file || (!flattenForms && !removeMetadata) || processing.active
              }
            >
              {processing.active ? "Cleaning..." : "Apply cleanup"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <div className="flex items-center justify-between py-1">
              <span className="text-[13px] font-medium text-ink">
                Flatten form fields
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={flattenForms}
                aria-label="Flatten form fields"
                onClick={() => setFlattenForms((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  flattenForms
                    ? "bg-[#141413] dark:bg-white"
                    : "bg-black/15 dark:bg-[#363430]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform dark:bg-[#141413] ${
                    flattenForms ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-[13px] font-medium text-ink">
                Remove metadata
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={removeMetadata}
                aria-label="Remove metadata"
                onClick={() => setRemoveMetadata((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  removeMetadata
                    ? "bg-[#141413] dark:bg-white"
                    : "bg-black/15 dark:bg-[#363430]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform dark:bg-[#141413] ${
                    removeMetadata ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">
                Detected metadata
              </div>
              <div className="text-[12px] text-ink">{metaSummary}</div>
            </div>

            <StudioField label="Output filename" htmlFor="flatten-output-name">
              <StudioInput
                id="flatten-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="cleaned.pdf"
              />
            </StudioField>

            <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
              Changes are irreversible in the exported copy; your original file
              stays untouched.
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
                  onClick={() =>
                    chainFilesToTool([output.file], "pdf-compress")
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Compress</span>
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
