export const KATHMANDU_TIME_ZONE = "Asia/Kathmandu";

export function kathmanduDateString(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KATHMANDU_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDateOnlyDays(isoDate: string, count: number) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function formatDateOnly(isoDate: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00.000Z`),
  );
}

export function kathmanduHour(value: Date) {
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: KATHMANDU_TIME_ZONE,
    hour: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(value)
    .find((part) => part.type === "hour")?.value;
  return Number(hour);
}

export function formatKathmanduTime(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KATHMANDU_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}
