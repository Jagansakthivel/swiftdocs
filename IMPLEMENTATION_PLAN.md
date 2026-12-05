# SwiftDocs Studio — 15-Utility Design-to-Code Implementation Plan

**Branch**: `feature/spatial-paper-studio`  
**Authoritative Spec**: `design-handoff-v2/AGENT_PROMPT.md` + 30 PNGs in `design-handoff-v2/references/` (`T01`–`T15` desktop `1440×900` & mobile `390×844`) + 7 locked core frames (`F1–F3`, `M1–M4`).

> **Gate**: Presentation-layer edits are paused pending user approval of this plan and the refined utility designs.

---

## 1. Shared Presentation & Session Architecture

To eliminate all legacy form-based tool pages and unify every entry path (Floating Dock, `More` drawer, `Ctrl/Cmd+K` Command Palette, URL hash, file drop/paste, and Blob chaining):

1. **Shared Primitives (`src/components/studio/`)**:
   - `WorkspaceCanvas.jsx`: Unified header (`title`, monospace metadata subtitle), desktop zoom/pan bar (`- 100% + / Fit to canvas`), `320px` right inspector clearance, and adaptive canvas slot (PDF spread, multi-doc grouped spread, image proof, side-by-side comparison, locked-document card, or editorial file list).
   - `StudioInspector.jsx`: Shared `320px` (`20px` radius) desktop right inspector and `max-h-[78dvh]` (`24px` upper corners) mobile bottom sheet with scrollable body, sticky centered primary CTA, `"Local processing"` caption, `2px` signal-red progress hairline, and anchored Export + `Continue in` chaining state.
   - `StudioControls.jsx`: Typed, accessible controls (`SegmentedTabs`, `StudioInput`, `StudioSelect`, `StudioToggle`, `StudioSlider`, `ActionButtonGroup`, `MetricReadout`, `PasswordInput` with Show/Hide) with `44px` minimum targets.
   - `ProofCard.jsx`: Reusable physical paper/image proof card (`#FCFBF9` paper, `#141413` ink, selection ring, page/file index below card).

2. **Session & Continuity Rules**:
   - Single `DocumentSessionContext` owns `documents`, `activeDocument`, `activeToolId`, `output`, `processing`, `error`, and `chainFilesToTool`.
   - Switching tools preserves active documents; warn before discarding unsaved `output`.
   - Clean up `URL.createObjectURL` handles, PDF.js `pdfDoc.destroy()` / `loadingTask.destroy()`, and cancelled render tasks on unmount/document change.
   - Draft deficiencies noted in `AGENT_PROMPT.md` (e.g., removing page numbers on single-image proofs in T06, never hardcoding illustrative sizes/estimates, preserving all real engine settings even when omitted from draft PNGs) are explicitly resolved.

---

## 2. Per-Tool Migration Matrix (T01–T15)

