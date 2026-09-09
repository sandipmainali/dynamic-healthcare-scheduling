export function safeAuthRedirect(value: string | null, fallback = "/appointments") {
  return value?.startsWith("/") && !value.startsWith("//") ? value : fallback;
}