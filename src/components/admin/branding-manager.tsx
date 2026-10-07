"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, ui } from "@/src/components/ui";
import { DEFAULT_HERO_IMAGE } from "@/src/components/auth/auth-shell";

type Branding = { imageUrl: string | null; headline: string; subheadline: string };

async function call(method: string, body?: BodyInit, json = false) {
  const response = await fetch("/api/v1/admin/branding", { method, body, headers: json ? { "Content-Type": "application/json" } : undefined, credentials: "include" });
  const data = (await response.json().catch(() => null)) as { branding?: Branding; error?: string } | null;
  if (!response.ok || !data?.branding) throw new Error(data?.error ?? "Request failed");
  return data.branding;
}

export function BrandingManager({ initial }: { initial: Branding }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [branding, setBranding] = useState(initial);
  const [headline, setHeadline] = useState(initial.headline);
  const [subheadline, setSubheadline] = useState(initial.subheadline);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<Branding>, success: string) {
    setPending(true);
    setMessage(null);
    try {
      const next = await action();
      setBranding(next);
      setHeadline(next.headline);
      setSubheadline(next.subheadline);
      setMessage({ kind: "success", text: success });
      router.refresh();
    } catch (cause) {
      setMessage({ kind: "error", text: cause instanceof Error ? cause.message : "Something went wrong" });
    } finally {
      setPending(false);
    }
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) return setMessage({ kind: "error", text: "The image must be smaller than 3 MB." });
    const form = new FormData();
    form.set("file", file);
    void run(() => call("POST", form), "Sign-in image updated.");
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className={`${ui.card} space-y-6 p-5 sm:p-6`} aria-labelledby="branding-image">
        <div>
          <h2 id="branding-image" className="text-lg font-semibold text-slate-900">Image</h2>
          <p className={ui.hint}>Use a portrait or landscape photo of at least 1600 px on the long side. JPG, PNG or WebP, up to 3 MB. Only use images you have the right to publish, and avoid identifiable patients.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="branding-file" onChange={(event) => onFile(event.target.files?.[0])} />
            <label htmlFor="branding-file" className={`${ui.primary} cursor-pointer`}>{pending ? "Working…" : "Upload new image"}</label>
            <button type="button" disabled={pending || !branding.imageUrl} onClick={() => void run(() => call("DELETE"), "Default artwork restored.")} className={ui.secondary}>Use default artwork</button>
          </div>
        </div>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => call("PUT", JSON.stringify({ headline, subheadline }), true), "Text updated.");
          }}
        >
          <h2 className="text-lg font-semibold text-slate-900">Message</h2>
          <div>
            <label htmlFor="headline" className={ui.label}>Headline</label>
            <input id="headline" value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={90} required className={`${ui.input} mt-1`} />
            <p className={ui.hint}>{headline.length}/90</p>
          </div>
          <div>
            <label htmlFor="subheadline" className={ui.label}>Description</label>
            <textarea id="subheadline" value={subheadline} onChange={(event) => setSubheadline(event.target.value)} maxLength={220} rows={3} required className={`${ui.input} mt-1`} />
            <p className={ui.hint}>{subheadline.length}/220</p>
          </div>
          <button type="submit" disabled={pending} className={ui.primary}>Save message</button>
        </form>
        {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      </section>

      <section aria-label="Live preview" className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">Preview</h2>
        <div className="relative isolate flex aspect-4/5 max-h-168 w-full flex-col justify-end overflow-hidden rounded-2xl bg-teal-950 p-6 text-white shadow-sm sm:p-8">
          <Image src={branding.imageUrl ?? DEFAULT_HERO_IMAGE} alt="Current sign-in image" fill unoptimized sizes="(min-width:1024px) 40vw, 100vw" className="-z-20 object-cover" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-slate-950/90 via-slate-950/50 to-teal-950/50" />
          <h3 className="text-balance text-2xl font-semibold leading-tight">{headline || "Headline"}</h3>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-100">{subheadline || "Description"}</p>
        </div>
      </section>
    </div>
  );
}
