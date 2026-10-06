import { ui } from "@/src/components/ui";

export type DocumentRow = { id: string; kind: "PDF" | "IMAGE"; originalName: string; sizeBytes: number };

/** Links open a short-lived signed URL through an authorised endpoint; nothing is publicly addressable. */
export function DocumentList({ documents, title = "Documents shared by the patient" }: { documents: DocumentRow[]; title?: string }) {
  if (documents.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <ul className="space-y-2">
        {documents.map((document) => (
          <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-(--line) bg-white px-3 py-2">
            <span className="min-w-0 truncate text-sm text-slate-900">
              {document.originalName} <span className="text-xs text-slate-700">({document.kind === "PDF" ? "PDF" : "Image"}, {Math.max(1, Math.round(document.sizeBytes / 1024))} KB)</span>
            </span>
            <a href={`/api/v1/documents/${document.id}/view`} target="_blank" rel="noopener noreferrer" className={ui.secondary} aria-label={`View ${document.originalName} (opens in a new tab)`}>
              View
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
