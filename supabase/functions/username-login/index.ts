// Signs a user in with username + password.
//
// The username → email lookup happens here, not in the browser, so nobody can
// use it to discover the email address behind a username. Only session tokens
// are returned, and only when the password is correct.
import { createClient } from "npm:@supabase/supabase-js@^2.98.0";
import { corsHeaders } from "npm:@supabase/supabase-js@^2.98.0/cors";

// Hosted functions get JSON dictionaries of the new-style keys; older projects
// only have the legacy single-value variables.
function getKey(dictionaryVar: string, legacyVar: string): string {
  const dictionary = Deno.env.get(dictionaryVar);
  const key =
    (dictionary && JSON.parse(dictionary).default) || Deno.env.get(legacyVar);
  if (!key) throw new Error(`Missing ${dictionaryVar} and ${legacyVar}`);
  return key;
}

const url = Deno.env.get("SUPABASE_URL")!;
const secretKey = getKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const publishableKey = getKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const auth = { persistSession: false, autoRefreshToken: false };

const admin = createClient(url, secretKey, { auth });

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: corsHeaders });
}

// Same reply for an unknown username and a wrong password.
const invalidCredentials = () =>
  reply(400, { error: "Invalid login credentials" });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const body = await req.json().catch(() => null);
  const username = body?.username;
  const password = body?.password;
  if (typeof username !== "string" || typeof password !== "string") {
    return reply(400, { error: "Username and password are required" });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username.trim())
    .maybeSingle();
  if (profileError) {
    console.error("Profile lookup failed:", profileError);
    return reply(500, { error: "Something went wrong. Please try again." });
  }
  if (!profile) return invalidCredentials();

  const { data: found, error: userError } =
    await admin.auth.admin.getUserById(profile.id);
  if (userError) {
    console.error("User lookup failed:", userError);
    return reply(500, { error: "Something went wrong. Please try again." });
  }
  if (!found.user.email) return invalidCredentials();

  // A fresh client per request, so sessions never leak between callers.
  const { data, error } = await createClient(url, publishableKey, {
    auth,
  }).auth.signInWithPassword({ email: found.user.email, password });
  if (error) return reply(error.status || 500, { error: error.message });

  return reply(200, {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
});
