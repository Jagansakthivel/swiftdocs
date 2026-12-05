# SwiftDocs V2 — Regression & Verification Report

## Build Verification

- **Baseline Build (`main` -> `feature/spatial-paper-studio`)**: `npm run build` passed in `8.51s` (exit code `0`).
- **Post-Implementation Build (`feature/spatial-paper-studio`)**: `npm run build` passed in `9.68s` (exit code `0`, `6014` modules transformed).

## Browser Verification (`http://localhost:5173/`)

Verified via Playwright-backed browser subagent with **0 console errors** across tested flows:

1. **Desktop Empty Studio (`1440×900`, Light Mode)**:
   - Verified `PRIVATE WORKSPACE.`, `Drop a document to begin.`, `Browse files`, `Try sample PDF`, and `Files never leave your device` attribution.
2. **Sample PDF & 3-Page Proof Spread (`1440×900`)**:
   - Clicking `Try sample PDF` generated `SwiftDocs-Studio-Sample.pdf` (`4.01 KB`, `3p`) and rendered all 3 pages (`01`, `02`, `03`) side by side.
3. **Compression Inspector & Split Loupe (`1440×900`)**:
   - Clicking `Compress` in the floating dock opened the `320px` right inspector (`x: 1104`, `y: 64`).
   - Running `Compress PDF` produced `Export ready` (`4.01 KB` -> `83.57 KB`, `+1984%`, `3` pages, `Ready to save`).
   - Switching to `Split Loupe` rendered `Original` and `Compressed` labels above the page and the interactive `role="slider"` (`aria-valuenow="50"`).
4. **Workflow Chaining (`1440×900`)**:
   - Clicking `Protect PDF` under `Continue in` navigated to `#pdf-protect` with `SwiftDocs-Studio-Sample-compressed.pdf` (`3 pages · 83.57 KB`) staged in session.
5. **Dark Mode & Mobile Drawer (`390×844`)**:
   - Toggled dark mode (`<html class="dark">`), resized to `390×844`, opened `More` drawer, verified all 15 tools and developer credits (`Built by Jagan`, GitHub, LinkedIn), and verified `390px` viewport width with no horizontal body shift.
   - **Defect Found & Fixed**: Active category pill in `ToolDrawer.jsx` had low contrast in dark mode (`bg-ink text-floating`) and semi-transparent drawer surface; updated to `bg-[#141413] text-white dark:bg-[#F4F2ED] dark:text-[#121110]` and solid `bg-white dark:bg-[#1C1B19]`.

## Scope & Remaining Verification

- **Tested Viewports**: `1440×900` (light) and `390×844` (dark).
- **Not Yet Tested in Browser**: Remaining 6 matrix viewports (`320×568`, `360×800`, `430×932`, `768×1024`, `1024×768`, `1920×1080`), offline service-worker reload test, and individual E2E fixture runs for the remaining 13 tools (all 15 tools remain wired via `src/data/tools.js` and `StagedFilesContext`).
- **Figma Visual Comparison**: Pending Figma MCP re-authentication as `jagan.240031@cce.ritchennai.edu.in`.
