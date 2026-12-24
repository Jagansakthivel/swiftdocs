# SwiftDocs

**PDF and document tools that never leave your device.**

[Open SwiftDocs](https://swiftdocs-theta.vercel.app/) · [Portfolio](https://jagansakthivel.github.io/#work)

<a href="https://swiftdocs-theta.vercel.app/"><img src="docs/screenshots/swiftdocs-tools.png" alt="SwiftDocs Spatial Paper Studio" width="760"></a>

I built SwiftDocs around a simple constraint: a routine document operation should not require uploading a private file. SwiftDocs V2 brings 15 local-first utilities into the **Spatial Paper Studio** workspace.

| What matters | Implementation |
| --- | --- |
| Privacy | Local file processing; no document upload backend |
| Availability | Installable PWA and service-worker caching |
| Workflow | File-type detection and drag-and-drop routing |
| Document control | Compression, signing, AES protection and metadata scrubbing |

## A closer look

<img src="docs/screenshots/swiftdocs-compressor.png" alt="PDF compressor workspace with preset controls" width="760">

**Try it:** open the live app, select Compress PDF, choose a non-sensitive sample file and compare the output sizes. The screenshots above are actual interface captures, not a simulated recording.

## 15 Local-First Tools

| Category | Tool | Description |
|---|---|---|
| **PDF Suite** | **Compress PDF** | Reduce PDF file size with Light, Balanced, or Extreme presets |
| | **Merge PDF** | Combine multiple PDF files into one unified document |
| | **Split & Extract** | Extract specific page ranges or burst all pages into individual PDFs |
| | **Reorder & Rotate** | Visual page grid to rearrange, rotate, or delete individual pages |
| | **Sign PDF** | Draw or upload digital signatures and place them interactively |
| | **Flatten & Scrub** | Flatten interactive form fields and strip title/author/subject/creator metadata |
| | **Unlock PDF** | Unlock password-protected PDFs (2× raster reconstruction for encrypted files) |
| | **Protect PDF** | Encrypt PDFs with standard AES password protection |
| | **Watermark & Numbers** | Stamp custom text watermarks and configurable page numbers |
| | **Batch File Renamer** | Rename multiple PDFs, images, or documents with prefix, suffix, and counter rules |
| **Converters** | **DOCX ↔ PDF** | Convert Word documents to PDF or extract PDF text into DOCX |
| | **Images to PDF** | Assemble JPG, PNG, or WebP images into a multi-page PDF |
| | **PDF to Images** | Render PDF pages into high-resolution JPG or PNG downloads |
| **Images & Batch** | **Photo Compressor** | Client-side image compression with resolution scaling |
| | **Resize & Convert** | Resize with aspect-ratio lock and convert between PNG, JPEG, and WebP |

---

## Tech Stack

- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS
- **Iconography**: `@phosphor-icons/react`
- **PDF & Document Engines**: `pdf-lib`, `pdfjs-dist`, `mammoth`, `docx`, `html2pdf.js`, `@pdfsmaller/pdf-encrypt-lite`
- **Compression & Archives**: `fflate`
- **PWA & Offline**: Cache-first / Stale-While-Revalidate Service Worker

---

## Getting Started

### Prerequisites
- Node.js (v18+)
- npm or pnpm

### Installation

```bash
# Clone the repository
git clone https://github.com/Jagansakthivel/swiftdocs.git

# Enter project directory
cd swiftdocs

# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build

```bash
npm run build
npm run preview
```

---

## Extending the tool registry

SwiftDocs 3.0's foundation keeps the existing Spatial Paper Studio and browser-local processing. Each entry in `src/data/tools.js` registers its metadata, icon, actual renderer and workspace policy. The tool drawer, command palette, URL hash navigation and workspace use the same registry.

To add a tool, import its React component and register a unique, stable ID, title, short title, description, category, accepted extensions (an empty array for text-only tools), and these rendering properties:

| Field | Purpose |
| --- | --- |
| `component` | Actual React component to render |
| `workspace` | `studio` for a standalone canvas/inspector, `pdf-canvas` for an inspector beside the shared PDF preview, or `utility` for a framed standalone utility |
| `requiredExtension` | Optional document prerequisite, without a dot (e.g. `pdf`); omit when the tool handles intake itself or requires no file |
| `mobileDock` | `when-active` hides the mobile dock when the tool workspace opens, `with-files` hides it when session files are staged, or `never` keeps it visible |

A new tool using an existing workspace type does **not** require a new rendering condition in `App.jsx`. For a new category, add it to `TOOL_CATEGORIES`; dock shortcuts remain opt-in. The current eager component imports keep the existing offline/PWA loading model. Tool-specific file auto-routing remains in the document session.

### Regression tests

The unit tests verify workspace and dock policy. The browser tests use generated files against the production build and exercise all 15 original tool IDs at desktop and mobile sizes, navigation/search, PDF merge output and image-to-PDF → compression chaining.

```bash
npm test
# Browser tests require Node.js 20+ and Chromium installed by Playwright:
npx playwright install chromium
npm run test:e2e
```

Set `CHROMIUM_EXECUTABLE` to a compatible local Chromium executable if needed. On Linux, Playwright may also require system browser dependencies (`npx playwright install-deps chromium`).

---

## License

MIT © [Jagan](https://github.com/Jagansakthivel)
