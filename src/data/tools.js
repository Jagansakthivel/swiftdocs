import {
  FileArrowDown,
  ImageSquare,
  ArrowsMerge,
  Scissors,
  ListNumbers,
  LockOpen,
  LockKey,
  Textbox,
  ArrowsLeftRight,
  Images,
  FileImage,
  Resize,
  Stamp,
  Signature,
  TextAa,
} from "@phosphor-icons/react";

import CompressionInspector from "../components/CompressionInspector";
import MergePdfStudio from "../components/tools/MergePdfStudio";
import SplitPdfStudio from "../components/tools/SplitPdfStudio";
import DocxToPdfStudio from "../components/tools/DocxToPdfStudio";
import ImagesToPdfStudio from "../components/tools/ImagesToPdfStudio";
import PhotoCompressorStudio from "../components/tools/PhotoCompressorStudio";
import PdfToImagesStudio from "../components/tools/PdfToImagesStudio";
import ReorderPdfStudio from "../components/tools/ReorderPdfStudio";
import ResizeConvertStudio from "../components/tools/ResizeConvertStudio";
import SignPdfStudio from "../components/tools/SignPdfStudio";
import FlattenScrubStudio from "../components/tools/FlattenScrubStudio";
import UnlockPdfStudio from "../components/tools/UnlockPdfStudio";
import ProtectPdfStudio from "../components/tools/ProtectPdfStudio";
import WatermarkPdfStudio from "../components/tools/WatermarkPdfStudio";
import BatchRenamerStudio from "../components/tools/BatchRenamerStudio";

// Register each tool once with the component actually used by the workspace.
// "pdf-canvas" hosts an inspector beside the shared PDF preview; "studio"
// renders a standalone studio; "utility" is a framed, file-optional tool.
export const TOOLS = [
  {
    id: "pdf-compress",
    title: "Compress PDF",
    shortTitle: "Compress",
    category: "pdf",
    description:
      "Reduce heavy PDF file sizes with Light, Balanced, or Extreme presets while preserving text sharpness.",
    accepts: [".pdf"],
    icon: FileArrowDown,
    component: CompressionInspector,
    workspace: "pdf-canvas",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-merge",
    title: "Merge PDF",
    shortTitle: "Merge",
    category: "pdf",
    description:
      "Combine multiple PDF documents into one file and reorder individual pages visually.",
    accepts: [".pdf"],
    icon: ArrowsMerge,
    component: MergePdfStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
  {
    id: "pdf-split",
    title: "Split & Extract",
    shortTitle: "Split",
    category: "pdf",
    description:
      "Extract specific page ranges or burst every page into separate downloadable PDFs.",
    accepts: [".pdf"],
    icon: Scissors,
    component: SplitPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "docx-to-pdf",
    title: "DOCX ↔ PDF",
    shortTitle: "Convert",
    category: "convert",
    description:
      "Convert Word documents to clean A4 PDFs or pull editable text out of existing PDFs.",
    accepts: [".docx", ".pdf"],
    icon: ArrowsLeftRight,
    component: DocxToPdfStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
  {
    id: "images-to-pdf",
    title: "Images to PDF",
    shortTitle: "Images → PDF",
    category: "convert",
    description:
      "Assemble JPG, PNG, or WebP scans into a multi-page PDF with custom margins.",
    accepts: [".jpg", ".jpeg", ".png", ".webp"],
    icon: Images,
    component: ImagesToPdfStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
  {
    id: "photo-compress",
    title: "Photo Compressor",
    shortTitle: "Photo Compress",
    category: "image",
    description:
      "Shrink JPG, PNG, or WebP files by quality percentage or target an exact KB size limit.",
    accepts: [".jpg", ".jpeg", ".png", ".webp"],
    icon: ImageSquare,
    component: PhotoCompressorStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
  {
    id: "pdf-to-images",
    title: "PDF to Images",
    shortTitle: "PDF → Images",
    category: "convert",
    description:
      "Render PDF pages into high-DPI JPG, PNG, or WebP images individually or as a ZIP.",
    accepts: [".pdf"],
    icon: FileImage,
    component: PdfToImagesStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-reorder",
    title: "Reorder & Rotate",
    shortTitle: "Reorder",
    category: "pdf",
    description:
      "Drag and drop thumbnails to reorder, rotate, duplicate, or delete PDF pages visually.",
    accepts: [".pdf"],
    icon: ListNumbers,
    component: ReorderPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "photo-convert",
    title: "Resize & Convert",
    shortTitle: "Resize",
    category: "image",
    description:
      "Convert between WebP, PNG, and JPG or scale photos to exact pixel dimensions.",
    accepts: [".jpg", ".jpeg", ".png", ".webp"],
    icon: Resize,
    component: ResizeConvertStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
  {
    id: "pdf-sign",
    title: "Sign PDF",
    shortTitle: "Sign",
    category: "pdf",
    description:
      "Draw, type, or upload your signature and stamp it onto any page locally.",
    accepts: [".pdf"],
    icon: Signature,
    component: SignPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-flatten",
    title: "Flatten & Scrub",
    shortTitle: "Flatten",
    category: "pdf",
    description:
      "Lock fillable form fields permanently and strip hidden author metadata.",
    accepts: [".pdf"],
    icon: Stamp,
    component: FlattenScrubStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-unlock",
    title: "Unlock PDF",
    shortTitle: "Unlock",
    category: "pdf",
    description:
      "Remove password protection and printing or copying restrictions from a PDF.",
    accepts: [".pdf"],
    icon: LockOpen,
    component: UnlockPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-protect",
    title: "Protect PDF",
    shortTitle: "Protect",
    category: "pdf",
    description:
      "Encrypt a PDF with a password so it cannot be opened without authorization.",
    accepts: [".pdf"],
    icon: LockKey,
    component: ProtectPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-watermark",
    title: "Watermark & Page Numbers",
    shortTitle: "Watermark",
    category: "pdf",
    description:
      "Stamp diagonal text watermarks and automatic page numbers across every page of a PDF.",
    accepts: [".pdf"],
    icon: TextAa,
    component: WatermarkPdfStudio,
    workspace: "studio",
    mobileDock: "when-active",
    requiredExtension: "pdf",
  },
  {
    id: "pdf-rename",
    title: "Batch File Renamer",
    shortTitle: "Batch Rename",
    category: "image",
    description:
      "Rename dozens of PDFs, docs, or images at once with custom prefixes and export as ZIP.",
    accepts: ["*"],
    icon: Textbox,
    component: BatchRenamerStudio,
    workspace: "studio",
    mobileDock: "with-files",
  },
];

const toolsById = new Map(TOOLS.map((tool) => [tool.id, tool]));

export function getToolById(id) {
  return toolsById.get(id) ?? null;
}

export const TOOL_CATEGORIES = [
  { id: "all", label: "All Tools" },
  { id: "pdf", label: "PDF Suite" },
  { id: "convert", label: "Converters" },
  { id: "image", label: "Images & Batch" },
];

export const DESKTOP_DOCK_IDS = [
  "pdf-merge",
  "pdf-split",
  "pdf-compress",
  "docx-to-pdf",
  "pdf-sign",
];

export const MOBILE_DOCK_IDS = [
  "pdf-merge",
  "pdf-split",
  "pdf-compress",
  "docx-to-pdf",
];

export const AUTHOR_LINKS = {
  github: "https://github.com/Jagansakthivel",
  linkedin: "https://www.linkedin.com/in/jagan-sakthivel-dev/",
};
