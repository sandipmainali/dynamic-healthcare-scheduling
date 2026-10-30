import { Pill } from "@/src/components/ui";
import { DocumentActions } from "@/src/components/document-actions";

export type DocumentRow = { id: string; kind: "PDF" | "IMAGE"; originalName: string; sizeBytes: number; scanStatus: "PENDING" | "APPROVED" | "REJECTED" | "NOT_SCANNED" };

/** Only available private files receive a short-lived link through the authorised endpoint. */
export function DocumentList({ documents, title = "Documents shared by the patient" }: { documents: DocumentRow[]; title?: string }) {
  if (documents.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <ul className="space-y-2">
        {documents.map((document) => (
          <li key={document.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0">
                <p className="break-all text-sm font-semibold text-slate-900">{document.originalName}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {document.kind === "PDF" ? "PDF document" : "Image"} · {Math.max(1, Math.round(document.sizeBytes / 1024))} KB
                </p>
                {document.scanStatus === "REJECTED" ? (
                  <p className="text-xs text-rose-800">Unavailable. Upload a fresh copy.</p>
                ) : null}
              </div>
              <Pill tone={document.scanStatus === "APPROVED" ? "green" : document.scanStatus === "REJECTED" ? "red" : "amber"}>
                {document.scanStatus === "APPROVED"
                  ? "Approved"
                  : document.scanStatus === "REJECTED"
                    ? "Unavailable"
                    : document.scanStatus === "NOT_SCANNED"
                      ? "Not malware-scanned"
                      : "Pending Security Scan"}
              </Pill>
            </div>
            {document.scanStatus === "APPROVED" || document.scanStatus === "NOT_SCANNED" ? (
              <DocumentActions documentId={document.id} originalName={document.originalName} />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
