"use client";

import { ui } from "@/src/components/ui";

function EyeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
    </svg>
  );
}

export function DocumentActions({ documentId, originalName }: { documentId: string; originalName: string }) {
  const viewUrl = `/api/v1/documents/${encodeURIComponent(documentId)}/view`;
  const downloadUrl = `${viewUrl}?download=1`;

  return (
    <div className="flex shrink-0 items-center gap-2">
      <a
        href={viewUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${ui.secondary} gap-2`}
        aria-label={`View ${originalName} in a new tab`}
      >
        <EyeIcon />
        <span>View</span>
      </a>
      <a
        href={downloadUrl}
        className={`${ui.secondary} gap-2`}
        aria-label={`Download ${originalName}`}
        onClick={(event) => {
          if (!window.confirm(`Do you want to download "${originalName}" to your device?`)) event.preventDefault();
        }}
      >
        <DownloadIcon />
        <span>Download</span>
      </a>
    </div>
  );
}
