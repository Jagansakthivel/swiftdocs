import { useState, useRef, useEffect, useContext } from "react";
import { TrayArrowUp, Info } from "@phosphor-icons/react";
import { StagedFilesContext } from "../App";

function isFileCompatible(file, accept) {
  if (!accept || accept === "*") return true;
  const rules = accept
    .split(",")
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;

  const name = (file?.name || "").toLowerCase();
  const type = (file?.type || "").toLowerCase();

  return rules.some((rule) => {
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export default function Dropzone({
  accept,
  multiple = false,
  title = "Drop files here",
  subtitle = "100% browser-local processing · Zero server uploads",
  onFilesSelected,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [incompatibleHint, setIncompatibleHint] = useState("");
  const inputRef = useRef(null);

  const { stagedFiles, clearStagedFiles } = useContext(StagedFilesContext);
  const consumedRef = useRef(false);

  useEffect(() => {
    if (consumedRef.current || !stagedFiles?.length) return;
    consumedRef.current = true;

    const compatible = stagedFiles.filter((f) => isFileCompatible(f, accept));
    if (compatible.length === 0) {
      setIncompatibleHint(
        `Session file "${stagedFiles[0].name}" is not supported here. Select a compatible file below.`
      );
      return;
    }

    const filesToPass = multiple ? compatible : [compatible[0]];
    clearStagedFiles();
    onFilesSelected(filesToPass);
  }, [stagedFiles, accept, multiple, onFilesSelected, clearStagedFiles]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    setIncompatibleHint("");
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length) onFilesSelected(files);
  };

  const handleInputChange = (e) => {
    setIncompatibleHint("");
    const files = Array.from(e.target.files || []);
    if (files.length) onFilesSelected(files);
    e.target.value = "";
  };

  return (
    <div className="space-y-3">
      {incompatibleHint && (
        <div className="flex items-center gap-2 rounded-btn border border-hairline bg-chip px-3.5 py-2.5 text-xs text-ink-secondary">
          <Info size={15} className="shrink-0 text-signal" />
          <span>{incompatibleHint}</span>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-btn border border-dashed px-6 py-11 text-center transition-all duration-150 ease-out ${
          isDragging
            ? "border-signal bg-signal/[0.05]"
            : "border-hairline bg-chip/50 hover:border-ink/30 hover:bg-chip"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
          className="hidden"
        />

        <div
          className={`mb-3.5 flex h-11 w-11 items-center justify-center rounded-btn border transition-all duration-150 ease-out ${
            isDragging
              ? "scale-105 border-signal/50 bg-signal/10 text-signal"
              : "border-hairline bg-floating text-signal group-hover:scale-105"
          }`}
        >
          <TrayArrowUp size={22} weight="regular" />
        </div>

        <p className="text-base font-semibold tracking-tight text-ink">{title}</p>
        <p className="mt-1 max-w-md text-xs text-ink-secondary">{subtitle}</p>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-btn bg-signal px-5 py-2.5 text-xs font-semibold text-white transition-colors duration-100 ease-out hover:bg-signal-hover active:translate-y-[1px]"
        >
          {multiple ? "Select Files" : "Select File"}
        </button>
      </div>
    </div>
  );
}
