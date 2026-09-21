"use client";

import { useState } from "react";
import { AvailabilityCalendar } from "@/src/components/availability-calendar";
import { WeeklyAvailabilityEditor } from "@/src/components/weekly-availability-editor";
import { ScheduleBlocksEditor } from "@/src/components/schedule-blocks-editor";
import { VisitDurationEditor } from "@/src/components/visit-duration-editor";

const TABS = [
  { id: "template", label: "Weekly Template" },
  { id: "calendar", label: "Calendar View" },
  { id: "blocks", label: "Blocks & Leaves" },
  { id: "settings", label: "Slot Settings" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * Tabbed shell for the doctor's scheduling dashboard. Each tab lazily mounts its own section so
 * switching tabs doesn't trigger unnecessary network calls for sections the doctor hasn't opened.
 */
export function AvailabilityTabs({ doctorId }: { doctorId: string }) {
  const [activeTab, setActiveTab] = useState<TabId>("template");

  return (
    <div>
      <div role="tablist" aria-label="Availability sections" className="mb-6 flex gap-6 border-b border-(--line)">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px border-b-2 px-1 pb-3 text-sm font-medium transition ${
              activeTab === tab.id ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {activeTab === "template" ? (
          <section aria-label="Weekly Template">
            <WeeklyAvailabilityEditor />
          </section>
        ) : null}
        {activeTab === "calendar" ? (
          <section aria-label="Calendar View">
            <p className="mb-3 text-sm text-slate-600">This is exactly what patients see when they choose a date and time to book with you.</p>
            <AvailabilityCalendar doctorId={doctorId} />
          </section>
        ) : null}
        {activeTab === "blocks" ? (
          <section aria-label="Blocks & Leaves">
            <ScheduleBlocksEditor />
          </section>
        ) : null}
        {activeTab === "settings" ? (
          <section aria-label="Slot Settings">
            <p className="mb-3 text-sm text-slate-600">Set how long each visit type reserves on your calendar. Bookings are always kept within these min/max bounds.</p>
            <VisitDurationEditor />
          </section>
        ) : null}
      </div>
    </div>
  );
}
