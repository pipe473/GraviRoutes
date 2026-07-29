"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SignOutButton() {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      aria-label="Cerrar sesión"
      className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-surface-2"
    >
      <LogOut className="h-5 w-5" />
    </button>
  );
}
