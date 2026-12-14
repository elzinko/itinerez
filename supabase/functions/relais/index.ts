// Connexion rapide sur une version de test (branche de travail ou recette).
// L'utilisateur déjà connecté sur une autre adresse d'Itinerez demande un lien de connexion
// à usage unique pour SON compte, valable seulement vers une adresse de test autorisée.
// Rien n'est envoyé par e-mail : le lien (jeton haché) est renvoyé à la page relais.html,
// qui ouvre la version de test ; celle-ci l'échange contre une session neuve (verifyOtp).
// Secrets : RELAIS_ORIGINES (facultatif, expression régulière des adresses autorisées).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
// Déploiement : supabase functions deploy relais --no-verify-jwt (le jeton est vérifié ici).
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
// Aperçus Vercel du projet (équipe de Thomas), adresses dev et recette, poste local.
const ORIGINES = new RegExp(
  Deno.env.get("RELAIS_ORIGINES") ??
    "^(https://itinerez-[a-z0-9-]+-thomas-coudercs-projects\\.vercel\\.app|https://itinerez-(recette|dev)\\.vercel\\.app|http://localhost(:[0-9]+)?)$",
);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ erreur: "Méthode non permise" }, 405);
  const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: eu } = await db.auth.getUser(jeton);
  if (eu || !u?.user?.email) return rep({ erreur: "Session expirée : reconnectez-vous." }, 401);
  let vers = "";
  try { vers = String((await req.json())?.vers ?? ""); } catch { /* corps vide */ }
  if (!ORIGINES.test(vers)) return rep({ erreur: "Adresse de test non autorisée." }, 403);
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  if (error || !data?.properties?.hashed_token) return rep({ erreur: error?.message ?? "Lien impossible à créer." }, 500);
  return rep({ jeton: data.properties.hashed_token, email: u.user.email });
});
