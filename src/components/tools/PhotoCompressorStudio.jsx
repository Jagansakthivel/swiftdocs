import { useState, useEffect, useRef, useCallback } from "react";
import { zipSync } from "fflate";
import { CaretRight, Plus, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  SegmentedTabs,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

const FORMAT_OPTIONS = [
  { value: "original", label: "Original (JPEG/WebP)" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
];

export default function PhotoCompressorStudio({ onCloseMobileSheet }) {
  const {
    documents,
    processing,
    setProcessing,
    chainFilesToTool,
  } = useDocumentSession();

  const [items, setItems] = useState([]); // [{ id, file, width, height, previewUrl, outputBlob, outputFile, outputUrl, outputName }]
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [mode, setMode] = useState("quality"); // 'quality' | 'target'
  const [quality, setQuality] = useState(70);
  const [targetKb, setTargetKb] = useState(50);
  const [outputFormat, setOutputFormat] = useState("original");
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");

  const addInputRef = useRef(null);
  const itemsRef = useRef([]);
  const seededKeyRef = useRef("");
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => {
        if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
        if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
      });
    };
  }, []);

  const loadDims = (file) =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () =>
        resolve({ width: img.naturalWidth, height: img.naturalHeight, url });
      img.onerror = () => resolve({ width: 0, height: 0, url });
      img.src = url;
    });

  const addFiles = useCallback(async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => {
      const ext = f.name.toLowerCase().split(".").pop();
      return IMAGE_EXTENSIONS.has(ext);
    });
    if (files.length === 0) return;
    setError("");
    const loaded = await Promise.all(
      files.map(async (file, idx) => {
        const { width, height, url } = await loadDims(file);
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          width,
          height,
          previewUrl: url,
          outputBlob: null,
          outputFile: null,
          outputUrl: null,
          outputName: file.name,
        };
      })
    );
    setItems((prev) => [...prev, ...loaded]);
  }, []);

  useEffect(() => {
    const imgDocs = documents.filter((d) => IMAGE_EXTENSIONS.has(d.ext));
    if (imgDocs.length === 0) return;
    const key = imgDocs.map((d) => d.id).join(",");
    if (seededKeyRef.current === key) return;
    seededKeyRef.current = key;

    itemsRef.current.forEach((it) => {
      if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
    });
    setItems([]);
    setSelectedIdx(0);
    addFiles(imgDocs.map((d) => d.file));
  }, [documents, addFiles]);

  const resolveMimeType = (file, fmt) => {
    if (fmt === "image/jpeg" || fmt === "image/webp") return fmt;
    return file.type === "image/webp" ? "image/webp" : "image/jpeg";
  };

  const compressOne = (file, currentMode, kbLimit, qPct, fmt) =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = async () => {
        const mime = resolveMimeType(file, fmt);
        const ext = mime === "image/webp" ? "webp" : "jpg";
        const baseName = file.name.replace(/\.[^/.]+$/, "");
        const outputName = `${baseName}_compressed.${ext}`;

        const renderAt = (scale, q) =>
          new Promise((res) => {
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext("2d");
            if (mime === "image/jpeg") {
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => res(blob), mime, q);
          });

        let finalBlob;
        if (currentMode === "quality") {
          finalBlob = await renderAt(1, qPct / 100);
        } else {
          const targetBytes = Math.max(5, Number(kbLimit) || 50) * 1024;
          let scale = 1.0;
          let bestBlob = null;
          for (let step = 0; step < 5; step++) {
            let low = 0.08;
            let high = 0.95;
            for (let i = 0; i < 6; i++) {
              const mid = (low + high) / 2;
              const cand = await renderAt(scale, mid);
              if (!bestBlob || cand.size < bestBlob.size) bestBlob = cand;
              if (cand.size <= targetBytes) {
                bestBlob = cand;
                low = mid;
              } else {
                high = mid;
              }
            }
            if (bestBlob && bestBlob.size <= targetBytes) break;
            scale *= 0.72;
          }
          finalBlob = bestBlob;
        }

        URL.revokeObjectURL(url);
        const outFile = new File([finalBlob], outputName, { type: mime });
        resolve({
          outputBlob: finalBlob,
          outputFile: outFile,
          outputUrl: URL.createObjectURL(finalBlob),
          outputName,
        });
      };
      img.src = url;
    });

  const runCompression = async () => {
    if (items.length === 0 || processing.active) return;
    setError("");
    setProcessing({
      active: true,
      progress: 0,
      total: items.length,
      label: `Compressing 0 of ${items.length}`,
    });

    try {
      const updated = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
        setProcessing({
          active: true,
          progress: i + 1,
          total: items.length,
          label: `Compressing ${i + 1} of ${items.length}`,
        });
        const res = await compressOne(
          it.file,
          mode,
          targetKb,
          quality,
          outputFormat
        );
        updated.push({ ...it, ...res });
      }
      setItems(updated);
    } catch (err) {
      setError(err?.message || "Failed to compress image.");
    } finally {
      setProcessing({ active: false, progress: 0, total: 0, label: "" });
    }
  };

  const handleDownload = async () => {
    const done = items.filter((it) => it.outputBlob);
    if (done.length === 0) return;

    if (done.length === 1) {
      const a = document.createElement("a");
      a.href = done[0].outputUrl;
      a.download = done[0].outputName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const zipFiles = {};
    for (const it of done) {
      zipFiles[it.outputName] = new Uint8Array(
        await it.outputBlob.arrayBuffer()
      );
    }
    const zipped = zipSync(zipFiles, { level: 1 });
    const blob = new Blob([zipped], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "SwiftDocs_Compressed_Photos.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (items.length === 0) {
    return (
      <WorkspaceCanvas
        title="Photo Compressor"
        subtitle="Select JPG, PNG, or WebP images"
        hasInspector={false}
      >
        <input
          ref={addInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
        <div className="w-full max-w-[380px] rounded-[2px] bg-[#FCFBF9] p-8 text-[#141413] shadow-paper ring-1 ring-black/[0.05]">
          <div className="border-b border-black/[0.08] pb-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6B64]">
            IMAGE COMPRESSOR
          </div>
          <h2 className="mt-6 text-[24px] font-semibold leading-tight tracking-tight">
            Select images to compress.
          </h2>
          <p className="mt-2 text-[13px] text-[#5C5A55]">
            Shrink JPG, PNG, or WebP by quality or target KB locally.
          </p>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-[12px] bg-[#141413] px-5 text-[13px] font-medium text-white hover:bg-[#2A2A28]"
          >
            Browse images
          </button>
        </div>
      </WorkspaceCanvas>
    );
  }

  const activeItem = items[selectedIdx] || items[0];
  const hasOutput = items.some((it) => it.outputBlob);
  const totalOrig = items.reduce((s, it) => s + it.file.size, 0);
  const totalOut = items.reduce(
    (s, it) => s + (it.outputBlob ? it.outputBlob.size : 0),
    0
  );
  const savingsPct =
    hasOutput && totalOrig > 0
      ? Math.round(((totalOrig - totalOut) / totalOrig) * 100)
      : null;

  return (
    <>
      <input
        ref={addInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        multiple
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      <WorkspaceCanvas
        title={
          items.length === 1 ? activeItem.file.name : `${items.length} images`
        }
        subtitle={`${activeItem.width} × ${activeItem.height} · ${formatBytes(activeItem.file.size)}`}
        hasInspector={true}
        zoom={zoom}
        onZoomChange={setZoom}
      >
        {/* Side-by-side Original vs Output Preview (No page numbers on single-image proofs) */}
        <div className="flex flex-wrap items-start justify-center gap-7 px-2 py-2">
          <ProofCard indexLabel="ORIGINAL" selected={false}>
            <div
              style={{
                width: `${Math.round(250 * zoom)}px`,
                height: `${Math.round(320 * zoom)}px`,
              }}
              className="flex flex-col justify-between p-4"
            >
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#6E6B64]">
                IMAGE / PROOF
              </span>
              <div className="my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#F4F2ED]/60 p-2">
                <img
                  src={activeItem.previewUrl}
                  alt={`Original ${activeItem.file.name}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <span className="truncate font-mono text-[10px] text-[#141413]">
                {activeItem.file.name}
              </span>
            </div>
          </ProofCard>

          <ProofCard
            indexLabel="OUTPUT PREVIEW"
            selected={Boolean(activeItem.outputUrl)}
          >
            <div
              style={{
                width: `${Math.round(250 * zoom)}px`,
                height: `${Math.round(320 * zoom)}px`,
              }}
              className="flex flex-col justify-between p-4"
            >
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#6E6B64]">
                IMAGE / OUTPUT
              </span>
              <div className="my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#F4F2ED]/60 p-2">
                {activeItem.outputUrl ? (
                  <img
                    src={activeItem.outputUrl}
                    alt={`Compressed ${activeItem.outputName}`}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="font-mono text-[11px] text-[#6E6B64]">
                    Pending compression
                  </span>
                )}
              </div>
              <span className="truncate font-mono text-[10px] text-[#141413]">
                {activeItem.outputUrl
                  ? activeItem.outputName
                  : "Run compression to preview"}
              </span>
            </div>
          </ProofCard>
        </div>
      </WorkspaceCanvas>

      <StudioInspector
        title="Photo Compressor"
        onCloseMobile={onCloseMobileSheet}
        processing={processing}
        footer={
          hasOutput ? (
            <div className="space-y-2">
              <StudioPrimaryButton onClick={handleDownload}>
                {items.length > 1 ? "Download ZIP" : "Download image"}
              </StudioPrimaryButton>
              <StudioPrimaryButton
                variant="secondary"
                onClick={runCompression}
                disabled={processing.active}
              >
                Re-compress
              </StudioPrimaryButton>
            </div>
          ) : (
            <StudioPrimaryButton
              onClick={runCompression}
              disabled={processing.active}
            >
              {processing.active ? "Compressing..." : "Compress image"}
            </StudioPrimaryButton>
          )
        }
      >
        <StudioField label="Compression mode">
          <SegmentedTabs
            layoutId="photo-comp-mode-pill"
            ariaLabel="Compression mode"
            value={mode}
            onChange={setMode}
            tabs={[
              { value: "quality", label: "Quality" },
              { value: "target", label: "Target size" },
            ]}
          />
        </StudioField>

        {mode === "quality" ? (
          <StudioField label={`Quality · ${quality}%`} htmlFor="photo-q-slider">
            <input
              id="photo-q-slider"
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full accent-[#D93829]"
            />
          </StudioField>
        ) : (
          <StudioField label="Target size (KB)" htmlFor="photo-target-kb">
            <StudioInput
              id="photo-target-kb"
              type="number"
              min={5}
              value={targetKb}
              onChange={(e) => setTargetKb(e.target.value)}
            />
          </StudioField>
        )}

        <StudioField label="Output format" htmlFor="photo-comp-fmt">
          <StudioSelect
            id="photo-comp-fmt"
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value)}
            options={FORMAT_OPTIONS}
          />
        </StudioField>

        <div className="grid grid-cols-2 gap-4">
          <MetricReadout label="Original" value={formatBytes(totalOrig)} />
          {hasOutput ? (
            <MetricReadout
              label="Output"
              value={formatBytes(totalOut)}
              tone={savingsPct >= 0 ? "savings" : "signal"}
              subtext={
                savingsPct >= 0
                  ? `-${savingsPct}% smaller`
                  : `+${Math.abs(savingsPct)}% larger`
              }
            />
          ) : (
            <MetricReadout label="Output" value="Pending" />
          )}
        </div>

        <StudioPrimaryButton
          variant="secondary"
          onClick={() => addInputRef.current?.click()}
        >
          <Plus size={14} weight="bold" />
          <span>Add images</span>
        </StudioPrimaryButton>

        {hasOutput && (
          <div className="space-y-2 border-t border-hairline pt-3">
            <div className="text-[11px] text-ink-secondary">Continue in</div>
            <div className="flex flex-wrap items-center gap-[8px]">
              <button
                type="button"
                onClick={() =>
                  chainFilesToTool(
                    items.map((it) => it.outputFile).filter(Boolean),
                    "images-to-pdf"
                  )
                }
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
              >
                <span>Images to PDF</span>
                <CaretRight size={11} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() =>
                  chainFilesToTool(
                    items.map((it) => it.outputFile).filter(Boolean),
                    "photo-convert"
                  )
                }
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
              >
                <span>Resize</span>
                <CaretRight size={11} weight="bold" />
              </button>
            </div>
          </div>
        )}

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
      </StudioInspector>
    </>
  );
}