| ID | Tool | Dock Slot | Canvas Presentation | Inspector / Sheet Controls | Existing Engine & Continuity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | **Compress PDF** | `Compress` | 3-page PDF spread / mobile single page + `Split Loupe` (`ORIGINAL` / `COMPRESSED`, `12px` above page, `role="slider"`). | `Quality` (`Light` / `Balanced` / `Extreme`), `Original` & `Output` (`Pending` until run), `Preview mode` (`Pages` / `Split Loupe`), `"Keep smaller original"` guard if output grows. Disclose rasterization & lost text/links/forms. | `PdfCompressor` (`pdfjs-dist` + `pdf-lib`); chains → `Protect PDF`, `Split`. |
| **T02** | **Merge PDF** | `Merge` | Multi-doc proof spread grouped by source filename (`doc-1.pdf · 3 pages`, `doc-2.pdf · 3 pages`). | `Document sequence` count, `Output filename` input, `+ Add PDF` action, drag/accessible reorder list. | `PdfMerger` (`pdf-lib`); chains → `Compress`, `Protect`, `Split`. |
| **T03** | **Split & Extract** | `Split` | PDF spread with clickable page selection (signal-red ring + `01 · Selected` stamp). | `Mode` select (`Extract selected` / `Burst all as ZIP`), `Page range` input, `Output filename` input, `Extract N pages` CTA. | `PdfSplitter` (`pdf-lib` + `fflate`); chains → `Protect`, `Compress`, `Watermark`. |
| **T04** | **DOCX ↔ PDF** | `Convert` | Single proof preview (when DOCX→PDF HTML preview is available) or PDF page count proof; never fabricate Word layout. | `Direction` tabs (`DOCX → PDF` / `PDF → DOCX`), `Output filename` input, honest `"Text / layout fidelity varies"` disclosure, `Convert document` CTA. | `DocxToPdf` (`mammoth` + `html2pdf.js` + `docx` + `pdfjs-dist`); chains → `Compress`. |
| **T05** | **Images to PDF** | `Convert` / `More` | Distinct real `IMAGE / PAGE PROOF` cards (`plate-01.jpg`, etc.) with ordering/add/remove controls. | `Output filename`, `Page layout` select, `Page margin` select, `+ Add images`, `Convert N images` CTA. Registers generated PDF as active output. | `ImagesToPdf` (`pdf-lib`); chains → `Compress`, `Protect`, `Watermark`. |
| **T06** | **Photo Compressor** | `More` | Side-by-side `ORIGINAL` and `OUTPUT PREVIEW` image proofs (**no page numbers** on single-image proofs). | `Compression mode` (`Quality` / `Target size`), `Quality` slider or target KB input, `Output format` select, `Original` & `Output` (`Pending` until run). | `PhotoCompressor` (HTML5 Canvas); chains → `Images to PDF`, `Resize & Convert`. |
| **T07** | **PDF to Images** | `More` | PDF spread with selectable pages agreeing with `Page range`. | `Page range` select/input, `Image format` (`PNG`/`JPG`/`WebP`), `Resolution` (`DPI`), `Download` (`Images` / `ZIP`), `Export N images` CTA. | `PdfToImages` (`pdfjs-dist` + `fflate`); chains → `Photo Compressor`. |
| **T08** | **Reorder & Rotate** | `More` | Direct canvas selection with floating quick actions (`↺ -90°`, `↻ +90°`, `Duplicate`, `Remove`) + keyboard/drag reorder. | `Selected page` indicator, `Rotation` buttons, `Page actions` buttons, `Output filename`, `Save document` CTA. | `PdfOrganizer` (`pdf-lib`); chains → `Watermark`, `Compress`, `Protect`. |
| **T09** | **Resize & Convert** | `More` | Real image proof with horizontal (`← W px →`) and vertical (`↕ H px`) dimension guides (**no page numbers**). | Paired `Width` × `Height` inputs, `Lock aspect ratio` toggle, `Output format` select (`WebP`/`PNG`/`JPG`), `Resize & convert` CTA. | `PhotoConverter` (HTML5 Canvas + `fflate`); chains → `Images to PDF`, `Photo Compressor`. |
| **T10** | **Sign PDF** | `Sign` | PDF page proof with live signature overlay, 4 corner resize handles, and accessible keyboard/nudge placement controls. | `Signature` tabs (`Draw` / `Type` / `Upload`), signature editor/preview, `Placement` readout, `Output filename`, `Save signed PDF` CTA. Disclose visual (non-cryptographic) signature. | `PdfSigner` (`pdf-lib` + Canvas); chains → `Protect`, `Flatten`. |
| **T11** | **Flatten & Scrub** | `More` | PDF proof + real `Inspection summary` card (actual detected metadata keys & interactive form field count). | `Flatten form fields` toggle, `Remove metadata` toggle, detected metadata readout, irreversible-change warning, `Output filename`, `Apply cleanup` CTA. | `PdfFlattener` (`pdf-lib`); chains → `Protect`, `Compress`. |
| **T12** | **Unlock PDF** | `More` | Centered `Locked document` A4 card until authorized password succeeds, then switches to real PDF preview. | `Document password` input with `Show`/`Hide`, `"Use only authorized files"` notice, `Output filename`, `Unlock document` CTA. | `PdfUnlocker` (`pdfjs-dist` + `pdf-lib`); chains → `Split`, `Compress`. |
| **T13** | **Protect PDF** | `More` | Real PDF page proof. | `Password` & `Confirm password` inputs with `Show`/`Hide`, validation, `Output filename`, `Protect PDF` CTA. | `PdfProtector` (`@pdfsmaller/pdf-encrypt-lite`); standalone export. |
| **T14** | **Watermark & Page Numbers** | `More` | PDF proof with live watermark (`DRAFT`) or page-number overlay preview. | `Mode` tabs (`Watermark` / `Page numbers`), `Text`, `Position`, `Opacity` slider, page-targeting options, `Apply` CTA. | `PdfWatermark` (`pdf-lib`); chains → `Compress`, `Protect`. |
| **T15** | **Batch File Renamer** | `More` | Editorial `ORIGINAL NAME → NEW NAME` list rows with collision/duplicate feedback. | `Naming rule` select, `Prefix` input, `Start number` input, `Keep extensions` toggle, add/remove files, `Download renamed files` (ZIP) CTA. | `PdfRenamer` (`fflate`); standalone ZIP export. |

---

## 3. Execution Sequence (Pending Approval)

1. **Batch 1 (Vertical Slice)**: Build shared `WorkspaceCanvas`, `StudioInspector`, `StudioControls`, and migrate **T05 Images to PDF → T01 Compress PDF** chaining; verify against `T05` & `T01` PNGs.
2. **Batch 2 (PDF Structure & Conversion)**: Migrate **T02 Merge**, **T03 Split**, **T08 Reorder & Rotate**, **T04 DOCX ↔ PDF**, **T07 PDF to Images**.
3. **Batch 3 (Image Processing & File Ops)**: Migrate **T06 Photo Compressor**, **T09 Resize & Convert**, **T15 Batch File Renamer**.
4. **Batch 4 (Editing & Security)**: Migrate **T10 Sign**, **T11 Flatten & Scrub**, **T12 Unlock**, **T13 Protect**, **T14 Watermark & Page Numbers**.
5. **Final Verification**: Test all 15 utilities across `1440×900`, `768×1024`, `390×844`, and `320×568` in light & dark modes, validate downloaded outputs, verify `sw.js` production offline behavior, and update `DESIGN_CONFORMANCE.md` & `REGRESSION_REPORT.md`.
