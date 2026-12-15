"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NotificationBell } from "@/src/components/notification-bell";
import { createBrowserSupabase } from "@/src/lib/supabase/browser";

export type PortalNavItem = { href: string; label: string; icon: IconName; badge?: number; exact?: boolean };

const ICONS = {
  dashboard: "M3 3h8v8H3V3Zm10 0h8v5h-8V3ZM3 13h8v8H3v-8Zm10-3h8v11h-8V10Z",
  department: "M4 21V5l8-3 8 3v16h-6v-5h-4v5H4Zm5-12h2V7H9v2Zm4 0h2V7h-2v2Z",
  doctor: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0H4Zm7-7h2v2h2v2h-2v2h-2v-2H9v-2h2v-2Z",
  staff: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 2c-2.7 0-8 1.3-8 4v2h10v-2c0-1.2.5-2.3 1.4-3.2A11 11 0 0 0 8 13Zm8 0c-.3 0-.6 0-1 .1 1.2.9 2 2 2 3.9v2h7v-2c0-2.7-5.3-4-8-4Z",
  mail: "M3 5h18v14H3V5Zm2 2v.5l7 4.5 7-4.5V7H5Z",
  calendar: "M7 2h2v2h6V2h2v2h3v18H4V4h3V2Zm-1 8v10h12V10H6Z",
  note: "M5 3h10l4 4v14H5V3Zm9 1.5V8h3.5L14 4.5ZM8 12h8v1.6H8V12Zm0 3.5h8V17H8v-1.5Z",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v5.4l3.6 2.1-.8 1.4L11 13V7h2Z",
  bell: "M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 0 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z",
  user: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-9 2.2-9 5v3h18v-3c0-2.8-4.6-5-9-5Z",
  plus: "M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z",
  desk: "M3 6h18v4H3V6Zm1 6h16v8h-2v-6H6v6H4v-8Z",
  file: "M6 2h8l6 6v14H6V2Zm7 1.5V9h5.5L13 3.5ZM9 13h8v1.6H9V13Zm0 3.5h8V18H9v-1.5Z",
  search: "M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2Zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z",
  image: "M3 4h18v16H3V4Zm2 2v9.2l3.5-3.7 3 3 4-4.5 3.5 4V6H5Zm4 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}

type Props = {
  portalLabel: string;
  navLabel: string;
  items: PortalNavItem[];
  userName: string;
  userSubtitle: string;
  avatarUrl?: string | null;
  headerExtra?: React.ReactNode;
  unreadNotifications?: number;
  children: React.ReactNode;
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
}

/**
 * Shared responsive shell for the staff portals (admin, doctor): persistent sidebar on desktop, slide-over
 * drawer on mobile, skip link, labelled landmarks and `aria-current` on the active route (WCAG 2.2 AA).
 */
export function PortalShell({ portalLabel, navLabel, items, userName, userSubtitle, avatarUrl, headerExtra, unreadNotifications = 0, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [signOutPending, setSignOutPending] = useState(false);
  const open = openPath === pathname;
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenPath(null);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    drawer.current?.querySelector<HTMLElement>("a,button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function signOut() {
    setSignOutError(null);
    setSignOutPending(true);
    try {
      const { error } = await createBrowserSupabase().auth.signOut();
      if (error) {
        setSignOutError(`Sign out failed: ${error.message}`);
        return;
      }
      router.push("/login");
      router.refresh();
    } catch (cause) {
      setSignOutError(cause instanceof Error ? `Sign out failed: ${cause.message}` : "Sign out failed. Please try again.");
    } finally {
      setSignOutPending(false);
    }
  }

  const isActive = (item: PortalNavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const nav = (
    <nav aria-label={navLabel} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      <ul className="space-y-1">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                  active ? "bg-teal-50 text-teal-900" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon name={item.icon} className={`h-5 w-5 shrink-0 ${active ? "text-teal-700" : "text-slate-500"}`} />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="rounded-full bg-rose-700 px-2 py-0.5 text-xs font-semibold text-white">
                    {item.badge}
                    <span className="sr-only"> unread</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const account = (
    <div className="border-t border-(--line) p-3">
      <div className="flex items-center gap-3 px-2 py-2">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white">
            {initials(userName)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{userName}</p>
          <p className="truncate text-xs text-slate-600">{userSubtitle}</p>
        </div>
      </div>
      <button
        type="button"
        disabled={signOutPending}
        onClick={() => void signOut()}
        className="mt-1 flex min-h-11 w-full items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
      >
        {signOutPending ? "Signing out..." : "Sign out"}
      </button>
      {signOutError ? <p role="alert" className="mt-2 px-2 text-xs text-rose-700">{signOutError}</p> : null}
    </div>
  );

  const brand = (
    <Link href="/workspace" className="flex min-h-11 items-center gap-2 px-2 font-semibold tracking-tight text-teal-900">
      <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
        <Icon name="plus" className="h-5 w-5" />
      </span>
      Himalayan Care Hospital
    </Link>
  );

  return (
    <div className="min-h-full bg-slate-50">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-(--line) bg-white lg:flex">
        <div className="px-3 pt-4">
          {brand}
          <p className="mt-1 inline-block rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-900">{portalLabel}</p>
        </div>
        {nav}
        {account}
      </aside>

      {open ? <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" aria-hidden="true" onClick={() => setOpenPath(null)} /> : null}
      <aside
        id="mobile-navigation"
        ref={drawer}
        aria-label={`${portalLabel} menu`}
        hidden={!open}
        className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl lg:hidden"
      >
        <div className="flex items-start justify-between px-3 pt-4">
          <div>
            {brand}
            <p className="mt-1 inline-block rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-900">{portalLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpenPath(null);
              menuButton.current?.focus();
            }}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Close menu"
          >
            <span aria-hidden="true" className="text-xl leading-none">×</span>
          </button>
        </div>
        {nav}
        {account}
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-(--line) bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              ref={menuButton}
              type="button"
              onClick={() => setOpenPath(pathname)}
              aria-expanded={open}
              aria-controls="mobile-navigation"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-(--line) text-slate-800 lg:hidden"
            >
              <span className="sr-only">Open menu</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <p className="text-sm font-semibold text-slate-900">{portalLabel}</p>
          </div>
          <div className="flex items-center gap-3">
            {headerExtra}
            <NotificationBell initialUnread={unreadNotifications} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 focus:outline-none sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
