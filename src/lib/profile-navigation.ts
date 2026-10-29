export function dashboardHrefForRoles(roles: string[]) {
  if (roles.includes("SUPERADMIN") || roles.includes("ADMIN")) return "/admin";
  if (roles.includes("RECEPTIONIST")) return "/reception";
  if (roles.includes("DOCTOR")) return "/doctor";
  return "/dashboard";
}
