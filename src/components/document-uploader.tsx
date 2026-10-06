"use client";

import { useId, useRef, useState } from "react";
import { Alert, ui } from "@/src/components/ui";

export type UploadedDocument = { id: string; kind: "PDF" | "IMAGE"; originalName: string; sizeBytes: number };

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_PDFS = 1;
const MAX_IMAGES = 2;

function readableSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function kindOf(file: File): "PDF" | "IMAGE" | null {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "PDF";
  if (file.type === "image/jpeg" || file.type === "image/png" || /\.(jpe?g|png)$/i.test(file.name)) return "IMAGE";
  return null;
}

/**
 * Accessible drag-and-drop uploader. The native file input stays focusable (keyboard and screen-reader
 * users use it directly), limits are checked before upload and re-checked on the server.
 */
export function DocumentUploader({
  value,
  onChange,
  onBusyChange,
}: {
  value: UploadedDocument[];
  onChange: (documents: UploadedDocument[]) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function handleFiles(files: FileList | File[]) {
    setMessage(null);
    let current = value;
    const errors: string[] = [];
    for (const file of Array.from(files)) {
      const kind = kindOf(file);
      if (!kind) {
        errors.push(`${file.name}: only PDF, JPG or PNG files are accepted.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        errors.push(`${file.name}: file is larger than 3 MB.`);
        continue;
      }
      const used = current.filter((doc) => doc.kind === kind).length;
      if (used >= (kind === "PDF" ? MAX_PDFS : MAX_IMAGES)) {
        errors.push(kind === "PDF" ? `${file.name}: only one PDF can be attached.` : `${file.name}: only two images can be attached.`);
        continue;
      }
      setUploading((count) => count + 1);
      onBusyChange?.(true);
      try {
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/v1/me/documents", { method: "POST", body: form, credentials: "include" });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error ?? "Upload failed");
        current = [...current, body.document];
        onChange(current);
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof Error ? error.message : "upload failed"}.`);
      } finally {
        setUploading((count) => count - 1);
        onBusyChange?.(false);
      }
    }
    if (errors.length) setMessage({ kind: "error", text: errors.join(" ") });
    else setMessage({ kind: "success", text: "Upload complete." });
    if (input.current) input.current.value = "";
  }

  async function remove(document: UploadedDocument) {
    setMessage(null);
    const response = await fetch(`/api/v1/me/documents/${document.id}`, { method: "DELETE", credentials: "include" });
    if (response.ok) {
      onChange(value.filter((item) => item.id !== document.id));
      setMessage({ kind: "success", text: `${document.originalName} removed.` });
    } else {
      const body = await response.json().catch(() => ({}));
      setMessage({ kind: "error", text: body.error ?? "Unable to remove the file." });
    }
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFiles(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-8 text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-700 ${
          dragging ? "border-teal-700 bg-teal-50" : "border-slate-400 bg-slate-50 hover:bg-slate-100"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
        <span className="text-sm text-slate-900">
          Drag &amp; drop or <span className="font-semibold text-teal-800 underline">browse</span>
        </span>
        <span className="text-xs text-slate-700">One PDF and up to two images (JPG, PNG) · max 3 MB each</span>
        <input
          ref={input}
          id={inputId}
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png"
          className="sr-only"
          onChange={(event) => event.target.files && void handleFiles(event.target.files)}
        />
      </label>
      <div aria-live="polite" className="mt-2 space-y-2">
        {uploading > 0 ? <p className="text-sm text-slate-700">Uploading…</p> : null}
        {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      </div>
      {value.length ? (
        <ul className="mt-3 space-y-2" aria-label="Attached documents">
          {value.map((document) => (
            <li key={document.id} className="flex items-center justify-between gap-3 rounded-lg border border-(--line) bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{document.originalName}</p>
                <p className="text-xs text-slate-700">{document.kind === "PDF" ? "PDF" : "Image"} · {readableSize(document.sizeBytes)}</p>
              </div>
              <button type="button" onClick={() => void remove(document)} className={ui.danger} aria-label={`Remove ${document.originalName}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
