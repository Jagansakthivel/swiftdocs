import { useState, useEffect, useRef } from "react";
import mammoth from "mammoth";
import html2pdf from "html2pdf.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.js?url";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  SegmentedTabs,
  StudioPrimaryButton,
  MetricReadout,
} from "../studio/StudioControls";
import DocumentCanvas from "../DocumentCanvas";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const MARGIN_OPTIONS = [
  { value: "10", label: "Compact (10 mm)" },
  { value: "15", label: "Standard (15 mm)" },
  { value: "25", label: "Wide (25 mm)" },
];

const ORIENTATION_OPTIONS = [
  { value: "portrait", label: "Portrait (A4)" },
  { value: "landscape", label: "Landscape (A4)" },
];

export default function DocxToPdfStudio({ onCloseMobileSheet }) {
  const {
    activeDocument,
    output,
    setOutput,
    processing,
    setProcessing,
    chainFilesToTool,
    ingestFiles,
    resetSession,
  } = useDocumentSession();

  const [direction, setDirection] = useState(() =>
    activeDocument?.ext === "pdf" ? "pdf-to-docx" : "docx-to-pdf"
  );
  const [htmlContent, setHtmlContent] = useState("");
  const [extractedPages, setExtractedPages] = useState([]);
  const [outputName, setOutputName] = useState("");
  const [margin, setMargin] = useState("15");
  const [orientation, setOrientation] = useState("portrait");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef(null);
  const previewRef = useRef(null);

  const file = activeDocument?.file || null;
  const isCompatibleFile =
    (direction === "docx-to-pdf" && activeDocument?.ext === "docx") ||
    (direction === "pdf-to-docx" && activeDocument?.ext === "pdf");

  // Auto-sync direction when a new document is dropped/loaded
  useEffect(() => {
    if (activeDocument?.ext === "docx") setDirection("docx-to-pdf");
    else if (activeDocument?.ext === "pdf") setDirection("pdf-to-docx");
  }, [activeDocument?.id, activeDocument?.ext]);

  // Parse active file when compatible
  useEffect(() => {
    if (!file || !isCompatibleFile) {
      setHtmlContent("");
      setExtractedPages([]);
      return;
    }

    let cancelled = false;
    setError("");
    setOutput(null);

    if (direction === "docx-to-pdf") {
      setOutputName(file.name.replace(/\.docx$/i, ".pdf"));
      setProcessing({
        active: true,
        progress: 1,
        total: 2,
        label: "Reading Word document...",
      });
      file
        .arrayBuffer()
        .then((buf) => mammoth.convertToHtml({ arrayBuffer: buf }))
        .then((res) => {
          if (cancelled) return;
          setHtmlContent(
            res.value || "<p><em>(This document appears to be empty.)</em></p>"
          );
        })
        .catch(() => {
          if (!cancelled) {
            setError(
              "Could not read this .docx file. Make sure it is a valid Word (.docx) document."
            );
          }
        })
        .finally(() => {
          if (!cancelled) {
            setProcessing({ active: false, progress: 0, total: 0, label: "" });
          }
        });
    } else {
      setOutputName(file.name.replace(/\.pdf$/i, ".docx"));
      setProcessing({
        active: true,
        progress: 1,
        total: 2,
        label: "Extracting PDF text...",
      });

      let loadingTask = null;
      let pdf = null;

      (async () => {
        try {
          const buf = await file.arrayBuffer();
          loadingTask = pdfjsLib.getDocument({ data: buf });
          pdf = await loadingTask.promise;
          const pages = [];

          for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            let lastY = null;
            let pageText = "";
            for (const item of textContent.items) {
              const currentY = item.transform ? item.transform[5] : null;
              if (
                lastY !== null &&
                currentY !== null &&
                Math.abs(currentY - lastY) > 6
              ) {
                pageText += "\n";
              } else if (
                pageText &&
                !pageText.endsWith(" ") &&
                !pageText.endsWith("\n")
              ) {
                pageText += " ";
              }
              pageText += item.str;
              lastY = currentY;
            }
            pages.push({ pageNum, text: pageText.trim() });
          }

          if (cancelled) return;
          if (!pages.some((p) => p.text.length > 0)) {
            setError(
              "No selectable text found in this PDF (it may be a scanned image PDF)."
            );
          }
          setExtractedPages(pages);
        } catch {
          if (!cancelled) {
            setError(
              "Could not extract text from this PDF. Make sure it is not password-protected."
            );
          }
        } finally {
          try {
            await pdf?.destroy();
            await loadingTask?.destroy();
          } catch {
            // Ignore cleanup
          }
          if (!cancelled) {
            setProcessing({ active: false, progress: 0, total: 0, label: "" });
          }
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [file, direction, isCompatibleFile, setOutput, setProcessing]);

  const runConversion = async () => {
    if (!isCompatibleFile || processing.active) return;
    setError("");
    setConfirmReset(false);
    setOutput(null);

    if (direction === "docx-to-pdf") {
      if (!previewRef.current || !htmlContent) return;
      setProcessing({
        active: true,
        progress: 1,
        total: 2,
        label: "Rendering PDF...",
      });
      try {
        const cleanName = (outputName.trim() || "converted").replace(
          /\.pdf$/i,
          ""
        );
        const finalName = `${cleanName}.pdf`;
        const m = Number(margin) || 15;
        const opt = {
          margin: [m, m, m, m],
          filename: finalName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, logging: false },
          jsPDF: { unit: "mm", format: "a4", orientation },
        };
        const blob = await html2pdf()
          .set(opt)
          .from(previewRef.current)
          .outputPdf("blob");

        const generatedFile = new File([blob], finalName, {
          type: "application/pdf",
        });

        setOutput({
          blob,
          file: generatedFile,
          name: finalName,
          size: blob.size,
          pageCount: 1,
          mimeType: "application/pdf",
        });
      } catch (err) {
        setError(err?.message || "Failed to generate PDF from DOCX.");
      } finally {
        setProcessing({ active: false, progress: 0, total: 0, label: "" });
      }
    } else {
      if (extractedPages.length === 0) return;
      setProcessing({
        active: true,
        progress: 1,
        total: 2,
        label: "Building Word document...",
      });
      try {
        const cleanName = (outputName.trim() || "converted").replace(
          /\.docx$/i,
          ""
        );
        const finalName = `${cleanName}.docx`;

        const docChildren = [];
        extractedPages.forEach((page, idx) => {
          if (idx > 0) {
            docChildren.push(
              new Paragraph({ text: "", pageBreakBefore: true })
            );
          }
          docChildren.push(
            new Paragraph({
              text: `Page ${page.pageNum}`,
              heading: HeadingLevel.HEADING_3,
              spacing: { after: 120 },
            })
          );
          const paragraphs = page.text.split("\n");
          paragraphs.forEach((pText) => {
            if (!pText.trim()) return;
            docChildren.push(
              new Paragraph({
                children: [new TextRun({ text: pText.trim() })],
                spacing: { after: 100 },
              })
            );
          });
        });

        const doc = new Document({
          sections: [{ properties: {}, children: docChildren }],
        });
        const blob = await Packer.toBlob(doc);
        const generatedFile = new File([blob], finalName, {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });

        setOutput({
          blob,
          file: generatedFile,
          name: finalName,
          size: blob.size,
          pageCount: extractedPages.length,
          mimeType:
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
      } catch (err) {
        setError(err?.message || "Failed to generate DOCX.");
      } finally {
        setProcessing({ active: false, progress: 0, total: 0, label: "" });
      }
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

  const isPdfOutputReady = Boolean(
    output?.blob && output?.mimeType === "application/pdf"
  );
  const isDocxOutputReady = Boolean(
    output?.blob && output?.mimeType !== "application/pdf"
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={direction === "docx-to-pdf" ? ".docx" : ".pdf"}
        onChange={(e) => {
          if (e.target.files?.length) {
            ingestFiles(e.target.files, { autoRoute: false });
          }
          e.target.value = "";
        }}
        className="hidden"
      />

      {isPdfOutputReady ? (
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
          title={file?.name || "DOCX ↔ PDF"}
          subtitle={
            isCompatibleFile
              ? `${direction === "docx-to-pdf" ? "Word document" : "PDF document"} · ${formatBytes(file.size)}`
              : direction === "docx-to-pdf"
              ? "Select a .docx file to convert"
              : "Select a .pdf file to extract text"
          }
          hasInspector={true}
          zoom={zoom}
          onZoomChange={setZoom}
        >
          {!isCompatibleFile ? (
            <div className="w-full max-w-[380px] rounded-[2px] bg-[#FCFBF9] p-8 text-[#141413] shadow-paper ring-1 ring-black/[0.05]">
              <div className="border-b border-black/[0.08] pb-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
                {direction === "docx-to-pdf" ? "DOCX → PDF" : "PDF → DOCX"}
              </div>
              <h2 className="mt-5 text-[22px] font-semibold leading-tight tracking-tight">
                {direction === "docx-to-pdf"
                  ? "Select a Word (.docx) file."
                  : "Select a PDF file."}
              </h2>
              <p className="mt-2 text-[13px] text-[#5C5A55]">
                {direction === "docx-to-pdf"
                  ? "Renders document text and basic formatting into an A4 PDF."
                  : "Extracts selectable text into an editable Word document."}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 text-[13px] font-medium text-white hover:bg-[#2A2A28]"
              >
                {direction === "docx-to-pdf" ? "Browse DOCX" : "Browse PDF"}
              </button>
            </div>
          ) : direction === "docx-to-pdf" ? (
            <ProofCard indexLabel="01" selected={false}>
              <div
                style={{
                  width: `${Math.round(420 * zoom)}px`,
                  maxHeight: "62dvh",
                }}
                className="overflow-y-auto p-7"
              >
                <div
                  ref={previewRef}
                  className="docx-preview text-[12px] leading-relaxed text-[#141413]"
                  dangerouslySetInnerHTML={{ __html: htmlContent }}
                />
              </div>
            </ProofCard>
          ) : (
            <ProofCard
              indexLabel={`${extractedPages.length} pages extracted`}
              selected={false}
            >
              <div
                style={{
                  width: `${Math.round(420 * zoom)}px`,
                  maxHeight: "62dvh",
                }}
                className="space-y-4 overflow-y-auto p-7 text-[12px] leading-relaxed text-[#141413]"
              >
                {extractedPages.map((pg) => (
                  <div key={pg.pageNum} className="space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6B64]">
                      Page {String(pg.pageNum).padStart(2, "0")}
                    </div>
                    <p className="whitespace-pre-wrap text-[#141413]">
                      {pg.text || "(No selectable text on this page)"}
                    </p>
                  </div>
                ))}
              </div>
            </ProofCard>
          )}
        </WorkspaceCanvas>
      )}

      <StudioInspector
        title={output ? "Export ready" : "DOCX ↔ PDF"}
        headerAction={
          output && (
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
          output ? (
            <StudioPrimaryButton onClick={handleDownload}>
              {isPdfOutputReady ? "Download PDF" : "Download DOCX"}
            </StudioPrimaryButton>
          ) : (
            <StudioPrimaryButton
              onClick={runConversion}
              disabled={!isCompatibleFile || processing.active}
            >
              {processing.active ? "Converting..." : "Convert document"}
            </StudioPrimaryButton>
          )
        }
      >
        {!output ? (
          <>
            <StudioField label="Direction">
              <SegmentedTabs
                layoutId="docx-direction-pill"
                ariaLabel="Conversion direction"
                value={direction}
                onChange={setDirection}
                tabs={[
                  { value: "docx-to-pdf", label: "DOCX → PDF" },
                  { value: "pdf-to-docx", label: "PDF → DOCX" },
                ]}
              />
            </StudioField>

            <StudioField label="Output filename" htmlFor="docx-output-name">
              <StudioInput
                id="docx-output-name"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder={
                  direction === "docx-to-pdf"
                    ? "converted.pdf"
                    : "converted.docx"
                }
              />
            </StudioField>

            {direction === "docx-to-pdf" && (
              <>
                <StudioField label="Page margin" htmlFor="docx-margin-select">
                  <StudioSelect
                    id="docx-margin-select"
                    value={margin}
                    onChange={(e) => setMargin(e.target.value)}
                    options={MARGIN_OPTIONS}
                  />
                </StudioField>

                <StudioField
                  label="Orientation"
                  htmlFor="docx-orientation-select"
                >
                  <StudioSelect
                    id="docx-orientation-select"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value)}
                    options={ORIENTATION_OPTIONS}
                  />
                </StudioField>
              </>
            )}

            <div className="space-y-1">
              <div className="text-[11px] text-ink-secondary">Conversion</div>
              <div className="text-[12px] text-ink">
                Text / layout fidelity varies
              </div>
              <p className="text-[11px] leading-relaxed text-[#6E6B64] dark:text-[#8E8B84]">
                {direction === "docx-to-pdf"
                  ? "Complex Word tables, headers/footers, and embedded fonts may render differently from desktop Word."
                  : "Extracts plain text paragraphs only; original PDF layout, columns, and images are not preserved in DOCX."}
              </p>
            </div>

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

            {isPdfOutputReady && (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] text-ink-secondary">Continue in</div>
                <div className="flex flex-wrap items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() =>
                      chainFilesToTool([output.file], "pdf-compress")
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                  >
                    <span>Compress PDF</span>
                    <CaretRight size={11} weight="bold" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      chainFilesToTool([output.file], "pdf-protect")
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                  >
                    <span>Protect PDF</span>
                    <CaretRight size={11} weight="bold" />
                  </button>
                </div>
              </div>
            )}

            {isDocxOutputReady && (
              <p className="text-[11px] text-[#6E6B64] dark:text-[#8E8B84]">
                Word (.docx) export complete.
              </p>
            )}
          </>
        )}
      </StudioInspector>
    </>
  );
}
