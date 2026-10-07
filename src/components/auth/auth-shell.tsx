import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const HOSPITAL_NAME = "Himalayan Care Hospital";
export const DEFAULT_HERO_IMAGE = "/auth/hero-default.svg";

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span aria-hidden="true" className={`grid h-10 w-10 place-items-center rounded-xl ${light ? "bg-white/15 ring-1 ring-white/30 backdrop-blur" : "bg-teal-800"}`}>
        <svg viewBox="0 0 24 24" className="h-6 w-6 text-white" fill="currentColor">
          <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" />
        </svg>
      </span>
      <span className={`text-base font-semibold leading-tight tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
        {HOSPITAL_NAME}
      </span>
    </span>
  );
}

const TRUST_POINTS = ["Encrypted end to end", "Role-based staff access", "Your records stay private"] as const;

type HeroProps = { imageUrl: string | null; headline: string; subheadline: string };

/** Full-height artwork panel used on desktop. The scrim keeps text above WCAG AA contrast on any photo. */
export function AuthHero({ imageUrl, headline, subheadline }: HeroProps) {
  return (
    <div className="relative isolate flex h-full min-h-130 flex-col justify-between overflow-hidden bg-teal-950 p-10 text-white xl:p-14">
      <Image src={imageUrl ?? DEFAULT_HERO_IMAGE} alt="" fill priority unoptimized sizes="55vw" className="-z-20 object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-slate-950/90 via-slate-950/50 to-teal-950/50" />
      <header className="flex items-center justify-between gap-4">
        <BrandMark light />
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/25 backdrop-blur">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10l-6 6Z" /></svg>
          Secure &amp; confidential
        </span>
      </header>
      <div className="max-w-xl">
        <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">{headline}</h2>
        <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-slate-100">{subheadline}</p>
        <ul className="mt-8 flex flex-wrap gap-2">
          {TRUST_POINTS.map((point) => (
            <li key={point} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm ring-1 ring-white/25 backdrop-blur">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-teal-200" fill="currentColor"><path d="m9.5 16.2-4-4 1.4-1.4 2.6 2.6 7.6-7.6 1.4 1.4-9 9Z" /></svg>
              {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Compact banner shown above the form on phones and tablets. */
function MobileBanner({ imageUrl, headline }: HeroProps) {
  return (
    <div className="relative isolate overflow-hidden bg-teal-950 px-5 pb-12 pt-5 text-white sm:px-8 lg:hidden">
      <Image src={imageUrl ?? DEFAULT_HERO_IMAGE} alt="" fill priority unoptimized sizes="100vw" className="-z-20 object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-b from-slate-950/70 to-slate-950/80" />
      <BrandMark light />
      <p className="mt-6 line-clamp-2 max-w-md text-balance text-lg font-semibold leading-snug sm:text-xl">{headline}</p>
    </div>
  );
}

export function AuthShell({ branding, children }: { branding: HeroProps; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <aside aria-label="Welcome" className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh">
        <AuthHero {...branding} />
      </aside>
      <div className="flex min-h-dvh flex-col lg:min-h-0">
        <MobileBanner {...branding} />
        <main id="main-content" className="relative -mt-6 flex flex-1 flex-col justify-center rounded-t-3xl bg-white px-5 py-8 sm:px-10 lg:mt-0 lg:rounded-none lg:px-12 xl:px-20">
          <div className="mx-auto w-full max-w-md">{children}</div>
        </main>
        <footer className="border-t border-slate-200 bg-slate-50 px-5 py-4 text-xs text-slate-600 sm:px-10 lg:px-12 xl:px-20">
          <div className="mx-auto flex max-w-md flex-col gap-2">
            <p>
              <strong className="font-semibold text-rose-800">Medical emergency?</strong> Do not use this site. Call <a href="tel:102" className="font-semibold text-rose-800 underline">102</a> or go to your nearest emergency department.
            </p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/terms" className="underline hover:text-teal-900">Terms &amp; Conditions</Link>
              <Link href="/privacy" className="underline hover:text-teal-900">Privacy Policy</Link>
              <span>© {new Date().getFullYear()} {HOSPITAL_NAME}</span>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
