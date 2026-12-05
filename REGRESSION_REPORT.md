# SwiftDocs V2 — Batch 1 Regression & Validation Report

## Build Verification

- **Batch 1 Production Build (`feature/spatial-paper-studio`)**: `npm run build` passed in `10.54s` (exit code `0`, `6020` modules transformed).

## Batch 1 End-to-End Workflow (`T05 Images to PDF → T01 Compress PDF → Protect PDF`)

Verified in browser (`http://localhost:5173/`) with **0 console errors**:

1. **Image Import & Reordering (`1440×900`, Light)**:
   - Uploaded `plate-01.png`, `plate-02.png`, `plate-03.png` -> auto-routed to `#images-to-pdf` with `3 images` (`3 pages · 21.65 KB`) and `Convert` dock active (`aria-pressed="true"`).
   - Reordered `plate-01.png` right -> verified order: `plate-02.png` (`01`), `plate-01.png` (`02`), `plate-03.png` (`03`).
   - Selected `Large margin` under `Page margin`.
2. **PDF Conversion & Preview**:
   - Clicked `Convert 3 images` -> `Export ready` (`Output size: 15.3 KB`, `Pages: 3`, `SwiftDocs_Images.pdf`), rendered all 3 real PDF pages on canvas.
3. **Workflow Chaining (`Continue in → Compress PDF`)**:
   - Clicked `Compress PDF` -> navigated to `#pdf-compress` with header `SwiftDocs_Images.pdf` (`3 pages / 15.3 KB`) and zero stale `.png` filenames.
4. **Compression, Larger-Output Guard, Split Loupe & Protect Chaining**:
   - Compressed with `Balanced` -> `Original: 15.3 KB`, `Output: 27.91 KB` (`+82% larger`), displayed `"Original is smaller · Keep original recommended"` and `"Keep smaller original"` CTA.
   - Switched to `Split Loupe` -> verified `ORIGINAL` vs `COMPRESSED` comparison slider.
   - Clicked `Keep smaller original` (downloaded `SwiftDocs_Images.pdf`), then clicked `Protect PDF` under `Continue in` -> navigated to `#pdf-protect` with `SwiftDocs_Images-compressed.pdf` (`3 pages · 27.91 KB`) staged.
5. **Responsive & Theme Matrix**:
   - `1440×900` (Light): Verified `T05_desktop` & `T01_desktop`.
   - `768×1024` (Dark): Verified `#pdf-compress` with `SwiftDocs-Studio-Sample.pdf` (`997.04 KB`), `body` width `768px`. Fixed bottom-left zoom control overlap with floating dock (`bottom-[104px] left-5 lg:bottom-5 lg:left-7`).
   - `390×844` (Light): Verified `T05_mobile` & `T01_mobile` with bottom sheet open and floating dock hidden (`0` dock elements).
   - `320×568` (Light): Verified `body` width `320px` (no horizontal overflow) on `#pdf-compress` and Empty Studio.

## Known Limitations

- Batches 2–4 (remaining 13 tools) still use their legacy tool components inside the studio shell until their respective batches are executed.
- Native `<select>` in Linux headless Chromium displays a small native triangle alongside the custom chevron.
