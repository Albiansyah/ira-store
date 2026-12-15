import { getSupabaseAdmin } from "@/lib/supabaseServerClient";

export async function signedInAccount(req: Request) {
  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const db = getSupabaseAdmin();
  const { data, error } = await db.auth.getUser(authorization.slice(7));
  if (error || !data.user?.email) return null;
  return { db, email: data.user.email.trim().toLowerCase(), userId: data.user.id };
}

export const affiliateProfile = "id, name, email, referral_code, balance, total_earned, total_orders, status";

export async function affiliateAccount(req: Request) {
  const identity = await signedInAccount(req);
  if (!identity) return null;
  const { data, error } = await identity.db.from("affiliates").select(affiliateProfile).eq("user_id", identity.userId).maybeSingle();
  if (error) throw error;
  return { ...identity, affiliate: data };
}
