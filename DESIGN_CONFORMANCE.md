# SwiftDocs V2 — Design Conformance Report

## Reference Access Status

- **Figma File**: `mqYjZRBgCzUfPWGUzY7neQ` (`F1: 9-232`, `F2: 9-274`, `F3: 9-396`, `M1: 15-337`, `M2: 15-373`, `M3: 15-430`, `M4: 15-496`)
- **Status**: **Blocked on Figma MCP account mismatch**. `figma_figma` MCP remained authenticated as `jagansakthi979@gmail.com` (View-only access on `mqYjZRBgCzUfPWGUzY7neQ`), so `get_design_context`, `get_screenshot`, and `get_metadata` could not inspect the 7 frames directly.
- **Conformance Basis**: Implemented strictly against the explicit specifications in the Master Engineering Directive (tokens, typography, geometry, motion, layout, and interaction rules). Pixel-level visual comparison against Figma F1–F3 and M1–M4 cannot be claimed until Figma MCP is reconnected with `jagan.240031@cce.ritchennai.edu.in` or reference screenshots are provided.

## Token & Typography Conformance

- **Light Theme**: Desk `#EDEAE4`, Paper `#FCFBF9`, Floating `#FFFFFF`, Primary ink `#141413`, Secondary ink `#5C5A55`, Attribution `#6E6B64`, Signal red `#D93829`, Hairlines `rgba(0,0,0,0.08)` (`src/styles/tokens.css`).
- **Dark Theme**: Desk `#121110`, Floating `#1C1B19`, Border `#2E2C29`, Primary ink `#F4F2ED`, Attribution `#8E8B84`, Secondary chip `#262522`, Secondary chip border `#363430`, Savings indicator `#34C759`. Uploaded documents preserve original paper colors (`#FCFBF9`).
- **Typography**: `Inter`, `Newsreader`, and `Geist Mono` loaded via Google Fonts in `index.html` as the approved fallback for licensed `PP Neue Montreal` and `PP Editorial New`, with `tabular-nums` on sizes, page indices, percentages, and dimensions.
- **Font Licensing**: No commercial or pirated font files were downloaded or bundled.

## Layout & Component Conformance

- **Header (`StudioHeader.jsx`)**: Signal-red document mark, `SwiftDocs` wordmark, interactive `Local only` popover explaining browser-local JS/Canvas/PDF.js/pdf-lib processing, theme toggle, `⌘K` trigger, and `280px` / `14px`-radius info & shortcuts popover with verified GitHub and LinkedIn links.
- **Empty Studio (`EmptyStudio.jsx`)**: Centered physical A4 sheet (`max-w-[410px]`), `PRIVATE WORKSPACE.`, `Drop a document to begin.`, `Browse files`, `Try sample PDF` (generates real 3-page A4 PDF via `pdf-lib`), `Ctrl/Cmd+V` paste hint, `210 × 297 mm` metadata, spring drag-over lift (`stiffness: 420, damping: 32`), and empty-state-only attribution (`Files never leave your device · Built by Jagan ↗`).
- **Floating Dock (`FloatingDock.jsx`)**: Capsule dock with `Merge · Split · Compress · Convert · Sign · More` on desktop (`>=768px`) and `Merge · Split · Compress · Convert · More` on mobile (`<768px`), `44px` minimum targets, `layoutId` active pill, and slide-down exit when mobile inspector sheet is open.
- **Document Canvas & Split Loupe (`DocumentCanvas.jsx`, `SplitLoupe.jsx`)**: Horizontal proof spread with `320px` right inspector clearance on desktop, single-page swipe + prev/next + page overview on mobile, and genuine before/after rendered PDF comparison in Split Loupe (`Original` / `Compressed` labels `12px` above document, accessible `role="slider"`).
- **Compression Inspector & Chaining (`CompressionInspector.jsx`)**: Discrete `Light` / `Balanced` / `Extreme` presets preserved from `PdfCompressor.jsx`, honest output metrics (including reporting when output is larger than input), `Download PDF`, and direct Blob chaining to `Protect PDF` and `Split`.
