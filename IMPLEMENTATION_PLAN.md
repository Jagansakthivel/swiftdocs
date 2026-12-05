# SwiftDocs V2 — Spatial Paper Studio: Implementation Plan

## Baseline Repository Audit (Phase A)

- **Repository**: `https://github.com/Jagansakthivel/swiftdocs`
- **Branch**: `feature/spatial-paper-studio` (branched from `main`, clean working tree)
- **Stack**: React 18.3.1, Vite 5.4.21, Tailwind CSS 3.4.15, Phosphor Icons React 2.1.10
- **Document Engines**:
  - `pdfjs-dist` (`^3.11.174`) — PDF rendering & text extraction
  - `pdf-lib` (`^1.17.1`) — PDF creation, merge, split, reorder, flatten, watermark, sign
  - `@pdfsmaller/pdf-encrypt-lite` (`^1.2.0`) — PDF encryption/protection
  - `mammoth` (`^1.8.0`), `docx` (`^9.16.0`), `html2pdf.js` (`^0.10.2`) — DOCX ↔ PDF
  - `fflate` (`^0.8.3`) — ZIP bundling for batch outputs
- **15 Preserved Tools (`src/tools/*.jsx`)**:
  1. `PdfCompressor.jsx` (`pdf-compress`) — 3 discrete presets: `light` (scale 1.5, quality 0.8), `balanced` (scale 1.15, quality 0.6), `extreme` (scale 0.9, quality 0.4)
  2. `PdfMerger.jsx` (`pdf-merge`)
  3. `PdfSplitter.jsx` (`pdf-split`)
  4. `DocxToPdf.jsx` (`docx-to-pdf`)
  5. `ImagesToPdf.jsx` (`images-to-pdf`)
  6. `PhotoCompressor.jsx` (`photo-compress`)
  7. `PdfToImages.jsx` (`pdf-to-images`)
  8. `PdfOrganizer.jsx` (`pdf-reorder`)
  9. `PhotoConverter.jsx` (`photo-convert`)
  10. `PdfSigner.jsx` (`pdf-sign`)
  11. `PdfFlattener.jsx` (`pdf-flatten`)
  12. `PdfUnlocker.jsx` (`pdf-unlock`)
  13. `PdfProtector.jsx` (`pdf-protect`)
  14. `PdfWatermark.jsx` (`pdf-watermark`)
  15. `PdfRenamer.jsx` (`pdf-rename`)
- **Theme Persistence**: `Navbar.jsx` reads/writes `localStorage.getItem("swiftdocs-theme")` (`"dark"` | `"light"`) and toggles `.dark` on `document.documentElement`, defaulting to `prefers-color-scheme: dark`.
- **File Ingestion & Staged Files**: `App.jsx` provides `StagedFilesContext` (`stagedFiles`, `clearStagedFiles`), hash-based routing (`#pdf-compress`, etc.), and `handleQuickFiles` auto-routing.
- **Offline / Service Worker**: `public/sw.js` (`CACHE_NAME = "swiftdocs-offline-v1"`) caches core shell, JS bundles, PDF worker, CSS, and Google Fonts with cache-first + background update.
- **Verified Author Links (`Footer.jsx`)**:
  - GitHub: `https://github.com/Jagansakthivel`
  - LinkedIn: `https://www.linkedin.com/in/jagan-sakthivel-dev/`
- **Baseline Build (`npm run build`)**: Passed in 8.51s (exit code 0). No test script defined in `package.json`.

## Regression Risk Inventory

1. **Tool State Isolation**: Existing tools manage their own `file` state and `Dropzone` input; transitioning to shared `DocumentSessionContext` must preserve standalone fallback and avoid breaking any of the 15 tools.
2. **Compression Engine Presets**: `PdfCompressor.jsx` only supports 3 discrete presets (`light`, `balanced`, `extreme`). Desktop slider/selector must map cleanly to these 3 presets without fabricating intermediate levels.
3. **PDF.js Worker & Memory**: Must properly `destroy()` PDF.js `loadingTask` / `pdf` instances and revoke `URL.createObjectURL` handles when switching documents or unmounting.
4. **Offline / Service Worker**: `public/sw.js` must continue caching all new assets and fonts without breaking offline load.

## Phased Delivery Plan

- **Phase A — Foundation**: Tokens (`tokens.css`), font setup (Inter + Newsreader + Geist Mono / fallback), `DocumentSessionContext`, `StudioShell` responsive layout (`>=768px` desktop, `<768px` mobile, `100dvh`, safe areas).
- **Phase B — Intake & Navigation**: Studio Header (signal-red mark, wordmark, interactive Local-only popover, theme toggle, info/shortcuts popover), Empty Studio (physical A4 intake sheet, sample PDF, paste, drag-over lift, empty-state attribution), Floating Command Dock, searchable Tool Drawer (`More`), `Ctrl/Cmd+K` Command Palette.
- **Phase C — Document Workspace**: Desktop horizontal proof spread (PDF.js real previews, pan/zoom, fit-to-canvas with 320px inspector clearance), Mobile single-page canvas (swipe, prev/next, page overview, bottom-pinned sheet).
- **Phase D — Compression Vertical Slice**: Right inspector / mobile bottom sheet, discrete preset mapping, real progress, Split Loupe before/after comparison, Export & workflow chaining (`Continue in Protect PDF / Split`).
- **Phase E — All Remaining Utilities**: Adapter integration for all remaining 14 tools inside the shared studio shell.
- **Phase F — Polish**: Framer Motion / Motion transitions, `prefers-reduced-motion`, WCAG AA accessibility, memory cleanup, offline parity.
- **Phase G — Verification**: Playwright + Chrome DevTools verification across all 8 viewports, light/dark modes, all 15 tools, console/network checks, `DESIGN_CONFORMANCE.md`, `REGRESSION_REPORT.md`.

## Reference Access Note

- Figma MCP (`figma_figma`) is authenticated as `jagansakthi979@gmail.com`, which currently has View-only access on file `mqYjZRBgCzUfPWGUzY7neQ`, causing `get_design_context`, `get_screenshot`, and `get_metadata` to return an edit-access error. Visual inspection of F1–F3 and M1–M4 is blocked pending editor permission or provided screenshots.
