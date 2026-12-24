import { useEffect, useState } from "react";
import { ArrowLeft, FileText, X } from "@phosphor-icons/react";
import { useDocumentSession } from "../context/DocumentSessionContext";
import { formatBytes } from "../utils/formatBytes";
import EmptyStudio from "./EmptyStudio";
import DocumentCanvas from "./DocumentCanvas";

// One dispatch by workspace type, not by individual tool ID. Keep the shared
// canvas mounted when entering/leaving compression to preserve page selection.
export default function WorkspaceRenderer({ tool, workspace, isDraggingGlobal }) {
  const {
    documents,
    activeDocument,
    pageMetadata,
    setPageMetadata,
    setActiveToolId,
    output,
    setOutput,
    processing,
    setProcessing,
    error,
    ingestFiles,
    chainOutputToTool,
    resetSession,
  } = useDocumentSession();

  const [selectedPage, setSelectedPage] = useState(1);
  const [viewMode, setViewMode] = useState("pages");
  useEffect(() => {
    setSelectedPage(1);
    setViewMode("pages");
  }, [activeDocument?.id]);

  const ToolComponent = tool?.component;

  switch (workspace) {
    case "intake":
      return (
        <EmptyStudio
          isDraggingGlobal={isDraggingGlobal}
          error={error}
          onFilesSelected={(files) => ingestFiles(files, { autoRoute: !tool })}
        />
      );
    case "pdf-canvas": {
      // With no selected tool, this is the same neutral PDF preview.
      const hasInspector = Boolean(ToolComponent);
      return (
        <>
          <DocumentCanvas
            file={activeDocument.file}
            output={output}
            viewMode={hasInspector ? viewMode : "pages"}
            selectedPage={selectedPage}
            onSelectPage={setSelectedPage}
            onPageCountLoaded={(count) =>
              setPageMetadata((prev) =>
                prev.pageCount === count ? prev : { ...prev, pageCount: count }
              )
            }
            hasInspector={hasInspector}
            onCloseDocument={resetSession}
          />
          {hasInspector && (
            <ToolComponent
              file={activeDocument.file}
              pageCount={pageMetadata.pageCount}
              output={output}
              setOutput={setOutput}
              processing={processing}
              setProcessing={setProcessing}
              viewMode={viewMode}
              setViewMode={setViewMode}
              onChainToTool={chainOutputToTool}
              onCloseInspector={() => {
                setViewMode("pages");
                setActiveToolId(null);
              }}
            />
          )}
        </>
      );
    }
    case "studio":
      return (
        <ToolComponent
          key={tool.id}
          onCloseMobileSheet={() => setActiveToolId(null)}
        />
      );
    case "document-summary":
      return (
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
      );
    case "utility":
      return (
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
                  {tool.title}
                </h1>
                <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
                  {tool.description}
                </p>
              </div>
              <ToolComponent key={tool.id} />
            </div>
          </div>
        </div>
      );
    default:
      // A bad registration should be explicit rather than rendering a blank screen.
      throw new Error(`Unknown workspace type: ${workspace}`);
  }
}
