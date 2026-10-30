"use client";

import { useId, useRef, useState } from "react";
import { Alert, Pill, ui } from "@/src/components/ui";

export type UploadedDocument = {
  id: string;
  kind: "PDF" | "IMAGE";
  originalName: string;
  sizeBytes: number;
  scanStatus: "APPROVED" | "PENDING" | "REJECTED" | "NOT_SCANNED";
};

type UploadStatus = "Uploading" | "Saving" | "Rejected";
type UploadAttempt = { id: string; name: string; status: UploadStatus };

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

function sendFile(form: FormData, onSaving: () => void) {
  return new Promise<{ ok: boolean; body: Record<string, unknown> }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/v1/me/documents");
    request.withCredentials = true;
    request.timeout = 45_000;
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.loaded >= event.total) onSaving();
    });
    request.addEventListener("load", () => {
      onSaving();
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(request.responseText) as Record<string, unknown>;
      } catch {
        body = {};
      }
      resolve({ ok: request.status >= 200 && request.status < 300, body });
    });
    request.addEventListener("error", () => reject(new Error("Network error while uploading. Select the file again to retry.")));
    request.addEventListener("timeout", () => reject(new Error("The upload timed out. Select the file again to retry.")));
    request.send(form);
  });
}

/**
 * Accessible drag-and-drop uploader. Files are structurally validated and stored privately,
 * but are not malware-scanned while scanning is disabled.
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
  const [uploading, setUploading] = useState(false);
  const [attempts, setAttempts] = useState<UploadAttempt[]>([]);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  function updateAttempt(id: string, status: UploadStatus) {
    setAttempts((current) => current.map((attempt) => (attempt.id === id ? { ...attempt, status } : attempt)));
  }

  async function handleFiles(files: FileList | File[]) {
    setMessage(null);
    setAttempts([]);
    setUploading(true);
    onBusyChange?.(true);
    let current = value;
    let uploadedCount = 0;
    const errors: string[] = [];

    try {
      for (const [index, file] of Array.from(files).entries()) {
        const attemptId = `${Date.now()}-${index}`;
        const kind = kindOf(file);
        if (!kind) {
          setAttempts((items) => [...items, { id: attemptId, name: file.name, status: "Rejected" }]);
          errors.push(`${file.name}: only PDF, JPG or PNG files are accepted.`);
          continue;
        }
        if (file.size === 0) {
          setAttempts((items) => [...items, { id: attemptId, name: file.name, status: "Rejected" }]);
          errors.push(`${file.name}: the file is empty.`);
          continue;
        }
        if (file.size > MAX_BYTES) {
          setAttempts((items) => [...items, { id: attemptId, name: file.name, status: "Rejected" }]);
          errors.push(`${file.name}: file is larger than 3 MB.`);
          continue;
        }
        const used = current.filter((doc) => doc.kind === kind && ["APPROVED", "NOT_SCANNED"].includes(doc.scanStatus)).length;
        if (used >= (kind === "PDF" ? MAX_PDFS : MAX_IMAGES)) {
          setAttempts((items) => [...items, { id: attemptId, name: file.name, status: "Rejected" }]);
          errors.push(kind === "PDF" ? `${file.name}: only one PDF can be attached.` : `${file.name}: only two images can be attached.`);
          continue;
        }

        setAttempts((items) => [...items, { id: attemptId, name: file.name, status: "Uploading" }]);
        const form = new FormData();
        form.append("file", file);
        try {
          const response = await sendFile(form, () => updateAttempt(attemptId, "Saving"));
          if (!response.ok) {
            const error = typeof response.body.error === "string" ? response.body.error : "The document could not be approved. Select the file again to retry.";
            throw new Error(error);
          }
          const document = response.body.document as UploadedDocument | undefined;
          if (!document || document.scanStatus !== "NOT_SCANNED") throw new Error("The document could not be saved. Please select it again to retry.");
          current = [...current, document];
          uploadedCount += 1;
          onChange(current);
          setAttempts((items) => items.filter((attempt) => attempt.id !== attemptId));
        } catch (error) {
          updateAttempt(attemptId, "Rejected");
          errors.push(`${file.name}: ${error instanceof Error ? error.message : "The document could not be saved. Please select it again to retry."}`);
        }
      }
    } finally {
      setUploading(false);
      onBusyChange?.(false);
      if (input.current) input.current.value = "";
    }

    if (errors.length) setMessage({ kind: "error", text: errors.join(" ") });
    else if (uploadedCount > 0) {
      setMessage({ kind: "success", text: `${uploadedCount === 1 ? "Document" : "Documents"} uploaded and stored privately. These files were not malware-scanned.` });
    }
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
          if (!uploading) void handleFiles(event.dataTransfer.files);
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
          disabled={uploading}
          className="sr-only"
          onChange={(event) => event.target.files && void handleFiles(event.target.files)}
        />
      </label>
      <div aria-live="polite" className="mt-2 space-y-2">
        <Alert kind="info">Malware scanning is temporarily disabled. Files are type-checked but not virus-scanned; upload only documents from sources you trust.</Alert>
        {attempts.map((attempt) => (
          <p key={attempt.id} className="flex items-center justify-between gap-2 text-sm text-slate-700">
            <span className="truncate">{attempt.name}</span>
            <Pill tone={attempt.status === "Rejected" ? "red" : attempt.status === "Uploading" ? "teal" : "amber"}>{attempt.status}</Pill>
          </p>
        ))}
        {message ? (
          <div className="space-y-2">
            <Alert kind={message.kind}>{message.text}</Alert>
            {message.kind === "error" ? (
              <button type="button" className={ui.secondary} onClick={() => input.current?.click()}>
                Choose files to retry
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {value.length ? (
        <ul className="mt-3 space-y-2" aria-label="Attached documents">
          {value.map((document) => (
            <li key={document.id} className="flex items-center justify-between gap-3 rounded-lg border border-(--line) bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{document.originalName}</p>
                <p className="text-xs text-slate-700">{document.kind === "PDF" ? "PDF" : "Image"} · {readableSize(document.sizeBytes)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Pill tone={document.scanStatus === "APPROVED" ? "green" : document.scanStatus === "REJECTED" ? "red" : "amber"}>
                  {document.scanStatus === "APPROVED"
                    ? "Approved"
                    : document.scanStatus === "REJECTED"
                      ? "Unavailable"
                      : document.scanStatus === "NOT_SCANNED"
                        ? "Not malware-scanned"
                        : "Pending Security Scan"}
                </Pill>
                <button type="button" onClick={() => void remove(document)} className={ui.danger} aria-label={`Remove ${document.originalName}`}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
