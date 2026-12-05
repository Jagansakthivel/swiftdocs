# SwiftDocs V2 — Visual Discrepancy & Design Conformance Report

## Core Workspace (`F1–F3`, `M1–M4`)

Verified in `design-audit/after/` (`F1.png`–`F3.png`, `M1.png`–`M4.png`, `M_320x568.png`, `More_Drawer.png`).

---

## Batch 1 Conformance (`T05 Images to PDF` & `T01 Compress PDF`)

### References Inspected
- `design-handoff-v2/references/T05-desktop.png` & `T05-mobile.png`
- `design-handoff-v2/references/T01-desktop.png` & `T01-mobile.png`

### Captured Batch 1 Screenshots (`design-audit/batch1/`)
- `design-audit/batch1/T05_desktop.png` (`1440×900`, light)
- `design-audit/batch1/T05_mobile.png` (`390×844`, light)
- `design-audit/batch1/T01_desktop.png` (`1440×900`, light)
- `design-audit/batch1/T01_mobile.png` (`390×844`, light)

### Reference vs. Implementation Comparison

| Utility | Reference (`T05` / `T01`) | Batch 1 Implementation | Notes / Minor Differences |
| :--- | :--- | :--- | :--- |
| **T05 Images to PDF** | `IMAGE / PAGE PROOF` cards on desk, `01`–`03` stamps below cards, `320px` right inspector (`Output filename`, `Page layout`, `Page margin`, `+ Add images`, `Convert 3 images`), mobile single-proof + bottom sheet with dock hidden. | `ImagesToPdfStudio.jsx` renders `IMAGE / PAGE PROOF` cards with live margin padding, accessible `←` / `→` / `Trash` controls, `Convert` dock indicator active, and mobile `Image overview` + bottom sheet (`max-h-[78dvh]`, dock hidden). | Native `<select>` in Linux headless Chromium shows a small system triangle alongside the custom `CaretDown` chevron. |
| **T01 Compress PDF** | 3-page PDF spread / mobile single page, `Quality` segmented tabs (`Light | Balanced | Extreme`), `Original` & `Output: Pending` (`Calculated after processing`), `Preview mode` (`Pages | Split Loupe`), `Compress PDF` CTA. | `CompressionInspector.jsx` unified via `StudioInspector` + `SegmentedTabs`; discloses lossy rasterization before processing and offers `"Keep smaller original"` when output exceeds input. | Matches `T01` layout & controls; `Split Loupe` remains disabled until real compressed output exists. |
| **768×1024 Tablet** | Unobstructed canvas + inspector. | Fixed bottom-left zoom controls (`bottom-[104px] left-5 lg:bottom-5 lg:left-7`) so they clear the `620px` dock on `768px` viewports. | Resolved after initial tablet check. |

## Remaining Legacy Routes (Queued for Batches 2–4)
- `T02` Merge, `T03` Split, `T04` DOCX ↔ PDF, `T06` Photo Compressor, `T07` PDF to Images, `T08` Reorder & Rotate, `T09` Resize & Convert, `T10` Sign PDF, `T11` Flatten & Scrub, `T12` Unlock PDF, `T13` Protect PDF, `T14` Watermark & Page Numbers, `T15` Batch File Renamer.
