const labels: Record<string, string> = {
  HELD: "Held",
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
  PENDING_REVIEW: "Pending review",
  RESCHEDULED: "Rescheduled",
  EXPIRED: "Expired",
  AVAILABLE: "Available",
  BUSY: "Busy",
  UNAVAILABLE: "Unavailable",
  EMERGENCY: "Emergency",
};

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "CONFIRMED" || status === "AVAILABLE" || status === "COMPLETED"
      ? "bg-emerald-50 text-emerald-800"
      : status === "HELD" || status === "PENDING_PAYMENT" || status === "BUSY" || status === "PENDING_REVIEW"
        ? "bg-amber-50 text-amber-800"
        : status === "CANCELLED" || status === "EXPIRED" || status === "UNAVAILABLE" || status === "EMERGENCY" || status === "NO_SHOW"
          ? "bg-rose-50 text-rose-800"
          : "bg-slate-100 text-slate-700";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {labels[status] ?? status}
    </span>
  );
}
