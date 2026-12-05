import { useEffect, useRef } from "react";
import { useDocumentSession } from "../context/DocumentSessionContext";

/**
 * Automatically feeds compatible files from the active DocumentSession
 * into a tool's local file handler on mount or when session documents change.
 */
export function useSessionFiles(onFiles, accepts = [".pdf"]) {
  const { documents } = useDocumentSession();
  const lastFedKeyRef = useRef("");
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;

  useEffect(() => {
    if (!documents.length) {
      lastFedKeyRef.current = "";
      return;
    }

    const compatible = documents
      .filter((d) => {
        if (accepts.includes("*")) return true;
        const ext = `.${d.ext}`;
        return accepts.includes(ext);
      })
      .map((d) => d.file);

    if (compatible.length === 0) return;

    const key = documents.map((d) => d.id).join(",");
    if (lastFedKeyRef.current === key) return;
    lastFedKeyRef.current = key;

    onFilesRef.current?.(compatible);
  }, [documents, accepts]);
}
