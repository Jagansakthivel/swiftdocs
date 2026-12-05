import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { TOOLS } from "../data/tools";

const LARGE_FILE_THRESHOLD_BYTES = 50 * 1024 * 1024; // 50 MB

const SUPPORTED_EXTENSIONS = new Set([
  "pdf",
  "docx",
  "jpg",
  "jpeg",
  "png",
  "webp",
]);

function getFileExtension(name = "") {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function makeDocId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

const DocumentSessionContext = createContext(null);

export function DocumentSessionProvider({ children }) {
  const [documents, setDocuments] = useState([]);
  const [activeDocumentId, setActiveDocumentId] = useState(null);
  const [pageMetadata, setPageMetadata] = useState({
    pageCount: 0,
    pages: [],
  });
  const [selectedPages, setSelectedPages] = useState([]);
  const [activeToolId, setActiveToolIdState] = useState(() => {
    const hashId = window.location.hash.replace(/^#/, "");
    return TOOLS.some((t) => t.id === hashId) ? hashId : null;
  });
  const [operationParams, setOperationParams] = useState({});
  const [output, setOutputState] = useState(null);
  const [processing, setProcessing] = useState({
    active: false,
    progress: 0,
    total: 0,
    label: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const outputUrlRef = useRef(null);

  const revokeOutputUrl = useCallback(() => {
    if (outputUrlRef.current) {
      URL.revokeObjectURL(outputUrlRef.current);
      outputUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeOutputUrl();
    };
  }, [revokeOutputUrl]);

  const setOutput = useCallback(
    (nextOutput) => {
      revokeOutputUrl();
      if (nextOutput?.blob) {
        const url = URL.createObjectURL(nextOutput.blob);
        outputUrlRef.current = url;
        setOutputState({ ...nextOutput, url });
      } else {
        setOutputState(nextOutput || null);
      }
    },
    [revokeOutputUrl]
  );

  // Sync URL hash without discarding active documents
  const setActiveToolId = useCallback((id) => {
    setActiveToolIdState(id);
    setError("");
    if (id) {
      window.history.pushState(null, "", `#${id}`);
    } else {
      window.history.pushState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hashId = window.location.hash.replace(/^#/, "");
      setActiveToolIdState(TOOLS.some((t) => t.id === hashId) ? hashId : null);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const ingestFiles = useCallback(
    (fileList, { autoRoute = true } = {}) => {
      const files = Array.from(fileList || []).filter(Boolean);
      if (files.length === 0) return;

      setError("");
      setNotice("");

      const unsupported = files.filter(
        (f) => !SUPPORTED_EXTENSIONS.has(getFileExtension(f.name))
      );

      if (unsupported.length === files.length && activeToolId !== "pdf-rename") {
        setError(
          `Unsupported format: "${unsupported[0].name}". Supported formats: PDF, DOCX, JPG, PNG, WebP (or use Batch File Renamer for any file).`
        );
        return;
      }

      const oversized = files.find((f) => f.size > LARGE_FILE_THRESHOLD_BYTES);
      if (oversized) {
        setNotice(
          `Large file detected (${(oversized.size / (1024 * 1024)).toFixed(1)} MB). Processing stays local in browser memory and may take a moment.`
        );
      }

      const newDocs = files.map((file) => ({
        id: makeDocId(),
        file,
        name: file.name,
        size: file.size,
        type: file.type || getFileExtension(file.name),
        ext: getFileExtension(file.name),
        createdAt: Date.now(),
      }));

      setDocuments(newDocs);
      setActiveDocumentId(newDocs[0].id);
      setPageMetadata({ pageCount: 0, pages: [] });
      setSelectedPages([]);
      setOutput(null);

      if (!autoRoute) return;

      const firstExt = newDocs[0].ext;
      if (firstExt === "docx") {
        setActiveToolId("docx-to-pdf");
      } else if (["jpg", "jpeg", "png", "webp"].includes(firstExt)) {
        setActiveToolId(newDocs.length > 1 ? "images-to-pdf" : "photo-compress");
      } else if (firstExt === "pdf") {
        if (newDocs.length > 1) {
          setActiveToolId("pdf-merge");
        } else if (!activeToolId) {
          // Stay in neutral studio canvas until user picks an operation, or keep current tool
          setActiveToolId(null);
        }
      } else {
        setActiveToolId("pdf-rename");
      }
    },
    [activeToolId, setActiveToolId, setOutput]
  );

  const chainOutputToTool = useCallback(
    (targetToolId) => {
      if (!output?.blob) return;
      const fileName = output.name || "SwiftDocs-output.pdf";
      const mimeType = output.mimeType || output.blob.type || "application/pdf";
      const nextFile = new File([output.blob], fileName, { type: mimeType });

      const nextDoc = {
        id: makeDocId(),
        file: nextFile,
        name: nextFile.name,
        size: nextFile.size,
        type: mimeType,
        ext: getFileExtension(nextFile.name) || "pdf",
        createdAt: Date.now(),
      };

      setDocuments([nextDoc]);
      setActiveDocumentId(nextDoc.id);
      setPageMetadata({ pageCount: output.pageCount || 0, pages: [] });
      setSelectedPages([]);
      setOutput(null);
      setError("");
      setActiveToolId(targetToolId);
    },
    [output, setActiveToolId, setOutput]
  );

  const chainFilesToTool = useCallback(
    (filesOrBlobs, targetToolId) => {
      const list = Array.from(filesOrBlobs || []).filter(Boolean);
      if (list.length === 0) return;

      const nextDocs = list.map((item, idx) => {
        const file =
          item instanceof File
            ? item
            : new File([item.blob || item], item.name || `SwiftDocs-output-${idx + 1}.pdf`, {
                type: item.type || item.blob?.type || "application/pdf",
              });
        return {
          id: makeDocId(),
          file,
          name: file.name,
          size: file.size,
          type: file.type || getFileExtension(file.name),
          ext: getFileExtension(file.name) || "pdf",
          createdAt: Date.now(),
        };
      });

      setDocuments(nextDocs);
      setActiveDocumentId(nextDocs[0].id);
      setPageMetadata({ pageCount: 0, pages: [] });
      setSelectedPages([]);
      setOutput(null);
      setError("");
      setActiveToolId(targetToolId);
    },
    [setActiveToolId, setOutput]
  );

  const resetSession = useCallback(() => {
    revokeOutputUrl();
    setDocuments([]);
    setActiveDocumentId(null);
    setPageMetadata({ pageCount: 0, pages: [] });
    setSelectedPages([]);
    setOperationParams({});
    setOutputState(null);
    setProcessing({ active: false, progress: 0, total: 0, label: "" });
    setError("");
    setNotice("");
    setActiveToolId(null);
  }, [revokeOutputUrl, setActiveToolId]);

  const activeDocument =
    documents.find((d) => d.id === activeDocumentId) || documents[0] || null;

  const stagedFiles = documents.map((d) => d.file);

  return (
    <DocumentSessionContext.Provider
      value={{
        documents,
        activeDocument,
        activeDocumentId,
        setActiveDocumentId,
        stagedFiles,
        pageMetadata,
        setPageMetadata,
        selectedPages,
        setSelectedPages,
        activeToolId,
        setActiveToolId,
        operationParams,
        setOperationParams,
        output,
        setOutput,
        processing,
        setProcessing,
        error,
        setError,
        notice,
        setNotice,
        ingestFiles,
        chainOutputToTool,
        chainFilesToTool,
        resetSession,
      }}
    >
      {children}
    </DocumentSessionContext.Provider>
  );
}

export function useDocumentSession() {
  const ctx = useContext(DocumentSessionContext);
  if (!ctx) {
    throw new Error("useDocumentSession must be used within DocumentSessionProvider");
  }
  return ctx;
}
