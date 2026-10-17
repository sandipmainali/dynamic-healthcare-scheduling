"use client";

import { useRef, useState } from "react";

const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const OUTPUT_SIZE = 512;

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "DR";
}

/** Centre-crops to a square and downsizes in the browser: small upload, uniform avatars, EXIF stripped. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(OUTPUT_SIZE, side);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser cannot process this image.");
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not process this image."))), "image/jpeg", 0.88));
}

export function DoctorPhotoUploader({ name, photoUrl, onChange }: { name: string; photoUrl: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError("Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_INPUT_BYTES) return setError("That photo is too large. Choose one under 10 MB.");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", await prepare(file), "profile.jpg");
      const response = await fetch("/api/v1/me/doctor/photo", { method: "POST", body: form, credentials: "include" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? "Could not upload your photo.");
      onChange(body.photoUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload your photo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/v1/me/doctor/photo", { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "Could not remove your photo.");
      onChange(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove your photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="relative">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={`Photo of ${name || "doctor"}`} className="h-20 w-20 rounded-2xl border-4 border-white object-cover shadow-md sm:h-24 sm:w-24" />
        ) : (
          <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-violet-100 text-2xl font-bold text-violet-800 shadow-md sm:h-24 sm:w-24">
            {initials(name)}
          </div>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          aria-label={photoUrl ? "Change profile photo" : "Add profile photo"}
          className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-violet-700 text-white shadow hover:bg-violet-800 disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
            <path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
          </svg>
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} />
      </div>
      {busy ? <p role="status" className="text-xs text-slate-600">Updating photo…</p> : null}
      {photoUrl && !busy ? (
        <button type="button" onClick={() => void remove()} className="text-xs font-semibold text-rose-800 underline">
          Remove photo
        </button>
      ) : null}
      {error ? <p role="alert" className="max-w-48 text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
