export type Role = "developer" | "superadmin" | "cashier";

export const ADMIN_ROLES: Role[] = ["developer", "superadmin"];

export function isAdmin(role: Role) {
  return role === "developer" || role === "superadmin";
}

export function roleLabel(role: Role) {
  if (role === "developer") return "Developer";
  if (role === "superadmin") return "Superadmin";
  return "Barista";
}
