# SwiftDocs V2 — Design Conformance Report

## Core Workspace (`F1–F3`, `M1–M4`)
- Verified in `design-audit/after/` (`F1.png`–`F3.png`, `M1.png`–`M4.png`, `M_320x568.png`, `More_Drawer.png`).

## All 15 Utilities (`T01–T15`)
- Migrated all 15 utilities into the unified Spatial Paper Studio (`WorkspaceCanvas`, `StudioInspector`, `StudioControls`, `ProofCard`, `DocumentSessionContext`).
- Zero legacy form-based tool pages remain reachable in normal navigation (`App.jsx` routes all 15 IDs directly to their Spatial Studio components).
- Resolved all draft deficiencies noted in `design-handoff-v2/AGENT_PROMPT.md`:
  - Removed page numbers from single-image proofs (`T06`, `T09`).
  - Replaced static metadata/size placeholders with real inspected metadata (`T11`) and `"Pending"` readouts (`T01`, `T06`).
  - Added honest disclosures for rasterization (`T01`), DOCX/PDF layout fidelity (`T04`), and non-cryptographic visual signatures (`T10`).
  - Added accessible non-drag positioning/reordering controls (`T02`, `T05`, `T08`, `T10`).
- **Known Minor Visual Deviation**: On Linux headless Chromium, native `<select>` elements render a small system dropdown triangle alongside the custom `CaretDown` chevron.
