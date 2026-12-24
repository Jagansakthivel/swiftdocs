import test from "node:test";
import assert from "node:assert/strict";
import { resolveWorkspace, shouldHideMobileDock } from "../../src/data/workspace.js";

const pdf = { ext: "pdf" };
const image = { ext: "png" };
const pdfInspector = { workspace: "pdf-canvas", requiredExtension: "pdf", mobileDock: "when-active" };
const pdfStudio = { workspace: "studio", requiredExtension: "pdf", mobileDock: "when-active" };
const standaloneStudio = { workspace: "studio", mobileDock: "with-files" };
const textUtility = { workspace: "utility", mobileDock: "never" };

test("neutral desk distinguishes no file, PDF preview and other files", () => {
  assert.equal(resolveWorkspace(null, null), "intake");
  assert.equal(resolveWorkspace(null, pdf), "pdf-canvas");
  assert.equal(resolveWorkspace(null, image), "document-summary");
});

test("PDF-gated tools wait for a PDF before mounting their renderer", () => {
  for (const tool of [pdfInspector, pdfStudio]) {
    assert.equal(resolveWorkspace(tool, null), "intake");
    assert.equal(resolveWorkspace(tool, image), "intake");
    assert.equal(resolveWorkspace(tool, pdf), tool.workspace);
  }
});

test("standalone studios own their intake, and future utilities need no file", () => {
  for (const document of [null, pdf, image]) {
    assert.equal(resolveWorkspace(standaloneStudio, document), "studio");
    assert.equal(resolveWorkspace(textUtility, document), "utility");
  }
});

test("a selected PDF tool hides the mobile dock only once its inspector is active", () => {
  for (const tool of [pdfInspector, pdfStudio]) {
    for (const activeDocument of [null, image, pdf]) {
      const workspace = resolveWorkspace(tool, activeDocument);
      assert.equal(shouldHideMobileDock({ tool, workspace, stagedFileCount: activeDocument ? 1 : 0, isMobile: true }), activeDocument === pdf);
      assert.equal(shouldHideMobileDock({ tool, workspace, stagedFileCount: 1, isMobile: false }), false);
    }
  }
});

test("standalone mobile studio dock visibility follows staged-file count", () => {
  const tool = standaloneStudio;
  for (const stagedFileCount of [0, 1, 3]) {
    assert.equal(shouldHideMobileDock({ tool, workspace: "studio", stagedFileCount, isMobile: true }), stagedFileCount > 0);
    assert.equal(shouldHideMobileDock({ tool, workspace: "studio", stagedFileCount, isMobile: false }), false);
  }
});

test("neutral desk and file-optional utilities retain navigation", () => {
  assert.equal(shouldHideMobileDock({ tool: null, workspace: "pdf-canvas", stagedFileCount: 1, isMobile: true }), false);
  assert.equal(shouldHideMobileDock({ tool: textUtility, workspace: "utility", stagedFileCount: 1, isMobile: true }), false);
});
