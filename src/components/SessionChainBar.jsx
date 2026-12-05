import { TOOLS } from "../data/tools";
import { useDocumentSession } from "../context/DocumentSessionContext";

/**
 * Reusable "Continue in" workflow chaining bar for tool outputs.
 * Passes generated File/Blob objects directly into the next tool without download/re-upload.
 */
export default function SessionChainBar({ files, targets = [] }) {
  const { chainFilesToTool } = useDocumentSession();

  if (!files || files.length === 0 || targets.length === 0) return null;

  return (
    <div className="mt-4 border-t border-hairline pt-3.5">
      <div className="mb-2 text-[11px] font-medium text-ink-secondary">
        Continue in
      </div>
      <div className="flex flex-wrap items-center gap-[8px]">
        {targets.map((toolId) => {
          const tool = TOOLS.find((t) => t.id === toolId);
          if (!tool) return null;
          const Icon = tool.icon;
          return (
            <button
              key={toolId}
              type="button"
              onClick={() => chainFilesToTool(files, toolId)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-chip border border-chip-border bg-chip px-3.5 text-xs font-medium text-ink transition-colors hover:border-signal hover:text-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
            >
              <Icon size={14} weight="regular" />
              <span>{tool.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
