import { useState, useEffect } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.js?url";
import { PDFDocument } from "pdf-lib";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import {
  StudioField,
  StudioInput,
  PasswordInput,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function UnlockPdfStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    resetSession,
  } = useDocumentSession();

  const [rawBytes, setRawBytes] = useState(null);
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [password, setPassword] = useState("");
  const [outputName, setOutputName] = useState("unlocked.pdf");
  const [usedRasterFallback, setUsedRasterFallback] = useState(false);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const file = activeDocument?.ext === "pdf" ? activeDocument.file : null;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setError("");
    setOutput(null);
    setPassword("");
    setUsedRasterFallback(false);

    (async () => {
      try {
        const buffer = await file.arrayBuffer();
        if (cancelled) return;
        setRawBytes(buffer);
        const loadingTask = pdfjsLib.getDocument({ data: buffer.slice(0) });
        const doc = await loadingTask.promise;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        setPageCount(doc.numPages);
        setIsEncrypted(false);
        await doc.destroy();
      } catch (err) {
        if (cancelled) return;
        if (err?.name === "PasswordException") {
          setIsEncrypted(true);
        } else {
          setError("Could not read this PDF. The file may be damaged.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, setOutput]);

  const runUnlock = async () => {
    if (!rawBytes || !file || processing.active) return;
    if (isEncrypted && !password) {
      setError("Please enter the document password.");
      return;
    }

    setError("");
    setConfirmReset(false);
    setOutput(null);
    setUsedRasterFallback(false);
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Verifying password...",
    });

    try {
      const loadingTask = pdfjsLib.getDocument({
        data: rawBytes.slice(0),
        password: password || undefined,
      });
      const verifiedDoc = await loadingTask.promise;
      const totalPages = verifiedDoc.numPages;

      let outputBytes;
      if (!isEncrypted) {
        const pdfLibDoc = await PDFDocument.load(rawBytes.slice(0), {
          ignoreEncryption: true,
        });
        outputBytes = await pdfLibDoc.save();
      } else {
        // Reconstruct genuinely unencrypted pages from pdf.js verified document
        setUsedRasterFallback(true);
        const rebuiltPdf = await PDFDocument.create();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        for (let p = 1; p <= totalPages; p++) {
          const page = await verifiedDoc.getPage(p);
          const viewport = page.getViewport({ scale: 2.0 });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          const jpgBlob = await new Promise((res) =>
            canvas.toBlob(res, "image/jpeg", 0.92)
          );
          const jpgImg = await rebuiltPdf.embedJpg(await jpgBlob.arrayBuffer());
          const origVp = page.getViewport({ scale: 1.0 });
          const newPage = rebuiltPdf.addPage([origVp.width, origVp.height]);
          newPage.drawImage(jpgImg, {
            x: 0,
            y: 0,
            width: origVp.width,
            height: origVp.height,
          });
        }
        outputBytes = await rebuiltPdf.save();
      }

      await verifiedDoc.destroy();

      const blob = new Blob([outputBytes], { type: "application/pdf" });
      const cleanName = (outputName.trim() || "unlocked").replace(/\.pdf$/i, "");
      const finalName = `${cleanName}.pdf`;
      const generatedFile = new File([blob], finalName, {
        type: "application/pdf",
      });

      setOutput({
        blob,
        file: generatedFile,
        name: finalName,
        size: blob.size,
        pageCount: totalPages,
        mimeType: "application/pdf",
      });
    } catch (err) {
      if (err?.name === "PasswordException") {
        setError("Incorrect password. Please check and try again.");
      } else {
        setError(err?.message || "Failed to unlock PDF.");
      }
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
          title={file?.name || "Unlock PDF"}
          subtitle={
            isEncrypted
              ? `Encrypted document · ${formatBytes(file?.size || 0)}`
              : `${pageCount || "…"} pages · ${formatBytes(file?.size || 0)}`
          }
          hasInspector={true}
        >
          {/* Centered Locked Document Card (Matches T12) */}
          <div className="flex w-full max-w-[300px] aspect-[210/297] flex-col justify-between rounded-[2px] bg-[#FCFBF9] p-7 text-[#141413] shadow-paper ring-1 ring-black/[0.06]">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
              PDF / {isEncrypted ? "PROTECTED" : "READY"}
            </div>
            <div className="my-auto">
              <h2 className="text-[22px] font-semibold tracking-tight text-[#141413]">
                {isEncrypted ? "Locked document" : "No password required"}
              </h2>
              <p className="mt-2 text-[12px] text-[#5C5A55]">
                {isEncrypted
                  ? "Enter the password to preview and unlock."
                  : "This PDF has no open password; you can still strip restrictions."}
              </p>
            </div>
            <div className="font-mono text-[10px] text-[#6E6B64]">
              {formatBytes(file?.size || 0)}
            </div>
          </div>
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={isExportReady ? "Export ready" : "Unlock PDF"}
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
              onClick={runUnlock}
              disabled={!file || processing.active}
            >
              {processing.active ? "Unlocking..." : "Unlock document"}
            </StudioPrimaryButton>
          )
        }
      >
        {!isExportReady ? (
          <>
            <StudioField label="Document password" htmlFor="unlock-password">
              <PasswordInput
                id="unlock-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </StudioField>

            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">Permission</div>
              <div className="text-[12px] text-ink">
                Use only authorized files
              </div>
            </div>

            <StudioField label="Output filename" htmlFor="unlock-output-name">
              <StudioInput
                id="unlock-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="unlocked.pdf"
              />
            </StudioField>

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
              {output.name} · Unlocked and ready
            </div>

            {usedRasterFallback && (
              <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
                Encrypted PDF was reconstructed as 2× raster pages; selectable
                text, links, and forms are flattened in the unlocked copy.
              </p>
            )}

            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-ink-secondary">Continue in</div>
              <div className="flex items-center gap-[8px]">
                <button
                  type="button"
                  onClick={() => chainFilesToTool([output.file], "pdf-split")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Split</span>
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
