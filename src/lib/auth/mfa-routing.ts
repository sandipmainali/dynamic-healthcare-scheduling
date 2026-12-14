export function isMfaRequiredResponse(responseOk: boolean, code?: string) {
  return !responseOk && code === "MFA_REQUIRED";
}
