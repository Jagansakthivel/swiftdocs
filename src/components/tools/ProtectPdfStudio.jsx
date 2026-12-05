import { useState, useEffect, useRef } from "react";
import { PDFDocument } from "pdf-lib";
import { encryptPDF } from "@pdfsmaller/pdf-encrypt-lite";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  PasswordInput,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { loadPdfDocument, renderPdfPageToCanvas } from "../../utils/pdfRenderer";
import { formatBytes } from "../../utils/formatBytes";

export default function ProtectPdfStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
  } = useDocumentSession();

  const [rawBytes, setRawBytes] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [outputName, setOutputName] = useState("protected.pdf");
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
    setPassword("");
    setConfirmPassword("");

    (async () => {
      try {
        const buffer = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(buffer);
        if (cancelled) return;
        setRawBytes(new Uint8Array(buffer));
        setPageCount(pdfDoc.getPageCount());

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
            0.48 * zoom
          );
        }
      } catch {
        if (!cancelled) {
          setError(
            "Could not load this PDF. Make sure it is not already password-protected."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [file, zoom, setOutput]);

  const runProtect = async () => {
    if (!rawBytes || !file || processing.active) return;
    if (!password.trim()) {
      setError("Please enter a password to lock this PDF.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setError("");
    setConfirmReset(false);
    setOutput(null);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Encrypting PDF...",
    });

    try {
      const encryptedBytes = await encryptPDF(rawBytes, password, password);
      const blob = new Blob([encryptedBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "protected").replace(
        /\.pdf$/i,
        ""
      );
      const finalName = `${cleanName}.pdf`;
      const generatedFile = new File([blob], finalName, {
        type: "application/pdf",
      });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount,
        mimeType: "application/pdf",
      });
    } catch (err) {
      setError(err?.message || "Failed to encrypt this PDF.");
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

  return (
    <>
      <WorkspaceCanvas
        title={file?.name || "Protect PDF"}
        subtitle={`${pageCount || "…"} ${pageCount === 1 ? "page" : "pages"} · ${formatBytes(file?.size || 0)}`}
        hasInspector={true}
        zoom={zoom}
        onZoomChange={setZoom}
      >
        <ProofCard indexLabel="01" selected={isExportReady}>
          <canvas ref={canvasRef} className="block rounded-[2px]" />
        </ProofCard>
      </WorkspaceCanvas>

      <StudioInspector
        title={isExportReady ? "Export ready" : "Protect PDF"}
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
              onClick={runProtect}
              disabled={!rawBytes || processing.active}
            >
              {processing.active ? "Encrypting..." : "Protect PDF"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <StudioField label="Password" htmlFor="protect-password">
              <PasswordInput
                id="protect-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </StudioField>

            <StudioField
              label="Confirm password"
              htmlFor="protect-confirm-password"
            >
              <PasswordInput
                id="protect-confirm-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
              />
            </StudioField>

            <StudioField label="Output filename" htmlFor="protect-output-name">
              <StudioInput
                id="protect-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="protected.pdf"
              />
            </StudioField>

            <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
              Passwords are used only in browser memory and never stored or
              transmitted.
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
              {output.name} · Password required to open
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Verify in</div>
              <button
                type="button"
                onClick={() => chainFilesToTool([output.file], "pdf-unlock")}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
              >
                <span>Test in Unlock PDF</span>
                <CaretRight size={11} weight="bold" />
              </button>
            </div>
          </>
        )}
      </StudioInspector>
    </>
  );
}
