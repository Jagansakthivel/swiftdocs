import { useState, useEffect, createContext } from "react";
import { ArrowLeft, FileText, X } from "@phosphor-icons/react";
import {
  DocumentSessionProvider,
  useDocumentSession,
} from "./context/DocumentSessionContext";
import StudioHeader from "./components/StudioHeader";
import EmptyStudio from "./components/EmptyStudio";
import DocumentCanvas from "./components/DocumentCanvas";
import CompressionInspector from "./components/CompressionInspector";
import ImagesToPdfStudio from "./components/tools/ImagesToPdfStudio";
import MergePdfStudio from "./components/tools/MergePdfStudio";
import SplitPdfStudio from "./components/tools/SplitPdfStudio";
import ReorderPdfStudio from "./components/tools/ReorderPdfStudio";
import DocxToPdfStudio from "./components/tools/DocxToPdfStudio";
import PdfToImagesStudio from "./components/tools/PdfToImagesStudio";
import PhotoCompressorStudio from "./components/tools/PhotoCompressorStudio";
import ResizeConvertStudio from "./components/tools/ResizeConvertStudio";
import BatchRenamerStudio from "./components/tools/BatchRenamerStudio";
import SignPdfStudio from "./components/tools/SignPdfStudio";
import FlattenScrubStudio from "./components/tools/FlattenScrubStudio";
import UnlockPdfStudio from "./components/tools/UnlockPdfStudio";
import ProtectPdfStudio from "./components/tools/ProtectPdfStudio";
import WatermarkPdfStudio from "./components/tools/WatermarkPdfStudio";
import FloatingDock from "./components/FloatingDock";
import ToolDrawer from "./components/ToolDrawer";
import CommandPalette from "./components/CommandPalette";
import { TOOLS } from "./data/tools";
import { createSamplePdfFile } from "./utils/samplePdf";
import { formatBytes } from "./utils/formatBytes";

export const StagedFilesContext = createContext({
  stagedFiles: [],
  clearStagedFiles: () => {},
});

