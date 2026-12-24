import { useState, useEffect, createContext } from "react";
import {
  DocumentSessionProvider,
  useDocumentSession,
} from "./context/DocumentSessionContext";
import StudioHeader from "./components/StudioHeader";
import WorkspaceRenderer from "./components/WorkspaceRenderer";
import FloatingDock from "./components/FloatingDock";
import ToolDrawer from "./components/ToolDrawer";
import CommandPalette from "./components/CommandPalette";
import { getToolById } from "./data/tools";
import { resolveWorkspace, shouldHideMobileDock } from "./data/workspace";
import { createSamplePdfFile } from "./utils/samplePdf";

export const StagedFilesContext = createContext({
  stagedFiles: [],
  clearStagedFiles: () => {},
});

function StudioWorkspace() {
  const {
    activeDocument,
    stagedFiles,
    activeToolId,
    setActiveToolId,
    notice,
    ingestFiles,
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
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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

  const selectedTool = getToolById(activeToolId);
  const workspace = resolveWorkspace(selectedTool, activeDocument);
  const hideDockForMobileSheet = shouldHideMobileDock({
    tool: selectedTool,
    workspace,
    stagedFileCount: stagedFiles.length,
    isMobile,
  });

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
          <WorkspaceRenderer
            tool={selectedTool}
            workspace={workspace}
            isDraggingGlobal={isDraggingGlobal}
          />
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
