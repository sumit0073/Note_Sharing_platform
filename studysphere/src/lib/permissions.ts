import type { Role, UserStatus } from "@/lib/constants";

export function isAdmin(role?: string | null): boolean {
  return role === "ADMIN";
}

export function canModerate(role?: string | null): boolean {
  return role === "ADMIN" || role === "ASSISTANT_ADMIN";
}

export function canSubmitRevision(role?: string | null): boolean {
  return role === "TEACHER" || canModerate(role);
}

export function dashboardForRole(role?: string | null): string {
  if (role === "ADMIN") return "/admin";
  if (role === "ASSISTANT_ADMIN") return "/assistant-admin";
  if (role === "TEACHER") return "/teacher";
  return "/dashboard";
}

export function canUsePlatform(status?: string | null): boolean {
  return status === "ACTIVE";
}

export function canManageNote(options: {
  role?: string | null;
  userId?: string | null;
  uploaderId: string;
}): boolean {
  if (canModerate(options.role)) return true;
  return Boolean(options.userId && options.userId === options.uploaderId);
}

export function assertRole(
  role: string | undefined,
  allowed: Role[],
): boolean {
  return Boolean(role && allowed.includes(role as Role));
}

export function isSuspended(status?: string | null): boolean {
  return status === "SUSPENDED";
}

export type SessionUser = {
  id: string;
  role: Role;
  status: UserStatus;
  email?: string | null;
  name?: string | null;
};
