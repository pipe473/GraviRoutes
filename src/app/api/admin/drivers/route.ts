import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

type Body = {
  displayName?: string;
  email?: string;
  password?: string;
};

type GateOk = { admin: SupabaseClient };
type GateErr = { error: NextResponse };

async function requireAdmin(): Promise<GateOk | GateErr> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!url || !serviceKey) {
    return {
      error: NextResponse.json(
        {
          error:
            "Falta SUPABASE_SERVICE_ROLE_KEY. Añádela en el entorno del servidor para gestionar conductores.",
        },
        { status: 503 },
      ),
    };
  }

  const supabaseUser = await createServerClient();
  const {
    data: { user },
  } = await supabaseUser.auth.getUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "No autenticado" }, { status: 401 }),
    };
  }

  const { data: profile } = await supabaseUser
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Solo admin" }, { status: 403 }),
    };
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return { admin };
}

function isGateError(gate: GateOk | GateErr): gate is GateErr {
  return "error" in gate;
}

/** Lista conductores con email (rellena desde Auth si falta en profiles). */
export async function GET() {
  const gate = await requireAdmin();
  if (isGateError(gate)) return gate.error;
  const { admin } = gate;

  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("*")
    .eq("role", "driver")
    .order("display_name", { ascending: true });

  if (profilesError) {
    return NextResponse.json({ error: profilesError.message }, { status: 400 });
  }

  const { data: usersData, error: usersError } =
    await admin.auth.admin.listUsers({ perPage: 200 });
  if (usersError) {
    return NextResponse.json({ error: usersError.message }, { status: 400 });
  }

  const emailById = new Map(
    usersData.users.map((u) => [u.id, u.email ?? null] as const),
  );

  const drivers = [];
  for (const p of profiles ?? []) {
    const authEmail = emailById.get(p.id) ?? null;
    const email = (p.email as string | null) || authEmail;
    if (email && email !== p.email) {
      await admin.from("profiles").update({ email }).eq("id", p.id);
    }
    drivers.push({ ...p, email });
  }

  return NextResponse.json({ drivers });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (isGateError(gate)) return gate.error;
  const { admin } = gate;

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const displayName = body.displayName?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!displayName || !email || password.length < 6) {
    return NextResponse.json(
      { error: "Nombre, email y contraseña (mín. 6) son obligatorios" },
      { status: 400 },
    );
  }

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: "driver", display_name: displayName },
    });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "No se pudo crear el usuario" },
      { status: 400 },
    );
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id: created.user.id,
    role: "driver",
    display_name: displayName,
    email,
  });

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, id: created.user.id, email });
}
