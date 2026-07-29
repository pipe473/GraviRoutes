import { Suspense } from "react";
import LoginForm, { LoginPageShell } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <LoginPageShell>
      <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
        <LoginForm />
      </Suspense>
    </LoginPageShell>
  );
}
