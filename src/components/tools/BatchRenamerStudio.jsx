import { useState, useEffect, useRef, useCallback } from "react";
import { zipSync } from "fflate";
import { ArrowRight, Plus, Trash, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

const NAMING_RULES = [
  { value: "prefix-seq", label: "Prefix + sequence" },
  { value: "prefix-orig", label: "Prefix + original" },
  { value: "orig-suffix", label: "Original + suffix" },
];

function splitNameAndExt(filename) {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) return { baseName: filename, extension: "" };
  return {
    baseName: filename.slice(0, lastDot),
    extension: filename.slice(lastDot),
  };
}

export default function BatchRenamerStudio({ onCloseMobileSheet }) {
  const { documents, processing, setProcessing } = useDocumentSession();

  const [items, setItems] = useState([]);
  const [rule, setRule] = useState("prefix-seq");
  const [prefix, setPrefix] = useState("studio_");
  const [startNumber, setStartNumber] = useState("01");
  const [keepExtensions, setKeepExtensions] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");

  const addInputRef = useRef(null);
  const seededKeyRef = useRef("");

  const addFiles = useCallback((fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setStatusMsg("");
    setItems((prev) => [
      ...prev,
      ...files.map((file, idx) => {
        const { baseName, extension } = splitNameAndExt(file.name);
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          originalBaseName: baseName,
          extension,
        };
      }),
    ]);
  }, []);

  useEffect(() => {
    if (documents.length === 0) return;
    const key = documents.map((d) => d.id).join(",");
    if (seededKeyRef.current === key) return;
    seededKeyRef.current = key;
    setItems([]);
    addFiles(documents.map((d) => d.file));
  }, [documents, addFiles]);

  const computeNewName = (item, idx) => {
    const startNum = Math.max(0, parseInt(startNumber, 10) || 1);
    const padLen = Math.max(2, String(startNumber).trim().length);
    const seq = String(startNum + idx).padStart(padLen, "0");
    const cleanPrefix = prefix.replace(/[<>:"/\\|?*]/g, "");

    let base = item.originalBaseName;
    if (rule === "prefix-seq") {
      base = `${cleanPrefix}${seq}`;
    } else if (rule === "prefix-orig") {
      base = `${cleanPrefix}${item.originalBaseName}`;
    } else if (rule === "orig-suffix") {
      base = `${item.originalBaseName}${cleanPrefix}`;
    }
    return keepExtensions && item.extension ? `${base}${item.extension}` : base;
  };

  // Detect collisions
  const computedNames = items.map((it, idx) => computeNewName(it, idx));
  const counts = {};
  computedNames.forEach((n) => {
    const k = n.toLowerCase();
    counts[k] = (counts[k] || 0) + 1;
  });
  const hasCollisions = Object.values(counts).some((c) => c > 1);

  const downloadRenamed = async () => {
    if (items.length === 0 || processing.active) return;
    setStatusMsg("");
    setProcessing({
      active: true,
      progress: 1,
      total: 2,
      label: "Packaging renamed files...",
    });

    try {
      if (items.length === 1) {
        const finalName = computedNames[0];
        const url = URL.createObjectURL(items[0].file);
        const a = document.createElement("a");
        a.href = url;
        a.download = finalName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setStatusMsg(`Downloaded "${finalName}".`);
        return;
      }

      const zipFiles = {};
      const used = new Set();

      for (let i = 0; i < items.length; i++) {
        let finalName = computedNames[i];
        if (used.has(finalName.toLowerCase())) {
          const { baseName, extension } = splitNameAndExt(finalName);
          let counter = 2;
          while (used.has(`${baseName}_${counter}${extension}`.toLowerCase())) {
            counter++;
          }
          finalName = `${baseName}_${counter}${extension}`;
        }
        used.add(finalName.toLowerCase());
        zipFiles[finalName] = new Uint8Array(await items[i].file.arrayBuffer());
      }

      const zipped = zipSync(zipFiles, { level: 1 });
      const blob = new Blob([zipped], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "SwiftDocs_Renamed.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg(
        `Downloaded "SwiftDocs_Renamed.zip" (${items.length} files, ${formatBytes(blob.size)}).`
      );
    } finally {
      setProcessing({ active: false, progress: 0, total: 0, label: "" });
    }
  };

  if (items.length === 0) {
    return (
      <WorkspaceCanvas
        title="Batch File Renamer"
        subtitle="Select files to rename"
        hasInspector={false}
      >
        <input
          ref={addInputRef}
          type="file"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
        <div className="w-full max-w-[380px] rounded-[2px] bg-[#FCFBF9] p-8 text-[#141413] shadow-paper ring-1 ring-black/[0.05]">
          <div className="border-b border-black/[0.08] pb-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
            BATCH RENAMER
          </div>
          <h2 className="mt-6 text-[24px] font-semibold leading-tight tracking-tight">
            Add files to rename.
          </h2>
          <p className="mt-2 text-[13px] text-[#5C5A55]">
            Apply sequence numbering and prefixes across any file type locally.
          </p>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 text-[13px] font-medium text-white hover:bg-[#2A2A28]"
          >
            Browse files
          </button>
        </div>
      </WorkspaceCanvas>
    );
  }

  const totalSize = items.reduce((s, it) => s + it.file.size, 0);

  return (
    <>
      <input
        ref={addInputRef}
        type="file"
        multiple
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      <WorkspaceCanvas
        title={`${items.length} ${items.length === 1 ? "file" : "files"}`}
        subtitle={`${items.length} files · ${formatBytes(totalSize)}`}
        hasInspector={true}
      >
        <div className="w-full max-w-[740px] space-y-2.5 self-start">
          <div className="hidden grid-cols-[1fr_24px_1fr_32px] px-4 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-attribution sm:grid">
            <span>ORIGINAL NAME</span>
            <span />
            <span>NEW NAME</span>
            <span />
          </div>

          {items.map((item, idx) => {
            const nextName = computedNames[idx];
            const isDup = counts[nextName.toLowerCase()] > 1;
            return (
              <div
                key={item.id}
                className="flex flex-col gap-1 rounded-[12px] border border-hairline bg-floating px-4 py-3 shadow-sm sm:grid sm:grid-cols-[1fr_24px_1fr_32px] sm:items-center sm:gap-3"
              >
                <span className="truncate font-mono text-[12px] text-ink-secondary">
                  {item.file.name}
                </span>
                <ArrowRight
                  size={14}
                  className="hidden text-ink-attribution sm:block"
                />
                <span
                  className={`truncate font-mono text-[13px] font-medium ${
                    isDup ? "text-[#D93829]" : "text-ink"
                  }`}
                >
                  {nextName}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => prev.filter((p) => p.id !== item.id))
                  }
                  aria-label={`Remove ${item.file.name}`}
                  className="hidden h-8 w-8 items-center justify-center rounded text-ink-secondary hover:text-[#D93829] sm:inline-flex"
                >
                  <Trash size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </WorkspaceCanvas>

      <StudioInspector
        title="Batch File Renamer"
        onCloseMobile={onCloseMobileSheet}
        processing={processing}
        footer={
          <StudioPrimaryButton
            onClick={downloadRenamed}
            disabled={items.length === 0 || processing.active}
          >
            {processing.active
              ? "Packaging..."
              : "Download renamed files"}
          </StudioPrimaryButton>
        }
      >
        <StudioField label="Naming rule" htmlFor="rename-rule-select">
          <StudioSelect
            id="rename-rule-select"
            value={rule}
            onChange={(e) => setRule(e.target.value)}
            options={NAMING_RULES}
          />
        </StudioField>

        <StudioField
          label={rule === "orig-suffix" ? "Suffix" : "Prefix"}
          htmlFor="rename-prefix-input"
        >
          <StudioInput
            id="rename-prefix-input"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder="studio_"
          />
        </StudioField>

        {rule === "prefix-seq" && (
          <StudioField label="Start number" htmlFor="rename-start-num">
            <StudioInput
              id="rename-start-num"
              value={startNumber}
              onChange={(e) => setStartNumber(e.target.value)}
              placeholder="01"
            />
          </StudioField>
        )}

        <div className="flex items-center justify-between py-1">
          <span className="text-[13px] font-medium text-ink">
            Keep extensions
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={keepExtensions}
            aria-label="Keep extensions"
            onClick={() => setKeepExtensions((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              keepExtensions
                ? "bg-[#141413] dark:bg-white"
                : "bg-black/15 dark:bg-[#363430]"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform dark:bg-[#141413] ${
                keepExtensions ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <StudioPrimaryButton
          variant="secondary"
          onClick={() => addInputRef.current?.click()}
        >
          <Plus size={14} weight="bold" />
          <span>Add files</span>
        </StudioPrimaryButton>

        {hasCollisions && (
          <div className="flex items-start gap-2 rounded-[12px] border border-[#D93829]/30 bg-[#D93829]/5 p-3 text-xs text-ink">
            <WarningCircle
              size={16}
              weight="fill"
              className="mt-0.5 shrink-0 text-[#D93829]"
            />
            <span>
              Duplicate filenames detected. ZIP export will auto-number
              collisions.
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="text-[11px] text-[#2E8540] dark:text-[#34C759]">
            {statusMsg}
          </div>
        )}
      </StudioInspector>
    </>
  );
}
