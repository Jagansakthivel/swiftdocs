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

import PdfCompressor from "../tools/PdfCompressor";
import PhotoCompressor from "../tools/PhotoCompressor";
import PdfMerger from "../tools/PdfMerger";
import PdfSplitter from "../tools/PdfSplitter";
import PdfOrganizer from "../tools/PdfOrganizer";
import PdfSigner from "../tools/PdfSigner";
import PdfFlattener from "../tools/PdfFlattener";
import PdfUnlocker from "../tools/PdfUnlocker";
import PdfProtector from "../tools/PdfProtector";
import PdfRenamer from "../tools/PdfRenamer";
import DocxToPdf from "../tools/DocxToPdf";
import ImagesToPdf from "../tools/ImagesToPdf";
import PdfToImages from "../tools/PdfToImages";
import PhotoConverter from "../tools/PhotoConverter";
import PdfWatermark from "../tools/PdfWatermark";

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
    component: PdfCompressor,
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
    component: PdfMerger,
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
    component: PdfSplitter,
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
    component: DocxToPdf,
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
    component: ImagesToPdf,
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
    component: PhotoCompressor,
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
    component: PdfToImages,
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
    component: PdfOrganizer,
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
    component: PhotoConverter,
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
    component: PdfSigner,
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
    component: PdfFlattener,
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
    component: PdfUnlocker,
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
    component: PdfProtector,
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
    component: PdfWatermark,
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
    component: PdfRenamer,
  },
];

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
