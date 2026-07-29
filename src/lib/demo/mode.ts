export const DEMO_COOKIE = "gravi-demo-role";
export type DemoRole = "admin" | "driver";

export function isDemoMode(): boolean {
  return !Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export function getDemoRoleFromDocument(): DemoRole | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${DEMO_COOKIE}=`));
  const value = match?.split("=")[1];
  if (value === "admin" || value === "driver") return value;
  return null;
}

export function setDemoRole(role: DemoRole) {
  document.cookie = `${DEMO_COOKIE}=${role}; path=/; max-age=86400; SameSite=Lax`;
}

export function clearDemoRole() {
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}
