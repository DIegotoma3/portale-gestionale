import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: object, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed" }, 405);
  }

  const auth = req.headers.get("Authorization");

  if (!auth) return respond({ error: "Unauthorized" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const caller = createClient(url, anon, {
    global: { headers: { Authorization: auth } },
  });

  const { data: { user }, error: userError } =
    await caller.auth.getUser();

  if (userError || !user) {
    return respond({ error: "Unauthorized" }, 401);
  }

  const admin = createClient(url, secret);

  const { data: profile } = await admin
    .from("user_profiles")
    .select("is_super_admin,is_active")
    .eq("user_id", user.id)
    .single();

  if (!profile?.is_super_admin || !profile?.is_active) {
    return respond({ error: "Forbidden" }, 403);
  }

  const body = await req.json().catch(() => null);

  if (!body) return respond({ error: "Dati non validi." }, 400);

  const email = body.email?.trim();
  const password = body.password;

  const first_name = body.first_name?.trim() || "";
  const last_name = body.last_name?.trim() || "";

  if (!email || !password || password.length < 10) {
    return respond({
      error: "Email obbligatoria e password di almeno 10 caratteri.",
    }, 400);
  }

  if (!first_name || !last_name) {
    return respond({
      error: "Nome e cognome sono obbligatori.",
    }, 400);
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name, last_name },
  });

  if (error || !data.user) {
    return respond({
      error: error?.message || "Creazione non riuscita.",
    }, 400);
  }

  const { error: insertError } = await admin
    .from("user_profiles")
    .upsert({
      user_id: data.user.id,
      email,
      first_name,
      last_name,
      is_active: true,
      is_super_admin: false,
    });

  if (insertError) {
    await admin.auth.admin.deleteUser(data.user.id);

    return respond({ error: insertError.message }, 500);
  }

  return respond({
    id: data.user.id,
    email,
    message: "Utente creato correttamente.",
  });
});