function StudioWorkspace() {
  const {
    documents,
    activeDocument,
    stagedFiles,
    pageMetadata,
    setPageMetadata,
    activeToolId,
    setActiveToolId,
    output,
    setOutput,
    processing,
    setProcessing,
    error,
    notice,
    ingestFiles,
    chainOutputToTool,
    resetSession,
  } = useDocumentSession();

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("swiftdocs-theme");
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [isDraggingGlobal, setIsDraggingGlobal] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [selectedPage, setSelectedPage] = useState(1);
  const [viewMode, setViewMode] = useState("pages"); // "pages" | "loupe"
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Reset selected page & loupe mode when active document changes
  useEffect(() => {
    setSelectedPage(1);
    setViewMode("pages");
  }, [activeDocument?.id]);

  // Sync theme class & persistence
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("swiftdocs-theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("swiftdocs-theme", "light");
    }
  }, [darkMode]);

  // Global Ctrl/Cmd+K command palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Global Ctrl/Cmd+V file paste
  useEffect(() => {
    const onPaste = (e) => {
      const target = e.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        e.preventDefault();
        ingestFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [ingestFiles]);

  // Global drag-and-drop
  useEffect(() => {
    let dragDepth = 0;
    const onDragEnter = (e) => {
      e.preventDefault();
      dragDepth += 1;
      setIsDraggingGlobal(true);
    };
    const onDragOver = (e) => {
      e.preventDefault();
    };
    const onDragLeave = (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) setIsDraggingGlobal(false);
    };
    const onDrop = (e) => {
      e.preventDefault();
      dragDepth = 0;
      setIsDraggingGlobal(false);
      if (e.dataTransfer?.files?.length) {
        ingestFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [ingestFiles]);

  const handleTrySample = async () => {
    const sample = await createSamplePdfFile();
    ingestFiles([sample]);
  };

  const selectedTool = TOOLS.find((t) => t.id === activeToolId) || null;
  const ActiveToolComponent = selectedTool?.component || null;

  const isPdfActive = activeDocument?.ext === "pdf";
  const isCompressStudioMode =
    activeToolId === "pdf-compress" && isPdfActive;
  const isImagesToPdfMode = activeToolId === "images-to-pdf";
  const isMergeMode = activeToolId === "pdf-merge";
  const isSplitMode = activeToolId === "pdf-split" && isPdfActive;
  const isReorderMode = activeToolId === "pdf-reorder" && isPdfActive;
  const isDocxMode = activeToolId === "docx-to-pdf";
  const isPdfToImagesMode = activeToolId === "pdf-to-images" && isPdfActive;
  const isPhotoCompressMode = activeToolId === "photo-compress";
  const isPhotoConvertMode = activeToolId === "photo-convert";
  const isBatchRenameMode = activeToolId === "pdf-rename";
  const isSignMode = activeToolId === "pdf-sign" && isPdfActive;
  const isFlattenMode = activeToolId === "pdf-flatten" && isPdfActive;
  const isUnlockMode = activeToolId === "pdf-unlock" && isPdfActive;
  const isProtectMode = activeToolId === "pdf-protect" && isPdfActive;
  const isWatermarkMode = activeToolId === "pdf-watermark" && isPdfActive;

  const isPdfToolEmptyMode =
    !isPdfActive &&
    [
      "pdf-compress",
      "pdf-split",
      "pdf-reorder",
      "pdf-to-images",
      "pdf-sign",
      "pdf-flatten",
      "pdf-unlock",
      "pdf-protect",
      "pdf-watermark",
    ].includes(activeToolId);

  const isMigratedStudioMode =
    isCompressStudioMode ||
    isImagesToPdfMode ||
    isMergeMode ||
    isSplitMode ||
    isReorderMode ||
    isDocxMode ||
    isPdfToImagesMode ||
    isPhotoCompressMode ||
    isPhotoConvertMode ||
    isBatchRenameMode ||
    isSignMode ||
    isFlattenMode ||
    isUnlockMode ||
    isProtectMode ||
    isWatermarkMode;

  const showPdfCanvas =
    isPdfActive && (!activeToolId || isCompressStudioMode);

  // Slide floating dock down when mobile contextual sheet is open
  const hideDockForMobileSheet =
    isMobile &&
    (isCompressStudioMode ||
      isSplitMode ||
      isReorderMode ||
      isPdfToImagesMode ||
      isSignMode ||
      isFlattenMode ||
      isUnlockMode ||
      isProtectMode ||
      isWatermarkMode ||
      (isImagesToPdfMode && stagedFiles.length > 0) ||
      (isMergeMode && stagedFiles.length > 0) ||
      (isDocxMode && stagedFiles.length > 0) ||
      (isPhotoCompressMode && stagedFiles.length > 0) ||
      (isPhotoConvertMode && stagedFiles.length > 0) ||
      (isBatchRenameMode && stagedFiles.length > 0));

  return (
    <StagedFilesContext.Provider
      value={{
        stagedFiles,
        clearStagedFiles: () => {},
      }}
    >
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-desk text-ink transition-colors duration-150">
        <StudioHeader
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onGoHome={() => resetSession()}
          onOpenCommandPalette={() => setIsPaletteOpen(true)}
        />

        {notice && (
          <div className="mx-auto mb-2 max-w-xl rounded-chip border border-hairline bg-floating px-3.5 py-2 text-xs text-ink-secondary shadow-sm">
            {notice}
          </div>
        )}

        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Empty Studio (F1 / M1) — also handles PDF-only studio tools when no PDF is loaded yet */}
          {((!selectedTool && !activeDocument) || isPdfToolEmptyMode) && (
            <EmptyStudio
              isDraggingGlobal={isDraggingGlobal}
              error={error}
              onFilesSelected={(files) =>
                ingestFiles(files, { autoRoute: !isPdfToolEmptyMode })
              }
            />
          )}

          {/* T05: Images to PDF Spatial Studio */}
          {isImagesToPdfMode && (
            <ImagesToPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T02: Merge PDF Spatial Studio */}
          {isMergeMode && (
            <MergePdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T03: Split & Extract Spatial Studio */}
          {isSplitMode && (
            <SplitPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T08: Reorder & Rotate Spatial Studio */}
          {isReorderMode && (
            <ReorderPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T04: DOCX <-> PDF Spatial Studio */}
          {isDocxMode && (
            <DocxToPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T07: PDF to Images Spatial Studio */}
          {isPdfToImagesMode && (
            <PdfToImagesStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T06: Photo Compressor Spatial Studio */}
          {isPhotoCompressMode && (
            <PhotoCompressorStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T09: Resize & Convert Spatial Studio */}
          {isPhotoConvertMode && (
            <ResizeConvertStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T15: Batch File Renamer Spatial Studio */}
          {isBatchRenameMode && (
            <BatchRenamerStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T10: Sign PDF Spatial Studio */}
          {isSignMode && (
            <SignPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T11: Flatten & Scrub Spatial Studio */}
          {isFlattenMode && (
            <FlattenScrubStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T12: Unlock PDF Spatial Studio */}
          {isUnlockMode && (
            <UnlockPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T13: Protect PDF Spatial Studio */}
          {isProtectMode && (
            <ProtectPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* T14: Watermark & Page Numbers Spatial Studio */}
          {isWatermarkMode && (
            <WatermarkPdfStudio
              onCloseMobileSheet={() => setActiveToolId(null)}
            />
          )}

          {/* Spatial Document Canvas (F2 / F3 / M2 / M3 / M4) */}
          {showPdfCanvas && (
            <>
              <DocumentCanvas
                file={activeDocument.file}
                output={output}
                viewMode={isCompressStudioMode ? viewMode : "pages"}
                selectedPage={selectedPage}
                onSelectPage={setSelectedPage}
                onPageCountLoaded={(count) =>
                  setPageMetadata((prev) =>
                    prev.pageCount === count ? prev : { ...prev, pageCount: count }
                  )
                }
                hasInspector={isCompressStudioMode}
                onCloseDocument={resetSession}
              />

              {isCompressStudioMode && (
                <CompressionInspector
                  file={activeDocument.file}
                  pageCount={pageMetadata.pageCount}
                  output={output}
                  setOutput={setOutput}
                  processing={processing}
                  setProcessing={setProcessing}
                  viewMode={viewMode}
                  setViewMode={setViewMode}
                  onChainToTool={(targetId) => chainOutputToTool(targetId)}
                  onCloseInspector={() => {
                    setViewMode("pages");
                    setActiveToolId(null);
                  }}
                />
              )}
            </>
          )}

          {/* Non-PDF loaded in neutral state */}
          {!selectedTool && activeDocument && !isPdfActive && (
            <div className="flex flex-1 flex-col items-center justify-center px-4 pb-24">
              <div className="w-full max-w-md rounded-inspector border border-hairline bg-floating p-6 shadow-floating">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-chip text-signal">
                      <FileText size={20} weight="regular" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-ink">
                        {activeDocument.name}
                      </h2>
                      <p className="font-mono text-xs tabular-nums text-ink-secondary">
                        {formatBytes(activeDocument.size)} · {documents.length} file
                        {documents.length > 1 ? "s" : ""} in session
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetSession}
                    aria-label="Close document"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-chip hover:text-ink"
                  >
                    <X size={16} />
                  </button>
                </div>
                <p className="mt-4 text-xs text-ink-secondary">
                  Select a compatible tool from the floating dock below or press{" "}
                  <kbd className="rounded bg-chip px-1.5 py-0.5 font-mono text-[10px]">
                    ⌘K
                  </kbd>
                  .
                </p>
              </div>
            </div>
          )}

          {/* Remaining Utilities (Batches 3-4) */}
          {selectedTool &&
            ActiveToolComponent &&
            !isMigratedStudioMode &&
            !isPdfToolEmptyMode && (
            <div className="flex-1 overflow-y-auto px-4 pb-28 pt-2 sm:px-6">
              <div className="mx-auto w-full max-w-5xl">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveToolId(null)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-chip border border-hairline bg-floating px-3 text-xs font-medium text-ink-secondary shadow-sm transition-colors hover:text-ink"
                  >
                    <ArrowLeft size={14} weight="bold" />
                    <span>Studio Desk</span>
                  </button>

                  {activeDocument && (
                    <span className="truncate font-mono text-xs tabular-nums text-ink-secondary">
                      {activeDocument.name} ({formatBytes(activeDocument.size)})
                    </span>
                  )}
                </div>

                <div className="rounded-inspector border border-hairline bg-floating p-5 shadow-paper sm:p-7">
                  <div className="mb-5 border-b border-hairline pb-4">
                    <h1 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
                      {selectedTool.title}
                    </h1>
                    <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
                      {selectedTool.description}
                    </p>
                  </div>
                  <ActiveToolComponent />
                </div>
              </div>
            </div>
          )}
        </main>

        <FloatingDock
          activeToolId={activeToolId}
          onSelectTool={(id) => setActiveToolId(id)}
          onOpenMore={() => setIsDrawerOpen(true)}
          hidden={hideDockForMobileSheet}
        />

        <ToolDrawer
          open={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          activeToolId={activeToolId}
          onSelectTool={(id) => setActiveToolId(id)}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((prev) => !prev)}
        />

        <CommandPalette
          open={isPaletteOpen}
          onClose={() => setIsPaletteOpen(false)}
          onSelectTool={(id) => setActiveToolId(id)}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onTrySample={handleTrySample}
          darkMode={darkMode}
        />
      </div>
    </StagedFilesContext.Provider>
  );
}

export default function App() {
  return (
    <DocumentSessionProvider>
      <StudioWorkspace />
    </DocumentSessionProvider>
  );
}
