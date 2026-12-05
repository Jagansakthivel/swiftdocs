import { useState, useEffect, useRef, useCallback } from "react";
import { zipSync } from "fflate";
import { CaretRight, WarningCircle } from "@phosphor-icons/react";
import WorkspaceCanvas from "../studio/WorkspaceCanvas";
import StudioInspector from "../studio/StudioInspector";
import ProofCard from "../studio/ProofCard";
import {
  StudioField,
  StudioInput,
  StudioSelect,
  MetricReadout,
  StudioPrimaryButton,
} from "../studio/StudioControls";
import { useDocumentSession } from "../../context/DocumentSessionContext";
import { formatBytes } from "../../utils/formatBytes";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

const FORMAT_OPTIONS = [
  { value: "image/webp", label: "WebP" },
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPEG" },
];

export default function ResizeConvertStudio({ onCloseMobileSheet }) {
  const { documents, processing, setProcessing, chainFilesToTool } =
    useDocumentSession();

  const [items, setItems] = useState([]); // [{ id, file, width, height, previewUrl, outputBlob, outputFile, outputUrl, outputName, outWidth, outHeight }]
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [targetWidth, setTargetWidth] = useState(1280);
  const [targetHeight, setTargetHeight] = useState(720);
  const [lockAspect, setLockAspect] = useState(true);
  const [targetFormat, setTargetFormat] = useState("image/webp");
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
      img.onerror = () => resolve({ width: 800, height: 600, url });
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
          outWidth: width,
          outHeight: height,
        };
      })
    );
    setItems(loaded);
    if (loaded[0]) {
      setTargetWidth(loaded[0].width);
      setTargetHeight(loaded[0].height);
    }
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
    setSelectedIdx(0);
    addFiles(imgDocs.map((d) => d.file));
  }, [documents, addFiles]);

  const activeItem = items[selectedIdx] || items[0] || null;

  const handleWidthChange = (val) => {
    const w = Math.max(1, Number(val) || 1);
    setTargetWidth(w);
    if (lockAspect && activeItem?.width && activeItem?.height) {
      setTargetHeight(
        Math.max(1, Math.round((w * activeItem.height) / activeItem.width))
      );
    }
  };

  const handleHeightChange = (val) => {
    const h = Math.max(1, Number(val) || 1);
    setTargetHeight(h);
    if (lockAspect && activeItem?.width && activeItem?.height) {
      setTargetWidth(
        Math.max(1, Math.round((h * activeItem.width) / activeItem.height))
      );
    }
  };

  const processOne = (item, fmt, reqW, reqH, keepRatio) =>
    new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        const outW = Math.max(1, Number(reqW) || img.naturalWidth);
        const outH = keepRatio
          ? Math.max(
              1,
              Math.round((outW * img.naturalHeight) / img.naturalWidth)
            )
          : Math.max(1, Number(reqH) || img.naturalHeight);

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");

        if (fmt === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, outW, outH);

        canvas.toBlob(
          (blob) => {
            const extMap = {
              "image/jpeg": "jpg",
              "image/png": "png",
              "image/webp": "webp",
            };
            const ext = extMap[fmt] || "webp";
            const baseName = item.file.name.replace(/\.[^/.]+$/, "");
            const outputName = `${baseName}_${outW}x${outH}.${ext}`;
            const outputFile = new File([blob], outputName, { type: fmt });

            resolve({
              outputBlob: blob,
              outputFile,
              outputUrl: URL.createObjectURL(blob),
              outputName,
              outWidth: outW,
              outHeight: outH,
            });
          },
          fmt,
          0.92
        );
      };
      img.src = item.previewUrl;
    });

  const runResizeConvert = async () => {
    if (items.length === 0 || processing.active) return;
    setError("");
    setProcessing({
      active: true,
      progress: 0,
      total: items.length,
      label: `Converting 0 of ${items.length}`,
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
          label: `Converting ${i + 1} of ${items.length}`,
        });
        const res = await processOne(
          it,
          targetFormat,
          targetWidth,
          targetHeight,
          lockAspect
        );
        updated.push({ ...it, ...res });
      }
      setItems(updated);
    } catch (err) {
      setError(err?.message || "Failed to resize and convert image.");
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
    a.download = "SwiftDocs_Resized_Images.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!activeItem) {
    return (
      <WorkspaceCanvas
        title="Resize & Convert"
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
            RESIZE & CONVERT
          </div>
          <h2 className="mt-6 text-[24px] font-semibold leading-tight tracking-tight">
            Select an image to resize.
          </h2>
          <p className="mt-2 text-[13px] text-[#5C5A55]">
            Convert between WebP, PNG, and JPEG with aspect-ratio lock.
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

  const hasOutput = items.some((it) => it.outputBlob);

  return (
    <>
      <WorkspaceCanvas
        title={activeItem.file.name}
        subtitle={`${activeItem.width} × ${activeItem.height} · ${formatBytes(activeItem.file.size)}`}
        hasInspector={true}
        zoom={zoom}
        onZoomChange={setZoom}
      >
        {/* Image Proof with Horizontal & Vertical Dimension Guides (Matches T09, no page numbers) */}
        <div className="flex flex-col items-center">
          <div className="mb-2 font-mono text-[11px] tabular-nums text-ink-secondary">
            ← {targetWidth} px →
          </div>
          <div className="flex items-center gap-3">
            <ProofCard selected={hasOutput}>
              <div
                style={{
                  width: `${Math.round(260 * zoom)}px`,
                  height: `${Math.round(330 * zoom)}px`,
                }}
                className="flex flex-col justify-between p-4"
              >
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#6E6B64]">
                  {hasOutput ? "RESIZED / OUTPUT" : "IMAGE / PROOF"}
                </span>
                <div className="my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#F4F2ED]/60 p-2">
                  <img
                    src={activeItem.outputUrl || activeItem.previewUrl}
                    alt={activeItem.outputName}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <span className="truncate font-mono text-[10px] text-[#141413]">
                  {activeItem.outputName}
                </span>
              </div>
            </ProofCard>
            <div className="hidden font-mono text-[11px] tabular-nums text-ink-secondary sm:block">
              ↕ {targetHeight} px
            </div>
          </div>
        </div>
      </WorkspaceCanvas>

      <StudioInspector
        title="Resize & Convert"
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
                onClick={runResizeConvert}
                disabled={processing.active}
              >
                Re-convert
              </StudioPrimaryButton>
            </div>
          ) : (
            <StudioPrimaryButton
              onClick={runResizeConvert}
              disabled={processing.active}
            >
              {processing.active ? "Converting..." : "Resize & convert"}
            </StudioPrimaryButton>
          )
        }
      >
        <StudioField label="Dimensions (px)">
          <div className="flex items-center gap-2">
            <StudioInput
              type="number"
              min={1}
              ariaLabel="Width in pixels"
              value={targetWidth}
              onChange={(e) => handleWidthChange(e.target.value)}
            />
            <span className="text-xs text-ink-secondary">×</span>
            <StudioInput
              type="number"
              min={1}
              ariaLabel="Height in pixels"
              value={targetHeight}
              onChange={(e) => handleHeightChange(e.target.value)}
            />
          </div>
        </StudioField>

        <div className="flex items-center justify-between py-1">
          <span className="text-[13px] font-medium text-ink">
            Lock aspect ratio
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={lockAspect}
            aria-label="Lock aspect ratio"
            onClick={() => setLockAspect((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              lockAspect
                ? "bg-[#141413] dark:bg-white"
                : "bg-black/15 dark:bg-[#363430]"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform dark:bg-[#141413] ${
                lockAspect ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <StudioField label="Output format" htmlFor="resize-format-select">
          <StudioSelect
            id="resize-format-select"
            value={targetFormat}
            onChange={(e) => setTargetFormat(e.target.value)}
            options={FORMAT_OPTIONS}
          />
        </StudioField>

        {hasOutput && activeItem.outputBlob && (
          <div className="space-y-3 border-t border-hairline pt-3">
            <div className="grid grid-cols-2 gap-3">
              <MetricReadout
                label="Dimensions"
                value={`${activeItem.outWidth}×${activeItem.outHeight}`}
              />
              <MetricReadout
                label="Output size"
                value={formatBytes(activeItem.outputBlob.size)}
                tone="savings"
              />
            </div>

            <div className="space-y-2">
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
                      "photo-compress"
                    )
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[10px] border border-chip-border bg-chip px-3 text-[12px] font-medium text-ink transition-colors hover:border-[#D93829] hover:text-[#D93829]"
                >
                  <span>Photo Compress</span>
                  <CaretRight size={11} weight="bold" />
                </button>
              </div>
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
