// Pure workspace policy, shared by the renderer and mobile dock. A tool opts
// into a document prerequisite rather than inferring it from accepted formats:
// merge, converters, image studios and rename provide their own empty states.
export function resolveWorkspace(tool, activeDocument) {
  if (!tool) {
    if (!activeDocument) return "intake";
    return activeDocument.ext === "pdf" ? "pdf-canvas" : "document-summary";
  }

  if (tool.requiredExtension && activeDocument?.ext !== tool.requiredExtension) {
    return "intake";
  }

  return tool.workspace;
}

export function shouldHideMobileDock({ tool, workspace, stagedFileCount, isMobile }) {
  if (!isMobile || !tool || workspace === "intake") return false;
  return (
    tool.mobileDock === "when-active" ||
    (tool.mobileDock === "with-files" && stagedFileCount > 0)
  );
}
